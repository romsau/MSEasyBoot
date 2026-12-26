use std::{
    collections::BTreeSet,
    fs, io,
    path::{Path, PathBuf},
};

use serde::{Deserialize, Serialize};

use crate::{
    content,
    error::InstallError,
    files,
    manifest::{DIRECT_MANIFEST_FILE, MANIFEST_FILE, Manifest},
    releases::SOURCES,
};

pub(crate) const STAGING_FOLDER: &str = ".mseasyboot-tmp";
const JOURNAL_FILE: &str = "journal.json";
const JOURNAL_MOST_BYTES: u64 = 32 * 1024 * 1024;

#[derive(Debug, Serialize, Deserialize)]
struct Move {
    from: PathBuf,
    to: PathBuf,
}

#[derive(Debug, Default, Serialize, Deserialize)]
pub(crate) struct Placement {
    moves: Vec<Move>,
    old_versions: Vec<PathBuf>,
    #[serde(default)]
    uninstalled: Vec<PathBuf>,
    #[serde(skip)]
    taken_paths: BTreeSet<PathBuf>,
}

fn without_case(path: &Path) -> PathBuf {
    PathBuf::from(path.to_string_lossy().to_lowercase())
}

impl Placement {
    pub(crate) fn add(&mut self, from: impl Into<PathBuf>, to: impl Into<PathBuf>) {
        let (from, to) = (from.into(), to.into());
        self.taken_paths.insert(without_case(&to));
        self.moves.push(Move { from, to });
    }

    pub(crate) fn remove_afterwards(&mut self, old_version: PathBuf) {
        self.old_versions.push(old_version);
    }

    pub(crate) fn uninstall_afterwards(&mut self, system: PathBuf) {
        self.uninstalled.push(system);
    }

    pub(crate) fn is_free(&self, root: &Path, path: &Path) -> io::Result<bool> {
        let wanted = without_case(path);
        let is_taken_below = self
            .taken_paths
            .range(wanted.clone()..)
            .next()
            .is_some_and(|taken| taken.starts_with(&wanted));
        let is_taken_above = wanted
            .ancestors()
            .any(|ancestor| self.taken_paths.contains(ancestor));
        if is_taken_below || is_taken_above || files::is_present(&root.join(path))? {
            return Ok(false);
        }
        for ancestor in path.ancestors().skip(1) {
            let ancestor = root.join(ancestor);
            if files::is_present(&ancestor)? && !files::is_folder(&ancestor)? {
                return Ok(false);
            }
        }
        Ok(true)
    }

    fn read(path: &Path) -> io::Result<Option<Self>> {
        let content = files::read_start(path, JOURNAL_MOST_BYTES)?.unwrap_or_default();
        let Ok(mut placement) = serde_json::from_slice::<Self>(&content) else {
            return Ok(None);
        };
        for step in &mut placement.moves {
            for path in [&mut step.from, &mut step.to] {
                match files::normal_path(path).filter(|path| is_written_by_the_app(path)) {
                    Some(checked_path) => *path = checked_path,
                    None => return Ok(None),
                }
            }
        }
        for path in placement
            .old_versions
            .iter_mut()
            .chain(&mut placement.uninstalled)
        {
            match files::normal_path(path).filter(|path| is_old_version(path)) {
                Some(checked_path) => *path = checked_path,
                None => return Ok(None),
            }
        }
        Ok(Some(placement))
    }

    fn undo(&self, root: &Path, attempted_moves: usize) -> io::Result<()> {
        for Move { from, to } in self.moves.iter().take(attempted_moves).rev() {
            if is_done(root, from, to)? {
                rename_and_sync(root, to, from)?;
            }
        }
        Ok(())
    }

    fn resume(&self, root: &Path) -> io::Result<bool> {
        let mut done_moves = 0;
        for (position, Move { from, to }) in self.moves.iter().enumerate() {
            if is_done(root, from, to)? {
                done_moves = position + 1;
            }
        }
        for Move { from, to } in self.moves.iter().skip(done_moves) {
            let is_possible = !files::is_behind_a_link(root, from)
                && !files::is_behind_a_link(root, to)
                && files::is_present(&root.join(from))?
                && !files::is_present(&root.join(to))?;
            if !is_possible {
                return Ok(false);
            }
            create_parents(root, to, &mut Vec::new())?;
            rename_and_sync(root, from, to)?;
        }
        Ok(true)
    }

    fn remove_old_versions(&self, root: &Path) {
        for system in &self.uninstalled {
            let removal =
                remove_shared_files(root, system).and_then(|()| remove_old_version(root, system));
            if let Err(error) = removal {
                eprintln!("OS non supprimé en entier : {error}");
            }
        }
        for old_version in &self.old_versions {
            if let Err(error) = remove_old_version(root, old_version) {
                eprintln!("ancienne version non supprimée : {error}");
            }
        }
    }
}

fn is_done(root: &Path, from: &Path, to: &Path) -> io::Result<bool> {
    Ok(!files::is_present(&root.join(from))? && files::is_present(&root.join(to))?)
}

fn is_written_by_the_app(path: &Path) -> bool {
    let first_name = path.iter().next().unwrap_or_default().to_string_lossy();
    let shared_folders = SOURCES.iter().flat_map(|source| source.root_folders);
    [
        STAGING_FOLDER,
        "autorun",
        "autorun.sh",
        DIRECT_MANIFEST_FILE,
    ]
    .iter()
    .chain(shared_folders)
    .any(|name| {
        first_name
            .strip_prefix(name)
            .is_some_and(|rest| rest.is_empty() || rest.starts_with("-before-"))
    })
}

fn is_old_version(path: &Path) -> bool {
    let names: Vec<_> = path.iter().map(|name| name.to_string_lossy()).collect();
    match names.as_slice() {
        [name] => name.starts_with("autorun-before-"),
        [autorun, mods, name] => autorun == "autorun" && mods == "mods" && name.starts_with('_'),
        _ => false,
    }
}

fn create_parents(root: &Path, path: &Path, created: &mut Vec<PathBuf>) -> io::Result<()> {
    let mut missing_folders = Vec::new();
    for ancestor in path.ancestors().skip(1) {
        let folder = root.join(ancestor);
        if files::is_present(&folder)? {
            break;
        }
        missing_folders.push(folder);
    }
    for folder in missing_folders.into_iter().rev() {
        fs::create_dir(&folder)?;
        if let Some(parent) = folder.parent() {
            files::sync_folder(parent)?;
        }
        created.push(folder);
    }
    Ok(())
}

fn rename_and_sync(root: &Path, from: &Path, to: &Path) -> io::Result<()> {
    let (from, to) = (root.join(from), root.join(to));
    files::rename(&from, &to)?;
    for folder in [to.parent(), from.parent()].into_iter().flatten() {
        files::sync_folder(folder)?;
    }
    Ok(())
}

fn remove_shared_files(root: &Path, relative: &Path) -> io::Result<()> {
    if files::is_behind_a_link(root, &relative.join(MANIFEST_FILE)) {
        return Ok(());
    }
    let Some(manifest) = Manifest::read(&root.join(relative).join(MANIFEST_FILE))? else {
        return Ok(());
    };
    let Some(source) = SOURCES.iter().find(|source| source.id == manifest.id) else {
        return Ok(());
    };
    if content::read(root)?.holds(source) {
        return Ok(());
    }
    let is_in_a_shared_folder = |file: &PathBuf| {
        source
            .root_folders
            .iter()
            .any(|folder| file.starts_with(folder))
    };
    let mut shared_files = manifest.shared();
    shared_files.retain(|file| is_in_a_shared_folder(file) && !files::is_behind_a_link(root, file));
    let placed_paths: BTreeSet<_> = shared_files
        .iter()
        .flat_map(|file| file.ancestors())
        .collect();
    for path in placed_paths {
        files::remove_macos_leftover_beside(&root.join(path));
    }
    if !remove_files(root, shared_files) {
        eprintln!("fichiers partagés non supprimés en entier");
    }
    Ok(())
}

fn remove_old_version(root: &Path, relative: &Path) -> io::Result<()> {
    let folder = root.join(relative);
    if files::is_link(&folder) || files::is_behind_a_link(root, relative) {
        return Ok(());
    }
    let list = folder.join(MANIFEST_FILE);
    let Some(manifest) = Manifest::read(&list)? else {
        return Ok(());
    };
    for file in files::files_in(&folder)? {
        let path = folder.join(file);
        if files::is_macos_leftover(&path) {
            let _ = fs::remove_file(path);
        }
    }
    if remove_files(&folder, manifest.files()) {
        fs::remove_file(list)?;
    }
    if files::files_in(&folder)?.is_empty() {
        files::remove(&folder)?;
    }
    Ok(())
}

fn remove_files(folder: &Path, files: Vec<PathBuf>) -> bool {
    let mut is_fully_removed = true;
    let mut folders = BTreeSet::new();
    for file in files {
        if file == Path::new(MANIFEST_FILE) {
            continue;
        }
        if files::is_behind_a_link(folder, &file) {
            is_fully_removed = false;
            continue;
        }
        if fs::remove_file(folder.join(&file)).is_err_and(|error| {
            !matches!(
                error.kind(),
                io::ErrorKind::NotFound | io::ErrorKind::NotADirectory
            )
        }) {
            is_fully_removed = false;
        }
        folders.extend(
            file.ancestors()
                .skip(1)
                .filter(|ancestor| *ancestor != Path::new(""))
                .map(|ancestor| folder.join(ancestor)),
        );
    }
    for path in folders.iter().rev() {
        let _ = fs::remove_dir(path);
    }
    is_fully_removed
}

pub(crate) struct Staging<'card> {
    root: &'card Path,
    pub path: PathBuf,
}

impl<'card> Staging<'card> {
    pub(crate) fn create(root: &'card Path, timestamp: &str) -> Result<Self, InstallError> {
        recover(root, timestamp)?;
        let path = root.join(STAGING_FOLDER);
        files::remove(&path)?;
        fs::create_dir(&path)?;
        Ok(Self { root, path })
    }

    fn journal(&self) -> PathBuf {
        self.path.join(JOURNAL_FILE)
    }

    fn write_journal(&self, placement: &Placement) -> io::Result<()> {
        files::sync_tree(&self.path)?;
        let unfinished_journal = self.path.join("journal.part");
        files::write_synced(&unfinished_journal, &serde_json::to_vec(placement)?)?;
        files::rename(&unfinished_journal, &self.journal())?;
        files::sync_folder(&self.path)?;
        files::sync_folder(self.root)
    }

    fn close_journal(&self) -> io::Result<()> {
        fs::remove_file(self.journal())?;
        files::sync_folder(&self.path)
    }

    pub(crate) fn place(&self, placement: &Placement) -> Result<(), InstallError> {
        if let Err(error) = self.write_journal(placement) {
            let _ = self.close_journal();
            return Err(error.into());
        }
        let mut created_folders = Vec::new();
        for (position, Move { from, to }) in placement.moves.iter().enumerate() {
            let result = create_parents(self.root, to, &mut created_folders)
                .and_then(|()| rename_and_sync(self.root, from, to));
            let Err(error) = result else { continue };
            placement
                .undo(self.root, position + 1)
                .and_then(|()| self.close_journal())
                .map_err(|_| interrupted(&error))?;
            for folder in created_folders.iter().rev() {
                let _ = fs::remove_dir(folder);
            }
            return Err(error.into());
        }
        Ok(())
    }

    pub(crate) fn finish(self, placement: &Placement) -> Result<(), InstallError> {
        placement.remove_old_versions(self.root);
        self.close_journal().map_err(|error| interrupted(&error))?;
        let root = self.root;
        drop(self);
        files::sync_folder(root).map_err(|error| interrupted(&error))
    }
}

impl Drop for Staging<'_> {
    fn drop(&mut self) {
        let removal = files::is_present(&self.journal()).and_then(|is_needed| {
            if is_needed {
                Ok(())
            } else {
                files::remove(&self.path)
            }
        });
        if let Err(error) = removal {
            eprintln!("dossier de préparation non supprimé : {error}");
        }
    }
}

fn interrupted(error: &io::Error) -> InstallError {
    InstallError::Interrupted {
        detail: error.to_string(),
    }
}

pub(crate) fn recover(root: &Path, timestamp: &str) -> Result<(), InstallError> {
    resume_interrupted(root, timestamp).map_err(|error| interrupted(&error))
}

fn resume_interrupted(root: &Path, timestamp: &str) -> io::Result<()> {
    let staging = Staging {
        root,
        path: root.join(STAGING_FOLDER),
    };
    if files::is_link(&staging.path) || !files::is_present(&staging.journal())? {
        return Ok(());
    }
    if let Some(placement) = Placement::read(&staging.journal())?
        && placement.resume(root)?
    {
        placement.remove_old_versions(root);
        return staging.close_journal();
    }
    let kept_folder = root.join(format!("mseasyboot-unfinished-{timestamp}"));
    files::rename(&staging.path, &kept_folder)?;
    files::sync_folder(root)
}

pub(crate) fn unfinished_bytes(root: &Path) -> u64 {
    let staging = root.join(STAGING_FOLDER);
    files::files_in(&staging)
        .unwrap_or_default()
        .iter()
        .filter_map(|file| fs::metadata(staging.join(file)).ok())
        .map(|file| file.len())
        .sum()
}

#[cfg(test)]
mod tests;
