# Stav práce

Aktualizováno: 24. 12. 2026

## Hotovo
- Vydána verze 0.1.17 (tlačítko Otevřít session u hlášení).
- Vydána verze 0.1.16 (pravidla hlášení pro projekty).
- Vydána verze 0.1.15 (upozornění na velkou session).
- Vydána verze 0.1.14 (fronta zpráv chatu, filtr historie, šířka do stran, tabulka sessions, čas u zpráv).
- Vydána verze 0.1.13 (paměť chatu, „Začít znovu“).
- Vydána verze 0.1.12 (položka „Otevřít Tripo“ v nabídce).
- Vydána verze 0.1.11 (upozornění na novou verzi, číslo čekajících sessions).
- Vydána verze 0.1.10 (tichý režim, fronta hlášení a souhrn).
- Vydána verze 0.1.9 (oprava oříznuté nabídky na pravý klik).
- Vydána verze 0.1.8 (klikací bublina, předčítání hlášení hlasem z Windows).
- Vydána verze 0.1.7 (hlášení ze sessions Claude Code, přehled sessions, inbox v `~\.buddybay`).
- Vydána verze 0.1.6 s instalátorem, zipem a `latest.json` (zúžená spouštěcí zóna ostrůvku s prodlevou 350 ms, šířka bubliny podle obsahu až 400 px).
- Vydána verze 0.1.5 (přepínač notifikací Windows v nastavení, zobrazení verze v nastavení).
- Vydána verze 0.1.4 (commit `ceba8f0`) s instalátorem, zipem a `latest.json`.
- Hlášení od agentů přes inbox (`docs/inbox.md`), bublina a záznam v chatu buddyho.
- Windows toast při hlášení, když okno nemá fokus (`notify_report`).
- Ikona v oznamovací oblasti: Zobrazit, Skrýt, Spotřeba tokenů, Ukončit.
- Umístění docku na všech čtyřech hranách, chat panel, okno spotřeby tokenů.
- Kontrola `CLAUDE.md` a `docs/MAP.md` proti kódu (cesty existují, funkce sedí; doplněny `build.rs`, `Cargo.lock`, přesný popis souborů peťů).

## Rozpracované
- Neověřeno v běžící aplikaci: tlačítko Otevřít session (vydáno v 0.1.17). Samotný odkaz vyzkoušel člověk.
- Neověřeno v běžící aplikaci: pravidla hlášení pro projekty (vydáno v 0.1.16).
- Neověřeno v běžící aplikaci: upozornění na velkou session (vydáno v 0.1.15).
- Neověřeno ve skutečném okně: tažení levého okraje historie (vydáno v 0.1.14).
- Neověřeno se skutečným modelem: paměť chatu (vydáno v 0.1.13).
- Neověřeno v běžící aplikaci: upozornění na novou verzi a číslo čekajících sessions (vydáno v 0.1.11).
- Tripo: zůstatek Studia nemá dokumentované API (API platforma má `GET /v3/account/balance`, ale účtuje se odděleně). Neděláno.
- Neověřeno: rozpoznání skutečné hry na celou obrazovku (tichý režim, vydáno v 0.1.10).
- Hlášení ze skutečné Claude Code session v nainstalované aplikaci potvrzeno majitelem 22. 12. 2026 (screenshot).
- Neověřeno v nainstalované aplikaci: klikací bublina a předčítání hlasem (vydáno v 0.1.8). Lokální AI hlas ne, majitel nechce zatěžovat počítač.
- Hlášení z Claude Code a přehled sessions (vydáno v 0.1.7, popis v `docs/claude-code.md`). Neověřeno: hook spuštěný skutečnou session a obojí v nainstalované aplikaci.
- Čtení Windows notifikací (`notif_listener` v `main.rs`): povolené aplikace (nastavení v `notify.json`, sekce Notifikace Windows) se předávají do inboxu jako hlášení buddyho. Ověřeno v debug buildu testovacím toastem (jedno předání, bez smyčky). Neověřeno: nainstalovaná verze, čistý účet (dialog o přístupu), a aplikace s jiným AUMID než PowerShell.
- Otevřené: buddy říká text přesně tak, jak přišel. Přeformulování jeho modelem (stojí tokeny, posílá text do cloudu) zatím není.
- Otevřené: notifikace z BuddyBay bez `silent` se dál zobrazují jako toast, pokud okno nemá fokus.

## Neověřeno v běžící aplikaci
- Toast a ikona v tray u nainstalované verze 0.1.4 (kompilace projde, vizuálně ne).
- Bublina hlášení a rozvinutí docku po doručení reportu.
- Okno spotřeby tokenů uvnitř aplikace (v prohlížeči ano).
- Animace dračka: pohled doleva a oheň.
- Chat a dock na všech čtyřech hranách.

## Otevřené otázky (čeká na majitele)
- Co dělat se souborem `Servo-skull-package.zip` v kořeni (ponechat, přesunout, smazat).
- Hlášení e-mailem: chceš to?
- Admin klíč Anthropic pro přehled nákladů organizace.
- Relay nebo jiná cesta pro agenty na jiném PC.
