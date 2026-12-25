// Hook pro Claude Code: posila do inboxu BuddyBay hlaseni o sessions (viz docs/claude-code.md).
// Nikdy nic nevypisuje (vystup UserPromptSubmit by se pridal do kontextu) a vzdy konci kodem 0.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const TAIL_BYTES = 256 * 1024;
const STALE_REPORT_MS = 60 * 60 * 1000;          // nevyzvednuta hlaseni (BuddyBay nebezi)
const STALE_STAMP_MS = 2 * 24 * 60 * 60 * 1000;
const PREFIX = "claude-";

const TEXTS = {
  cs: { done: "hotovo", question: "čeká na tvoji odpověď", permission: "čeká na schválení", input: "potřebuje tě" },
  en: { done: "done", question: "is waiting for your answer", permission: "is waiting for approval", input: "needs you" },
};

/** Prosty text bez zakladniho Markdownu, na jednom radku. */
export function plain(text) {
  return String(text ?? "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*(#{1,6}|[-*>]|\d+\.)\s+/gm, "")
    .replace(/\*\*|__|`/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function clip(text, max) {
  const chars = [...text];
  return chars.length <= max ? text : `${chars.slice(0, max - 1).join("").trimEnd()}…`;
}

/** Text hlaseni o konci tahu: kdyz zprava konci otazkou, ukaze ji; jinak prvni vetu. */
export function describeStop(message, texts) {
  const text = plain(message);
  const sentences = text.split(/(?<=[.!?…])\s+/).filter(Boolean);
  if (text.endsWith("?")) return { label: texts.question, detail: clip(sentences.at(-1), 200), mood: "waving", waiting: true };
  return { label: texts.done, detail: clip(sentences[0] ?? "", 200), mood: "happy" };
}

/** Nazev session z konce prepisu; kdyz chybi, nazev slozky projektu. */
export function sessionName(transcript, cwd) {
  const project = path.basename(cwd || "") || "Claude Code";
  let title = "";
  try {
    const fd = fs.openSync(transcript, "r");
    try {
      const size = fs.fstatSync(fd).size;
      const buf = Buffer.alloc(Math.min(size, TAIL_BYTES));
      fs.readSync(fd, buf, 0, buf.length, size - buf.length);
      for (const line of buf.toString("utf8").split("\n")) {
        if (!line.includes('"customTitle"') && !line.includes('"aiTitle"')) continue;
        try {
          const row = JSON.parse(line);
          title = row.customTitle || row.aiTitle || title;
        } catch { /* useknuty prvni radek */ }
      }
    } finally { fs.closeSync(fd); }
  } catch { /* prepis neni k dispozici */ }
  return title ? `${project} / ${title}` : project;
}

function dropOld(dir, maxAge, now) {
  for (const name of fs.readdirSync(dir)) {
    if (!name.startsWith(PREFIX)) continue;
    const file = path.join(dir, name);
    try { if (now - fs.statSync(file).mtimeMs > maxAge) fs.unlinkSync(file); } catch { /* uz neni */ }
  }
}

export function handle(event, { root, stampDir, lang = "en", minSeconds = 60, now = Date.now(), projectDir = "", hostSession = "" }) {
  if (!event?.session_id || event.agent_id || !fs.existsSync(root)) return null;
  const texts = TEXTS[lang] ?? TEXTS.en;
  const session = String(event.session_id).replace(/[^\w-]/g, "").slice(0, 40);
  fs.mkdirSync(stampDir, { recursive: true });
  const stamp = path.join(stampDir, `${PREFIX}${session}`);

  // Znacka "ceka na cloveka": BuddyBay z nich pocita cislo u buddyho.
  const waitingDir = path.join(root, "waiting");
  const mark = path.join(waitingDir, `${PREFIX}${session}.json`);
  if (event.hook_event_name !== "Notification") fs.rmSync(mark, { force: true });

  if (event.hook_event_name === "UserPromptSubmit") {
    dropOld(stampDir, STALE_STAMP_MS, now);
    fs.writeFileSync(stamp, String(now));
    return null;
  }

  let report;
  if (event.hook_event_name === "Stop") {
    const tasks = Array.isArray(event.background_tasks) ? event.background_tasks : [];
    // Bezi podrizeny agent: session jeste neskoncila a ozve se znovu.
    if (tasks.some((task) => task.type !== "shell")) return null;
    let started;
    try { started = Number(fs.readFileSync(stamp, "utf8")); } catch { return null; }
    if (tasks.length === 0) fs.rmSync(stamp, { force: true });
    if (!(now - started >= minSeconds * 1000)) return null; // kratky tah: clovek je u toho
    report = describeStop(event.last_assistant_message, texts);
  } else if (event.hook_event_name === "Notification") {
    const permission = event.notification_type === "permission_prompt";
    report = {
      label: permission ? texts.permission : texts.input,
      detail: permission ? "" : clip(plain(event.message), 200),
      mood: "waving",
      waiting: true,
    };
  } else return null;

  const inbox = path.join(root, "inbox");
  fs.mkdirSync(inbox, { recursive: true });
  dropOld(inbox, STALE_REPORT_MS, now);
  const id = `${PREFIX}${now}-${session.slice(0, 8)}`;
  // Slozka projektu, ne aktualni cwd: ta se behem prace muze zmenit na podslozku.
  const dir = projectDir || event.cwd;
  const project = path.basename(String(dir ?? "").replace(/\\/g, "/"));
  // Id session v desktopove aplikaci Claude; v terminalu neni.
  const open = /^local_[\w-]{1,60}$/.test(hostSession) ? hostSession : undefined;
  const head = `${sessionName(event.transcript_path, dir)}: ${report.label}`;
  const text = report.detail ? `${head}. ${report.detail}` : head;
  if (report.waiting) {
    fs.mkdirSync(waitingDir, { recursive: true });
    dropOld(waitingDir, STALE_STAMP_MS, now);
    // Po schvaleni neprijde nove zadani, konec cekani se pozna podle prepisu.
    const transcript = event.hook_event_name === "Notification" ? event.transcript_path : undefined;
    fs.writeFileSync(`${mark}.tmp`, JSON.stringify({ text, ts: now, transcript, project, open }));
    fs.renameSync(`${mark}.tmp`, mark);
  }
  const file = path.join(inbox, `${id}.json`);
  fs.writeFileSync(`${file}.tmp`, JSON.stringify({ id, text, mood: report.mood, ts: now, source: PREFIX + session, waiting: report.waiting === true, project, open }));
  fs.renameSync(`${file}.tmp`, file);
  return file;
}

function option(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    handle(JSON.parse(fs.readFileSync(0, "utf8")), {
      projectDir: process.env.CLAUDE_PROJECT_DIR,
      hostSession: process.env.CLAUDE_CODE_HOST_SESSION_ID,
      root: path.join(os.homedir(), ".buddybay") /* ne %APPDATA%: aplikace Claude ho ma presmerovany */,
      stampDir: path.join(os.tmpdir(), "buddybay-claude"),
      lang: option("lang", "en"),
      minSeconds: Number(option("min-seconds", "60")),
    });
  } catch { /* hlaseni nesmi rozbit session */ }
}
