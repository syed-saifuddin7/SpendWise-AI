//! Desktop shell for SpendWise AI.
//!
//! The window points at the deployed Next.js app because server actions, auth
//! and data access need the server. The bundled `web/` directory only exists so
//! Tauri has a local entry point to resolve during the build.

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running SpendWise AI");
}
