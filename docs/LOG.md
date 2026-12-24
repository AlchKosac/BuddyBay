# Deník změn

- 2026-12-03: úklid dokumentace podle `_START_HERE\NAVOD_STRUKTURA_PROJEKTU.md` (část 3): přidán `CLAUDE.md`, `docs/MAP.md`, `docs/STAV.md`, `docs/LOG.md`.
- 2026-12-03: `Servo-skull-package.zip` přesunut z kořene do `archive/`.
- 2026-12-03: kontrola `CLAUDE.md` a `docs/MAP.md` proti kódu: doplněny `build.rs` a `Cargo.lock`, upraven popis souborů peťů v `MAP.md`.
- 2026-12-07: spike čtení Windows notifikací přes WinRT UserNotificationListener (nebalená aplikace, mimo repo): přístup Allowed, čtení funguje.
- 2026-12-07: čtení Windows notifikací: vlákno v main.rs předává toasty povolených aplikací (notify.json, nastavení v aplikaci) do inboxu, pole silent potlačí toast; ověřeno debug buildem.
- 2026-12-08: zvýšeno číslo verze na 0.1.5 (Cargo.toml, tauri.conf.json, Cargo.lock); README a vydání zatím ne.
- 2026-12-14: vydána verze 0.1.6 (Cargo.toml, tauri.conf.json, README, GitHub release v0.1.6 s instalátorem, zipem a latest.json).
- 2026-12-21: hook pro hlášení z Claude Code sessions, druhý inbox v `~\.buddybay` (kvůli přesměrování MSIX), přehled sessions v buddym; vydáno jako 0.1.7.
- 2026-12-22: klikací bublina (podržení najetím, klik otevře historii, hlášení čeká); vydáno jako 0.1.8.
- 2026-12-22: předčítání hlášení hlasem z Windows (hned nebo tlačítkem v bublině, výška hlasu u buddyho); vydáno jako 0.1.8.
- 2026-12-22: oprava oříznuté nabídky na pravý klik (výška okna podle nabídky, smáčknutá nabídka u docku dole); vydáno jako 0.1.9.
- 2026-12-24: tichý režim, fronta hlášení a souhrn, pole `source` a `waiting` v inboxu; vydáno jako 0.1.10.
- 2026-12-24: denní upozornění na novou verzi a číslo čekajících sessions (značky `waiting` z hooku); vydáno jako 0.1.11.
- 2026-12-24: položka „Otevřít Tripo“ v nabídce na pravý klik; vydáno jako 0.1.12.
- 2026-12-24: paměť chatu (posledních 10 dvojic) a „Začít znovu“; vydáno jako 0.1.13.
- 2026-12-24: fronta zpráv chatu, filtr historie, změna šířky do stran, tabulka sessions, čas u všech zpráv; vydáno jako 0.1.14.
- 2026-12-24: upozornění na velkou session; vydáno jako 0.1.15.
- 2026-12-24: pravidla hlášení pro projekty, pole `project` v inboxu; vydáno jako 0.1.16.
