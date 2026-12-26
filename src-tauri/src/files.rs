use std::{
    ffi::OsString,
    fs::{self, File},
    io::{self, Read, Write},
    path::{Component, Path, PathBuf},
    thread,
    time::Duration,
};

const APPLE_DOUBLE_HEADER: [u8; 4] = [0, 5, 0x16, 7];

fn metadata(path: &Path) -> io::Result<Option<fs::Metadata>> {
    match fs::symlink_metadata(path) {
        Ok(metadata) => Ok(Some(metadata)),
        Err(error)
            if matches!(
                error.kind(),
                io::ErrorKind::NotFound
                    | io::ErrorKind::NotADirectory
                    | io::ErrorKind::InvalidFilename
            ) =>
        {
            Ok(None)
        }
        Err(error) => Err(error),
    }
}

pub(crate) fn is_present(path: &Path) -> io::Result<bool> {
    Ok(metadata(path)?.is_some())
}

pub(crate) fn is_file(path: &Path) -> io::Result<bool> {
    Ok(metadata(path)?.is_some_and(|metadata| metadata.is_file()))
}

pub(crate) fn is_folder(path: &Path) -> io::Result<bool> {
    Ok(metadata(path)?.is_some_and(|metadata| metadata.is_dir()))
}

pub(crate) fn is_link(path: &Path) -> bool {
    fs::symlink_metadata(path).is_ok_and(|metadata| metadata.is_symlink())
}

pub(crate) fn is_behind_a_link(root: &Path, relative: &Path) -> bool {
    relative
        .ancestors()
        .skip(1)
        .filter(|ancestor| *ancestor != Path::new(""))
        .any(|ancestor| is_link(&root.join(ancestor)))
}

pub(crate) fn has_macos_name(path: &Path) -> bool {
    path.file_name()
        .is_some_and(|name| name.to_string_lossy().starts_with("._"))
}

pub(crate) fn is_macos_leftover(path: &Path) -> bool {
    has_macos_name(path)
        && read_start(path, APPLE_DOUBLE_HEADER.len() as u64)
            .is_ok_and(|start| start.is_some_and(|start| start == APPLE_DOUBLE_HEADER))
}

pub(crate) fn remove_macos_leftover_beside(path: &Path) {
    let Some(name) = path.file_name() else { return };
    let leftover = path.with_file_name(format!("._{}", name.to_string_lossy()));
    if is_macos_leftover(&leftover) {
        let _ = fs::remove_file(leftover);
    }
}

pub(crate) fn normal_path(path: &Path) -> Option<PathBuf> {
    let path = PathBuf::from(path.to_string_lossy().replace('\\', "/"));
    let is_normal = path
        .components()
        .all(|component| matches!(component, Component::Normal(_)));
    (is_normal && path != Path::new("")).then_some(path)
}

pub(crate) fn read_start(path: &Path, most_bytes: u64) -> io::Result<Option<Vec<u8>>> {
    if !is_file(path)? {
        return Ok(None);
    }
    let mut content = Vec::new();
    File::open(path)?
        .take(most_bytes)
        .read_to_end(&mut content)?;
    Ok(Some(content))
}

pub(crate) fn names_in(folder: &Path) -> io::Result<Vec<OsString>> {
    let mut names = fs::read_dir(folder)?
        .map(|entry| Ok(entry?.file_name()))
        .collect::<io::Result<Vec<_>>>()?;
    names.sort();
    Ok(names)
}

fn paths_in(folder: &Path) -> io::Result<(Vec<PathBuf>, Vec<PathBuf>)> {
    let mut found_files = Vec::new();
    let mut found_folders = Vec::new();
    let mut folders = vec![PathBuf::new()];
    while let Some(relative) = folders.pop() {
        for entry in fs::read_dir(folder.join(&relative))? {
            let entry = entry?;
            let path = relative.join(entry.file_name());
            if entry.file_type()?.is_dir() {
                folders.push(path);
            } else {
                found_files.push(path);
            }
        }
        found_folders.push(relative);
    }
    found_files.sort();
    Ok((found_files, found_folders))
}

pub(crate) fn files_in(folder: &Path) -> io::Result<Vec<PathBuf>> {
    Ok(paths_in(folder)?.0)
}

pub(crate) fn remove(path: &Path) -> io::Result<()> {
    match fs::remove_dir_all(path) {
        Err(error) if error.kind() != io::ErrorKind::NotFound => Err(error),
        _ => Ok(()),
    }
}

pub(crate) fn write_synced(path: &Path, content: &[u8]) -> io::Result<()> {
    let mut output = File::create(path)?;
    output.write_all(content)?;
    sync(&output)
}

pub(crate) fn sync(file: &File) -> io::Result<()> {
    #[cfg(test)]
    if tests::skips_sync() {
        return Ok(());
    }
    file.sync_all()
}

pub(crate) fn sync_tree(folder: &Path) -> io::Result<()> {
    paths_in(folder)?
        .1
        .iter()
        .try_for_each(|relative| sync_folder(&folder.join(relative)))
}

#[cfg(not(windows))]
pub(crate) fn sync_folder(folder: &Path) -> io::Result<()> {
    match sync(&File::open(folder)?) {
        Err(error)
            if !matches!(
                error.kind(),
                io::ErrorKind::Unsupported | io::ErrorKind::InvalidInput
            ) =>
        {
            Err(error)
        }
        _ => Ok(()),
    }
}

#[cfg(windows)]
#[expect(
    clippy::unnecessary_wraps,
    reason = "même forme que sur les autres systèmes"
)]
pub(crate) fn sync_folder(folder: &Path) -> io::Result<()> {
    use std::os::windows::fs::OpenOptionsExt;
    use windows_sys::Win32::{
        Foundation::GENERIC_WRITE, Storage::FileSystem::FILE_FLAG_BACKUP_SEMANTICS,
    };

    let _ = fs::OpenOptions::new()
        .access_mode(GENERIC_WRITE)
        .custom_flags(FILE_FLAG_BACKUP_SEMANTICS)
        .open(folder)
        .and_then(|folder| sync(&folder));
    Ok(())
}

#[cfg(target_os = "macos")]
fn bypass_cache(file: File) -> io::Result<File> {
    use std::os::fd::AsRawFd;

    if unsafe { libc::fcntl(file.as_raw_fd(), libc::F_NOCACHE, 1) } == -1 {
        return Err(io::Error::last_os_error());
    }
    Ok(file)
}

#[cfg(target_os = "macos")]
pub(crate) fn create_uncached(path: &Path) -> io::Result<File> {
    bypass_cache(File::create(path)?)
}

#[cfg(not(target_os = "macos"))]
pub(crate) fn create_uncached(path: &Path) -> io::Result<File> {
    File::create(path)
}

#[cfg(target_os = "macos")]
pub(crate) fn open_uncached(path: &Path) -> io::Result<File> {
    bypass_cache(File::open(path)?)
}

#[cfg(windows)]
pub(crate) fn open_uncached(path: &Path) -> io::Result<File> {
    use std::os::windows::fs::OpenOptionsExt;
    use windows_sys::Win32::Storage::FileSystem::FILE_FLAG_NO_BUFFERING;

    fs::OpenOptions::new()
        .read(true)
        .custom_flags(FILE_FLAG_NO_BUFFERING)
        .open(path)
}

#[cfg(not(any(target_os = "macos", windows)))]
pub(crate) fn open_uncached(path: &Path) -> io::Result<File> {
    File::open(path)
}

fn is_held(error: &io::Error) -> bool {
    error.kind() == io::ErrorKind::PermissionDenied || matches!(error.raw_os_error(), Some(32 | 33))
}

pub(crate) fn rename(source: &Path, destination: &Path) -> io::Result<()> {
    #[cfg(test)]
    tests::fail_when_asked()?;
    if is_present(destination)? {
        return Err(io::ErrorKind::AlreadyExists.into());
    }
    for _ in 0..10 {
        match fs::rename(source, destination) {
            Err(error) if cfg!(windows) && is_held(&error) => {
                thread::sleep(Duration::from_millis(200));
            }
            result => return result,
        }
    }
    fs::rename(source, destination)
}

#[cfg(test)]
pub(crate) mod tests {
    use std::cell::Cell;

    use tempfile::TempDir;

    use super::*;

    #[derive(Clone, Copy)]
    pub(crate) enum Failure {
        Once(usize),
        From(usize),
    }

    thread_local! {
        static FAILURE: Cell<Option<Failure>> = const { Cell::new(None) };
        static RENAMES: Cell<usize> = const { Cell::new(0) };
        static SKIPS_SYNC: Cell<bool> = const { Cell::new(false) };
    }

    pub(crate) fn skip_sync() {
        SKIPS_SYNC.set(true);
    }

    pub(super) fn skips_sync() -> bool {
        SKIPS_SYNC.get()
    }

    pub(crate) fn fail_renames(failure: Option<Failure>) {
        FAILURE.set(failure);
        RENAMES.set(0);
    }

    pub(crate) fn renames() -> usize {
        RENAMES.get()
    }

    pub(super) fn fail_when_asked() -> io::Result<()> {
        let position = RENAMES.get();
        RENAMES.set(position + 1);
        let fails = match FAILURE.get() {
            None => false,
            Some(Failure::Once(failing)) => position == failing,
            Some(Failure::From(first)) => position >= first,
        };
        if fails {
            Err(io::Error::other("voulu par le test"))
        } else {
            Ok(())
        }
    }

    #[test]
    fn lists_every_file_in_order() {
        let folder = TempDir::new().unwrap();
        fs::create_dir_all(folder.path().join("b/vide")).unwrap();
        for name in ["c", "b/2", "b/1", "a"] {
            fs::write(folder.path().join(name), "").unwrap();
        }
        let expected: Vec<PathBuf> = ["a", "b/1", "b/2", "c"].map(PathBuf::from).into();
        assert_eq!(files_in(folder.path()).unwrap(), expected);
        assert!(files_in(&folder.path().join("absent")).is_err());
    }

    #[test]
    fn recognizes_a_file_held_by_another_program() {
        assert!(is_held(&io::Error::from_raw_os_error(32)));
        assert!(is_held(&io::Error::from_raw_os_error(33)));
        assert!(is_held(&io::ErrorKind::PermissionDenied.into()));
        assert!(!is_held(&io::Error::from_raw_os_error(2)));
    }

    #[test]
    fn a_rename_never_overwrites() {
        let folder = TempDir::new().unwrap();
        let [new, old] = ["nouveau", "ancien"].map(|name| folder.path().join(name));
        fs::write(&new, "nouveau").unwrap();
        fs::write(&old, "ancien").unwrap();
        assert!(rename(&new, &old).is_err());
        assert_eq!(fs::read_to_string(&old).unwrap(), "ancien");
    }

    #[test]
    fn reads_no_more_than_the_limit() {
        let folder = TempDir::new().unwrap();
        let path = folder.path().join("a");
        assert_eq!(read_start(&path, 3).unwrap(), None);
        write_synced(&path, b"abcdef").unwrap();
        assert_eq!(read_start(&path, 3).unwrap().unwrap(), b"abc");
        assert_eq!(read_start(folder.path(), 3).unwrap(), None);
        sync_tree(folder.path()).unwrap();
    }

    #[test]
    fn keeps_only_paths_inside_the_card() {
        for refused in ["", "/a", "../a", "a/../b", "..\\a", "\\a"] {
            assert_eq!(normal_path(Path::new(refused)), None, "{refused}");
        }
        assert_eq!(normal_path(Path::new("a\\b")), Some(PathBuf::from("a/b")));
    }
}
