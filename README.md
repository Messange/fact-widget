# FACT.

An iPhone lock screen and home screen widget with a new nerdy fact every 15 minutes, 7:00–23:00. Facts are written daily by one AI from Wikipedia passages, then checked by code and by a second, independent AI. Setup: [INSTALL.md](INSTALL.md). Reasons: [DECISIONS.md](DECISIONS.md).

| Command | Does |
|---|---|
| `npm test` | All tests, no network |
| `npm run dry-run` | Makes a few items and prints accepted and rejected ones with reasons. Needs both API keys. Writes nothing |
| `npm run daily` | The real daily job |
| `npm run build-widget` | Rebuilds `widget/FACT.js` after editing `widget/FACT.template.js` or `seeds/seeds.txt` |
| `node src/import-seeds.mjs facts.txt` | Turns `Category\|text` lines into a draft for `seeds/seeds.txt` |

Settings (mix, limits, models) are in `config.json`; topics are in `categories.json`. Rejected items and reasons are in `log/`.

Source text comes from Wikipedia (CC BY-SA 4.0). Each item links to the exact article revision it was written from.
