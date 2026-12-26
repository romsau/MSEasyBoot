use std::{
    path::{Path, PathBuf},
    sync::{Mutex, MutexGuard, PoisonError},
    time::Duration,
};

use serde::Serialize;
use tauri::{Manager, State, ipc::Channel};
use tokio_util::sync::CancellationToken;

use crate::{
    background::blocking,
    cards::{self, Card},
    content::{self, CardContent},
    download,
    error::InstallError,
    files,
    releases::{self, Release, Releases, RemoteFile, Source},
    staging,
    writer::{self, Changes, Package, Plan, Step},
};

#[derive(Default)]
pub(crate) struct Installer {
    releases: Mutex<Releases>,
    running: Mutex<Option<CancellationToken>>,
}

fn lock<Output>(mutex: &Mutex<Output>) -> MutexGuard<'_, Output> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

impl Installer {
    pub(crate) fn remember(&self, releases: &Releases) {
        lock(&self.releases).extend(releases.clone());
    }

    pub(crate) fn is_running(&self) -> bool {
        lock(&self.running).is_some()
    }

    pub(crate) fn start_running(&self) -> Result<Running<'_>, InstallError> {
        let mut running = lock(&self.running);
        if running.is_some() {
            return Err(InstallError::Busy);
        }
        let cancellation = CancellationToken::new();
        *running = Some(cancellation.clone());
        Ok(Running {
            installer: self,
            cancellation,
        })
    }
}

pub(crate) struct Running<'installer> {
    installer: &'installer Installer,
    cancellation: CancellationToken,
}

impl Drop for Running<'_> {
    fn drop(&mut self) {
        *lock(&self.installer.running) = None;
    }
}

#[derive(Clone, PartialEq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub(crate) enum Phase {
    Preparing,
    Downloading { name: &'static str, retry: usize },
    Copying { name: &'static str },
    Finishing,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum Reason {
    Network,
    CorruptDownload,
    BadArchive,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub(crate) struct Missing {
    id: &'static str,
    name: &'static str,
    reason: Reason,
}

#[derive(Clone, PartialEq, Serialize)]
pub(crate) struct Progress {
    percent: u8,
    phase: Phase,
    skipped: Option<Missing>,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum Mode {
    Menu,
    Direct,
    None,
}

#[derive(Debug, Serialize)]
pub(crate) struct Outcome {
    installed: Vec<&'static str>,
    missing: Vec<Missing>,
    mode: Mode,
}

struct Reporter<SendProgress: Fn(Progress)> {
    send_progress: SendProgress,
    last_progress: Option<Progress>,
    skipped: Option<Missing>,
}

impl<SendProgress: Fn(Progress)> Reporter<SendProgress> {
    fn new(send_progress: SendProgress) -> Self {
        Self {
            send_progress,
            last_progress: None,
            skipped: None,
        }
    }

    fn report(
        &mut self,
        phase: Phase,
        (range_start, range_end): (u64, u64),
        done_bytes: u64,
        total_bytes: u64,
    ) {
        let percent = range_start
            + (range_end - range_start) * done_bytes.min(total_bytes) / total_bytes.max(1);
        let percent = u8::try_from(percent).unwrap_or(100);
        let previous_percent = self
            .last_progress
            .as_ref()
            .map_or(0, |last_progress| last_progress.percent);
        let progress = Progress {
            percent: percent.max(previous_percent),
            phase,
            skipped: self.skipped.clone(),
        };
        if self.last_progress.as_ref() != Some(&progress) {
            (self.send_progress)(progress.clone());
            self.last_progress = Some(progress);
        }
    }
}

const DOWNLOAD_RANGE: (u64, u64) = (0, 50);
const COPY_RANGE: (u64, u64) = (50, 99);

#[cfg(not(test))]
const RETRY_DELAYS: [Duration; 2] = [Duration::from_secs(2), Duration::from_secs(5)];
#[cfg(test)]
const RETRY_DELAYS: [Duration; 2] = [Duration::from_millis(1); 2];

fn download_folder(app: &tauri::AppHandle) -> Option<PathBuf> {
    Some(app.path().app_cache_dir().ok()?.join("downloads"))
}

fn known_systems(ids: &[String]) -> Result<Vec<&'static Source>, InstallError> {
    let is_known = |id: &String| content::systems().any(|source| source.id == id);
    if !ids.iter().all(is_known) {
        return Err(InstallError::UnknownSystem);
    }
    Ok(content::systems()
        .filter(|source| ids.iter().any(|id| id == source.id))
        .collect())
}

struct Selection {
    installed: Vec<&'static Source>,
    removed: Vec<&'static Source>,
}

impl Selection {
    fn new(installed: &[String], removed: &[String]) -> Result<Self, InstallError> {
        let is_empty = installed.is_empty() && removed.is_empty();
        if is_empty || installed.iter().any(|id| removed.contains(id)) {
            return Err(InstallError::UnknownSystem);
        }
        Ok(Self {
            installed: known_systems(installed)?,
            removed: known_systems(removed)?,
        })
    }

    fn choose_plan(&self, content: &CardContent) -> Option<Plan<&'static Source>> {
        match self.installed.as_slice() {
            [] => None,
            [system] if !content.needs_menu(&self.installed, &self.removed) => {
                Some(Plan::Direct(system))
            }
            _ => Some(Plan::Menu {
                sampleboot: content::sampleboot(),
                systems: self.installed.clone(),
            }),
        }
    }
}

fn on_card<Output>(
    card: &Card,
    work: impl FnOnce() -> Result<Output, InstallError>,
) -> Result<Output, InstallError> {
    work().map_err(|error| match error {
        InstallError::Interrupted { .. } | InstallError::Cancelled => error,
        _ if !card.root.exists() => InstallError::CardGone,
        _ => error,
    })
}

async fn prepare_card(
    card_id: &str,
    selection: Selection,
    cancellation: &CancellationToken,
) -> Result<(Option<Plan<&'static Source>>, Vec<&'static Source>), InstallError> {
    let card = find_card(card_id, cancellation).await?;
    blocking(move || {
        on_card(&card, || {
            staging::recover(&card.root, &current_timestamp())?;
            let plan = selection.choose_plan(&content::read(&card.root)?);
            Ok((plan, selection.removed))
        })
    })
    .await
}

#[tauri::command]
pub(crate) async fn install(
    app: tauri::AppHandle,
    installer: State<'_, Installer>,
    card_id: String,
    systems: Vec<String>,
    removed: Vec<String>,
    on_progress: Channel<Progress>,
) -> Result<Outcome, InstallError> {
    let selection = Selection::new(&systems, &removed)?;
    let running = installer.start_running()?;
    let (plan, removed) = prepare_card(&card_id, selection, &running.cancellation).await?;
    let send_progress = move |progress| {
        let _ = on_progress.send(progress);
    };
    let Some(plan) = plan else {
        return run_removal(
            card_id,
            removed,
            running.cancellation.clone(),
            send_progress,
        )
        .await;
    };
    let mut releases = lock(&installer.releases).clone();
    if plan.all().any(|source| !releases.contains_key(source.id)) {
        tokio::select! {
            () = running.cancellation.cancelled() => return Err(InstallError::Cancelled),
            found_releases = releases::fetch_all() => releases.extend(found_releases?),
        }
    }
    let folder = download_folder(&app).ok_or_else(|| InstallError::Computer {
        detail: "pas de dossier de cache".to_owned(),
    })?;
    run_installation(
        card_id,
        (plan, removed),
        &releases,
        folder,
        running.cancellation.clone(),
        send_progress,
    )
    .await
}

#[tauri::command]
pub(crate) async fn format_card(
    installer: State<'_, Installer>,
    card_id: String,
) -> Result<Card, InstallError> {
    let _running = installer.start_running()?;
    blocking(move || cards::format(&card_id)).await
}

#[tauri::command]
pub(crate) fn cancel_install(installer: State<'_, Installer>) {
    if let Some(cancellation) = &*lock(&installer.running) {
        cancellation.cancel();
    }
}

#[tauri::command]
pub(crate) async fn discard_downloads(
    app: tauri::AppHandle,
    installer: State<'_, Installer>,
) -> Result<(), InstallError> {
    let Ok(_running) = installer.start_running() else {
        return Ok(());
    };
    remove_downloads(&app);
    Ok(())
}

pub(crate) fn remove_downloads(app: &tauri::AppHandle) {
    if let Some(folder) = download_folder(app)
        && let Err(error) = files::remove(&folder)
    {
        eprintln!("téléchargements non supprimés : {error}");
    }
}

async fn find_card(id: &str, cancellation: &CancellationToken) -> Result<Card, InstallError> {
    let id = id.to_owned();
    tokio::select! {
        biased;
        () = cancellation.cancelled() => Err(InstallError::Cancelled),
        card = blocking(move || cards::find(&id)) => card,
    }
}

fn current_timestamp() -> String {
    let current_time = time::OffsetDateTime::now_utc();
    let (year, month, day) = current_time.to_calendar_date();
    let (hour, minute, second) = current_time.to_hms();
    format!(
        "{year}{:02}{day:02}-{hour:02}{minute:02}{second:02}",
        u8::from(month)
    )
}

type Wanted<'releases> = (&'static Source, &'releases Release);

fn zip_path(folder: &Path, source: &Source, index: usize) -> PathBuf {
    folder.join(format!("{}-{index}.zip", source.id))
}

fn missing(source: &Source, reason: Reason) -> Missing {
    Missing {
        id: source.id,
        name: source.name,
        reason,
    }
}

fn find_releases<'releases>(
    plan: Plan<&'static Source>,
    releases: &'releases Releases,
) -> Result<(Option<Plan<Wanted<'releases>>>, Vec<Missing>), InstallError> {
    let mut without_release = Vec::new();
    let mut find = |source: &'static Source| {
        let release = releases.get(source.id);
        if release.is_none() {
            without_release.push(missing(source, Reason::Network));
        }
        release.map(|release| (source, release))
    };
    let wanted = match plan {
        Plan::Menu {
            sampleboot,
            systems,
        } => {
            let sampleboot = find(sampleboot).ok_or_else(|| InstallError::Network {
                detail: format!("{} : version introuvable", sampleboot.name),
            })?;
            let systems: Vec<_> = systems.into_iter().filter_map(find).collect();
            (!systems.is_empty()).then_some(Plan::Menu {
                sampleboot,
                systems,
            })
        }
        Plan::Direct(system) => find(system).map(Plan::Direct),
    };
    Ok((wanted, without_release))
}

fn download_bytes(wanted: &Plan<Wanted<'_>>) -> u64 {
    wanted
        .all()
        .map(|(_, release)| release.download_bytes)
        .sum()
}

async fn run_removal(
    card_id: String,
    removed: Vec<&'static Source>,
    cancellation: CancellationToken,
    send_progress: impl Fn(Progress) + Send + 'static,
) -> Result<Outcome, InstallError> {
    let mut reporter = Reporter::new(send_progress);
    reporter.report(Phase::Preparing, DOWNLOAD_RANGE, 0, 1);
    let card = find_card(&card_id, &cancellation).await?;
    blocking(move || {
        on_card(&card, || {
            let changes = Changes {
                plan: None,
                removed: &removed,
            };
            write_changes(&card, changes, &cancellation, reporter)?;
            Ok(Outcome {
                installed: Vec::new(),
                missing: Vec::new(),
                mode: remaining_mode(&content::read(&card.root)?),
            })
        })
    })
    .await
}

fn remaining_mode(content: &CardContent) -> Mode {
    if content.has_menu_systems() {
        Mode::Menu
    } else if content.has_direct_system() {
        Mode::Direct
    } else {
        Mode::None
    }
}

async fn run_installation(
    card_id: String,
    (plan, removed): (Plan<&'static Source>, Vec<&'static Source>),
    releases: &Releases,
    folder: PathBuf,
    cancellation: CancellationToken,
    send_progress: impl Fn(Progress) + Send + 'static,
) -> Result<Outcome, InstallError> {
    let mode = match plan {
        Plan::Menu { .. } => Mode::Menu,
        Plan::Direct(_) => Mode::Direct,
    };
    let nothing_installed = |missing| Outcome {
        installed: Vec::new(),
        missing,
        mode,
    };
    let mut reporter = Reporter::new(send_progress);
    reporter.report(Phase::Preparing, DOWNLOAD_RANGE, 0, 1);
    std::fs::create_dir_all(&folder).map_err(download::on_computer)?;

    let (wanted, mut missing) = find_releases(plan, releases)?;
    let Some(wanted) = wanted else {
        return Ok(nothing_installed(missing));
    };
    reporter.skipped = missing.last().cloned();
    let kept_files = find_kept_files(&folder, &wanted, &cancellation).await?;
    let total_bytes = download_bytes(&wanted);
    let kept_bytes = kept_files.iter().map(|(_, bytes)| bytes).sum();
    if kept_bytes > 0 {
        reporter.report(Phase::Preparing, DOWNLOAD_RANGE, kept_bytes, total_bytes);
    }
    check_space(&card_id, &folder, total_bytes, kept_bytes, &cancellation).await?;

    let kept_files: Vec<PathBuf> = kept_files.into_iter().map(|(path, _)| path).collect();
    let (packages, failed_systems) =
        download_all(&wanted, &folder, &kept_files, &cancellation, &mut reporter).await?;
    missing.extend(failed_systems);
    let Some(packages) = packages else {
        return Ok(nothing_installed(missing));
    };

    let card = find_card(&card_id, &cancellation).await?;
    blocking(move || {
        on_card(&card, || {
            let changes = Changes {
                plan: Some(&packages),
                removed: &removed,
            };
            write_changes(&card, changes, &cancellation, reporter)
        })?;
        remove_used(&folder, &packages, &missing);
        Ok(Outcome {
            installed: packages
                .systems()
                .iter()
                .map(|package| package.source.id)
                .collect(),
            missing,
            mode,
        })
    })
    .await
}

async fn check_space(
    card_id: &str,
    folder: &Path,
    total_bytes: u64,
    kept_bytes: u64,
    cancellation: &CancellationToken,
) -> Result<(), InstallError> {
    if cards::free_space(folder).is_ok_and(|free| free < total_bytes.saturating_sub(kept_bytes)) {
        return Err(InstallError::ComputerFull);
    }
    if find_card(card_id, cancellation).await?.free_bytes < total_bytes {
        return Err(InstallError::CardFull);
    }
    Ok(())
}

fn remove_used(folder: &Path, packages: &Plan<Package>, missing: &[Missing]) {
    let removal = if missing.is_empty() {
        files::remove(folder)
    } else {
        packages
            .systems()
            .iter()
            .flat_map(|package| &package.archives)
            .try_for_each(std::fs::remove_file)
    };
    if let Err(error) = removal {
        eprintln!("téléchargements non supprimés : {error}");
    }
}

async fn find_kept_files(
    folder: &Path,
    wanted: &Plan<Wanted<'_>>,
    cancellation: &CancellationToken,
) -> Result<Vec<(PathBuf, u64)>, InstallError> {
    let files: Vec<(PathBuf, RemoteFile)> = wanted
        .all()
        .flat_map(|(source, release)| {
            release
                .files
                .iter()
                .enumerate()
                .map(|(index, file)| (zip_path(folder, source, index), file.clone()))
        })
        .collect();
    let cancellation = cancellation.clone();
    blocking(move || {
        let kept_files = files
            .into_iter()
            .filter(|(path, file)| download::is_intact(path, file, &cancellation))
            .map(|(path, file)| (path, file.bytes))
            .collect();
        if cancellation.is_cancelled() {
            return Err(InstallError::Cancelled);
        }
        Ok(kept_files)
    })
    .await
}

async fn download_all<SendProgress: Fn(Progress)>(
    wanted: &Plan<Wanted<'_>>,
    folder: &Path,
    kept_files: &[PathBuf],
    cancellation: &CancellationToken,
    reporter: &mut Reporter<SendProgress>,
) -> Result<(Option<Plan<Package>>, Vec<Missing>), InstallError> {
    let mut downloads = Downloads {
        client: download::client()?,
        folder,
        kept_files,
        cancellation,
        reporter,
        total_bytes: download_bytes(wanted),
        done_bytes: 0,
        missing: Vec::new(),
    };
    let packages = match wanted {
        Plan::Menu {
            sampleboot,
            systems,
        } => {
            let sampleboot = downloads.fetch(*sampleboot).await?;
            let mut packages = Vec::new();
            for system in systems {
                packages.extend(downloads.fetch_or_skip(*system).await?);
            }
            (!packages.is_empty()).then_some(Plan::Menu {
                sampleboot,
                systems: packages,
            })
        }
        Plan::Direct(system) => downloads.fetch_or_skip(*system).await?.map(Plan::Direct),
    };
    Ok((packages, downloads.missing))
}

struct Downloads<'installation, SendProgress: Fn(Progress)> {
    client: reqwest::Client,
    folder: &'installation Path,
    kept_files: &'installation [PathBuf],
    cancellation: &'installation CancellationToken,
    reporter: &'installation mut Reporter<SendProgress>,
    total_bytes: u64,
    done_bytes: u64,
    missing: Vec<Missing>,
}

impl<SendProgress: Fn(Progress)> Downloads<'_, SendProgress> {
    async fn fetch(&mut self, wanted: Wanted<'_>) -> Result<Package, InstallError> {
        let package = download_one(
            &self.client,
            wanted,
            self.folder,
            self.kept_files,
            self.cancellation,
            &mut |phase, bytes| {
                self.reporter.report(
                    phase,
                    DOWNLOAD_RANGE,
                    self.done_bytes + bytes,
                    self.total_bytes,
                );
            },
        )
        .await?;
        self.done_bytes += wanted.1.download_bytes;
        Ok(package)
    }

    async fn fetch_or_skip(&mut self, wanted: Wanted<'_>) -> Result<Option<Package>, InstallError> {
        let reason = match self.fetch(wanted).await {
            Ok(package) => return Ok(Some(package)),
            Err(InstallError::Network { .. }) => Reason::Network,
            Err(InstallError::CorruptDownload { .. }) => Reason::CorruptDownload,
            Err(InstallError::BadArchive { .. }) => Reason::BadArchive,
            Err(error) => return Err(error),
        };
        let (source, release) = wanted;
        self.total_bytes -= release.download_bytes;
        let skipped = missing(source, reason);
        self.reporter.skipped = Some(skipped.clone());
        self.missing.push(skipped);
        Ok(None)
    }
}

async fn download_one(
    client: &reqwest::Client,
    (source, release): Wanted<'_>,
    folder: &Path,
    kept_files: &[PathBuf],
    cancellation: &CancellationToken,
    on_step: &mut impl FnMut(Phase, u64),
) -> Result<Package, InstallError> {
    let name = source.name;
    let mut done_bytes = 0;
    let mut archives = Vec::new();
    for (index, file) in release.files.iter().enumerate() {
        let destination = zip_path(folder, source, index);
        let mut retry = 0;
        on_step(Phase::Downloading { name, retry }, done_bytes);
        while !kept_files.contains(&destination) {
            let mut received_bytes = 0;
            let result = download::download(client, file, &destination, cancellation, |bytes| {
                received_bytes += bytes;
                on_step(
                    Phase::Downloading { name, retry },
                    done_bytes + received_bytes,
                );
            })
            .await;
            let Err(error) = result else { break };
            let is_temporary = matches!(
                error,
                InstallError::Network { .. } | InstallError::CorruptDownload { .. }
            );
            let Some(delay) = RETRY_DELAYS.get(retry).filter(|_| is_temporary) else {
                return Err(error);
            };
            retry += 1;
            on_step(Phase::Downloading { name, retry }, done_bytes);
            tokio::select! {
                () = cancellation.cancelled() => return Err(InstallError::Cancelled),
                () = tokio::time::sleep(*delay) => {}
            }
        }
        done_bytes += file.bytes;
        on_step(Phase::Downloading { name, retry: 0 }, done_bytes);
        archives.push(destination);
    }
    let package = Package {
        source,
        version: release.version.clone(),
        archives,
    };
    let cancellation = cancellation.clone();
    blocking(move || package.check(&cancellation).map(|()| package)).await
}

fn write_changes(
    card: &Card,
    changes: Changes<'_>,
    cancellation: &CancellationToken,
    mut reporter: Reporter<impl Fn(Progress)>,
) -> Result<(), InstallError> {
    writer::write(
        &card.root,
        changes,
        card.free_bytes,
        &current_timestamp(),
        cancellation,
        |step| match step {
            Step::Copying {
                name,
                copied_bytes: done_bytes,
                total_bytes,
            } => {
                reporter.report(Phase::Copying { name }, COPY_RANGE, done_bytes, total_bytes);
            }
            Step::Finishing => reporter.report(Phase::Finishing, COPY_RANGE, 1, 1),
        },
    )
}

#[cfg(test)]
mod tests;
