import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadConfig, readJSON, writeJSON, dateIn, addDays, daysBetween } from './util.mjs';
import { ModelChain, usageReport } from './llm.mjs';
import { wikiClient, refreshPool, pickTitles, fetchPassages } from './wikipedia.mjs';
import { produce, historyEntry } from './pipeline.mjs';
import { buildDeck } from './deck.mjs';

export async function runDaily({ root = ROOT, cfg = loadConfig(), now = new Date(), dryRun = false, fetchFn = fetch, wait, env = process.env, log = console.log } = {}) {
  const f = (...p) => path.join(root, ...p);
  const today = dateIn(cfg.timeZone, now), tomorrow = addDays(today, 1);
  const problems = [];
  const buffer = readJSON(f('state/buffer.json'), []);
  const history = readJSON(f('state/history.json'), []);
  const tracks = readJSON(f('state/recall.json'), []);
  const seen = readJSON(f('state/seen.json'), {});
  const pool = readJSON(f('state/pool.json'), {});
  let usage = readJSON(f('state/usage.json'), {});
  usage = { date: today, serial: usage.date === today ? usage.serial : 0, models: usage.models ?? {} };

  const missing = [today, tomorrow].filter(d => !fs.existsSync(f('deck', d + '.json')));
  if (!missing.length && buffer.length >= cfg.bufferTarget / 2 && !dryRun) { log('Decks are up to date.'); return { published: [], problems }; }

  // ---- 1–3: sources, generation, verification ----
  const accepted = [], rejected = [];
  const opts = { fetchFn, env, log, now, ...(wait && { wait }) };
  const generator = new ModelChain(cfg.generators, cfg, usage.models, opts);
  const verifier = new ModelChain(cfg.verifiers, cfg, usage.models, opts);
  if (cfg.usage.paused) log('Paused in config.json: no AI requests. Decks use saved facts only.');
  else try {
    generator.requireKeys('generator'); 
    verifier.requireKeys('verifier');
    const api = wikiClient(cfg, fetchFn, wait);
    for (const e of await refreshPool(api, pool, JSON.parse(fs.readFileSync(path.join(ROOT, 'categories.json'))), cfg, today)) log('pool: ' + e);
    const known = [...history, ...buffer.map(i => historyEntry(i, today))];
    const counter = { n: usage.serial * 3 };
    let ready = [];
    const want = dryRun ? 6 : cfg.bufferTarget;
    const stopAt = Date.now() + cfg.maxRunMinutes * 60000; // finish and save well before the host's job timeout
    while ((dryRun ? 0 : buffer.length) + accepted.length < want) {
      if (Date.now() > stopAt) { log('time budget used'); break; }
      while (ready.length < cfg.generatorBatch) {
        const picks = pickTitles(pool, seen, 20, today, cfg);
        if (!picks.length) break;
        const got = await fetchPassages(api, picks, cfg);
        for (const p of [...picks, ...got]) seen[p.title] = today; // tried, whether or not it was usable
        ready.push(...got);
      }
      if (!ready.length) throw new Error('No unused source articles left: add categories to categories.json');
      const r = await produce({ generator, verifier, sources: ready.splice(0, cfg.generatorBatch), cfg, known, today, counter,
        nextId: () => `${today}-${String(++usage.serial).padStart(4, '0')}` });
      accepted.push(...r.accepted); rejected.push(...r.rejected);
      log(`batch: ${r.accepted.length} accepted, ${r.rejected.length} rejected, ${r.skipped} skipped`);
      if (r.error) throw r.error;
      if (dryRun) break;
    }
  } catch (e) {
    // Running out of today's budget is normal once the buffer holds enough; build and judge below.
    if (!/daily budget used\)$/.test(e.message)) problems.push(e.message);
    log('generation stopped: ' + e.message);
  }

  for (const line of usageReport(usage.models, cfg, now)) log('usage: ' + line);

  if (dryRun) {
    for (const i of accepted) log('\nACCEPTED ' + JSON.stringify(i, null, 1));
    for (const r of rejected) log('\nREJECTED ' + r.reasons.join(' | ') + '\n  ' + JSON.stringify(r.item));
    log(`\nDry run: ${accepted.length} accepted, ${rejected.length} rejected. Nothing was written.`);
    return { accepted, rejected, problems };
  }

  // ---- 4: decks ----
  buffer.push(...accepted);
  const published = [];
  for (const date of missing) {
    const built = buildDeck(date, buffer, tracks, olderItems(f('deck'), date), cfg);
    if (!built) { (cfg.usage.paused ? log : m => problems.push(m))(`Not enough verified items for a full ${date} deck (${buffer.length} in buffer). Nothing partial was published.`); break; }
    const used = new Set(built.used.map(i => i.id));
    buffer.splice(0, buffer.length, ...buffer.filter(i => !used.has(i.id)));
    for (const i of built.used) {
      history.push(historyEntry(i, date));
      if (i.type === 'fact') tracks.push({ item: i, firstShown: date, done: 0 });
    }
    for (const t of built.recalls) { t.done++; t.last = date; }
    if (built.reused) problems.push(`${date}: ${built.reused} slots repeat older facts because the buffer ran low.`);
    writeJSON(f('deck', date + '.json'), built.deck);
    published.push(date);
  }

  // ---- 5: publish pointers, state, housekeeping ----
  const decks = [today, tomorrow].filter(d => fs.existsSync(f('deck', d + '.json')));
  if (published.length) writeJSON(f('deck/latest.json'), { version: 1, updated: now.toISOString(), today: decks[0], tomorrow: decks[1] ?? null, decks });
  if (rejected.length) {
    const file = f('log', today + '.json');
    writeJSON(file, [...readJSON(file, []), ...rejected]);
  }
  const last = cfg.recallDays.at(-1);
  writeJSON(f('state/recall.json'), tracks.filter(t => t.done < cfg.recallDays.length && daysBetween(t.firstShown, today) <= (t.done ? last + 14 : 3)));
  writeJSON(f('state/buffer.json'), buffer);
  writeJSON(f('state/history.json'), history);
  writeJSON(f('state/seen.json'), Object.fromEntries(Object.entries(seen).filter(([, d]) => daysBetween(d, today) < cfg.sameSourceDays)));
  writeJSON(f('state/pool.json'), pool);
  writeJSON(f('state/usage.json'), usage);
  writeJSON(f('state/status.json'), { at: now.toISOString(), accepted: accepted.length, rejected: rejected.length, buffer: buffer.length, published, problems });
  for (const dir of ['deck', 'log']) if (fs.existsSync(f(dir))) for (const name of fs.readdirSync(f(dir)))
    if (/^\d{4}-\d\d-\d\d\.json$/.test(name) && daysBetween(name.slice(0, 10), today) > cfg.keepDeckDays) fs.unlinkSync(f(dir, name));
  log(`accepted ${accepted.length}, rejected ${rejected.length}, buffer ${buffer.length}, published ${published.join(', ') || 'nothing'}`);
  for (const p of problems) log('PROBLEM: ' + p);
  return { published, accepted, rejected, problems };
}

/** Facts from published decks, least recently shown first. */
function olderItems(dir, before) {
  const map = new Map();
  if (fs.existsSync(dir)) for (const n of fs.readdirSync(dir).filter(n => /^\d{4}-\d\d-\d\d\.json$/.test(n) && n.slice(0, 10) < before).sort())
    for (const s of readJSON(path.join(dir, n)).slots) if (s.phase === 'fact') { map.delete(s.item.id); map.set(s.item.id, s.item); }
  return [...map.values()];
}

if (process.argv[1] === import.meta.filename) await runDaily({ dryRun: process.argv.includes('--dry-run') });
