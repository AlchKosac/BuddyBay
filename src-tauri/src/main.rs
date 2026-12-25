#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod sessions;

use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{Manager, PhysicalPosition};

const ISLAND_WIDTH_LOGICAL: f64 = 460.0;

/// Systemovy prompt pro vsechny poskytovatele: cestina, pevny kontext, znacka nalady.
const SYSTEM_PROMPT: &str = "Jsi BuddyBay, maly asistent v plovoucim ostrovu na ploše. \
Odpovídej vždy česky, stručně (1-3 věty), bez anglických slov pokud o ně nejde. \
MCP znamená Model Context Protocol, otevřený protokol pro připojení nástrojů a dat k AI modelům. \
Pokud si nejsi jistý, řekni to a neizmýšlej si fakta. \
Na úplný konec odpovědi připoj přesně jednu značku nálady ve tvaru [nalada:X], kde X je jedno z: \
happy (radost, nadšení), sad (smutek, lítost), surprised (překvapení), angry (naštvání), \
sleepy (únava, nuda), thinking (přemýšlení, nejistota), wink (vtip, žert, mrknutí). \
Značku nezmiňuj v textu a nevysvětluj ji.";

/// Parametry pripojeni jednoho buddy. Tajemstvi (klic) se nikdy neposila z frontendu,
/// jen nazev promenne prostredi, ze ktere se klic cte.
#[derive(Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct AgentConfig {
    /// "ollama" | "anthropic" | "openai" (OpenAI-kompatibilni: LM Studio, llama.cpp, OpenRouter...)
    pub provider: String,
    pub base_url: String,
    pub model: String,
    #[serde(default)]
    pub api_key_env: String,
    #[serde(default = "default_temperature")]
    pub temperature: f32,
    #[serde(default = "default_max_tokens")]
    pub max_tokens: u32,
    #[serde(default = "default_timeout")]
    pub timeout_secs: u64,
    /// Doplnujici instrukce za vychozi systemovy prompt (volitelne).
    #[serde(default)]
    pub system_prompt: String,
}

fn default_temperature() -> f32 { 0.7 }
fn default_max_tokens() -> u32 { 512 }
fn default_timeout() -> u64 { 120 }

#[derive(Serialize)]
pub struct SystemTheme {
    pub dark: bool,
    pub accent: String,
}

fn http_client(timeout_secs: u64) -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(timeout_secs.max(5)))
        .build()
        .map_err(|e| e.to_string())
}

fn api_key(config: &AgentConfig) -> Result<Option<String>, String> {
    if config.api_key_env.trim().is_empty() {
        return Ok(None);
    }
    std::env::var(config.api_key_env.trim())
        .map(Some)
        .map_err(|_| format!("Environment variable {} is not set", config.api_key_env.trim()))
}

fn system_text(config: &AgentConfig) -> String {
    let extra = config.system_prompt.trim();
    if extra.is_empty() {
        SYSTEM_PROMPT.to_string()
    } else {
        format!("{SYSTEM_PROMPT}\n\n{extra}")
    }
}

fn base(config: &AgentConfig) -> &str {
    config.base_url.trim_end_matches('/')
}

/// Predchozi zprava rozhovoru (role "user" nebo "assistant").
#[derive(Deserialize)]
pub struct ChatTurn {
    role: String,
    content: String,
}

/// Zpravy pro model: volitelne systemova, pak historie a nakonec nove zadani.
fn chat_messages(system: Option<String>, history: &[ChatTurn], prompt: &str) -> Vec<serde_json::Value> {
    let message = |role: &str, content: &str| serde_json::json!({ "role": role, "content": content });
    let mut out: Vec<_> = system.iter().map(|s| message("system", s)).collect();
    let known = history.iter().filter(|t| matches!(t.role.as_str(), "user" | "assistant"));
    out.extend(known.map(|t| message(&t.role, &t.content)));
    out.push(message("user", prompt));
    out
}

/// Pocet tokenu z odpovedi providera (0, kdyz ho server nevrati).
#[derive(Default, Clone, Copy)]
struct Usage {
    input: u64,
    output: u64,
}

async fn ask_ollama(config: &AgentConfig, history: &[ChatTurn], prompt: &str) -> Result<(String, Usage), String> {
    let body = serde_json::json!({
        "model": config.model,
        "messages": chat_messages(Some(system_text(config)), history, prompt),
        "stream": false,
        "options": { "temperature": config.temperature, "num_predict": config.max_tokens }
    });
    let resp = http_client(config.timeout_secs)?
        .post(format!("{}/api/chat", base(config)))
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("Ollama is not reachable: {e}"))?;
    if !resp.status().is_success() {
        return Err(format!("Ollama returned status {}", resp.status()));
    }
    let v: serde_json::Value = resp.json().await.map_err(|e| e.to_string())?;
    let usage = Usage {
        input: v["prompt_eval_count"].as_u64().unwrap_or(0),
        output: v["eval_count"].as_u64().unwrap_or(0),
    };
    let text = v["message"]["content"]
        .as_str()
        .map(|s| s.trim().to_string())
        .ok_or_else(|| "Unexpected response from Ollama".to_string())?;
    Ok((text, usage))
}

async fn ask_anthropic(config: &AgentConfig, history: &[ChatTurn], prompt: &str) -> Result<(String, Usage), String> {
    let key = match api_key(config)? {
        Some(k) => k,
        None => std::env::var("ANTHROPIC_API_KEY").map_err(|_| "Environment variable ANTHROPIC_API_KEY is not set".to_string())?,
    };
    let body = serde_json::json!({
        "model": config.model,
        "max_tokens": config.max_tokens,
        "temperature": config.temperature,
        "system": system_text(config),
        "messages": chat_messages(None, history, prompt)
    });
    let resp = http_client(config.timeout_secs)?
        .post(format!("{}/v1/messages", base(config)))
        .header("x-api-key", key)
        .header("anthropic-version", "2023-06-01")
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("Cloud API is not reachable: {e}"))?;
    if !resp.status().is_success() {
        return Err(format!("Cloud API returned status {}", resp.status()));
    }
    let v: serde_json::Value = resp.json().await.map_err(|e| e.to_string())?;
    let usage = Usage {
        input: v["usage"]["input_tokens"].as_u64().unwrap_or(0),
        output: v["usage"]["output_tokens"].as_u64().unwrap_or(0),
    };
    let text = v["content"][0]["text"]
        .as_str()
        .map(|s| s.trim().to_string())
        .ok_or_else(|| "Unexpected response from the cloud API".to_string())?;
    Ok((text, usage))
}

async fn ask_openai(config: &AgentConfig, history: &[ChatTurn], prompt: &str) -> Result<(String, Usage), String> {
    let body = serde_json::json!({
        "model": config.model,
        "temperature": config.temperature,
        "max_tokens": config.max_tokens,
        "messages": chat_messages(Some(system_text(config)), history, prompt)
    });
    let mut req = http_client(config.timeout_secs)?
        .post(format!("{}/chat/completions", base(config)))
        .json(&body);
    if let Some(key) = api_key(config)? {
        req = req.bearer_auth(key);
    }
    let resp = req
        .send()
        .await
        .map_err(|e| format!("Server is not reachable: {e}"))?;
    if !resp.status().is_success() {
        return Err(format!("Server returned status {}", resp.status()));
    }
    let v: serde_json::Value = resp.json().await.map_err(|e| e.to_string())?;
    let usage = Usage {
        input: v["usage"]["prompt_tokens"].as_u64().unwrap_or(0),
        output: v["usage"]["completion_tokens"].as_u64().unwrap_or(0),
    };
    let text = v["choices"][0]["message"]["content"]
        .as_str()
        .map(|s| s.trim().to_string())
        .ok_or_else(|| "Unexpected response from the server".to_string())?;
    Ok((text, usage))
}

/// Odpoved agenta: text (vcetne znacky nalady) a pocet tokenu, ktere provider spotreboval.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentReply {
    text: String,
    input_tokens: u64,
    output_tokens: u64,
}

/// Posle zadani uzivatele podle parametru pripojeni a vrati odpoved s pocty tokenu.
#[tauri::command]
async fn ask_agent(prompt: String, history: Vec<ChatTurn>, config: AgentConfig) -> Result<AgentReply, String> {
    let (text, usage) = match config.provider.as_str() {
        "anthropic" => ask_anthropic(&config, &history, &prompt).await?,
        "openai" => ask_openai(&config, &history, &prompt).await?,
        _ => ask_ollama(&config, &history, &prompt).await?,
    };
    Ok(AgentReply { text, input_tokens: usage.input, output_tokens: usage.output })
}

/// Otevre samostatne okno se spotrebou tokenu (data jsou v localStorage sdilenem s hlavnim oknem).
#[tauri::command]
async fn open_usage_window(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(win) = app.get_webview_window("usage") {
        win.show().map_err(|e| e.to_string())?;
        win.set_focus().map_err(|e| e.to_string())?;
        return Ok(());
    }
    tauri::WebviewWindowBuilder::new(&app, "usage", tauri::WebviewUrl::App("usage.html".into()))
        .title("BuddyBay: spotřeba tokenů")
        .inner_size(460.0, 420.0)
        .resizable(true)
        .build()
        .map_err(|e| e.to_string())?;
    Ok(())
}

/// Seznam modelu pro dany server (Ollama /api/tags, OpenAI-kompatibilni /models).
#[tauri::command]
async fn list_models(config: AgentConfig) -> Result<Vec<String>, String> {
    let client = http_client(config.timeout_secs.min(15))?;
    match config.provider.as_str() {
        "anthropic" => Ok(vec![
            "claude-sonnet-5-5".into(),
            "claude-opus-5-5".into(),
            "claude-haiku-5-5".into(),
        ]),
        "openai" => {
            let mut req = client.get(format!("{}/models", base(&config)));
            if let Some(key) = api_key(&config)? {
                req = req.bearer_auth(key);
            }
            let v: serde_json::Value = req
                .send()
                .await
                .map_err(|e| format!("Server is not reachable: {e}"))?
                .json()
                .await
                .map_err(|e| e.to_string())?;
            Ok(v["data"]
                .as_array()
                .map(|a| a.iter().filter_map(|m| m["id"].as_str().map(String::from)).collect())
                .unwrap_or_default())
        }
        _ => {
            let v: serde_json::Value = client
                .get(format!("{}/api/tags", base(&config)))
                .send()
                .await
                .map_err(|e| format!("Ollama is not reachable: {e}"))?
                .json()
                .await
                .map_err(|e| e.to_string())?;
            Ok(v["models"]
                .as_array()
                .map(|a| a.iter().filter_map(|m| m["name"].as_str().map(String::from)).collect())
                .unwrap_or_default())
        }
    }
}

/// Svetly/tmavy rezim a barva zvyraznění z Windows (HKCU). Mimo Windows vraci vychozi.
#[tauri::command]
fn get_system_theme() -> SystemTheme {
    let mut theme = SystemTheme { dark: true, accent: "#0078D4".to_string() };
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const NO_WINDOW: u32 = 0x0800_0000;
        let query = |key: &str, value: &str| -> Option<String> {
            let out = std::process::Command::new("reg")
                .args(["query", key, "/v", value])
                .creation_flags(NO_WINDOW)
                .output()
                .ok()?;
            let text = String::from_utf8_lossy(&out.stdout).to_string();
            text.lines()
                .find(|l| l.contains(value))
                .and_then(|l| l.split_whitespace().last().map(String::from))
        };
        if let Some(v) = query(r"HKCU\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize", "AppsUseLightTheme") {
            theme.dark = v.trim_start_matches("0x") == "0";
        }
        if let Some(v) = query(r"HKCU\Software\Microsoft\Windows\DWM", "ColorizationColor") {
            let hex = v.trim_start_matches("0x");
            if hex.len() >= 6 {
                theme.accent = format!("#{}", &hex[hex.len() - 6..]).to_uppercase();
            }
        }
    }
    theme
}

/// Umisti ostrov nahoru doprostred aktualniho monitoru.
fn place_top_center(window: &tauri::WebviewWindow) -> tauri::Result<()> {
    if let Some(monitor) = window.current_monitor()? {
        let scale = monitor.scale_factor();
        let mon_pos = monitor.position();
        let mon_size = monitor.size();
        let width_px = (ISLAND_WIDTH_LOGICAL * scale) as i32;
        let x = mon_pos.x + (mon_size.width as i32 - width_px) / 2;
        let y = mon_pos.y;
        window.set_position(PhysicalPosition::new(x, y))?;
    }
    Ok(())
}

/// Umisti ostrov na okraj pracovni plochy (bez hlavniho panelu). Rozmery jsou v logickych px.
#[tauri::command]
fn place_island(
    window: tauri::WebviewWindow,
    side: String,
    width: f64,
    height: f64,
    anchor_width: Option<f64>,
    left_width: Option<f64>, // o kolik panel presahuje listu doleva (nahore a dole)
) -> Result<(), String> {
    let monitor = window
        .current_monitor()
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "monitor nenalezen".to_string())?;
    let scale = monitor.scale_factor();
    let wa = monitor.work_area();
    let w = (width * scale).round() as i32;
    let h = (height * scale).round() as i32;
    // Nahore a dole se vystredi sirka listy (bez vysunuteho pole pro text), ne cele okno,
    // takze se pole roztahne doprava a lista zustane na miste.
    let a = (anchor_width.unwrap_or(width) * scale).round() as i32;
    let l = (left_width.unwrap_or(0.0) * scale).round() as i32;
    let (wx, wy) = (wa.position.x, wa.position.y);
    let (ww, wh) = (wa.size.width as i32, wa.size.height as i32);
    let (x, y) = match side.as_str() {
        "bottom" => (wx + (ww - a) / 2 - l, wy + wh - h),
        "left" => (wx, wy + (wh - h) / 2),
        "right" => (wx + ww - w, wy + (wh - h) / 2),
        _ => (wx + (ww - a) / 2 - l, wy),
    };
    window
        .set_position(PhysicalPosition::new(x, y))
        .map_err(|e| e.to_string())
}

// --- Inbox: hlaseni od agenta ------------------------------------------------
// Soubory JSON ve %APPDATA%\BuddyBay\inbox. Aplikace je cte, overi, zobrazi a smaze.
// Neplatne soubory skonci v podsloze "failed". Format je v docs\inbox.md.
// Druhy inbox je v %USERPROFILE%\.buddybay: programy z balicku MSIX (napr. desktopova aplikace
// Claude) maji zapisy do %APPDATA% presmerovane do soukrome kopie a BuddyBay by je nevidel.
const INBOX_MAX_FILES: usize = 50;
const INBOX_MAX_BYTES: u64 = 64 * 1024;
const INBOX_MIN_AGE_MS: u128 = 1000; // mladsi soubor muze byt jeste rozepsany

fn inbox_dir() -> Result<std::path::PathBuf, String> {
    let base = std::env::var("APPDATA").map_err(|_| "APPDATA neni nastaveno".to_string())?;
    let dir = std::path::PathBuf::from(base).join("BuddyBay").join("inbox");
    std::fs::create_dir_all(dir.join("failed")).map_err(|e| e.to_string())?;
    Ok(dir)
}

fn home_inbox_dir() -> Result<std::path::PathBuf, String> {
    let base = std::env::var("USERPROFILE").map_err(|_| "USERPROFILE neni nastaveno".to_string())?;
    let dir = std::path::PathBuf::from(base).join(".buddybay").join("inbox");
    std::fs::create_dir_all(dir.join("failed")).map_err(|e| e.to_string())?;
    Ok(dir)
}

/// Znacky sessions, ktere cekaji na cloveka (pise a maze je tools/claude-hook.mjs).
const WAITING_MAX_AGE_MS: u64 = 24 * 60 * 60 * 1000;
/// Rezerva mezi znackou a poslednim zapisem do prepisu.
const WAITING_SLACK_MS: u64 = 2000;

#[derive(Serialize)]
pub struct WaitingSession {
    id: String,
    open: String, // id pro open_session, nebo prazdne
    project: String,
    text: String,
    ts: u64,
}

fn waiting_dir() -> Result<std::path::PathBuf, String> {
    let base = std::env::var("USERPROFILE").map_err(|_| "USERPROFILE neni nastaveno".to_string())?;
    Ok(std::path::PathBuf::from(base).join(".buddybay").join("waiting"))
}

fn waiting_files(dir: &std::path::Path) -> Vec<std::path::PathBuf> {
    let Ok(files) = std::fs::read_dir(dir) else { return Vec::new() };
    files.flatten().map(|f| f.path()).filter(|p| p.extension().is_some_and(|x| x == "json")).collect()
}

fn waiting_from(dir: &std::path::Path, now: u64) -> Vec<WaitingSession> {
    let mut out: Vec<WaitingSession> = waiting_files(dir)
        .into_iter()
        .filter_map(|path| {
            let v: serde_json::Value = serde_json::from_slice(&std::fs::read(&path).ok()?).ok()?;
            let ts = v.get("ts")?.as_u64()?;
            if now.saturating_sub(ts) > WAITING_MAX_AGE_MS {
                return None;
            }
            // Po schvaleni session pokracuje bez noveho zadani; pozna se to podle prepisu.
            if let Some(transcript) = v.get("transcript").and_then(|t| t.as_str()) {
                let modified = std::fs::metadata(transcript).and_then(|m| m.modified()).ok();
                let modified = modified.and_then(|m| m.duration_since(std::time::UNIX_EPOCH).ok());
                if modified.is_some_and(|m| m.as_millis() as u64 > ts + WAITING_SLACK_MS) {
                    return None;
                }
            }
            Some(WaitingSession {
                id: path.file_stem()?.to_string_lossy().into_owned(),
                open: host_session(&v),
                project: str_field(&v, "project", 80).unwrap_or_default(),
                text: str_field(&v, "text", 400)?,
                ts,
            })
        })
        .collect();
    out.sort_by_key(|w| w.ts);
    out
}

#[tauri::command]
fn waiting_sessions() -> Result<Vec<WaitingSession>, String> {
    let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_err(|e| e.to_string())?;
    Ok(waiting_from(&waiting_dir()?, now.as_millis() as u64))
}

/// Smaze znacky (jen je, sessions se nic nestane).
#[tauri::command]
fn clear_waiting() -> Result<(), String> {
    for path in waiting_files(&waiting_dir()?) {
        std::fs::remove_file(path).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InboxMessage {
    id: String,
    buddy: String,
    text: String,
    mood: String,
    ts: u64, // epoch v ms
    silent: bool, // bez Windows toastu (zprava uz prisla jako notifikace)
    source: String, // odkud hlaseni je (napr. session); novejsi nahradi starsi v souhrnu
    waiting: bool, // ceka se na cloveka
    project: String, // slozka projektu, plati pro ni pravidlo z nastaveni
    open: String, // id pro open_session, nebo prazdne
}

fn str_field(v: &serde_json::Value, key: &str, max: usize) -> Option<String> {
    v.get(key).and_then(|x| x.as_str()).map(|s| s.chars().take(max).collect())
}

fn parse_message(bytes: &[u8], file_ts: u64, file_stem: &str) -> Result<InboxMessage, String> {
    // Windows PowerShell 5 (Set-Content -Encoding utf8) zapisuje BOM, ten se preskoci.
    let bytes = bytes.strip_prefix(b"\xEF\xBB\xBF").unwrap_or(bytes);
    let v: serde_json::Value = serde_json::from_slice(bytes).map_err(|e| e.to_string())?;
    let text = str_field(&v, "text", 2000)
        .filter(|s| !s.trim().is_empty())
        .ok_or_else(|| "chybi text".to_string())?;
    Ok(InboxMessage {
        id: str_field(&v, "id", 80).unwrap_or_else(|| file_stem.to_string()),
        buddy: str_field(&v, "buddy", 40).unwrap_or_default(),
        text,
        mood: str_field(&v, "mood", 20).unwrap_or_default(),
        ts: v.get("ts").and_then(|x| x.as_u64()).unwrap_or(file_ts),
        silent: v.get("silent").and_then(|x| x.as_bool()).unwrap_or(false),
        source: str_field(&v, "source", 80).unwrap_or_default(),
        waiting: v.get("waiting").and_then(|x| x.as_bool()).unwrap_or(false),
        project: str_field(&v, "project", 80).unwrap_or_default(),
        open: host_session(&v),
    })
}

fn move_to_failed(path: &std::path::Path) {
    if let (Some(dir), Some(name)) = (path.parent(), path.file_name()) {
        let _ = std::fs::rename(path, dir.join("failed").join(name));
    }
}

/// Precte a zpracuje zpravy z obou inboxu. Platne se smazou, neplatne jdou do "failed".
#[tauri::command]
fn take_inbox() -> Result<Vec<InboxMessage>, String> {
    let mut out = Vec::new();
    // Chyba jedne slozky nesmi zahodit zpravy uz vyzvednute z druhe.
    for dir in [inbox_dir(), home_inbox_dir()].into_iter().flatten() {
        out.extend(take_from(&dir).unwrap_or_default());
    }
    Ok(out)
}

fn take_from(dir: &std::path::Path) -> Result<Vec<InboxMessage>, String> {
    let mut entries: Vec<std::fs::DirEntry> = std::fs::read_dir(dir)
        .map_err(|e| e.to_string())?
        .filter_map(|e| e.ok())
        .filter(|e| e.path().extension().map(|x| x == "json").unwrap_or(false))
        .collect();
    entries.sort_by_key(|e| e.file_name());
    let now_ms = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let mut out = Vec::new();
    for entry in entries.into_iter().take(INBOX_MAX_FILES) {
        let path = entry.path();
        let meta = match entry.metadata() {
            Ok(m) => m,
            Err(_) => continue,
        };
        let modified_ms = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|d| d.as_millis())
            .unwrap_or(0);
        if now_ms.saturating_sub(modified_ms) < INBOX_MIN_AGE_MS {
            continue; // zapisuje se, zkusime priste
        }
        if meta.len() > INBOX_MAX_BYTES {
            move_to_failed(&path);
            continue;
        }
        let bytes = match std::fs::read(&path) {
            Ok(b) => b,
            Err(_) => continue,
        };
        let stem = path.file_stem().and_then(|s| s.to_str()).unwrap_or("msg").to_string();
        match parse_message(&bytes, modified_ms as u64, &stem) {
            Ok(msg) => {
                out.push(msg);
                let _ = std::fs::remove_file(&path);
            }
            Err(_) => move_to_failed(&path),
        }
    }
    Ok(out)
}

/// Cesta k inboxu (pro zobrazeni v nastaveni a pro agenta).
#[tauri::command]
fn inbox_path() -> Result<String, String> {
    Ok(home_inbox_dir()?.display().to_string())
}

const AUTOSTART_NAME: &str = "BuddyBay";
#[cfg(windows)]
const RUN_KEY: &str = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run";

/// Spusti `reg` bez okna konzole.
#[cfg(windows)]
fn reg(args: &[&str]) -> std::io::Result<std::process::Output> {
    use std::os::windows::process::CommandExt;
    std::process::Command::new("reg")
        .args(args)
        .creation_flags(0x0800_0000)
        .output()
}

/// Je aplikace nastavena ke spusteni s Windows?
#[tauri::command]
fn get_autostart() -> bool {
    #[cfg(windows)]
    {
        return reg(&["query", RUN_KEY, "/v", AUTOSTART_NAME])
            .map(|o| o.status.success())
            .unwrap_or(false);
    }
    #[cfg(not(windows))]
    {
        false
    }
}

/// Zapne nebo vypne spusteni s Windows (zapis do HKCU\...\Run).
#[tauri::command]
fn set_autostart(enabled: bool) -> Result<bool, String> {
    #[cfg(windows)]
    {
        if enabled {
            let exe = std::env::current_exe().map_err(|e| e.to_string())?;
            let quoted = format!("\"{}\"", exe.display());
            let out = reg(&["add", RUN_KEY, "/v", AUTOSTART_NAME, "/t", "REG_SZ", "/d", &quoted, "/f"])
                .map_err(|e| e.to_string())?;
            if !out.status.success() {
                return Err("Could not write to the registry".to_string());
            }
        } else {
            // Kdyz zaznam neexistuje, reg vrati chybu; to je v poradku.
            let _ = reg(&["delete", RUN_KEY, "/v", AUTOSTART_NAME, "/f"]);
        }
        Ok(enabled)
    }
    #[cfg(not(windows))]
    {
        let _ = enabled;
        Err("Start with Windows is available on Windows only".to_string())
    }
}

/// Cesta k zastupci ("desktop" = plocha, "startmenu" = nabidka Start).
#[cfg(windows)]
fn shortcut_path(kind: &str) -> Result<std::path::PathBuf, String> {
    use std::os::windows::process::CommandExt;
    let folder = match kind {
        "desktop" => "Desktop",
        "startmenu" => "Programs",
        _ => return Err("Unknown shortcut location".to_string()),
    };
    let out = std::process::Command::new("powershell")
        .args(["-NoProfile", "-Command", &format!("[Environment]::GetFolderPath('{folder}')")])
        .creation_flags(0x0800_0000)
        .output()
        .map_err(|e| e.to_string())?;
    let dir = String::from_utf8_lossy(&out.stdout).trim().to_string();
    if dir.is_empty() {
        return Err("Could not find the folder".to_string());
    }
    Ok(std::path::PathBuf::from(dir).join("BuddyBay.lnk"))
}

/// Je zastupce na ploše / v nabidce Start?
#[tauri::command]
fn get_shortcut(kind: String) -> bool {
    #[cfg(windows)]
    {
        return shortcut_path(&kind).map(|p| p.exists()).unwrap_or(false);
    }
    #[cfg(not(windows))]
    {
        let _ = kind;
        false
    }
}

/// Vytvori nebo smaze zastupce (.lnk) pres WScript.Shell.
#[tauri::command]
fn set_shortcut(kind: String, enabled: bool) -> Result<bool, String> {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let lnk = shortcut_path(&kind)?;
        if !enabled {
            let _ = std::fs::remove_file(&lnk);
            return Ok(false);
        }
        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        let script = "$s = (New-Object -ComObject WScript.Shell).CreateShortcut($env:BB_LNK); \
            $s.TargetPath = $env:BB_EXE; \
            $s.WorkingDirectory = Split-Path $env:BB_EXE; \
            $s.IconLocation = $env:BB_EXE + ',0'; \
            $s.Description = 'BuddyBay'; \
            $s.Save()";
        let out = std::process::Command::new("powershell")
            .args(["-NoProfile", "-Command", script])
            .env("BB_LNK", lnk.display().to_string())
            .env("BB_EXE", exe.display().to_string())
            .creation_flags(0x0800_0000)
            .output()
            .map_err(|e| e.to_string())?;
        if !out.status.success() || !lnk.exists() {
            return Err("Could not create the shortcut".to_string());
        }
        Ok(true)
    }
    #[cfg(not(windows))]
    {
        let _ = (kind, enabled);
        Err("Shortcuts are available on Windows only".to_string())
    }
}

#[derive(Serialize)]
struct UpdateInfo {
    version: String,
    notes: String,
}

/// Jen zjisti, jestli je na GitHubu nova verze. Nic nestahuje.
#[tauri::command]
async fn find_update(app: tauri::AppHandle) -> Result<Option<UpdateInfo>, String> {
    use tauri_plugin_updater::UpdaterExt;
    let updater = app.updater().map_err(|e| e.to_string())?;
    let found = updater.check().await.map_err(|e| e.to_string())?;
    Ok(found.map(|u| UpdateInfo { version: u.version, notes: u.body.unwrap_or_default() }))
}

/// Zkontroluje novou verzi na GitHubu; kdyz je, stahne, nainstaluje a restartuje aplikaci.
#[tauri::command]
async fn check_update(app: tauri::AppHandle) -> Result<String, String> {
    use tauri_plugin_updater::UpdaterExt;
    let updater = app.updater().map_err(|e| e.to_string())?;
    match updater.check().await.map_err(|e| e.to_string())? {
        Some(update) => {
            let version = update.version.clone();
            update
                .download_and_install(|_, _| {}, || {})
                .await
                .map_err(|e| e.to_string())?;
            println!("Installed version {version}, restarting");
            app.restart();
        }
        None => Ok("You already have the latest version".to_string()),
    }
}

/// Verze aplikace z Cargo.toml (zobrazuje se v nastaveni).
#[tauri::command]
fn app_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

/// Ukonci aplikaci (ostrov zmizi).
#[tauri::command]
fn quit_app(app: tauri::AppHandle) {
    app.exit(0);
}

/// Windows toast pro nove hlaseni od agenta (volano z JS, kdyz okno nema fokus).
#[tauri::command]
fn notify_report(app: tauri::AppHandle, title: String, body: String) -> Result<(), String> {
    use tauri_plugin_notification::NotificationExt;
    app.notification()
        .builder()
        .title(title)
        .body(body)
        .show()
        .map_err(|e| e.to_string())
}

/// Otevre Tripo Studio ve vychozim prohlizeci. Adresa je pevna, frontend ji nemuze zmenit.
#[tauri::command]
fn open_tripo() -> Result<(), String> {
    std::process::Command::new("rundll32")
        .args(["url.dll,FileProtocolHandler", "https://studio.tripo3d.ai/workspace/generate"])
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

/// Id session v desktopove aplikaci Claude: "local_" a pismena, cislice, pomlcky nebo podtrzitka.
fn is_host_session(id: &str) -> bool {
    id.strip_prefix("local_").is_some_and(|rest| {
        (1..=60).contains(&rest.len()) && rest.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
    })
}

fn host_session(v: &serde_json::Value) -> String {
    str_field(v, "open", 80).filter(|id| is_host_session(id)).unwrap_or_default()
}

/// Otevre session v aplikaci Claude. Odkaz neni v jeji dokumentaci, po aktualizaci muze prestat fungovat.
#[tauri::command]
fn open_session(id: String) -> Result<(), String> {
    if !is_host_session(&id) {
        return Err("neplatne id session".into());
    }
    std::process::Command::new("rundll32")
        .args(["url.dll,FileProtocolHandler", &format!("claude://code/continue?session={id}")])
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

/// Bezi hra, video na celou obrazovku nebo prezentace? Tehdy buddy mlci.
#[tauri::command]
fn user_busy() -> bool {
    #[cfg(windows)]
    {
        use windows::Win32::UI::Shell::{
            SHQueryUserNotificationState, QUNS_BUSY, QUNS_PRESENTATION_MODE, QUNS_RUNNING_D3D_FULL_SCREEN,
        };
        return match unsafe { SHQueryUserNotificationState() } {
            Ok(s) => s == QUNS_BUSY || s == QUNS_RUNNING_D3D_FULL_SCREEN || s == QUNS_PRESENTATION_MODE,
            Err(_) => false,
        };
    }
    #[cfg(not(windows))]
    {
        false
    }
}

/// Zobrazi hlavni okno a da mu fokus.
fn show_main_window(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

/// Ikona v oznamovaci oblasti (tray) s menu: zobrazit, skryt, spotreba, ukoncit.
fn build_tray(app: &tauri::App) -> tauri::Result<()> {
    use tauri::menu::{Menu, MenuItem};
    use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};

    let show = MenuItem::with_id(app, "show", "Show BuddyBay", true, None::<&str>)?;
    let hide = MenuItem::with_id(app, "hide", "Hide", true, None::<&str>)?;
    let usage = MenuItem::with_id(app, "usage", "Token usage", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &hide, &usage, &quit])?;

    let mut builder = TrayIconBuilder::with_id("main-tray")
        .tooltip("BuddyBay")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "show" => show_main_window(app),
            "hide" => {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.hide();
                }
            }
            "usage" => {
                let handle = app.clone();
                tauri::async_runtime::spawn(async move {
                    let _ = open_usage_window(handle).await;
                });
            }
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main_window(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder.build(app)?;
    Ok(())
}

// --- Cteni Windows notifikaci -----------------------------------------------
// Vybrane aplikace (nastaveni v %APPDATA%\BuddyBay\notify.json) se prepisou do inboxu,
// takze se zobrazi stejne jako hlaseni agenta. Vypnuto nebo prazdny seznam = nic se necte.
#[cfg(windows)]
mod notif_listener {
    use std::collections::HashSet;
    use std::time::Duration;
    use windows::UI::Notifications::Management::{UserNotificationListener, UserNotificationListenerAccessStatus};
    use windows::UI::Notifications::{KnownNotificationBindings, NotificationKinds};
    use windows::Win32::System::WinRT::{RoInitialize, RO_INIT_MULTITHREADED};

    const CONFIG_FILE: &str = "notify.json";
    const POLL: Duration = Duration::from_secs(3);
    const MAX_TEXT: usize = 500;
    const OWN_APP: &str = "buddybay";

    #[derive(serde::Serialize, serde::Deserialize, Clone, Default)]
    pub struct NotifyConfig {
        #[serde(default)]
        pub enabled: bool,
        #[serde(default)]
        pub apps: Vec<String>,
    }

    fn config_path() -> Option<std::path::PathBuf> {
        let base = std::env::var("APPDATA").ok()?;
        let dir = std::path::PathBuf::from(base).join("BuddyBay");
        std::fs::create_dir_all(&dir).ok()?;
        Some(dir.join(CONFIG_FILE))
    }

    /// Nacte nastaveni. Chybi-li soubor nebo je neplatny, plati vychozi (vypnuto, zadne aplikace).
    pub fn load_config() -> NotifyConfig {
        config_path()
            .and_then(|p| std::fs::read_to_string(p).ok())
            .and_then(|s| serde_json::from_str(s.trim_start_matches('\u{feff}')).ok())
            .unwrap_or_default()
    }

    /// Ulozi nastaveni. Nazvy aplikaci se oriznou, zbavi prazdnych a duplicitnich radku.
    fn save_config(cfg: &NotifyConfig) -> Result<(), String> {
        let path = config_path().ok_or_else(|| "APPDATA neni nastaveno".to_string())?;
        let mut seen = HashSet::new();
        let apps: Vec<String> = cfg
            .apps
            .iter()
            .map(|a| a.trim().to_string())
            .filter(|a| !a.is_empty() && seen.insert(a.to_lowercase()))
            .collect();
        let clean = NotifyConfig { enabled: cfg.enabled, apps };
        let text = serde_json::to_string_pretty(&clean).map_err(|e| e.to_string())?;
        std::fs::write(path, text).map_err(|e| e.to_string())
    }

    #[tauri::command]
    pub fn get_notify_config() -> NotifyConfig {
        load_config()
    }

    #[tauri::command]
    pub fn set_notify_config(config: NotifyConfig) -> Result<NotifyConfig, String> {
        save_config(&config)?;
        Ok(load_config())
    }

    /// Zapise notifikaci do inboxu jako hlaseni (soubor .tmp se pak prejmenuje na .json).
    fn forward(app: &str, text: &str, id: u32) -> Result<(), String> {
        let ts = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);
        let body: String = format!("Notifikace z {}: {}", app, text).chars().take(MAX_TEXT).collect();
        // "silent": BuddyBay nema toast znovu posilat (uzivatel ho uz ma od Windows).
        let json = serde_json::json!({ "id": format!("notif-{ts}-{id}"), "text": body, "ts": ts, "silent": true });
        let dir = super::inbox_dir()?;
        let tmp = dir.join(format!("notif-{ts}-{id}.tmp"));
        std::fs::write(&tmp, json.to_string()).map_err(|e| e.to_string())?;
        std::fs::rename(&tmp, dir.join(format!("notif-{ts}-{id}.json"))).map_err(|e| e.to_string())
    }

    /// Spusti vlakno, ktere kazdych 3 s kontroluje nove toast notifikace.
    pub fn start() {
        std::thread::spawn(|| {
            unsafe {
                let _ = RoInitialize(RO_INIT_MULTITHREADED);
            }
            let Ok(listener) = UserNotificationListener::Current() else { return };
            let granted = listener
                .RequestAccessAsync()
                .and_then(|op| op.get())
                .unwrap_or(UserNotificationListenerAccessStatus::Denied);
            if granted != UserNotificationListenerAccessStatus::Allowed {
                return;
            }

            let mut processed: HashSet<u32> = HashSet::new();
            let mut primed = false;
            loop {
                std::thread::sleep(POLL);
                let cfg = load_config();
                let allow: Vec<String> = cfg.apps.iter().map(|a| a.trim().to_lowercase()).collect();
                if !cfg.enabled || allow.is_empty() {
                    primed = false;
                    continue;
                }
                let Ok(op) = listener.GetNotificationsAsync(NotificationKinds::Toast) else { continue };
                let Ok(list) = op.get() else { continue };
                let count = list.Size().unwrap_or(0);
                let mut present = HashSet::new();
                for i in 0..count {
                    let Ok(n) = list.GetAt(i) else { continue };
                    let Ok(id) = n.Id() else { continue };
                    present.insert(id);
                    if processed.contains(&id) {
                        continue;
                    }
                    processed.insert(id);
                    if !primed {
                        continue; // notifikace, ktere uz byly na obrazovce pred zapnutim, se neposilaji
                    }
                    let app = n
                        .AppInfo()
                        .and_then(|a| a.DisplayInfo())
                        .and_then(|d| d.DisplayName())
                        .map(|s| s.to_string())
                        .unwrap_or_default();
                    let app_lc = app.to_lowercase();
                    if app_lc.is_empty() || app_lc == OWN_APP || !allow.contains(&app_lc) {
                        continue;
                    }
                    let mut parts: Vec<String> = Vec::new();
                    if let Ok(notif) = n.Notification() {
                        if let Ok(visual) = notif.Visual() {
                            if let Ok(key) = KnownNotificationBindings::ToastGeneric() {
                                if let Ok(binding) = visual.GetBinding(&key) {
                                    if let Ok(elems) = binding.GetTextElements() {
                                        for j in 0..elems.Size().unwrap_or(0) {
                                            if let Ok(t) = elems.GetAt(j).and_then(|e| e.Text()) {
                                                let t = t.to_string();
                                                if !t.trim().is_empty() {
                                                    parts.push(t);
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                    // Vlastni toast BuddyBay (notify_report) by se jinak cyklil zpet do bubliny.
                    if parts.is_empty() || parts.iter().any(|p| p.starts_with("Notifikace z ")) {
                        continue;
                    }
                    let _ = forward(&app, &parts.join(" – "), id);
                }
                processed.retain(|id| present.contains(id));
                primed = true;
            }
        });
    }
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            if let Some(window) = app.get_webview_window("main") {
                place_top_center(&window)?;
            }
            build_tray(app)?;
            #[cfg(windows)]
            notif_listener::start();
            Ok(())
        })
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            ask_agent,
            list_models,
            get_system_theme,
            get_autostart,
            set_autostart,
            get_shortcut,
            set_shortcut,
            quit_app,
            app_version,
            check_update,
            find_update,
            open_tripo,
            open_session,
            waiting_sessions,
            clear_waiting,
            place_island,
            open_usage_window,
            take_inbox,
            inbox_path,
            notify_report,
            user_busy,
            sessions::claude_sessions,
            notif_listener::get_notify_config,
            notif_listener::set_notify_config
        ])
        .run(tauri::generate_context!())
        .expect("chyba pri spusteni BuddyBay");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_plain_host_session_ids_can_be_opened() {
        assert!(is_host_session("local_a31fa349-c2d3-4b9c-8e76-4baf6b07b5db"));
        for bad in ["", "local_", "last", "local_a&source=x", "local_a b", "local_../x", "https://x", "local_\u{e1}"] {
            assert!(!is_host_session(bad), "{bad}");
        }
    }

    #[test]
    fn chat_messages_keep_order_and_drop_unknown_roles() {
        let turn = |role: &str, content: &str| ChatTurn { role: role.into(), content: content.into() };
        let history = [turn("user", "a"), turn("system", "x"), turn("assistant", "b")];
        let flat = |v: Vec<serde_json::Value>| -> Vec<String> {
            v.iter().map(|m| format!("{}:{}", m["role"].as_str().unwrap(), m["content"].as_str().unwrap())).collect()
        };
        assert_eq!(flat(chat_messages(Some("s".into()), &history, "c")), ["system:s", "user:a", "assistant:b", "user:c"]);
        assert_eq!(flat(chat_messages(None, &[], "c")), ["user:c"]);
    }

    #[test]
    fn waiting_ends_by_age_or_by_new_transcript_lines() {
        let dir = std::env::temp_dir().join(format!("bb-waiting-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let log = dir.join("t.jsonl");
        std::fs::write(&log, "x").unwrap();
        let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_millis() as u64;
        let put = |name: &str, ts: u64, transcript: bool| {
            let mut v = serde_json::json!({ "text": name, "ts": ts });
            if transcript {
                v["transcript"] = serde_json::json!(log.to_string_lossy());
            }
            std::fs::write(dir.join(format!("{name}.json")), v.to_string()).unwrap();
        };
        put("question", now - 60_000, false);
        put("approval", now, true);
        put("approved", now - 60_000, true);
        put("old", now - WAITING_MAX_AGE_MS - 1, false);
        std::fs::write(dir.join("broken.json"), "{").unwrap();
        let ids: Vec<String> = waiting_from(&dir, now).into_iter().map(|w| w.id).collect();
        std::fs::remove_dir_all(&dir).unwrap();
        assert_eq!(ids, ["question", "approval"]);
    }

    #[test]
    fn takes_valid_messages_and_moves_broken_ones() {
        let dir = std::env::temp_dir().join(format!("bb-inbox-{}", std::process::id()));
        std::fs::create_dir_all(dir.join("failed")).unwrap();
        std::fs::write(dir.join("a.json"), r#"{"text":"ahoj","mood":"happy","source":"s1","waiting":true,"project":"P"}"#).unwrap();
        std::fs::write(dir.join("b.json"), "{").unwrap();
        assert!(take_from(&dir).unwrap().is_empty(), "cerstve soubory se jeste nectou");
        std::thread::sleep(Duration::from_millis(1100));
        let msgs = take_from(&dir).unwrap();
        assert_eq!((msgs.len(), msgs[0].text.as_str(), msgs[0].id.as_str()), (1, "ahoj", "a"));
        assert_eq!((msgs[0].source.as_str(), msgs[0].waiting, msgs[0].project.as_str()), ("s1", true, "P"));
        assert!(dir.join("failed").join("b.json").exists() && !dir.join("a.json").exists());
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
