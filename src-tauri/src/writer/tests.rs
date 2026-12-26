use std::io::Write;

use tempfile::TempDir;
use zip::{ZipWriter, write::SimpleFileOptions};

use super::*;
use crate::{
    files::{
        files_in,
        tests::{Failure, fail_renames, renames, skip_sync},
    },
    releases::{SAMPLEBOOT, SOURCES},
};

const TIMESTAMP: &str = "20261225-120000";
const LAUNCHER: &str = "#!/bin/sh\n# SAMPLEBOOT\n";

struct FakeCard {
    downloads: TempDir,
    card: TempDir,
}

impl FakeCard {
    fn new() -> Self {
        Self::with_card(TempDir::new().unwrap())
    }

    fn with_card(card: TempDir) -> Self {
        Self {
            downloads: TempDir::new().unwrap(),
            card,
        }
    }

    fn zip(&self, name: &str, files: &[(&str, &str)]) -> PathBuf {
        let path = self.downloads.path().join(name);
        let mut zip = ZipWriter::new(fs::File::create(&path).unwrap());
        for (name, content) in files {
            zip.start_file(*name, SimpleFileOptions::default()).unwrap();
            zip.write_all(content.as_bytes()).unwrap();
        }
        zip.finish().unwrap();
        path
    }

    fn sampleboot(&self, content_mark: &str) -> Package {
        let zip = self.zip(
            &format!("sb-{content_mark}.zip"),
            &[
                ("SampleBoot-1/README.md", "doc"),
                ("SampleBoot-1/autorun.sh", "# starts SampleBoot"),
                ("SampleBoot-1/autorun/autorun.sh", LAUNCHER),
                ("SampleBoot-1/autorun/autorun.json", "{}"),
                ("SampleBoot-1/autorun/autorun.check", "x"),
                ("SampleBoot-1/autorun/mods/README.txt", content_mark),
                (
                    "SampleBoot-1/autorun/mods/_template/sampleboot.txt",
                    content_mark,
                ),
                (
                    "SampleBoot-1/autorun/sampleboot/sampleboot-ui",
                    content_mark,
                ),
                (
                    "SampleBoot-1/autorun/sampleboot/sampleboot.conf",
                    content_mark,
                ),
                (
                    "SampleBoot-1/autorun/sampleboot/firmware.txt",
                    "aa 1.3.0.12\nbb 1.4.0.8\n",
                ),
            ],
        );
        package(SAMPLEBOOT, "1", vec![zip])
    }

    fn melodee(&self, version: &str) -> Package {
        let zip = self.zip(
            &format!("m-{version}.zip"),
            &[
                ("autorun.sh", "top"),
                ("autorun/autorun.json", "{}"),
                ("autorun/melodee/app", version),
                ("autorun/._app", "macOS"),
            ],
        );
        package("melodee", version, vec![zip])
    }

    fn sampqol(&self) -> Package {
        let zip = self.zip(
            "qol.zip",
            &[("autorun.sh", "qol"), ("autorun/autorun.json", "{}")],
        );
        package("sampqol", "0.5.2", vec![zip])
    }

    fn mpc600s(&self, version: &str) -> Package {
        let system_zip = self.zip(
            &format!("600-{version}.zip"),
            &[
                ("autorun.sh", "600"),
                ("autorun/autorun.json", "{}"),
                ("autorun/mpc-os", version),
            ],
        );
        let stems_zip = self.zip("stems.zip", &[("MPC600S/stems/bass.bin", "bass")]);
        package("mpc600s", version, vec![system_zip, stems_zip])
    }

    fn write(&self, sampleboot: &Package, systems: &[Package]) -> Result<(), InstallError> {
        self.write_plan(&menu(sampleboot, systems))
    }

    fn write_direct(&self, system: Package) -> Result<(), InstallError> {
        self.write_plan(&Plan::Direct(system))
    }

    fn write_plan(&self, plan: &Plan<Package>) -> Result<(), InstallError> {
        self.write_plan_at(plan, TIMESTAMP)
    }

    fn write_plan_at(&self, plan: &Plan<Package>, timestamp: &str) -> Result<(), InstallError> {
        self.apply(installing(plan), timestamp)
    }

    fn remove(&self, ids: &[&str]) -> Result<(), InstallError> {
        let removed = sources(ids);
        let changes = Changes {
            plan: None,
            removed: &removed,
        };
        self.apply(changes, TIMESTAMP)
    }

    fn apply(&self, changes: Changes<'_>, timestamp: &str) -> Result<(), InstallError> {
        let cancellation = CancellationToken::new();
        write(
            self.card.path(),
            changes,
            u64::MAX,
            timestamp,
            &cancellation,
            |_| {},
        )
    }

    fn moved_names(&self) -> Vec<String> {
        let entries = fs::read_dir(self.card.path()).unwrap();
        let mut names: Vec<_> = entries
            .map(|entry| entry.unwrap().file_name().into_string().unwrap())
            .filter(|name| name.contains("-before-"))
            .collect();
        names.sort();
        names
    }

    fn write_file(&self, path: &str, content: &str) {
        let path = self.card.path().join(path);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, content).unwrap();
    }

    fn read_file(&self, path: &str) -> String {
        fs::read_to_string(self.card.path().join(path))
            .unwrap_or_else(|_| format!("absent : {path}"))
    }

    fn has_file(&self, path: &str) -> bool {
        self.card.path().join(path).exists()
    }

    fn files(&self) -> Vec<PathBuf> {
        files_in(self.card.path()).unwrap()
    }
}

fn installing(plan: &Plan<Package>) -> Changes<'_> {
    Changes {
        plan: Some(plan),
        removed: &[],
    }
}

fn sources(ids: &[&str]) -> Vec<&'static Source> {
    SOURCES
        .iter()
        .filter(|source| ids.contains(&source.id))
        .collect()
}

fn menu(sampleboot: &Package, systems: &[Package]) -> Plan<Package> {
    Plan::Menu {
        sampleboot: sampleboot.clone(),
        systems: systems.to_vec(),
    }
}

fn package(id: &str, version: &str, archives: Vec<PathBuf>) -> Package {
    let source = SOURCES.iter().find(|source| source.id == id).unwrap();
    Package {
        source,
        version: version.to_owned(),
        archives,
    }
}

#[test]
fn fills_an_empty_card() {
    let fake_card = FakeCard::new();
    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.melodee("1.1.0")])
        .unwrap();
    let moved_names = fake_card.moved_names();
    assert!(moved_names.is_empty());
    assert_eq!(fake_card.read_file("autorun/autorun.sh"), LAUNCHER);
    assert_eq!(fake_card.read_file("autorun.sh"), "# starts SampleBoot");
    assert_eq!(
        fake_card.read_file("autorun/mods/Melodee-1.1.0/autorun.sh"),
        "top"
    );
    assert_eq!(
        fake_card.read_file("autorun/mods/Melodee-1.1.0/autorun/melodee/app"),
        "1.1.0"
    );
    assert_eq!(
        fake_card.read_file("autorun/mods/Melodee-1.1.0/sampleboot.txt"),
        "Melodee 1.1.0\n"
    );
    assert!(!fake_card.has_file("autorun/mods/Melodee-1.1.0/autorun/._app"));
    assert!(!fake_card.has_file("README.md"));
    assert!(!fake_card.has_file(STAGING_FOLDER));
}

#[test]
fn puts_shared_folders_at_the_root_and_keeps_user_files() {
    let fake_card = FakeCard::new();
    fake_card.write_file("MPC600S/stems/bass.bin", "ancien");
    fake_card.write_file("MPC600S/Projects/song", "à moi");
    let system_zip = fake_card.zip(
        "600.zip",
        &[("autorun.sh", "top"), ("autorun/autorun.json", "{}")],
    );
    let stems_zip = fake_card.zip("stems.zip", &[("MPC600S/stems/bass.bin", "bass")]);
    let systems = [
        package("mpc600s", "2.3B", vec![system_zip, stems_zip]),
        fake_card.melodee("1"),
    ];
    fake_card
        .write(&fake_card.sampleboot("a"), &systems)
        .unwrap();
    assert_eq!(fake_card.read_file("MPC600S/Projects/song"), "à moi");
    assert_eq!(fake_card.read_file("MPC600S/stems/bass.bin"), "bass");
    assert!(fake_card.has_file("autorun/mods/MPC-600-S-2.3B/sampleboot.inplace"));
    assert!(!fake_card.has_file("autorun/mods/Melodee-1/sampleboot.inplace"));
}

#[test]
fn sets_another_autorun_aside() {
    let fake_card = FakeCard::new();
    fake_card.write_file("autorun/launcher.sh", "autre");
    fake_card.write_file("autorun.sh", "autre");
    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.melodee("1")])
        .unwrap();
    let moved_names = fake_card.moved_names();
    let names = [
        format!("autorun-before-sampleboot-{TIMESTAMP}"),
        format!("autorun.sh-before-sampleboot-{TIMESTAMP}"),
    ];
    assert_eq!(moved_names, names);
    assert_eq!(
        fake_card.read_file(&format!("{}/launcher.sh", names[0])),
        "autre"
    );
    assert_eq!(fake_card.read_file(&names[1]), "autre");
    assert!(!fake_card.has_file("autorun/launcher.sh"));
}

#[test]
fn updates_sampleboot_without_losing_settings() {
    let fake_card = FakeCard::new();
    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.melodee("1")])
        .unwrap();
    fake_card.write_file("autorun/sampleboot/sampleboot.conf", "réglé");
    fake_card.write_file("autorun/sampleboot/last", "Melodee");
    fake_card.write_file("autorun/sampleboot/firmware.txt", "cc 1.5\naa vieux\n");
    fake_card.write_file("autorun/mods/_template/sampleboot.txt", "à moi");
    fake_card.write_file("autorun/mods/Autre OS/autorun/autorun.sh", "autre");
    fake_card
        .write(&fake_card.sampleboot("b"), &[fake_card.melodee("1")])
        .unwrap();
    let moved_names = fake_card.moved_names();
    assert!(moved_names.is_empty());
    assert_eq!(fake_card.read_file("autorun/sampleboot/sampleboot-ui"), "b");
    assert_eq!(
        fake_card.read_file("autorun/sampleboot/sampleboot.conf"),
        "réglé"
    );
    assert_eq!(fake_card.read_file("autorun/sampleboot/last"), "Melodee");
    let firmwares = "aa 1.3.0.12\nbb 1.4.0.8\ncc 1.5\n";
    assert_eq!(
        fake_card.read_file("autorun/sampleboot/firmware.txt"),
        firmwares
    );
    assert_eq!(
        fake_card.read_file("autorun/mods/_template/sampleboot.txt"),
        "à moi"
    );
    assert_eq!(
        fake_card.read_file("autorun/mods/Autre OS/autorun/autorun.sh"),
        "autre"
    );
}

#[test]
fn installing_twice_changes_nothing() {
    let fake_card = FakeCard::new();
    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.melodee("1")])
        .unwrap();
    let files_before = fake_card.files();
    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.melodee("1")])
        .unwrap();
    assert_eq!(fake_card.files(), files_before);
}

#[test]
fn replaces_the_previous_version_but_not_user_files() {
    let fake_card = FakeCard::new();
    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.melodee("1")])
        .unwrap();
    fake_card.write_file("autorun/mods/Melodee-1/autorun/melodee/mon-kit", "à moi");
    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.melodee("2")])
        .unwrap();
    assert_eq!(
        fake_card.read_file("autorun/mods/Melodee-2/autorun/melodee/app"),
        "2"
    );
    assert_eq!(
        fake_card.read_file("autorun/mods/Melodee-2/autorun/melodee/mon-kit"),
        "à moi"
    );
    assert!(!fake_card.has_file("autorun/mods/Melodee-1"));
}

#[test]
fn a_users_file_never_replaces_a_new_one() {
    let fake_card = FakeCard::new();
    let sampleboot = fake_card.sampleboot("a");
    fake_card
        .write(&sampleboot, &[fake_card.melodee("1")])
        .unwrap();
    let old_version = "autorun/mods/Melodee-1/autorun";
    fake_card.write_file(&format!("{old_version}/kits/808/kick"), "à moi");
    fake_card.write_file(&format!("{old_version}/nouveau"), "à moi");
    let zip = fake_card.zip(
        "m-2.zip",
        &[
            ("autorun.sh", "top"),
            ("autorun/autorun.json", "{}"),
            ("autorun/kits/808/snare", "2"),
            ("autorun/nouveau", "2"),
        ],
    );
    fake_card
        .write(&sampleboot, &[package("melodee", "2", vec![zip])])
        .unwrap();
    let new_version = "autorun/mods/Melodee-2/autorun";
    assert_eq!(fake_card.read_file(&format!("{new_version}/nouveau")), "2");
    for (file, content) in [("kick", "à moi"), ("snare", "2")] {
        let path = format!("{new_version}/kits/808/{file}");
        assert_eq!(fake_card.read_file(&path), content);
    }
    let kept = format!("autorun/mods/_Melodee-1-{TIMESTAMP}");
    assert_eq!(
        files_in(&fake_card.card.path().join(kept)).unwrap(),
        [Path::new("autorun/nouveau")]
    );
}

#[test]
fn an_old_file_that_resists_does_not_stop_the_update() {
    let fake_card = FakeCard::new();
    let sampleboot = fake_card.sampleboot("a");
    fake_card
        .write(&sampleboot, &[fake_card.melodee("1")])
        .unwrap();
    let app_path = "autorun/mods/Melodee-1/autorun/melodee/app";
    fs::remove_file(fake_card.card.path().join(app_path)).unwrap();
    fake_card.write_file(&format!("{app_path}/note.txt"), "à moi");

    for _ in 0..2 {
        fake_card
            .write(&sampleboot, &[fake_card.melodee("2")])
            .unwrap();
        let mods_folder = fs::read_dir(fake_card.card.path().join("autorun/mods")).unwrap();
        let mut names: Vec<_> = mods_folder
            .map(|entry| entry.unwrap().file_name().into_string().unwrap())
            .filter(|name| name.contains("Melodee"))
            .collect();
        names.sort();
        let hidden_folder = format!("_Melodee-1-{TIMESTAMP}");
        assert_eq!(names, ["Melodee-2", &hidden_folder]);
        let note_path = format!("autorun/mods/{hidden_folder}/autorun/melodee/app/note.txt");
        assert_eq!(fake_card.read_file(&note_path), "à moi");
    }
}

#[test]
fn hides_a_folder_it_did_not_install() {
    let fake_card = FakeCard::new();
    fake_card.write_file("autorun/autorun.sh", LAUNCHER);
    fake_card.write_file("autorun/mods/Melodee-1/autorun/perso", "à moi");
    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.melodee("1")])
        .unwrap();
    assert_eq!(
        fake_card.read_file(&format!(
            "autorun/mods/_Melodee-1-{TIMESTAMP}/autorun/perso"
        )),
        "à moi"
    );
    assert_eq!(
        fake_card.read_file("autorun/mods/Melodee-1/autorun/melodee/app"),
        "1"
    );
}

#[test]
fn a_manifest_cannot_delete_outside_its_folder() {
    let fake_card = FakeCard::new();
    fake_card.write_file("autorun/autorun.sh", LAUNCHER);
    fake_card.write_file("projet.xpj", "à moi");
    let manifest = r#"{"id":"melodee","version":"0","files":["../../../projet.xpj"]}"#;
    fake_card.write_file("autorun/mods/vieux/mseasyboot.json", manifest);
    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.melodee("1")])
        .unwrap();
    assert_eq!(fake_card.read_file("projet.xpj"), "à moi");
}

#[cfg(unix)]
#[test]
fn a_link_on_the_card_never_leads_outside() {
    use std::os::unix::fs::symlink;

    let fake_card = FakeCard::new();
    let outside = TempDir::new().unwrap();
    let precious = outside.path().join("app");
    fs::write(&precious, "précieux").unwrap();
    let old_version = "autorun/mods/Melodee-1.0.0";
    fake_card
        .write(&fake_card.sampleboot("1"), &[fake_card.melodee("1.0.0")])
        .unwrap();
    let linked_folder = fake_card
        .card
        .path()
        .join(old_version)
        .join("autorun/melodee");
    fs::remove_dir_all(&linked_folder).unwrap();
    symlink(outside.path(), &linked_folder).unwrap();
    let firmwares = fake_card
        .card
        .path()
        .join("autorun/sampleboot/firmware.txt");
    fs::remove_file(&firmwares).unwrap();
    symlink(&precious, &firmwares).unwrap();

    fake_card
        .write(&fake_card.sampleboot("2"), &[fake_card.melodee("1.1.0")])
        .unwrap();
    assert_eq!(fs::read_to_string(&precious).unwrap(), "précieux");
    assert!(
        !fake_card
            .read_file("autorun/sampleboot/firmware.txt")
            .contains("précieux")
    );

    let linked_card = FakeCard::new();
    symlink(outside.path(), linked_card.card.path().join("autorun")).unwrap();
    assert!(matches!(
        linked_card.write(
            &linked_card.sampleboot("1"),
            &[linked_card.melodee("1.1.0")]
        ),
        Err(InstallError::CardFailure { .. })
    ));
    assert_eq!(fs::read_dir(outside.path()).unwrap().count(), 1);
}

#[test]
fn a_cancelled_copy_leaves_the_card_as_it_was() {
    let fake_card = FakeCard::new();
    fake_card.write_file("autorun/autre", "autre");
    let cancellation = CancellationToken::new();
    let packages = [fake_card.melodee("1")];
    let sampleboot = fake_card.sampleboot("a");
    let result = write(
        fake_card.card.path(),
        installing(&menu(&sampleboot, &packages)),
        u64::MAX,
        TIMESTAMP,
        &cancellation,
        |step| {
            if matches!(
                step,
                Step::Copying {
                    name: "Melodee",
                    ..
                }
            ) {
                cancellation.cancel();
            }
        },
    );
    assert!(matches!(result, Err(InstallError::Cancelled)));
    assert_eq!(fake_card.files(), [Path::new("autorun/autre")]);
    assert!(!fake_card.has_file(STAGING_FOLDER));
}

#[test]
fn a_failure_while_placing_changes_nothing() {
    let fake_card = FakeCard::new();
    let cancellation = CancellationToken::new();
    let packages = [fake_card.melodee("1")];
    let root = fake_card.card.path();
    let result = write(
        root,
        installing(&menu(&fake_card.sampleboot("a"), &packages)),
        u64::MAX,
        TIMESTAMP,
        &cancellation,
        |step| {
            if matches!(step, Step::Finishing) {
                fs::remove_dir_all(root.join(STAGING_FOLDER).join("mods")).unwrap();
            }
        },
    );
    assert!(matches!(result, Err(InstallError::CardFailure { .. })));
    assert!(fake_card.files().is_empty());

    fake_card
        .write(&fake_card.sampleboot("a"), &packages)
        .unwrap();
    assert_eq!(
        fake_card.read_file("autorun/mods/Melodee-1/autorun/melodee/app"),
        "1"
    );
}

#[test]
fn checks_a_system_without_writing() {
    let fake_card = FakeCard::new();
    let cancellation = CancellationToken::new();
    assert!(fake_card.sampleboot("a").check(&cancellation).is_ok());
    let valid_package = fake_card.melodee("contenu de Melodee");
    assert!(valid_package.check(&cancellation).is_ok());

    let zip = &valid_package.archives[0];
    let mut archive = zip::ZipArchive::new(fs::File::open(zip).unwrap()).unwrap();
    let offset = archive
        .by_name("autorun/melodee/app")
        .unwrap()
        .data_start()
        .unwrap();
    let mut content = fs::read(zip).unwrap();
    content[usize::try_from(offset).unwrap() + 5] ^= 1;
    fs::write(zip, content).unwrap();
    assert!(matches!(
        valid_package.check(&cancellation),
        Err(InstallError::BadArchive { .. })
    ));
}

#[test]
fn refuses_a_card_without_enough_room() {
    let fake_card = FakeCard::new();
    let cancellation = CancellationToken::new();
    let packages = [fake_card.melodee("1")];
    let result = write(
        fake_card.card.path(),
        installing(&menu(&fake_card.sampleboot("a"), &packages)),
        SAFETY_MARGIN_BYTES,
        TIMESTAMP,
        &cancellation,
        |_| {},
    );
    assert!(matches!(result, Err(InstallError::CardFull)));
    assert!(fake_card.files().is_empty());
}

#[test]
fn refuses_dangerous_paths() {
    for path in [
        "../dehors",
        "/dehors",
        "autorun/../../dehors",
        "C:dehors",
        "autorun\\dehors",
    ] {
        let fake_card = FakeCard::new();
        let zip = fake_card.zip(
            "piege.zip",
            &[("autorun/autorun.json", "{}"), (path, "piège")],
        );
        let result = fake_card.write(
            &fake_card.sampleboot("a"),
            &[package("melodee", "1", vec![zip])],
        );
        assert!(
            matches!(result, Err(InstallError::BadArchive { .. })),
            "{path}"
        );
        assert!(fake_card.files().is_empty(), "{path}");
    }
}

#[test]
fn refuses_an_archive_without_autorun() {
    let fake_card = FakeCard::new();
    let zip = fake_card.zip("vide.zip", &[("README.txt", "rien")]);
    let result = fake_card.write(
        &fake_card.sampleboot("a"),
        &[package("melodee", "1", vec![zip])],
    );
    assert!(matches!(result, Err(InstallError::BadArchive { .. })));
}

#[test]
fn removes_the_files_macos_adds_but_not_the_users() {
    let fake_card = FakeCard::new();
    let apple_double_header = "\0\u{5}\u{16}\u{7}";
    for path in ["._autorun.sh", "autorun/sampleboot/._x", "Projets/._a.xpj"] {
        fake_card.write_file(path, apple_double_header);
    }
    fake_card.write_file("autorun/autorun.sh", LAUNCHER);
    fake_card.write_file("autorun/._perso", "à moi");
    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.melodee("1")])
        .unwrap();
    assert!(!fake_card.has_file("._autorun.sh"));
    assert!(!fake_card.has_file("autorun/sampleboot/._x"));
    assert!(fake_card.has_file("Projets/._a.xpj"));
    assert!(fake_card.has_file("autorun/._perso"));
}

#[test]
fn replaces_a_version_installed_under_windows() {
    let fake_card = FakeCard::new();
    fake_card.write_file("autorun/autorun.sh", LAUNCHER);
    fake_card.write_file("autorun/mods/Melodee-1/autorun/melodee/app", "1");
    let manifest =
        r#"{"id":"melodee","version":"1","files":["autorun\\melodee\\app","mseasyboot.json"]}"#;
    fake_card.write_file("autorun/mods/Melodee-1/mseasyboot.json", manifest);
    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.melodee("2")])
        .unwrap();
    assert!(!fake_card.has_file("autorun/mods/Melodee-1"));
}

#[test]
fn a_windows_manifest_cannot_delete_outside_its_folder() {
    let fake_card = FakeCard::new();
    fake_card.write_file("autorun/autorun.sh", LAUNCHER);
    fake_card.write_file("projet.xpj", "à moi");
    let manifest = r#"{"id":"melodee","version":"0","files":["..\\..\\..\\projet.xpj"]}"#;
    fake_card.write_file("autorun/mods/vieux/mseasyboot.json", manifest);
    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.melodee("1")])
        .unwrap();
    assert_eq!(fake_card.read_file("projet.xpj"), "à moi");
}

#[test]
fn a_folder_renamed_in_lower_case_does_not_erase_the_new_one() {
    let fake_card = FakeCard::new();
    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.melodee("1")])
        .unwrap();
    let mods_folder = fake_card.card.path().join("autorun/mods");
    fs::rename(mods_folder.join("Melodee-1"), mods_folder.join("melodee-1")).unwrap();
    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.melodee("1")])
        .unwrap();
    assert_eq!(
        fake_card.read_file("autorun/mods/Melodee-1/autorun/melodee/app"),
        "1"
    );
}

#[test]
fn updates_despite_an_unreadable_firmware_list() {
    let fake_card = FakeCard::new();
    fake_card.write_file("autorun/autorun.sh", LAUNCHER);
    fake_card.write_file("autorun/sampleboot/firmware.txt", "");
    let firmware_list = fake_card
        .card
        .path()
        .join("autorun/sampleboot/firmware.txt");
    fs::write(&firmware_list, b"cc 1.5\n\xff\xfe\n").unwrap();
    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.melodee("1")])
        .unwrap();
    assert_eq!(
        fake_card.read_file("autorun/sampleboot/firmware.txt"),
        "aa 1.3.0.12\nbb 1.4.0.8\ncc 1.5\n"
    );
}

#[test]
fn refuses_names_windows_would_shorten() {
    for path in ["autorun/app.", "autorun/app ", "autorun/.. /x"] {
        let fake_card = FakeCard::new();
        let zip = fake_card.zip(
            "piege.zip",
            &[("autorun/autorun.json", "{}"), (path, "piège")],
        );
        let result = fake_card.write(
            &fake_card.sampleboot("a"),
            &[package("melodee", "1", vec![zip])],
        );
        assert!(
            matches!(result, Err(InstallError::BadArchive { .. })),
            "{path}"
        );
    }
}

#[test]
fn a_card_problem_reaches_the_screen_as_its_own_code() {
    let code_for = |kind: io::ErrorKind| {
        let error = InstallError::from(io::Error::from(kind));
        serde_json::to_value(error).unwrap()["code"].clone()
    };
    assert_eq!(code_for(io::ErrorKind::StorageFull), "cardFull");
    assert_eq!(code_for(io::ErrorKind::PermissionDenied), "accessDenied");
    assert_eq!(code_for(io::ErrorKind::ReadOnlyFilesystem), "cardLocked");
    assert_eq!(code_for(io::ErrorKind::NotConnected), "cardFailure");
}

#[test]
fn cancelling_after_the_last_byte_still_changes_nothing() {
    let fake_card = FakeCard::new();
    let cancellation = CancellationToken::new();
    let packages = [fake_card.melodee("1")];
    let result = write(
        fake_card.card.path(),
        installing(&menu(&fake_card.sampleboot("a"), &packages)),
        u64::MAX,
        TIMESTAMP,
        &cancellation,
        |step| {
            if matches!(step, Step::Copying { copied_bytes, total_bytes, .. } if copied_bytes == total_bytes)
            {
                cancellation.cancel();
            }
        },
    );
    assert!(matches!(result, Err(InstallError::Cancelled)));
    assert!(fake_card.files().is_empty());
}

#[test]
fn a_single_system_starts_directly() {
    let fake_card = FakeCard::new();
    fake_card.write_direct(fake_card.melodee("1.0.0")).unwrap();
    let moved_names = fake_card.moved_names();
    assert!(moved_names.is_empty());
    let files: Vec<_> = [
        ".mseasyboot.json",
        "autorun/autorun.json",
        "autorun/melodee/app",
        "autorun.sh",
    ]
    .map(PathBuf::from)
    .into();
    assert_eq!(fake_card.files(), files);

    fake_card.write_file("autorun/melodee/réglages", "à moi");
    fake_card.write_direct(fake_card.melodee("1.1.0")).unwrap();
    let moved_names = fake_card.moved_names();
    assert!(moved_names.is_empty());
    assert_eq!(fake_card.read_file("autorun/melodee/app"), "1.1.0");
    assert_eq!(fake_card.read_file("autorun/melodee/réglages"), "à moi");
    assert_eq!(fake_card.files().len(), files.len() + 1);
}

#[test]
fn a_direct_system_replaces_another_but_keeps_the_users_files() {
    let fake_card = FakeCard::new();
    let system_zip = fake_card.zip(
        "600.zip",
        &[
            ("autorun.sh", "600"),
            ("autorun/autorun.json", "{}"),
            ("autorun/mpc-os", "600"),
        ],
    );
    let stems_zip = fake_card.zip("stems.zip", &[("MPC600S/stems/bass.bin", "bass")]);
    fake_card.write_direct(fake_card.melodee("1")).unwrap();
    fake_card.write_file("autorun/melodee/réglages", "à moi");
    fake_card
        .write_direct(package("mpc600s", "2.3B", vec![system_zip, stems_zip]))
        .unwrap();
    let moved_names = fake_card.moved_names();
    let aside = format!("autorun-before-mpc600s-{TIMESTAMP}");
    assert_eq!(moved_names, [aside.as_str()]);
    assert_eq!(
        fake_card.read_file(&format!("{aside}/autorun/melodee/réglages")),
        "à moi"
    );
    assert!(!fake_card.has_file(&format!("{aside}/autorun/melodee/app")));
    assert!(!fake_card.has_file("autorun/melodee"));
    assert_eq!(fake_card.read_file("autorun.sh"), "600");
    assert_eq!(fake_card.read_file("MPC600S/stems/bass.bin"), "bass");
}

#[test]
fn a_direct_system_keeps_the_whole_menu_aside() {
    let fake_card = FakeCard::new();
    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.melodee("1")])
        .unwrap();
    let files_before = fake_card.files().len();
    fake_card.write_direct(fake_card.melodee("2")).unwrap();
    let moved_names = fake_card.moved_names();
    let aside = format!("autorun-before-melodee-{TIMESTAMP}");
    assert_eq!(moved_names, [aside.as_str()]);
    let app = format!("{aside}/autorun/mods/Melodee-1/autorun/melodee/app");
    assert_eq!(fake_card.read_file(&app), "1");
    assert_eq!(fake_card.read_file("autorun/melodee/app"), "2");
    assert_eq!(fake_card.files().len(), files_before + 3);
}

#[test]
fn a_direct_system_joins_the_menu() {
    let fake_card = FakeCard::new();
    fake_card.write_direct(fake_card.melodee("1.0.0")).unwrap();
    fake_card.write_file("autorun/melodee/réglages", "à moi");
    let other_zip = fake_card.zip(
        "qol.zip",
        &[("autorun.sh", "qol"), ("autorun/autorun.json", "{}")],
    );
    fake_card
        .write(
            &fake_card.sampleboot("a"),
            &[package("sampqol", "0.5.2", vec![other_zip])],
        )
        .unwrap();
    let moved_names = fake_card.moved_names();
    assert!(moved_names.is_empty());
    let folder = "autorun/mods/Melodee-1.0.0";
    assert_eq!(fake_card.read_file(&format!("{folder}/autorun.sh")), "top");
    assert_eq!(
        fake_card.read_file(&format!("{folder}/autorun/melodee/réglages")),
        "à moi"
    );
    assert_eq!(
        fake_card.read_file(&format!("{folder}/sampleboot.txt")),
        "Melodee 1.0.0\n"
    );
    let list = Manifest::read(&fake_card.card.path().join(DIRECT_MANIFEST_FILE)).unwrap();
    assert_eq!(list.unwrap().id, SAMPLEBOOT);
    assert_eq!(fake_card.read_file("autorun.sh"), "# starts SampleBoot");

    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.melodee("1.1.0")])
        .unwrap();
    assert!(!fake_card.has_file(&format!("{folder}/autorun/melodee/app")));
    assert!(fake_card.has_file("autorun/mods/Melodee-1.1.0/autorun/melodee/app"));
}

#[test]
fn a_direct_system_copied_by_hand_joins_the_menu() {
    let fake_card = FakeCard::new();
    fake_card.write_file("autorun/melodee/app", "à la main");
    fake_card.write_file("autorun.sh", "top");
    let other_zip = fake_card.zip(
        "qol.zip",
        &[("autorun.sh", "qol"), ("autorun/autorun.json", "{}")],
    );
    fake_card
        .write(
            &fake_card.sampleboot("a"),
            &[package("sampqol", "0.5.2", vec![other_zip])],
        )
        .unwrap();
    let moved_names = fake_card.moved_names();
    assert!(moved_names.is_empty());
    let folder = "autorun/mods/Melodee";
    assert_eq!(
        fake_card.read_file(&format!("{folder}/autorun/melodee/app")),
        "à la main"
    );
    assert_eq!(fake_card.read_file(&format!("{folder}/autorun.sh")), "top");
    assert_eq!(
        fake_card.read_file(&format!("{folder}/sampleboot.txt")),
        "Melodee\n"
    );
    assert!(!fake_card.has_file(&format!("{folder}/mseasyboot.json")));

    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.melodee("1.1.0")])
        .unwrap();
    assert!(!fake_card.has_file(folder));
    let hidden = format!("autorun/mods/_Melodee-{TIMESTAMP}/autorun/melodee/app");
    assert_eq!(fake_card.read_file(&hidden), "à la main");
}

#[test]
fn an_unknown_direct_system_is_set_aside() {
    let fake_card = FakeCard::new();
    fake_card.write_file("autorun/app", "autre");
    fake_card.write_file("autorun.sh", "autre");
    let manifest = r#"{"id":"autre","version":"1","files":["autorun/app","autorun.sh"]}"#;
    fake_card.write_file(".mseasyboot.json", manifest);
    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.melodee("1")])
        .unwrap();
    let moved_names = fake_card.moved_names();
    assert_eq!(moved_names.len(), 2);
    assert_eq!(
        fake_card.read_file(&format!("{}/app", moved_names[0])),
        "autre"
    );
}

#[test]
fn hides_the_same_system_copied_by_hand() {
    let fake_card = FakeCard::new();
    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.melodee("1")])
        .unwrap();
    fake_card.write_file("autorun/mods/Ma version/autorun/melodee/app", "à la main");
    fake_card.write_file("autorun/mods/Autre OS/autorun/app", "autre");
    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.melodee("2")])
        .unwrap();
    let hidden = format!("autorun/mods/_Ma version-{TIMESTAMP}/autorun/melodee/app");
    assert_eq!(fake_card.read_file(&hidden), "à la main");
    assert!(!fake_card.has_file("autorun/mods/Ma version"));
    assert!(fake_card.has_file("autorun/mods/Autre OS/autorun/app"));
}

#[test]
fn a_direct_system_without_a_launcher_joins_the_menu() {
    let fake_card = FakeCard::new();
    fake_card.write_file("autorun/melodee/app", "à la main");
    fake_card.write_file("autorun/autorun.sh", "script");
    let other = fake_card.sampqol();
    fake_card
        .write(&fake_card.sampleboot("a"), &[other])
        .unwrap();
    assert!(fake_card.moved_names().is_empty());
    let folder = "autorun/mods/Melodee";
    for (file, content) in [
        ("autorun/melodee/app", "à la main"),
        ("autorun/autorun.sh", "script"),
        ("sampleboot.txt", "Melodee\n"),
    ] {
        assert_eq!(fake_card.read_file(&format!("{folder}/{file}")), content);
    }
    assert!(!fake_card.has_file(&format!("{folder}/autorun.sh")));
}

#[test]
fn a_foreign_launcher_that_names_sampleboot_is_kept() {
    let fake_card = FakeCard::new();
    fake_card.write_file("autorun/launcher.sh", "autre");
    fake_card.write_file("autorun.sh", "comme SampleBoot, mais à moi");
    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.melodee("1")])
        .unwrap();
    assert_eq!(
        fake_card.read_file(&format!("autorun.sh-before-sampleboot-{TIMESTAMP}")),
        "comme SampleBoot, mais à moi"
    );
}

#[test]
fn shared_files_tell_whether_a_system_is_complete() {
    let fake_card = FakeCard::new();
    let version = || {
        let content = crate::content::read(fake_card.card.path()).unwrap();
        serde_json::to_value(content).unwrap()
    };
    fake_card.write_direct(fake_card.mpc600s("1")).unwrap();
    assert_eq!(version()["direct"]["version"], "1");
    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.sampqol()])
        .unwrap();
    assert_eq!(version()["inMenu"][0]["version"], "1");
    fs::remove_file(fake_card.card.path().join("MPC600S/stems/bass.bin")).unwrap();
    assert!(version()["inMenu"][0]["version"].is_null());

    fake_card.write_file("MPC600S/stems/bass.bin", "bass");
    let zip = fake_card.zip("nu.zip", &[("autorun/autorun.json", "{}")]);
    fake_card
        .write(
            &fake_card.sampleboot("a"),
            &[package("mpc600s", "2", vec![zip])],
        )
        .unwrap();
    assert!(!fake_card.has_file("autorun/mods/MPC-600-S-1"));
    assert!(fake_card.has_file("MPC600S/stems/bass.bin"));
}

#[test]
fn a_users_folder_in_the_way_of_a_shared_file_is_kept() {
    let fake_card = FakeCard::new();
    fake_card.write_file("MPC600S/stems/bass.bin/note", "à moi");
    fake_card.write_direct(fake_card.mpc600s("1")).unwrap();
    assert_eq!(fake_card.read_file("MPC600S/stems/bass.bin"), "bass");
    let kept = format!("MPC600S/stems/bass.bin-before-{TIMESTAMP}/note");
    assert_eq!(fake_card.read_file(&kept), "à moi");
}

type Contents = BTreeMap<PathBuf, String>;

fn contents(fake_card: &FakeCard) -> Contents {
    let read = |file: PathBuf| {
        let content = fs::read_to_string(fake_card.card.path().join(&file)).unwrap();
        (file, content)
    };
    fake_card.files().into_iter().map(read).collect()
}

fn direct_update(fake_card: &FakeCard) -> Work {
    fake_card.write_direct(fake_card.mpc600s("1")).unwrap();
    fake_card.write_file("autorun/kits/kick", "à moi");
    fake_card.write_file("MPC600S/stems/voix", "à moi");
    Work::install(Plan::Direct(fake_card.mpc600s("2")))
}

fn direct_to_menu(fake_card: &FakeCard) -> Work {
    direct_update(fake_card);
    Work::install(menu(
        &fake_card.sampleboot("a"),
        &[fake_card.melodee("1"), fake_card.mpc600s("2")],
    ))
}

fn direct_joining_a_menu(fake_card: &FakeCard) -> Work {
    direct_update(fake_card);
    Work::install(menu(&fake_card.sampleboot("a"), &[fake_card.melodee("1")]))
}

fn menu_update(fake_card: &FakeCard) -> Work {
    fake_card
        .write(
            &fake_card.sampleboot("a"),
            &[fake_card.melodee("1"), fake_card.mpc600s("1")],
        )
        .unwrap();
    fake_card.write_file("autorun/sampleboot/sampleboot.conf", "à moi");
    fake_card.write_file("autorun/mods/Melodee-1/autorun/kits/kick", "à moi");
    fake_card.write_file("autorun/mods/Melodee-1/autorun/melodee/kit", "à moi");
    Work::install(menu(
        &fake_card.sampleboot("b"),
        &[fake_card.melodee("2"), fake_card.mpc600s("2")],
    ))
}

fn menu_to_direct(fake_card: &FakeCard) -> Work {
    menu_update(fake_card);
    Work::install(Plan::Direct(fake_card.melodee("2")))
}

fn removal_from_menu(fake_card: &FakeCard) -> Work {
    menu_update(fake_card);
    Work::remove(&["melodee"], None)
}

fn removal_of_everything(fake_card: &FakeCard) -> Work {
    menu_update(fake_card);
    fake_card.write_file("autorun/sampleboot/sampleboot.conf", "réglé");
    fake_card.write_file("autorun/sampleboot/sampleboot.png", "à moi");
    fake_card.write_file("MPC600S/stems/voix", "à moi");
    Work::remove(&["melodee", "mpc600s"], None)
}

fn removal_of_a_direct_system(fake_card: &FakeCard) -> Work {
    direct_update(fake_card);
    Work::remove(&["mpc600s"], None)
}

fn direct_replacement(fake_card: &FakeCard) -> Work {
    direct_update(fake_card);
    Work::remove(&["mpc600s"], Some(Plan::Direct(fake_card.melodee("1"))))
}

fn direct_replaced_by_a_menu(fake_card: &FakeCard) -> Work {
    direct_update(fake_card);
    let systems = [fake_card.melodee("1"), fake_card.sampqol()];
    let plan = menu(&fake_card.sampleboot("a"), &systems);
    Work::remove(&["mpc600s"], Some(plan))
}

fn replacement_in_the_menu(fake_card: &FakeCard) -> Work {
    menu_update(fake_card);
    let systems = [fake_card.sampqol(), fake_card.mpc600s("2")];
    let plan = menu(&fake_card.sampleboot("b"), &systems);
    Work::remove(&["melodee"], Some(plan))
}

struct Work {
    plan: Option<Plan<Package>>,
    removed: Vec<&'static Source>,
}

impl Work {
    fn install(plan: Plan<Package>) -> Self {
        Self {
            plan: Some(plan),
            removed: Vec::new(),
        }
    }

    fn remove(ids: &[&str], plan: Option<Plan<Package>>) -> Self {
        Self {
            plan,
            removed: sources(ids),
        }
    }

    fn apply(&self, fake_card: &FakeCard, timestamp: &str) -> Result<(), InstallError> {
        let changes = Changes {
            plan: self.plan.as_ref(),
            removed: &self.removed,
        };
        fake_card.apply(changes, timestamp)
    }
}

type Prepare = fn(&FakeCard) -> Work;

const SITUATIONS: [Prepare; 11] = [
    direct_update,
    direct_to_menu,
    direct_joining_a_menu,
    menu_update,
    menu_to_direct,
    removal_from_menu,
    removal_of_everything,
    removal_of_a_direct_system,
    direct_replacement,
    direct_replaced_by_a_menu,
    replacement_in_the_menu,
];

fn prepared_card(prepare: Prepare) -> (FakeCard, Work, Contents) {
    let fake_card = FakeCard::new();
    fake_card.write_file("Projets/chanson.xpj", "à moi");
    let work = prepare(&fake_card);
    let before = contents(&fake_card);
    (fake_card, work, before)
}

fn users_files(files: &Contents) -> usize {
    files.values().filter(|content| *content == "à moi").count()
}

fn expected_after(prepare: Prepare) -> (usize, Contents) {
    let (fake_card, work, before) = prepared_card(prepare);
    fail_renames(None);
    work.apply(&fake_card, TIMESTAMP).unwrap();
    let count = renames();
    let after = contents(&fake_card);
    assert_eq!(users_files(&before), users_files(&after), "{after:#?}");
    assert!(!fake_card.has_file(STAGING_FOLDER));
    (count, after)
}

#[test]
fn a_failed_rename_leaves_the_card_as_it_was() {
    skip_sync();
    for prepare in SITUATIONS {
        let (count, expected) = expected_after(prepare);
        assert!(count > 1);
        for failing in 0..count {
            let (fake_card, work, before) = prepared_card(prepare);
            fail_renames(Some(Failure::Once(failing)));
            let result = work.apply(&fake_card, TIMESTAMP);
            fail_renames(None);
            assert!(
                matches!(result, Err(InstallError::CardFailure { .. })),
                "{failing} : {result:?}"
            );
            assert_eq!(contents(&fake_card), before, "{failing}");
            assert!(!fake_card.has_file(STAGING_FOLDER));

            work.apply(&fake_card, TIMESTAMP).unwrap();
            assert_eq!(contents(&fake_card), expected, "{failing}");
        }
    }
}

#[test]
fn a_cut_installation_is_resumed_at_the_next_pass() {
    skip_sync();
    for prepare in SITUATIONS {
        let (count, expected) = expected_after(prepare);
        for failing in 1..count {
            let (fake_card, work, _) = prepared_card(prepare);
            fail_renames(Some(Failure::From(failing)));
            let result = work.apply(&fake_card, TIMESTAMP);
            fail_renames(None);
            if failing == 1 {
                assert!(matches!(result, Err(InstallError::CardFailure { .. })));
                assert!(!fake_card.has_file(STAGING_FOLDER));
                continue;
            }
            assert!(
                matches!(result, Err(InstallError::Interrupted { .. })),
                "{failing} : {result:?}"
            );
            assert!(fake_card.has_file(STAGING_FOLDER));

            crate::staging::recover(fake_card.card.path(), TIMESTAMP).unwrap();
            assert_eq!(contents(&fake_card), expected, "{failing}");
            assert!(!fake_card.has_file(STAGING_FOLDER));
        }
    }
}

#[test]
fn what_the_user_adds_after_a_cut_is_never_lost() {
    skip_sync();
    for prepare in SITUATIONS {
        let (count, _) = expected_after(prepare);
        for failing in 2..count {
            let (fake_card, work, before) = prepared_card(prepare);
            fail_renames(Some(Failure::From(failing)));
            work.apply(&fake_card, TIMESTAMP).unwrap_err();
            fail_renames(None);
            fake_card.write_file("autorun/nouveau-kit", "à moi");
            crate::staging::recover(fake_card.card.path(), TIMESTAMP).unwrap();
            let after = contents(&fake_card);
            assert_eq!(users_files(&after), users_files(&before) + 1, "{failing}");
        }
    }
}

#[test]
fn an_installation_can_follow_a_cut_one() {
    skip_sync();
    for prepare in SITUATIONS {
        let (count, _) = expected_after(prepare);
        for failing in 2..count {
            let (fake_card, work, before) = prepared_card(prepare);
            fail_renames(Some(Failure::From(failing)));
            work.apply(&fake_card, TIMESTAMP).unwrap_err();
            fail_renames(None);
            work.apply(&fake_card, "20261225-130000").unwrap();
            let after = contents(&fake_card);
            assert_eq!(users_files(&after), users_files(&before), "{failing}");
            assert!(!fake_card.has_file(STAGING_FOLDER));
            let content = crate::content::read(fake_card.card.path()).unwrap();
            let content = serde_json::to_value(content).unwrap();
            for source in &work.removed {
                assert!(!content.to_string().contains(source.id), "{content}");
            }
            for system in work.plan.iter().flat_map(Plan::systems) {
                let found = match &work.plan {
                    Some(Plan::Direct(_)) => vec![&content["direct"]],
                    _ => content["inMenu"].as_array().unwrap().iter().collect(),
                };
                assert!(
                    found.iter().any(|found| found["id"] == system.source.id
                        && found["version"] == system.version),
                    "{failing} : {content}"
                );
            }
        }
    }
}

#[cfg(target_os = "macos")]
#[test]
fn a_cut_installation_is_resumed_on_a_real_volume() {
    let image = crate::cards::tests::Image::new("MSEBW", "48m");
    let without_macos_files = |fake_card: &FakeCard| {
        let mut files = fake_card.files();
        files.retain(|file| !files::has_macos_name(file));
        files
    };
    for prepare in [direct_to_menu, menu_update, removal_of_everything] {
        for failing in [None, Some(3), Some(4)] {
            let fake_card = FakeCard::with_card(TempDir::new_in(&image.root).unwrap());
            fake_card.write_file("Projets/chanson.xpj", "à moi");
            let work = prepare(&fake_card);
            let (_, expected) = expected_after(prepare);
            fail_renames(failing.map(Failure::From));
            let result = work.apply(&fake_card, TIMESTAMP);
            fail_renames(None);
            assert_eq!(result.is_err(), failing.is_some(), "{result:?}");
            crate::staging::recover(fake_card.card.path(), TIMESTAMP).unwrap();
            let expected: Vec<_> = expected.into_keys().collect();
            assert_eq!(without_macos_files(&fake_card), expected);
        }
    }
}

#[test]
fn removes_a_system_and_leaves_the_others() {
    let fake_card = FakeCard::new();
    let systems = [fake_card.melodee("1"), fake_card.mpc600s("1")];
    fake_card.write_file("Samples/kick.wav", "à moi");
    fake_card
        .write(&fake_card.sampleboot("a"), &systems)
        .unwrap();
    fake_card.write_file("MPC600S/projet", "à moi");
    fake_card.write_file("autorun/mods/MPC-600-S-1/autorun/kit", "à moi");
    fake_card.remove(&["mpc600s"]).unwrap();
    let aside = format!("autorun-before-removal-{TIMESTAMP}-MPC-600-S-1");
    assert_eq!(fake_card.moved_names(), [aside.as_str()]);
    let kept = format!("{aside}/autorun/kit");
    for path in ["Samples/kick.wav", "MPC600S/projet", kept.as_str()] {
        assert_eq!(fake_card.read_file(path), "à moi");
    }
    assert!(!fake_card.has_file("MPC600S/stems"));
    assert!(!fake_card.has_file(&format!("{aside}/{MANIFEST_FILE}")));
    assert!(fake_card.has_file("autorun/mods/Melodee-1/autorun/melodee/app"));
    assert_eq!(fake_card.read_file("autorun/autorun.sh"), LAUNCHER);
}

#[test]
fn removing_the_last_system_removes_sampleboot() {
    let fake_card = FakeCard::new();
    fake_card.write_file("projet.xpj", "à moi");
    let sampleboot = fake_card.sampleboot("a");
    for _ in 0..2 {
        fake_card
            .write(&sampleboot, &[fake_card.mpc600s("1")])
            .unwrap();
    }
    for file in FILES_WRITTEN_BY_SAMPLEBOOT {
        fake_card.write_file(file, "journal");
    }
    fake_card.remove(&["mpc600s"]).unwrap();
    assert_eq!(fake_card.files(), [Path::new("projet.xpj")]);
    let names = files::names_in(fake_card.card.path()).unwrap();
    assert_eq!(names, ["projet.xpj"]);
    fake_card.remove(&["mpc600s"]).unwrap();
}

#[test]
fn removes_a_direct_system() {
    let fake_card = FakeCard::new();
    fake_card.write_file("projet.xpj", "à moi");
    fake_card.write_direct(fake_card.mpc600s("1")).unwrap();
    fake_card.remove(&["melodee"]).unwrap();
    assert!(fake_card.has_file("autorun/mpc-os"));
    fake_card.remove(&["mpc600s"]).unwrap();
    assert_eq!(fake_card.files(), [Path::new("projet.xpj")]);
}

#[test]
fn a_menu_the_app_did_not_list_is_kept_aside() {
    let fake_card = FakeCard::new();
    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.melodee("1")])
        .unwrap();
    fs::remove_file(fake_card.card.path().join(DIRECT_MANIFEST_FILE)).unwrap();
    fake_card.write_file("autorun.sh", "autre");
    fake_card.remove(&["melodee"]).unwrap();
    let aside = format!("autorun-before-removal-{TIMESTAMP}");
    assert_eq!(fake_card.moved_names(), [aside.as_str()]);
    assert_eq!(
        fake_card.read_file(&format!("{aside}/autorun/autorun.sh")),
        LAUNCHER
    );
    assert_eq!(fake_card.read_file("autorun.sh"), "autre");
    assert!(!fake_card.has_file("autorun"));
}

#[test]
fn never_removes_what_was_copied_by_hand() {
    let fake_card = FakeCard::new();
    fake_card
        .write(&fake_card.sampleboot("a"), &[fake_card.mpc600s("1")])
        .unwrap();
    fake_card.write_file("autorun/mods/Mon 600/autorun/mpc-os", "à moi");
    fake_card.write_file("autorun/mods/Inconnu/autorun/app", "à moi");
    fake_card.remove(&["mpc600s"]).unwrap();
    assert!(!fake_card.has_file("autorun/mods/MPC-600-S-1"));
    assert!(fake_card.has_file("autorun/mods/Mon 600/autorun/mpc-os"));
    assert!(fake_card.has_file("autorun/mods/Inconnu/autorun/app"));
    assert_eq!(fake_card.read_file("MPC600S/stems/bass.bin"), "bass");
    assert_eq!(fake_card.read_file("autorun/autorun.sh"), LAUNCHER);
}

#[test]
fn a_list_cannot_remove_the_users_files_with_a_system() {
    let fake_card = FakeCard::new();
    fake_card.write_file("autorun/autorun.sh", LAUNCHER);
    fake_card.write_file("autorun/mods/Autre/autorun/app", "autre");
    fake_card.write_file("Samples/kick.wav", "à moi");
    fake_card.write_file("MPC600S/stems/bass.bin", "bass");
    fake_card.write_file("MPC600S/stems/._bass.bin", "\0\u{5}\u{16}\u{7}");
    let list = r#"{"id":"mpc600s","version":"1","files":["../../../Samples/kick.wav"],
        "shared":["Samples/kick.wav","MPC600S/../Samples/kick.wav","MPC600S/stems/bass.bin"]}"#;
    fake_card.write_file("autorun/mods/600/mseasyboot.json", list);
    fake_card.remove(&["mpc600s"]).unwrap();
    assert_eq!(fake_card.read_file("Samples/kick.wav"), "à moi");
    assert!(!fake_card.has_file("autorun/mods/600"));
    assert!(!fake_card.has_file("MPC600S"));
}

#[test]
fn a_full_card_does_not_prevent_a_removal() {
    let fake_card = FakeCard::new();
    fake_card.write_direct(fake_card.melodee("1")).unwrap();
    let removed = sources(&["melodee"]);
    let changes = Changes {
        plan: None,
        removed: &removed,
    };
    let cancellation = CancellationToken::new();
    write(
        fake_card.card.path(),
        changes,
        0,
        TIMESTAMP,
        &cancellation,
        |_| {},
    )
    .unwrap();
    assert!(fake_card.files().is_empty());
}
