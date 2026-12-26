use std::{
    io,
    path::{Path, PathBuf},
};

use serde::{Deserialize, Serialize};

use crate::{files, releases::Source};

pub(crate) const MANIFEST_FILE: &str = "mseasyboot.json";
pub(crate) const DIRECT_MANIFEST_FILE: &str = ".mseasyboot.json";
const MOST_BYTES: u64 = 8 * 1024 * 1024;

fn is_version(version: &str) -> bool {
    let is_allowed =
        |character: char| character.is_ascii_alphanumeric() || " .-".contains(character);
    version.starts_with(|first: char| first.is_ascii_alphanumeric())
        && version.chars().all(is_allowed)
}

fn normal_paths(paths: &[PathBuf]) -> Vec<PathBuf> {
    paths
        .iter()
        .filter_map(|path| files::normal_path(path))
        .collect()
}

#[derive(Serialize, Deserialize)]
pub(crate) struct Manifest {
    pub id: String,
    pub version: String,
    files: Vec<PathBuf>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    shared: Vec<PathBuf>,
}

impl Manifest {
    pub(crate) fn new(
        source: &Source,
        version: &str,
        files: Vec<PathBuf>,
        shared: Vec<PathBuf>,
    ) -> Self {
        Self {
            id: source.id.to_owned(),
            version: version.to_owned(),
            files,
            shared,
        }
    }

    pub(crate) fn read(path: &Path) -> io::Result<Option<Self>> {
        let Some(content) = files::read_start(path, MOST_BYTES)? else {
            return Ok(None);
        };
        Ok(serde_json::from_slice(&content)
            .ok()
            .filter(|manifest: &Self| is_version(&manifest.version)))
    }

    pub(crate) fn write(&self, path: &Path) -> io::Result<()> {
        files::write_synced(path, &serde_json::to_vec_pretty(self)?)
    }

    pub(crate) fn files(&self) -> Vec<PathBuf> {
        normal_paths(&self.files)
    }

    pub(crate) fn shared(&self) -> Vec<PathBuf> {
        normal_paths(&self.shared)
    }

    pub(crate) fn is_complete(&self, folder: &Path, root: &Path) -> io::Result<bool> {
        let own_files = self.files().into_iter().map(|file| (folder, file));
        let shared_files = self.shared().into_iter().map(|file| (root, file));
        for (base, file) in own_files.chain(shared_files) {
            if !files::has_macos_name(&file) && !files::is_file(&base.join(file))? {
                return Ok(false);
            }
        }
        Ok(true)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn refuses_a_version_that_could_leave_its_folder() {
        for version in ["1/../../..", "1\\..", "../1", "/1", "C:", "", "1\n"] {
            assert!(!is_version(version), "{version}");
        }
        for version in ["1.0.3", "2.3B", "1.0 Beta 18"] {
            assert!(is_version(version), "{version}");
        }
    }

    #[test]
    fn reads_the_lists_written_before_shared_files() {
        let folder = tempfile::TempDir::new().unwrap();
        let path = folder.path().join(MANIFEST_FILE);
        std::fs::write(&path, r#"{"id":"melodee","version":"1","files":["a\\b"]}"#).unwrap();
        let manifest = Manifest::read(&path).unwrap().unwrap();
        assert_eq!(manifest.files(), [Path::new("a/b")]);
        assert!(manifest.shared().is_empty());
        std::fs::write(&path, "{").unwrap();
        assert!(Manifest::read(&path).unwrap().is_none());
    }
}
