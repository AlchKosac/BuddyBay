// Spusteni: node --test tools/
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { handle } from "./claude-hook.mjs";

function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bb-hook-"));
  const root = path.join(dir, "BuddyBay");
  fs.mkdirSync(root);
  const transcript = path.join(dir, "t.jsonl");
  fs.writeFileSync(transcript, '{"type":"custom-title","customTitle":"Agent dock"}\n');
  const base = { session_id: "abcdef12-3456", cwd: "G:\\Projects\\Demo", transcript_path: transcript };
  const send = (event, now) => {
    const file = handle({ ...base, ...event }, { root, stampDir: path.join(dir, "stamps"), lang: "cs", now });
    return file && JSON.parse(fs.readFileSync(file, "utf8"));
  };
  return { root, send };
}
const start = { hook_event_name: "UserPromptSubmit" };
const stop = (msg, extra) => ({ hook_event_name: "Stop", last_assistant_message: msg, ...extra });

test("dlouhy tah ohlasi prvni vetu", () => {
  const { send } = setup();
  send(start, 1000);
  const r = send(stop("**Verze** je [venku](http://x). Další věta."), 100_000);
  assert.equal(r.text, "Demo / Agent dock: hotovo. Verze je venku.");
  assert.deepEqual([r.source, r.waiting], ["claude-abcdef12-3456", false]);
  assert.equal(send(stop("znovu"), 900_000), null, "bez noveho zadani uz nic");
});

test("otazka na konci znamena cekani", () => {
  const { send } = setup();
  send(start, 1000);
  const r = send(stop("Hotovo. Mám to pushnout?"), 100_000);
  assert.equal(r.text, "Demo / Agent dock: čeká na tvoji odpověď. Mám to pushnout?");
  assert.equal(r.waiting, true);
});

test("kratky tah a podrizeny agent mlci", () => {
  const { send } = setup();
  send(start, 1000);
  assert.equal(send(stop("ok", { background_tasks: [{ type: "subagent" }] }), 100_000), null);
  assert.ok(send(stop("ok"), 200_000), "po dobehnuti agenta se ozve");
  send(start, 300_000);
  assert.equal(send(stop("ok"), 310_000), null);
  assert.equal(send({ hook_event_name: "Notification", agent_id: "x" }, 1), null);
});

test("schvaleni se ohlasi hned", () => {
  const { send } = setup();
  assert.equal(send({ hook_event_name: "Notification", notification_type: "permission_prompt", message: "m" }, 5).text,
    "Demo / Agent dock: čeká na schválení");
});

test("bez BuddyBay nic nevznikne", () => {
  const { root, send } = setup();
  fs.rmdirSync(root);
  assert.equal(send({ hook_event_name: "Notification" }, 5), null);
  assert.equal(fs.existsSync(root), false);
});
