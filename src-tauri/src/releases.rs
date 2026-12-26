use std::{collections::BTreeMap, fs, path::Path, time::Duration};

use serde::{Deserialize, Serialize, de::DeserializeOwned};
use tauri::Manager;

use crate::{download, error::InstallError, installer::Installer};

pub(crate) struct Source {
    pub id: &'static str,
    pub name: &'static str,
    repository: &'static str,
    zip_prefix: &'static str,
    extra_zips: &'static [&'static str],
    pub folder: &'static str,
    pub root_folders: &'static [&'static str],
    pub in_place: bool,
    pub own_file: &'static str,
}

impl Source {
    fn releases_url(&self) -> String {
        let repository = self.repository;
        format!("https://api.github.com/repos/{repository}/releases?per_page=30")
    }
}

const MAX_ANSWER_BYTES: usize = 5 << 20;

pub(crate) const SAMPLEBOOT: &str = "sampleboot";

pub(crate) const SOURCES: [Source; 4] = [
    Source {
        id: SAMPLEBOOT,
        name: "SampleBoot",
        repository: "pxcm/SampleBoot",
        zip_prefix: "SampleBoot-",
        extra_zips: &[],
        folder: "",
        root_folders: &[],
        in_place: false,
        own_file: "sampleboot/sampleboot-ui",
    },
    Source {
        id: "sampqol",
        name: "SampQOL",
        repository: "snarebes/SampQOL-OS",
        zip_prefix: "SampQOL-OS-v",
        extra_zips: &[],
        folder: "SampQOL-OS-v",
        root_folders: &[],
        in_place: false,
        own_file: "qol-run.sh",
    },
    Source {
        id: "melodee",
        name: "Melodee",
        repository: "keremimo/melodee-sample",
        zip_prefix: "Melodee-MPC-Sample-v",
        extra_zips: &[],
        folder: "Melodee-",
        root_folders: &[],
        in_place: false,
        own_file: "melodee/app",
    },
    Source {
        id: "mpc600s",
        name: "MPC 600 S",
        repository: "LA-2500/MPC-600-S",
        zip_prefix: "MPC-600-S-OS-v",
        extra_zips: &["MPC600S-stems.zip"],
        folder: "MPC-600-S-",
        root_folders: &["MPC600S"],
        in_place: true,
        own_file: "mpc-os",
    },
];

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Release {
    pub version: String,
    pub published: String,
    pub download_bytes: u64,
    pub files: Vec<RemoteFile>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub(crate) struct RemoteFile {
    pub name: String,
    pub url: String,
    pub bytes: u64,
    pub sha256: String,
}

impl Release {
    fn new(version: String, date: &str, files: Vec<RemoteFile>) -> Self {
        Self {
            version,
            published: date.chars().take(10).collect(),
            download_bytes: files.iter().map(|file| file.bytes).sum(),
            files,
        }
    }
}

pub(crate) type Releases = BTreeMap<String, Release>;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ReleaseCheck {
    releases: Releases,
    up_to_date: bool,
}

#[derive(Deserialize)]
struct GithubRelease {
    draft: bool,
    prerelease: bool,
    published_at: Option<String>,
    assets: Vec<GithubAsset>,
}

#[derive(Deserialize)]
struct GithubAsset {
    name: String,
    size: u64,
    browser_download_url: String,
    digest: Option<String>,
}

impl GithubAsset {
    fn to_remote_file(&self) -> Option<RemoteFile> {
        Some(RemoteFile {
            name: self.name.clone(),
            url: self.browser_download_url.clone(),
            bytes: self.size,
            sha256: self.digest.as_deref()?.strip_prefix("sha256:")?.to_owned(),
        })
    }
}

fn parse_version(version: &str) -> Option<(Vec<u64>, Option<char>)> {
    let numbers = version.trim_end_matches(|character: char| character.is_ascii_uppercase());
    let mut letters = version.get(numbers.len()..)?.chars();
    let letter = letters.next();
    if letters.next().is_some() {
        return None;
    }
    let numbers = numbers
        .split('.')
        .map(|part| part.parse().ok())
        .collect::<Option<_>>()?;
    Some((numbers, letter))
}

fn version_in<'file>(file: &'file str, zip_prefix: &str) -> Option<&'file str> {
    file.strip_prefix(zip_prefix)?.strip_suffix(".zip")
}

fn newest_release(
    releases: &[GithubRelease],
    zip_prefix: &str,
    extra_zips: &[&str],
) -> Option<Release> {
    releases
        .iter()
        .filter(|release| !release.draft && !release.prerelease)
        .filter_map(|release| {
            let (asset, version) = release
                .assets
                .iter()
                .find_map(|asset| Some((asset, version_in(&asset.name, zip_prefix)?)))?;
            let extra_files = extra_zips.iter().map(|name| {
                release
                    .assets
                    .iter()
                    .find(|asset| asset.name == *name)?
                    .to_remote_file()
            });
            let files = std::iter::once(asset.to_remote_file())
                .chain(extra_files)
                .collect::<Option<_>>()?;
            let found_releases = Release::new(
                version.to_owned(),
                release.published_at.as_deref().unwrap_or_default(),
                files,
            );
            Some((parse_version(version)?, found_releases))
        })
        .max_by(|(left_version, _), (right_version, _)| left_version.cmp(right_version))
        .map(|(_, release)| release)
}

async fn get_json<Response: DeserializeOwned>(
    client: &reqwest::Client,
    url: &str,
) -> Result<Response, InstallError> {
    let mut response = client
        .get(url)
        .timeout(Duration::from_secs(10))
        .send()
        .await?
        .error_for_status()?;
    let mut answer = Vec::new();
    while let Some(chunk) = response.chunk().await? {
        if answer.len() + chunk.len() > MAX_ANSWER_BYTES {
            return Err(InstallError::Network {
                detail: format!("réponse de plus de {MAX_ANSWER_BYTES} octets"),
            });
        }
        answer.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&answer).map_err(|error| InstallError::Network {
        detail: error.to_string(),
    })
}

async fn fetch_release(
    client: reqwest::Client,
    source: &Source,
    url: String,
) -> Result<Option<Release>, InstallError> {
    let releases: Vec<GithubRelease> = get_json(&client, &url).await?;
    Ok(newest_release(
        &releases,
        source.zip_prefix,
        source.extra_zips,
    ))
}

pub(crate) async fn fetch_all() -> Result<Releases, reqwest::Error> {
    let client = download::client()?;
    let requests: Vec<_> = SOURCES
        .iter()
        .map(|source| {
            let request = fetch_release(client.clone(), source, source.releases_url());
            (source, tauri::async_runtime::spawn(request))
        })
        .collect();
    let mut found_releases = Releases::new();
    for (source, request) in requests {
        match request.await {
            Ok(Ok(Some(release))) => {
                found_releases.insert(source.id.to_owned(), release);
            }
            Ok(Ok(None)) => eprintln!("{} : aucune version finale trouvée", source.id),
            Ok(Err(error)) => eprintln!("{} : {error}", source.id),
            Err(error) => eprintln!("{} : {error}", source.id),
        }
    }
    Ok(found_releases)
}

fn read_cache(path: &Path) -> Releases {
    fs::read(path)
        .ok()
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_default()
}

fn write_cache(path: &Path, releases: &Releases) -> std::io::Result<()> {
    if let Some(folder) = path.parent() {
        fs::create_dir_all(folder)?;
    }
    fs::write(path, serde_json::to_vec(releases)?)
}

#[tauri::command]
pub(crate) async fn check_releases(app: tauri::AppHandle) -> ReleaseCheck {
    let found_releases = fetch_all().await.unwrap_or_else(|error| {
        eprintln!("client HTTP : {error}");
        Releases::new()
    });
    let up_to_date = found_releases.len() == SOURCES.len();
    let cache = app
        .path()
        .app_cache_dir()
        .map(|folder| folder.join("releases.json"))
        .ok();
    let mut releases = cache.as_deref().map(read_cache).unwrap_or_default();
    releases.extend(found_releases);
    if let Some(Err(error)) = cache.as_deref().map(|path| write_cache(path, &releases)) {
        eprintln!("cache des versions : {error}");
    }
    app.state::<Installer>().remember(&releases);
    ReleaseCheck {
        releases,
        up_to_date,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn release(prerelease: bool, files: &[&str]) -> GithubRelease {
        let assets = files
            .iter()
            .map(|name| GithubAsset {
                name: (*name).to_owned(),
                size: 7,
                browser_download_url: String::new(),
                digest: Some("sha256:00".to_owned()),
            })
            .collect();
        GithubRelease {
            draft: false,
            prerelease,
            published_at: Some("2026-12-25T10:00:00Z".to_owned()),
            assets,
        }
    }

    fn version(releases: &[GithubRelease], zip_prefix: &str) -> Option<String> {
        newest_release(releases, zip_prefix, &[]).map(|release| release.version)
    }

    #[test]
    fn ignores_prereleases_and_alpha_names() {
        let releases = [
            release(true, &["SampQOL-OS-v0.7.0.zip"]),
            release(false, &["SampQOL-OS-v0.6a1.zip"]),
            release(false, &["SampQOL-OS-v0.5.2.zip", "THIRD-PARTY-NOTICES.txt"]),
        ];
        assert_eq!(version(&releases, "SampQOL-OS-v").as_deref(), Some("0.5.2"));
    }

    #[test]
    fn ignores_model_releases_and_checksum_files() {
        let releases = [
            release(false, &["guitar.onnx", "piano.onnx"]),
            release(
                false,
                &[
                    "Melodee-MPC-Sample-v1.1.0.zip.sha256",
                    "Melodee-MPC-Sample-v1.1.0.zip",
                ],
            ),
        ];
        assert_eq!(
            version(&releases, "Melodee-MPC-Sample-v").as_deref(),
            Some("1.1.0")
        );
        assert_eq!(version(&releases[..1], "Melodee-MPC-Sample-v"), None);
    }

    #[test]
    fn compares_numbers_not_text() {
        let releases = [
            release(false, &["SampleBoot-1.9.4.zip"]),
            release(false, &["SampleBoot-1.10.0.zip"]),
        ];
        assert_eq!(version(&releases, "SampleBoot-").as_deref(), Some("1.10.0"));
    }

    #[test]
    fn orders_numbers_then_letters() {
        let order = ["1.0", "2.2", "2.2M", "2.3", "2.3B"];
        assert!(order.is_sorted_by_key(|version| parse_version(version).unwrap()));
        assert_eq!(parse_version("0.6a1"), None);
        assert_eq!(parse_version("2.3RC"), None);
        assert_eq!(parse_version(""), None);
    }

    #[test]
    fn adds_the_extra_files_of_the_same_release() {
        let releases = [
            release(false, &["Os-v2.3B.zip", "stems.zip", "Manual.pdf"]),
            release(false, &["Os-v2.3.zip", "stems.zip"]),
        ];
        let found_releases = newest_release(&releases, "Os-v", &["stems.zip"]).unwrap();
        assert_eq!(
            (
                found_releases.version.as_str(),
                found_releases.download_bytes
            ),
            ("2.3B", 14)
        );
        assert_eq!(found_releases.files.len(), 2);
    }

    #[test]
    fn prefers_the_previous_release_when_the_newest_is_incomplete() {
        let found_version = |releases: &[GithubRelease]| {
            newest_release(releases, "Os-v", &["stems.zip"]).map(|release| release.version)
        };
        let mut releases = [
            release(false, &["Os-v3.zip"]),
            release(false, &["Os-v2.zip", "stems.zip"]),
            release(false, &["Os-v1.zip", "stems.zip"]),
        ];
        assert_eq!(found_version(&releases).as_deref(), Some("2"));
        releases[1].assets[1].digest = None;
        assert_eq!(found_version(&releases).as_deref(), Some("1"));
        assert_eq!(found_version(&releases[..2]), None);
    }

    #[test]
    fn ignores_a_file_without_digest() {
        let mut releases = [
            release(false, &["Os-v2.zip"]),
            release(false, &["Os-v1.zip"]),
        ];
        releases[0].assets[0].digest = None;
        assert_eq!(version(&releases, "Os-v").as_deref(), Some("1"));
    }

    #[test]
    fn unreadable_cache_is_empty() {
        assert!(read_cache(Path::new("/inexistant/releases.json")).is_empty());
    }

    #[test]
    #[ignore = "réseau"]
    fn every_source_answers() {
        let found_releases = tauri::async_runtime::block_on(fetch_all()).unwrap();
        println!("{found_releases:#?}");
        assert_eq!(found_releases.len(), SOURCES.len());
    }

    #[test]
    fn skips_a_release_without_its_zip() {
        let releases = [
            release(false, &["Os-v3.zip.sha256"]),
            release(false, &["Os-v2.zip"]),
        ];
        assert_eq!(version(&releases, "Os-v").as_deref(), Some("2"));
        assert_eq!(version(&[], "Os-v"), None);
    }

    #[test]
    fn ignores_drafts_and_other_digests() {
        let mut releases = [
            release(false, &["Os-v3.zip"]),
            release(false, &["Os-v2.zip"]),
            release(false, &["Os-v1.zip"]),
        ];
        releases[0].draft = true;
        releases[0].published_at = None;
        releases[1].assets[0].digest = Some("md5:00".to_owned());
        assert_eq!(version(&releases, "Os-v").as_deref(), Some("1"));
    }

    #[test]
    fn refuses_versions_it_cannot_compare() {
        for wrong in ["1.0-Beta-1", "1..2", "v1", "B"] {
            assert_eq!(parse_version(wrong), None, "{wrong}");
        }
    }

    #[test]
    fn remembers_the_versions_between_two_launches() {
        let folder = tempfile::tempdir().unwrap();
        let path = folder.path().join("nouveau/releases.json");
        let found_releases =
            newest_release(&[release(false, &["Os-v1.zip"])], "Os-v", &[]).unwrap();
        let releases = Releases::from([("os".to_owned(), found_releases)]);
        write_cache(&path, &releases).unwrap();
        assert_eq!(read_cache(&path), releases);

        fs::write(&path, "{ coupé").unwrap();
        assert!(read_cache(&path).is_empty());
        assert!(write_cache(&path.join("releases.json"), &releases).is_err());
        assert!(write_cache(folder.path(), &releases).is_err());
    }

    #[test]
    fn tells_the_page_when_a_source_is_missing() {
        let check = ReleaseCheck {
            releases: Releases::new(),
            up_to_date: false,
        };
        assert_eq!(
            serde_json::to_value(check).unwrap(),
            serde_json::json!({ "releases": {}, "upToDate": false })
        );
    }

    async fn answer_once(answer: impl Into<Vec<u8>>) -> String {
        use tokio::io::{AsyncReadExt, AsyncWriteExt};

        let answer = answer.into();
        let server = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let address = server.local_addr().unwrap();
        tokio::spawn(async move {
            let (mut stream, _) = server.accept().await.unwrap();
            let _ = stream.read(&mut [0; 4096]).await.unwrap();
            let _ = stream.write_all(&answer).await;
        });
        format!("http://{address}/")
    }

    fn in_json(json: &str) -> String {
        let length = json.len();
        format!("HTTP/1.1 200 OK\r\nContent-Length: {length}\r\n\r\n{json}")
    }

    #[tokio::test]
    async fn accepts_only_a_successful_answer_in_json() {
        let client = download::client().unwrap();
        let url = answer_once(in_json("[1,2]")).await;
        assert_eq!(get_json::<Vec<u8>>(&client, &url).await.unwrap(), [1, 2]);

        let refused = "HTTP/1.1 403 Forbidden\r\nContent-Length: 2\r\n\r\n[]";
        let url = answer_once(refused).await;
        let error = get_json::<Vec<u8>>(&client, &url).await.unwrap_err();
        assert!(error.to_string().contains("403"), "{error}");

        for wrong in [in_json("<html>"), String::new()] {
            let url = answer_once(wrong).await;
            let answer = get_json::<Vec<u8>>(&client, &url).await;
            assert!(matches!(answer, Err(InstallError::Network { .. })));
        }
    }

    #[tokio::test]
    async fn refuses_an_answer_that_never_ends() {
        let client = download::client().unwrap();
        let long_text = format!("\"{}\"", "a".repeat(MAX_ANSWER_BYTES - 2));
        let url = answer_once(in_json(&long_text)).await;
        assert!(get_json::<String>(&client, &url).await.is_ok());

        let url = answer_once(in_json(&format!("{long_text} "))).await;
        let error = get_json::<String>(&client, &url).await.unwrap_err();
        assert!(error.to_string().contains("réponse de plus"), "{error}");
    }

    fn known_source(id: &str) -> &'static Source {
        SOURCES.iter().find(|source| source.id == id).unwrap()
    }

    #[test]
    fn asks_github_for_the_releases() {
        assert_eq!(
            known_source(SAMPLEBOOT).releases_url(),
            "https://api.github.com/repos/pxcm/SampleBoot/releases?per_page=30"
        );
    }

    #[tokio::test]
    async fn understands_the_answer_of_github() {
        let github = serde_json::json!([{
            "draft": false,
            "prerelease": false,
            "published_at": "2026-12-25T10:00:00Z",
            "assets": [{
                "name": "SampleBoot-9.0.zip",
                "size": 7,
                "browser_download_url": "https://example.invalid/a.zip",
                "digest": "sha256:00",
            }],
        }]);
        let client = download::client().unwrap();
        let ask = async |id: &str, answer: &serde_json::Value| {
            let url = answer_once(in_json(&answer.to_string())).await;
            fetch_release(client.clone(), known_source(id), url).await
        };
        let found_release = ask(SAMPLEBOOT, &github).await.unwrap().unwrap();
        assert_eq!(found_release.version, "9.0");
        assert_eq!(found_release.files[0].url, "https://example.invalid/a.zip");
        assert!(ask("melodee", &serde_json::json!({})).await.is_err());
    }

    #[test]
    fn the_page_of_each_github_project_can_be_opened() {
        let capabilities: serde_json::Value =
            serde_json::from_str(include_str!("../capabilities/default.json")).unwrap();
        let allowed_links: Vec<_> = capabilities["permissions"]
            .as_array()
            .unwrap()
            .iter()
            .filter_map(|permission| permission["allow"].as_array())
            .flatten()
            .filter_map(|link| link["url"].as_str())
            .collect();
        for source in &SOURCES {
            let page = format!("https://github.com/{}", source.repository);
            assert!(allowed_links.contains(&page.as_str()), "{page}");
        }
    }

    #[test]
    #[ignore = "seulement sans réseau"]
    fn child_without_network() {
        assert!(std::env::var("HTTPS_PROXY").is_ok_and(|proxy| proxy.contains("127.0.0.1")));
        let found_releases = tauri::async_runtime::block_on(fetch_all()).unwrap();
        assert!(found_releases.is_empty());
    }

    #[test]
    fn finds_nothing_without_network_and_does_not_fail() {
        let closed_door = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let proxy = format!("http://{}", closed_door.local_addr().unwrap());
        std::thread::spawn(move || closed_door.incoming().for_each(drop));
        let output = std::process::Command::new(std::env::current_exe().unwrap())
            .args(["--ignored", "--exact", "--nocapture"])
            .arg("releases::tests::child_without_network")
            .env_remove("https_proxy")
            .env("HTTPS_PROXY", proxy)
            .env_remove("NO_PROXY")
            .env_remove("no_proxy")
            .output()
            .unwrap();
        let said = String::from_utf8_lossy(&output.stderr);
        assert!(output.status.success(), "{said}");
        assert!(String::from_utf8_lossy(&output.stdout).contains("1 passed"));
        for source in &SOURCES {
            assert!(said.contains(&format!("{} : ", source.id)), "{said}");
        }
    }
}
