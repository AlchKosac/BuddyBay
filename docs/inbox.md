# Hlášení od agentů (inbox)

Agent nebo skript zapíše soubor `*.json` do složky:

```
%USERPROFILE%\.buddybay\inbox
```

Funguje i starší `%APPDATA%\BuddyBay\inbox` (do verze 0.1.6 jediná). Programy z balíčku MSIX, třeba desktopová aplikace
Claude, ale mají zápisy do `%APPDATA%` přesměrované do soukromé kopie, takže by je BuddyBay neviděla.

BuddyBay obě složky každé 2 s zkontroluje. Platný soubor se zobrazí jako bublina u buddyho,
uloží se do jeho historie a soubor se smaže. Neplatný soubor se přesune do podsložky `failed`.

## Formát

```json
{
  "id": "ukol-2026-11-24-migrace",
  "buddy": "Servo",
  "text": "Úkol dokončen: migrace databáze je hotová.",
  "mood": "happy",
  "ts": 1795600000000
}
```

| Pole | Povinné | Význam |
|---|---|---|
| `text` | ano | Text hlášení, nejvýš 2000 znaků. Zobrazuje se jako prostý text. |
| `buddy` | ne | Jméno buddyho (bez rozlišení velikosti písmen). Když chybí nebo neexistuje, použije se první aktivní buddy. |
| `id` | ne | Identifikátor pro deduplikaci, nejvýš 80 znaků. Když chybí, použije se název souboru. |
| `mood` | ne | Pozice buddyho: `happy`, `waving`, `jumping`, `thinking`, `failed` a další stavy daného petu. Výchozí je `waving`. |
| `ts` | ne | Čas v milisekundách od epochy (`Date.now()`). Když chybí, použije se čas změny souboru. |
| `source` | ne | Odkud hlášení je (třeba session), nejvýš 80 znaků. Ve frontě a v souhrnu nahradí novější hlášení starší ze stejného zdroje. |
| `project` | ne | Jméno složky projektu, nejvýš 80 znaků. Platí pro něj pravidlo z nastavení (číst, jen ukázat, jen do historie). |
| `open` | ne | ID session v desktopové aplikaci Claude (`local_…`). Hlášení pak má tlačítko Otevřít session. Jiný tvar se zahodí. |
| `waiting` | ne | `true`, když se čeká na člověka. V souhrnu jsou taková hlášení první. |

## Fronta a tichý režim

Hlášení se ukazují po jednom. Když jich čeká 4 a víc, buddy je ukáže v jednom souhrnu. V tichém režimu (Nerušit, nebo
aplikace na celou obrazovku) se jen ukládají do historie, bez bubliny, hlasu a Windows toastu. Souhrn přijde 10 s poté.

## Pravidla

- Soubor je větší než 64 KB → `failed`.
- Soubor je mladší než 1 s → přeskočí se, dokud se nedopíše.
- Pole `"silent": true` potlačí Windows toast (používá čtení notifikací, viz níže).
- Nejvýš 50 souborů za jedno čtení.
- Stejné `id` se zobrazí jen jednou.
- Zapisuj do dočasného souboru a teprve pak ho přejmenuj na `*.json`, aby se nečetl rozepsaný.

## Čtení Windows notifikací

BuddyBay umí přečíst toast notifikace vybraných aplikací a předat je do inboxu jako hlášení
(text `Notifikace z <aplikace>: …`, bez Windows toastu přes `"silent": true`).
Nastavení je v sekci „Notifikace Windows“ v nastavení aplikace. Uloženo je v
`%APPDATA%\BuddyBay\notify.json`:

```json
{ "enabled": true, "apps": ["Discord"] }
```

- Výchozí stav je vypnuto a žádná aplikace se nečte.
- `apps` jsou názvy přesně tak, jak je ukazují Windows. Porovnání nerozlišuje velikost písmen.
- Změna se projeví při další kontrole (do 3 s), restart netřeba.
- Notifikace, které už byly na obrazovce v okamžiku zapnutí, se nepředávají.
