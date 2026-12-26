use std::{
    fs,
    io::{Read, Write},
    net::TcpListener,
    sync::{Arc, Mutex},
};

use tempfile::TempDir;

use zip::{ZipWriter, write::SimpleFileOptions};

use super::*;

fn serve_once(content: &'static [u8]) -> String {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let url = format!("http://{}/a.zip", listener.local_addr().unwrap());
    std::thread::spawn(move || {
        let (mut stream, _) = listener.accept().unwrap();
        let _ = stream.read(&mut [0; 2048]);
        let response_head = format!(
            "HTTP/1.1 200 OK\r\nContent-Length: {}\r\n\r\n",
            content.len()
        );
        let _ = stream.write_all(response_head.as_bytes());
        let _ = stream.write_all(content);
    });
    url
}

fn download_and_check(bytes: u64, sha256: &str, cancelled: bool) -> Result<(), InstallError> {
    let folder = TempDir::new().unwrap();
    let file = RemoteFile {
        name: "a.zip".into(),
        url: serve_once(b"abc"),
        bytes,
        sha256: sha256.into(),
    };
    let cancellation = CancellationToken::new();
    if cancelled {
        cancellation.cancel();
    }
    let client = download::client().unwrap();
    let destination = folder.path().join("a.zip");
    tauri::async_runtime::block_on(download::download(
        &client,
        &file,
        &destination,
        &cancellation,
        |_| {},
    ))
}

const ABC_FINGERPRINT: &str = "BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD";

#[test]
fn accepts_only_the_published_file() {
    assert!(download_and_check(3, ABC_FINGERPRINT, false).is_ok());
    assert!(matches!(
        download_and_check(3, &"0".repeat(64), false),
        Err(InstallError::CorruptDownload { .. })
    ));
    assert!(matches!(
        download_and_check(2, ABC_FINGERPRINT, false),
        Err(InstallError::CorruptDownload { .. })
    ));
    assert!(matches!(
        download_and_check(4, ABC_FINGERPRINT, false),
        Err(InstallError::CorruptDownload { .. })
    ));
}

#[test]
fn a_cancelled_download_stops() {
    assert!(matches!(
        download_and_check(3, ABC_FINGERPRINT, true),
        Err(InstallError::Cancelled)
    ));
}

fn owned_ids(ids: &[&str]) -> Vec<String> {
    ids.iter().map(|id| (*id).to_owned()).collect()
}

#[test]
fn accepts_only_known_systems() {
    let found = Selection::new(&owned_ids(&["melodee", "sampqol", "melodee"]), &[]).unwrap();
    assert_eq!(
        found
            .installed
            .iter()
            .map(|source| source.id)
            .collect::<Vec<_>>(),
        ["sampqol", "melodee"]
    );
    let refused: [(&[&str], &[&str]); 5] = [
        (&[], &[]),
        (&["sampleboot"], &[]),
        (&["../x"], &[]),
        (&[], &["sampleboot"]),
        (&["melodee"], &["melodee"]),
    ];
    for (systems, removed) in refused {
        assert!(matches!(
            Selection::new(&owned_ids(systems), &owned_ids(removed)),
            Err(InstallError::UnknownSystem)
        ));
    }
}

type Situation<'test> = (
    &'test [(&'test str, &'test str)],
    &'test [&'test str],
    &'test [&'test str],
    &'test [&'test str],
);

#[test]
fn the_card_decides_between_a_menu_and_a_direct_start() {
    let direct = r#"{"id":"melodee","version":"1","files":["autorun.sh"]}"#;
    let menu = ("autorun/autorun.sh", "# SAMPLEBOOT");
    let in_menu = ("autorun/mods/Autre/autorun/app", "autre");
    let hidden = ("autorun/mods/_template/sampleboot.txt", "");
    let by_hand = ("autorun/melodee/app", "");
    let by_the_app = [(".mseasyboot.json", direct), ("autorun.sh", "")];
    let situations: [Situation; 13] = [
        (&[], &["melodee"], &[], &["melodee"]),
        (
            &[],
            &["melodee", "sampqol"],
            &[],
            &["sampleboot", "sampqol", "melodee"],
        ),
        (&by_the_app, &["melodee"], &[], &["melodee"]),
        (&by_the_app, &["sampqol"], &[], &["sampleboot", "sampqol"]),
        (&by_the_app, &["sampqol"], &["melodee"], &["sampqol"]),
        (&by_the_app, &[], &["melodee"], &[]),
        (&[by_hand], &["sampqol"], &[], &["sampleboot", "sampqol"]),
        (&[by_hand], &["melodee"], &[], &["melodee"]),
        (
            &[menu, in_menu],
            &["melodee"],
            &[],
            &["sampleboot", "melodee"],
        ),
        (
            &[menu, in_menu],
            &["melodee"],
            &["sampqol"],
            &["sampleboot", "melodee"],
        ),
        (&[menu, in_menu], &[], &["melodee"], &[]),
        (&[menu, hidden], &["melodee"], &[], &["melodee"]),
        (&[("autorun/app", "autre")], &["melodee"], &[], &["melodee"]),
    ];
    for (files, systems, removed, expected) in situations {
        let card = TempDir::new().unwrap();
        for (path, content) in files {
            let path = card.path().join(path);
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::write(path, content).unwrap();
        }
        let content = content::read(card.path()).unwrap();
        let selection = Selection::new(&owned_ids(systems), &owned_ids(removed)).unwrap();
        let plan = selection.choose_plan(&content);
        let ids: Vec<_> = plan
            .iter()
            .flat_map(Plan::all)
            .map(|source| source.id)
            .collect();
        assert_eq!(ids, expected, "{files:?} {systems:?}");
    }
}

#[test]
fn an_unreadable_card_is_not_an_empty_one() {
    let parent = TempDir::new().unwrap();
    assert!(content::read(&parent.path().join("absente")).is_err());
}

#[test]
fn the_search_for_the_card_can_be_cancelled() {
    let cancellation = CancellationToken::new();
    cancellation.cancel();
    let found = tauri::async_runtime::block_on(find_card(NO_CARD, &cancellation));
    assert!(matches!(found, Err(InstallError::Cancelled)));
}

#[test]
fn rust_says_what_the_contract_expects() {
    let contract: serde_json::Value =
        serde_json::from_str(include_str!("../../../src/lib/contract.json")).unwrap();
    let sorted = |list: &serde_json::Value| {
        let mut names: Vec<_> = list
            .as_array()
            .unwrap()
            .iter()
            .map(|name| name.as_str().unwrap().to_owned())
            .collect();
        names.sort();
        names
    };
    let expect = |field: &str, sent: Vec<serde_json::Value>| {
        assert_eq!(sorted(&contract[field]), sorted(&sent.into()), "{field}");
    };

    let detail = String::new;
    let errors = [
        InstallError::Cancelled,
        InstallError::Busy,
        InstallError::UnknownSystem,
        InstallError::Network { detail: detail() },
        InstallError::CorruptDownload { name: detail() },
        InstallError::BadArchive {
            name: detail(),
            detail: detail(),
        },
        InstallError::CardGone,
        InstallError::CardRejected,
        InstallError::CardLocked,
        InstallError::CardFull,
        InstallError::ComputerFull,
        InstallError::AccessDenied,
        InstallError::VerifyFailed,
        InstallError::Interrupted { detail: detail() },
        InstallError::Computer { detail: detail() },
        InstallError::CardFailure { detail: detail() },
    ];
    for error in &errors {
        match error {
            InstallError::Cancelled
            | InstallError::Busy
            | InstallError::UnknownSystem
            | InstallError::Network { .. }
            | InstallError::CorruptDownload { .. }
            | InstallError::BadArchive { .. }
            | InstallError::CardGone
            | InstallError::CardRejected
            | InstallError::CardLocked
            | InstallError::CardFull
            | InstallError::ComputerFull
            | InstallError::AccessDenied
            | InstallError::VerifyFailed
            | InstallError::Interrupted { .. }
            | InstallError::Computer { .. }
            | InstallError::CardFailure { .. } => {}
        }
    }
    let codes = errors.map(|error| serde_json::to_value(error).unwrap()["code"].clone());
    expect("errorCodes", codes.into());

    let reasons = [Reason::Network, Reason::CorruptDownload, Reason::BadArchive];
    expect(
        "missingReasons",
        reasons.map(|reason| serde_json::json!(reason)).into(),
    );
    let name = "Melodee";
    let phases = [
        Phase::Preparing,
        Phase::Downloading { name, retry: 0 },
        Phase::Copying { name },
        Phase::Finishing,
    ];
    expect(
        "phases",
        phases
            .map(|phase| serde_json::json!(phase)["kind"].clone())
            .into(),
    );
    expect(
        "modes",
        [Mode::Menu, Mode::Direct, Mode::None]
            .map(|mode| serde_json::json!(mode))
            .into(),
    );
    expect(
        "systems",
        content::systems().map(|source| source.id.into()).collect(),
    );
    assert_eq!(content::sampleboot().id, releases::SAMPLEBOOT);
    let outcome = Outcome {
        installed: vec![],
        missing: vec![],
        mode: Mode::Menu,
    };
    let fields = serde_json::to_value(outcome).unwrap();
    expect(
        "outcome",
        fields
            .as_object()
            .unwrap()
            .keys()
            .map(|field| field.as_str().into())
            .collect(),
    );
}

#[test]
fn one_installation_at_a_time() {
    let installer = Installer::default();
    let first = installer.start_running().unwrap();
    assert!(matches!(installer.start_running(), Err(InstallError::Busy)));
    assert!(installer.is_running());
    drop(first);
    assert!(!installer.is_running());
    assert!(installer.start_running().is_ok());
}

#[test]
fn errors_reach_the_screen_as_codes() {
    let error = InstallError::BadArchive {
        name: "X".into(),
        detail: "d".into(),
    };
    let json = serde_json::to_value(error).unwrap();
    assert_eq!(
        json,
        serde_json::json!({ "code": "badArchive", "name": "X", "detail": "d" })
    );
    assert_eq!(
        serde_json::to_value(InstallError::CardFull).unwrap()["code"],
        "cardFull"
    );
}

type Reply = Option<Vec<u8>>;

fn serve_each(replies: Vec<Reply>) -> String {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let url = format!("http://{}/a.zip", listener.local_addr().unwrap());
    std::thread::spawn(move || {
        for reply in replies {
            let (mut stream, _) = listener.accept().unwrap();
            let _ = stream.read(&mut [0; 2048]);
            if let Some(content) = reply {
                let response_head = format!(
                    "HTTP/1.1 200 OK\r\nConnection: close\r\nContent-Length: {}\r\n\r\n",
                    content.len()
                );
                let _ = stream.write_all(response_head.as_bytes());
                let _ = stream.write_all(&content);
            }
        }
    });
    url
}

fn system_zip(files: &[&str]) -> Vec<u8> {
    let mut zip = ZipWriter::new(std::io::Cursor::new(Vec::new()));
    for name in files {
        zip.start_file(*name, SimpleFileOptions::default()).unwrap();
        zip.write_all(b"# SAMPLEBOOT SampleBoot").unwrap();
    }
    zip.finish().unwrap().into_inner()
}

fn valid_zip() -> Vec<u8> {
    system_zip(&["autorun.sh", "autorun/autorun.json"])
}

fn release(published: &[u8], replies: Vec<Reply>) -> Release {
    let bytes = published.len() as u64;
    Release {
        version: "1".into(),
        published: String::new(),
        download_bytes: bytes,
        files: vec![RemoteFile {
            name: "a.zip".into(),
            url: serve_each(replies),
            bytes,
            sha256: download::to_hexadecimal(&<sha2::Sha256 as sha2::Digest>::digest(published)),
        }],
    }
}

fn source(id: &str) -> &'static Source {
    releases::SOURCES
        .iter()
        .find(|source| source.id == id)
        .unwrap()
}

type Downloaded = Result<(Option<Plan<Package>>, Vec<Missing>), InstallError>;

fn download_from(
    folder: &Path,
    systems: &[(&str, Release)],
    cancellation: &CancellationToken,
    on_progress: impl Fn(&Progress),
) -> (Downloaded, Vec<Progress>) {
    let mut wanted: Vec<_> = systems
        .iter()
        .map(|(id, release)| (source(id), release))
        .collect();
    let wanted = Plan::Menu {
        sampleboot: wanted.remove(0),
        systems: wanted,
    };
    let steps = Mutex::new(Vec::new());
    let result = tauri::async_runtime::block_on(async {
        let mut reporter = Reporter::new(|progress| {
            on_progress(&progress);
            steps.lock().unwrap().push(progress);
        });
        let kept_files = find_kept_files(folder, &wanted, cancellation).await?;
        let kept_files: Vec<_> = kept_files.into_iter().map(|(path, _)| path).collect();
        download_all(&wanted, folder, &kept_files, cancellation, &mut reporter).await
    });
    (result, steps.into_inner().unwrap())
}

fn package_ids(packages: Option<&Plan<Package>>) -> Vec<&str> {
    packages
        .unwrap()
        .all()
        .map(|package| package.source.id)
        .collect()
}

#[test]
fn retries_a_cut_or_damaged_download() {
    let folder = TempDir::new().unwrap();
    let system_zip_bytes = valid_zip();
    let mut damaged = system_zip_bytes.clone();
    damaged[40] ^= 1;
    let systems = [
        (
            "sampleboot",
            release(&system_zip_bytes, vec![Some(system_zip_bytes.clone())]),
        ),
        (
            "melodee",
            release(
                &system_zip_bytes,
                vec![None, Some(damaged), Some(system_zip_bytes.clone())],
            ),
        ),
    ];
    let (result, steps) = download_from(folder.path(), &systems, &CancellationToken::new(), |_| {});
    let (packages, missing) = result.unwrap();
    assert_eq!(package_ids(packages.as_ref()), ["sampleboot", "melodee"]);
    assert!(missing.is_empty());
    for retry in [1, 2] {
        assert!(steps.iter().any(|step| step.phase
            == Phase::Downloading {
                name: "Melodee",
                retry
            }));
    }
    assert!(steps.is_sorted_by_key(|step| step.percent));
    assert_eq!(steps.last().unwrap().percent, 50);
}

#[test]
fn leaves_a_failed_system_aside_and_goes_on() {
    let folder = TempDir::new().unwrap();
    let zip = valid_zip();
    let unknown = system_zip(&["README.txt"]);
    let damaged_reply = || Some(b"autre".to_vec());
    let systems = [
        ("sampleboot", release(&zip, vec![Some(zip.clone())])),
        ("sampqol", release(&zip, vec![None, None, None])),
        ("melodee", release(&zip, vec![Some(zip.clone())])),
        (
            "mpc600s",
            release(
                &zip,
                vec![damaged_reply(), damaged_reply(), damaged_reply()],
            ),
        ),
    ];
    let (result, steps) = download_from(folder.path(), &systems, &CancellationToken::new(), |_| {});
    let (packages, missing) = result.unwrap();
    assert_eq!(package_ids(packages.as_ref()), ["sampleboot", "melodee"]);
    let missing: Vec<_> = missing
        .iter()
        .map(|system| (system.id, system.reason))
        .collect();
    assert_eq!(
        missing,
        [
            ("sampqol", Reason::Network),
            ("mpc600s", Reason::CorruptDownload),
        ]
    );
    let during_melodee = steps.iter().find(|step| {
        matches!(
            step.phase,
            Phase::Downloading {
                name: "Melodee",
                ..
            }
        )
    });
    let skipped = during_melodee.unwrap().skipped.as_ref().unwrap();
    assert_eq!(skipped.id, "sampqol");
    assert!(steps.is_sorted_by_key(|step| step.percent));

    let systems = [
        ("melodee", release(&zip, vec![Some(zip.clone())])),
        ("mpc600s", release(&unknown, vec![Some(unknown.clone())])),
    ];
    let (result, _) = download_from(folder.path(), &systems, &CancellationToken::new(), |_| {});
    let (_, missing) = result.unwrap();
    assert_eq!(missing[0].reason, Reason::BadArchive);
}

#[test]
fn stops_without_sampleboot() {
    let folder = TempDir::new().unwrap();
    let zip = valid_zip();
    let systems = [
        ("sampleboot", release(&zip, vec![None, None, None])),
        ("melodee", release(&zip, vec![])),
    ];
    let (result, _) = download_from(folder.path(), &systems, &CancellationToken::new(), |_| {});
    assert!(matches!(result, Err(InstallError::Network { .. })));
    assert_eq!(fs::read_dir(folder.path()).unwrap().count(), 0);
}

#[test]
fn a_cut_download_continues_where_it_stopped() {
    let folder = TempDir::new().unwrap();
    let zip = valid_zip();
    let half = zip.len() / 2;
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let mut melodee = release(&zip, vec![]);
    melodee.files[0].url = format!("http://{}/a.zip", listener.local_addr().unwrap());
    let (total, content) = (zip.len(), zip.clone());
    let second_request = std::thread::spawn(move || {
        let answer = |head: String, body: &[u8]| {
            let (mut stream, _) = listener.accept().unwrap();
            let mut request = [0; 2048];
            let request_bytes = stream.read(&mut request).unwrap();
            let head = format!("HTTP/1.1 {head}\r\nConnection: close\r\n\r\n");
            stream.write_all(head.as_bytes()).unwrap();
            stream.write_all(body).unwrap();
            String::from_utf8_lossy(&request[..request_bytes]).to_lowercase()
        };
        answer(
            format!("200 OK\r\nContent-Length: {total}"),
            &content[..half],
        );
        answer(
            format!(
                "206 Partial Content\r\nContent-Length: {}\r\nContent-Range: bytes {half}-{}/{total}",
                total - half,
                total - 1
            ),
            &content[half..],
        )
    });
    let systems = [
        ("sampleboot", release(&zip, vec![Some(zip.clone())])),
        ("melodee", melodee),
    ];
    let (result, steps) = download_from(folder.path(), &systems, &CancellationToken::new(), |_| {});
    let (packages, missing) = result.unwrap();
    assert!(missing.is_empty());
    let packages = packages.unwrap();
    assert_eq!(fs::read(&packages.systems()[0].archives[0]).unwrap(), zip);
    assert!(
        second_request
            .join()
            .unwrap()
            .contains(&format!("range: bytes={half}-"))
    );
    assert!(steps.is_sorted_by_key(|progress| progress.percent));
}

#[test]
fn resumes_without_downloading_again() {
    let folder = TempDir::new().unwrap();
    let zip = valid_zip();
    let systems = [
        ("sampleboot", release(&zip, vec![Some(zip.clone())])),
        ("melodee", release(&zip, vec![Some(zip.clone()); 2])),
    ];
    let cancellation = CancellationToken::new();
    let (result, _) = download_from(folder.path(), &systems, &cancellation, |progress| {
        if matches!(
            progress.phase,
            Phase::Downloading {
                name: "Melodee",
                ..
            }
        ) {
            cancellation.cancel();
        }
    });
    assert!(matches!(result, Err(InstallError::Cancelled)));
    assert!(zip_path(folder.path(), source("sampleboot"), 0).exists());

    let (result, _) = download_from(folder.path(), &systems, &CancellationToken::new(), |_| {});
    let (packages, missing) = result.unwrap();
    assert!(missing.is_empty());

    let packages = packages.unwrap();
    let kept_files = &packages.all().next().unwrap().archives[0];
    let mut content = fs::read(kept_files).unwrap();
    content[40] ^= 1;
    fs::write(kept_files, content).unwrap();
    let file = &systems[0].1.files[0];
    assert!(!download::is_intact(
        kept_files,
        file,
        &CancellationToken::new()
    ));
}

#[test]
fn removes_what_is_no_longer_needed() {
    let parent = TempDir::new().unwrap();
    let folder = parent.path().join("downloads");
    let [sampleboot, melodee] = ["sampleboot", "melodee"].map(|id| Package {
        source: source(id),
        version: "1".into(),
        archives: vec![zip_path(&folder, source(id), 0)],
    });
    let archives = [&sampleboot, &melodee].map(|package| package.archives[0].clone());
    let packages = Plan::Menu {
        sampleboot,
        systems: vec![melodee],
    };
    fs::create_dir(&folder).unwrap();
    for archive in &archives {
        fs::write(archive, "zip").unwrap();
    }
    let missing = Missing {
        id: "sampqol",
        name: "SampQOL",
        reason: Reason::Network,
    };
    remove_used(&folder, &packages, &[missing]);
    assert!(archives[0].exists());
    assert!(!archives[1].exists());
    remove_used(&folder, &packages, &[]);
    assert!(!folder.exists());
}

#[test]
fn progress_and_outcome_reach_the_screen() {
    let missing = Missing {
        id: "sampqol",
        name: "SampQOL",
        reason: Reason::CorruptDownload,
    };
    let progress = Progress {
        percent: 28,
        phase: Phase::Downloading {
            name: "Melodee",
            retry: 1,
        },
        skipped: Some(missing.clone()),
    };
    let sent_progress =
        serde_json::json!({ "id": "sampqol", "name": "SampQOL", "reason": "corruptDownload" });
    assert_eq!(
        serde_json::to_value(progress).unwrap(),
        serde_json::json!({
            "percent": 28,
            "phase": { "kind": "downloading", "name": "Melodee", "retry": 1 },
            "skipped": sent_progress,
        })
    );
    let outcome = Outcome {
        installed: vec!["melodee"],
        missing: vec![missing],
        mode: Mode::Menu,
    };
    assert_eq!(
        serde_json::to_value(outcome).unwrap(),
        serde_json::json!({ "installed": ["melodee"], "missing": [sent_progress], "mode": "menu" })
    );
}

#[test]
#[ignore = "réseau et image disque"]
fn installs_on_a_disk_image() {
    let find_test_card = || {
        let cards = tauri::async_runtime::block_on(cards::list_cards());
        cards
            .into_iter()
            .find(|card| card.name == "MSEBTEST")
            .expect("image non montée")
    };
    let card = find_test_card();
    println!("{card:#?}");
    let mut releases = tauri::async_runtime::block_on(releases::fetch_all()).unwrap();
    let release = releases.get_mut("mpc600s").unwrap();
    release.files.truncate(1);
    release.download_bytes = release.files[0].bytes;

    let parent = TempDir::new().unwrap();
    let downloads = parent.path().join("downloads");
    let steps = Arc::new(Mutex::new(Vec::new()));
    for _ in 0..2 {
        let steps = Arc::clone(&steps);
        let outcome = tauri::async_runtime::block_on(run_installation(
            card.id.clone(),
            (
                Plan::Menu {
                    sampleboot: content::sampleboot(),
                    systems: vec![source("mpc600s")],
                },
                Vec::new(),
            ),
            &releases,
            downloads.clone(),
            CancellationToken::new(),
            move |progress| {
                steps
                    .lock()
                    .unwrap()
                    .push(serde_json::to_string(&progress).unwrap());
            },
        ))
        .unwrap();
        println!("{outcome:?}");
        assert_eq!(outcome.installed, ["mpc600s"]);
        assert!(!downloads.exists());
    }
    println!("{}", steps.lock().unwrap().join("\n"));
    let outcome = tauri::async_runtime::block_on(run_removal(
        card.id,
        vec![source("mpc600s")],
        CancellationToken::new(),
        |_| {},
    ))
    .unwrap();
    assert_eq!(outcome.mode, Mode::None);
    assert!(!card.root.join("autorun").exists());
    assert!(tauri::async_runtime::block_on(cards::eject_card(
        find_test_card().id
    )));
}

#[test]
fn installs_the_versions_shown_on_the_screen() {
    let installer = Installer::default();
    let version = |version: &str| Release {
        version: version.into(),
        ..release(b"abc", vec![])
    };
    let shown_release = |id: &str, release| Releases::from([(id.to_owned(), release)]);
    installer.remember(&shown_release("melodee", version("1")));
    installer.remember(&shown_release("sampqol", version("1")));
    installer.remember(&shown_release("melodee", version("2")));
    let known_releases = lock(&installer.releases);
    let versions: Vec<_> = known_releases
        .values()
        .map(|release| release.version.as_str())
        .collect();
    assert_eq!(versions, ["2", "1"]);
}

#[test]
fn keeps_only_a_whole_download() {
    let folder = TempDir::new().unwrap();
    let path = folder.path().join("a.zip");
    let mut file = release(b"abc", vec![]).files.remove(0);
    let never_cancelled = CancellationToken::new();
    assert!(!download::is_intact(&path, &file, &never_cancelled));
    for (content, is_intact) in [("abc", true), ("ab", false), ("abd", false)] {
        fs::write(&path, content).unwrap();
        assert_eq!(
            download::is_intact(&path, &file, &never_cancelled),
            is_intact,
            "{content}"
        );
    }
    fs::write(&path, "abc").unwrap();
    let already_cancelled = CancellationToken::new();
    already_cancelled.cancel();
    assert!(!download::is_intact(&path, &file, &already_cancelled));

    file.bytes = fs::metadata(folder.path()).unwrap().len();
    assert!(!download::is_intact(folder.path(), &file, &never_cancelled));
}

#[test]
fn a_cancelled_check_of_the_kept_files_stops_the_installation() {
    let folder = TempDir::new().unwrap();
    let release = release(b"abc", vec![]);
    let cancellation = CancellationToken::new();
    cancellation.cancel();
    let found = tauri::async_runtime::block_on(find_kept_files(
        folder.path(),
        &Plan::Direct((source("melodee"), &release)),
        &cancellation,
    ));
    assert!(matches!(found, Err(InstallError::Cancelled)));
}

#[test]
fn tells_the_computer_from_the_network() {
    let folder = TempDir::new().unwrap();
    let client = download::client().unwrap();
    let download_release = |release: &Release, destination: &Path| {
        let cancellation = CancellationToken::new();
        let transfer = download::download(
            &client,
            &release.files[0],
            destination,
            &cancellation,
            |_| {},
        );
        tauri::async_runtime::block_on(transfer)
    };
    let missing_folder_path = folder.path().join("absent/a.zip");
    let result = download_release(
        &release(b"abc", vec![Some(b"abc".to_vec())]),
        &missing_folder_path,
    );
    assert!(matches!(result, Err(InstallError::Computer { .. })));

    let full_disk_error = download::on_computer(std::io::ErrorKind::StorageFull.into());
    assert!(matches!(full_disk_error, InstallError::ComputerFull));

    let mut unreachable_release = release(b"abc", vec![]);
    unreachable_release.files[0].url = "http://127.0.0.1:0/a.zip".to_owned();
    let result = download_release(&unreachable_release, &folder.path().join("a.zip"));
    assert!(matches!(result, Err(InstallError::Network { .. })));
}

#[test]
fn a_computer_problem_stops_everything_without_another_try() {
    let parent = TempDir::new().unwrap();
    let zip = valid_zip();
    let systems = [
        ("sampleboot", release(&zip, vec![Some(zip.clone())])),
        ("melodee", release(&zip, vec![Some(zip.clone())])),
    ];
    let folder = parent.path().join("downloads");
    fs::create_dir(&folder).unwrap();
    let (result, steps) = download_from(&folder, &systems, &CancellationToken::new(), |progress| {
        if matches!(
            progress.phase,
            Phase::Downloading {
                name: "Melodee",
                ..
            }
        ) {
            let _ = fs::remove_dir_all(&folder);
        }
    });
    assert!(matches!(result, Err(InstallError::Computer { .. })));
    assert!(
        !steps
            .iter()
            .any(|step| matches!(step.phase, Phase::Downloading { retry: 1.., .. }))
    );
}

#[test]
fn can_be_cancelled_while_waiting_for_another_try() {
    let folder = TempDir::new().unwrap();
    let zip = valid_zip();
    let systems = [("sampleboot", release(&zip, vec![None]))];
    let cancellation = CancellationToken::new();
    let (result, _) = download_from(folder.path(), &systems, &cancellation, |progress| {
        if matches!(progress.phase, Phase::Downloading { retry: 1, .. }) {
            cancellation.cancel();
        }
    });
    assert!(matches!(result, Err(InstallError::Cancelled)));
}

#[test]
fn dates_what_it_sets_aside() {
    let timestamp = current_timestamp();
    let (day, time) = timestamp.split_once('-').unwrap();
    assert_eq!((day.len(), time.len()), (8, 6), "{timestamp}");
    assert!(
        day.starts_with("20")
            && day
                .bytes()
                .chain(time.bytes())
                .all(|byte| byte.is_ascii_digit())
    );
}

#[cfg(target_os = "macos")]
fn install_on(
    card_id: &str,
    folder: &Path,
    releases: &Releases,
    systems: &[&str],
    on_progress: impl Fn(&Progress, &CancellationToken) + Send + 'static,
) -> Result<Outcome, InstallError> {
    let cancellation = CancellationToken::new();
    let seen = cancellation.clone();
    tauri::async_runtime::block_on(async {
        let selection = Selection::new(&owned_ids(systems), &[])?;
        let (plan, removed) = prepare_card(card_id, selection, &cancellation).await?;
        run_installation(
            card_id.to_owned(),
            (plan.unwrap(), removed),
            releases,
            folder.to_owned(),
            cancellation,
            move |progress| on_progress(&progress, &seen),
        )
        .await
    })
}

fn releases_of(systems: Vec<(&str, Release)>) -> Releases {
    let named = |(id, release): (&str, Release)| (id.to_owned(), release);
    systems.into_iter().map(named).collect()
}

const NO_CARD: &str = "disk99999s1|absente|1";

#[test]
fn stops_before_downloading_when_it_cannot_succeed() {
    let parent = TempDir::new().unwrap();
    let folder = parent.path().join("downloads");
    let known_releases = releases_of(vec![
        ("sampleboot", release(b"abc", vec![])),
        ("melodee", release(b"abc", vec![])),
    ]);
    let install = |releases: &Releases, folder: &Path| {
        let plan = Plan::Menu {
            sampleboot: content::sampleboot(),
            systems: vec![source("melodee")],
        };
        tauri::async_runtime::block_on(run_installation(
            NO_CARD.to_owned(),
            (plan, Vec::new()),
            releases,
            folder.to_owned(),
            CancellationToken::new(),
            |_| {},
        ))
        .unwrap_err()
    };
    assert!(matches!(
        install(&known_releases, &folder),
        InstallError::CardGone
    ));

    let mut huge = known_releases.clone();
    huge.get_mut("melodee").unwrap().download_bytes = u64::MAX / 4;
    assert!(matches!(
        install(&huge, &folder),
        InstallError::ComputerFull
    ));

    let mut without = known_releases.clone();
    without.remove("sampleboot");
    assert!(matches!(
        install(&without, &folder),
        InstallError::Network { .. }
    ));

    let file = parent.path().join("fichier");
    fs::write(&file, "").unwrap();
    assert!(matches!(
        install(&known_releases, &file),
        InstallError::Computer { .. }
    ));
}

#[cfg(target_os = "macos")]
#[test]
fn installs_retries_and_recovers_on_a_real_volume() {
    let output = cards::tests::run_apart("installer::tests::child_installs_on_a_volume", true, "");
    let said = String::from_utf8_lossy(&output.stdout);
    assert!(output.status.success(), "{said}");
}

#[cfg(target_os = "macos")]
#[test]
#[ignore = "seulement avec une image disque"]
fn child_installs_on_a_volume() {
    use crate::cards::tests::Image;

    let image = Image::new("MSEBI", "64m");
    let card_at = |root: &Path| {
        let cards = tauri::async_runtime::block_on(cards::list_cards());
        cards.into_iter().find(|card| card.root == root).unwrap()
    };
    let id = card_at(&image.root).id;
    let parent = TempDir::new().unwrap();
    let folder = parent.path().join("downloads");
    let kept_files = |id: &str| zip_path(&folder, source(id), 0).exists();
    let mods = image.root.join("autorun/mods");
    let stage = image.root.join(".mseasyboot-tmp");
    let on_card = || files::files_in(&image.root.join("autorun")).unwrap_or_default();
    fs::write(image.root.join("projet.xpj"), "à moi").unwrap();

    let zip = valid_zip();
    let boot = system_zip(&[
        "SampleBoot-1/autorun.sh",
        "SampleBoot-1/autorun/autorun.json",
        "SampleBoot-1/autorun/autorun.sh",
        "SampleBoot-1/autorun/sampleboot/sampleboot-ui",
    ]);
    let once = |zip: &[u8]| release(zip, vec![Some(zip.to_vec())]);
    let silent = |zip: &[u8]| release(zip, vec![None; 3]);

    let releases = releases_of(vec![("sampleboot", once(&boot)), ("melodee", silent(&zip))]);
    let outcome = install_on(&id, &folder, &releases, &["melodee"], |_, _| {}).unwrap();
    assert!(outcome.installed.is_empty());
    assert_eq!(outcome.missing[0].reason, Reason::Network);
    assert_eq!(outcome.mode, Mode::Direct);
    assert!(on_card().is_empty());

    let releases = releases_of(vec![
        ("sampleboot", once(&boot)),
        ("sampqol", silent(&zip)),
        ("melodee", once(&zip)),
    ]);
    let wanted = ["sampqol", "melodee", "mpc600s"];
    let outcome = install_on(&id, &folder, &releases, &wanted, |_, _| {}).unwrap();
    assert_eq!(outcome.installed, ["melodee"]);
    let missing: Vec<_> = outcome.missing.iter().map(|missing| missing.id).collect();
    assert_eq!(missing, ["mpc600s", "sampqol"]);
    assert!(mods.join("Melodee-1/mseasyboot.json").exists());
    assert!(kept_files("sampleboot") && !kept_files("melodee"));

    let releases = releases_of(vec![
        ("sampleboot", release(&boot, vec![])),
        ("sampqol", once(&zip)),
    ]);
    let outcome = install_on(&id, &folder, &releases, &["sampqol"], |_, _| {}).unwrap();
    assert_eq!(outcome.installed, ["sampqol"]);
    assert!(outcome.missing.is_empty() && outcome.mode == Mode::Menu);
    assert!(mods.join("Melodee-1").exists() && mods.join("SampQOL-OS-v1").exists());
    assert!(!folder.exists());

    let before = on_card();
    let releases = releases_of(vec![("sampleboot", once(&boot)), ("mpc600s", once(&zip))]);
    let result = install_on(
        &id,
        &folder,
        &releases,
        &["mpc600s"],
        |progress, cancellation| {
            if matches!(progress.phase, Phase::Copying { .. }) {
                cancellation.cancel();
            }
        },
    );
    assert!(matches!(result, Err(InstallError::Cancelled)));
    assert_eq!(on_card(), before);
    assert!(!stage.exists());
    assert!(kept_files("sampleboot") && kept_files("mpc600s"));

    let root = image.root.clone();
    let result = install_on(&id, &folder, &releases, &["mpc600s"], move |progress, _| {
        if matches!(progress.phase, Phase::Copying { .. }) {
            Image::pull_out(&root);
        }
    });
    assert!(matches!(result, Err(InstallError::CardGone)), "{result:?}");
    assert!(kept_files("sampleboot") && kept_files("mpc600s"));
    let result = install_on(&id, &folder, &releases, &["mpc600s"], |_, _| {});
    assert!(matches!(result, Err(InstallError::CardGone)), "{result:?}");

    let mut others = Vec::new();
    image.attach();
    while card_at(&image.root).id == id {
        assert!(others.len() < 5, "la carte garde toujours la même place");
        Image::pull_out(&image.root);
        others.push(Image::new(&format!("MSEBO{}-", others.len()), "8m"));
        image.attach();
    }

    let prepared = stage.join("mods");
    let result = install_on(&id, &folder, &releases, &["mpc600s"], move |progress, _| {
        if progress.phase == Phase::Finishing {
            fs::remove_dir_all(&prepared).unwrap();
        }
    });
    assert!(
        matches!(result, Err(InstallError::CardFailure { .. })),
        "{result:?}"
    );
    assert_eq!(on_card(), before);
    assert!(kept_files("sampleboot") && kept_files("mpc600s"));
    let outcome = install_on(&id, &folder, &releases, &["mpc600s"], |_, _| {}).unwrap();
    assert_eq!(outcome.installed, ["mpc600s"]);
    assert!(mods.join("MPC-600-S-1/sampleboot.inplace").exists());
    assert!(mods.join("Melodee-1").exists());
    assert!(!folder.exists() && !stage.exists());

    let mut large = releases_of(vec![
        ("sampleboot", release(&boot, vec![])),
        ("melodee", release(&zip, vec![])),
    ]);
    large.get_mut("melodee").unwrap().download_bytes = 100 << 20;
    let result = install_on(&id, &folder, &large, &["melodee"], |_, _| {});
    assert!(matches!(result, Err(InstallError::CardFull)));

    let project = fs::read_to_string(image.root.join("projet.xpj")).unwrap();
    assert_eq!(project, "à moi");
}

#[cfg(target_os = "macos")]
#[test]
fn switches_between_one_and_several_systems_on_a_real_volume() {
    let name = "installer::tests::child_switches_on_a_volume";
    let output = cards::tests::run_apart(name, true, "");
    let said = String::from_utf8_lossy(&output.stdout);
    assert!(output.status.success(), "{said}");
}

#[cfg(target_os = "macos")]
#[test]
#[ignore = "seulement avec une image disque"]
fn child_switches_on_a_volume() {
    use crate::cards::tests::Image;

    let image = Image::new("MSEBS", "56m");
    let cards = tauri::async_runtime::block_on(cards::list_cards());
    let id = cards
        .into_iter()
        .find(|card| card.root == image.root)
        .unwrap()
        .id;
    let parent = TempDir::new().unwrap();
    let folder = parent.path().join("downloads");
    let project = image.root.join("projet.xpj");
    fs::write(&project, "à moi").unwrap();
    let on_card = |path: &str| image.root.join(path).exists();
    let content = || {
        let read = tauri::async_runtime::block_on(content::read_card(id.clone()));
        serde_json::to_value(read.unwrap()).unwrap()
    };
    let boot = system_zip(&[
        "SampleBoot-1/autorun.sh",
        "SampleBoot-1/autorun/autorun.json",
        "SampleBoot-1/autorun/autorun.sh",
        "SampleBoot-1/autorun/sampleboot/sampleboot-ui",
    ]);
    let melodee = system_zip(&["autorun.sh", "autorun/autorun.json", "autorun/melodee/app"]);
    let once = |zip: &[u8]| release(zip, vec![Some(zip.to_vec())]);

    let releases = releases_of(vec![("melodee", once(&melodee))]);
    let install = |releases: &Releases, system: &str| {
        install_on(&id, &folder, releases, &[system], |_, _| {}).unwrap()
    };
    let outcome = install(&releases, "melodee");
    assert_eq!(outcome.installed, ["melodee"]);
    assert_eq!(outcome.mode, Mode::Direct);
    assert!(on_card("autorun.sh") && on_card("autorun/melodee/app"));
    assert!(!on_card("autorun/sampleboot") && !on_card("autorun/mods"));
    assert_eq!(
        content()["direct"],
        serde_json::json!({ "id": "melodee", "version": "1", "isIncomplete": false })
    );

    let zip = valid_zip();
    let releases = releases_of(vec![("sampleboot", once(&boot)), ("sampqol", once(&zip))]);
    let outcome = install(&releases, "sampqol");
    assert_eq!(outcome.installed, ["sampqol"]);
    assert_eq!(outcome.mode, Mode::Menu);
    let both = content();
    assert!(both["direct"].is_null() && both["hasMenuSystems"] == true);
    let in_menu = both["inMenu"].as_array().unwrap();
    for system in ["melodee", "sampqol"] {
        assert!(in_menu.iter().any(|found| found["id"] == system), "{both}");
    }

    let releases = releases_of(vec![
        ("sampleboot", once(&boot)),
        ("melodee", once(&melodee)),
    ]);
    let outcome = install(&releases, "melodee");
    assert_eq!(outcome.mode, Mode::Menu);
    assert_eq!(content(), both);
    let names = files::names_in(&image.root).unwrap();
    assert!(
        !names
            .iter()
            .any(|name| name.to_string_lossy().contains("-before-")),
        "{names:?}"
    );

    let remove = |systems: &[&str]| {
        tauri::async_runtime::block_on(async {
            let cancellation = CancellationToken::new();
            let selection = Selection::new(&[], &owned_ids(systems)).unwrap();
            let (plan, removed) = prepare_card(&id, selection, &cancellation).await.unwrap();
            assert!(plan.is_none());
            run_removal(id.clone(), removed, cancellation, |_| {}).await
        })
        .unwrap()
    };
    assert_eq!(remove(&["melodee"]).mode, Mode::Menu);
    assert_eq!(content()["inMenu"].as_array().unwrap().len(), 1);
    assert_eq!(remove(&["sampqol"]).mode, Mode::None);
    let mut names = files::names_in(&image.root).unwrap();
    names.retain(|name| !name.to_string_lossy().starts_with('.'));
    assert_eq!(names, ["projet.xpj"]);
    let releases = releases_of(vec![("melodee", once(&melodee))]);
    install(&releases, "melodee");
    assert_eq!(remove(&["sampqol"]).mode, Mode::Direct);
    assert_eq!(remove(&["melodee"]).mode, Mode::None);
    assert!(!on_card("autorun") && !on_card("autorun.sh"));
    assert_eq!(fs::read_to_string(&project).unwrap(), "à moi");
}
