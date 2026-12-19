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

fn write_local_cloud_profile(app: &tauri::AppHandle, json: &str) -> Result<String, String> {
    if json.trim().is_empty() {
        return Err("profile payload is empty".to_string());
    }
    if json.len() > MAX_CLOUD_PROFILE_BYTES {
        return Err("profile payload exceeds 4MB safety limit".to_string());
    }

    let dir = resolve_cloud_dir(app)?;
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

#[cfg(feature = "steam-sdk")]
struct SteamSdkState {
    client: Option<steamworks::Client>,
}

#[cfg(feature = "steam-sdk")]
fn init_steam_sdk_state() -> SteamSdkState {
    let (tx, rx) = std::sync::mpsc::sync_channel::<Option<steamworks::Client>>(1);
    std::thread::spawn(move || match steamworks::Client::init() {
        Ok((client, single)) => {
            let _ = tx.send(Some(client));
            loop {
                single.run_callbacks();
                std::thread::sleep(std::time::Duration::from_millis(100));
            }
        }
        Err(_) => {
            let _ = tx.send(None);
        }
    });
    let client = rx.recv().ok().flatten();
    SteamSdkState { client }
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
    write_local_cloud_profile(&app, &json)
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
fn get_steam_user_name(app: tauri::AppHandle) -> Response {
    #[cfg(feature = "steam-sdk")]
    {
        if let Some(state) = app.try_state::<SteamSdkState>() {
            if let Some(ref client) = state.client {
                let persona = client.friends().name();
                let trimmed = persona.trim();
                let payload = format!(
                    "{{\"available\":true,\"sdkEnabled\":true,\"name\":{}}}",
                    escape_json_str(trimmed)
                );
                return Response::new(InvokeResponseBody::Json(payload));
            }
        }
        let payload = "{\"available\":false,\"sdkEnabled\":true,\"name\":null,\"reason\":\"steam_client_unavailable\"}".to_string();
        return Response::new(InvokeResponseBody::Json(payload));
    }

    #[cfg(not(feature = "steam-sdk"))]
    {
        let _ = app;
        let payload = "{\"available\":false,\"sdkEnabled\":false,\"name\":null,\"fallback\":true,\"reason\":\"steam_sdk_disabled\"}".to_string();
        Response::new(InvokeResponseBody::Json(payload))
    }
}

#[tauri::command]
fn unlock_steam_achievement(app: tauri::AppHandle, api_name: String) -> Response {
    let trimmed = api_name.trim();
    if trimmed.is_empty() {
        let payload = "{\"unlocked\":false,\"sdkEnabled\":false,\"apiName\":\"\",\"fallback\":true,\"reason\":\"empty_api_name\"}".to_string();
        return Response::new(InvokeResponseBody::Json(payload));
    }

    #[cfg(feature = "steam-sdk")]
    {
        if let Some(state) = app.try_state::<SteamSdkState>() {
            if let Some(ref client) = state.client {
                let user_stats = client.user_stats();
                let achievement = user_stats.achievement(trimmed);
                let set_ok = achievement.set().is_ok();
                let stored = if set_ok {
                    user_stats.store_stats().is_ok()
                } else {
                    false
                };
                let unlocked = set_ok && stored;
                let payload = format!(
                    "{{\"unlocked\":{},\"sdkEnabled\":true,\"apiName\":{},\"stored\":{},\"fallback\":false}}",
                    if unlocked { "true" } else { "false" },
                    escape_json_str(trimmed),
                    if stored { "true" } else { "false" }
                );
                return Response::new(InvokeResponseBody::Json(payload));
            }
        }
        let payload = format!(
            "{{\"unlocked\":false,\"sdkEnabled\":true,\"apiName\":{},\"fallback\":true,\"reason\":\"steam_client_unavailable\"}}",
            escape_json_str(trimmed)
        );
        return Response::new(InvokeResponseBody::Json(payload));
    }

    #[cfg(not(feature = "steam-sdk"))]
    {
        let _ = app;
        let payload = format!(
            "{{\"unlocked\":false,\"sdkEnabled\":false,\"apiName\":{},\"fallback\":true,\"reason\":\"steam_sdk_disabled\"}}",
            escape_json_str(trimmed)
        );
        Response::new(InvokeResponseBody::Json(payload))
    }
}

#[tauri::command]
fn sync_steam_cloud_save(app: tauri::AppHandle, json: String) -> Response {
    let local_res = write_local_cloud_profile(&app, &json);
    let (local_synced, local_path, local_err) = match local_res {
        Ok(path) => (true, path, String::new()),
        Err(err) => (false, String::new(), err),
    };

    #[cfg(feature = "steam-sdk")]
    {
        use std::io::Write;
        let mut steam_synced = false;
        let mut steam_reason = "steam_client_unavailable";

        if !json.trim().is_empty() && json.len() <= MAX_CLOUD_PROFILE_BYTES {
            if let Some(state) = app.try_state::<SteamSdkState>() {
                if let Some(ref client) = state.client {
                    let remote = client.remote_storage();
                    if remote.is_cloud_enabled_for_app() {
                        let file = remote.file(CLOUD_PROFILE_FILE);
                        let mut writer = file.write();
                        if writer.write_all(json.as_bytes()).is_ok() {
                            steam_synced = true;
                            steam_reason = "ok";
                        } else {
                            steam_reason = "steam_remote_write_failed";
                        }
                    } else {
                        steam_reason = "steam_cloud_disabled_for_app";
                    }
                }
            }
        } else {
            steam_reason = "invalid_payload";
        }

        let synced = steam_synced || local_synced;
        let payload = format!(
            "{{\"synced\":{},\"steamCloudSynced\":{},\"localSynced\":{},\"sdkEnabled\":true,\"path\":{},\"reason\":{}}}",
            if synced { "true" } else { "false" },
            if steam_synced { "true" } else { "false" },
            if local_synced { "true" } else { "false" },
            escape_json_str(&local_path),
            escape_json_str(if synced { steam_reason } else if !local_err.is_empty() { &local_err } else { steam_reason })
        );
        return Response::new(InvokeResponseBody::Json(payload));
    }

    #[cfg(not(feature = "steam-sdk"))]
    {
        let reason = if local_synced {
            "local_autocloud_fallback"
        } else if !local_err.is_empty() {
            local_err.as_str()
        } else {
            "local_write_failed"
        };
        let payload = format!(
            "{{\"synced\":{},\"steamCloudSynced\":false,\"localSynced\":{},\"sdkEnabled\":false,\"fallback\":true,\"path\":{},\"reason\":{}}}",
            if local_synced { "true" } else { "false" },
            if local_synced { "true" } else { "false" },
            escape_json_str(&local_path),
            escape_json_str(reason)
        );
        Response::new(InvokeResponseBody::Json(payload))
    }
}

#[tauri::command]
fn exit_app(app: tauri::AppHandle) {
    app.exit(0);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(feature = "steam-sdk")]
    let builder = builder.manage(init_steam_sdk_state());

    builder
        .invoke_handler(tauri::generate_handler![
            get_platform_info,
            set_fullscreen,
            toggle_fullscreen,
            save_cloud_profile,
            load_cloud_profile,
            get_steam_user_name,
            unlock_steam_achievement,
            sync_steam_cloud_save,
            exit_app
        ])
        .run(tauri::generate_context!())
        .expect("error while running Sanguo TD desktop application");
}
