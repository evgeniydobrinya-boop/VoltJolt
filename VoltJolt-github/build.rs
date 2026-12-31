fn main() {
    let manifest = tauri_build::AppManifest::new().commands(&["set_icon", "set_tray", "notify"]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest)).expect("tauri build");
}
