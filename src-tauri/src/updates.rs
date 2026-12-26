use std::sync::{Mutex, MutexGuard, PoisonError};

use tauri::{AppHandle, Runtime, State, ipc::Channel};
use tauri_plugin_updater::{Update, UpdaterExt};

use crate::{error::InstallError, installer::Installer};

#[derive(Default)]
pub(crate) struct Updates {
    found: Mutex<Option<Update>>,
    downloaded: Mutex<Option<Vec<u8>>>,
}

fn lock<Output>(mutex: &Mutex<Output>) -> MutexGuard<'_, Output> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

impl Updates {
    fn found(&self) -> Result<Update, InstallError> {
        lock(&self.found).clone().ok_or_else(nothing_to_install)
    }
}

fn nothing_to_install() -> InstallError {
    InstallError::Computer {
        detail: "aucune mise à jour prête".to_owned(),
    }
}

impl From<tauri_plugin_updater::Error> for InstallError {
    fn from(error: tauri_plugin_updater::Error) -> Self {
        Self::Network {
            detail: error.to_string(),
        }
    }
}

fn percent(downloaded_bytes: u64, total_bytes: Option<u64>) -> u64 {
    match total_bytes {
        Some(total_bytes) if total_bytes > 0 => (downloaded_bytes * 100 / total_bytes).min(100),
        _ => 0,
    }
}

async fn find<AppRuntime: Runtime>(
    app: &AppHandle<AppRuntime>,
) -> Result<Option<Update>, InstallError> {
    Ok(app.updater()?.check().await?)
}

async fn download(
    update: &Update,
    mut on_percent: impl FnMut(u64),
) -> Result<Vec<u8>, InstallError> {
    let mut downloaded_bytes = 0;
    let mut last_percent = 0;
    let on_chunk = |chunk_bytes: usize, total_bytes: Option<u64>| {
        downloaded_bytes += chunk_bytes as u64;
        let new_percent = percent(downloaded_bytes, total_bytes);
        if new_percent != last_percent {
            last_percent = new_percent;
            on_percent(new_percent);
        }
    };
    Ok(update.download(on_chunk, || {}).await?)
}

#[tauri::command]
pub(crate) async fn check_update<AppRuntime: Runtime>(
    app: AppHandle<AppRuntime>,
    updates: State<'_, Updates>,
) -> Result<Option<String>, InstallError> {
    let update = find(&app).await?;
    let version = update.as_ref().map(|update| update.version.clone());
    *lock(&updates.found) = update;
    Ok(version)
}

#[tauri::command]
pub(crate) async fn download_update(
    updates: State<'_, Updates>,
    installer: State<'_, Installer>,
    on_progress: Channel<u64>,
) -> Result<(), InstallError> {
    let _running = installer.start_running()?;
    let update = updates.found()?;
    let content = download(&update, |percent| {
        let _ = on_progress.send(percent);
    })
    .await?;
    *lock(&updates.downloaded) = Some(content);
    Ok(())
}

#[tauri::command]
pub(crate) async fn restart_to_update<AppRuntime: Runtime>(
    app: AppHandle<AppRuntime>,
    updates: State<'_, Updates>,
    installer: State<'_, Installer>,
) -> Result<(), InstallError> {
    let running = installer.start_running()?;
    let update = updates.found()?;
    let content = lock(&updates.downloaded)
        .take()
        .ok_or_else(nothing_to_install)?;
    update.install(content)?;
    drop(running);
    app.restart()
}

#[cfg(test)]
mod tests {
    use std::io::{Read, Write};

    use tauri::Manager;
    use tauri::test::{MockRuntime, mock_builder, mock_context, noop_assets};

    use super::*;

    const CONTENT: &str = "nouvelle version";
    const PUBLIC_KEY: &str = "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IEI3N0UyMEFGNzlDM0NDODEKUldTQnpNTjVyeUIrdHd4VDhBQjZLMjFXTDZjZHgxQ1VmQStQb2FRVFZERk1zYVlwVDdvQXAwVlYK";
    const SIGNATURE: &str = "dW50cnVzdGVkIGNvbW1lbnQ6IHNpZ25hdHVyZSBmcm9tIHRhdXJpIHNlY3JldCBrZXkKUlVTQnpNTjVyeUIrdCtEcy91YnRKRjJNck5KSnpmNmtsSzJHQ0Rzb2t2Uzl5N3JHNDcwLzhFOVhBeXA4T3c3c09ia3BZRWpidENvT24waVlCcHdEQVpRSFhHR25qcUx1TndJPQp0cnVzdGVkIGNvbW1lbnQ6IHRpbWVzdGFtcDoxNzk4MjkyNDQ2CWZpbGU6dXBkYXRlLmJpbgl2ZXJzaW9uOjEuMS4wCnhFeEhsTUE2dllac2lkSHV0dnVNalBXazFFdUxaVlNzaHg2UjF5R3hQWHBiMHJyNGVZQnBYNmFDeHlqQzlpL2tEZ3lqVlYweitrT01vcHhBQW5TRER3PT0K";

    const SIGNATURE_WITHOUT_VERSION: &str = "dW50cnVzdGVkIGNvbW1lbnQ6IHNpZ25hdHVyZSBmcm9tIHRhdXJpIHNlY3JldCBrZXkKUlVTQnpNTjVyeUIrdHpaSTh6alZibzVIM2laRWdZVFRMQ3M0VEpCYjRDNWxpNFl3RkZlazhJOHlDYWZQM3NyeVROVldLektOczNMSDVUUW9odm1NVjlvTFM4MXpMbWloQ2dRPQp0cnVzdGVkIGNvbW1lbnQ6IHRpbWVzdGFtcDoxNzk4MjkxNjcwCWZpbGU6dXBkYXRlLmJpbgp4WkVtblRyTUFyNTZndHJhd0wzNzRJR2psUWtKMDlqTmRBYjhHaXYzVTBIVmd2cDRVQzhta1NVbXQ4WWw3b0pvUG10VnVZMDc3djhTMXZOYndMZ2ZDdz09Cg==";

    fn serve(answer: impl Fn(&str) -> String + Send + 'static) -> String {
        let server = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let address = format!("http://{}", server.local_addr().unwrap());
        let own_address = address.clone();
        std::thread::spawn(move || {
            for stream in server.incoming() {
                let mut stream = stream.unwrap();
                let mut request = [0; 4096];
                let length = stream.read(&mut request).unwrap();
                let body = if String::from_utf8_lossy(&request[..length]).starts_with("GET /app") {
                    CONTENT.to_owned()
                } else {
                    answer(&own_address)
                };
                let length = body.len();
                let _ = write!(
                    stream,
                    "HTTP/1.1 200 OK\r\nContent-Length: {length}\r\nConnection: close\r\n\r\n{body}"
                );
            }
        });
        address
    }

    fn requires_signed_version() -> bool {
        let settings: serde_json::Value =
            serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        settings["plugins"]["updater"]["requireSignedVersion"] == true
    }

    fn app_that_asks(address: &str) -> tauri::App<MockRuntime> {
        let mut context = mock_context(noop_assets());
        context.package_info_mut().version = "1.0.0".parse().unwrap();
        context.config_mut().plugins.0.insert(
            "updater".to_owned(),
            serde_json::json!({
                "endpoints": [address],
                "pubkey": PUBLIC_KEY,
                "requireSignedVersion": requires_signed_version(),
            }),
        );
        mock_builder()
            .plugin(tauri_plugin_updater::Builder::new().build())
            .build(context)
            .unwrap()
    }

    fn release(version: &'static str, signature: &'static str) -> String {
        serve(move |address| {
            let url = format!("{address}/app");
            serde_json::json!({ "version": version, "url": url, "signature": signature })
                .to_string()
        })
    }

    #[tokio::test]
    async fn finds_downloads_and_checks_a_newer_version() {
        let app = app_that_asks(&release("1.1.0", SIGNATURE));
        let update = find(app.handle()).await.unwrap().unwrap();
        assert_eq!(update.version, "1.1.0");
        let mut percents = Vec::new();
        let content = download(&update, |percent| percents.push(percent))
            .await
            .unwrap();
        assert_eq!(content, CONTENT.as_bytes());
        assert_eq!(percents.last(), Some(&100));
    }

    #[tokio::test]
    async fn keeps_the_download_until_the_restart() {
        let app = app_that_asks(&release("1.1.0", SIGNATURE));
        app.manage(Updates::default());
        app.manage(Installer::default());
        let download = || {
            let channel = Channel::new(|_| Ok(()));
            download_update(app.state(), app.state(), channel)
        };
        let restart = || restart_to_update(app.handle().clone(), app.state(), app.state());
        assert!(download().await.is_err());
        let version = check_update(app.handle().clone(), app.state()).await;
        assert_eq!(version.unwrap().as_deref(), Some("1.1.0"));
        assert!(restart().await.is_err());
        let running = app.state::<Installer>();
        let running = running.start_running().unwrap();
        assert!(matches!(download().await, Err(InstallError::Busy)));
        assert!(matches!(restart().await, Err(InstallError::Busy)));
        drop(running);
        download().await.unwrap();
        let downloaded = lock(&app.state::<Updates>().downloaded).clone();
        assert_eq!(downloaded.unwrap(), CONTENT.as_bytes());
        assert!(!app.state::<Installer>().is_running());
    }

    #[tokio::test]
    async fn refuses_a_file_that_is_not_signed_by_our_key() {
        let app = app_that_asks(&release("1.1.0", "bm9u"));
        let update = find(app.handle()).await.unwrap().unwrap();
        assert!(download(&update, |_| {}).await.is_err());
    }

    #[tokio::test]
    async fn refuses_a_signed_file_presented_as_another_version() {
        for signature in [SIGNATURE, SIGNATURE_WITHOUT_VERSION] {
            let app = app_that_asks(&release("1.2.0", signature));
            let update = find(app.handle()).await.unwrap().unwrap();
            assert!(download(&update, |_| {}).await.is_err());
        }
    }

    #[tokio::test]
    async fn ignores_the_same_version_and_an_older_one() {
        for version in ["1.0.0", "0.9.0"] {
            let app = app_that_asks(&release(version, SIGNATURE));
            assert!(find(app.handle()).await.unwrap().is_none());
        }
    }

    #[tokio::test]
    async fn says_when_the_answer_is_unreadable() {
        let app = app_that_asks(&serve(|_| "<html>".to_owned()));
        let error = find(app.handle()).await.err().unwrap();
        assert!(matches!(error, InstallError::Network { .. }));
    }

    #[test]
    fn the_percentage_stays_between_0_and_100() {
        assert_eq!(percent(5, None), 0);
        assert_eq!(percent(5, Some(0)), 0);
        assert_eq!(percent(1, Some(3)), 33);
        assert_eq!(percent(4, Some(3)), 100);
    }
}
