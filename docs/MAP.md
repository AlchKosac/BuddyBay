# Mapa kódu

Aktualizováno: 24. 12. 2026

## Složky a soubory

| Cesta | Co tam je |
|---|---|
| `README.md` | anglický popis, odkazy na releases, build |
| `docs/README.cs.md` | český popis |
| `docs/inbox.md` | formát hlášení od agentů (složka inboxu) |
| `docs/claude-code.md` | hlášení ze sessions Claude Code (hook) a přehled sessions |
| `tools/claude-hook.mjs` | hook pro Claude Code, zapisuje do inboxu; testy v `tools/claude-hook.test.mjs` |
| `assets/` | logo (`logo.png`, `logo-256.png`) a screenshoty pro README |
| `archive/` | lokální archiv, např. `archive/Servo-skull-package.zip`, gitem ignorován (viz CLAUDE.md) |
| `src-tauri/Cargo.toml` | Rust závislosti a verze (tauri, tray-icon, notification, updater) |
| `src-tauri/tauri.conf.json` | verze, okno, bundle NSIS, updater (endpoint, veřejný klíč) |
| `src-tauri/build.rs` | build skript Tauri (generuje kontext z konfigurace) |
| `src-tauri/Cargo.lock` | zamčené verze závislostí, aktualizuje se sám při buildu |
| `src-tauri/capabilities/default.json` | oprávnění hlavního okna |
| `src-tauri/icons/` | ikony pro okno, tray a installer |
| `src-tauri/src/main.rs` | backend kromě přehledu sessions (viz tabulka níže) |
| `src-tauri/src/sessions.rs` | přehled Claude Code sessions z přepisů (`claude_sessions`) |
| `src/index.html` | jediná stránka ostrova (bar, nastavení, chat) |
| `src/main.js` | veškerá logika frontendu (viz tabulka níže) |
| `src/styles.css` | základní vzhled, dock, chat, nastavení |
| `src/skins/` | skiny: `glass-dock.css`, `brass-radio.css`, `terminal-pet.css`, `windows.css` |
| `src/i18n/` | texty: `en.json` (výchozí), `cs.json` |
| `src/usage.html` | samostatné okno spotřeby tokenů |
| `src/assets/pets/` | spritesheety pro každého peta (`cute-dragon`, `pacman`, `servo-skull`); `pacman/states.json` a `servo-skull/pet-record.json` |

## Backend `src-tauri/src/main.rs`

| Oblast | Funkce | Poznámka |
|---|---|---|
| Modely | `ask_ollama`, `ask_anthropic`, `ask_openai`, `ask_agent` | vrací odpověď a počty tokenů |
| Seznam modelů | `list_models` | |
| Okno a dock | `place_top_center`, `place_island` | pozice podle pracovní plochy monitoru (nad lištou) |
| Spotřeba | `open_usage_window` | otevře `usage.html` |
| Inbox | `inbox_dir`, `home_inbox_dir`, `parse_message`, `take_inbox`, `take_from`, `inbox_path` | čte `%USERPROFILE%\.buddybay\inbox` a `%APPDATA%\BuddyBay\inbox` |
| Čekající sessions | `waiting_sessions`, `clear_waiting` | značky v `%USERPROFILE%\.buddybay\waiting` |
| Nová verze | `find_update` | jen zjistí, nic nestahuje |
| Otevřít Tripo | `open_tripo` | pevná adresa Studia ve výchozím prohlížeči |
| Celá obrazovka | `user_busy` | stav z `SHQueryUserNotificationState` |
| Toast | `notify_report` | Windows notifikace, volá JS když okno nemá fokus |
| Čtení notifikací | `notif_listener` (modul, jen Windows), `load_config`, `forward` | vlákno každé 3 s čte toasty ostatních aplikací podle `%APPDATA%\BuddyBay\notify.json` (nastavení v aplikaci) a povolené předává do inboxu |
| Tray | `build_tray`, `show_main_window` | ikona v oznamovací oblasti s menu |
| Autostart a zkratky | `get_autostart`, `set_autostart`, `get_shortcut`, `set_shortcut` | registr HKCU a zástupci |
| Aktualizace | `check_update` | updater z GitHub `latest.json` |
| Systém | `get_system_theme`, `quit_app` | |
| Vstup | `main` | registrace pluginů, tray a příkazů |

## Frontend `src/main.js`

| Oblast | Funkce / konstanty | Poznámka |
|---|---|---|
| Pety | `PETS` | stavy a řádky spritesheetu |
| Připojení buddyho | `sanitizeConnection`, `BUDDY_PROMPT_DEFAULT` | |
| Fronta zpráv chatu | `runPrompts`, `askBuddy`, `waitingPrompts` | každý buddy odpovídá po jedné, další zpráva zná předchozí odpověď |
| Filtr historie | `setChatFilter`, `kindOf`, `reportKind` | chat, sessions (zdroj `claude-`), oznámení |
| Šířka historie | `startTermResize`, `termW`, `termLeft`, `sideW` | tažení za oba kraje; vlevo se posune i okno (`leftWidth` v `place_island`) |
| Otevření session | `openSession`, `openButton`, `reportRows`; Rust `open_session` | nedokumentovaný odkaz `claude://code/continue?session=local_…` |
| Pravidla pro projekty | `ruleOf`, `readsAloud`, `renderProjectRules` | jméno složky projektu; číst, jen ukázat, jen do historie |
| Hlídání velkých sessions | `checkBigSessions` | každých 10 minut, jen sessions aktivní v posledních 30 minutách |
| Přehled sessions | `showSessions`, `sessionsTable` | tabulka v bublině i v historii |
| Paměť chatu | `memoryOf`, `memoryMessages`, `remember`, `newChat` | posledních 10 dvojic, nejvýš 6000 znaků, jen v paměti; jiný server = nový rozhovor |
| Chat | `renderChat`, `openChat`, `onBuddyClick`, `pushChat` | |
| Spotřeba | `USAGE_KEY`, `loadUsage`, `recordUsage` | localStorage `buddybay.usage` |
| Inbox | `pollInbox`, `startInbox`, `showReport` | toast přes `notify_report` |
| Bublina | `say`, `hideBubble`, `openHistory` | najetí ji podrží, klik otevře historii |
| Fronta a tichý režim | `pollInbox`, `pumpReports`, `showSummary`, `updateQuiet`, `setDnd` | hlášení po jednom, při Nerušit nebo celé obrazovce sbírá a pak shrne |
| Nová verze | `checkForUpdate`, `installUpdate` | jednou denně, instaluje až po kliknutí |
| Číslo čekajících sessions | `pollWaiting`, `showWaiting`, `waitingBadge` | odznak u buddyho, sbalený úchyt zčervená |
| Hlas | `VOICE_KEY`, `VOICE_MODES`, `speak`, `speakButton`, `pickVoice`, `voiceSettings` | hlasy z Windows přes `speechSynthesis`, jen místní; výška hlasu je u buddyho (`pitch`) |
| Přehled sessions | `isSessionsQuery`, `showSessions` | `/sessions`, otázka nebo pravý klik; bez volání modelu |
| Umístění | `PLACEMENTS`, `windowBox`, `applySize`, `setPlacement`, `placementPicker` | top, bottom, left, right |
| Ostrov | `revealIsland` | zobrazení a auto-hide |

## Kde hledat typické věci
- Nový příkaz pro frontend: `src-tauri/src/main.rs` (`generate_handler!` v `main`) a volání `invoke` v `src/main.js`.
- Nový text v UI: `src/i18n/en.json` a `cs.json`.
- Vzhled skinu: příslušný soubor v `src/skins/`.
- Nové oprávnění okna: `src-tauri/capabilities/default.json`.
- Nová verze: `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `README.md`.
