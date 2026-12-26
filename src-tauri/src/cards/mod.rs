use std::{
    io,
    path::PathBuf,
    process::{Command, Output, Stdio},
    thread,
    time::Duration,
};

use serde::Serialize;
use tokio::time::timeout;

use crate::{error::InstallError, staging};

#[cfg_attr(target_os = "macos", path = "macos.rs")]
#[cfg_attr(windows, path = "windows.rs")]
mod platform;

pub(crate) use platform::free_space;

const FORMATTED_NAME: &str = "MPC_SAMPLE";
const MOUNT_ATTEMPTS: usize = 20;
const MOUNT_DELAY: Duration = Duration::from_millis(500);
const FORMAT_LIMIT: Duration = Duration::from_secs(120);

fn run_with_limit(mut command: Command, limit: Duration) -> io::Result<Output> {
    command.stdin(Stdio::null());
    tauri::async_runtime::block_on(async {
        let output = tokio::process::Command::from(command)
            .kill_on_drop(true)
            .output();
        timeout(limit, output)
            .await
            .unwrap_or_else(|_| Err(io::ErrorKind::TimedOut.into()))
    })
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Card {
    pub id: String,
    pub name: String,
    pub file_system: String,
    pub total_bytes: u64,
    pub free_bytes: u64,
    pub writable: bool,
    #[serde(skip)]
    pub root: PathBuf,
}

impl Card {
    fn check(&self) -> Result<(), InstallError> {
        if !self.file_system.eq_ignore_ascii_case("exfat") {
            Err(InstallError::CardRejected)
        } else if !self.writable {
            Err(InstallError::CardLocked)
        } else {
            Ok(())
        }
    }
}

fn identity(id: &str) -> Option<&str> {
    let (_, identity) = id.split_once('|')?;
    (!identity.starts_with('|')).then_some(identity)
}

fn find_by_identity(cards: Vec<Card>, id: &str) -> Option<Card> {
    if let Some(card) = cards.iter().find(|card| card.id == id) {
        return Some(card.clone());
    }
    let wanted_identity = identity(id)?;
    let mut matching_cards = cards
        .into_iter()
        .filter(|card| identity(&card.id) == Some(wanted_identity));
    matching_cards
        .next()
        .filter(|_| matching_cards.next().is_none())
}

fn list() -> Vec<Card> {
    platform::list()
        .into_iter()
        .map(count_unfinished_as_free)
        .collect()
}

fn count_unfinished_as_free(mut card: Card) -> Card {
    card.free_bytes += staging::unfinished_bytes(&card.root);
    card
}

pub(crate) fn find(id: &str) -> Result<Card, InstallError> {
    let card = find_by_identity(list(), id).ok_or(InstallError::CardGone)?;
    card.check()?;
    Ok(card)
}

fn device(card: &Card) -> &str {
    card.id.split('|').next().unwrap_or_default()
}

fn formattable(cards: Vec<Card>, id: &str) -> Result<Card, InstallError> {
    let card = cards
        .into_iter()
        .find(|card| card.id == id)
        .ok_or(InstallError::CardGone)?;
    if !card.writable {
        Err(InstallError::CardLocked)
    } else if card.check().is_ok() {
        Err(InstallError::CardRejected)
    } else {
        Ok(card)
    }
}

pub(crate) fn format(id: &str) -> Result<Card, InstallError> {
    let card = formattable(platform::list(), id)?;
    platform::format(&card, FORMATTED_NAME)?;
    for _ in 0..MOUNT_ATTEMPTS {
        let formatted = list()
            .into_iter()
            .find(|candidate| device(candidate) == device(&card));
        if let Some(formatted) = formatted {
            formatted.check()?;
            return Ok(formatted);
        }
        thread::sleep(MOUNT_DELAY);
    }
    Err(InstallError::CardGone)
}

#[tauri::command]
pub(crate) async fn list_cards() -> Vec<Card> {
    tauri::async_runtime::spawn_blocking(list)
        .await
        .unwrap_or_default()
}

#[tauri::command]
pub(crate) async fn eject_card(card_id: String) -> bool {
    let eject = move || find(&card_id).is_ok_and(|card| platform::eject(&card));
    tauri::async_runtime::spawn_blocking(eject)
        .await
        .unwrap_or(false)
}

#[cfg(test)]
pub(crate) mod tests {
    use std::fs;

    use super::*;

    fn card(id: &str, file_system: &str, writable: bool) -> Card {
        Card {
            id: id.into(),
            name: String::new(),
            file_system: file_system.into(),
            total_bytes: 1,
            free_bytes: 1,
            writable,
            root: PathBuf::new(),
        }
    }

    #[test]
    fn finds_a_card_put_back_elsewhere() {
        let found = |ids: &[&str], id| {
            let cards = ids.iter().map(|id| card(id, "exFAT", true)).collect();
            find_by_identity(cards, id).map(|card| card.id)
        };
        assert_eq!(
            found(&["disk5s1|A|1", "disk6s1|B|1"], "disk4s1|A|1").as_deref(),
            Some("disk5s1|A|1")
        );
        assert_eq!(found(&["disk4s1|B|1"], "disk4s1|A|1"), None);
        assert_eq!(found(&["disk5s1|A|1", "disk6s1|A|1"], "disk4s1|A|1"), None);
        assert_eq!(found(&["disk5s1||1"], "disk4s1||1"), None);
    }

    #[test]
    fn tells_a_locked_card_from_a_wrong_format() {
        assert!(card("a", "exFAT", true).check().is_ok());
        assert!(matches!(
            card("a", "exFAT", false).check(),
            Err(InstallError::CardLocked)
        ));
        assert!(matches!(
            card("a", "FAT32", false).check(),
            Err(InstallError::CardRejected)
        ));
    }

    #[test]
    fn formats_only_the_exact_card_in_a_wrong_format() {
        let cards = || {
            vec![
                card("disk5s1|A|1", "FAT32", true),
                card("disk6s1|B|1", "exFAT", true),
                card("disk7s1|C|1", "FAT32", false),
            ]
        };
        assert!(formattable(cards(), "disk5s1|A|1").is_ok());
        assert!(matches!(
            formattable(cards(), "disk6s1|B|1"),
            Err(InstallError::CardRejected)
        ));
        assert!(matches!(
            formattable(cards(), "disk7s1|C|1"),
            Err(InstallError::CardLocked)
        ));
        for elsewhere in ["disk4s1|A|1", "disk5s1|Z|1", "disk5s1|A|2", ""] {
            assert!(matches!(
                formattable(cards(), elsewhere),
                Err(InstallError::CardGone)
            ));
        }
    }

    #[cfg(target_os = "macos")]
    #[test]
    #[ignore = "seulement avec une image disque"]
    fn child_formats_a_volume() {
        let image = Image::with_format("MSEBF", "64m", "MS-DOS FAT32");
        fs::write(image.root.join("ancien.txt"), "ancien").unwrap();
        let before = list()
            .into_iter()
            .find(|card| card.root == image.root)
            .unwrap();
        assert_eq!(before.file_system, "FAT32");
        let formatted = format(&before.id).unwrap();
        let _eject_at_the_end = MountedVolume(formatted.root.clone());
        assert_eq!(formatted.file_system, "exFAT");
        assert_eq!(formatted.name, FORMATTED_NAME);
        assert!(!formatted.root.join("ancien.txt").exists());
        assert!(matches!(format(&before.id), Err(InstallError::CardGone)));
        assert!(matches!(
            format(&formatted.id),
            Err(InstallError::CardRejected)
        ));
    }

    #[cfg(target_os = "macos")]
    struct MountedVolume(PathBuf);

    #[cfg(target_os = "macos")]
    impl Drop for MountedVolume {
        fn drop(&mut self) {
            Image::pull_out(&self.0);
        }
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn formats_a_real_volume() {
        run_apart("cards::tests::child_formats_a_volume", true, "");
    }

    #[test]
    fn counts_the_leftover_of_a_cut_installation_as_free() {
        let root = tempfile::TempDir::new().unwrap();
        let card = Card {
            id: String::new(),
            name: String::new(),
            file_system: "exFAT".into(),
            total_bytes: 100,
            free_bytes: 10,
            writable: true,
            root: root.path().to_owned(),
        };
        assert_eq!(count_unfinished_as_free(card.clone()).free_bytes, 10);
        let stage = root.path().join(".mseasyboot-tmp/mods/Melodee-1");
        fs::create_dir_all(&stage).unwrap();
        fs::write(stage.join("app"), [0; 30]).unwrap();
        fs::write(root.path().join("projet.xpj"), [0; 5]).unwrap();
        assert_eq!(count_unfinished_as_free(card).free_bytes, 40);
    }

    #[test]
    fn a_card_that_left_cannot_be_used() {
        let missing_card = "disk99999s1|absente|1";
        assert!(matches!(find(missing_card), Err(InstallError::CardGone)));
        assert!(!tauri::async_runtime::block_on(eject_card(
            missing_card.to_owned()
        )));
    }

    #[test]
    fn never_sends_the_place_of_the_card_to_the_page() {
        let sent_card = serde_json::to_value(card("a", "exFAT", true)).unwrap();
        assert_eq!(
            sent_card,
            serde_json::json!({
                "id": "a",
                "name": "",
                "fileSystem": "exFAT",
                "totalBytes": 1,
                "freeBytes": 1,
                "writable": true,
            })
        );
    }

    #[cfg(target_os = "macos")]
    fn image_name() -> String {
        std::env::var("MSEASYBOOT_TEST_IMAGE").unwrap()
    }

    #[cfg(target_os = "macos")]
    #[test]
    #[ignore = "seulement avec une image disque"]
    fn child_with_a_disk_image() {
        let cards = tauri::async_runtime::block_on(list_cards());
        let card = cards.iter().find(|card| card.name == image_name()).unwrap();
        assert_eq!((card.file_system.as_str(), card.writable), ("exFAT", true));
        assert!(card.free_bytes > 0 && card.free_bytes < card.total_bytes);
        assert_eq!(find(&card.id).unwrap().root, card.root);

        assert!(tauri::async_runtime::block_on(eject_card(card.id.clone())));
        assert!(!card.root.exists());
        assert!(matches!(find(&card.id), Err(InstallError::CardGone)));
    }

    #[cfg(target_os = "macos")]
    pub(crate) struct Image {
        folder: tempfile::TempDir,
        pub root: PathBuf,
    }

    #[cfg(target_os = "macos")]
    impl Image {
        pub(crate) fn new(name: &str, size: &str) -> Self {
            Self::with_format(name, size, "ExFAT")
        }

        fn with_format(name: &str, size: &str, file_system: &str) -> Self {
            let name = format!("{name}{}", std::process::id());
            let image = Self {
                folder: tempfile::TempDir::new().unwrap(),
                root: PathBuf::from("/Volumes").join(&name),
            };
            image.hdiutil(&[
                "create",
                "-size",
                size,
                "-fs",
                file_system,
                "-layout",
                "MBRSPUD",
                "-volname",
                &name,
            ]);
            image.attach();
            image
        }

        fn hdiutil(&self, args: &[&str]) {
            const ATTEMPTS: usize = 3;
            for attempt in 1..=ATTEMPTS {
                let output = Command::new("/usr/bin/hdiutil")
                    .args(args)
                    .arg(self.folder.path().join("carte.dmg"))
                    .output()
                    .unwrap();
                if output.status.success() {
                    return;
                }
                assert!(attempt < ATTEMPTS, "{output:?}");
                thread::sleep(Duration::from_secs(1));
            }
        }

        pub(crate) fn attach(&self) {
            self.hdiutil(&["attach", "-nobrowse"]);
        }

        pub(crate) fn pull_out(root: &std::path::Path) {
            if root.exists() {
                let _ = Command::new("/usr/bin/hdiutil")
                    .args(["detach", "-force"])
                    .arg(root)
                    .output();
            }
        }
    }

    #[cfg(target_os = "macos")]
    impl Drop for Image {
        fn drop(&mut self) {
            Self::pull_out(&self.root);
        }
    }

    #[cfg(target_os = "macos")]
    pub(crate) fn run_apart(test: &str, accepts_images: bool, image: &str) -> Output {
        let output = run_child(test, accepts_images, image);
        let said = String::from_utf8_lossy(&output.stdout);
        assert!(output.status.success(), "{output:?}");
        assert!(said.contains("1 passed"), "{test} n'a pas tourné : {said}");
        output
    }

    #[cfg(target_os = "macos")]
    #[test]
    #[should_panic(expected = "n'a pas tourné")]
    fn notices_a_test_that_does_not_exist() {
        run_apart("cards::tests::absent", false, "");
    }

    #[cfg(unix)]
    #[test]
    fn stops_a_program_that_never_ends() {
        let shell = |script: &str| {
            let mut command = Command::new("/bin/sh");
            command.args(["-c", script]);
            command
        };
        let output = run_with_limit(shell("cat; echo fini"), Duration::from_secs(10)).unwrap();
        assert_eq!(output.stdout, b"fini\n");

        let folder = tempfile::tempdir().unwrap();
        let witness = folder.path().join("encore-la");
        let script = format!("sleep 1; touch '{}'", witness.display());
        let stopped = run_with_limit(shell(&script), Duration::from_millis(50));
        assert_eq!(stopped.unwrap_err().kind(), io::ErrorKind::TimedOut);
        thread::sleep(Duration::from_millis(1500));
        assert!(!witness.exists());
    }

    #[cfg(target_os = "macos")]
    fn run_child(test: &str, accepts_images: bool, image: &str) -> Output {
        let mut command = Command::new(std::env::current_exe().unwrap());
        command
            .args(["--ignored", "--exact", test])
            .env("MSEASYBOOT_TEST_IMAGE", image)
            .env_remove("MSEASYBOOT_DISK_IMAGES");
        if accepts_images {
            command.env("MSEASYBOOT_DISK_IMAGES", "1");
        }
        command.output().unwrap()
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn finds_reads_and_ejects_a_real_volume() {
        let image = Image::new("MSEBC", "8m");
        let detected = image.root.join("autorun/sampleboot");
        fs::create_dir_all(&detected).unwrap();
        fs::write(
            detected.join("detected-firmware.txt"),
            "b6584cba76e416e432ad202509099d34373dc2c3d6a8fb625f5678bf0193b508 1.3.0.12\n",
        )
        .unwrap();
        let name = image.root.file_name().unwrap().to_str().unwrap();

        let ejects = "cards::tests::child_with_a_disk_image";
        let refused = run_child(ejects, false, name);
        let said = String::from_utf8_lossy(&refused.stdout);
        assert!(!refused.status.success(), "image proposée sans la variable");
        assert!(said.contains("1 failed"), "{said}");
        run_apart("firmware::tests::child_with_a_disk_image", true, name);
        run_apart(ejects, true, name);
    }
}
