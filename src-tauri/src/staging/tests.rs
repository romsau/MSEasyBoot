use tempfile::TempDir;

use super::*;

const TIMESTAMP: &str = "20261225-120000";

fn card(journal: &str, files: &[&str]) -> TempDir {
    let card = TempDir::new().unwrap();
    let journal_path = Path::new(STAGING_FOLDER).join(JOURNAL_FILE);
    let journal_path = journal_path.to_str().unwrap();
    for (path, content) in files
        .iter()
        .map(|path| (*path, *path))
        .chain([(journal_path, journal)])
    {
        let path = card.path().join(path);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, content).unwrap();
    }
    card
}

fn journal(from: &str, to: &str, old_version: Option<&str>) -> String {
    serde_json::json!({
        "moves": [{ "from": from, "to": to }],
        "old_versions": old_version.into_iter().collect::<Vec<_>>(),
    })
    .to_string()
}

fn files_on(card: &TempDir) -> Vec<PathBuf> {
    files::files_in(card.path()).unwrap()
}

fn kept_folder() -> String {
    format!("mseasyboot-unfinished-{TIMESTAMP}")
}

#[test]
fn finishes_what_was_cut() {
    let journal = journal(".mseasyboot-tmp\\mods\\app", "autorun\\app", None);
    let card = card(&journal, &[".mseasyboot-tmp/mods/app", "projet.xpj"]);
    recover(card.path(), TIMESTAMP).unwrap();
    assert_eq!(
        files_on(&card),
        [Path::new("autorun/app"), Path::new("projet.xpj")]
    );
    recover(card.path(), TIMESTAMP).unwrap();
}

#[test]
fn a_journal_cannot_reach_what_the_app_does_not_write() {
    let journals = [
        journal("projet.xpj", ".mseasyboot-tmp/projet.xpj", None),
        journal("autorun/../projet.xpj", ".mseasyboot-tmp/x", None),
        journal(".mseasyboot-tmp/mods/app", "../app", None),
        journal(".mseasyboot-tmp/mods/app", "/tmp/app", None),
        journal(".mseasyboot-tmp/mods/app", "autorun/app", Some("Projets")),
        journal(
            ".mseasyboot-tmp/mods/app",
            "autorun/app",
            Some("autorun/mods/Autre"),
        ),
        r#"{"moves":[],"old_versions":[],"uninstalled":["Projets"]}"#.to_owned(),
        "{".to_owned(),
    ];
    for journal in journals {
        let card = card(&journal, &[".mseasyboot-tmp/mods/app", "projet.xpj"]);
        recover(card.path(), TIMESTAMP).unwrap();
        let kept = |path: &str| card.path().join(kept_folder()).join(path);
        assert!(kept("mods/app").exists(), "{journal}");
        assert!(card.path().join("projet.xpj").exists(), "{journal}");
        assert_eq!(files_on(&card).len(), 3, "{journal}");
    }
}

#[test]
fn keeps_everything_when_the_users_file_is_in_the_way() {
    let journal = journal(".mseasyboot-tmp/mods/app", "autorun/app", None);
    let card = card(&journal, &[".mseasyboot-tmp/mods/app", "autorun/app"]);
    recover(card.path(), TIMESTAMP).unwrap();
    let kept = card.path().join(kept_folder()).join("mods/app");
    assert!(kept.exists());
    let content = fs::read_to_string(card.path().join("autorun/app")).unwrap();
    assert_eq!(content, "autorun/app");
}

#[cfg(unix)]
#[test]
fn a_journal_never_follows_a_link() {
    let outside = TempDir::new().unwrap();
    let journal = journal(".mseasyboot-tmp/mods/app", "autorun/app", None);
    let card = card(&journal, &[".mseasyboot-tmp/mods/app"]);
    std::os::unix::fs::symlink(outside.path(), card.path().join("autorun")).unwrap();
    recover(card.path(), TIMESTAMP).unwrap();
    assert_eq!(fs::read_dir(outside.path()).unwrap().count(), 0);
}

#[test]
fn an_unfinished_copy_without_a_journal_is_thrown_away() {
    let card = card("", &[".mseasyboot-tmp/mods/app"]);
    fs::remove_file(card.path().join(STAGING_FOLDER).join(JOURNAL_FILE)).unwrap();
    recover(card.path(), TIMESTAMP).unwrap();
    assert!(files_on(&card).is_empty());
}
