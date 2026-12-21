# BuddyBay

Poslední kontrola dokumentace: 3. 12. 2026

## Co to je
Windows aplikace (Tauri 2, WebView2) jako plovoucí ostrov nahoře uprostřed obrazovky s animovanými buddy. Každý buddy má vlastní připojení k modelu (Ollama, Anthropic, OpenAI-kompatibilní server), vlastní prompt a historii chatu. Rust je backend v `src-tauri/`, frontend je čistý HTML, CSS a JavaScript v `src/`, bez build kroku.

## Build, test, spuštění
- Spuštění z zdrojáků: `cargo run --manifest-path src-tauri/Cargo.toml`
- Kontrola Rust kódu bez spuštění: `cargo check --manifest-path src-tauri/Cargo.toml`
- Vývojové spuštění: `cargo tauri dev` (tauri-cli, ze složky projektu)
- Release instalátor: `cargo tauri build`. Vyžaduje proměnnou prostředí `TAURI_SIGNING_PRIVATE_KEY` s obsahem souboru `C:\Users\kosac\.tauri\buddybay.key`. Obsah souboru nikam nepiš.
- Test: `node --test tools/` a `cargo test --release --manifest-path src-tauri/Cargo.toml`. Frontend testy nemá.

## Nepohodlné detaily
- Frontend nemá build krok. Soubory v `src/` načítá Tauri přímo (`withGlobalTauri`).
- Texty jsou ve dvou jazycích: `src/i18n/en.json` (výchozí) a `src/i18n/cs.json`. Nový text přidávej do obou.
- Verze se mění na třech místech: `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` a odkazy v `README.md`. `src-tauri/Cargo.lock` se aktualizuje sám při buildu.
- `src-tauri/target/` a `src-tauri/gen/` jsou generované. Ignoruj je.
- `archive/` je lokální archiv (zatím `archive/Servo-skull-package.zip`). Git ho ignoruje a není to zdrojový kód.
- Hlášení od agentů chodí přes složku `%USERPROFILE%\.buddybay\inbox` (starší `%APPDATA%\BuddyBay\inbox` funguje dál). Formát je v `docs/inbox.md`.
- Okno spotřeby tokenů `src/usage.html` čte `localStorage` hlavního okna (stejný origin).
- Aktualizace jsou podepsané. Klíč nikam nekopíruj ani neměň, jinak nebudou fungovat aktualizace pro nainstalované verze.

## Kde co je
- Mapa kódu: `docs/MAP.md`
- Aktuální stav práce: `docs/STAV.md` (čti při startu)
- Deník změn: `docs/LOG.md` (čti jen na vyžádání)
- Porty, GPU, autostart: `G:\Projects\AI\_START_HERE\projects\BuddyBay.md`
- Pravidla sdíleného počítače: `G:\Projects\AI\_START_HERE\README.md`

## Pravidla pro práci
- Před průzkumem přečti `docs/MAP.md`. Hledej cíleně, velké soubory čti po částech.
- Ignoruj generované a závislostní složky: `src-tauri/target`, `src-tauri/gen`.
- Do souborů jiných projektů nezapisuj. Do `_START_HERE` jen do `projects\BuddyBay.md` a jeho řádků v registru portů.
- Porty, služby a GPU úlohy zapiš do `_START_HERE` před použitím (podle `README.md`).
- Hesla, klíče a tokeny nikam nepiš, jen názvy proměnných prostředí a cesty.
- Při startu přečti `docs/STAV.md`. Před delší prací a po každém kroku ho přepiš.
- Po dokončení úkolu přidej jeden řádek do `docs/LOG.md`.
- Mezi nesouvisejícími úkoly doporučuj člověku `/clear`.

## Údržba dokumentace: co upravit po změně
Úkol je hotový, až jsou tyto soubory aktualizované. V zápisu uveď, které.

| Co jsem změnil | Co upravit |
|---|---|
| přidal, přesunul nebo smazal složku či důležitý modul | `docs/MAP.md` (řádka modulu + datum) |
| změnil build, test nebo spuštění | `CLAUDE.md` (sekce Build, test, spuštění) |
| přidal port, službu, autostart nebo úlohu na pozadí | `_START_HERE\projects\BuddyBay.md` a registr portů |
| udělal zásadní rozhodnutí (architektura, knihovna, zavržená varianta) | nový soubor v `docs/decisions/` |
| změnil pravidlo, které platí pro asistenta | `CLAUDE.md` (sekce Pravidla pro práci) |
| vydal novou verzi | verze ve třech místech výše, `docs/STAV.md` |

Na začátku každé session zkontroluj, že `docs/MAP.md` odpovídá kódu. Pokud ne, oprav mapu dřív, než začneš pracovat.
Ověř, že cesty uvedené v `CLAUDE.md` a `docs/MAP.md` existují. Neexistující cestu oprav nebo smaž.
