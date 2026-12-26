use std::{
    collections::BTreeMap,
    fs, io,
    path::{Path, PathBuf},
};

use serde::Serialize;

use crate::{
    background::blocking,
    cards,
    error::InstallError,
    files,
    manifest::{DIRECT_MANIFEST_FILE, MANIFEST_FILE, Manifest},
    releases::{SOURCES, Source},
};

const SAMPLEBOOT_MARKERS: [&str; 2] = ["# SAMPLEBOOT", "# MPC_BOOT_SELECTOR"];
const SCRIPT_MOST_BYTES: u64 = 1024 * 1024;

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Installed {
    id: &'static str,
    version: Option<String>,
    is_incomplete: bool,
}

#[derive(Debug, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct CardContent {
    in_menu: Vec<Installed>,
    direct: Option<Installed>,
    has_menu_systems: bool,
    has_other_systems: bool,
}

impl CardContent {
    pub(crate) fn needs_menu(&self, systems: &[&Source], removed: &[&Source]) -> bool {
        let joins_another = self.direct.as_ref().is_some_and(|direct| {
            !systems
                .iter()
                .chain(removed)
                .any(|source| direct.is(source))
        });
        self.has_menu_systems || joins_another || systems.len() > 1
    }

    pub(crate) fn has_menu_systems(&self) -> bool {
        self.has_menu_systems
    }

    pub(crate) fn has_direct_system(&self) -> bool {
        self.direct.is_some()
    }

    pub(crate) fn holds(&self, source: &Source) -> bool {
        self.in_menu
            .iter()
            .chain(&self.direct)
            .any(|installed| installed.is(source))
    }
}

pub(crate) fn has_text(path: &Path, texts: &[&str]) -> io::Result<bool> {
    let content = files::read_start(path, SCRIPT_MOST_BYTES)?.unwrap_or_default();
    let content = String::from_utf8_lossy(&content);
    Ok(texts.iter().any(|text| content.contains(text)))
}

pub(crate) fn has_menu(root: &Path) -> io::Result<bool> {
    has_text(&root.join("autorun/autorun.sh"), &SAMPLEBOOT_MARKERS)
}

pub(crate) fn direct_manifest(root: &Path) -> io::Result<Option<Manifest>> {
    if has_menu(root)? {
        return Ok(None);
    }
    match Manifest::read(&root.join(DIRECT_MANIFEST_FILE))? {
        Some(manifest) if manifest.is_complete(root, root)? => Ok(Some(manifest)),
        _ => Ok(None),
    }
}

pub(crate) fn sampleboot() -> &'static Source {
    let [sampleboot, ..] = &SOURCES;
    sampleboot
}

pub(crate) fn systems() -> impl Iterator<Item = &'static Source> {
    SOURCES.iter().skip(1)
}

pub(crate) struct DirectSystem {
    pub source: &'static Source,
    pub manifest: Option<Manifest>,
}

pub(crate) fn direct_system(root: &Path) -> io::Result<Option<DirectSystem>> {
    if has_menu(root)? {
        return Ok(None);
    }
    if let Some(manifest) = direct_manifest(root)?
        && let Some(source) = systems().find(|source| source.id == manifest.id)
    {
        return Ok(Some(DirectSystem {
            source,
            manifest: Some(manifest),
        }));
    }
    Ok(recognize_files(root)?.map(|source| DirectSystem {
        source,
        manifest: None,
    }))
}

fn recognize_files(folder: &Path) -> io::Result<Option<&'static Source>> {
    for source in systems() {
        if files::is_present(&folder.join("autorun").join(source.own_file))? {
            return Ok(Some(source));
        }
    }
    Ok(None)
}

fn recognize_name(folder: &Path) -> Option<&'static Source> {
    let name: String = folder
        .file_name()?
        .to_string_lossy()
        .chars()
        .filter(char::is_ascii_alphanumeric)
        .map(|character| character.to_ascii_lowercase())
        .collect();
    systems().find(|source| name.contains(source.id))
}

pub(crate) fn identify(folder: &Path, root: &Path) -> io::Result<Option<Installed>> {
    if let Some(manifest) = Manifest::read(&folder.join(MANIFEST_FILE))? {
        let Some(source) = systems().find(|source| source.id == manifest.id) else {
            return Ok(None);
        };
        let is_complete = manifest.is_complete(folder, root)?;
        return Ok(Some(Installed {
            id: source.id,
            version: is_complete.then_some(manifest.version),
            is_incomplete: !is_complete,
        }));
    }
    let source = recognize_files(folder)?.or_else(|| recognize_name(folder));
    Ok(source.map(|source| Installed {
        id: source.id,
        version: None,
        is_incomplete: false,
    }))
}

impl Installed {
    pub(crate) fn is(&self, source: &Source) -> bool {
        self.id == source.id
    }
}

pub(crate) fn mod_folders(root: &Path) -> io::Result<Vec<PathBuf>> {
    let mods_folder = root.join("autorun").join("mods");
    if !files::is_folder(&mods_folder)? {
        return Ok(Vec::new());
    }
    let mut folders = Vec::new();
    for name in files::names_in(&mods_folder)? {
        let path = mods_folder.join(name);
        if files::is_folder(&path)? {
            folders.push(path);
        }
    }
    Ok(folders)
}

pub(crate) fn is_shown(folder: &Path) -> bool {
    folder.file_name().is_some_and(|name| {
        let name = name.to_string_lossy();
        !name.starts_with(['_', '.'])
    })
}

pub(crate) fn read(root: &Path) -> io::Result<CardContent> {
    let content = if has_menu(root)? {
        read_menu(root)?
    } else {
        let listed = Manifest::read(&root.join(DIRECT_MANIFEST_FILE))?;
        let direct = direct_system(root)?.map(|direct| Installed {
            id: direct.source.id,
            is_incomplete: direct.manifest.is_none()
                && listed.is_some_and(|manifest| manifest.id == direct.source.id),
            version: direct.manifest.map(|manifest| manifest.version),
        });
        CardContent {
            direct,
            ..CardContent::default()
        }
    };
    fs::read_dir(root)?;
    Ok(content)
}

fn read_menu(root: &Path) -> io::Result<CardContent> {
    let mut folders = mod_folders(root)?;
    folders.retain(|folder| is_shown(folder));
    let mut has_other_systems = false;
    let mut systems = BTreeMap::new();
    for folder in &folders {
        let Some(installed) = identify(folder, root)? else {
            has_other_systems = true;
            continue;
        };
        has_other_systems |= installed.version.is_none();
        let (version, is_incomplete) = systems.entry(installed.id).or_insert((None, true));
        *version = version.take().or(installed.version);
        *is_incomplete &= installed.is_incomplete;
    }
    Ok(CardContent {
        in_menu: systems
            .into_iter()
            .map(|(id, (version, is_incomplete))| Installed {
                id,
                version,
                is_incomplete,
            })
            .collect(),
        direct: None,
        has_menu_systems: !folders.is_empty(),
        has_other_systems,
    })
}

#[tauri::command]
pub(crate) async fn read_card(card_id: String) -> Result<CardContent, InstallError> {
    blocking(move || Ok(read(&cards::find(&card_id)?.root)?)).await
}

#[cfg(test)]
mod tests {
    use super::*;

    fn card(files: &[(&str, &str)]) -> tempfile::TempDir {
        let root = tempfile::TempDir::new().unwrap();
        for (path, content) in files {
            let path = root.path().join(path);
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::write(path, content).unwrap();
        }
        root
    }

    fn installed(id: &'static str, version: Option<&str>) -> Installed {
        Installed {
            id,
            version: version.map(str::to_owned),
            is_incomplete: false,
        }
    }

    const MENU: (&str, &str) = ("autorun/autorun.sh", "# SAMPLEBOOT");

    #[test]
    fn an_empty_card_holds_nothing() {
        assert_eq!(read(card(&[]).path()).unwrap(), CardContent::default());
        assert_eq!(
            read(card(&[("autorun/launcher.sh", "autre")]).path()).unwrap(),
            CardContent::default()
        );
    }

    #[test]
    fn ignores_the_files_macos_scatters() {
        let manifest = r#"{"id":"melodee","version":"1","files":["autorun.sh","._autorun.sh"]}"#;
        let root = card(&[(DIRECT_MANIFEST_FILE, manifest), ("autorun.sh", "")]);
        assert_eq!(
            read(root.path()).unwrap().direct,
            Some(installed("melodee", Some("1")))
        );
    }

    #[test]
    fn lists_the_systems_of_the_menu() {
        let manifest = r#"{"id":"melodee","version":"1.0.3","files":["autorun\\melodee\\app"]}"#;
        let root = card(&[
            MENU,
            ("autorun/mods/README.txt", ""),
            ("autorun/mods/_template/sampleboot.txt", ""),
            ("autorun/mods/_SampQOL-1/autorun/qol-run.sh", ""),
            ("autorun/mods/Melodee-1.0.3/mseasyboot.json", manifest),
            ("autorun/mods/Melodee-1.0.3/autorun/melodee/app", ""),
            ("autorun/mods/melodee à la main/autorun/melodee/app", ""),
            ("autorun/mods/Mon OS/autorun/qol-run.sh", ""),
            ("autorun/mods/MPC 600 S/autorun/autre", ""),
        ]);
        assert_eq!(
            read(root.path()).unwrap(),
            CardContent {
                in_menu: vec![
                    installed("melodee", Some("1.0.3")),
                    installed("mpc600s", None),
                    installed("sampqol", None),
                ],
                direct: None,
                has_menu_systems: true,
                has_other_systems: true,
            }
        );
    }

    #[test]
    fn a_damaged_or_unknown_system_has_no_version() {
        let damaged = r#"{"id":"melodee","version":"1.0.3","files":["autorun/absent"]}"#;
        let unknown = r#"{"id":"autre","version":"1","files":[]}"#;
        let root = card(&[
            MENU,
            ("autorun/mods/Melodee-1.0.3/mseasyboot.json", damaged),
            ("autorun/mods/Autre/mseasyboot.json", unknown),
        ]);
        let incomplete = Installed {
            is_incomplete: true,
            ..installed("melodee", None)
        };
        assert_eq!(read(root.path()).unwrap().in_menu, [incomplete]);
        let only_menu = card(&[MENU]);
        assert!(!read(only_menu.path()).unwrap().has_menu_systems);
    }

    #[test]
    fn recognizes_the_system_that_starts_directly() {
        let manifest = r#"{"id":"mpc600s","version":"2.3B","files":["autorun/mpc-os"]}"#;
        let by_the_app = card(&[(".mseasyboot.json", manifest), ("autorun/mpc-os", "")]);
        assert_eq!(
            read(by_the_app.path()).unwrap().direct,
            Some(installed("mpc600s", Some("2.3B")))
        );
        let replaced_by_hand = card(&[(".mseasyboot.json", manifest), ("autorun/qol-run.sh", "")]);
        assert_eq!(
            read(replaced_by_hand.path()).unwrap().direct,
            Some(installed("sampqol", None))
        );
        let own_file = ("autorun/mpc-os", "");
        let incomplete = r#"{"id":"mpc600s","version":"1","files":["autorun/mpc-os","autorun/x"]}"#;
        let damaged = card(&[(".mseasyboot.json", incomplete), own_file]);
        assert!(read(damaged.path()).unwrap().direct.unwrap().is_incomplete);
        let under_a_menu = card(&[MENU, (".mseasyboot.json", manifest), ("autorun/mpc-os", "")]);
        assert_eq!(read(under_a_menu.path()).unwrap().direct, None);
    }

    #[test]
    fn an_absent_card_cannot_be_read() {
        assert!(matches!(
            tauri::async_runtime::block_on(read_card("disk999s1|A|1".to_owned())),
            Err(InstallError::CardGone)
        ));
    }
}
