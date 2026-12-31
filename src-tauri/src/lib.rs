mod tile_store;

use serde::Serialize;
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct NativeSystemInfo {
    os: String,
    arch: String,
    cache_dir: String,
    available_threads: usize,
}

fn resolve_cache_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_cache_dir()
        .map_err(|e| format!("Unable to resolve app cache directory: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("Unable to create cache directory: {e}"))?;
    Ok(dir)
}

#[tauri::command]
fn get_system_info(app: AppHandle) -> Result<NativeSystemInfo, String> {
    let cache_dir = resolve_cache_dir(&app)?;
    let threads = std::thread::available_parallelism()
        .map(|n| n.get())
        .unwrap_or(1);
    Ok(NativeSystemInfo {
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        cache_dir: cache_dir.to_string_lossy().to_string(),
        available_threads: threads,
    })
}

#[tauri::command]
fn write_tile(
    app: AppHandle,
    project_id: String,
    layer_id: String,
    tx: i32,
    ty: i32,
    bytes: Vec<u8>,
) -> Result<(), String> {
    let cache_dir = resolve_cache_dir(&app)?;
    tile_store::write_tile(&cache_dir, &project_id, &layer_id, tx, ty, &bytes)
}

#[tauri::command]
fn read_tile(
    app: AppHandle,
    project_id: String,
    layer_id: String,
    tx: i32,
    ty: i32,
) -> Result<Option<Vec<u8>>, String> {
    let cache_dir = resolve_cache_dir(&app)?;
    tile_store::read_tile(&cache_dir, &project_id, &layer_id, tx, ty)
}

#[tauri::command]
fn clear_project_tiles(app: AppHandle, project_id: String) -> Result<(), String> {
    let cache_dir = resolve_cache_dir(&app)?;
    tile_store::clear_project_tiles(&cache_dir, &project_id)
}

#[tauri::command]
fn save_export_file(app: AppHandle, file_name: String, bytes: Vec<u8>) -> Result<String, String> {
    let safe_name = tile_store::sanitize_segment(&file_name)?;
    let out_dir = app
        .path()
        .download_dir()
        .or_else(|_| app.path().app_data_dir())
        .map_err(|e| format!("Unable to resolve export directory: {e}"))?;
    fs::create_dir_all(&out_dir).map_err(|e| format!("Unable to create export directory: {e}"))?;
    let target = out_dir.join(safe_name);
    fs::write(&target, bytes).map_err(|e| format!("Failed to save export file: {e}"))?;
    Ok(target.to_string_lossy().to_string())
}

fn is_safe_external_url(raw: &str) -> bool {
    let trimmed = raw.trim();
    if !(trimmed.starts_with("https://") || trimmed.starts_with("http://")) {
        return false;
    }
    if trimmed.len() > 2048 {
        return false;
    }
    !trimmed.chars().any(|c| {
        c.is_control()
            || c.is_whitespace()
            || matches!(c, '"' | '\'' | '`' | ';' | '|' | '<' | '>' | '\\' | '^')
    })
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    let trimmed = url.trim().to_string();
    if !is_safe_external_url(&trimmed) {
        return Err("Invalid or unsafe URL".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", &trimmed])
            .spawn()
            .map_err(|e| format!("Failed to open URL on Windows: {e}"))?;
        return Ok(());
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&trimmed)
            .spawn()
            .map_err(|e| format!("Failed to open URL on macOS: {e}"))?;
        return Ok(());
    }

    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(&trimmed)
            .spawn()
            .map_err(|e| format!("Failed to open URL on Linux: {e}"))?;
        return Ok(());
    }

    #[cfg(not(any(target_os = "windows", target_os = "macos", target_os = "linux")))]
    {
        Err("External URL opener is unavailable on this platform".to_string())
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_system_info,
            write_tile,
            read_tile,
            clear_project_tiles,
            save_export_file,
            open_external_url
        ])
        .run(tauri::generate_context!())
        .expect("error while running PixelAnim Studio");
}
