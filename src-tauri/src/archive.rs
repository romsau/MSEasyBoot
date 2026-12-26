use std::{
    collections::HashSet,
    fs::{self, File},
    io::{self, Read, Write},
    path::{Component, Path, PathBuf},
};

use sha2::{Digest, Sha256};
use tokio_util::sync::CancellationToken;
use zip::ZipArchive;

use crate::{download::on_computer, error::InstallError, files};

const BLOCK_BYTES: usize = 1 << 20;
const SECTOR_ALIGNMENT: usize = 1 << 16;

#[derive(Debug, PartialEq)]
pub(crate) struct PlannedFile {
    index: usize,
    pub destination: PathBuf,
    pub bytes: u64,
}

pub(crate) struct Archive {
    name: String,
    zip: ZipArchive<File>,
    files: Vec<(usize, String, u64)>,
}

fn is_clutter(path: &str) -> bool {
    path.split('/')
        .any(|part| part.starts_with("._") || part == ".DS_Store" || part == "__MACOSX")
}

fn is_safe(path: &str) -> bool {
    !path
        .chars()
        .any(|character| character.is_control() || r#"<>:"|?*\"#.contains(character))
        && Path::new(path)
            .components()
            .all(|part| matches!(part, Component::Normal(_)))
        && !path
            .split('/')
            .any(|part| part.ends_with(['.', ' ']) || is_reserved_by_windows(part))
}

fn is_reserved_by_windows(name: &str) -> bool {
    let stem = name.split('.').next().unwrap_or_default().trim_end();
    let stem = stem.to_ascii_uppercase();
    let is_port = |number: &str| {
        let mut characters = number.chars();
        characters
            .next()
            .is_some_and(|digit| digit.is_ascii_digit() || "¹²³".contains(digit))
            && characters.next().is_none()
    };
    ["CON", "PRN", "AUX", "NUL", "CONIN$", "CONOUT$"].contains(&stem.as_str())
        || ["COM", "LPT"]
            .iter()
            .any(|port| stem.strip_prefix(port).is_some_and(is_port))
}

fn refused(name: &str, detail: String) -> InstallError {
    InstallError::BadArchive {
        name: name.to_owned(),
        detail,
    }
}

fn unreadable(name: &str, error: impl Into<io::Error>) -> InstallError {
    let error = error.into();
    if error.raw_os_error().is_some() {
        on_computer(error)
    } else {
        refused(name, error.to_string())
    }
}

impl Archive {
    pub(crate) fn open(path: &Path, name: &str) -> Result<Self, InstallError> {
        let input = File::open(path).map_err(on_computer)?;
        let mut zip = ZipArchive::new(input).map_err(|error| unreadable(name, error))?;
        let mut files = Vec::new();
        let mut known_paths = HashSet::new();
        for index in 0..zip.len() {
            let entry = zip
                .by_index_raw(index)
                .map_err(|error| unreadable(name, error))?;
            let path = entry
                .name()
                .map_err(|error| unreadable(name, error))?
                .into_owned();
            if entry.is_dir() || is_clutter(&path) {
                continue;
            }
            if entry.is_symlink() || !is_safe(&path) {
                return Err(refused(name, format!("chemin refusé : {path}")));
            }
            if !known_paths.insert(path.to_lowercase()) {
                return Err(refused(name, format!("chemin en double : {path}")));
            }
            files.push((index, path, entry.size()));
        }
        Ok(Self {
            name: name.to_owned(),
            zip,
            files,
        })
    }

    fn base_folder(&self) -> Result<String, InstallError> {
        const AUTORUN_MARKER: &str = "autorun/autorun.json";
        self.files
            .iter()
            .filter_map(|(_, path, _)| path.strip_suffix(AUTORUN_MARKER))
            .filter(|base_folder| base_folder.is_empty() || base_folder.ends_with('/'))
            .min_by_key(|base_folder| base_folder.len())
            .map(str::to_owned)
            .ok_or_else(|| refused(&self.name, "pas de dossier autorun".to_owned()))
    }

    pub(crate) fn plan_autorun(
        &self,
        destination: &Path,
    ) -> Result<Vec<PlannedFile>, InstallError> {
        let base_folder = self.base_folder()?;
        Ok(self.plan_matching(&base_folder, destination, |path| {
            path == "autorun.sh" || path.starts_with("autorun/")
        }))
    }

    pub(crate) fn plan_folders(&self, folders: &[&str], destination: &Path) -> Vec<PlannedFile> {
        let base_folder = self.base_folder().unwrap_or_default();
        self.plan_matching(&base_folder, destination, |path| {
            path.split_once('/')
                .is_some_and(|(first_folder, _)| folders.contains(&first_folder))
        })
    }

    fn plan_matching(
        &self,
        base_folder: &str,
        destination: &Path,
        is_wanted: impl Fn(&str) -> bool,
    ) -> Vec<PlannedFile> {
        self.files
            .iter()
            .filter_map(|(index, path, bytes)| {
                let path = path
                    .strip_prefix(base_folder)
                    .filter(|path| is_wanted(path))?;
                Some(PlannedFile {
                    index: *index,
                    destination: destination.join(path),
                    bytes: *bytes,
                })
            })
            .collect()
    }

    pub(crate) fn check(
        &mut self,
        file: &PlannedFile,
        cancellation: &CancellationToken,
    ) -> Result<(), InstallError> {
        self.unpack(file, cancellation, |_| Ok(()))
    }

    fn unpack(
        &mut self,
        file: &PlannedFile,
        cancellation: &CancellationToken,
        mut use_block: impl FnMut(&[u8]) -> Result<(), InstallError>,
    ) -> Result<(), InstallError> {
        let name = &self.name;
        let entry = self
            .zip
            .by_index(file.index)
            .map_err(|error| unreadable(name, error))?;
        let mut entry = entry.take(file.bytes + 1);
        let mut unpacked_bytes = 0;
        for_each_block(
            cancellation,
            |buffer| entry.read(buffer).map_err(|error| unreadable(name, error)),
            |block| {
                unpacked_bytes += block.len() as u64;
                use_block(block)
            },
        )?;
        if unpacked_bytes == file.bytes {
            Ok(())
        } else {
            Err(refused(
                name,
                format!("taille inattendue : {}", file.destination.display()),
            ))
        }
    }

    pub(crate) fn extract(
        &mut self,
        file: &PlannedFile,
        folder: &Path,
        cancellation: &CancellationToken,
        on_bytes: &mut dyn FnMut(u64),
    ) -> Result<(), InstallError> {
        let path = folder.join(&file.destination);
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent)?;
        }
        let mut output = files::create_uncached(&path)?;
        let mut written = Sha256::new();
        self.unpack(file, cancellation, |block| {
            output.write_all(block)?;
            written.update(block);
            on_bytes(block.len() as u64);
            Ok(())
        })?;
        files::sync(&output)?;
        drop(output);

        let mut input = files::open_uncached(&path)?;
        let mut remaining_bytes = input.metadata()?.len();
        let mut read_back = Sha256::new();
        for_each_block(
            cancellation,
            |buffer| {
                if remaining_bytes == 0 {
                    return Ok(0);
                }
                let read_bytes = input.read(buffer)?;
                remaining_bytes = remaining_bytes.saturating_sub(read_bytes as u64);
                Ok(read_bytes)
            },
            |block| {
                read_back.update(block);
                on_bytes(block.len() as u64);
                Ok(())
            },
        )?;
        if written.finalize() == read_back.finalize() {
            Ok(())
        } else {
            Err(InstallError::VerifyFailed)
        }
    }
}

fn for_each_block(
    cancellation: &CancellationToken,
    mut read_next: impl FnMut(&mut [u8]) -> Result<usize, InstallError>,
    mut use_block: impl FnMut(&[u8]) -> Result<(), InstallError>,
) -> Result<(), InstallError> {
    let mut memory = vec![0; BLOCK_BYTES + SECTOR_ALIGNMENT];
    let start = memory.as_ptr().align_offset(SECTOR_ALIGNMENT);
    let buffer = memory
        .get_mut(start..start.saturating_add(BLOCK_BYTES))
        .unwrap_or_default();
    loop {
        if cancellation.is_cancelled() {
            return Err(InstallError::Cancelled);
        }
        let read_bytes = read_next(buffer)?;
        if read_bytes == 0 {
            return Ok(());
        }
        use_block(buffer.get(..read_bytes).unwrap_or_default())?;
    }
}

#[cfg(test)]
mod tests;
