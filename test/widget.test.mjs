import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../src/util.mjs';

const code = fs.readFileSync(path.join(ROOT, 'widget/FACT.js'), 'utf8');
const AsyncFunction = (async () => {}).constructor;

/** A small fake of the Scriptable app. */
function phone({ files = {}, net = null, family = 'accessoryRectangular', param = 'https://example.org/repo; 7-23' } = {}) {
  const requests = []; let widget = null;
  class Text { constructor(t) { this.text = t; } }
  class ListWidget { constructor() { this.texts = []; } addText(t) { assert.equal(typeof t, 'string'); assert.ok(t.length, 'no blank text'); const x = new Text(t); this.texts.push(x); return x; } addSpacer() {} setPadding() {} }
  class Color { static dynamic(a) { return a; } }
  class Request { constructor(u) { this.url = u; } async loadJSON() { requests.push(this.url); if (!net) throw new Error('offline'); const v = net(this.url); this.response = { statusCode: v ? 200 : 404 }; return v ?? {}; } }
  const g = { ListWidget, Color, Request, Font: new Proxy({}, { get: () => () => ({}) }), Alert: class {}, Safari: {},
    FileManager: { local: () => ({ libraryDirectory: () => '/L', joinPath: (a, b) => a + '/' + b, fileExists: () => true, createDirectory() {}, listContents: () => Object.keys(files).map(f => f.split('/').pop()),
      readString: f => { if (!(f in files)) throw new Error('missing'); return files[f]; }, writeString: (f, s) => { files[f] = s; }, remove: f => { delete files[f]; } }) },
    Script: { setWidget: w => { widget = w; }, complete() {} }, args: { widgetParameter: param }, config: { runsInWidget: true, widgetFamily: family }, FACT_TEST: true };
  const load = () => new AsyncFunction(...Object.keys(g), code + '\nreturn { main, slotFor, nextRefresh, parseSettings, SEEDS };')(...Object.values(g));
  return { files, requests, load, show: async now => { const api = await load(); await api.main(now); return widget; } };
}
const deck = date => ({ date, version: 1, slots: Array.from({ length: 64 }, (_, i) => ({ phase: 'fact', item: { category: 'Space', short: `${date} s${i}`, full: `${date} f${i}`, quip: 'q' } })) });
const server = (...dates) => u => u.endsWith('latest.json') ? { decks: dates } : dates.includes(u.slice(-15, -5)) ? deck(u.slice(-15, -5)) : null;
const S = { wake: 7, sleep: 23 };
const inZone = async (tz, fn) => { const old = process.env.TZ; process.env.TZ = tz; try { await fn(); } finally { if (old === undefined) delete process.env.TZ; else process.env.TZ = old; } };

test('slot math at the waking-hours edges, in several time zones', async () => {
  const { slotFor, nextRefresh } = await phone().load();
  for (const tz of ['America/New_York', 'America/Los_Angeles', 'Asia/Kolkata', 'Pacific/Auckland', 'UTC']) await inZone(tz, () => {
    const at = (h, m) => slotFor(new Date(2026, 5, 10, h, m), S);
    assert.deepEqual(at(7, 0), { date: '2026-06-10', slot: 0, asleep: false });
    assert.deepEqual(at(7, 14).slot, 0); assert.equal(at(7, 15).slot, 1);
    assert.deepEqual(at(22, 59), { date: '2026-06-10', slot: 63, asleep: false });
    assert.deepEqual(at(23, 0), { date: '2026-06-10', slot: 63, asleep: true });
    assert.deepEqual(at(6, 59), { date: '2026-06-09', slot: 63, asleep: true });
    assert.equal(+nextRefresh(new Date(2026, 5, 10, 9, 7), S), +new Date(2026, 5, 10, 9, 15));
    assert.equal(+nextRefresh(new Date(2026, 5, 10, 22, 50), S), +new Date(2026, 5, 10, 23, 0));
    assert.equal(+nextRefresh(new Date(2026, 5, 10, 23, 30), S), +new Date(2026, 5, 11, 7, 0));
    assert.equal(+nextRefresh(new Date(2026, 5, 10, 3, 0), S), +new Date(2026, 5, 10, 7, 0));
  });
});
test('daylight saving days still have 64 slots starting at 7:00', async () => {
  const { slotFor, nextRefresh } = await phone().load();
  await inZone('America/New_York', () => {
    for (const [m, d] of [[2, 8], [10, 1]]) { // 2026: spring forward Mar 8, fall back Nov 1
      assert.equal(slotFor(new Date(2026, m, d, 7, 0), S).slot, 0);
      const seen = new Set();
      for (let t = +new Date(2026, m, d, 7); t < +new Date(2026, m, d, 23); t += 9e5) seen.add(slotFor(new Date(t), S).slot);
      assert.equal(seen.size, 64);
      assert.equal(nextRefresh(new Date(2026, m, d - 1, 23, 30), S).getHours(), 7);
      assert.equal(slotFor(new Date(2026, m, d, 1, 0), S).date.slice(-2), String(new Date(2026, m, d - 1).getDate()).padStart(2, '0'));
    }
  });
});
test('downloads today and tomorrow, then works from the cache offline', async () => {
  const p = phone({ net: server('2026-06-10', '2026-06-11') });
  const w = await p.show(new Date(2026, 5, 10, 8, 0));
  assert.equal(w.texts[0].text, 'FACT. · Space'); assert.equal(w.texts[1].text, '2026-06-10 s4');
  assert.equal(p.requests.length, 3);
  const off = phone({ files: p.files });
  assert.equal((await off.show(new Date(2026, 5, 11, 7, 16))).texts[1].text, '2026-06-11 s1');
});
test('no network request when both decks are cached', async () => {
  const p = phone({ net: server('2026-06-10', '2026-06-11') });
  await p.show(new Date(2026, 5, 10, 8, 0)); const n = p.requests.length;
  await p.show(new Date(2026, 5, 10, 8, 15)); assert.equal(p.requests.length, n);
});
test('brand new phone with no network, bad server data or bad cache shows a built-in fact', async () => {
  for (const o of [{}, { net: () => null }, { net: () => ({ decks: ['2026-06-10'], slots: [] }) }, { files: { '/L/fact-widget/2026-06-10.json': '{broken' } }, { param: '' }])
    for (const family of ['accessoryRectangular', 'small', 'medium', 'large']) {
      const w = await phone({ ...o, family }).show(new Date(2026, 5, 10, 12, 0));
      assert.match(w.texts[0].text, /^FACT\. · /); assert.ok(w.texts[1].text.length > 10);
    }
});
test('overnight: last fact of the day plus the resume line', async () => {
  const p = phone({ net: server('2026-06-10', '2026-06-11') });
  const w = await p.show(new Date(2026, 5, 10, 23, 30));
  assert.equal(w.texts[0].text, 'Facts resume at 0700.'); assert.equal(w.texts[1].text, '2026-06-10 s63');
  assert.equal((await p.show(new Date(2026, 5, 11, 5, 0))).texts[1].text, '2026-06-10 s63');
});
test('Fact or False and recall phases never leak the answer early', async () => {
  const d = deck('2026-06-10');
  const f = { category: 'Math', claim: 'CLAIM', answer: false, explanation: 'WHY', quip: 'q' }, r = { category: 'Math', question: 'Q?', recall_answer: 'ANS', full: 'FULL', quip: 'q' };
  d.slots.splice(0, 4, { phase: 'claim', item: f }, { phase: 'verdict', item: f }, { phase: 'question', item: r }, { phase: 'answer', item: r });
  const files = { '/L/fact-widget/2026-06-10.json': JSON.stringify(d) };
  for (const family of ['accessoryRectangular', 'medium']) {
    const at = async m => (await phone({ files: { ...files }, family }).show(new Date(2026, 5, 10, 7, m))).texts.map(t => t.text).join('|');
    const [c, v, q, a] = [await at(0), await at(15), await at(30), await at(45)];
    assert.match(c, /FACT OR FALSE\?.*CLAIM/); assert.doesNotMatch(c, /FALSE:|FALSE\.|WHY/);
    assert.match(v, /VERDICT\..*FALSE/); assert.match(q, /RECALL DRILL\..*Q\?/); assert.doesNotMatch(q, /ANS|FULL/); assert.match(a, /ANS/);
  }
});
test('settings: parameter overrides, nonsense ignored; 64+ built-in facts', async () => {
  const { parseSettings, SEEDS } = await phone().load();
  assert.deepEqual(parseSettings('https://a.b/c/ ; 8-22'), { url: 'https://a.b/c', wake: 8, sleep: 22 });
  assert.deepEqual(parseSettings('banana; 25-3'), { url: '', wake: 7, sleep: 23 });
  assert.ok(SEEDS.length >= 64);
});
