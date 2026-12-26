use std::{
    collections::{BTreeMap, BTreeSet},
    fs, io,
    path::{Path, PathBuf},
    slice,
};

use tokio_util::sync::CancellationToken;

use crate::{
    archive::{Archive, PlannedFile},
    content::{
        DirectSystem, direct_manifest, direct_system, has_menu, has_text, identify, is_shown,
        mod_folders,
    },
    error::InstallError,
    files,
    manifest::{DIRECT_MANIFEST_FILE, MANIFEST_FILE, Manifest},
    releases::{SAMPLEBOOT, Source},
    staging::{Placement, STAGING_FOLDER, Staging},
};

const USER_FILES: [&str; 9] = [
    "sampleboot.conf",
    "last",
    "last-boot.log",
    "sampleboot.txt",
    "sampleboot.png",
    "sampleboot.jpg",
    "sampleboot.jpeg",
    "sampleboot.bmp",
    "sampleboot.raw",
];
const FILES_WRITTEN_BY_SAMPLEBOOT: [&str; 4] = [
    "autorun/sampleboot/last",
    "autorun/sampleboot/last-boot.log",
    "autorun/sampleboot/boot-history.log",
    "autorun/sampleboot/detected-firmware.txt",
];
const CARD_BLOCK_BYTES: u64 = 128 * 1024;
const SAFETY_MARGIN_BYTES: u64 = 16 * 1024 * 1024;
const SAMPLEBOOT_LIST: &str = "sampleboot.json";
const FIRMWARES_MOST_BYTES: u64 = 1024 * 1024;

pub(crate) enum Plan<Item> {
    Menu {
        sampleboot: Item,
        systems: Vec<Item>,
    },
    Direct(Item),
}

impl<Item> Plan<Item> {
    pub(crate) fn systems(&self) -> &[Item] {
        match self {
            Self::Menu { systems, .. } => systems,
            Self::Direct(system) => slice::from_ref(system),
        }
    }

    pub(crate) fn all(&self) -> impl Iterator<Item = &Item> {
        let sampleboot = match self {
            Self::Menu { sampleboot, .. } => Some(sampleboot),
            Self::Direct(_) => None,
        };
        sampleboot.into_iter().chain(self.systems())
    }
}

#[derive(Clone, Copy)]
pub(crate) struct Changes<'changes> {
    pub plan: Option<&'changes Plan<Package>>,
    pub removed: &'changes [&'static Source],
}

impl<'changes> Changes<'changes> {
    fn systems(self) -> &'changes [Package] {
        self.plan.map_or(&[], Plan::systems)
    }
}

fn mod_folder(source: &Source, version: &str) -> String {
    format!("{}{}", source.folder, version.replace(' ', "-"))
}

#[cfg_attr(test, derive(Clone))]
pub(crate) struct Package {
    pub source: &'static Source,
    pub version: String,
    pub archives: Vec<PathBuf>,
}

impl Package {
    fn folder(&self) -> String {
        mod_folder(self.source, &self.version)
    }

    fn plan(&self, destination: &Path) -> Result<Vec<(Archive, Vec<PlannedFile>)>, InstallError> {
        let mut plan = Vec::new();
        for (position, path) in self.archives.iter().enumerate() {
            let archive = Archive::open(path, self.source.name)?;
            let mut planned = archive.plan_folders(self.source.root_folders, Path::new("root"));
            if position == 0 {
                planned.extend(archive.plan_autorun(destination)?);
            }
            plan.push((archive, planned));
        }
        Ok(plan)
    }

    pub(crate) fn check(&self, cancellation: &CancellationToken) -> Result<(), InstallError> {
        for (mut archive, planned) in self.plan(Path::new("os"))? {
            for file in &planned {
                archive.check(file, cancellation)?;
            }
        }
        Ok(())
    }
}

pub(crate) enum Step {
    Copying {
        name: &'static str,
        copied_bytes: u64,
        total_bytes: u64,
    },
    Finishing,
}

struct PlannedArchive {
    name: &'static str,
    archive: Archive,
    files: Vec<PlannedFile>,
}

fn plan_archives(changes: Changes<'_>) -> Result<Vec<PlannedArchive>, InstallError> {
    let mut planned_archives = Vec::new();
    let mut add = |package: &Package, destination: &Path| -> Result<(), InstallError> {
        for (archive, files) in package.plan(destination)? {
            planned_archives.push(PlannedArchive {
                name: package.source.name,
                archive,
                files,
            });
        }
        Ok(())
    };
    if let Some(Plan::Menu { sampleboot, .. }) = changes.plan {
        add(sampleboot, Path::new("sampleboot"))?;
    }
    for system in changes.systems() {
        add(system, &Path::new("mods").join(system.folder()))?;
    }
    Ok(planned_archives)
}

pub(crate) fn write(
    root: &Path,
    changes: Changes<'_>,
    free_bytes: u64,
    timestamp: &str,
    cancellation: &CancellationToken,
    mut on_step: impl FnMut(Step),
) -> Result<(), InstallError> {
    let mut planned_archives = plan_archives(changes)?;
    let all_files = || planned_archives.iter().flat_map(|planned| &planned.files);
    let total_bytes: u64 = all_files().map(|file| file.bytes).sum();
    let bytes_on_card: u64 = all_files()
        .map(|file| file.bytes.div_ceil(CARD_BLOCK_BYTES) * CARD_BLOCK_BYTES)
        .sum();
    if changes.plan.is_some() && bytes_on_card + SAFETY_MARGIN_BYTES > free_bytes {
        return Err(InstallError::CardFull);
    }

    refuse_links(root, changes)?;
    let staging = Staging::create(root, timestamp)?;
    let mut copied_bytes = 0;
    for planned in &mut planned_archives {
        for file in &planned.files {
            planned
                .archive
                .extract(file, &staging.path, cancellation, &mut |bytes| {
                    copied_bytes += bytes;
                    on_step(Step::Copying {
                        name: planned.name,
                        copied_bytes,
                        total_bytes: total_bytes * 2,
                    });
                })?;
        }
    }
    if let Some(Plan::Menu { sampleboot, .. }) = changes.plan {
        list_sampleboot(root, sampleboot, &staging.path)?;
    }
    for system in changes.systems() {
        let shared_files = planned_archives
            .iter()
            .filter(|planned| planned.name == system.source.name)
            .flat_map(|planned| &planned.files)
            .filter_map(|file| file.destination.strip_prefix("root").ok())
            .map(Path::to_owned)
            .collect();
        let folder = staging.path.join("mods").join(system.folder());
        let files = files::files_in(&folder)?;
        let manifest = Manifest::new(system.source, &system.version, files, shared_files);
        if let Some(Plan::Direct(_)) = changes.plan {
            manifest.write(&folder.join(DIRECT_MANIFEST_FILE))?;
        } else {
            write_menu_files(system.source, manifest, &folder)?;
        }
    }

    if cancellation.is_cancelled() {
        return Err(InstallError::Cancelled);
    }
    on_step(Step::Finishing);
    let placed_paths = placed_paths(&staging.path.join("root"))?;
    let mut planner = Planner {
        root,
        timestamp,
        removed: changes.removed,
        placement: Placement::default(),
    };
    planner.plan(changes.plan)?;
    staging.place(&planner.placement)?;
    remove_macos_files(root, &placed_paths);
    staging.finish(&planner.placement)
}

fn list_sampleboot(root: &Path, sampleboot: &Package, staging: &Path) -> io::Result<()> {
    let mut files: BTreeSet<_> = files::files_in(&staging.join("sampleboot"))?
        .into_iter()
        .chain(FILES_WRITTEN_BY_SAMPLEBOOT.map(PathBuf::from))
        .collect();
    if let Some(previous) = sampleboot_manifest(root)? {
        files.extend(previous.files());
    }
    let files = files.into_iter().collect();
    Manifest::new(sampleboot.source, &sampleboot.version, files, Vec::new())
        .write(&staging.join(SAMPLEBOOT_LIST))
}

fn sampleboot_manifest(root: &Path) -> io::Result<Option<Manifest>> {
    let manifest = Manifest::read(&root.join(DIRECT_MANIFEST_FILE))?;
    Ok(manifest.filter(|manifest| manifest.id == SAMPLEBOOT))
}

fn refuse_links(root: &Path, changes: Changes<'_>) -> Result<(), InstallError> {
    let shared_folders = changes
        .systems()
        .iter()
        .map(|system| system.source)
        .chain(changes.removed.iter().copied())
        .flat_map(|source| source.root_folders)
        .copied();
    let written_folders = ["autorun", "autorun/mods", "autorun/sampleboot"];
    match written_folders
        .into_iter()
        .chain(shared_folders)
        .find(|folder| files::is_link(&root.join(folder)))
    {
        Some(folder) => Err(InstallError::CardFailure {
            detail: format!("{folder} est un lien"),
        }),
        None => Ok(()),
    }
}

fn staged(path: impl AsRef<Path>) -> PathBuf {
    Path::new(STAGING_FOLDER).join(path)
}

fn is_users(path: &Path) -> bool {
    let Ok(path) = path.strip_prefix("autorun") else {
        return false;
    };
    let is_user_file = path.parent() == Some(Path::new("sampleboot"))
        && path
            .file_name()
            .is_some_and(|name| USER_FILES.contains(&name.to_string_lossy().as_ref()));
    is_user_file || path == Path::new("mods/_template")
}

fn owned_files(manifest: &Manifest) -> BTreeSet<PathBuf> {
    let mut owned_files: BTreeSet<_> = manifest.files().into_iter().collect();
    owned_files.insert(MANIFEST_FILE.into());
    owned_files
}

struct Planner<'card> {
    root: &'card Path,
    timestamp: &'card str,
    removed: &'card [&'static Source],
    placement: Placement,
}

impl Planner<'_> {
    fn is_present(&self, path: impl AsRef<Path>) -> io::Result<bool> {
        files::is_present(&self.root.join(path))
    }

    fn is_folder(&self, path: impl AsRef<Path>) -> io::Result<bool> {
        files::is_folder(&self.root.join(path))
    }

    fn is_removed(&self, manifest: &Manifest) -> bool {
        self.removed.iter().any(|source| source.id == manifest.id)
    }

    fn removed_direct(&self) -> io::Result<Option<Manifest>> {
        Ok(direct_manifest(self.root)?.filter(|manifest| self.is_removed(manifest)))
    }

    fn removal_folder(&self) -> String {
        format!("autorun-before-removal-{}", self.timestamp)
    }

    fn remove_from_menu(&mut self) -> io::Result<bool> {
        let mut has_other_systems = false;
        for folder in mod_folders(self.root)? {
            let is_removed = Manifest::read(&folder.join(MANIFEST_FILE))?
                .is_some_and(|manifest| self.is_removed(&manifest));
            if !is_removed {
                has_other_systems |= is_shown(&folder);
                continue;
            }
            let name = folder.file_name().unwrap_or_default().to_string_lossy();
            let aside = PathBuf::from(format!("{}-{name}", self.removal_folder()));
            self.placement
                .add(Path::new("autorun/mods").join(name.as_ref()), &aside);
            self.placement.uninstall_afterwards(aside);
        }
        Ok(has_other_systems)
    }

    fn plan_removal(&mut self, has_menu: bool, has_other_systems: bool) -> io::Result<()> {
        if has_menu {
            if has_other_systems {
                return Ok(());
            }
            let has_own_launcher = has_text(&self.root.join("autorun.sh"), &["SampleBoot"])?;
            let names: &[_] = if has_own_launcher {
                &["autorun.sh", "autorun"]
            } else {
                &["autorun"]
            };
            let manifest = sampleboot_manifest(self.root)?;
            self.set_root_aside(names, &self.removal_folder(), manifest.as_ref())
        } else if let Some(manifest) = self.removed_direct()? {
            self.set_root_aside(
                &["autorun.sh", "autorun"],
                &self.removal_folder(),
                Some(&manifest),
            )
        } else {
            Ok(())
        }
    }

    fn set_root_aside(
        &mut self,
        names: &[&str],
        aside: &str,
        manifest: Option<&Manifest>,
    ) -> io::Result<()> {
        let aside = PathBuf::from(aside);
        for name in names {
            if self.is_present(name)? {
                self.placement.add(name, aside.join(name));
            }
        }
        if let Some(manifest) = manifest {
            self.placement
                .add(DIRECT_MANIFEST_FILE, aside.join(MANIFEST_FILE));
            if self.is_removed(manifest) {
                self.placement.uninstall_afterwards(aside);
            } else {
                self.placement.remove_afterwards(aside);
            }
        } else if self.is_present(DIRECT_MANIFEST_FILE)? {
            self.set_replaced(Path::new(DIRECT_MANIFEST_FILE));
        }
        Ok(())
    }

    fn plan(&mut self, plan: Option<&Plan<Package>>) -> io::Result<()> {
        let has_menu = has_menu(self.root)?;
        let has_other_systems = has_menu && self.remove_from_menu()?;
        let shared_folders = staged("root");
        if self.is_present(&shared_folders)? {
            self.merge(&shared_folders, Path::new(""))?;
        }
        match plan {
            Some(Plan::Menu { systems, .. }) => self.plan_menu(systems, has_menu),
            Some(Plan::Direct(system)) => self.plan_direct(system),
            None => self.plan_removal(has_menu, has_other_systems),
        }
    }

    fn plan_menu(&mut self, systems: &[Package], has_menu: bool) -> io::Result<()> {
        if let Some(manifest) = self.removed_direct()? {
            self.set_root_aside(
                &["autorun.sh", "autorun"],
                &self.removal_folder(),
                Some(&manifest),
            )?;
            self.placement.add(staged("sampleboot/autorun"), "autorun");
        } else {
            if has_menu {
                self.update_sampleboot()?;
            } else {
                self.replace_autorun(systems)?;
            }
            if self.is_present(DIRECT_MANIFEST_FILE)? {
                self.set_replaced(Path::new(DIRECT_MANIFEST_FILE));
            }
        }
        self.placement
            .add(staged(SAMPLEBOOT_LIST), DIRECT_MANIFEST_FILE);
        let new_launcher = staged("sampleboot/autorun.sh");
        if self.is_present(&new_launcher)? {
            self.placement.add(new_launcher, "autorun.sh");
        }
        for system in systems {
            self.place_system(system, has_menu)?;
        }
        Ok(())
    }

    fn plan_direct(&mut self, system: &Package) -> io::Result<()> {
        let new_folder = staged("mods").join(system.folder());
        let aside = format!("autorun-before-{}-{}", system.source.id, self.timestamp);
        let previous = direct_manifest(self.root)?;
        if let Some(previous) = &previous
            && previous.id == system.source.id
        {
            let owned_files = owned_files(previous);
            self.keep_user_files(
                &owned_files,
                Path::new(""),
                &new_folder,
                Path::new("autorun"),
            )?;
        }
        self.set_root_aside(&["autorun.sh", "autorun"], &aside, previous.as_ref())?;
        for name in ["autorun", "autorun.sh", DIRECT_MANIFEST_FILE] {
            let new_path = new_folder.join(name);
            if self.is_present(&new_path)? {
                self.placement.add(new_path, name);
            }
        }
        Ok(())
    }

    fn set_replaced(&mut self, path: &Path) {
        self.placement.add(path, staged("replaced").join(path));
    }

    fn set_aside(&mut self, path: &Path) {
        let name = path.file_name().unwrap_or_default().to_string_lossy();
        let aside = path.with_file_name(format!("{name}-before-{}", self.timestamp));
        self.placement.add(path, aside);
    }

    fn merge(&mut self, new_folder: &Path, folder: &Path) -> io::Result<()> {
        for name in files::names_in(&self.root.join(new_folder))? {
            let new_path = new_folder.join(&name);
            let path = folder.join(&name);
            if files::is_macos_leftover(&self.root.join(&new_path)) {
                continue;
            }
            if self.is_present(&path)? {
                if is_users(&path) {
                    continue;
                }
                let is_new_folder = self.is_folder(&new_path)?;
                let is_folder = self.is_folder(&path)?;
                if is_new_folder && is_folder {
                    self.merge(&new_path, &path)?;
                    continue;
                }
                if is_new_folder == is_folder || files::is_link(&self.root.join(&path)) {
                    self.set_replaced(&path);
                } else {
                    self.set_aside(&path);
                }
            }
            self.placement.add(new_path, path);
        }
        Ok(())
    }

    fn keep_user_files(
        &mut self,
        owned_files: &BTreeSet<PathBuf>,
        old_version: &Path,
        new_version: &Path,
        folder: &Path,
    ) -> io::Result<()> {
        for name in files::names_in(&self.root.join(old_version).join(folder))? {
            let relative = folder.join(name);
            let old_path = old_version.join(&relative);
            let new_path = new_version.join(&relative);
            let holds_owned_files = owned_files
                .range(relative.clone()..)
                .next()
                .is_some_and(|file| file.starts_with(&relative));
            if self.is_folder(&old_path)? && (holds_owned_files || self.is_folder(&new_path)?) {
                self.keep_user_files(owned_files, old_version, new_version, &relative)?;
            } else if !holds_owned_files
                && !files::is_macos_leftover(&self.root.join(&old_path))
                && self.placement.is_free(self.root, &new_path)?
            {
                self.placement.add(old_path, new_path);
            }
        }
        Ok(())
    }

    fn update_sampleboot(&mut self) -> io::Result<()> {
        let new_autorun = staged("sampleboot/autorun");
        let new_list = self.root.join(&new_autorun).join("sampleboot/firmware.txt");
        let known_list = self.root.join("autorun/sampleboot/firmware.txt");
        if let Some(known_list) = files::read_start(&known_list, FIRMWARES_MOST_BYTES)?
            && let Some(added_list) = files::read_start(&new_list, FIRMWARES_MOST_BYTES)?
        {
            let merged_list = merge_firmwares(
                &String::from_utf8_lossy(&known_list),
                &String::from_utf8_lossy(&added_list),
            );
            files::write_synced(&new_list, merged_list.as_bytes())?;
        }
        self.merge(&new_autorun, Path::new("autorun"))?;
        if self.is_present("autorun.sh")? {
            if has_text(&self.root.join("autorun.sh"), &["SampleBoot"])? {
                self.set_replaced(Path::new("autorun.sh"));
            } else {
                self.launcher_before_sampleboot();
            }
        }
        Ok(())
    }

    fn launcher_before_sampleboot(&mut self) {
        let aside = format!("autorun.sh-before-sampleboot-{}", self.timestamp);
        self.placement.add("autorun.sh", aside);
    }

    fn replace_autorun(&mut self, systems: &[Package]) -> io::Result<()> {
        let new_autorun = staged("sampleboot/autorun");
        let has_launcher = self.is_present("autorun.sh")?;
        if let Some(direct) = direct_system(self.root)? {
            let folder = self.join_menu(direct, systems, &new_autorun)?;
            self.placement.add("autorun", folder.join("autorun"));
            if has_launcher {
                self.placement.add("autorun.sh", folder.join("autorun.sh"));
            }
        } else {
            if self.is_present("autorun")? {
                let aside = format!("autorun-before-sampleboot-{}", self.timestamp);
                self.placement.add("autorun", aside);
            }
            if has_launcher {
                self.launcher_before_sampleboot();
            }
        }
        self.placement.add(new_autorun, "autorun");
        Ok(())
    }

    fn join_menu(
        &mut self,
        direct: DirectSystem,
        systems: &[Package],
        new_autorun: &Path,
    ) -> io::Result<PathBuf> {
        let DirectSystem { source, manifest } = direct;
        let name = manifest.as_ref().map_or_else(
            || source.name.replace(' ', "-"),
            |manifest| mod_folder(source, &manifest.version),
        );
        let new_version = systems.iter().find(|system| system.source.id == source.id);
        let name = match new_version {
            Some(_) => format!("_{name}-{}", self.timestamp),
            None => name,
        };
        let mods = Path::new("mods").join(name);
        let folder = new_autorun.join(&mods);
        let folder_on_card = self.root.join(&folder);
        fs::create_dir_all(&folder_on_card)?;
        let Some(manifest) = manifest else {
            write_menu_name(source, source.name, &folder_on_card)?;
            return Ok(folder);
        };
        if let Some(new_version) = new_version {
            self.keep_user_files(
                &owned_files(&manifest),
                Path::new(""),
                &staged("mods").join(new_version.folder()),
                Path::new("autorun"),
            )?;
            self.placement
                .remove_afterwards(Path::new("autorun").join(mods));
        }
        write_menu_files(source, manifest, &folder_on_card)?;
        Ok(folder)
    }

    fn place_system(&mut self, system: &Package, has_menu: bool) -> io::Result<()> {
        let mods = Path::new("autorun").join("mods");
        let new_name = system.folder();
        let new_folder = staged("mods").join(&new_name);
        let folder = mods.join(&new_name);
        let old_folders = if has_menu {
            mod_folders(self.root)?
        } else {
            Vec::new()
        };
        let mut is_in_the_way = has_menu && self.is_present(&folder)?;
        for old_folder in old_folders {
            let name = old_folder.file_name().unwrap_or_default().to_string_lossy();
            let has_same_name = name.eq_ignore_ascii_case(&new_name);
            let is_same_system = identify(&old_folder, self.root)?
                .is_some_and(|installed| installed.is(system.source));
            if !is_same_system && !has_same_name {
                continue;
            }
            is_in_the_way &= !has_same_name;
            let old_version = mods.join(name.as_ref());
            let hidden_folder = if name.starts_with('_') {
                old_version.clone()
            } else {
                mods.join(format!("_{name}-{}", self.timestamp))
            };
            if is_same_system
                && let Some(manifest) = Manifest::read(&old_folder.join(MANIFEST_FILE))?
            {
                let owned_files = owned_files(&manifest);
                self.keep_user_files(&owned_files, &old_version, &new_folder, Path::new(""))?;
                self.placement.remove_afterwards(hidden_folder.clone());
            }
            if hidden_folder != old_version {
                self.placement.add(old_version, hidden_folder);
            }
        }
        if is_in_the_way {
            let hidden_folder = mods.join(format!("_{new_name}-{}", self.timestamp));
            self.placement.add(&folder, hidden_folder);
        }
        self.placement.add(new_folder, folder);
        Ok(())
    }
}

fn placed_paths(shared_files: &Path) -> io::Result<BTreeSet<PathBuf>> {
    let mut placed_paths = BTreeSet::from(["autorun".into(), "autorun.sh".into()]);
    if files::is_present(shared_files)? {
        for file in files::files_in(shared_files)? {
            placed_paths.extend(
                file.ancestors()
                    .filter(|ancestor| *ancestor != Path::new(""))
                    .map(Path::to_owned),
            );
        }
    }
    Ok(placed_paths)
}

fn remove_macos_files(root: &Path, placed_paths: &BTreeSet<PathBuf>) {
    let files_in_autorun = files::files_in(&root.join("autorun")).unwrap_or_default();
    let files_in_autorun = files_in_autorun
        .iter()
        .map(|file| root.join("autorun").join(file));
    let files_beside_placed = placed_paths.iter().filter_map(|path| {
        let name = path.file_name()?.to_string_lossy();
        Some(root.join(path).with_file_name(format!("._{name}")))
    });
    for path in files_in_autorun.chain(files_beside_placed) {
        if files::is_macos_leftover(&path) {
            let _ = fs::remove_file(path);
        }
    }
}

fn write_menu_name(source: &Source, label: &str, folder: &Path) -> io::Result<Vec<PathBuf>> {
    let mut contents = vec![("sampleboot.txt", format!("{label}\n"))];
    if source.in_place {
        contents.push(("sampleboot.inplace", String::new()));
    }
    for (name, content) in &contents {
        files::write_synced(&folder.join(name), content.as_bytes())?;
    }
    Ok(contents.iter().map(|(name, _)| name.into()).collect())
}

fn write_menu_files(source: &Source, manifest: Manifest, folder: &Path) -> io::Result<()> {
    let label = format!("{} {}", source.name, manifest.version);
    let mut files = manifest.files();
    files.extend(write_menu_name(source, &label, folder)?);
    files.push(MANIFEST_FILE.into());
    Manifest::new(source, &manifest.version, files, manifest.shared())
        .write(&folder.join(MANIFEST_FILE))
}

fn merge_firmwares(known_list: &str, new_list: &str) -> String {
    let version_by_fingerprint: BTreeMap<&str, &str> = known_list
        .lines()
        .chain(new_list.lines())
        .filter_map(|line| line.trim().split_once(char::is_whitespace))
        .map(|(fingerprint, version)| (fingerprint, version.trim()))
        .collect();
    let mut merged_list = String::new();
    for (fingerprint, version) in version_by_fingerprint {
        merged_list.extend([fingerprint, " ", version, "\n"]);
    }
    merged_list
}

#[cfg(test)]
mod tests;
