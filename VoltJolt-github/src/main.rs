#![windows_subsystem = "windows"]
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent,
};

const ID: &str = "com.voltjolt.client";
static TRAY: AtomicBool = AtomicBool::new(true);

fn show(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

#[tauri::command]
fn set_tray(on: bool) {
    TRAY.store(on, Ordering::Relaxed);
}

// уведомление только когда окно не перед глазами
#[tauri::command]
fn notify(window: tauri::WebviewWindow, count: u32) -> Result<(), String> {
    if window.is_focused().unwrap_or(false) && window.is_visible().unwrap_or(false) {
        return Ok(());
    }
    tauri_winrt_notification::Toast::new(ID)
        .title("VoltJolt")
        .text1(&format!("Новое на Game Jolt, непрочитано: {count}"))
        .show()
        .map_err(|e| e.to_string())
}

// без этой записи Windows не показывает уведомления от неустановленной программы
fn register() -> std::io::Result<()> {
    let (key, _) = winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER)
        .create_subkey(format!(r"Software\Classes\AppUserModelId\{ID}"))?;
    key.set_value("DisplayName", &"VoltJolt")
}

// пустой массив возвращает родной значок, иначе ждём RGBA 128x128
#[tauri::command]
fn set_icon(window: tauri::WebviewWindow, rgba: Vec<u8>) -> Result<(), String> {
    let app = window.app_handle();
    let icon = match rgba.len() {
        0 => app.default_window_icon().cloned().ok_or("нет значка")?,
        65536 => tauri::image::Image::new_owned(rgba, 128, 128),
        _ => return Err("неверный размер".into()),
    };
    if let Some(tray) = app.tray_by_id("main") {
        let _ = tray.set_icon(Some(icon.clone()));
    }
    window.set_icon(icon).map_err(|e| e.to_string())
}

fn main() {
    let _ = register();
    tauri::Builder::default()
        // второй запуск просто показывает уже открытое окно
        .plugin(tauri_plugin_single_instance::init(|app, _, _| show(app)))
        .invoke_handler(tauri::generate_handler![set_icon, set_tray, notify])
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                if TRAY.load(Ordering::Relaxed) {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .setup(|app| {
            let open = MenuItem::with_id(app, "open", "Открыть VoltJolt", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Выход", true, None::<&str>)?;
            TrayIconBuilder::with_id("main")
                .icon(app.default_window_icon().expect("значок").clone())
                .tooltip("VoltJolt")
                .menu(&Menu::with_items(app, &[&open, &quit])?)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| if event.id().as_ref() == "quit" { app.exit(0) } else { show(app) })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                        show(tray.app_handle());
                    }
                })
                .build(app)?;

            let url = "https://gamejolt.com/login".parse().unwrap();
            WebviewWindowBuilder::new(app, "main", WebviewUrl::External(url))
                .title("VoltJolt")
                .inner_size(1200.0, 800.0)
                .min_inner_size(420.0, 560.0)
                .initialization_script(include_str!("core.js"))
                .initialization_script(include_str!("logo.js"))
                .initialization_script(include_str!("extras.js"))
                .initialization_script(include_str!("theme.js"))
                .initialization_script(include_str!("social.js"))
                .initialization_script(include_str!("fx.js"))
                .initialization_script(include_str!("tools.js"))
                .initialization_script(&format!(
                    "window.__vjCss = String.raw`{}`;\n{}",
                    include_str!("style.css"),
                    include_str!("style.js")
                ))
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("VoltJolt не запустился");
}
