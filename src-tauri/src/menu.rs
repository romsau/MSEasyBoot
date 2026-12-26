use tauri::{
    AppHandle,
    menu::{Menu, MenuEvent, MenuItem, MenuItemKind},
};

const QUIT: &str = "quit";

const QUIT_LABELS: [(&str, &str); 13] = [
    ("en", "Quit {app}"),
    ("fr", "Quitter {app}"),
    ("de", "{app} beenden"),
    ("es", "Salir de {app}"),
    ("it", "Esci da {app}"),
    ("pt", "Encerrar {app}"),
    ("nl", "Stop {app}"),
    ("pl", "Zakończ {app}"),
    ("ru", "Завершить {app}"),
    ("tr", "{app} uygulamasından çık"),
    ("ja", "{app}を終了"),
    ("zh", "退出 {app}"),
    ("ko", "{app} 종료"),
];

fn quit_label(locale: Option<&str>, app_name: &str) -> String {
    let language = locale
        .and_then(|locale| locale.split(['-', '_']).next())
        .unwrap_or_default();
    let (_, label) = QUIT_LABELS
        .iter()
        .find(|(known_language, _)| *known_language == language)
        .unwrap_or(&QUIT_LABELS[0]);
    label.replace("{app}", app_name)
}

pub(crate) fn build(app: &AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let menu = Menu::default(app)?;
    if let Some(MenuItemKind::Submenu(app_menu)) = menu.items()?.first() {
        let label = quit_label(
            sys_locale::get_locale().as_deref(),
            &app.package_info().name,
        );
        let quit = MenuItem::with_id(app, QUIT, label, true, Some("Cmd+Q"))?;
        if let Some(system_quit) = app_menu.items()?.len().checked_sub(1) {
            app_menu.remove_at(system_quit)?;
        }
        app_menu.append(&quit)?;
    }
    Ok(menu)
}

pub(crate) fn on_event(app: &AppHandle, event: MenuEvent) {
    if event.id() == QUIT {
        app.exit(0);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_the_way_out_in_the_language_of_the_computer() {
        for (locale, expected) in [
            (Some("fr-FR"), "Quitter App"),
            (Some("pt_BR"), "Encerrar App"),
            (Some("zh-Hans-CN"), "退出 App"),
            (Some("de"), "App beenden"),
            (Some("sv-SE"), "Quit App"),
            (None, "Quit App"),
        ] {
            assert_eq!(quit_label(locale, "App"), expected);
        }
    }
}
