# FACT.

An iPhone lock screen and home screen widget with a new nerdy fact every 15 minutes, 7:00–23:00. Facts are written daily by one AI from Wikipedia passages, then checked by code and by a second, independent AI. Setup: [INSTALL.md](INSTALL.md). Reasons: [DECISIONS.md](DECISIONS.md).

| Command | Does |
|---|---|
| `npm test` | All tests, no network |
| `npm run dry-run` | Makes a few items and prints accepted and rejected ones with reasons. Needs both API keys. Writes nothing |
| `npm run daily` | The real daily job |
| `git pull && npm run usage` | Today's AI use on GitHub against the limits. Makes no requests |
| `npm run build-widget` | Rebuilds `widget/FACT.js` after editing `widget/FACT.template.js` or `seeds/seeds.txt` |
| `node src/import-seeds.mjs facts.txt` | Turns `Category\|text` lines into a draft for `seeds/seeds.txt` |

Settings (mix, limits, models) are in `config.json`; topics are in `categories.json`. Rejected items and reasons are in `log/`.

## Usage limits

All in `config.json`. When a limit is reached, the job stops asking and carries on with saved facts.

| Setting | Does |
|---|---|
| `usage.paused` | `true` stops all AI requests; decks then use saved facts only |
| `usage.maxRequestsPerDay` | Cap across all models together |
| `usage.keepInReserve` | Stop using a model when the provider reports this few requests left today |
| `maxRequestsPerDay`, `maxTokensPerDay` | Daily caps for one model |
| `minIntervalMs`, `tokensPerMinute` | Shortest gap between requests, made longer after a large one |
| `resetTimeZone` | Where the provider's day starts |

Runs on a computer and on GitHub count separately, and dry runs are not saved to the count.

Source text comes from Wikipedia (CC BY-SA 4.0). Each item links to the exact article revision it was written from.
