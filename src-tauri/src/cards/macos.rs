use std::{
    ffi::{CStr, CString, OsStr},
    io,
    os::unix::ffi::OsStrExt,
    path::{Path, PathBuf},
    process::{Command, Output},
    ptr,
    time::Duration,
};

use serde::Deserialize;

use super::Card;
use crate::error::InstallError;

#[derive(Default, Deserialize)]
#[serde(rename_all = "PascalCase", default)]
struct DiskInfo {
    volume_name: String,
    #[serde(rename = "VolumeUUID")]
    volume_uuid: String,
    device_identifier: String,
    filesystem_type: String,
    filesystem_name: String,
    bus_protocol: String,
    mount_point: String,
    total_size: u64,
    removable_media: bool,
    writable_volume: bool,
}

const INFO_LIMIT: Duration = Duration::from_secs(10);
const EJECT_LIMIT: Duration = Duration::from_secs(30);

fn diskutil(arguments: &[&OsStr], limit: Duration) -> io::Result<Output> {
    let mut command = Command::new("/usr/sbin/diskutil");
    command.args(arguments);
    super::run_with_limit(command, limit)
}

fn mounted_file_systems() -> Vec<libc::statfs> {
    let count = unsafe { libc::getfsstat(ptr::null_mut(), 0, libc::MNT_NOWAIT) };
    let mut file_systems = Vec::with_capacity(usize::try_from(count).unwrap_or(0));
    let Ok(buffer_bytes) = i32::try_from(file_systems.capacity() * size_of::<libc::statfs>())
    else {
        return Vec::new();
    };
    unsafe {
        let read_count = libc::getfsstat(file_systems.as_mut_ptr(), buffer_bytes, libc::MNT_NOWAIT);
        file_systems.set_len(usize::try_from(read_count).unwrap_or(0));
    }
    file_systems
}

fn local_volume(file_system: &libc::statfs) -> Option<PathBuf> {
    let is_local = file_system.f_flags & libc::MNT_LOCAL.cast_unsigned() != 0;
    let mount_point = unsafe { CStr::from_ptr(file_system.f_mntonname.as_ptr()) };
    let mount_point = Path::new(OsStr::from_bytes(mount_point.to_bytes()));
    (is_local && mount_point.starts_with("/Volumes")).then(|| mount_point.to_owned())
}

fn describe(volume: &Path) -> Option<DiskInfo> {
    let arguments = [OsStr::new("info"), OsStr::new("-plist"), volume.as_os_str()];
    let output = diskutil(&arguments, INFO_LIMIT).ok()?;
    plist::from_bytes(&output.stdout).ok()
}

fn accepts_images() -> bool {
    cfg!(debug_assertions) && std::env::var_os("MSEASYBOOT_DISK_IMAGES").is_some()
}

fn to_card(disk_info: DiskInfo) -> Option<Card> {
    let is_disk_image = disk_info.bus_protocol == "Disk Image";
    if !disk_info.removable_media
        || (is_disk_image && !accepts_images())
        || disk_info.mount_point.is_empty()
    {
        return None;
    }
    let root = PathBuf::from(disk_info.mount_point);
    let file_system = if disk_info.filesystem_type == "exfat" {
        "exFAT".to_owned()
    } else {
        disk_info
            .filesystem_name
            .trim_start_matches("MS-DOS ")
            .to_owned()
    };
    Some(Card {
        id: format!(
            "{}|{}|{}",
            disk_info.device_identifier, disk_info.volume_uuid, disk_info.total_size
        ),
        name: disk_info.volume_name,
        file_system,
        total_bytes: disk_info.total_size,
        free_bytes: free_space(&root).unwrap_or(0),
        writable: disk_info.writable_volume,
        root,
    })
}

pub(crate) fn list() -> Vec<Card> {
    mounted_file_systems()
        .iter()
        .filter_map(local_volume)
        .filter_map(|volume| to_card(describe(&volume)?))
        .collect()
}

pub(crate) fn eject(card: &Card) -> bool {
    diskutil(&["eject", super::device(card)].map(OsStr::new), EJECT_LIMIT)
        .is_ok_and(|output| output.status.success())
}

pub(crate) fn format(card: &Card, name: &str) -> Result<(), InstallError> {
    let arguments = ["eraseVolume", "ExFAT", name, super::device(card)].map(OsStr::new);
    let output = diskutil(&arguments, super::FORMAT_LIMIT)?;
    if output.status.success() {
        Ok(())
    } else {
        Err(InstallError::CardFailure {
            detail: String::from_utf8_lossy(&output.stderr).into_owned(),
        })
    }
}

pub(crate) fn free_space(path: &Path) -> io::Result<u64> {
    let path = CString::new(path.as_os_str().as_bytes())?;
    let mut file_system_statistics = std::mem::MaybeUninit::<libc::statvfs>::uninit();
    let file_system_statistics = unsafe {
        if libc::statvfs(path.as_ptr(), file_system_statistics.as_mut_ptr()) != 0 {
            return Err(io::Error::last_os_error());
        }
        file_system_statistics.assume_init()
    };
    Ok(u64::from(file_system_statistics.f_bavail) * file_system_statistics.f_frsize)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn exfat() -> DiskInfo {
        DiskInfo {
            volume_name: "MPC".into(),
            device_identifier: "disk9s1".into(),
            volume_uuid: "U".into(),
            filesystem_type: "exfat".into(),
            filesystem_name: "ExFAT".into(),
            bus_protocol: "USB".into(),
            mount_point: "/Volumes/MPC".into(),
            total_size: 64,
            removable_media: true,
            writable_volume: true,
        }
    }

    #[test]
    fn keeps_a_removable_card() {
        let card = to_card(exfat()).unwrap();
        assert_eq!(
            (card.id.as_str(), card.file_system.as_str()),
            ("disk9s1|U|64", "exFAT")
        );
        assert!(card.clone().check().is_ok());
    }

    #[test]
    fn never_offers_an_external_disk() {
        assert_eq!(
            to_card(DiskInfo {
                removable_media: false,
                ..exfat()
            }),
            None
        );
    }

    #[test]
    fn names_the_other_formats() {
        let disk_info = DiskInfo {
            filesystem_type: "msdos".into(),
            filesystem_name: "MS-DOS FAT32".into(),
            ..exfat()
        };
        let card = to_card(disk_info).unwrap();
        assert_eq!(card.file_system, "FAT32");
        assert!(card.check().is_err());
    }

    #[test]
    fn refuses_a_locked_card() {
        assert!(
            to_card(DiskInfo {
                writable_volume: false,
                ..exfat()
            })
            .unwrap()
            .check()
            .is_err()
        );
    }

    #[test]
    fn never_offers_a_disk_image_nor_an_unmounted_volume() {
        let disk_image = DiskInfo {
            bus_protocol: "Disk Image".into(),
            ..exfat()
        };
        assert_eq!(to_card(disk_image).is_some(), accepts_images());
        let unmounted = DiskInfo {
            mount_point: String::new(),
            ..exfat()
        };
        assert_eq!(to_card(unmounted), None);
    }

    #[test]
    fn never_offers_the_system_disk() {
        let disk_info = describe(Path::new("/")).unwrap();
        assert_eq!(disk_info.mount_point, "/");
        assert_eq!(to_card(disk_info), None);
        assert!(list().iter().all(|card| card.root != Path::new("/")));
    }

    #[test]
    fn ignores_the_volumes_of_the_network() {
        let mounted = |mount_point: &str, flags: i32| {
            let mut file_system = unsafe { std::mem::zeroed::<libc::statfs>() };
            file_system.f_flags = flags.cast_unsigned();
            for (character, byte) in file_system.f_mntonname.iter_mut().zip(mount_point.bytes()) {
                *character = byte.cast_signed();
            }
            local_volume(&file_system)
        };
        let card = Path::new("/Volumes/Été");
        assert_eq!(
            mounted("/Volumes/Été", libc::MNT_LOCAL).as_deref(),
            Some(card)
        );
        assert_eq!(mounted("/Volumes/Été", libc::MNT_NOSUID), None);
        assert_eq!(mounted("/", libc::MNT_LOCAL), None);
        assert!(!mounted_file_systems().is_empty());
    }

    #[test]
    fn reads_nothing_from_a_missing_volume() {
        let missing = Path::new("/Volumes/mseasyboot-absent");
        assert!(describe(missing).is_none_or(|disk_info| to_card(disk_info).is_none()));
        assert!(free_space(missing).is_err());
        assert!(free_space(Path::new("a\0b")).is_err());
        assert!(free_space(Path::new("/")).unwrap() > 0);
    }
}
