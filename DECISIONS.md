# Decisions

Terms checked on official pages on 2026-12-28 unless noted.

| Topic | Choice | Why |
|---|---|---|
| Hosting | GitHub Actions in a **public** repo, JSON served from `raw.githubusercontent.com` | Standard runners are free in public repos. Decks, state and history live in one place, and a failed run emails the owner. Raw URLs need no Pages setup. Cloudflare would need a separate store and its own failure alerts. |
| 60-day pause | Daily commits, plus the workflow re-enables itself each run | GitHub disables schedules in public repos after 60 days without activity. |
| Late runs | Two runs a day; the second exits at once if nothing is needed | GitHub schedules can start hours late. Tomorrow's deck is always built a day ahead. |
| Generator | Gemini API free tier: `gemini-4-hydrogen`, then `gemini-3.8-flash`, then `gemini-3.6-flash` | All listed as free of charge. Google does not publish their free daily request limits (they show in AI Studio), so each is capped at 14 calls a day, 8 articles per call. Free-tier prompts may be used by Google; we only send public Wikipedia text. |
| Verifier | Groq free tier: `openai/gpt-oss-120b`, then `gpt-oss-20b`; last resort `gemini-3.5-flash-lite` | Different company and model from the generator. Groq lists 10 requests/min, 100/day, 8K tokens/min, 200K tokens/day. We cap at 45 calls a day, 42 s apart. Code refuses to let a model verify its own items. |
| Verifier quotes | A claim may have several quotes; each must match the article exactly, at least 4 words | The model often joins two real quotes with "...". Code splits those and checks every piece, in order. |
| Usage limits | Caps per model and overall, counted in requests and tokens, set in `config.json` | Gemini days reset at midnight Pacific. Groq's published limits disagree, so the lowest are used; its day is assumed to be UTC, and its own "requests remaining" header also stops us early. |
| Ruled out | GitHub Models | Retired on 2026-07-30. |
| Sources | Wikipedia lead sections from about 130 categories, plus last month's Did You Know archive | About 13,000 articles. The lead is the best-reviewed part, and 20 fit in one request. |
| Wikipedia rate | One request per 6.5 s | Clients that give no contact details get 10 requests/min. To identify yourself, put a contact URL in `wikipedia.userAgent` in `config.json`. |
| Fact or False | Code assigns true or false; the verifier is not told which | It has to reach the verdict on its own. False claims may only use numbers and names found in the source. |
| Recall | Question and answer are written and verified together with the fact | Same source, same gates, no extra daily calls. At most 5 drills a day (10 slots), so not every fact is recalled. |
| Seed facts | Offline fallback inside the widget only | They have no source passage, so the pipeline never publishes them. |
| Short days | Buffer, then repeats of older verified facts, then no new deck | A partial deck is never published. |
| Stack | Node, no dependencies | Nothing to update or break. The widget and its tests share a language. |
