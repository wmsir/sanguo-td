use std::fs;
use std::path::PathBuf;
use tauri::ipc::{InvokeResponseBody, Response};
use tauri::Manager;

const MAX_CLOUD_PROFILE_BYTES: usize = 4 * 1024 * 1024;
const CLOUD_PROFILE_FILE: &str = "profile.json";
const CLOUD_PROFILE_TMP: &str = "profile.json.tmp";

fn escape_json_str(input: &str) -> String {
    let mut out = String::with_capacity(input.len() + 2);
    out.push('"');
    for ch in input.chars() {
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if (c as u32) < 0x20 => {
                out.push_str(&format!("\\u{:04x}", c as u32));
            }
            c => out.push(c),
        }
    }
    out.push('"');
    out
}

fn has_steam_appid_file() -> bool {
    let beside_exe = std::env::current_exe()
        .ok()
        .and_then(|exe| exe.parent().map(|dir| dir.join("steam_appid.txt")))
        .map(|p| p.is_file())
        .unwrap_or(false);
    if beside_exe {
        return true;
    }
    std::env::current_dir()
        .ok()
        .map(|dir| dir.join("steam_appid.txt").is_file())
        .unwrap_or(false)
}

fn resolve_cloud_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map_err(|e| format!("failed to resolve app_data_dir: {e}"))
}

#[tauri::command]
fn get_platform_info(app: tauri::AppHandle, window: tauri::WebviewWindow) -> Response {
    let os = std::env::consts::OS;
    let arch = std::env::consts::ARCH;
    let version = app.package_info().version.to_string();
    let is_fullscreen = window.is_fullscreen().unwrap_or(false);
    let steam_cloud_dir = resolve_cloud_dir(&app)
        .map(|p| p.to_string_lossy().into_owned())
        .unwrap_or_default();
    let steam_app_id_present = has_steam_appid_file();

    let payload = format!(
        "{{\"os\":{},\"arch\":{},\"version\":{},\"isFullscreen\":{},\"steamCloudDir\":{},\"steamAppIdPresent\":{}}}",
        escape_json_str(os),
        escape_json_str(arch),
        escape_json_str(&version),
        if is_fullscreen { "true" } else { "false" },
        escape_json_str(&steam_cloud_dir),
        if steam_app_id_present { "true" } else { "false" }
    );

    Response::new(InvokeResponseBody::Json(payload))
}

#[tauri::command]
fn set_fullscreen(window: tauri::WebviewWindow, fullscreen: bool) -> Result<bool, String> {
    window
        .set_fullscreen(fullscreen)
        .map_err(|e| format!("failed to set fullscreen: {e}"))?;
    window
        .is_fullscreen()
        .map_err(|e| format!("failed to query fullscreen: {e}"))
}

#[tauri::command]
fn toggle_fullscreen(window: tauri::WebviewWindow) -> Result<bool, String> {
    let current = window
        .is_fullscreen()
        .map_err(|e| format!("failed to query fullscreen: {e}"))?;
    window
        .set_fullscreen(!current)
        .map_err(|e| format!("failed to toggle fullscreen: {e}"))?;
    window
        .is_fullscreen()
        .map_err(|e| format!("failed to verify fullscreen: {e}"))
}

#[tauri::command]
fn save_cloud_profile(app: tauri::AppHandle, json: String) -> Result<String, String> {
    if json.trim().is_empty() {
        return Err("profile payload is empty".to_string());
    }
    if json.len() > MAX_CLOUD_PROFILE_BYTES {
        return Err("profile payload exceeds 4MB safety limit".to_string());
    }

    let dir = resolve_cloud_dir(&app)?;
    fs::create_dir_all(&dir).map_err(|e| format!("failed to create cloud dir: {e}"))?;

    let tmp_path = dir.join(CLOUD_PROFILE_TMP);
    let final_path = dir.join(CLOUD_PROFILE_FILE);

    fs::write(&tmp_path, json.as_bytes())
        .map_err(|e| format!("failed to write temp cloud profile: {e}"))?;

    if let Err(first_err) = fs::rename(&tmp_path, &final_path) {
        if final_path.exists() {
            let _ = fs::remove_file(&final_path);
            if let Err(second_err) = fs::rename(&tmp_path, &final_path) {
                let _ = fs::remove_file(&tmp_path);
                return Err(format!(
                    "failed to atomically replace cloud profile: {second_err}"
                ));
            }
        } else {
            let _ = fs::remove_file(&tmp_path);
            return Err(format!("failed to rename cloud profile: {first_err}"));
        }
    }

    Ok(final_path.to_string_lossy().into_owned())
}

#[tauri::command]
fn load_cloud_profile(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let dir = resolve_cloud_dir(&app)?;
    let final_path = dir.join(CLOUD_PROFILE_FILE);
    if !final_path.is_file() {
        return Ok(None);
    }
    let content = fs::read_to_string(&final_path)
        .map_err(|e| format!("failed to read cloud profile: {e}"))?;
    Ok(Some(content))
}

#[tauri::command]
fn exit_app(app: tauri::AppHandle) {
    app.exit(0);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_platform_info,
            set_fullscreen,
            toggle_fullscreen,
            save_cloud_profile,
            load_cloud_profile,
            exit_app
        ])
        .run(tauri::generate_context!())
        .expect("error while running Sanguo TD desktop application");
}
