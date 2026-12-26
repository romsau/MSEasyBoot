use std::{
    fs::OpenOptions,
    io,
    os::windows::{ffi::OsStrExt, io::AsRawHandle, process::CommandExt},
    path::{Path, PathBuf},
    process::Command,
    ptr, thread,
    time::Duration,
};

use windows_sys::Win32::{
    Foundation::{CloseHandle, ERROR_CANCELLED, WAIT_OBJECT_0},
    Storage::FileSystem::{
        GetDiskFreeSpaceExW, GetDriveTypeW, GetLogicalDrives, GetVolumeInformationW,
    },
    System::{
        IO::DeviceIoControl,
        Ioctl::{FSCTL_DISMOUNT_VOLUME, FSCTL_LOCK_VOLUME, IOCTL_STORAGE_EJECT_MEDIA},
        SystemInformation::GetSystemDirectoryW,
        SystemServices::FILE_READ_ONLY_VOLUME,
        Threading::{CREATE_NO_WINDOW, GetExitCodeProcess, TerminateProcess, WaitForSingleObject},
        WindowsProgramming::DRIVE_REMOVABLE,
    },
    UI::{
        Shell::{SEE_MASK_FLAG_NO_UI, SEE_MASK_NOCLOSEPROCESS, SHELLEXECUTEINFOW, ShellExecuteExW},
        WindowsAndMessaging::SW_HIDE,
    },
};

use super::Card;
use crate::error::InstallError;

fn to_wide_string(path: &Path) -> Vec<u16> {
    path.as_os_str().encode_wide().chain([0]).collect()
}

fn as_windows_length(length: usize) -> u32 {
    u32::try_from(length).unwrap_or(u32::MAX)
}

fn read_wide_string(buffer: &[u16]) -> String {
    let end = buffer
        .iter()
        .position(|&character| character == 0)
        .unwrap_or(buffer.len());
    String::from_utf16_lossy(buffer.get(..end).unwrap_or_default())
}

fn disk_space(path: &Path) -> io::Result<(u64, u64)> {
    let (mut free_bytes, mut total_bytes) = (0, 0);
    let succeeded = unsafe {
        GetDiskFreeSpaceExW(
            to_wide_string(path).as_ptr(),
            &raw mut free_bytes,
            &raw mut total_bytes,
            ptr::null_mut(),
        )
    };
    if succeeded == 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok((free_bytes, total_bytes))
    }
}

pub(crate) fn free_space(path: &Path) -> io::Result<u64> {
    disk_space(path).map(|(free_bytes, _)| free_bytes)
}

fn root_of(letter: char) -> PathBuf {
    PathBuf::from(format!("{letter}:\\"))
}

fn is_removable(letter: char) -> bool {
    unsafe { GetDriveTypeW(to_wide_string(&root_of(letter)).as_ptr()) == DRIVE_REMOVABLE }
}

fn describe(letter: char) -> Option<Card> {
    let root = root_of(letter);
    let path = to_wide_string(&root);
    let (mut name, mut file_system) = ([0u16; 261], [0u16; 261]);
    let (mut serial, mut volume_flags) = (0, 0);
    let succeeded = unsafe {
        GetVolumeInformationW(
            path.as_ptr(),
            name.as_mut_ptr(),
            as_windows_length(name.len()),
            &raw mut serial,
            ptr::null_mut(),
            &raw mut volume_flags,
            file_system.as_mut_ptr(),
            as_windows_length(file_system.len()),
        ) != 0
    };
    if !succeeded {
        return None;
    }
    let (free_bytes, total_bytes) = disk_space(&root).ok()?;
    let name = read_wide_string(&name);
    Some(Card {
        id: format!("{letter}:|{serial:08X}|{total_bytes}"),
        name: if name.is_empty() {
            format!("{letter}:")
        } else {
            format!("{name} ({letter}:)")
        },
        file_system: read_wide_string(&file_system),
        total_bytes,
        free_bytes,
        writable: volume_flags & FILE_READ_ONLY_VOLUME == 0,
        root,
    })
}

pub(crate) fn list() -> Vec<Card> {
    let drives = unsafe { GetLogicalDrives() };
    ('A'..='Z')
        .enumerate()
        .filter(|(position, _)| drives & (1 << position) != 0)
        .filter(|(_, letter)| is_removable(*letter))
        .filter_map(|(_, letter)| describe(letter))
        .collect()
}

pub(crate) fn eject(card: &Card) -> bool {
    let drive = super::device(card);
    let Ok(volume) = OpenOptions::new()
        .read(true)
        .write(true)
        .open(format!(r"\\.\{drive}"))
    else {
        return false;
    };
    [
        FSCTL_LOCK_VOLUME,
        FSCTL_DISMOUNT_VOLUME,
        IOCTL_STORAGE_EJECT_MEDIA,
    ]
    .iter()
    .all(|&control_code| {
        let mut returned = 0;
        unsafe {
            DeviceIoControl(
                volume.as_raw_handle(),
                control_code,
                ptr::null(),
                0,
                ptr::null_mut(),
                0,
                &raw mut returned,
                ptr::null_mut(),
            ) != 0
        }
    })
}

fn current_volume(card: &Card) -> Option<Card> {
    describe(super::device(card).chars().next()?)
}

fn is_same_card(card: &Card) -> bool {
    current_volume(card).is_some_and(|current| current.id == card.id)
}

fn is_formatted_version(before: &Card, after: &Card, name: &str) -> bool {
    after.id != before.id
        && after.file_system.eq_ignore_ascii_case("exfat")
        && after.name.starts_with(name)
}

fn wait_until_formatted(card: &Card, name: &str) -> Result<(), InstallError> {
    const ATTEMPTS: usize = 10;
    for _ in 0..ATTEMPTS {
        if current_volume(card).is_some_and(|current| is_formatted_version(card, &current, name)) {
            return Ok(());
        }
        thread::sleep(Duration::from_millis(500));
    }
    Err(InstallError::CardFailure {
        detail: "la carte n'est pas en exFAT après le formatage".to_owned(),
    })
}

fn system_folder() -> io::Result<PathBuf> {
    let mut buffer = [0; 260];
    let length = unsafe { GetSystemDirectoryW(buffer.as_mut_ptr(), 260) };
    if length == 0 || length >= 260 {
        return Err(io::Error::last_os_error());
    }
    Ok(PathBuf::from(read_wide_string(&buffer)))
}

fn format_arguments(card: &Card, name: &str) -> [String; 5] {
    [
        super::device(card).to_owned(),
        "/FS:exFAT".to_owned(),
        "/Q".to_owned(),
        "/Y".to_owned(),
        format!("/V:{name}"),
    ]
}

pub(crate) fn format(card: &Card, name: &str) -> Result<(), InstallError> {
    if !is_same_card(card) {
        return Err(InstallError::CardGone);
    }
    let system_folder = system_folder()?;
    let mut command = Command::new(system_folder.join("format.com"));
    command
        .args(format_arguments(card, name))
        .creation_flags(CREATE_NO_WINDOW);
    if super::run_with_limit(command, super::FORMAT_LIMIT)?
        .status
        .success()
    {
        return wait_until_formatted(card, name);
    }
    if !is_same_card(card) {
        return Err(InstallError::CardGone);
    }
    format_as_administrator(&system_folder, card, name)?;
    wait_until_formatted(card, name)
}

fn printed_serial(card: &Card) -> Option<String> {
    let (high, low) = card.id.split('|').nth(1)?.split_at_checked(4)?;
    Some(format!("{high}-{low}"))
}

fn only_if_same_card(system_folder: &Path, card: &Card, action: &str) -> Option<String> {
    Some(format!(
        r#"/D /S /C "vol {} | "{}" "{}" >NUL && {action} <NUL""#,
        super::device(card),
        system_folder.join("find.exe").display(),
        printed_serial(card)?,
    ))
}

fn format_as_administrator(
    system_folder: &Path,
    card: &Card,
    name: &str,
) -> Result<(), InstallError> {
    let action = format!(
        r#""{}" {}"#,
        system_folder.join("format.com").display(),
        format_arguments(card, name).join(" ")
    );
    let arguments =
        only_if_same_card(system_folder, card, &action).ok_or(InstallError::CardGone)?;
    let program = system_folder.join("cmd.exe");
    let exit_code =
        run_as("runas", &program, &arguments, super::FORMAT_LIMIT).map_err(refusal_or_failure)?;
    if exit_code == 0 {
        Ok(())
    } else if is_same_card(card) {
        Err(InstallError::CardFailure {
            detail: format!("format.com : code {exit_code}"),
        })
    } else {
        Err(InstallError::CardGone)
    }
}

fn refusal_or_failure(error: io::Error) -> InstallError {
    if error.raw_os_error() == Some(ERROR_CANCELLED.cast_signed()) {
        InstallError::AccessDenied
    } else {
        error.into()
    }
}

fn run_as(verb: &str, program: &Path, arguments: &str, limit: Duration) -> io::Result<u32> {
    let verb = to_wide_string(Path::new(verb));
    let file = to_wide_string(program);
    let parameters = to_wide_string(Path::new(arguments));
    let mut execution = SHELLEXECUTEINFOW {
        cbSize: as_windows_length(size_of::<SHELLEXECUTEINFOW>()),
        fMask: SEE_MASK_NOCLOSEPROCESS | SEE_MASK_FLAG_NO_UI,
        lpVerb: verb.as_ptr(),
        lpFile: file.as_ptr(),
        lpParameters: parameters.as_ptr(),
        nShow: SW_HIDE,
        ..Default::default()
    };
    if unsafe { ShellExecuteExW(&raw mut execution) } == 0 {
        return Err(io::Error::last_os_error());
    }
    if execution.hProcess.is_null() {
        return Err(io::Error::other("programme sans suivi possible"));
    }
    let limit = u32::try_from(limit.as_millis()).unwrap_or(u32::MAX - 1);
    let mut exit_code = 1;
    let result = unsafe {
        if WaitForSingleObject(execution.hProcess, limit) != WAIT_OBJECT_0 {
            TerminateProcess(execution.hProcess, 1);
            Err(io::ErrorKind::TimedOut.into())
        } else if GetExitCodeProcess(execution.hProcess, &raw mut exit_code) == 0 {
            Err(io::Error::last_os_error())
        } else {
            Ok(exit_code)
        }
    };
    unsafe { CloseHandle(execution.hProcess) };
    result
}

#[cfg(test)]
mod tests {
    use std::fs;

    use super::*;

    const LIMIT: Duration = Duration::from_secs(20);

    fn card(id: &str, name: &str, file_system: &str) -> Card {
        Card {
            id: id.into(),
            name: name.into(),
            file_system: file_system.into(),
            total_bytes: 1,
            free_bytes: 1,
            writable: true,
            root: PathBuf::new(),
        }
    }

    fn system_letter() -> char {
        let system_folder = system_folder().unwrap();
        system_folder.to_str().unwrap().chars().next().unwrap()
    }

    #[test]
    fn reads_text_up_to_its_end() {
        let written = to_wide_string(Path::new("Été"));
        assert_eq!(written.last(), Some(&0));
        assert_eq!(read_wide_string(&written), "Été");
        assert_eq!(read_wide_string(&[65, 66]), "AB");
        assert_eq!(read_wide_string(&[]), "");
    }

    #[test]
    fn never_offers_the_system_disk() {
        let letter = system_letter();
        assert!(!is_removable(letter));
        assert!(list().iter().all(|card| card.root != root_of(letter)));
        assert!(free_space(&root_of(letter)).unwrap() > 0);
        assert!(free_space(Path::new(r"C:\absent\absent")).is_err());
    }

    #[test]
    fn recognizes_the_card_it_formatted() {
        let before = card("E:|0000000A|64", "ANCIEN (E:)", "FAT32");
        let is_done = |id, name, file_system| {
            is_formatted_version(&before, &card(id, name, file_system), "MPC_SAMPLE")
        };
        assert!(is_done("E:|0000000B|63", "MPC_SAMPLE (E:)", "exFAT"));
        assert!(!is_done("E:|0000000A|64", "MPC_SAMPLE (E:)", "exFAT"));
        assert!(!is_done("E:|0000000B|63", "AUTRE (E:)", "exFAT"));
        assert!(!is_done("E:|0000000B|63", "MPC_SAMPLE (E:)", "FAT32"));
    }

    #[test]
    fn a_card_that_left_is_not_formatted() {
        let volume = describe(system_letter()).unwrap();
        assert!(is_same_card(&volume));
        let changed_card = Card {
            id: format!("{}|00000000|1", super::super::device(&volume)),
            ..volume
        };
        assert!(!is_same_card(&changed_card));
        assert!(matches!(
            format(&changed_card, "MPC_SAMPLE"),
            Err(InstallError::CardGone)
        ));
    }

    #[test]
    fn a_refused_authorization_is_not_a_broken_card() {
        let from_code = |code| refusal_or_failure(io::Error::from_raw_os_error(code));
        assert!(matches!(from_code(1223), InstallError::AccessDenied));
        assert!(matches!(from_code(5), InstallError::AccessDenied));
        assert!(matches!(from_code(21), InstallError::CardFailure { .. }));
    }

    #[test]
    fn acts_only_on_the_card_with_the_same_serial() {
        let system_folder = system_folder().unwrap();
        let program = system_folder.join("cmd.exe");
        let volume = describe(system_letter()).unwrap();
        let exit_code = |card: &Card| {
            let arguments = only_if_same_card(&system_folder, card, "exit 7").unwrap();
            run_as("open", &program, &arguments, LIMIT).unwrap()
        };
        assert_eq!(exit_code(&volume), 7);
        let other_card = card("C:|FFFFFFFF|1", "", "");
        assert_eq!(exit_code(&other_card), 1);
        assert_eq!(
            only_if_same_card(&system_folder, &card("C:", "", ""), ""),
            None
        );
    }

    #[test]
    fn stops_a_program_that_waits_for_an_answer() {
        let program = system_folder().unwrap().join("cmd.exe");
        let waiting = run_as("open", &program, "/D /C pause", Duration::from_millis(300));
        assert_eq!(waiting.unwrap_err().kind(), io::ErrorKind::TimedOut);
        let without_answer = run_as("open", &program, "/D /C pause <NUL", LIMIT);
        assert!(without_answer.is_ok());
        assert!(run_as("open", Path::new(r"C:\absent.exe"), "", LIMIT).is_err());
    }

    struct VirtualDisk {
        folder: tempfile::TempDir,
        letter: char,
    }

    impl VirtualDisk {
        fn new() -> Self {
            let drives = unsafe { GetLogicalDrives() };
            let (_, letter) = ('A'..='Z')
                .enumerate()
                .skip(6)
                .find(|(position, _)| drives & (1 << position) == 0)
                .unwrap();
            let disk = Self {
                folder: tempfile::tempdir().unwrap(),
                letter,
            };
            let created = disk.diskpart(&format!(
                "create vdisk file=\"{0}\" maximum=128 type=expandable\r\n\
                 select vdisk file=\"{0}\"\r\n\
                 attach vdisk\r\n\
                 create partition primary\r\n\
                 format fs=fat32 quick\r\n\
                 assign letter={letter}\r\n",
                disk.image()
            ));
            assert!(created.status.success(), "{created:?}");
            disk
        }

        fn image(&self) -> String {
            self.folder.path().join("carte.vhdx").display().to_string()
        }

        fn diskpart(&self, script: &str) -> std::process::Output {
            let path = self.folder.path().join("diskpart.txt");
            fs::write(&path, script).unwrap();
            let mut command = Command::new(system_folder().unwrap().join("diskpart.exe"));
            command.arg("/s").arg(path);
            super::super::run_with_limit(command, Duration::from_secs(120)).unwrap()
        }

        fn volume(&self) -> Card {
            describe(self.letter).unwrap()
        }
    }

    impl Drop for VirtualDisk {
        fn drop(&mut self) {
            self.diskpart(&format!(
                "select vdisk file=\"{}\"\r\ndetach vdisk\r\n",
                self.image()
            ));
        }
    }

    #[test]
    #[ignore = "disque virtuel, droits d'administrateur"]
    fn formats_a_virtual_disk() {
        let disk = VirtualDisk::new();
        let before = disk.volume();
        assert_eq!(before.file_system, "FAT32");
        fs::write(before.root.join("ancien.txt"), "ancien").unwrap();

        format(&before, "MPC_SAMPLE").unwrap();
        let formatted = disk.volume();
        assert!(is_formatted_version(&before, &formatted, "MPC_SAMPLE"));
        assert!(!formatted.root.join("ancien.txt").exists());
        assert!(matches!(
            format(&before, "MPC_SAMPLE"),
            Err(InstallError::CardGone)
        ));

        let system_folder = system_folder().unwrap();
        assert!(format_as_administrator(&system_folder, &before, "AUTRE").is_err());
        assert_eq!(disk.volume().id, formatted.id);
        format_as_administrator(&system_folder, &formatted, "AUTRE").unwrap();
        wait_until_formatted(&formatted, "AUTRE").unwrap();
    }
}
