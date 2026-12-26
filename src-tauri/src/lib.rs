mod archive;
mod background;
mod cards;
mod content;
mod download;
mod error;
mod files;
mod firmware;
mod installer;
mod manifest;
#[cfg(target_os = "macos")]
mod menu;
mod releases;
mod staging;
mod updates;
mod writer;

use tauri::Manager;

fn system_language<AppRuntime: tauri::Runtime>() -> tauri::plugin::TauriPlugin<AppRuntime> {
    let language = serde_json::json!(sys_locale::get_locale());
    tauri::plugin::Builder::new("system-language")
        .js_init_script(format!("window.__SYSTEM_LANGUAGE__ = {language};"))
        .build()
}

const WINDOW_WIDTH: f64 = 450.0;
const WINDOW_HEIGHT: f64 = 680.0;
const SMALLEST_WINDOW_HEIGHT: f64 = 540.0;
const SCREEN_MARGIN: f64 = 48.0;

fn window_height(available_height: f64) -> f64 {
    (available_height - SCREEN_MARGIN).clamp(SMALLEST_WINDOW_HEIGHT, WINDOW_HEIGHT)
}

fn fit_to_screen(window: &tauri::WebviewWindow) -> tauri::Result<()> {
    let Some(monitor) = window.current_monitor()? else {
        return Ok(());
    };
    let available_height = f64::from(monitor.work_area().size.height) / monitor.scale_factor();
    let height = window_height(available_height);
    if height < WINDOW_HEIGHT {
        window.set_size(tauri::LogicalSize::new(WINDOW_WIDTH, height))?;
        window.center()?;
    }
    Ok(())
}

fn stay_open_while(is_installing: bool, prevent: impl FnOnce()) {
    if is_installing {
        prevent();
    }
}

fn is_installing(manager: &impl Manager<tauri::Wry>) -> bool {
    manager.state::<installer::Installer>().is_running()
}

pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(target_os = "macos")]
    let builder = builder.menu(menu::build).on_menu_event(menu::on_event);
    let app = builder
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            for window in app.webview_windows().values() {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(system_language())
        .manage(installer::Installer::default())
        .manage(updates::Updates::default())
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                stay_open_while(is_installing(window), || api.prevent_close());
            }
        })
        .setup(|app| {
            installer::remove_downloads(app.handle());
            for window in app.webview_windows().values() {
                fit_to_screen(window)?;
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            releases::check_releases,
            firmware::detect_firmware,
            cards::list_cards,
            cards::eject_card,
            content::read_card,
            installer::format_card,
            installer::install,
            installer::cancel_install,
            installer::discard_downloads,
            updates::check_update,
            updates::download_update,
            updates::restart_to_update,
        ])
        .build(tauri::generate_context!());
    match app {
        Ok(app) => app.run(|app, event| match event {
            tauri::RunEvent::ExitRequested { api, .. } => {
                stay_open_while(is_installing(app), || api.prevent_exit());
            }
            tauri::RunEvent::Exit => installer::remove_downloads(app),
            _ => {}
        }),
        Err(error) => {
            eprintln!("l'app n'a pas pu démarrer : {error}");
            std::process::exit(1);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stays_open_only_during_an_installation() {
        let is_kept_open = |is_installing| {
            let mut is_kept_open = false;
            stay_open_while(is_installing, || is_kept_open = true);
            is_kept_open
        };
        assert!(is_kept_open(true));
        assert!(!is_kept_open(false));
    }

    #[test]
    fn the_window_shrinks_only_on_small_screens() {
        let heights = [1080.0, 728.0, 672.0, 400.0].map(window_height);
        assert!(heights.is_sorted_by(|left, right| left >= right));
        assert!((heights[0] - 680.0).abs() < 0.1);
        assert!((heights[1] - 680.0).abs() < 0.1);
        assert!((heights[2] - 624.0).abs() < 0.1);
        assert!((heights[3] - 540.0).abs() < 0.1);
    }
}
