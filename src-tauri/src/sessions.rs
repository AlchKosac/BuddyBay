//! Prehled Claude Code sessions z prepisu v ~/.claude/projects (jen cteni, nic se neposila).
//! Prepisy maji i stovky MB, proto se cte jen to, co pribylo od minula.
use std::collections::HashMap;
use std::io::{BufRead, BufReader, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};

const MAX_AGE: Duration = Duration::from_secs(2 * 24 * 3600);
const WORKERS: usize = 4;
/// Pravidlo z _START_HERE\NAVOD_SESSIONY.md (radky prepisu, stejne jako session_costs.py).
const ROTATE_LINES: u64 = 3000;

#[derive(Default, Clone)]
struct Scan {
    offset: u64,
    lines: u64,
    title: String,
    project: String,
    context: u64,
    cache_read: u64,
    output: u64,
    // Jedna odpoved ma v prepisu vic radku se stejnym id; pocita se jen posledni z nich.
    last_id: String,
    last_cache: u64,
    last_output: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionInfo {
    id: String,
    title: String,
    project: String,
    modified: u64, // epoch v ms
    lines: u64,
    context: u64,
    cache_read: u64,
    output: u64,
    rotate: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Row {
    #[serde(default)]
    is_sidechain: bool,
    cwd: Option<String>,
    custom_title: Option<String>,
    ai_title: Option<String>,
    message: Option<Message>,
}

#[derive(Deserialize)]
struct Message {
    id: Option<String>,
    usage: Option<Usage>,
}

#[derive(Deserialize)]
struct Usage {
    input_tokens: Option<u64>,
    output_tokens: Option<u64>,
    cache_read_input_tokens: Option<u64>,
    cache_creation_input_tokens: Option<u64>,
}

impl Scan {
    fn add_line(&mut self, line: &[u8]) {
        self.lines += 1;
        let Ok(row) = serde_json::from_slice::<Row>(line) else { return };
        if let Some(title) = row.custom_title.or(row.ai_title).filter(|t| !t.is_empty()) {
            self.title = title;
        }
        if self.project.is_empty() {
            if let Some(name) = row.cwd.as_deref().and_then(|c| c.rsplit(['\\', '/']).find(|p| !p.is_empty())) {
                self.project = name.to_string();
            }
        }
        let Some(Message { id: Some(id), usage: Some(usage) }) = row.message else { return };
        let cache = usage.cache_read_input_tokens.unwrap_or(0);
        let output = usage.output_tokens.unwrap_or(0);
        let context = usage.input_tokens.unwrap_or(0) + cache + usage.cache_creation_input_tokens.unwrap_or(0);
        if context == 0 {
            return; // synteticka zprava bez volani modelu
        }
        if id == self.last_id {
            self.cache_read -= self.last_cache;
            self.output -= self.last_output;
        }
        self.cache_read += cache;
        self.output += output;
        self.last_id = id;
        self.last_cache = cache;
        self.last_output = output;
        if !row.is_sidechain {
            self.context = context;
        }
    }

    /// Docte prepis od minuleho mista. Nedopsany posledni radek necha na priste.
    fn update(&mut self, path: &Path) -> std::io::Result<()> {
        let mut file = std::fs::File::open(path)?;
        if file.metadata()?.len() < self.offset {
            *self = Scan::default(); // soubor byl prepsan
        }
        file.seek(SeekFrom::Start(self.offset))?;
        let mut reader = BufReader::with_capacity(1 << 20, file);
        let mut line = Vec::new();
        loop {
            line.clear();
            let n = reader.read_until(b'\n', &mut line)?;
            if n == 0 || line.last() != Some(&b'\n') {
                return Ok(());
            }
            self.offset += n as u64;
            self.add_line(&line);
        }
    }
}

static CACHE: Mutex<Option<HashMap<PathBuf, Scan>>> = Mutex::new(None);

fn recent_transcripts(root: &Path) -> Vec<(PathBuf, SystemTime)> {
    let Ok(projects) = std::fs::read_dir(root) else { return Vec::new() };
    let now = SystemTime::now();
    projects
        .flatten()
        .filter_map(|p| std::fs::read_dir(p.path()).ok())
        .flat_map(|dir| dir.flatten())
        .map(|f| f.path())
        .filter(|p| p.extension().is_some_and(|x| x == "jsonl"))
        .filter_map(|p| Some((p.metadata().ok()?.modified().ok()?, p)))
        .filter(|(m, _)| now.duration_since(*m).unwrap_or_default() < MAX_AGE)
        .map(|(m, p)| (p, m))
        .collect()
}

fn collect(root: &Path) -> Vec<SessionInfo> {
    // Zamek drzi cely pruchod: dva dotazy najednou by cetly totez dvakrat.
    let mut guard = CACHE.lock().unwrap_or_else(|e| e.into_inner());
    let cache = guard.get_or_insert_with(HashMap::new);
    let queue = Mutex::new(
        recent_transcripts(root)
            .into_iter()
            .map(|(p, m)| { let scan = cache.get(&p).cloned().unwrap_or_default(); (p, m, scan) })
            .collect::<Vec<_>>(),
    );
    let done = Mutex::new(Vec::new());
    std::thread::scope(|s| {
        for _ in 0..WORKERS {
            s.spawn(|| loop {
                let Some((path, modified, mut scan)) = queue.lock().unwrap().pop() else { break };
                if scan.update(&path).is_ok() {
                    done.lock().unwrap().push((path, modified, scan));
                }
            });
        }
    });
    let mut out = Vec::new();
    for (path, modified, scan) in done.into_inner().unwrap() {
        if scan.context > 0 {
            out.push(SessionInfo {
                id: path.file_stem().and_then(|s| s.to_str()).unwrap_or("").to_string(),
                title: scan.title.clone(),
                project: scan.project.clone(),
                modified: modified.duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0),
                lines: scan.lines,
                context: scan.context,
                cache_read: scan.cache_read,
                output: scan.output,
                rotate: scan.lines > ROTATE_LINES,
            });
        }
        cache.insert(path, scan);
    }
    out.sort_by(|a, b| b.context.cmp(&a.context));
    out
}

/// Sessions aktivni za posledni dva dny, od nejvetsiho kontextu.
#[tauri::command]
pub async fn claude_sessions() -> Result<Vec<SessionInfo>, String> {
    let home = std::env::var("USERPROFILE").or_else(|_| std::env::var("HOME")).map_err(|e| e.to_string())?;
    let root = Path::new(&home).join(".claude").join("projects");
    tauri::async_runtime::spawn_blocking(move || collect(&root))
        .await
        .map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    #[test]
    fn counts_repeated_message_once_and_reads_only_new_lines() {
        let path = std::env::temp_dir().join(format!("bb-sessions-{}.jsonl", std::process::id()));
        let row = |id: &str, cache: u64, out: u64| format!(
            r#"{{"cwd":"G:\\X\\Demo","message":{{"id":"{id}","usage":{{"input_tokens":1,"cache_read_input_tokens":{cache},"cache_creation_input_tokens":2,"output_tokens":{out}}}}}}}"#);
        std::fs::write(&path, format!("{}\n{}\n{{\"customTitle\":\"T\"}}\n{{\"mess", row("a", 10, 1), row("a", 10, 5))).unwrap();
        let mut scan = Scan::default();
        scan.update(&path).unwrap();
        assert_eq!((scan.lines, scan.context, scan.cache_read, scan.output), (3, 13, 10, 5));
        assert_eq!((scan.title.as_str(), scan.project.as_str()), ("T", "Demo"));
        let mut f = std::fs::OpenOptions::new().append(true).open(&path).unwrap();
        write!(f, "age\":null}}\n{}\n", row("b", 20, 7)).unwrap();
        scan.update(&path).unwrap();
        assert_eq!((scan.lines, scan.context, scan.cache_read, scan.output), (5, 23, 30, 12));
        std::fs::remove_file(&path).unwrap();
    }

    /// Skutecne prepisy: cargo test --release -- --ignored --nocapture
    #[test]
    #[ignore]
    fn real_transcripts() {
        let root = Path::new(&std::env::var("USERPROFILE").unwrap()).join(".claude").join("projects");
        for _ in 0..2 {
            let t = std::time::Instant::now();
            let list = collect(&root);
            println!("{} sessions za {:?}", list.len(), t.elapsed());
            for s in list.iter().take(5) {
                println!("{} {} ctx={} cache={} out={} lines={}", &s.id[..8], s.project, s.context, s.cache_read, s.output, s.lines);
            }
        }
    }
}
