# Napojení na Claude Code

## Hlášení ze sessions

Skript `tools/claude-hook.mjs` (Node.js, bez závislostí) volá Claude Code jako hook. Buddy pak řekne:

| Událost | Kdy se ozve | Příklad |
|---|---|---|
| `Stop` | tah trval aspoň 60 s a neběží podřízený agent | `BuddyBay / Agent dock: hotovo. Verze je venku.` |
| `Stop`, zpráva končí otazníkem | stejně | `… čeká na tvoji odpověď. Mám to pushnout?` |
| `Notification` | žádost o schválení nebo dotaz | `… čeká na schválení` |

`UserPromptSubmit` jen uloží čas začátku tahu (`%TEMP%\buddybay-claude`). Skript nic neposílá do sítě, nic nevypisuje
a při chybě skončí tiše. Do hlášení jde název session a jedna věta z poslední zprávy (nejvýš 200 znaků).
Nevyzvednutá hlášení starší než hodina maže.

Vyžaduje BuddyBay, která čte `%USERPROFILE%\.buddybay\inbox` (novější než 0.1.6). Dokud složka `.buddybay` neexistuje,
skript nic nedělá.

### Zapnutí

Do `~/.claude/settings.json` (cesty uprav):

```json
{
  "hooks": {
    "UserPromptSubmit": [{ "hooks": [{ "type": "command", "command": "C:/Program Files/nodejs/node.exe", "args": ["G:/Projects/AI/BuddyBay/tools/claude-hook.mjs"], "async": true }] }],
    "Stop": [{ "hooks": [{ "type": "command", "command": "C:/Program Files/nodejs/node.exe", "args": ["G:/Projects/AI/BuddyBay/tools/claude-hook.mjs", "--lang", "cs"], "async": true }] }],
    "Notification": [{ "matcher": "permission_prompt|elicitation_dialog|elicitation_url_dialog|agent_needs_input", "hooks": [{ "type": "command", "command": "C:/Program Files/nodejs/node.exe", "args": ["G:/Projects/AI/BuddyBay/tools/claude-hook.mjs", "--lang", "cs"], "async": true }] }]
  }
}
```

Volby: `--lang cs|en` (výchozí `en`), `--min-seconds N` (výchozí 60). Vypnutí: smazat blok `hooks`.

## Přehled sessions

Napiš buddymu „jak jsou na tom sessions?“ nebo `/sessions`, případně pravý klik → Přehled sessions.
Čísla počítá `src-tauri/src/sessions.rs` z přepisů v `~/.claude/projects`, model se nevolá.

- Ukazuje sessions aktivní za poslední 2 dny, 8 s největším kontextem.
- **kontext**: tokeny v posledním volání modelu. **přečteno**: součet `cache_read`. **výstup**: součet výstupu.
- **ROTUJ**: přepis má přes 3 000 řádků (stejné pravidlo jako `_START_HERE\tools\session_costs.py`).
- Součty jsou nižší než v `session_costs.py`: jedna odpověď má v přepisu víc řádků se stejným `usage` a tady se počítá jednou.

## Číslo čekajících sessions

Když se hlásí, že session čeká na člověka, hook zapíše značku do `%USERPROFILE%\.buddybay\waiting`. BuddyBay z nich
ukazuje červené číslo u buddyho. Značka zmizí po nové zprávě v session, po dalším konci tahu nebo, u schválení, jakmile
přibude něco v přepisu. Značky starší než 24 hodin se nepočítají.

## Otevření session z hlášení

Hook posílá ID z proměnné `CLAUDE_CODE_HOST_SESSION_ID`, kterou nastavuje desktopová aplikace Claude. BuddyBay z něj
složí odkaz `claude://code/continue?session=…`. Odkaz není v oficiální dokumentaci (nalezen v aplikaci 19.56994), po
její aktualizaci může přestat fungovat. Sessions spuštěné v terminálu ID nemají, tlačítko se u nich neukáže.
