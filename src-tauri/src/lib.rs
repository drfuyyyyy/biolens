// Garde l'enfant (sidecar backend) pour pouvoir le tuer à la fermeture.
#[cfg(not(debug_assertions))]
struct BackendChild(std::sync::Mutex<Option<tauri_plugin_shell::process::CommandChild>>);

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_shell::init())
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }

      // En build packagé : on lance le backend (sidecar biolens-backend.exe).
      // En dev : on lance le backend à la main (uvicorn), donc on ne fait rien.
      #[cfg(not(debug_assertions))]
      {
        use tauri::Manager;
        use tauri_plugin_shell::ShellExt;
        match app.shell().sidecar("biolens-backend") {
          Ok(cmd) => match cmd.spawn() {
            Ok((_rx, child)) => {
              app.manage(BackendChild(std::sync::Mutex::new(Some(child))));
            }
            Err(e) => log::error!("Échec du démarrage du backend : {e}"),
          },
          Err(e) => log::error!("Sidecar backend introuvable : {e}"),
        }
      }

      Ok(())
    })
    .build(tauri::generate_context!())
    .expect("error while running tauri application")
    .run(|_app_handle, _event| {
      // Arrête proprement le backend quand l'app se ferme.
      #[cfg(not(debug_assertions))]
      if let tauri::RunEvent::Exit = _event {
        use tauri::Manager;
        if let Some(state) = _app_handle.try_state::<BackendChild>() {
          if let Some(child) = state.0.lock().unwrap().take() {
            let _ = child.kill();
          }
        }
      }
    });
}
