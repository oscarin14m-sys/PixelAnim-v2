mod tile_store;

use serde::Serialize;
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};

const MAX_UPDATE_BYTES: u64 = 250 * 1024 * 1024; // 250 MB safety cap
const MAX_REDIRECT_HOPS: usize = 5;
const ALLOWED_UPDATE_HOSTS: &[&str] = &[
    "github.com",
    "objects.githubusercontent.com",
    "release-assets.githubusercontent.com",
];
const ALLOWED_INSTALLER_EXTS: &[&str] = &["exe", "msi", "apk", "dmg", "appimage", "deb", "zip"];

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct UpdateDownloadProgress {
    file_name: String,
    downloaded_bytes: u64,
    total_bytes: Option<u64>,
    percent: Option<u8>,
    done: bool,
    path: Option<String>,
    error: Option<String>,
}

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

fn resolve_updates_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let base = app
        .path()
        .download_dir()
        .or_else(|_| app.path().app_data_dir())
        .map_err(|e| format!("No se pudo resolver la carpeta de descargas: {e}"))?;
    fs::create_dir_all(&base)
        .map_err(|e| format!("No se pudo crear la carpeta de descargas: {e}"))?;
    Ok(base)
}

fn extract_allowed_https_host(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    let rest = trimmed
        .strip_prefix("https://")
        .ok_or_else(|| "Solo se permiten descargas HTTPS seguras".to_string())?;
    if trimmed.len() > 2048 {
        return Err("URL demasiado larga".to_string());
    }
    if trimmed.chars().any(|c| {
        c.is_control()
            || c.is_whitespace()
            || matches!(c, '"' | '\'' | '`' | ';' | '|' | '<' | '>' | '\\' | '^')
    }) {
        return Err("URL inválida".to_string());
    }
    let authority = rest
        .split(['/', '?', '#'])
        .next()
        .ok_or_else(|| "Host vacío".to_string())?;
    if authority.is_empty() || authority.contains('@') {
        return Err("URL inválida".to_string());
    }
    let host = authority
        .split(':')
        .next()
        .unwrap_or("")
        .to_ascii_lowercase();
    if !ALLOWED_UPDATE_HOSTS.contains(&host.as_str()) {
        return Err(format!("Dominio no permitido para actualización: {host}"));
    }
    Ok(host)
}

fn sanitize_update_filename(raw: &str) -> Result<String, String> {
    let base = raw
        .trim()
        .rsplit(['/', '\\'])
        .next()
        .unwrap_or("")
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-'))
        .collect::<String>();
    if base.is_empty() || base.contains("..") || base.len() > 120 {
        return Err("Nombre de archivo de actualización inválido".to_string());
    }
    let ext = Path::new(&base)
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
        .unwrap_or_default();
    if !ALLOWED_INSTALLER_EXTS.contains(&ext.as_str()) {
        return Err(format!("Extensión de archivo no permitida: .{ext}"));
    }
    Ok(base)
}

fn verify_confined_installer_path(app: &AppHandle, raw_path: &str) -> Result<PathBuf, String> {
    let target = PathBuf::from(raw_path);
    let canonical = fs::canonicalize(&target)
        .map_err(|e| format!("Archivo descargado no encontrado: {e}"))?;
    let mut allowed_roots = Vec::new();
    if let Ok(d) = app.path().download_dir() {
        if let Ok(cd) = fs::canonicalize(d) {
            allowed_roots.push(cd);
        }
    }
    if let Ok(d) = app.path().app_data_dir() {
        if let Ok(cd) = fs::canonicalize(d) {
            allowed_roots.push(cd);
        }
    }
    if !allowed_roots.iter().any(|root| canonical.starts_with(root)) {
        return Err("Ruta de instalador fuera de la carpeta autorizada".to_string());
    }
    let ext = canonical
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
        .unwrap_or_default();
    if !ALLOWED_INSTALLER_EXTS.contains(&ext.as_str()) {
        return Err("Tipo de archivo no permitido".to_string());
    }
    Ok(canonical)
}

fn fetch_with_allowlisted_redirects(agent: &ureq::Agent, initial_url: &str) -> Result<ureq::Response, String> {
    let mut current_url = initial_url.trim().to_string();
    for _ in 0..=MAX_REDIRECT_HOPS {
        extract_allowed_https_host(&current_url)?;
        match agent
            .get(&current_url)
            .set("User-Agent", "PixelAnim-Studio-Updater")
            .call()
        {
            Ok(resp) => return Ok(resp),
            Err(ureq::Error::Status(code, resp)) if matches!(code, 301 | 302 | 303 | 307 | 308) => {
                let loc = resp
                    .header("location")
                    .ok_or_else(|| "Redirección sin destino válido".to_string())?;
                current_url = loc.trim().to_string();
                extract_allowed_https_host(&current_url)?;
            }
            Err(ureq::Error::Status(code, _)) => {
                return Err(format!("El servidor respondió con error HTTP {code}"));
            }
            Err(err) => {
                return Err(format!("Error de conexión al descargar: {err}"));
            }
        }
    }
    Err("Demasiadas redirecciones al descargar la actualización".to_string())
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
    let out_dir = resolve_updates_dir(&app)?;
    let target = out_dir.join(safe_name);
    fs::write(&target, bytes).map_err(|e| format!("Failed to save export file: {e}"))?;
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
async fn download_update_file(
    app: AppHandle,
    url: String,
    file_name: String,
) -> Result<String, String> {
    let safe_name = sanitize_update_filename(&file_name)?;
    extract_allowed_https_host(&url)?;
    let out_dir = resolve_updates_dir(&app)?;
    let final_path = out_dir.join(&safe_name);
    let part_path = out_dir.join(format!("{safe_name}.part"));
    let emit_app = app.clone();
    let emit_name = safe_name.clone();

    tauri::async_runtime::spawn_blocking(move || {
        let agent = ureq::AgentBuilder::new()
            .redirects(0)
            .timeout_connect(Duration::from_secs(15))
            .timeout_read(Duration::from_secs(45))
            .build();

        let resp = fetch_with_allowlisted_redirects(&agent, &url)?;
        let total_bytes = resp
            .header("content-length")
            .and_then(|v| v.parse::<u64>().ok())
            .filter(|n| *n > 0);

        if let Some(total) = total_bytes {
            if total > MAX_UPDATE_BYTES {
                return Err("El archivo de actualización excede el tamaño máximo permitido".to_string());
            }
        }

        let mut reader = resp.into_reader();
        let mut out_file = File::create(&part_path)
            .map_err(|e| format!("No se pudo crear el archivo temporal: {e}"))?;

        let mut buf = [0u8; 32 * 1024];
        let mut downloaded: u64 = 0;
        let mut last_emit = Instant::now();

        let _ = emit_app.emit(
            "update-download-progress",
            UpdateDownloadProgress {
                file_name: emit_name.clone(),
                downloaded_bytes: 0,
                total_bytes,
                percent: Some(0),
                done: false,
                path: None,
                error: None,
            },
        );

        let stream_res: Result<(), String> = (|| {
            loop {
                let n = reader
                    .read(&mut buf)
                    .map_err(|e| format!("Error leyendo la descarga: {e}"))?;
                if n == 0 {
                    break;
                }
                downloaded = downloaded.saturating_add(n as u64);
                if downloaded > MAX_UPDATE_BYTES {
                    return Err("La descarga superó el límite de seguridad de 250 MB".to_string());
                }
                out_file
                    .write_all(&buf[..n])
                    .map_err(|e| format!("Error escribiendo el archivo: {e}"))?;

                if last_emit.elapsed() >= Duration::from_millis(120) {
                    let pct = total_bytes
                        .map(|t| ((downloaded.saturating_mul(100)) / t).min(99) as u8);
                    let _ = emit_app.emit(
                        "update-download-progress",
                        UpdateDownloadProgress {
                            file_name: emit_name.clone(),
                            downloaded_bytes: downloaded,
                            total_bytes,
                            percent: pct,
                            done: false,
                            path: None,
                            error: None,
                        },
                    );
                    last_emit = Instant::now();
                }
            }
            out_file
                .flush()
                .map_err(|e| format!("Error guardando el archivo: {e}"))?;
            Ok(())
        })();

        if let Err(err_msg) = stream_res {
            let _ = fs::remove_file(&part_path);
            let _ = emit_app.emit(
                "update-download-progress",
                UpdateDownloadProgress {
                    file_name: emit_name,
                    downloaded_bytes: downloaded,
                    total_bytes,
                    percent: None,
                    done: false,
                    path: None,
                    error: Some(err_msg.clone()),
                },
            );
            return Err(err_msg);
        }

        drop(out_file);
        if downloaded == 0 {
            let _ = fs::remove_file(&part_path);
            return Err("La descarga llegó vacía".to_string());
        }

        if final_path.exists() {
            let _ = fs::remove_file(&final_path);
        }
        fs::rename(&part_path, &final_path)
            .map_err(|e| format!("No se pudo finalizar el archivo descargado: {e}"))?;

        let saved_str = final_path.to_string_lossy().to_string();
        let _ = emit_app.emit(
            "update-download-progress",
            UpdateDownloadProgress {
                file_name: emit_name,
                downloaded_bytes: downloaded,
                total_bytes: total_bytes.or(Some(downloaded)),
                percent: Some(100),
                done: true,
                path: Some(saved_str.clone()),
                error: None,
            },
        );
        Ok(saved_str)
    })
    .await
    .map_err(|e| format!("Error interno al descargar: {e}"))?
}

#[tauri::command]
fn open_downloaded_file(app: AppHandle, path: String) -> Result<(), String> {
    let canonical = verify_confined_installer_path(&app, &path)?;
    let ext = canonical
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
        .unwrap_or_default();

    #[cfg(target_os = "windows")]
    {
        if ext == "msi" {
            std::process::Command::new("msiexec")
                .args(["/i", &canonical.to_string_lossy()])
                .spawn()
                .map_err(|e| format!("No se pudo iniciar el instalador MSI: {e}"))?;
        } else if ext == "exe" {
            std::process::Command::new(&canonical)
                .spawn()
                .map_err(|e| format!("No se pudo iniciar el instalador EXE: {e}"))?;
        } else {
            return reveal_in_folder(app, canonical.to_string_lossy().to_string());
        }
        return Ok(());
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&canonical)
            .spawn()
            .map_err(|e| format!("No se pudo abrir el archivo: {e}"))?;
        return Ok(());
    }

    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(&canonical)
            .spawn()
            .map_err(|e| format!("No se pudo abrir el archivo: {e}"))?;
        return Ok(());
    }

    #[cfg(not(any(target_os = "windows", target_os = "macos", target_os = "linux")))]
    {
        let _ = ext;
        Err("ANDROID_OPEN_MANUAL".to_string())
    }
}

#[tauri::command]
fn reveal_in_folder(app: AppHandle, path: String) -> Result<(), String> {
    let canonical = verify_confined_installer_path(&app, &path)?;

    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(format!("/select,{}", canonical.to_string_lossy()))
            .spawn()
            .map_err(|e| format!("No se pudo abrir la carpeta: {e}"))?;
        return Ok(());
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .args(["-R", &canonical.to_string_lossy()])
            .spawn()
            .map_err(|e| format!("No se pudo mostrar el archivo: {e}"))?;
        return Ok(());
    }

    #[cfg(target_os = "linux")]
    {
        let parent = canonical
            .parent()
            .ok_or_else(|| "No se pudo determinar la carpeta".to_string())?;
        std::process::Command::new("xdg-open")
            .arg(parent)
            .spawn()
            .map_err(|e| format!("No se pudo abrir la carpeta: {e}"))?;
        return Ok(());
    }

    #[cfg(not(any(target_os = "windows", target_os = "macos", target_os = "linux")))]
    {
        let _ = canonical;
        Err("ANDROID_OPEN_MANUAL".to_string())
    }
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
            download_update_file,
            open_downloaded_file,
            reveal_in_folder,
            open_external_url
        ])
        .run(tauri::generate_context!())
        .expect("error while running PixelAnim Studio");
}
