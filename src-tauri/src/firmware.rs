use std::{
    fs::{self, File},
    io::Read,
    net::{Ipv4Addr, SocketAddr},
    path::{Path, PathBuf},
    process::Stdio,
    time::Duration,
};

use serde::Serialize;
use tokio::{io::AsyncReadExt, net::TcpStream, process::Command, time::timeout};

use crate::cards;

const KNOWN_FIRMWARES: [(&str, &str); 3] = [
    (
        "b6584cba76e416e432ad202509099d34373dc2c3d6a8fb625f5678bf0193b508",
        "1.3.0.12",
    ),
    (
        "2271252ffded26830546d4ee1852e39a2c1f4c574a40c47fba10b5a397727ec2",
        "1.4.0.7",
    ),
    (
        "473fb7260e597e61cc55d9d30595eb9d9aa1304ff1b88960e633ad19457dc91a",
        "1.4.0.8",
    ),
];

const DEVICE_ADDRESS: Ipv4Addr = Ipv4Addr::new(192, 168, 155, 1);
const PROBE_TIMEOUT: Duration = Duration::from_millis(700);
const SSH_TIMEOUT: Duration = Duration::from_secs(8);
const FINGERPRINT_COMMAND: &str = "sha256sum '/usr/bin/MPC Sample'";
const FINGERPRINT_SUFFIX: &str = "  /usr/bin/MPC Sample";

const DETECTED_FIRMWARE_FILE: &str = "autorun/sampleboot/detected-firmware.txt";
const MAX_ANSWER_BYTES: u64 = 256;

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum Source {
    Usb,
    Card,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
pub(crate) struct Detection {
    version: &'static str,
    source: Source,
}

#[tauri::command]
pub(crate) async fn detect_firmware() -> Option<Detection> {
    let (version, source) = match version_from_usb().await {
        Some(version) => (version, Source::Usb),
        None => (version_from_cards().await?, Source::Card),
    };
    Some(Detection { version, source })
}

fn known_version(fingerprint: &str) -> Option<&'static str> {
    KNOWN_FIRMWARES
        .iter()
        .find(|(known_fingerprint, _)| *known_fingerprint == fingerprint)
        .map(|(_, version)| *version)
}

fn single_line(bytes: &[u8]) -> Option<&str> {
    let text = std::str::from_utf8(bytes).ok()?;
    let line = text.strip_suffix('\n').unwrap_or(text);
    let line = line.strip_suffix('\r').unwrap_or(line);
    (!line.contains(['\n', '\r'])).then_some(line)
}

async fn version_from_usb() -> Option<&'static str> {
    let address = SocketAddr::from((DEVICE_ADDRESS, 22));
    timeout(PROBE_TIMEOUT, TcpStream::connect(address))
        .await
        .ok()?
        .ok()?;
    parse_sha256sum(&run_with_limit(ssh_command()?, SSH_TIMEOUT).await?)
}

fn parse_sha256sum(output: &[u8]) -> Option<&'static str> {
    known_version(single_line(output)?.strip_suffix(FINGERPRINT_SUFFIX)?)
}

fn ssh_program() -> Option<PathBuf> {
    if cfg!(windows) {
        let system_folder = PathBuf::from(std::env::var_os("SystemRoot")?);
        Some(system_folder.join(r"System32\OpenSSH\ssh.exe"))
    } else {
        Some(PathBuf::from("/usr/bin/ssh"))
    }
}

fn ssh_command() -> Option<Command> {
    let no_file = if cfg!(windows) { "NUL" } else { "/dev/null" };
    let mut command = Command::new(ssh_program()?);
    command.args(["-F", "none", "-n", "-T", "-a", "-x", "-p", "22"]);
    for option in [
        "BatchMode=yes",
        "ConnectTimeout=3",
        "ConnectionAttempts=1",
        "PreferredAuthentications=none",
        "PubkeyAuthentication=no",
        "IdentitiesOnly=yes",
        "IdentityFile=none",
        "IdentityAgent=none",
        "StrictHostKeyChecking=no",
        "UpdateHostKeys=no",
        &format!("UserKnownHostsFile={no_file}"),
        &format!("GlobalKnownHostsFile={no_file}"),
    ] {
        command.args(["-o", option]);
    }
    command
        .env_remove("SSH_AUTH_SOCK")
        .arg(format!("root@{DEVICE_ADDRESS}"))
        .arg(FINGERPRINT_COMMAND);
    #[cfg(windows)]
    command.creation_flags(0x0800_0000);
    Some(command)
}

async fn run_with_limit(mut command: Command, limit: Duration) -> Option<Vec<u8>> {
    let mut child = command
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .kill_on_drop(true)
        .spawn()
        .ok()?;
    let parsed_version = async {
        let mut output = Vec::new();
        let stdout = child.stdout.take()?;
        stdout
            .take(MAX_ANSWER_BYTES + 1)
            .read_to_end(&mut output)
            .await
            .ok()?;
        if output.len() as u64 > MAX_ANSWER_BYTES {
            return None;
        }
        child.wait().await.ok()?.success().then_some(output)
    };
    timeout(limit, parsed_version).await.ok()?
}

async fn version_from_cards() -> Option<&'static str> {
    let cards = cards::list_cards().await;
    let read_all_cards =
        move || version_if_all_agree(cards.iter().filter_map(|card| read_card(&card.root)));
    tauri::async_runtime::spawn_blocking(read_all_cards)
        .await
        .ok()?
}

fn read_card(root: &Path) -> Option<Option<&'static str>> {
    let path = root.join(DETECTED_FIRMWARE_FILE);
    if !fs::symlink_metadata(&path).ok()?.is_file() {
        return None;
    }
    let mut content = Vec::new();
    let read_result =
        File::open(path).and_then(|file| file.take(MAX_ANSWER_BYTES + 1).read_to_end(&mut content));
    Some(match read_result {
        Ok(_) if content.len() as u64 <= MAX_ANSWER_BYTES => parse_card_file(&content),
        _ => None,
    })
}

fn parse_card_file(content: &[u8]) -> Option<&'static str> {
    let (fingerprint, label) = single_line(content)?.split_once(' ')?;
    let is_valid_label = !label.is_empty() && label.bytes().all(|byte| byte.is_ascii_graphic());
    if is_valid_label {
        known_version(fingerprint)
    } else {
        None
    }
}

fn version_if_all_agree(
    mut answers: impl Iterator<Item = Option<&'static str>>,
) -> Option<&'static str> {
    let first = answers.next()??;
    answers
        .all(|parsed_version| parsed_version == Some(first))
        .then_some(first)
}

#[cfg(test)]
mod tests {
    use super::*;

    const FINGERPRINT_1_3: &str = KNOWN_FIRMWARES[0].0;
    const FINGERPRINT_1_4_0_7: &str = KNOWN_FIRMWARES[1].0;

    #[test]
    fn reads_the_answer_of_the_device() {
        let parsed_version = |text: String| parse_sha256sum(text.as_bytes());
        assert_eq!(
            parsed_version(format!("{FINGERPRINT_1_3}  /usr/bin/MPC Sample\n")),
            Some("1.3.0.12")
        );
        for wrong in [
            String::new(),
            FINGERPRINT_1_3.to_owned(),
            format!("{FINGERPRINT_1_3}  /usr/bin/other\n"),
            format!(" {FINGERPRINT_1_3}  /usr/bin/MPC Sample\n"),
            format!("hello\n{FINGERPRINT_1_3}  /usr/bin/MPC Sample\n"),
            format!("{FINGERPRINT_1_3}  /usr/bin/MPC Sample\nhello\n"),
            format!("{}  /usr/bin/MPC Sample\n", "0".repeat(64)),
        ] {
            assert_eq!(parsed_version(wrong.clone()), None, "{wrong:?}");
        }
        assert_eq!(parse_sha256sum(&[0xff, 0xfe]), None);
    }

    #[test]
    fn trusts_only_the_fingerprint_of_the_card() {
        let parsed_version = |text: String| parse_card_file(text.as_bytes());
        assert_eq!(
            parsed_version(format!("{FINGERPRINT_1_3} 1.3.0.12\n")),
            Some("1.3.0.12")
        );
        assert_eq!(
            parsed_version(format!("{FINGERPRINT_1_4_0_7} unknown\n")),
            Some("1.4.0.7")
        );
        for wrong in [
            String::new(),
            format!("{FINGERPRINT_1_3}\n"),
            format!("{FINGERPRINT_1_3} \n"),
            format!("{FINGERPRINT_1_3} 1.3.0.12 more\n"),
            format!("{FINGERPRINT_1_3} 1.3.0.12\n{FINGERPRINT_1_4_0_7} 1.4.0.7\n"),
            format!("{} 1.3.0.12\n", "0".repeat(64)),
        ] {
            assert_eq!(parsed_version(wrong.clone()), None, "{wrong:?}");
        }
    }

    #[test]
    fn says_nothing_when_cards_disagree() {
        let (older_version, newer_version) = (Some("1.3.0.12"), Some("1.4.0.8"));
        assert_eq!(version_if_all_agree([].into_iter()), None);
        assert_eq!(
            version_if_all_agree([older_version].into_iter()),
            older_version
        );
        assert_eq!(
            version_if_all_agree([older_version, older_version].into_iter()),
            older_version
        );
        assert_eq!(
            version_if_all_agree([older_version, newer_version].into_iter()),
            None
        );
        assert_eq!(
            version_if_all_agree([older_version, None].into_iter()),
            None
        );
        assert_eq!(
            version_if_all_agree([None, older_version].into_iter()),
            None
        );
    }

    #[test]
    fn reads_a_card_within_bounds() {
        let card = tempfile::tempdir().unwrap();
        assert_eq!(read_card(card.path()), None);
        let file = card.path().join(DETECTED_FIRMWARE_FILE);
        fs::create_dir_all(file.parent().unwrap()).unwrap();
        fs::write(&file, format!("{FINGERPRINT_1_3} 1.3.0.12\n")).unwrap();
        assert_eq!(read_card(card.path()), Some(Some("1.3.0.12")));
        fs::write(&file, format!("{FINGERPRINT_1_3} {}", "1".repeat(1000))).unwrap();
        assert_eq!(read_card(card.path()), Some(None));
    }

    #[test]
    fn answers_the_page_with_a_version_and_a_source() {
        let detection = Detection {
            version: "1.4.0.8",
            source: Source::Usb,
        };
        assert_eq!(
            serde_json::to_value(detection).unwrap(),
            serde_json::json!({ "version": "1.4.0.8", "source": "usb" })
        );
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn ssh_accepts_the_options() {
        let command = ssh_command().unwrap();
        let command = command.as_std();
        let output = std::process::Command::new(command.get_program())
            .arg("-G")
            .args(command.get_args())
            .output()
            .unwrap();
        assert!(output.status.success(), "{output:?}");
        let settings = String::from_utf8(output.stdout).unwrap();
        for expected in [
            "user root",
            "hostname 192.168.155.1",
            "batchmode yes",
            "pubkeyauthentication false",
            "preferredauthentications none",
            "identityagent none",
            "userknownhostsfile /dev/null",
            "globalknownhostsfile /dev/null",
            "stricthostkeychecking false",
        ] {
            assert!(
                settings.lines().any(|line| line == expected),
                "{expected}\n{settings}"
            );
        }
    }

    #[cfg(unix)]
    #[tokio::test]
    async fn stops_a_slow_chatty_or_failing_program() {
        let shell = |script: &str| {
            let mut command = Command::new("/bin/sh");
            command.args(["-c", script]);
            command
        };
        let limit = Duration::from_secs(5);
        assert_eq!(
            run_with_limit(shell("echo ok"), limit).await.as_deref(),
            Some(&b"ok\n"[..])
        );
        assert_eq!(run_with_limit(shell("echo ok; exit 1"), limit).await, None);
        assert_eq!(run_with_limit(shell("yes"), limit).await, None);
        assert_eq!(
            run_with_limit(shell("exec sleep 30"), Duration::from_millis(100)).await,
            None
        );
        assert_eq!(
            run_with_limit(Command::new("/nonexistent/ssh"), limit).await,
            None
        );
    }

    #[cfg(unix)]
    #[test]
    fn follows_no_link_and_survives_an_unreadable_file() {
        use std::os::unix::fs::{PermissionsExt, symlink};

        let card = tempfile::tempdir().unwrap();
        let file = card.path().join(DETECTED_FIRMWARE_FILE);
        fs::create_dir_all(file.parent().unwrap()).unwrap();
        let elsewhere = card.path().join("ailleurs");
        fs::write(&elsewhere, format!("{FINGERPRINT_1_3} 1.3.0.12\n")).unwrap();
        symlink(&elsewhere, &file).unwrap();
        assert_eq!(read_card(card.path()), None);

        fs::remove_file(&file).unwrap();
        fs::copy(&elsewhere, &file).unwrap();
        fs::set_permissions(&file, fs::Permissions::from_mode(0o000)).unwrap();
        assert_eq!(read_card(card.path()), Some(None));
    }

    #[cfg(target_os = "macos")]
    #[test]
    #[ignore = "seulement avec une image disque"]
    fn child_with_a_disk_image() {
        let name = std::env::var("MSEASYBOOT_TEST_IMAGE").unwrap();
        let cards = tauri::async_runtime::block_on(cards::list_cards());
        let card = cards.iter().find(|card| card.name == name).unwrap();
        assert_eq!(read_card(&card.root), Some(Some("1.3.0.12")));
        let expected = version_if_all_agree(cards.iter().filter_map(|card| read_card(&card.root)));
        assert_eq!(
            tauri::async_runtime::block_on(version_from_cards()),
            expected
        );
    }
}
