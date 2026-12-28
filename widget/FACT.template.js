// FACT. — lock screen + home screen widget for Scriptable
// ------------------------------------------------------------------
// SETTINGS. You can also set these in the widget's Parameter field, e.g.
//   https://raw.githubusercontent.com/YOU/fact-widget/main ; 7-23
const DECK_URL = ""; // address of the published repo, no slash at the end
const WAKE_HOUR = 7; // first fact, phone's local time
const SLEEP_HOUR = 23; // facts stop
// ------------------------------------------------------------------
const SLOT_MINUTES = 15;
const DECK_SLOTS = 64;
const KEEP_DECKS = 14;

const SEEDS = /*SEEDS*/[];

// ---------- time ----------
function parseSettings(param) {
  const s = { url: DECK_URL, wake: WAKE_HOUR, sleep: SLEEP_HOUR };
  for (const part of String(param || "").split(";").map(p => p.trim())) {
    const hours = part.match(/^(\d{1,2})\s*-\s*(\d{1,2})$/);
    if (hours && +hours[1] < +hours[2] && +hours[2] <= 24) { s.wake = +hours[1]; s.sleep = +hours[2]; }
    else if (/^https:\/\//.test(part)) s.url = part;
  }
  s.url = s.url.replace(/\/+$/, "");
  return s;
}
function dateKey(d) {
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function shiftDay(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12); }
/** Which deck and slot belong to this moment, in the phone's local time. */
function slotFor(now, s) {
  const total = (s.sleep - s.wake) * 60 / SLOT_MINUTES;
  const minutes = now.getHours() * 60 + now.getMinutes() - s.wake * 60;
  if (minutes < 0) return { date: dateKey(shiftDay(now, -1)), slot: total - 1, asleep: true };
  if (minutes >= total * SLOT_MINUTES) return { date: dateKey(now), slot: total - 1, asleep: true };
  return { date: dateKey(now), slot: Math.floor(minutes / SLOT_MINUTES), asleep: false };
}
function nextRefresh(now, s) {
  const at = slotFor(now, s);
  if (at.asleep) {
    const day = now.getHours() < s.wake ? now : shiftDay(now, 1);
    return new Date(day.getFullYear(), day.getMonth(), day.getDate(), s.wake, 0, 0);
  }
  const d = new Date(now);
  d.setMinutes((Math.floor(d.getMinutes() / SLOT_MINUTES) + 1) * SLOT_MINUTES, 0, 0);
  return d;
}
function dayNumber(key) { return Math.round(Date.parse(key + "T00:00:00Z") / 864e5); }

// ---------- decks ----------
function validDeck(d) {
  return !!d && Array.isArray(d.slots) && d.slots.length === DECK_SLOTS &&
    d.slots.every(x => x && x.item && typeof x.phase === "string");
}
function store() {
  const fm = FileManager.local();
  const dir = fm.joinPath(fm.libraryDirectory(), "fact-widget");
  if (!fm.fileExists(dir)) fm.createDirectory(dir, true);
  const file = n => fm.joinPath(dir, n + ".json");
  return {
    read(n) { try { return JSON.parse(fm.readString(file(n))); } catch (e) { return null; } },
    write(n, v) { try { fm.writeString(file(n), JSON.stringify(v)); } catch (e) {} },
    dates() { return fm.listContents(dir).map(n => n.replace(/\.json$/, "")).filter(n => /^\d{4}-\d\d-\d\d$/.test(n)).sort(); },
    remove(n) { try { fm.remove(file(n)); } catch (e) {} },
  };
}
async function getJSON(url) {
  const r = new Request(url);
  r.timeoutInterval = 6;
  const data = await r.loadJSON();
  if (r.response && r.response.statusCode && r.response.statusCode !== 200) throw new Error("HTTP " + r.response.statusCode);
  return data;
}
/** Download today's and tomorrow's decks when they are missing. Never throws. */
async function syncDecks(db, now, s) {
  if (!s.url) return;
  const want = [dateKey(now), dateKey(shiftDay(now, 1))].filter(d => !validDeck(db.read(d)));
  if (!want.length) return;
  try {
    const latest = await getJSON(`${s.url}/deck/latest.json`);
    for (const d of want) {
      if (!latest.decks.includes(d)) continue;
      const deck = await getJSON(`${s.url}/deck/${d}.json`);
      if (validDeck(deck) && deck.date === d) db.write(d, deck);
    }
    for (const d of db.dates().slice(0, -KEEP_DECKS)) db.remove(d);
  } catch (e) { /* offline: the cache or the built-in facts take over */ }
}
/** Right deck → another cached deck → built-in facts. Always returns something. */
function pickEntry(db, at) {
  const exact = db.read(at.date);
  if (validDeck(exact)) return exact.slots[at.slot % DECK_SLOTS];
  const cached = db.dates().map(d => db.read(d)).filter(validDeck);
  if (cached.length) return cached[dayNumber(at.date) % cached.length].slots[at.slot % DECK_SLOTS];
  return { phase: "fact", item: SEEDS[(dayNumber(at.date) * DECK_SLOTS + at.slot) % SEEDS.length] };
}

// ---------- words on screen ----------
function describe(entry) {
  const i = entry.item;
  switch (entry.phase) {
    case "claim": return { title: "FACT OR FALSE?", category: i.category, short: i.claim, full: i.claim, quip: "Commit to an answer. Verdict in 15 minutes." };
    case "verdict": return { title: "VERDICT.", category: i.category, short: `${i.answer ? "TRUE" : "FALSE"}: ${i.claim}`, full: `${i.answer ? "TRUE" : "FALSE"}. ${i.explanation}`, quip: i.quip };
    case "question": return { title: "RECALL DRILL.", category: i.category, short: i.question, full: i.question, quip: "You have been told this. Answer in 15 minutes." };
    case "answer": return { title: "RECALL DRILL.", category: i.category, short: `${i.recall_answer} (${i.question})`, full: `${i.recall_answer}. ${i.full}`.replace(/\.\. /, ". "), quip: i.quip };
    default: return { title: "FACT.", category: i.category, short: i.short, full: i.full, quip: i.quip };
  }
}
function resumeLine(s) { return `Facts resume at ${String(s.wake).padStart(2, "0")}00.`; }

// ---------- drawing ----------
function addLine(stack, text, font, lines, scale) {
  const t = stack.addText(text);
  t.font = font;
  t.lineLimit = lines;
  t.minimumScaleFactor = scale;
  return t;
}
function buildLockScreen(w, v, asleep, s) {
  w.setPadding(0, 0, 0, 0);
  addLine(w, asleep ? resumeLine(s) : `${v.title} · ${v.category}`, Font.boldSystemFont(11), 1, 0.7);
  w.addSpacer(1);
  addLine(w, v.short, Font.mediumSystemFont(13), 3, 0.65);
}
function buildHomeScreen(w, v, asleep, s, family) {
  const small = family === "small", large = family === "large" || family === "extraLarge";
  const ink = Color.dynamic(new Color("#2b1a20"), new Color("#f6ecef"));
  const beet = Color.dynamic(new Color("#8a1538"), new Color("#ef7f9f"));
  w.backgroundColor = Color.dynamic(new Color("#fbf5f2"), new Color("#23141a"));
  w.setPadding(14, 14, 14, 14);
  addLine(w, `${v.title} · ${v.category}`, Font.heavySystemFont(small ? 11 : 13), 1, 0.6).textColor = beet;
  w.addSpacer(small ? 4 : 6);
  addLine(w, small ? v.short : v.full, Font.semiboldSystemFont(large ? 22 : small ? 14 : 15), large ? 9 : small ? 6 : 5, 0.6).textColor = ink;
  w.addSpacer();
  const footer = asleep ? resumeLine(s) : v.quip;
  if (footer && (!small || asleep)) {
    const t = addLine(w, footer, Font.italicSystemFont(large ? 16 : small ? 10 : 12), large ? 4 : 2, 0.7);
    t.textColor = ink;
    t.textOpacity = 0.75;
  }
}
function buildWidget(entry, at, now, s, family) {
  const w = new ListWidget();
  const v = describe(entry);
  if (family === "accessoryRectangular") buildLockScreen(w, v, at.asleep, s);
  else buildHomeScreen(w, v, at.asleep, s, family);
  w.refreshAfterDate = nextRefresh(now, s);
  return w;
}

// ---------- main ----------
async function main(now) {
  const s = parseSettings(args.widgetParameter);
  const db = store();
  await syncDecks(db, now, s);
  const at = slotFor(now, s);
  const entry = pickEntry(db, at);
  if (config.runsInWidget || config.runsInAccessoryWidget) {
    Script.setWidget(buildWidget(entry, at, now, s, config.widgetFamily));
  } else {
    // Opened in the app (or by tapping the widget): show everything, with the source.
    const v = describe(entry), a = new Alert();
    a.title = `${v.title} · ${v.category}`;
    a.message = [v.full, v.quip].filter(Boolean).join("\n\n");
    const url = entry.item.source_url;
    // The source would give away the answer to a claim or question.
    const showSource = url && entry.phase !== "claim" && entry.phase !== "question";
    if (showSource) a.addAction("Source: " + entry.item.source_title);
    a.addCancelAction("Dismissed.");
    if (await a.presentAlert() === 0 && showSource) await Safari.openInApp(url);
  }
  Script.complete();
}
if (typeof FACT_TEST === "undefined") await main(new Date());
