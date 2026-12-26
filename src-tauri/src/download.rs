use std::{
    fmt::Write as _,
    fs::{self, File, OpenOptions},
    io::{self, Read, Write},
    path::Path,
    time::Duration,
};

use reqwest::{
    Response, StatusCode,
    header::{CONTENT_RANGE, RANGE},
};
use sha2::{Digest, Sha256};
use tokio_util::sync::CancellationToken;

use crate::{error::InstallError, releases::RemoteFile};

pub(crate) fn client() -> Result<reqwest::Client, reqwest::Error> {
    build_client(cfg!(not(test)))
}

fn build_client(https_only: bool) -> Result<reqwest::Client, reqwest::Error> {
    reqwest::Client::builder()
        .https_only(https_only)
        .user_agent("release-checker")
        .connect_timeout(Duration::from_secs(10))
        .read_timeout(Duration::from_secs(30))
        .build()
}

pub(crate) fn on_computer(error: io::Error) -> InstallError {
    match error.kind() {
        io::ErrorKind::StorageFull => InstallError::ComputerFull,
        _ => InstallError::Computer {
            detail: error.to_string(),
        },
    }
}

pub(crate) fn is_intact(path: &Path, file: &RemoteFile, cancellation: &CancellationToken) -> bool {
    size(path) == Some(file.bytes)
        && hash(path, cancellation).is_ok_and(|hasher| is_published(hasher, file))
}

fn size(path: &Path) -> Option<u64> {
    fs::metadata(path).ok().map(|metadata| metadata.len())
}

fn hash(path: &Path, cancellation: &CancellationToken) -> io::Result<Sha256> {
    let mut input = File::open(path)?;
    let mut hasher = Sha256::new();
    let mut buffer = vec![0; 1 << 20];
    while !cancellation.is_cancelled() {
        match input.read(&mut buffer)? {
            0 => return Ok(hasher),
            read_bytes => hasher.update(buffer.get(..read_bytes).unwrap_or_default()),
        }
    }
    Err(io::ErrorKind::Interrupted.into())
}

pub(crate) fn to_hexadecimal(bytes: &[u8]) -> String {
    bytes.iter().fold(String::new(), |mut text, byte| {
        let _ = write!(text, "{byte:02x}");
        text
    })
}

fn is_published(hasher: Sha256, file: &RemoteFile) -> bool {
    to_hexadecimal(&hasher.finalize()).eq_ignore_ascii_case(&file.sha256)
}

fn is_the_rest(response: &Response, file: &RemoteFile, kept_bytes: u64) -> bool {
    let expected_range = format!(
        "bytes {kept_bytes}-{}/{}",
        file.bytes.saturating_sub(1),
        file.bytes
    );
    response.status() == StatusCode::PARTIAL_CONTENT
        && response
            .headers()
            .get(CONTENT_RANGE)
            .is_some_and(|range| range.as_bytes() == expected_range.as_bytes())
}

async fn request(
    client: &reqwest::Client,
    file: &RemoteFile,
    kept_bytes: u64,
) -> Result<(Response, u64), reqwest::Error> {
    if (1..file.bytes).contains(&kept_bytes) {
        let range = format!("bytes={kept_bytes}-");
        let response = client.get(&file.url).header(RANGE, range).send().await?;
        if is_the_rest(&response, file, kept_bytes) {
            return Ok((response, kept_bytes));
        }
        let cannot_resume = [
            StatusCode::PARTIAL_CONTENT,
            StatusCode::RANGE_NOT_SATISFIABLE,
        ]
        .contains(&response.status());
        if !cannot_resume {
            return Ok((response.error_for_status()?, 0));
        }
    }
    let response = client.get(&file.url).send().await?.error_for_status()?;
    Ok((response, 0))
}

async fn open_kept_file(
    path: &Path,
    cancellation: &CancellationToken,
) -> Result<(File, Sha256), InstallError> {
    let path = path.to_owned();
    let cancellation = cancellation.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let hasher = hash(&path, &cancellation)?;
        let output = OpenOptions::new().append(true).open(&path)?;
        Ok((output, hasher))
    })
    .await
    .unwrap_or_else(|error| Err(io::Error::other(error)))
    .map_err(on_computer)
}

async fn transfer(
    client: &reqwest::Client,
    file: &RemoteFile,
    destination: &Path,
    cancellation: &CancellationToken,
    mut on_bytes: impl FnMut(u64),
) -> Result<(), InstallError> {
    let corrupt = || InstallError::CorruptDownload {
        name: file.name.clone(),
    };
    let kept_bytes = size(destination).unwrap_or(0);
    let (mut response, mut received_bytes) = request(client, file, kept_bytes).await?;
    let (mut output, mut hasher) = if received_bytes > 0 {
        let kept_file = open_kept_file(destination, cancellation).await?;
        on_bytes(received_bytes);
        kept_file
    } else {
        let output = File::create(destination).map_err(on_computer)?;
        (output, Sha256::new())
    };
    while let Some(chunk) = response.chunk().await? {
        received_bytes += chunk.len() as u64;
        if received_bytes > file.bytes {
            return Err(corrupt());
        }
        hasher.update(&chunk);
        output.write_all(&chunk).map_err(on_computer)?;
        on_bytes(chunk.len() as u64);
    }
    if received_bytes == file.bytes && is_published(hasher, file) {
        Ok(())
    } else {
        Err(corrupt())
    }
}

pub(crate) async fn download(
    client: &reqwest::Client,
    file: &RemoteFile,
    destination: &Path,
    cancellation: &CancellationToken,
    on_bytes: impl FnMut(u64),
) -> Result<(), InstallError> {
    let result = tokio::select! {
        () = cancellation.cancelled() => Err(InstallError::Cancelled),
        result = transfer(client, file, destination, cancellation, on_bytes) => result,
    };
    let can_resume = matches!(
        result,
        Ok(()) | Err(InstallError::Network { .. } | InstallError::Cancelled)
    );
    if !can_resume {
        let _ = fs::remove_file(destination);
    }
    result
}

#[cfg(test)]
mod tests {
    use std::net::TcpListener;

    use super::*;

    const CONTENT: &[u8] = b"abcdefghij";

    fn serve(answers: Vec<(&'static str, &'static [u8])>) -> (String, Requests) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://{}/a.zip", listener.local_addr().unwrap());
        let requests = std::thread::spawn(move || {
            answers
                .into_iter()
                .map(|(head, body)| {
                    let (mut stream, _) = listener.accept().unwrap();
                    let mut request = Vec::new();
                    while !request.ends_with(b"\r\n\r\n") {
                        let mut byte = [0];
                        stream.read_exact(&mut byte).unwrap();
                        request.extend(byte);
                    }
                    let head = format!("HTTP/1.1 {head}\r\nConnection: close\r\n\r\n");
                    stream.write_all(head.as_bytes()).unwrap();
                    stream.write_all(body).unwrap();
                    String::from_utf8(request)
                        .unwrap()
                        .to_lowercase()
                        .lines()
                        .find_map(|line| line.strip_prefix("range: ").map(str::to_owned))
                })
                .collect()
        });
        (url, requests)
    }

    type Requests = std::thread::JoinHandle<Vec<Option<String>>>;

    struct Attempt {
        result: Result<(), InstallError>,
        steps: Vec<u64>,
        content: Option<Vec<u8>>,
        ranges: Vec<Option<String>>,
    }

    fn attempt(kept: Option<&[u8]>, answers: Vec<(&'static str, &'static [u8])>) -> Attempt {
        let folder = tempfile::tempdir().unwrap();
        let destination = folder.path().join("a.zip");
        if let Some(kept) = kept {
            fs::write(&destination, kept).unwrap();
        }
        let (url, requests) = serve(answers);
        let file = RemoteFile {
            name: "a.zip".into(),
            url,
            bytes: CONTENT.len() as u64,
            sha256: to_hexadecimal(&Sha256::digest(CONTENT)),
        };
        let client = client().unwrap();
        let cancellation = CancellationToken::new();
        let mut steps = Vec::new();
        let result = tauri::async_runtime::block_on(download(
            &client,
            &file,
            &destination,
            &cancellation,
            |bytes| steps.push(bytes),
        ));
        Attempt {
            result,
            steps,
            content: fs::read(&destination).ok(),
            ranges: requests.join().unwrap(),
        }
    }

    fn asked(ranges: &[Option<&str>]) -> Vec<Option<String>> {
        ranges
            .iter()
            .map(|range| range.map(str::to_owned))
            .collect()
    }

    const WHOLE: (&str, &[u8]) = ("200 OK\r\nContent-Length: 10", CONTENT);

    #[test]
    fn keeps_what_a_cut_download_received() {
        let cut = attempt(None, vec![("200 OK\r\nContent-Length: 10", b"abcd")]);
        assert!(matches!(cut.result, Err(InstallError::Network { .. })));
        assert_eq!(cut.content.as_deref(), Some(&b"abcd"[..]));
        assert_eq!(cut.ranges, asked(&[None]));
    }

    #[test]
    fn resumes_where_the_download_was_cut() {
        let rest = "206 Partial Content\r\nContent-Length: 6\r\nContent-Range: bytes 4-9/10";
        let resumed = attempt(Some(b"abcd"), vec![(rest, b"efghij")]);
        assert!(resumed.result.is_ok());
        assert_eq!(resumed.content.as_deref(), Some(CONTENT));
        assert_eq!(resumed.steps.first(), Some(&4));
        assert_eq!(resumed.steps.iter().sum::<u64>(), 10);
        assert_eq!(resumed.ranges, asked(&[Some("bytes=4-")]));
    }

    #[test]
    fn starts_again_when_the_server_cannot_resume() {
        let restarted = attempt(Some(b"abcd"), vec![WHOLE]);
        assert!(restarted.result.is_ok());
        assert_eq!(restarted.content.as_deref(), Some(CONTENT));
        assert_eq!(restarted.steps.iter().sum::<u64>(), 10);

        for refusal in [
            "206 Partial Content\r\nContent-Length: 0\r\nContent-Range: bytes 3-9/10",
            "206 Partial Content\r\nContent-Length: 0\r\nContent-Range: bytes 4-9/11",
            "206 Partial Content\r\nContent-Length: 0",
            "416 Range Not Satisfiable\r\nContent-Length: 0",
        ] {
            let restarted = attempt(Some(b"abcd"), vec![(refusal, b""), WHOLE]);
            assert!(restarted.result.is_ok(), "{refusal}");
            assert_eq!(restarted.content.as_deref(), Some(CONTENT));
            assert_eq!(restarted.steps.iter().sum::<u64>(), 10);
            assert_eq!(restarted.ranges, asked(&[Some("bytes=4-"), None]));
        }
    }

    #[test]
    fn does_not_resume_a_file_already_too_long() {
        let restarted = attempt(Some(b"0123456789"), vec![WHOLE]);
        assert!(restarted.result.is_ok());
        assert_eq!(restarted.content.as_deref(), Some(CONTENT));
        assert_eq!(restarted.ranges, asked(&[None]));
    }

    #[test]
    fn removes_a_damaged_file_even_when_resumed() {
        let rest = "206 Partial Content\r\nContent-Length: 6\r\nContent-Range: bytes 4-9/10";
        let damaged = attempt(Some(b"abcX"), vec![(rest, b"efghij")]);
        assert!(matches!(
            damaged.result,
            Err(InstallError::CorruptDownload { .. })
        ));
        assert_eq!(damaged.content, None);
    }

    #[test]
    fn keeps_the_partial_file_when_the_site_is_in_trouble() {
        let answer = ("503 Service Unavailable\r\nContent-Length: 0", &b""[..]);
        let refused = attempt(Some(b"abcd"), vec![answer]);
        assert!(matches!(refused.result, Err(InstallError::Network { .. })));
        assert_eq!(refused.content.as_deref(), Some(&b"abcd"[..]));
    }

    #[test]
    fn the_app_refuses_an_address_without_encryption() {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://{}/", listener.local_addr().unwrap());
        let client = build_client(true).unwrap();
        let error = tauri::async_runtime::block_on(client.get(url).send()).unwrap_err();
        assert!(error.is_builder(), "{error:?}");
    }
}
