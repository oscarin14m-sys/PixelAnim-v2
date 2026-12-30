use std::fs;
use std::path::{Component, Path, PathBuf};

/// Restricts identifiers/filenames to safe ASCII characters and blocks path traversal.
pub fn sanitize_segment(input: &str) -> Result<String, String> {
    let trimmed = input.trim();
    if trimmed.is_empty() || trimmed == "." || trimmed == ".." {
        return Err("Invalid path segment".to_string());
    }
    let clean: String = trimmed
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.' {
                c
            } else {
                '_'
            }
        })
        .collect();
    let candidate = Path::new(&clean);
    let mut comps = candidate.components();
    match (comps.next(), comps.next()) {
        (Some(Component::Normal(_)), None) if !clean.contains("..") => Ok(clean),
        _ => Err("Unsafe path segment".to_string()),
    }
}

fn tile_file_path(
    base_dir: &Path,
    project_id: &str,
    layer_id: &str,
    tx: i32,
    ty: i32,
) -> Result<PathBuf, String> {
    let safe_project = sanitize_segment(project_id)?;
    let safe_layer = sanitize_segment(layer_id)?;
    let file_name = format!("{}_{}.tile", tx, ty);
    Ok(base_dir
        .join("tiles")
        .join(safe_project)
        .join(safe_layer)
        .join(file_name))
}

pub fn write_tile(
    base_dir: &Path,
    project_id: &str,
    layer_id: &str,
    tx: i32,
    ty: i32,
    bytes: &[u8],
) -> Result<(), String> {
    let path = tile_file_path(base_dir, project_id, layer_id, tx, ty)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create tile dir: {e}"))?;
    }
    fs::write(&path, bytes).map_err(|e| format!("Failed to write tile: {e}"))
}

pub fn read_tile(
    base_dir: &Path,
    project_id: &str,
    layer_id: &str,
    tx: i32,
    ty: i32,
) -> Result<Option<Vec<u8>>, String> {
    let path = tile_file_path(base_dir, project_id, layer_id, tx, ty)?;
    if !path.exists() {
        return Ok(None);
    }
    let data = fs::read(&path).map_err(|e| format!("Failed to read tile: {e}"))?;
    Ok(Some(data))
}

pub fn clear_project_tiles(base_dir: &Path, project_id: &str) -> Result<(), String> {
    let safe_project = sanitize_segment(project_id)?;
    let dir = base_dir.join("tiles").join(safe_project);
    if dir.exists() {
        fs::remove_dir_all(&dir).map_err(|e| format!("Failed to clear project tiles: {e}"))?;
    }
    Ok(())
}
