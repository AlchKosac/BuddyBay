// BuddyBay - frontend ostrova.
// Vice buddy: kazdy ma svuj mazlicek (spritesheet), model, velikost a stav.
// Aktivni buddy jsou na liste; zprava jde vybranemu buddy.
// Texty jsou v src/i18n/<jazyk>.json (vychozi en), prepinani v nastaveni.

// --- Jazyk -------------------------------------------------------------------
const LANG_KEY = "buddybay.lang";
const LANGS = ["en", "cs"];
const LANG_NAMES = { en: "English", cs: "Čeština" };

function storageGet(key) {
  try { return localStorage.getItem(key); } catch (_) { return null; }
}
function storageSet(key, value) {
  try { localStorage.setItem(key, value); } catch (_) { /* soukromy rezim */ }
}

let lang = LANGS.includes(storageGet(LANG_KEY)) ? storageGet(LANG_KEY) : "en";
let dict = {};
let fallbackDict = {};

async function loadDict(code) {
  const res = await fetch(`i18n/${code}.json`);
  if (!res.ok) throw new Error(`i18n ${code}: ${res.status}`);
  return res.json();
}

/** Nacte jazyk (anglictina je vzdy zaloha). */
async function loadLang(code) {
  try { fallbackDict = await loadDict("en"); } catch (_) { fallbackDict = {}; }
  try { dict = code === "en" ? fallbackDict : await loadDict(code); } catch (_) { dict = fallbackDict; }
  lang = code;
  document.documentElement.lang = code;
  storageSet(LANG_KEY, code);
}

/** Preklad klice s dosazenim {promennych}. */
function t(key, vars = {}) {
  let s = dict[key] ?? fallbackDict[key] ?? key;
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** Preklada staticke prvky oznacene data-i18n-* v index.html. */
function applyStaticTexts() {
  document.querySelectorAll("[data-i18n]").forEach((n) => { n.textContent = t(n.dataset.i18n); });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((n) => { n.placeholder = t(n.dataset.i18nPlaceholder); });
  document.querySelectorAll("[data-i18n-title]").forEach((n) => { n.title = t(n.dataset.i18nTitle); });
  document.querySelectorAll("[data-i18n-aria]").forEach((n) => { n.setAttribute("aria-label", t(n.dataset.i18nAria)); });
}

// --- Mazlicci ---------------------------------------------------------------
// Servo-skull: spritesheet 8 sloupcu x 11 radku, bunka 192 x 208 px.
const FRAME_MS = 140;

const PET_STATES = {
  "idle":            { row: 0,  frames: 6 },
  "running-right":   { row: 1,  frames: 8 },
  "running-left":    { row: 2,  frames: 8 },
  "waving":          { row: 3,  frames: 4 },
  "jumping":         { row: 4,  frames: 5 },
  "failed":          { row: 5,  frames: 8 },
  "waiting":         { row: 6,  frames: 6 },
  "running":         { row: 7,  frames: 6 },
  "review":          { row: 8,  frames: 6 },
  "look-000-157":    { row: 9,  frames: 8 },
  "look-180-337":    { row: 10, frames: 8 },
};

// Kazdy mazlicek ma vlastni velikost bunky, rozlozeni a rychlost (ms na snimek).
// Pac-Man: 256 px bunky, radky a pocty snimku odpovidaji src/assets/pets/pacman/states.json.
const PETS = {
  "servo-skull": {
    name: "Servo-skull",
    sheet: "assets/pets/servo-skull/spritesheet.png",
    cellW: 192,
    cellH: 208,
    states: PET_STATES,
  },
  "pacman": {
    name: "Pac-Man",
    sheet: "assets/pets/pacman/spritesheet.png",
    cellW: 256,
    cellH: 256,
    states: {
      "idle":       { row: 0,  frames: 12, ms: 90 },
      "happy":      { row: 1,  frames: 10, ms: 85 },
      "wink":       { row: 2,  frames: 8,  ms: 95 },
      "sleepy":     { row: 3,  frames: 8,  ms: 130 },
      "thinking":   { row: 4,  frames: 8,  ms: 120 },
      "chomp":      { row: 5,  frames: 8,  ms: 75 },
      "sad":        { row: 6,  frames: 8,  ms: 130 },
      "angry":      { row: 7,  frames: 8,  ms: 110 },
      "tear":       { row: 8,  frames: 8,  ms: 130 },
      "surprised":  { row: 9,  frames: 10, ms: 80 },
      "look-sweep": { row: 10, frames: 15, ms: 60 },
      "look-left":  { row: 11, frames: 8,  ms: 70 },
      "look-right": { row: 12, frames: 8,  ms: 70 },
      // Stavy agentu namapovane na vyrazy Pac-Mana.
      "running":    { row: 5,  frames: 8,  ms: 75 },
      "waiting":    { row: 3,  frames: 8,  ms: 130 },
      "review":     { row: 4,  frames: 8,  ms: 120 },
      "failed":     { row: 6,  frames: 8,  ms: 130 },
      "waving":     { row: 2,  frames: 8,  ms: 95 },
      "jumping":    { row: 9,  frames: 10, ms: 80 },
    },
  },
  // Drak (FLUX Kontext pozy + BiRefNet vyrezy, bez ohne). Sheet ma 8 sloupcu.
  // Radky: 0 klid a rozhlizeni (kridla mavnou), 1 mavani, 2 skok, 3 premysleni,
  // 4 smutek, 5 otevrena tlama (ohen dodava script).
  "cute-dragon": {
    name: "Cute dragon",
    sheet: "assets/pets/cute-dragon/spritesheet.png",
    cellW: 192,
    cellH: 208,
    states: {
      "idle":       { row: 0, frames: 8, ms: 650 },   // rozhlizi se, obcas mavne kridly
      "running":    { row: 0, frames: 8, ms: 300 },
      "waiting":    { row: 0, frames: 8, ms: 900 },
      "waving":     { row: 1, frames: 4, ms: 200 },
      "happy":      { row: 1, frames: 4, ms: 200 },
      "jumping":    { row: 2, frames: 4, ms: 200 },
      "thinking":   { row: 3, frames: 4, ms: 400 },
      "review":     { row: 3, frames: 4, ms: 400 },
      "failed":     { row: 4, frames: 4, ms: 300 },
      // Tlama je otevrena; castice ohne se generuji behem celeho cyklu.
      "fire":       { row: 5, frames: 4, ms: 180, fireFrames: [0, 1, 2, 3] },
      // Dve animace, kde se drak dives doleva (zrcadlo snimku, ktere smeruji doprava).
      "look-left":       { row: 6, frames: 4, ms: 600 },
      "look-left-sweep": { row: 7, frames: 4, ms: 500 },
    },
  },
};

const DEFAULT_PET = "servo-skull";
const BUDDY_BASE_W = 54;          // sirka v CSS px pri velikosti 100 %
const BUDDY_SCALE_DEFAULT = 1.3;  // vychozi velikost buddy
const BUDDY_SCALE_MIN = 0.8;
const BUDDY_SCALE_MAX = 2;

// --- Skiny, poskytovatele, ulozeni -------------------------------------------
const SKINS = ["brass-radio", "glass-dock", "terminal-pet", "windows"];
const SKIN_KEY = "buddybay.skin";
const PROVIDERS = ["ollama", "anthropic", "openai"];

// Vychozi pripojeni pro kazdeho poskytovatele. Klic se do profilu neuklada,
// jen nazev promenne prostredi (apiKeyEnv), ze ktere ho Rust cte.
const PROVIDER_DEFAULTS = {
  ollama: { provider: "ollama", baseUrl: "http://localhost:11434", model: "llama3.1:8b", apiKeyEnv: "" },
  anthropic: { provider: "anthropic", baseUrl: "https://api.anthropic.com", model: "claude-sonnet-5-5", apiKeyEnv: "ANTHROPIC_API_KEY" },
  openai: { provider: "openai", baseUrl: "http://localhost:1234/v1", model: "", apiKeyEnv: "" },
};

function providerLabel(p) {
  return t(`provider.${p}`);
}

function defaultConnection(provider) {
  const base = PROVIDER_DEFAULTS[provider] ?? PROVIDER_DEFAULTS.ollama;
  return { ...base, temperature: 0.7, maxTokens: 512, timeoutSecs: 120, systemPrompt: "" };
}

function sanitizeConnection(c, legacyProvider) {
  const provider = PROVIDERS.includes(c?.provider) ? c.provider : (PROVIDERS.includes(legacyProvider) ? legacyProvider : "ollama");
  const d = defaultConnection(provider);
  const num = (v, min, max, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };
  return {
    provider,
    baseUrl: String(c?.baseUrl ?? d.baseUrl).slice(0, 200),
    model: String(c?.model ?? d.model).slice(0, 120),
    apiKeyEnv: String(c?.apiKeyEnv ?? d.apiKeyEnv).replace(/[^A-Za-z0-9_]/g, "").slice(0, 64),
    temperature: num(c?.temperature, 0, 1.5, d.temperature),
    maxTokens: Math.round(num(c?.maxTokens, 16, 4096, d.maxTokens)),
    timeoutSecs: Math.round(num(c?.timeoutSecs, 5, 600, d.timeoutSecs)),
    systemPrompt: c?.systemPrompt == null ? BUDDY_PROMPT_DEFAULT : String(c.systemPrompt).slice(0, 1000),
  };
}

// Vychozi doplnek promptu pro kazdeho buddy: rika modelu, ze je buddy na liste.
// Posila se spolu se zakladnimi instrukcemi aplikace (Rust SYSTEM_PROMPT).
const BUDDY_PROMPT_DEFAULT = "Jsi buddy, malý společník, který žije na liště nad plochou uživatele. " +
  "Nejsi obecný chatbot, ale parťák, se kterým se dá mluvit mezi prací. " +
  "Když se tě někdo zeptá, kdo jsi, řekni, že jsi buddy z BuddyBay. " +
  "Mluv přátelsky a s lehkým humorem, drž se krátkých odpovědí a neber sebe moc vážně.";

const BUDDIES_KEY = "buddybay.buddies";
const USAGE_KEY = "buddybay.usage";

// --- Spotreba tokenu: pocty z odpovedi API, ulozene po dnech za kazdeho buddy --------
function usageDay(date = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

function loadUsage() {
  try { return JSON.parse(storageGet(USAGE_KEY) ?? "{}") ?? {}; } catch (_) { return {}; }
}

/** Pricte tokeny z jedne odpovedi k dnesnimu dni daneho buddy. */
function recordUsage(buddyId, inputTokens, outputTokens) {
  const u = loadUsage();
  const day = usageDay();
  const byDay = (u[buddyId] ??= {});
  const d = (byDay[day] ??= { in: 0, out: 0, calls: 0 });
  d.in += Number(inputTokens) || 0;
  d.out += Number(outputTokens) || 0;
  d.calls += 1;
  storageSet(USAGE_KEY, JSON.stringify(u));
}
const AUTO_HIDE_KEY = "buddybay.autoHide";
const UI_SCALE_KEY = "buddybay.uiScale";
const UI_SCALE_DEFAULT = 1;

// --- Buddy -------------------------------------------------------------------
let nextBuddyNumber = 1;

function clampScale(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(BUDDY_SCALE_MAX, Math.max(BUDDY_SCALE_MIN, n)) : BUDDY_SCALE_DEFAULT;
}

function numOr(v, min, max, fallback) {
  const n = Number(v);
  return v != null && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

function makeBuddy(name) {
  nextBuddyNumber += 1;
  return {
    id: `b${Date.now().toString(36)}${nextBuddyNumber}`,
    petId: DEFAULT_PET,
    name: name || t("buddy.newName", { n: nextBuddyNumber }),
    connection: { ...defaultConnection("ollama"), systemPrompt: BUDDY_PROMPT_DEFAULT },
    active: true,
    scale: BUDDY_SCALE_DEFAULT,
    pitch: 1,
  };
}

function defaultBuddies() {
  return [
    { id: "b1", petId: "servo-skull", name: "Servo", connection: { ...defaultConnection("ollama"), systemPrompt: BUDDY_PROMPT_DEFAULT }, active: true, scale: BUDDY_SCALE_DEFAULT, pitch: 1 },
    { id: "b2", petId: "pacman", name: "Pac-Man", connection: { ...defaultConnection("ollama"), systemPrompt: BUDDY_PROMPT_DEFAULT }, active: true, scale: BUDDY_SCALE_DEFAULT, pitch: 1 },
  ];
}

function loadBuddies() {
  try {
    const parsed = JSON.parse(storageGet(BUDDIES_KEY) ?? "null");
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((b) => ({
        id: String(b.id),
        petId: PETS[b.petId] ? b.petId : DEFAULT_PET,
        name: String(b.name || "Buddy").slice(0, 24),
        connection: sanitizeConnection(b.connection, b.provider),
        active: b.active !== false,
        scale: clampScale(b.scale),
        pitch: numOr(b.pitch, 0.5, 1.5, 1),
      }));
    }
  } catch (_) { /* spatne ulozena data -> vychozi */ }
  return defaultBuddies();
}

let buddies = loadBuddies();
let selectedId = (buddies.find((b) => b.active) ?? buddies[0]).id;

function saveBuddies() {
  storageSet(BUDDIES_KEY, JSON.stringify(buddies));
}

function findBuddy(id) {
  return buddies.find((b) => b.id === id) ?? null;
}

function activeBuddies() {
  return buddies.filter((b) => b.active);
}

// --- Obrazky mazlicku a stav kazdeho buddy -----------------------------------
const petImages = {};
for (const [id, pet] of Object.entries(PETS)) {
  const img = new Image();
  img.addEventListener("load", () => drawAll());
  img.src = pet.sheet;
  petImages[id] = img;
}

// runtime[buddyId] = { canvas, ctx, state, frame, lastTick }
const runtime = new Map();

function ensureRuntime(buddy) {
  let rt = runtime.get(buddy.id);
  if (!rt) {
    const canvas = document.createElement("canvas");
    canvas.title = buddy.name;
    rt = { canvas, ctx: canvas.getContext("2d"), state: "idle", frame: 0, lastTick: 0, particles: [], fireUntil: 0, lastFire: 0 };
    canvas.addEventListener("click", () => onBuddyClick(buddy.id));
    runtime.set(buddy.id, rt);
  }
  return rt;
}

/** Nastavi vnitrni rozliseni a CSS rozmer podle pomeru stran mazlicka (bez roztahovani). */
function sizeCanvas(buddy, rt) {
  const pet = PETS[buddy.petId];
  const w = 128;                              // vnitrni sirka: ostre vykresleni
  const h = Math.round(w * pet.cellH / pet.cellW);
  if (rt.canvas.width !== w || rt.canvas.height !== h) {
    rt.canvas.width = w;
    rt.canvas.height = h;
  }
  const cssW = BUDDY_BASE_W * buddy.scale;
  rt.canvas.style.width = `${cssW}px`;
  rt.canvas.style.height = `${cssW * pet.cellH / pet.cellW}px`;
  rt.canvas.title = buddy.name;
}

function drawBuddy(buddy, rt) {
  const pet = PETS[buddy.petId];
  const img = petImages[buddy.petId];
  const def = pet.states[rt.state] ?? pet.states.idle;
  rt.ctx.clearRect(0, 0, rt.canvas.width, rt.canvas.height);
  if (!img || !img.complete || img.naturalWidth === 0) return;
  rt.ctx.imageSmoothingEnabled = true;
  rt.ctx.imageSmoothingQuality = "high";
  rt.ctx.drawImage(
    img,
    rt.frame * pet.cellW, def.row * pet.cellH, pet.cellW, pet.cellH,
    0, 0, rt.canvas.width, rt.canvas.height,
  );
}

function drawAll() {
  for (const buddy of activeBuddies()) {
    drawBuddy(buddy, ensureRuntime(buddy));
  }
}

// --- Ohnivy dech (cisteni canvas castice, bez sprite) -------------------------
const FIRE_SPAWN_PER_S = 90;     // castic za sekundu behem dechu
const FIRE_MAX_PARTICLES = 220;
const FIRE_MOUTH = { x: 0.82, y: 0.42 }; // pozice tlamy v zlomcich sirky/vysky bunky

/** Spusti ohnivy dech u buddy na dobu ms. */
/** Delka jednoho cyklu plamenu (ms) podle radku "fire" daneho petu. */
function fireCycleMs(petId) {
  const d = PETS[petId].states.fire;
  return d.frames * (d.ms ?? FRAME_MS);
}

/**
 * Plivani ohne. Pet s radkem "fire" prehraje jeden cyklus animace; castice vylétaji
 * jen v snimcich, kde ma otevrenou tlamu (fireFrames). Ostatni peti jen casove.
 */
function breatheFire(id = selectedId, ms = 1400, sprite = true) {
  const buddy = findBuddy(id);
  if (!buddy) return;
  const rt = ensureRuntime(buddy);
  if (sprite && PETS[buddy.petId].states.fire) {
    const prev = rt.state === "fire" ? "idle" : rt.state;
    setPetState("fire", id);
    setTimeout(() => {
      if (rt.state === "fire") setPetState(prev, id);
    }, fireCycleMs(buddy.petId));
    return;
  }
  rt.fireUntil = performance.now() + ms;
}

function updateFire(rt, ts, dt, emitting) {
  const w = rt.canvas.width;
  const h = rt.canvas.height;
  if (emitting) {
    const count = dt * FIRE_SPAWN_PER_S;
    for (let i = 0; i < count && rt.particles.length < FIRE_MAX_PARTICLES; i++) {
      const angle = (Math.random() - 0.5) * 0.5;       // mirny rozptyl do stran
      const speed = 50 + Math.random() * 60;            // jednotky canvasu za sekundu
      rt.particles.push({
        x: w * FIRE_MOUTH.x, y: h * FIRE_MOUTH.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 10,               // plamen stoupa
        age: 0, life: 0.35 + Math.random() * 0.35,
        r: 3 + Math.random() * 5,
      });
    }
  }
  for (const p of rt.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.r *= 1 + dt * 0.4;                              // plamen se mirne rozsiruje
  }
  rt.particles = rt.particles.filter((p) => p.age < p.life);
}

function drawFire(rt) {
  const ctx = rt.ctx;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const p of rt.particles) {
    const k = p.age / p.life;                         // 0 = zrod, 1 = zanik
    const color = k < 0.35 ? "255, 240, 170" : (k < 0.7 ? "255, 150, 30" : "220, 50, 10");
    const alpha = 1 - k;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
    g.addColorStop(0, `rgba(${color}, ${alpha})`);
    g.addColorStop(1, `rgba(${color}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function tick(ts) {
  for (const buddy of activeBuddies()) {
    const rt = ensureRuntime(buddy);
    const def = PETS[buddy.petId].states[rt.state] ?? PETS[buddy.petId].states.idle;
    const interval = def.ms ?? FRAME_MS;
    let changed = false;
    if (ts - rt.lastTick >= interval) {
      rt.frame = (rt.frame + 1) % def.frames;
      rt.lastTick = ts;
      changed = true;
    }
    const fireFrames = PETS[buddy.petId].states.fire?.fireFrames ?? [];
    const emitting = (rt.state === "fire" && fireFrames.includes(rt.frame)) || ts < rt.fireUntil;
    const fiery = emitting || rt.particles.length > 0;
    if (fiery) {
      const dt = rt.lastFire ? Math.min(0.05, (ts - rt.lastFire) / 1000) : 0;
      updateFire(rt, ts, dt, emitting);
    }
    rt.lastFire = ts;
    if (changed || fiery) {
      drawBuddy(buddy, rt);
      if (fiery) drawFire(rt);
    }
  }
  requestAnimationFrame(tick);
}

/** Nastavi stav konkretniho buddy (vychozi: vybrany). */
function setPetState(next, id = selectedId) {
  const buddy = findBuddy(id);
  if (!buddy) return;
  const rt = ensureRuntime(buddy);
  rt.state = PETS[buddy.petId].states[next] ? next : "idle";
  rt.frame = 0;
  drawBuddy(buddy, rt);
}

// --- Lista buddy na liste ----------------------------------------------------
const buddiesEl = document.getElementById("buddies");
// Kolik Claude Code sessions ceka na cloveka.
const waitingBadge = el("button", {
  type: "button", className: "waiting-badge", hidden: true,
  on: { click: (e) => { e.stopPropagation(); showWaiting(); } },
});

function renderBar() {
  buddiesEl.replaceChildren();
  for (const buddy of activeBuddies()) {
    const rt = ensureRuntime(buddy);
    sizeCanvas(buddy, rt);
    rt.canvas.classList.toggle("selected", buddy.id === selectedId);
    buddiesEl.appendChild(rt.canvas);
    drawBuddy(buddy, rt);
  }
  buddiesEl.appendChild(waitingBadge);
  // Pocet buddy meni sirku listy, takze se musi prizpusobit i okno.
  applySize();
}

function selectBuddy(id) {
  const buddy = findBuddy(id);
  if (!buddy || !buddy.active) return;
  selectedId = id;
  renderBar();
  input.placeholder = t("placeholder.forBuddy", { name: buddy.name });
}

// --- Bublina ------------------------------------------------------------------
const bubble = document.getElementById("bubble");
const BUBBLE_LEAVE_MS = 3000; // jak dlouho bublina zustane po odjeti mysi
let bubbleTimer = null;
let bubbleBuddyId = null;     // buddy, jehoz historii otevre klik; null = na bublinu nejde kliknout
let bubbleSince = 0;
const SPEECH_HOLD_MS = 45000; // nejdele tak dlouho ceka bublina na docteni nahlas

function hideBubble() {
  clearTimeout(bubbleTimer);
  bubble.hidden = true;
  applySize();
  setTimeout(pumpReports, QUEUE_GAP_MS); // dalsi hlaseni z fronty
}

function hideBubbleIn(ms) {
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => {
    // Dokud se cte nahlas, bublina zustane.
    if (window.speechSynthesis?.speaking && Date.now() - bubbleSince < SPEECH_HOLD_MS) hideBubbleIn(500);
    else hideBubble();
  }, ms);
}

function bubbleHovered() { return !bubble.hidden && bubble.matches(":hover"); }

/** Ukaze bublinu. S buddyId jde na ni kliknout (otevre jeho historii); speech = text pro tlacitko cteni. */
function say(text, ms = 4000, buddyId = null, speech = "", action = null) {
  bubble.replaceChildren(
    ...(speech && canSpeak() ? [speakButton(speech, buddyId)] : []),
    typeof text === "string" ? document.createTextNode(text) : text,
    ...(action ? [el("button", {
      type: "button", className: "bubble-action", text: action.label,
      on: { click: (e) => { e.stopPropagation(); action.run(); } },
    })] : []),
  );
  bubble.scrollTop = 0;
  bubble.hidden = false;
  bubbleSince = Date.now();
  replyUntil = 0;
  bubbleBuddyId = buddyId;
  bubble.classList.toggle("clickable", buddyId !== null);
  bubble.title = buddyId !== null ? t("bubble.open") : "";
  applySize();
  // Pod kurzorem se neschova; odpocet spusti az odjeti mysi.
  if (bubbleHovered()) clearTimeout(bubbleTimer); else hideBubbleIn(ms);
}

bubble.addEventListener("mouseenter", () => clearTimeout(bubbleTimer));
bubble.addEventListener("mouseleave", () => {
  if (!bubble.hidden) hideBubbleIn(BUBBLE_LEAVE_MS);
});
bubble.addEventListener("click", () => {
  stopSpeaking();
  if (bubbleBuddyId === null || String(window.getSelection())) return; // oznacovani textu neni klik
  hideBubble();
  openHistory(bubbleBuddyId);
});

// --- Hlas ---------------------------------------------------------------------
// Cte hlasy vestavene ve Windows (speechSynthesis). Zadna AI, zadna sit.
const VOICE_KEY = "buddybay.voice";
const VOICE_MODES = ["off", "auto", "click"]; // vypnuto, cist hned, cist tlacitkem v bubline
const SPEAK_MAX = 300; // delsi text se utne, cely je v historii

function loadVoice() {
  let v = {};
  try { v = JSON.parse(storageGet(VOICE_KEY) ?? "{}") ?? {}; } catch (_) { /* vychozi */ }
  return {
    mode: VOICE_MODES.includes(v.mode) ? v.mode : "off",
    replies: v.replies === true,
    name: typeof v.name === "string" ? v.name : "",   // prazdne = podle jazyka aplikace
    volume: numOr(v.volume, 0, 1, 0.8),
    rate: numOr(v.rate, 0.6, 1.8, 1),
  };
}

let voiceCfg = loadVoice();

function saveVoice(change) {
  voiceCfg = { ...voiceCfg, ...change };
  storageSet(VOICE_KEY, JSON.stringify(voiceCfg));
  if (voiceCfg.mode === "off") stopSpeaking();
}

/** Jen mistni hlasy: vzdalene by posilaly text na internet. */
function localVoices() {
  return (window.speechSynthesis?.getVoices() ?? []).filter((v) => v.localService);
}

function pickVoice() {
  const voices = localVoices();
  return voices.find((v) => v.name === voiceCfg.name)
    ?? voices.find((v) => v.lang.toLowerCase().startsWith(lang)) ?? null;
}

/** Text pro cteni: bez kodu, odkazu, znacek a emoji. */
function speakable(text) {
  const clean = String(text)
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, t("voice.link"))
    .replace(/[*_`#>|]+/g, " ")
    .replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, "")
    .replace(/\s\/\s/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
  if (clean.length <= SPEAK_MAX) return clean;
  return clean.slice(0, SPEAK_MAX).replace(/\s+\S*$/, "");
}

function stopSpeaking() { window.speechSynthesis?.cancel(); }

function canSpeak() { return voiceCfg.mode !== "off" && pickVoice() !== null; }

/** Tlacitko v bubline: precte text, behem cteni ho zastavi. */
function speakButton(text, buddyId) {
  return el("button", {
    type: "button", className: "speak-btn", text: "🔊", title: t("voice.read"), "aria-label": t("voice.read"),
    on: { click: (e) => {
      e.stopPropagation(); // klik na bublinu by otevrel historii
      const reading = window.speechSynthesis.speaking;
      stopSpeaking();
      if (!reading) speak(text, findBuddy(buddyId));
    } },
  });
}

function markSpeaking(on) {
  const btn = bubble.querySelector(".speak-btn");
  if (btn) btn.textContent = on ? "⏹" : "🔊";
}

/** Precte text hlasem buddyho; vic textu se cte za sebou. */
function speak(text, buddy) {
  const voice = pickVoice();
  const clean = speakable(text);
  if (!voice || !clean) return false;
  const u = new SpeechSynthesisUtterance(clean);
  u.voice = voice;
  u.lang = voice.lang;
  u.volume = voiceCfg.volume;
  u.rate = voiceCfg.rate;
  u.pitch = buddy?.pitch ?? 1;
  u.addEventListener("start", () => markSpeaking(true));
  for (const ev of ["end", "error"]) u.addEventListener(ev, () => markSpeaking(false));
  window.speechSynthesis.speak(u);
  return true;
}

// Seznam hlasu se nacita az po startu.
window.speechSynthesis?.addEventListener("voiceschanged", () => { if (settingsOpen) renderSettings(); });
localVoices();

/** Ukazka hlasu; funguje i pred zapnutim. */
function testVoice(buddy) {
  stopSpeaking();
  speak(t("voice.sample", { name: buddy?.name ?? "BuddyBay" }), buddy);
}

/** Obsah sekce Hlas v nastaveni. */
function voiceSettings() {
  const modeSelect = el("select", {
    "aria-label": t("section.voice"),
    on: { change: (e) => { saveVoice({ mode: e.target.value }); renderSettings(); } },
  }, VOICE_MODES.map((m) => el("option", { value: m, text: t(`voice.mode.${m}`), selected: voiceCfg.mode === m })));
  const replies = el("label", { className: "check" }, [
    el("input", {
      type: "checkbox", checked: voiceCfg.replies, "aria-label": t("voice.replies"),
      on: { change: (e) => saveVoice({ replies: e.target.checked }) },
    }),
    el("span", { text: t("voice.replies") }),
  ]);
  const slider = (key, label, min, max) => {
    const value = el("span", { text: `${Math.round(voiceCfg[key] * 100)} %` });
    return el("div", { className: "settings-row-inline" }, [
      el("span", { className: "row-label", text: label }),
      el("input", {
        type: "range", min: String(min), max: String(max), step: "0.05", value: String(voiceCfg[key]), "aria-label": label,
        on: { input: (e) => {
          saveVoice({ [key]: Number(e.target.value) });
          value.textContent = `${Math.round(voiceCfg[key] * 100)} %`;
        } },
      }),
      value,
    ]);
  };
  const select = el("select", {
    "aria-label": t("voice.voice"),
    on: { change: (e) => { saveVoice({ name: e.target.value }); renderSettings(); } },
  }, [
    el("option", { value: "", text: t("voice.auto"), selected: !voiceCfg.name }),
    ...localVoices().map((v) => el("option", { value: v.name, text: v.name, selected: v.name === voiceCfg.name })),
  ]);
  const test = el("button", {
    type: "button", text: t("voice.test"), disabled: !pickVoice(),
    on: { click: () => testVoice(findBuddy(selectedId)) },
  });
  return [
    modeSelect,
    ...(voiceCfg.mode === "auto" ? [replies] : []),
    el("div", { className: "settings-row-inline" }, [select, test]),
    slider("volume", t("voice.volume"), 0, 1),
    slider("rate", t("voice.rate"), 0.6, 1.8),
    el("span", { className: "ts", text: pickVoice() ? t("voice.hint") : t("voice.missing") }),
  ];
}

// --- Chat (vysune se vedle buddy po kliku na nej) -----------------------------
const chatEl = document.getElementById("chat");
const chatLogEl = document.getElementById("chat-log");
const chatTitleEl = document.getElementById("chat-title");
const chatHistory = {};   // buddyId -> [{role, text}]; jen v pameti, do ulozeni se nedava
// Vodorovny dock je rozdeleny na dve okna: 1) pole pro text (vyjede z listy doprava),
// 2) terminal s historii zprav (tlacitko pod nastavenim). Svisly dock ma obe v jednom chatu.
let chatOpen = false;       // vodorovne: pole pro text; svisle: cely chat
let terminalOpen = false;   // jen vodorovne: samostatne okno s historii
let chatBuddyId = null;     // buddy, jehoz pole je otevrene; bez nej se historie bere z vybraneho
const terminalBtn = document.getElementById("terminal-btn");

function isVertical() {
  const side = currentSide();
  return side === "left" || side === "right";
}

// Pamet rozhovoru: jen dvojice dotaz a odpoved, ktere uz model videl. Hlaseni, prehled sessions
// ani chyby do ni nepatri. Plati do restartu, do Zacit znovu nebo do zmeny serveru.
const MEMORY_TURNS = 10;
const MEMORY_CHARS = 6000;       // vejde se i do vychoziho kontextu Ollamy
const MEMORY_ITEM_CHARS = 2000;
const chatMemory = {};           // buddyId -> { server, turns: [{ user, assistant }] }

function memoryOf(buddy) {
  const c = buddy.connection;
  const server = `${c.provider} ${c.baseUrl}`;
  if (chatMemory[buddy.id]?.server !== server) chatMemory[buddy.id] = { server, turns: [] };
  return chatMemory[buddy.id];
}

/** Posledni dvojice, ktere se vejdou do limitu, jako zpravy pro model. */
function memoryMessages(memory) {
  const out = [];
  let left = MEMORY_CHARS;
  for (const turn of memory.turns.slice(-MEMORY_TURNS).reverse()) {
    left -= turn.user.length + turn.assistant.length;
    if (left < 0) break;
    out.unshift({ role: "user", content: turn.user }, { role: "assistant", content: turn.assistant });
  }
  return out;
}

function remember(memory, user, assistant) {
  if (!assistant.trim()) return;
  memory.turns.push({ user: user.slice(0, MEMORY_ITEM_CHARS), assistant: assistant.slice(-MEMORY_ITEM_CHARS) });
  memory.turns = memory.turns.slice(-MEMORY_TURNS);
  newChatBtn.hidden = !canStartOver(logBuddyId());
}

function canStartOver(id) {
  return (chatMemory[id]?.turns.length ?? 0) > 0 || (waitingPrompts[id]?.length ?? 0) > 0;
}

/** Buddy zapomene rozhovor a zahodi cekajici zpravy; vypis v historii zustane, jen se oddeli carou. */
function newChat(id = logBuddyId()) {
  if (!canStartOver(id)) return;
  waitingPrompts[id]?.splice(0);
  delete chatMemory[id]; // odpoved, ktera jeste bezi, se zapise do stareho objektu a zmizi s nim
  pushChat(id, "divider", t("chat.newDone"));
  renderChat();
}

const newChatBtn = document.getElementById("chat-new");
newChatBtn.addEventListener("click", () => newChat());

function logBuddyId() { return chatBuddyId ?? selectedId; }

// Filtr historie: rozhovor s modelem, hlaseni ze sessions a ostatni oznameni (Windows, jine programy).
const FILTER_KEY = "buddybay.chatFilter";
const FILTERS = ["all", "chat", "sessions", "notice"];
const chatFilterEl = document.getElementById("chat-filter");
let chatFilter = FILTERS.includes(storageGet(FILTER_KEY)) ? storageGet(FILTER_KEY) : "all";

function reportKind(source) { return String(source || "").startsWith("claude-") ? "sessions" : "notice"; }

function kindOf(m) {
  if (m.kind) return m.kind;
  if (m.role !== "report") return "chat";
  // Hlaseni ulozena starsi verzi druh nemaji, pozna se podle vety z claude-hook.mjs.
  return /: (hotovo|čeká na |potřebuje tě|done|waiting|needs)/.test(m.text) ? "sessions" : "notice";
}

function setChatFilter(next) {
  chatFilter = next;
  storageSet(FILTER_KEY, next);
  renderChat();
}

/** Aby nova zprava nezustala schovana za filtrem. */
function showKind(kind) {
  if (chatFilter !== "all" && chatFilter !== kind) setChatFilter("all");
}

function renderChat() {
  const id = logBuddyId();
  const buddy = findBuddy(id);
  chatTitleEl.textContent = buddy ? buddy.name : "";
  newChatBtn.hidden = !canStartOver(id);
  chatFilterEl.replaceChildren(...FILTERS.map((f) => el("button", {
    type: "button", className: f === chatFilter ? "active" : "", text: t(`filter.${f}`),
    "aria-pressed": String(f === chatFilter), on: { click: () => setChatFilter(f) },
  })));
  const shown = (kind) => chatFilter === "all" || chatFilter === kind;
  const items = (chatHistory[id] ?? []).filter((m) => shown(kindOf(m)));
  const queued = shown("chat") ? waitingPrompts[id] ?? [] : [];
  if (items.length + queued.length === 0) {
    chatLogEl.replaceChildren(el("div", { className: "msg divider", text: t("filter.empty") }));
    return;
  }
  chatLogEl.replaceChildren(...items.map((m) => el("div", { className: `msg ${m.role}` }, [
    ...(m.ts ? [el("span", { className: "msg-time", text: timeLabel(m.ts) })] : []),
    ...(m.open ? [openButton(m.open)] : []),
    m.sessions ? sessionsTable(m.sessions) : document.createTextNode(m.text),
  ])), ...queued.map((text) => el("div", { className: "msg user queued" }, [
    el("span", { className: "msg-time", text: t("chat.queued") }),
    document.createTextNode(text),
  ])));
  chatLogEl.scrollTop = chatLogEl.scrollHeight;
}

/** Promitne stav (pole pro text, terminal) do DOM; panel s historii je videt podle umisteni. */
function syncChat() {
  chatEl.hidden = !(isVertical() ? chatOpen : terminalOpen);
  island.classList.toggle("chat-open", chatOpen);
  island.classList.toggle("terminal-open", terminalOpen);
  terminalBtn.classList.toggle("active", terminalOpen);
  if (!chatEl.hidden) renderChat();
}

function pushChat(id, role, text, ts = null, extra = {}) {
  const time = ts ?? Date.now();
  (chatHistory[id] ??= []).push({ role, text, ts: time, ...extra });
  if (role === "report") saveReport(id, text, time, extra);
  if (!chatEl.hidden && logBuddyId() === id) renderChat();
}

/** Cas zpravy: dnes jen HH:MM, jinak den.mesic. HH:MM. */
function timeLabel(ts) {
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, "0");
  const hm = `${p(d.getHours())}:${p(d.getMinutes())}`;
  const today = new Date();
  const sameDay = d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth() && d.getDate() === today.getDate();
  return sameDay ? hm : `${p(d.getDate())}.${p(d.getMonth() + 1)}. ${hm}`;
}

// --- Hlaseni od agenta (inbox) ---------------------------------------------------
// Aplikace cte JSON soubory z %APPDATA%\BuddyBay\inbox (viz docs\inbox.md).
// Hlaseni se ulozi do historie buddyho (persistentne) a buddy ho ukaze v bublině.
const REPORTS_KEY = "buddybay.reports";
const SEEN_KEY = "buddybay.inboxSeen";
const INBOX_POLL_MS = 2000;
const REPORT_MS = 12000;   // jak dlouho je hlaseni v bubline
const REPORTS_MAX = 200;
const SEEN_MAX = 300;

function loadList(key) {
  try { return JSON.parse(storageGet(key) ?? "[]") ?? []; } catch (_) { return []; }
}

function saveReport(buddyId, text, ts, { kind, open }) {
  const list = loadList(REPORTS_KEY);
  list.push({ buddyId, text, ts, kind, open });
  storageSet(REPORTS_KEY, JSON.stringify(list.slice(-REPORTS_MAX)));
}

/** Pri startu nacte ulozena hlaseni do historie chatu. */
function loadReportsIntoChat() {
  for (const r of loadList(REPORTS_KEY)) {
    (chatHistory[r.buddyId] ??= []).push({ role: "report", text: r.text, ts: r.ts, kind: r.kind, open: r.open });
  }
}

function findBuddyByName(name) {
  const n = String(name || "").trim().toLowerCase();
  if (!n) return null;
  return buddies.find((b) => b.name.trim().toLowerCase() === n) ?? null;
}

// --- Otevreni session v aplikaci Claude ----------------------------------------
function openSession(id) {
  stopSpeaking();
  hideBubble();
  invoke?.("open_session", { id }).catch((err) => say(t("open.failed", { error: err }), 6000));
}

function openButton(id) {
  return el("button", {
    type: "button", className: "open-btn", text: "↗", title: t("open.session"), "aria-label": t("open.session"),
    on: { click: (e) => { e.stopPropagation(); openSession(id); } },
  });
}

/** Nadpis a radky hlaseni; radek se znamou session ma tlacitko pro otevreni. */
function reportRows(head, items, max) {
  const cut = (s) => ([...s].length > 110 ? `${[...s].slice(0, 109).join("")}…` : s);
  return el("div", { className: "report-rows" }, [
    el("div", { text: head }),
    ...items.slice(0, max).map((r) => el("div", { className: "report-row" }, [
      el("span", { text: `• ${cut(r.text)}` }), ...(r.open ? [openButton(r.open)] : []),
    ])),
    ...(items.length > max ? [el("div", { text: t("summary.more", { count: items.length - max }) })] : []),
  ]);
}

// --- Pravidla pro projekty -----------------------------------------------------
// Projekt = jmeno slozky, ve ktere session bezi. Bez pravidla plati obecne nastaveni.
const PROJECTS_KEY = "buddybay.projects";       // naposledy videne projekty
const RULES_KEY = "buddybay.projectRules";      // { projekt: pravidlo }
const PROJECT_RULES = ["default", "read", "show", "history"];
const PROJECTS_MAX = 30;
const projectRulesEl = el("div", { className: "project-rules" });

function projectRules() {
  try { return JSON.parse(storageGet(RULES_KEY) ?? "{}") ?? {}; } catch (_) { return {}; }
}

function ruleOf(project) {
  const rules = projectRules();
  return project && Object.hasOwn(rules, project) ? rules[project] : "default";
}

function setProjectRule(project, rule) {
  const rules = projectRules();
  if (rule === "default") delete rules[project]; else rules[project] = rule;
  storageSet(RULES_KEY, JSON.stringify(rules));
  pollWaiting();
}

function rememberProjects(names) {
  const known = loadList(PROJECTS_KEY);
  const fresh = [...new Set(names)].filter((n) => n && !known.includes(n));
  if (!fresh.length) return;
  storageSet(PROJECTS_KEY, JSON.stringify([...fresh, ...known].slice(0, PROJECTS_MAX)));
  if (settingsOpen) renderProjectRules();
}

/** Cte se hlaseni samo? Vypnuty hlas plati vzdy. */
function readsAloud(project) {
  const rule = ruleOf(project);
  if (voiceCfg.mode === "off" || rule === "show") return false;
  return voiceCfg.mode === "auto" || rule === "read";
}

function renderProjectRules() {
  const names = [...new Set([...Object.keys(projectRules()), ...loadList(PROJECTS_KEY)])];
  names.sort((a, b) => a.localeCompare(b));
  projectRulesEl.replaceChildren(...(names.length ? names.map((name) => el("label", { className: "settings-row-inline" }, [
    el("span", { className: "project-name", text: name, title: name }),
    el("select", { "aria-label": name, on: { change: (e) => setProjectRule(name, e.target.value) } },
      PROJECT_RULES.map((r) => el("option", { value: r, text: t(`rule.${r}`), selected: ruleOf(name) === r }))),
  ])) : [el("span", { className: "ts", text: t("rule.none") })]));
}

/** Projekty z poslednich dvou dnu, aby bylo co nastavit i pred prvnim hlasenim. */
async function loadProjects() {
  if (!invoke) return;
  try { rememberProjects((await invoke("claude_sessions")).map((s) => s.project)); } catch (_) { /* bez seznamu */ }
}

function showReport(buddy, m) {
  const mood = PETS[buddy.petId].states[m.mood] ? m.mood : "waving";
  revealIsland();
  setPetState(mood, buddy.id);
  if (m.update) say(`${buddy.name}: ${m.text}`, REPORT_MS * 2, null, m.text, { label: t("update.install"), run: installUpdate });
  else say(`${buddy.name}: ${m.text}`, REPORT_MS, buddy.id, m.text, m.open ? { label: t("open.session"), run: () => openSession(m.open) } : null);
  if (readsAloud(m.project)) speak(m.text, buddy);
  setTimeout(() => setPetState("idle", buddy.id), 8000);
}

// Hlaseni cekaji ve fronte, az zmizi predchozi bublina. V tichem rezimu (Nerusit nebo
// aplikace na celou obrazovku) se jen sbiraji a potom je buddy shrne.
const DND_KEY = "buddybay.dnd";
const FULLSCREEN_KEY = "buddybay.quietFullscreen";
const CALM_MS = 10000;     // klid jeste chvili po konci celoobrazovkove aplikace
const QUEUE_GAP_MS = 400;
const SUMMARY_FROM = 4;    // tolik cekajicich hlaseni se uz ukaze najednou
const SUMMARY_ROWS = 5;
const WAITING_ROWS = 8;
let reportQueue = [];      // [{ buddyId, text, mood, source, waiting }]
let missed = [];
let quiet = false;
let lastBusy = -Infinity;

function dndOn() { return storageGet(DND_KEY) === "1"; }
function quietFullscreen() { return storageGet(FULLSCREEN_KEY) !== "0"; }

function setDnd(on) {
  storageSet(DND_KEY, on ? "1" : "0");
  island.classList.toggle("dnd", on);
  if (on) { quiet = true; stopSpeaking(); }
  if (settingsOpen) renderSettings();
}

async function updateQuiet() {
  let busy = false;
  if (quietFullscreen()) {
    try { busy = await invoke("user_busy") === true; } catch (_) { /* neznamy stav = nerusit neni duvod */ }
  }
  if (busy) lastBusy = Date.now();
  quiet = dndOn() || (quietFullscreen() && Date.now() - lastBusy < CALM_MS);
}

/** Prida hlaseni; starsi ze stejneho zdroje (session) uz neplati. */
function addReport(list, item) {
  const i = item.source ? list.findIndex((r) => r.source === item.source) : -1;
  if (i >= 0) list.splice(i, 1);
  list.push(item);
}

function showSummary(items) {
  const sorted = [...items].sort((a, b) => Number(b.waiting) - Number(a.waiting));
  const waiting = items.filter((r) => r.waiting).length;
  const same = items.every((r) => r.buddyId === items[0].buddyId);
  const buddy = (same ? findBuddy(items[0].buddyId) : findBuddy(selectedId)) ?? activeBuddies()[0];
  if (!buddy) return;
  const head = t(waiting ? "summary.headWaiting" : "summary.head", { count: items.length, waiting });
  // Nahlas jen pocet a to, co ceka na cloveka.
  const aloud = sorted.filter((r) => readsAloud(r.project));
  const speech = [head, ...sorted.filter((r) => r.waiting && ruleOf(r.project) !== "show").map((r) => r.text)].join(" ");
  revealIsland();
  setPetState("waving", buddy.id);
  say(reportRows(head, sorted, SUMMARY_ROWS), REPORT_MS * 2, buddy.id, speech);
  if (aloud.length) speak([head, ...aloud.filter((r) => r.waiting).map((r) => r.text)].join(" "), buddy);
  setTimeout(() => setPetState("idle", buddy.id), 8000);
}

/** Ukaze dalsi hlaseni, kdyz neni videt zadna bublina a neni ticho. */
function pumpReports() {
  if (quiet) {
    for (const r of reportQueue.splice(0)) addReport(missed, r);
    return;
  }
  if (!bubble.hidden) return;
  const items = missed.length ? missed.splice(0)
    : reportQueue.splice(0, reportQueue.length >= SUMMARY_FROM ? reportQueue.length : 1);
  if (items.length > 1) { showSummary(items); return; }
  const buddy = items.length ? findBuddy(items[0].buddyId) : null;
  if (buddy) showReport(buddy, items[0]);
}

async function pollInbox() {
  if (!invoke) return;
  let msgs;
  try { msgs = await invoke("take_inbox"); } catch (_) { return; }
  if (!Array.isArray(msgs)) return;
  if (msgs.length + missed.length + reportQueue.length === 0) return;
  await updateQuiet();
  const seen = loadList(SEEN_KEY);
  const seenSet = new Set(seen);
  for (const m of msgs) {
    if (seenSet.has(m.id)) continue;
    seenSet.add(m.id);
    seen.push(m.id);
    const buddy = findBuddyByName(m.buddy) ?? activeBuddies()[0] ?? null;
    if (!buddy) continue;
    pushChat(buddy.id, "report", m.text, m.ts, { kind: reportKind(m.source), open: m.open });
    if (m.project) rememberProjects([m.project]);
    if (ruleOf(m.project) === "history") continue;
    addReport(reportQueue, { buddyId: buddy.id, project: m.project, open: m.open, text: m.text, mood: m.mood, source: m.source, waiting: m.waiting === true });
    // Okno bez fokusu (schovane, v jinem okne): ukaz i Windows toast.
    if (!quiet && !document.hasFocus() && !m.silent) {
      invoke("notify_report", { title: buddy.name, body: m.text.slice(0, 200) }).catch(() => {});
    }
  }
  if (msgs.length) storageSet(SEEN_KEY, JSON.stringify(seen.slice(-SEEN_MAX)));
  pumpReports();
}

// --- Cislo cekajicich sessions -----------------------------------------------
let waitingList = [];      // [{ id, text, ts }]

async function pollWaiting() {
  if (!invoke) return;
  try { waitingList = (await invoke("waiting_sessions")) ?? []; } catch (_) { return; }
  waitingList = waitingList.filter((w) => ruleOf(w.project) !== "history");
  const count = waitingList.length;
  waitingBadge.hidden = count === 0;
  waitingBadge.textContent = count > 9 ? "9+" : String(count);
  waitingBadge.title = t("waiting.title", { count });
  waitingBadge.setAttribute("aria-label", waitingBadge.title);
  island.classList.toggle("waiting", count > 0);
}

function showWaiting() {
  if (!waitingList.length) return;
  stopSpeaking();
  say(reportRows(t("waiting.title", { count: waitingList.length }), waitingList, WAITING_ROWS), 20000, null, "", {
    label: t("waiting.clear"),
    run: async () => {
      try { await invoke("clear_waiting"); } catch (_) { /* cislo zustane */ }
      hideBubble();
      pollWaiting();
    },
  });
}

// --- Hlidani velkych sessions -------------------------------------------------
// Upozorni jen na session, ve ktere se prave pracuje, a znovu az po dalsich BIG_STEP radcich.
const BIG_NOTIFY_KEY = "buddybay.bigSessions";
const BIG_WARNED_KEY = "buddybay.bigWarned";   // [[id, radku pri upozorneni]]
const BIG_EVERY_MS = 10 * 60 * 1000;
const BIG_START_MS = 60 * 1000;
const BIG_ACTIVE_MS = 30 * 60 * 1000;
const BIG_STEP = 3000;
const BIG_REMEMBER = 100;

function bigNotifyOn() { return storageGet(BIG_NOTIFY_KEY) !== "0"; }

async function checkBigSessions() {
  const buddy = activeBuddies()[0];
  if (!invoke || !buddy || !bigNotifyOn()) return;
  let list;
  try { list = await invoke("claude_sessions"); } catch (_) { return; }
  const warned = new Map(loadList(BIG_WARNED_KEY));
  let changed = false;
  for (const s of list ?? []) {
    if (!s.rotate || Date.now() - s.modified > BIG_ACTIVE_MS) continue;
    if (warned.has(s.id) && s.lines < warned.get(s.id) + BIG_STEP) continue;
    warned.delete(s.id); // na konec, aby se pri orezani zapominaly nejstarsi
    warned.set(s.id, s.lines);
    changed = true;
    const name = [s.project, s.title || s.id.slice(0, 8)].filter(Boolean).join(" / ");
    const text = t("big.report", { name, context: shortCount(s.context) });
    pushChat(buddy.id, "report", text, null, { kind: "sessions" });
    if (ruleOf(s.project) === "history") continue;
    addReport(reportQueue, { buddyId: buddy.id, project: s.project, text, mood: "surprised", source: `big-${s.id}`, waiting: false });
  }
  if (changed) storageSet(BIG_WARNED_KEY, JSON.stringify([...warned].slice(-BIG_REMEMBER)));
}

function startBigSessions() {
  setTimeout(checkBigSessions, BIG_START_MS);
  setInterval(checkBigSessions, BIG_EVERY_MS);
}

// --- Upozorneni na novou verzi ------------------------------------------------
// Jednou denne se zepta GitHubu. Nic neinstaluje, dokud uzivatel neklikne.
const UPDATE_NOTIFY_KEY = "buddybay.updateNotify";
const UPDATE_LAST_KEY = "buddybay.updateLast";
const UPDATE_EVERY_MS = 24 * 60 * 60 * 1000;
const UPDATE_RETRY_MS = 60 * 60 * 1000;   // jak casto se overi, jestli uz den uplynul
const UPDATE_START_MS = 20 * 1000;
let newVersion = "";       // nalezena verze; je i v nabidce na pravy klik

function updateNotifyOn() { return storageGet(UPDATE_NOTIFY_KEY) !== "0"; }

async function checkForUpdate() {
  const since = Date.now() - (Number(storageGet(UPDATE_LAST_KEY)) || 0);
  if (!invoke || !updateNotifyOn() || (since >= 0 && since < UPDATE_EVERY_MS)) return;
  let found;
  try { found = await invoke("find_update"); } catch (_) { return; } // bez internetu: zkusi za hodinu
  storageSet(UPDATE_LAST_KEY, String(Date.now()));
  if (!found?.version) return;
  newVersion = found.version;
  const buddy = activeBuddies()[0];
  if (!buddy) return;
  const notes = String(found.notes || "").trim();
  const text = [t("update.available", { version: newVersion }), [...notes].slice(0, 300).join("")].filter(Boolean).join(" ");
  // Pres frontu, aby platil i tichy rezim.
  addReport(reportQueue, { buddyId: buddy.id, text, mood: "happy", source: "buddybay-update", waiting: false, update: true });
}

async function installUpdate() {
  stopSpeaking();
  say(t("update.installing"), 120000);
  try {
    say(await invoke("check_update"), 6000);
  } catch (err) {
    say(t("update.failed", { error: err }), 8000);
  }
}

function startUpdateCheck() {
  // Po restartu do nove verze nebo pri startu pocitace se zepta znovu, az uplyne den.
  setTimeout(checkForUpdate, UPDATE_START_MS);
  setInterval(checkForUpdate, UPDATE_RETRY_MS);
}

function startInbox() {
  loadReportsIntoChat();
  pollInbox();
  setInterval(pollInbox, INBOX_POLL_MS);
  pollWaiting();
  setInterval(pollWaiting, INBOX_POLL_MS);
}

function openChat(id) {
  const buddy = findBuddy(id);
  if (!buddy) return;
  chatOpen = true;
  chatBuddyId = id;
  if (settingsOpen) { settingsOpen = false; settingsEl.hidden = true; }
  setCollapsed(false);
  syncChat();
  applySize();
  requestAnimationFrame(() => input.focus());
}

function closeChat() {
  chatOpen = false;
  chatBuddyId = null;
  syncChat();
  applySize();
}

function toggleTerminal() {
  terminalOpen = !terminalOpen;
  if (terminalOpen) {
    if (settingsOpen) { settingsOpen = false; settingsEl.hidden = true; }
    setCollapsed(false);
  }
  syncChat();
  applySize();
}

/** Otevre historii zprav buddyho (vodorovne terminal, svisle cely chat). */
function openHistory(id) {
  selectBuddy(id);
  const last = chatHistory[id]?.at(-1);
  if (last) showKind(kindOf(last));
  if (isVertical()) { openChat(id); return; }
  if (chatOpen && chatBuddyId !== id) openChat(id);
  if (terminalOpen) renderChat(); else toggleTerminal();
}

/** Klik na buddy otevre pole pro text; druhy klik na stejneho buddy ho zavre. */
function onBuddyClick(id) {
  if (chatOpen && chatBuddyId === id) { closeChat(); return; }
  selectBuddy(id);
  openChat(id);
}

// Krizek v hlavicce: svisle zavira cely chat, vodorovne jen terminal.
document.getElementById("chat-close").addEventListener("click", () => (isVertical() ? closeChat() : toggleTerminal()));
terminalBtn.addEventListener("click", toggleTerminal);

// --- Prehled Claude Code sessions ----------------------------------------------
// Cisla pocita Rust z prepisu na disku, model se nevola (zadne tokeny).
const SESSIONS_SHOWN = 8;

/** Prikaz /sessions, nebo kratka otazka na stav sessions. */
function isSessionsQuery(text) {
  if (/^\/sessions?$/i.test(text)) return true;
  return text.length <= 80 && /\bsession/i.test(text)
    && /kolik|velk|kontext|token|rotov|přehled|jsou na tom|how (big|large|many|are)|context|rotat|overview/i.test(text);
}

function shortCount(n) {
  if (n >= 1e6) return `${(n / 1e6).toFixed(n < 1e7 ? 1 : 0)}M`;
  return n >= 1000 ? `${Math.round(n / 1000)}k` : String(n);
}

/** Tabulka sessions do bubliny i do historie. */
function sessionsTable(list) {
  const big = list.filter((s) => s.rotate).length;
  const cell = (n, className = "") => el("span", { className: `num ${className}`, text: shortCount(n) });
  const rows = list.slice(0, SESSIONS_SHOWN).flatMap((s) => {
    const title = s.title || s.id.slice(0, 8);
    return [
      el("div", { className: "sess-name", title: [s.project, title].filter(Boolean).join(" / ") }, [
        el("b", { text: title }),
        el("small", {}, [
          ...(s.rotate ? [el("span", { className: "sess-rotate", text: t("sessions.rotate") })] : []),
          document.createTextNode([s.project, s.modified ? timeLabel(s.modified) : ""].filter(Boolean).join(" · ")),
        ]),
      ]),
      cell(s.context, s.rotate ? "hot" : ""), cell(s.cacheRead), cell(s.output),
    ];
  });
  const more = list.length - SESSIONS_SHOWN;
  return el("div", { className: "sess" }, [
    el("div", { className: "sess-head", text: t("sessions.head", { count: list.length, big }) }),
    el("div", { className: "sess-grid" }, [
      ...["name", "context", "read", "out"].map((c) => el("span", { className: "sess-col", text: t(`sessions.col.${c}`) })),
      ...rows,
    ]),
    ...(more > 0 ? [el("div", { className: "sess-head", text: t("summary.more", { count: more }) })] : []),
  ]);
}

async function showSessions(id = selectedId) {
  const buddy = findBuddy(id);
  if (!buddy) return;
  if (!invoke) { say(t("chat.noRuntime"), 6000); return; }
  setPetState("running", buddy.id);
  say(t("sessions.counting"), 120000);
  let text, sessions = null, role = "agent", mood = "waving";
  try {
    const list = await invoke("claude_sessions");
    if (list.length) sessions = list;
    text = t("sessions.none");
  } catch (err) {
    text = t("chat.error", { name: buddy.name, error: err });
    role = "error";
    mood = "failed";
  }
  setPetState(mood, buddy.id);
  revealIsland();
  say(sessions ? sessionsTable(sessions) : text, 20000, buddy.id);
  pushChat(buddy.id, role, text, null, { kind: "sessions", sessions });
  setTimeout(() => setPetState("idle", buddy.id), 6000);
}

// --- Vstup a volani agenta ---------------------------------------------------
const form = document.getElementById("prompt");
const input = document.getElementById("prompt-input");
const invoke = window.__TAURI__?.core?.invoke ?? null;

// Zpravy odchazeji po jedne pro kazdeho buddy, aby dalsi uz znala predchozi odpoved.
const waitingPrompts = {};       // buddyId -> [text]; ukazuji se dole v historii jako cekajici
const busyBuddies = new Set();
let replyUntil = 0;              // do kdy ma na precteni narok odpoved, ktera je prave v bubline

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = input.value.trim();
  const buddy = findBuddy(selectedId);
  if (!text || !buddy) return;
  input.value = "";
  if (isSessionsQuery(text)) {
    showKind("sessions");
    pushChat(buddy.id, "user", text, null, { kind: "sessions" });
    showSessions(buddy.id);
    return;
  }
  showKind("chat");

  if (!invoke) {
    pushChat(buddy.id, "user", text);
    setPetState("failed", buddy.id);
    say(t("chat.noRuntime"), 6000);
    return;
  }
  (waitingPrompts[buddy.id] ??= []).push(text);
  if (busyBuddies.has(buddy.id)) renderChat(); else runPrompts(buddy.id);
});

async function runPrompts(id) {
  busyBuddies.add(id);
  try {
    let first = true;
    while (waitingPrompts[id]?.length) {
      const buddy = findBuddy(id);
      if (!buddy) break; // buddy byl mezitim smazan
      await askBuddy(buddy, waitingPrompts[id].shift(), first);
      first = false;
    }
  } finally {
    delete waitingPrompts[id];
    busyBuddies.delete(id);
  }
}

function idleLater(id, ms) {
  setTimeout(() => { if (!busyBuddies.has(id)) setPetState("idle", id); }, ms);
}

/** Pocka, az jde precist predchozi odpoved (i nahlas); zavreni bubliny cekani ukonci. */
async function replyRead() {
  const limit = Date.now() + SPEECH_HOLD_MS;
  while (!bubble.hidden && replyUntil && Date.now() < limit
    && (Date.now() < replyUntil || bubbleHovered() || window.speechSynthesis?.speaking)) {
    await new Promise((done) => setTimeout(done, 200));
  }
}

async function askBuddy(buddy, text, first) {
  pushChat(buddy.id, "user", text);
  setPetState("running", buddy.id);
  // Zprava z fronty nesmi "premyslim" prepsat odpoved, kterou clovek jeste cte.
  if (first || bubble.hidden) say(t("chat.thinking", { name: buddy.name }), 60000);
  try {
    const memory = memoryOf(buddy);
    const res = await invoke("ask_agent", { prompt: text, history: memoryMessages(memory), config: buddy.connection });
    const raw = res.text;
    remember(memory, text, raw); // i se znackou nalady, aby ji model psal dal
    recordUsage(buddy.id, res.inputTokens, res.outputTokens);
    // Model na konci vrati znacku nalady [nalada:X]; ta se vytahne a zbytek je text.
    const m = raw.match(/\[nalada:\s*([a-z]+)\s*\]\s*$/i);
    const reply = raw.replace(/\s*\[nalada:[^\]]*\]\s*$/i, "").trim();
    const mood = m ? m[1].toLowerCase() : null;
    const known = mood && PETS[buddy.petId].states[mood] ? mood : "waving";
    pushChat(buddy.id, "agent", reply);
    await replyRead();
    if (PETS[buddy.petId].states.fire) {
      // Nejdriv plivnuti, potom pozice podle nalady.
      breatheFire(buddy.id, 0, true);
      setTimeout(() => setPetState(known, buddy.id), fireCycleMs(buddy.petId));
    } else {
      setPetState(known, buddy.id);
      breatheFire(buddy.id, 1400, false);
    }
    revealIsland();
    say(t("chat.reply", { name: buddy.name, text: reply }), 15000, buddy.id, reply);
    replyUntil = Date.now() + Math.min(15000, 2000 + reply.length * 50);
    if (voiceCfg.mode === "auto" && voiceCfg.replies && !dndOn()) speak(reply, buddy);
    idleLater(buddy.id, 6000);
  } catch (err) {
    pushChat(buddy.id, "error", String(err));
    await replyRead();
    setPetState("failed", buddy.id);
    revealIsland();
    say(t("chat.error", { name: buddy.name, error: err }), 8000, buddy.id);
    idleLater(buddy.id, 3000);
  }
}

// --- Skiny -------------------------------------------------------------------
function setSkin(name) {
  const skin = SKINS.includes(name) ? name : SKINS[0];
  document.documentElement.dataset.skin = skin;
  storageSet(SKIN_KEY, skin);
  return skin;
}

function currentSkin() {
  return document.documentElement.dataset.skin || SKINS[0];
}

function cycleSkin() {
  const i = SKINS.indexOf(currentSkin());
  return setSkin(SKINS[(i + 1) % SKINS.length]);
}

const savedSkin = storageGet(SKIN_KEY);
if (savedSkin) setSkin(savedSkin);

// Motiv Windows (svetly/tmavy rezim a barva zvyrazneni) pro skin "windows".
async function applySystemTheme() {
  if (!invoke) return;
  try {
    const theme = await invoke("get_system_theme");
    const root = document.documentElement.style;
    root.setProperty("--sys-accent", theme.accent);
    root.setProperty("--sys-bg", theme.dark ? "rgba(32, 32, 32, 0.94)" : "rgba(243, 243, 243, 0.96)");
    root.setProperty("--sys-text", theme.dark ? "#ffffff" : "#1a1a1a");
    root.setProperty("--sys-muted", theme.dark ? "#a0a0a0" : "#5f5f5f");
    root.setProperty("--sys-border", theme.dark ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.08)");
  } catch (_) { /* bez motivu zustane vychozi */ }
}

// --- Poskytovatel konkretniho buddy ------------------------------------------
function setProvider(buddyId, name) {
  const buddy = findBuddy(buddyId);
  if (!buddy) return null;
  const provider = PROVIDERS.includes(name) ? name : PROVIDERS[0];
  // Zmena poskytovatele nastavi jeho vychozi adresu a model; ostatni hodnoty zachova.
  buddy.connection = { ...buddy.connection, ...PROVIDER_DEFAULTS[provider], provider };
  saveBuddies();
  say(t("provider.changed", { name: buddy.name, provider: providerLabel(provider) }), 2500);
  return provider;
}

// --- Automaticke skryvani a velikost ostrovu ---------------------------------
const BUDDY_ONLY_KEY = "buddybay.buddyOnly";

/** Rezim, ve kterem je videt jen buddy: bez listy, tlacitek a oken, ovladani pres pravy klik. */
function buddyOnly() {
  return storageGet(BUDDY_ONLY_KEY) === "1";
}

function autoHidePref() {
  return storageGet(AUTO_HIDE_KEY) !== "0";
}

// Automaticke skryvani plati i v rezimu jen buddy (buddy se schova na uchyt).
function autoHide() {
  return autoHidePref();
}

function uiScale() {
  const v = Number(storageGet(UI_SCALE_KEY));
  return Number.isFinite(v) && v >= 0.8 && v <= 1.4 ? v : UI_SCALE_DEFAULT;
}

function applyUiScale(v) {
  document.documentElement.style.setProperty("--ui-scale", String(v));
  storageSet(UI_SCALE_KEY, String(v));
  applySize();
}

// --- Demo animaci (kazdy buddy hraje svuj seznam stavu) ----------------------
const DEMO_STEP_MS = 2400;
let demoTimer = null;
let demoStepCount = 0;

function demoTick() {
  const active = activeBuddies();
  if (active.length === 0) return;
  const labels = [];
  for (const buddy of active) {
    const names = Object.keys(PETS[buddy.petId].states);
    const state = names[demoStepCount % names.length];
    setPetState(state, buddy.id);
    labels.push(t("demo.label", { name: buddy.name, state }));
  }
  demoStepCount += 1;
  say(t("demo.line", { labels: labels.join(" · ") }), DEMO_STEP_MS);
}

function toggleDemo() {
  if (demoTimer) {
    clearInterval(demoTimer);
    demoTimer = null;
    for (const buddy of activeBuddies()) setPetState("idle", buddy.id);
    say(t("demo.stopped"), 1500);
  } else {
    demoStepCount = 0;
    demoTick();
    demoTimer = setInterval(demoTick, DEMO_STEP_MS);
  }
  renderSettings();
}

// --- Ukonceni a spousteni s Windows ------------------------------------------
let autostartOn = false;
const shortcutOn = { desktop: false, startmenu: false };

// Cteni Windows notifikaci (nastaveni se uklada v Rustu do %APPDATA%\BuddyBay\notify.json).
let notifyCfg = { enabled: false, apps: [] };
let appVersion = "";

async function saveNotify(next) {
  if (!invoke) { say(t("notify.noRuntime"), 3000); return false; }
  try {
    notifyCfg = await invoke("set_notify_config", { config: next });
    return true;
  } catch (err) {
    say(String(err), 4000);
    return false;
  }
}

async function refreshAutostart() {
  if (!invoke) return;
  try {
    autostartOn = await invoke("get_autostart");
    shortcutOn.desktop = await invoke("get_shortcut", { kind: "desktop" });
    shortcutOn.startmenu = await invoke("get_shortcut", { kind: "startmenu" });
    notifyCfg = await invoke("get_notify_config");
    appVersion = await invoke("app_version");
    if (settingsOpen) renderSettings();
  } catch (_) { /* bez zapisu zustane vypnuto */ }
}

function quitApp() {
  if (invoke) {
    invoke("quit_app").catch(() => window.close());
  } else {
    window.close();
  }
}

// --- Nastaveni (panel) -------------------------------------------------------
const settingsBtn = document.getElementById("settings-btn");
const settingsEl = document.getElementById("settings");
let settingsOpen = false;

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === "text") node.textContent = value;
    else if (key === "on") for (const [ev, fn] of Object.entries(value)) node.addEventListener(ev, fn);
    else if (key in node) node[key] = value;
    else node.setAttribute(key, value);
  }
  for (const child of children) node.appendChild(child);
  return node;
}

function section(title, ...content) {
  return el("div", { className: "settings-section" }, [el("label", { text: title }), ...content]);
}

// Nactene seznamy modelu podle buddy (jen v pameti, neuklada se).
const modelCache = {};

function buddyCard(b) {
  const activeBox = el("input", {
    type: "checkbox", checked: b.active, title: t("buddy.active"), "aria-label": t("buddy.active"),
    on: { change: (e) => {
      b.active = e.target.checked;
      if (!b.active && selectedId === b.id) selectedId = activeBuddies()[0]?.id ?? null;
      if (!selectedId && activeBuddies().length) selectedId = activeBuddies()[0].id;
      saveBuddies(); renderBar(); renderSettings();
    } },
  });
  const nameInput = el("input", {
    type: "text", value: b.name, maxLength: 24, "aria-label": t("buddy.name"),
    on: { change: (e) => { b.name = e.target.value.trim().slice(0, 24) || b.name; saveBuddies(); renderBar(); renderSettings(); } },
  });
  const petSelect = el("select", {
    "aria-label": t("buddy.petAria"),
    on: { change: (e) => { b.petId = e.target.value; saveBuddies(); renderBar(); } },
  }, Object.entries(PETS).map(([id, p]) => el("option", { value: id, text: p.name, selected: b.petId === id })));
  const removeBtn = el("button", {
    type: "button", text: t("buddy.delete"), disabled: buddies.length <= 1,
    on: { click: () => {
      buddies = buddies.filter((x) => x.id !== b.id);
      runtime.delete(b.id);
      if (selectedId === b.id) selectedId = activeBuddies()[0]?.id ?? null;
      saveBuddies(); renderBar(); renderSettings();
    } },
  });

  const c = b.connection;
  const save = () => saveBuddies();
  const textField = (key, placeholder, extra = {}) => el("input", {
    type: "text", value: c[key], placeholder, ...extra,
    on: { change: (e) => { c[key] = e.target.value.trim(); save(); } },
  });
  const numField = (key, min, max, step = 1) => el("input", {
    type: "number", value: String(c[key]), min: String(min), max: String(max), step: String(step),
    on: { change: (e) => { c[key] = Number(e.target.value); buddyConnectionNormalize(b); save(); renderSettings(); } },
  });

  const providerSelect = el("select", {
    "aria-label": t("buddy.providerAria"),
    on: { change: (e) => { setProvider(b.id, e.target.value); renderSettings(); } },
  }, PROVIDERS.map((p) => el("option", { value: p, text: providerLabel(p), selected: c.provider === p })));

  const modelList = modelCache[b.id] ?? [];
  const datalistId = `models-${b.id}`;
  const modelInput = el("input", {
    type: "text", value: c.model, list: datalistId, "aria-label": t("buddy.modelAria"),
    on: { change: (e) => { c.model = e.target.value.trim(); save(); } },
  });
  const modelDatalist = el("datalist", { id: datalistId }, modelList.map((m) => el("option", { value: m })));
  const loadModelsBtn = el("button", {
    type: "button", text: t("buddy.loadModels"),
    on: { click: async () => {
      if (!invoke) { say(t("buddy.modelsNoRuntime"), 3000); return; }
      try {
        modelCache[b.id] = await invoke("list_models", { config: c });
        say(t("buddy.modelsFound", { name: b.name, count: modelCache[b.id].length }), 2500);
      } catch (err) {
        modelCache[b.id] = [];
        say(t("chat.error", { name: b.name, error: err }), 5000);
      }
      renderSettings();
    } },
  });

  const tempValue = el("span", { text: c.temperature.toFixed(2) });
  const tempSlider = el("input", {
    type: "range", min: "0", max: "1.5", step: "0.05", value: String(c.temperature), "aria-label": t("buddy.temperature"),
    on: { input: (e) => { c.temperature = Number(e.target.value); tempValue.textContent = c.temperature.toFixed(2); save(); } },
  });

  const connection = el("div", { className: "conn-grid" }, [
    el("div", { className: "conn-row" }, [el("span", { className: "row-label", text: t("buddy.provider") }), providerSelect]),
    el("div", { className: "conn-row" }, [el("span", { className: "row-label", text: t("buddy.address") }), textField("baseUrl", "http://localhost:11434")]),
    el("div", { className: "conn-row" }, [el("span", { className: "row-label", text: t("buddy.model") }), modelInput, modelDatalist, loadModelsBtn]),
    el("div", { className: "conn-row" }, [el("span", { className: "row-label", text: t("buddy.keyEnv") }),
      textField("apiKeyEnv", t("buddy.keyPlaceholder"))]),
    el("div", { className: "conn-row" }, [el("span", { className: "row-label", text: t("buddy.temperature") }), tempSlider, tempValue]),
    el("div", { className: "conn-row" }, [el("span", { className: "row-label", text: t("buddy.maxTokens") }), numField("maxTokens", 16, 4096, 16)]),
    el("div", { className: "conn-row" }, [el("span", { className: "row-label", text: t("buddy.timeout") }), numField("timeoutSecs", 5, 600, 5)]),
  ]);

  const sizeValue = el("span", { text: `${Math.round(b.scale * 100)} %` });
  const sizeSlider = el("input", {
    type: "range", min: String(BUDDY_SCALE_MIN), max: String(BUDDY_SCALE_MAX), step: "0.05",
    value: String(b.scale), "aria-label": `${t("buddy.size")} ${b.name}`,
    on: { input: (e) => {
      b.scale = clampScale(e.target.value);
      sizeValue.textContent = `${Math.round(b.scale * 100)} %`;
      sizeCanvas(b, ensureRuntime(b));
      saveBuddies();
      applySize();
    } },
  });
  const resetBtn = el("button", {
    type: "button", text: t("island.reset"), title: t("buddy.sizeReset"),
    on: { click: () => { b.scale = BUDDY_SCALE_DEFAULT; saveBuddies(); renderBar(); renderSettings(); } },
  });

  const pitchSlider = el("input", {
    type: "range", min: "0.5", max: "1.5", step: "0.05", value: String(b.pitch), "aria-label": `${t("voice.pitch")} ${b.name}`,
    on: { input: (e) => { b.pitch = Number(e.target.value); saveBuddies(); } },
  });
  const pitchBtn = el("button", {
    type: "button", text: "▶", title: t("voice.test"), "aria-label": `${t("voice.test")} ${b.name}`, disabled: !pickVoice(),
    on: { click: () => testVoice(b) },
  });

  const promptBtn = el("button", {
    type: "button", text: t("buddy.prompt"), title: t("buddy.promptTitle", { name: b.name }),
    on: { click: () => { promptEditorId = b.id; renderSettings(); } },
  });

  return el("div", { className: "buddy-card" }, [
    el("div", { className: "settings-row" }, [activeBox, nameInput, petSelect, removeBtn]),
    el("div", { className: "settings-row-inline" }, [
      el("span", { className: "row-label", text: t("buddy.size") }), sizeSlider, sizeValue, resetBtn, promptBtn,
    ]),
    el("div", { className: "settings-row-inline" }, [
      el("span", { className: "row-label", text: t("voice.pitch") }), pitchSlider, pitchBtn,
    ]),
    el("details", { className: "conn-details" }, [el("summary", { text: t("buddy.connection") }), connection]),
  ]);
}

/** Po cislenych zmenach dopocita hodnoty do rozsahu (napr. prazdne cislo). */
function buddyConnectionNormalize(b) {
  b.connection = sanitizeConnection(b.connection, b.connection.provider);
}

// Buddy, jehoz prompt se prave upravuje (null = bezne nastaveni).
let promptEditorId = null;

/** Podokno s textarea pro prompt jednoho buddy; obsahuje reset na vychozi text. */
function promptEditor(b) {
  const c = b.connection;
  const area = el("textarea", {
    rows: 10, maxLength: 1000, value: c.systemPrompt, "aria-label": t("buddy.prompt"),
    on: { input: (e) => { c.systemPrompt = e.target.value; saveBuddies(); } },
  });
  const resetBtn = el("button", {
    type: "button", text: t("buddy.promptReset"),
    on: { click: () => { c.systemPrompt = BUDDY_PROMPT_DEFAULT; saveBuddies(); area.value = BUDDY_PROMPT_DEFAULT; } },
  });
  const backBtn = el("button", {
    type: "button", text: t("buddy.promptBack"),
    on: { click: () => { promptEditorId = null; renderSettings(); } },
  });
  return [
    el("div", { className: "settings-topbar" }, [
      el("span", { className: "settings-title", text: t("buddy.promptTitle", { name: b.name }) }), backBtn,
    ]),
    section(t("buddy.prompt"),
      el("span", { className: "ts", text: t("buddy.promptHint") }),
      area,
      el("div", { className: "settings-row-inline" }, [resetBtn]),
    ),
  ];
}

/** Obrazek monitoru se 4 okraji: sede dokud na ne neni kurzor, po najeti se rozsveti, klik nastavi umisteni. */
function placementPicker() {
  const side = currentSide();
  const monitor = el("div", { className: "monitor", "aria-label": t("section.placement") });
  for (const p of PLACEMENTS) {
    monitor.appendChild(el("button", {
      type: "button",
      className: `place-btn place-${p}${p === side ? " active" : ""}`,
      title: t(`placement.${p}`),
      "aria-label": t(`placement.${p}`),
      on: { click: () => setPlacement(p) },
    }));
  }
  return monitor;
}

// Cesta k inboxu pro zobrazeni v nastaveni (nacte se jednou).
let inboxPathText = "";
if (window.__TAURI__?.core?.invoke) {
  window.__TAURI__.core.invoke("inbox_path").then((p) => { inboxPathText = p; }).catch(() => {});
}

function renderSettings() {
  renderProjectRules();
  if (promptEditorId) {
    const pb = findBuddy(promptEditorId);
    if (pb) {
      settingsEl.replaceChildren(...promptEditor(pb));
      return;
    }
    promptEditorId = null;
  }

  const languageSelect = el("select", {
    on: { change: (e) => setLanguage(e.target.value) },
  }, LANGS.map((code) => el("option", { value: code, text: LANG_NAMES[code], selected: code === lang })));

  const skinSelect = el("select", {
    on: { change: (e) => setSkin(e.target.value) },
  }, SKINS.map((s) => el("option", { value: s, text: t(`skin.${s}`), selected: s === currentSkin() })));

  const quietCheck = (label, checked, change) => el("label", { className: "check" }, [
    el("input", { type: "checkbox", checked, "aria-label": label, on: { change: (e) => change(e.target.checked) } }),
    el("span", { text: label }),
  ]);
  const autoHideBox = el("input", {
    type: "checkbox", checked: autoHidePref(), "aria-label": t("island.autohide"),
    on: { change: (e) => {
      storageSet(AUTO_HIDE_KEY, e.target.checked ? "1" : "0");
      if (!e.target.checked) setCollapsed(false);
    } },
  });
  const buddyOnlyBox = el("input", {
    type: "checkbox", checked: buddyOnly(), "aria-label": t("island.buddyOnly"),
    on: { change: (e) => setBuddyOnly(e.target.checked) },
  });

  const scaleValue = uiScale();
  const scaleLabel = el("span", { text: `${Math.round(scaleValue * 100)} %` });
  const scaleSlider = el("input", {
    type: "range", min: "0.8", max: "1.4", step: "0.05", value: String(scaleValue),
    "aria-label": t("island.size"),
    on: { input: (e) => {
      const v = Number(e.target.value);
      scaleLabel.textContent = `${Math.round(v * 100)} %`;
      applyUiScale(v);
    } },
  });
  const uiResetBtn = el("button", {
    type: "button", text: t("island.reset"), title: t("island.resetTitle"),
    on: { click: () => { applyUiScale(UI_SCALE_DEFAULT); renderSettings(); } },
  });

  const demoBtn = el("button", {
    type: "button",
    text: demoTimer ? t("demo.stop") : t("demo.start"),
    on: { click: toggleDemo },
  });

  const addBtn = el("button", {
    type: "button", text: t("buddy.add"),
    on: { click: () => {
      const b = makeBuddy();
      buddies.push(b);
      if (!selectedId) selectedId = b.id;
      saveBuddies(); renderBar(); renderSettings();
    } },
  });

  const quitBtn = el("button", {
    type: "button", text: t("settings.quit"), className: "danger", title: t("settings.quitTitle"),
    on: { click: quitApp },
  });
  const topBar = el("div", { className: "settings-topbar" }, [
    el("span", { className: "settings-title", text: t("settings.title") }),
    quitBtn,
  ]);

  const autostartBox = el("input", {
    type: "checkbox", checked: autostartOn, "aria-label": t("startup.autostart"),
    on: { change: async (e) => {
      if (!invoke) { e.target.checked = false; say(t("startup.noRuntime"), 3000); return; }
      try {
        autostartOn = await invoke("set_autostart", { enabled: e.target.checked });
        say(autostartOn ? t("startup.autostartOn") : t("startup.autostartOff"), 2500);
      } catch (err) {
        e.target.checked = autostartOn;
        say(String(err), 4000);
      }
    } },
  });

  const shortcutBox = (kind, label) => el("input", {
    type: "checkbox", checked: shortcutOn[kind], "aria-label": label,
    on: { change: async (e) => {
      if (!invoke) { e.target.checked = false; say(t("startup.shortcutNoRuntime"), 3000); return; }
      try {
        shortcutOn[kind] = await invoke("set_shortcut", { kind, enabled: e.target.checked });
      } catch (err) {
        e.target.checked = shortcutOn[kind];
        say(String(err), 4000);
      }
    } },
  });

  const notifyBox = el("input", {
    type: "checkbox", checked: notifyCfg.enabled, "aria-label": t("notify.enable"),
    on: { change: async (e) => {
      const ok = await saveNotify({ enabled: e.target.checked, apps: notifyCfg.apps });
      if (!ok) { e.target.checked = notifyCfg.enabled; return; }
      say(notifyCfg.enabled ? t("notify.on") : t("notify.off"), 2500);
    } },
  });

  const notifyApps = el("textarea", {
    rows: 4, value: notifyCfg.apps.join("\n"), placeholder: t("notify.placeholder"), "aria-label": t("notify.apps"),
    on: { change: async (e) => {
      const ok = await saveNotify({ enabled: notifyCfg.enabled, apps: e.target.value.split("\n") });
      if (ok) say(t("notify.saved"), 1500);
      else e.target.value = notifyCfg.apps.join("\n");
    } },
  });

  settingsEl.replaceChildren(
    topBar,
    section(t("settings.language"), languageSelect),
    section(t("section.startup"),
      el("label", { className: "check" }, [autostartBox, el("span", { text: t("startup.autostart") })]),
      el("label", { className: "check" }, [shortcutBox("desktop", t("startup.desktop")), el("span", { text: t("startup.desktop") })]),
      el("label", { className: "check" }, [shortcutBox("startmenu", t("startup.startmenu")), el("span", { text: t("startup.startmenu") })]),
    ),
    section(t("section.update"),
      quietCheck(t("update.notify"), updateNotifyOn(), (on) => storageSet(UPDATE_NOTIFY_KEY, on ? "1" : "0")),
      el("button", {
        type: "button", text: t("update.check"),
        on: { click: async () => {
          if (!invoke) { say(t("update.noRuntime"), 3000); return; }
          say(t("update.searching"), 20000);
          try {
            say(await invoke("check_update"), 6000);
          } catch (err) {
            say(t("update.failed", { error: err }), 8000);
          }
        } },
      }),
    ),
    section(t("section.skin"), skinSelect),
    section(t("section.placement"), placementPicker()),
    section(t("section.island"),
      el("label", { className: "check" }, [autoHideBox, el("span", { text: t("island.autohide") })]),
      el("label", { className: "check" }, [buddyOnlyBox, el("span", { text: t("island.buddyOnly") })]),
      el("div", { className: "settings-row-inline" }, [scaleSlider, scaleLabel, uiResetBtn]),
    ),
    section(t("section.inbox"),
      el("span", { className: "ts", text: t("inbox.hint") }),
      el("span", { className: "ts", text: inboxPathText }),
    ),
    section(t("section.notify"),
      el("label", { className: "check" }, [notifyBox, el("span", { text: t("notify.enable") })]),
      notifyApps,
      el("span", { className: "ts", text: t("notify.hint") }),
    ),
    section(t("section.sessions"),
      quietCheck(t("big.notify"), bigNotifyOn(), (on) => storageSet(BIG_NOTIFY_KEY, on ? "1" : "0")),
      el("span", { className: "ts", text: t("rule.hint") }),
      projectRulesEl,
    ),
    section(t("section.quiet"),
      quietCheck(t("quiet.dnd"), dndOn(), setDnd),
      quietCheck(t("quiet.fullscreen"), quietFullscreen(), (on) => storageSet(FULLSCREEN_KEY, on ? "1" : "0")),
      el("span", { className: "ts", text: t("quiet.hint") }),
    ),
    section(t("section.voice"), ...voiceSettings()),
    section(t("section.usage"), el("button", {
      type: "button", text: t("usage.open"),
      on: { click: () => {
        if (!invoke) { say(t("usage.noRuntime"), 3000); return; }
        invoke("open_usage_window").catch((err) => say(String(err), 4000));
      } },
    })),
    section(t("section.demo"), demoBtn),
    section(t("section.buddies"), ...buddies.map(buddyCard), addBtn),
    el("span", { className: "ts", text: t("app.version", { version: appVersion || "?" }) }),
  );
}

/** Prepne jazyk: nacte slovnik, preklada staticke texty i nastaveni a bublinu. */
async function setLanguage(code) {
  await loadLang(code);
  applyStaticTexts();
  renderBar();
  const selected = findBuddy(selectedId);
  if (selected) input.placeholder = t("placeholder.forBuddy", { name: selected.name });
  renderSettings();
}

// --- Okno: velikost a skryvani -----------------------------------------------
// Okno se meni pres capability core:window:allow-set-size.
const WINDOW_W = 460;
const EXPANDED_H = 200;
const BUBBLE_FIT = 104;     // bublina zacina 96 px shora (CSS .bubble top) + mezera
const SETTINGS_H = 480;
const COLLAPSED_H = 24;
const COLLAPSE_DELAY_MS = 1500;
const GRIP_DWELL_MS = 350;  // kurzor musi u cary zustat, jinak jen projel

const island = document.getElementById("island");
const appWindow = window.__TAURI__?.window?.getCurrentWindow?.() ?? null;
const LogicalSizeCtor = window.__TAURI__?.window?.LogicalSize ?? null;
let collapsed = false;
let collapseTimer = null;

// --- Umisteni ostrovu (hlavni panel, spodek, levy/pravy okraj) ---------------
const PLACEMENT_KEY = "buddybay.placement";
const PLACEMENTS = ["top", "bottom", "left", "right"];
const VERT_H = 440;        // delka svisleho docku (stejna jako dnesni sirka listy)
const COLLAPSED_W = 24;    // sirka sbaleneho okna u levého/praveho okraje
const SETTINGS_SIDE_W = 580; // lista (130 px) + nastaveni (440 px) u levého/praveho okraje
const CHAT_SIDE_BAR = 140;   // lista (130 px) a okraj vedle chatu u levého/praveho okraje

function currentSide() {
  const v = storageGet(PLACEMENT_KEY);
  return PLACEMENTS.includes(v) ? v : "top";
}

const bar = island.querySelector(".bar");
const CHAT_MIN_W = 360;      // nejmensi sirka chatu nahore/dole
const SETTINGS_MIN_W = 440;  // nejmensi sirka nastaveni nahore/dole

/** Pole pro text: u vodorovneho docku v liste (vyjede doprava), u svisleho v chatu. */
function placePrompt() {
  const vertical = currentSide() === "left" || currentSide() === "right";
  const target = vertical ? chatEl : bar;
  if (form.parentElement === target) return;
  if (vertical) chatEl.appendChild(form);
  else bar.insertBefore(form, bar.querySelector(".btn-col"));
}

/**
 * Velikost okna pro aktualni stav (logicke px, bez uiScale).
 * anchor = sirka listy bez pole pro text; podle ni se okno vystredi, takze se pole
 * roztahne doprava a lista zustane na miste.
 */
function windowBox() {
  const side = currentSide();
  if (side === "left" || side === "right") {
    if (collapsed) return { w: COLLAPSED_W, h: VERT_H };
    // Panel (nastaveni nebo chat) je vedle listy (130 px), okno je proto sirsi.
    if (settingsOpen) return { w: SETTINGS_SIDE_W, h: SETTINGS_H };
    if (chatOpen) return { w: CHAT_SIDE_BAR + sideW, h: VERT_H };
    return { w: WINDOW_W, h: VERT_H };
  }
  // Sirka listy se ridi poctem buddy (a polem pro text, kdyz je otevreny chat).
  const full = island.offsetWidth;
  const promptShown = form.parentElement === bar && form.offsetParent !== null;
  const gap = parseFloat(getComputedStyle(bar).columnGap) || 0;
  const anchor = full - (promptShown ? form.offsetWidth + gap : 0);
  // Sbaleny ostrov (i s otevrenym terminalem) zabira jen uzky pruh nahore.
  if (collapsed && !settingsOpen) return { w: full, h: COLLAPSED_H, anchor };
  const bubbleW = bubble.hidden ? 0 : bubble.offsetLeft + bubble.offsetWidth;
  let w = Math.max(full, bubbleW, menuOpen ? MENU_MIN_W : 0);
  let h = EXPANDED_H;
  let left = 0; // o kolik terminal presahuje listu doleva, nejvys k okraji obrazovky
  if (settingsOpen) { w = Math.max(w, SETTINGS_MIN_W); h = SETTINGS_H; }
  else if (terminalOpen) { 
    left = clampNum(termLeft, 0, Math.max(0, Math.floor((screen.availWidth / uiScale() - anchor) / 2)));
    w = Math.max(w, CHAT_MIN_W, termW ?? 0) + left;
    h = termH + TERM_PAD;
  }
  // Vysoka bublina (dlouhe hlaseni) se musi vejit do okna, jinak je jeji spodek useknuty.
  if (!bubble.hidden && !settingsOpen && !terminalOpen) h = Math.max(h, bubble.offsetHeight + BUBBLE_FIT);
  // Nabidka ma ruzny pocet polozek a zacina az pod listou (u docku dole nad ni).
  if (menuOpen) h = Math.max(h, menuEl.offsetHeight + (parseFloat(menuEl.style.top) || parseFloat(menuEl.style.bottom) || 0) + MENU_PAD);
  return { w, h, anchor, left };
}

// --- Nabidka na pravy klik (nahrazuje vychozi nabidku prohlizece) -------------
const MENU_MIN_W = 200;
const MENU_PAD = 16;      // misto pro stin pod nabidkou
const menuEl = el("div", { className: "ctx-menu", role: "menu" });
menuEl.hidden = true;
island.appendChild(menuEl);
let menuOpen = false;

function closeMenu() {
  if (!menuOpen) return;
  menuOpen = false;
  menuEl.hidden = true;
  applySize();
}

function openMenu() {
  const items = [
    ...(newVersion ? [[t("menu.update", { version: newVersion }), installUpdate]] : []),
    [t("settings.open"), toggleSettings],
    ...(isVertical() ? [] : [[t("terminal.toggle"), toggleTerminal]]),
    ...(canStartOver(logBuddyId()) ? [[t("chat.new"), () => newChat()]] : []),
    [t("menu.sessions"), () => showSessions()],
    [t("menu.tripo"), () => invoke?.("open_tripo").catch((err) => say(String(err), 6000))],
    [dndOn() ? t("menu.dndOff") : t("menu.dndOn"), () => setDnd(!dndOn())],
    [buddyOnly() ? t("menu.showBar") : t("menu.buddyOnly"), () => setBuddyOnly(!buddyOnly())],
  ];
  menuEl.replaceChildren(...items.map(([label, fn]) => el("button", {
    type: "button", role: "menuitem", text: label,
    on: { click: () => { closeMenu(); fn(); } },
  })));
  // Vodorovne pod listou (nad ni u docku dole); svisle ho umisti CSS vedle listy.
  const side = currentSide();
  menuEl.style.top = menuEl.style.bottom = "";
  if (side === "top") menuEl.style.top = `${bar.offsetTop + bar.offsetHeight + 6}px`;
  if (side === "bottom") {
    menuEl.style.top = "auto"; // jinak plati i top z CSS a nabidka se smackne
    menuEl.style.bottom = `${island.offsetHeight - bar.offsetTop + 6}px`;
  }
  setCollapsed(false);
  menuOpen = true;
  menuEl.hidden = false;
  applySize();
}

function setBuddyOnly(on) {
  storageSet(BUDDY_ONLY_KEY, on ? "1" : "0");
  document.documentElement.toggleAttribute("data-buddyonly", on);
  if (on) { clearTimeout(collapseTimer); setCollapsed(false); }
  closeMenu();
  applySize();
  if (settingsOpen) renderSettings();
}

island.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  if (menuOpen) closeMenu(); else openMenu();
});
// Mimo nabidku, Esc nebo ztrata focusu ji zavre.
document.addEventListener("pointerdown", (e) => { if (menuOpen && !menuEl.contains(e.target)) closeMenu(); });
window.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });
window.addEventListener("blur", closeMenu);

// --- Zmena velikosti terminalu tazenim okraje (vodorovny dock) ----------------
const TERM_W_KEY = "buddybay.termW";
const TERM_H_KEY = "buddybay.termH";
const TERM_LEFT_KEY = "buddybay.termLeft";
const SIDE_W_KEY = "buddybay.sideW";
const SIDE_W_DEFAULT = 340;
const SIDE_W_MIN = 280;
const TERM_H_DEFAULT = 236;
const TERM_H_MIN = 120;
const TERM_H_MAX = 700;
const TERM_W_MAX = 1000;
const TERM_PAD = 104;   // misto pro listu a okraje okolo panelu s historii

const clampNum = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
let termH = clampNum(Number(storageGet(TERM_H_KEY)) || TERM_H_DEFAULT, TERM_H_MIN, TERM_H_MAX);
const storedW = Number(storageGet(TERM_W_KEY));
let termW = storedW ? clampNum(storedW, CHAT_MIN_W, TERM_W_MAX) : null;   // null = sirka listy
let termLeft = clampNum(Number(storageGet(TERM_LEFT_KEY)) || 0, 0, TERM_W_MAX);
let sideW = clampNum(Number(storageGet(SIDE_W_KEY)) || SIDE_W_DEFAULT, SIDE_W_MIN, TERM_W_MAX); // chat vedle svisle listy
let termResizing = false;

function applyTermSize() {
  const root = document.documentElement.style;
  root.setProperty("--term-h", `${termH}px`);
  if (termW) root.setProperty("--term-w", `${termW}px`);
  else root.removeProperty("--term-w");
  root.setProperty("--side-w", `${sideW}px`);
}

function startTermResize(axis, e) {
  e.preventDefault();
  const handle = e.currentTarget;
  handle.setPointerCapture(e.pointerId);
  termResizing = true;
  const s = uiScale();
  const startX = e.screenX;
  const startY = e.screenY;
  const startH = termH;
  const startLeft = windowBox().left ?? 0;
  const startW = termW ?? chatEl.offsetWidth - startLeft;
  const startSide = sideW;
  const grow = currentSide() === "bottom" ? -1 : 1;   // dole se panel zvetsuje smerem nahoru
  const move = (ev) => {
    // Obrazovkove souradnice, protoze okno se behem tazeni meni a posouva.
    if (axis === "y") termH = clampNum(Math.round(startH + ((ev.screenY - startY) / s) * grow), TERM_H_MIN, TERM_H_MAX);
    else {
      const dx = Math.round((ev.screenX - startX) / s);
      if (isVertical()) sideW = clampNum(startSide + (axis === "left" ? -dx : dx), SIDE_W_MIN, TERM_W_MAX);
      else if (axis === "left") termLeft = clampNum(startLeft - dx, 0, TERM_W_MAX);
      else termW = clampNum(startW + dx, CHAT_MIN_W, TERM_W_MAX);
    }
    applyTermSize();
    applySize();
  };
  const done = () => {
    handle.removeEventListener("pointermove", move);
    handle.removeEventListener("pointerup", done);
    handle.removeEventListener("pointercancel", done);
    termResizing = false;
    storageSet(TERM_H_KEY, String(termH));
    if (termW) storageSet(TERM_W_KEY, String(termW));
    storageSet(TERM_LEFT_KEY, String(termLeft));
    storageSet(SIDE_W_KEY, String(sideW));
  };
  handle.addEventListener("pointermove", move);
  handle.addEventListener("pointerup", done);
  handle.addEventListener("pointercancel", done);
}

document.getElementById("chat-resize-y").addEventListener("pointerdown", (e) => startTermResize("y", e));
document.getElementById("chat-resize-x").addEventListener("pointerdown", (e) => startTermResize("x", e));
document.getElementById("chat-resize-l").addEventListener("pointerdown", (e) => startTermResize("left", e));

let lastSizeKey = "";

function applySize() {
  const s = uiScale();
  const side = currentSide();
  const { w, h, anchor, left = 0 } = windowBox();
  // Okno zacina o kus vic vlevo, lista proto musi o stejny kus doprava, aby zustala na miste.
  document.documentElement.style.setProperty("--term-left", `${left}px`);
  if (!appWindow || !LogicalSizeCtor) return;
  const W = Math.round(w * s);
  const H = Math.round(h * s);
  const A = Math.round((anchor ?? w) * s);
  const L = Math.round(left * s);
  const key = `${side}|${W}|${H}|${A}|${L}`;
  if (key === lastSizeKey) return;
  lastSizeKey = key;
  appWindow.setSize(new LogicalSizeCtor(W, H))
    .then(() => (invoke ? invoke("place_island", { side, width: W, height: H, anchorWidth: A, leftWidth: L }) : null))
    .catch(() => { lastSizeKey = ""; });
}

function setPlacement(side) {
  const s = PLACEMENTS.includes(side) ? side : "top";
  storageSet(PLACEMENT_KEY, s);
  document.documentElement.dataset.side = s;
  placePrompt();
  syncChat();
  setCollapsed(false);
  renderBar();
  if (settingsOpen) renderSettings();
}

function setCollapsed(next) {
  if (collapsed === next) return;
  collapsed = next;
  island.classList.toggle("collapsed", next);
  applySize();
}

// Po odpovedi agenta se ostrov rozevre a zavre se sam, kdyz ho uzivatel 10 s neprejede mysi.
const REPLY_OPEN_MS = 10000;

function revealIsland() {
  if (!autoHide()) return;
  clearTimeout(collapseTimer);
  setCollapsed(false);
  collapseTimer = setTimeout(() => {
    if (island.matches(":hover") || document.activeElement === input || settingsOpen || termResizing) return;
    setCollapsed(true);
  }, REPLY_OPEN_MS);
}

function toggleSettings() {
  settingsOpen = !settingsOpen;
  settingsEl.hidden = !settingsOpen;
  if (settingsOpen) {
    terminalOpen = false;
    if (chatOpen) closeChat(); else syncChat();
    setCollapsed(false);
    renderSettings();
    loadProjects();
  }
  applySize();
}

settingsBtn.addEventListener("click", toggleSettings);

const grip = document.getElementById("grip");

// Rozbaleni jen z male zony (uchytu), ne z celeho sbaleneho okna, a jen po chvili pobytu.
let gripTimer = null;
grip.addEventListener("mouseenter", () => {
  clearTimeout(collapseTimer);
  clearTimeout(gripTimer);
  gripTimer = setTimeout(() => setCollapsed(false), GRIP_DWELL_MS);
});
grip.addEventListener("mouseleave", () => clearTimeout(gripTimer));
grip.addEventListener("click", () => setCollapsed(false));

// Kdyz je ostrov rozbaleny, kurzor uvnitr ho drzi otevreny.
island.addEventListener("mouseenter", () => {
  clearTimeout(collapseTimer);
});

island.addEventListener("mouseleave", () => {
  clearTimeout(collapseTimer);
  if (!autoHide()) return;
  collapseTimer = setTimeout(() => {
    // Nesbalovat, dokud uzivatel pise nebo ma otevrene nastaveni.
    if (settingsOpen || termResizing || !autoHide()) return;
    // Prazdne pole s fokusem nebrani skryti: fokus se uvolni.
    if (document.activeElement === input) {
      if (input.value.trim()) return;
      input.blur();
    }
    setCollapsed(true);
  }, COLLAPSE_DELAY_MS);
});

// Ztrata focusu (pole pro text i cele okno) sbali ostrov stejne jako bez otevreneho terminalu.
function collapseOnFocusLoss() {
  if (autoHide() && !island.matches(":hover") && !settingsOpen && !termResizing) setCollapsed(true);
}
input.addEventListener("blur", collapseOnFocusLoss);
window.addEventListener("blur", collapseOnFocusLoss);

// --- Zkratky -----------------------------------------------------------------
window.addEventListener("keydown", (e) => {
  if (!(e.ctrlKey && e.shiftKey)) return;
  const key = e.key.toLowerCase();
  if (key === "s") { e.preventDefault(); cycleSkin(); }
  if (key === "p" && selectedId) {
    e.preventDefault();
    const buddy = findBuddy(selectedId);
    const i = PROVIDERS.indexOf(buddy.connection.provider);
    setProvider(selectedId, PROVIDERS[(i + 1) % PROVIDERS.length]);
  }
});

// --- Start -------------------------------------------------------------------
function startApp() {
  applyStaticTexts();
  startInbox();
  startUpdateCheck();
  startBigSessions();
  document.documentElement.dataset.side = currentSide();
  document.documentElement.toggleAttribute("data-buddyonly", buddyOnly());
  island.classList.toggle("dnd", dndOn());
  applyTermSize();
  placePrompt();
  document.documentElement.style.setProperty("--ui-scale", String(uiScale()));
  applySystemTheme();
  refreshAutostart();
  renderBar();
  applySize();
  requestAnimationFrame(tick);
}

loadLang(lang).then(() => {
  startApp();
  // Volitelne parametry pro nahledy (screenshoty): ?skin=windows&settings=1&lang=en
  const q = new URLSearchParams(window.location.search);
  if (q.get("skin") && SKINS.includes(q.get("skin"))) setSkin(q.get("skin"));
  if (q.get("lang") && LANGS.includes(q.get("lang"))) setLanguage(q.get("lang"));
  if (q.get("settings") === "1") toggleSettings();
});

// Expose pro pozdejsi napojeni (Tauri invoke / event listener).
window.buddy = {
  setPetState, breatheFire, say, setSkin, cycleSkin, currentSkin, selectBuddy, setLanguage,
  SKINS, PETS, PROVIDERS, get buddies() { return buddies; },
};
