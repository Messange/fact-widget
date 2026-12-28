import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runDaily } from '../src/daily.mjs';
import { ModelChain } from '../src/llm.mjs';
import { judgeReport } from '../src/checks.mjs';
import { loadConfig, readJSON, addDays, daysBetween } from '../src/util.mjs';
import { parseHooks } from '../src/wikipedia.mjs';

const letters = n => String(n).split('').map(d => 'bcdfghjklm'[d]).join('a') + 'o';
const passageOf = t => { const w = letters(t.split(' ')[1]); return `The ${w} plant grows ${w}ish leaves near ${w}ville rivers and keeps its ${w}ic color all year. ` + 'It is a sturdy crop that farmers like. '.repeat(14); };
const res = (body, status = 200, headers = {}) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers });

/** Fake Wikipedia, Gemini and Groq. */
function world({ bad = () => false, llmDown = () => false } = {}) {
  let cat = 0; const calls = { wiki: 0, gen: 0, ver: 0 };
  const fetchFn = async (url, o) => {
    if (url.includes('wikipedia')) {
      calls.wiki++;
      const q = new URL(url).searchParams;
      if (q.get('action') === 'parse') return res({ parse: { wikitext: "* ... that '''[[Art 999999|x]]''' exists?" } });
      if (q.get('list')) { const b = cat++ * 100; return res({ query: { categorymembers: Array.from({ length: 100 }, (_, i) => ({ title: `Art ${b + i}` })) } }); }
      return res({ query: { pages: q.get('titles').split('|').map(t => ({ title: t, extract: passageOf(t), revisions: [{ revid: 7 }] })) } });
    }
    if (llmDown(url)) return res('quota', 429, { 'retry-after': '9999' });
    const body = JSON.parse(o.body), user = body.messages[1].content;
    const reply = x => res({ choices: [{ message: { content: JSON.stringify(x) } }] });
    if (body.response_format.json_schema.name === 'items') {
      calls.gen++;
      return reply({ items: [...user.matchAll(/ARTICLE (\d+)\nkind: (\w+)\ntitle: Art (\d+)/g)].map(([, i, , n]) => { const w = letters(n);
        return { index: +i, skip: false, category: ['Beets', 'Space', 'Math', 'History'][n % 4], short: `The ${w} plant grows ${w}ish leaves.`, full: `The ${w} plant grows ${w}ish leaves near ${w}ville rivers.` + (bad(+n) ? ' It has 77 roots.' : ''),
          question: `Where do ${w}ish leaves grow?`, recall_answer: `near ${w}ville rivers`, claim: `The ${w} plant grows leaves.`, explanation: `The ${w} plant grows ${w}ish leaves near ${w}ville rivers.`, quip: 'Sturdy.' }; }) });
    }
    calls.ver++;
    assert.ok(!user.includes('"answer"'), 'verifier must not see the intended answer');
    return reply({ results: [...user.matchAll(/CASE (\d+)\nPASSAGE \([^)]*\): (The \S+ plant grows \S+ leaves near)/g)].map(([, i, q]) => ({ index: +i,
      claims: ['short', 'full', 'explanation', 'recall'].map(field => ({ field, claim: 'c', supported: true, quotes: [q] })), verdict: 'true', verdict_quotes: [q], topic_ok: true, touches_avoided_topic: false, quip_ok: true })) });
  };
  return { fetchFn, calls };
}
const env = { GEMINI_API_KEY: 'x', GROQ_API_KEY: 'y' };
// No pacing in tests; real limits stay in config.json.
const cfg = loadConfig(); cfg.wikipedia.minIntervalMs = 0; for (const s of [...cfg.generators, ...cfg.verifiers]) s.minIntervalMs = 0;
const run = (root, day, w, e = env) => runDaily({ root, cfg, now: new Date(day + 'T08:30:00Z'), fetchFn: w.fetchFn, wait: async () => {}, env: e, log: () => {} });
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'fact-'));

function checkDeck(d) {
  assert.equal(d.slots.length, 64);
  d.slots.forEach((s, i) => {
    assert.ok(s.item.verified?.verifier, 'published items are verified'); assert.ok(!s.item.seed);
    assert.notEqual(s.item.verified.generator, s.item.verified.verifier);
    if (s.phase === 'claim') assert.deepEqual([d.slots[i + 1].phase, d.slots[i + 1].item.id], ['verdict', s.item.id]);
    if (s.phase === 'question') assert.deepEqual([d.slots[i + 1].phase, d.slots[i + 1].item.id], ['answer', s.item.id]);
  });
}

test('ten hands-off days: full decks, no repeats, recalls at 1/3/7 days', async () => {
  const root = temp(), w = world({ bad: n => n % 5 === 0 }), start = '2026-03-03'; // crosses the US DST change
  const first = {}, recalls = [];
  for (let k = 0; k < 10; k++) await run(root, addDays(start, k), w);
  let facts = 0;
  for (let k = 0; k <= 10; k++) {
    const date = addDays(start, k), d = readJSON(path.join(root, 'deck', date + '.json')); checkDeck(d);
    for (const s of d.slots) {
      if (s.phase === 'fact') { facts++; assert.ok(!first[s.item.id] || k < 2, 'no repeats after start-up'); first[s.item.id] ??= date; assert.doesNotMatch(s.item.full, /77/); }
      if (s.phase === 'question') recalls.push([+s.item.id.split('-r')[1], daysBetween(first[s.item.refers_to], date)]);
    }
  }
  assert.ok(facts > 400);
  for (const stage of [1, 3, 7]) assert.ok(recalls.some(r => r[0] === stage), `recall after ${stage} days happens`);
  for (const [stage, gap] of recalls) assert.ok(gap >= stage && gap <= stage + 2, `stage ${stage} shown after ${gap} days`);
  const rejected = fs.readdirSync(path.join(root, 'log')).flatMap(n => readJSON(path.join(root, 'log', n)));
  assert.ok(rejected.length && rejected.every(r => r.reasons.length));
  const latest = readJSON(path.join(root, 'deck/latest.json'));
  assert.deepEqual(latest.decks, [addDays(start, 9), addDays(start, 10)]);
});

test('no keys or dead providers: nothing published, reported loudly, no crash', async () => {
  const root = temp();
  const a = await run(root, '2026-03-01', world(), {});
  assert.deepEqual(a.published, []); assert.match(a.problems.join(), /GEMINI_API_KEY/); assert.ok(!fs.existsSync(path.join(root, 'deck/latest.json')));
  const b = await run(root, '2026-03-02', world({ llmDown: u => u.includes('groq') && true }));
  for (const d of b.published) checkDeck(readJSON(path.join(root, 'deck', d + '.json')));
});

test('an outage after a healthy start is covered by the buffer', async () => {
  const root = temp(), ok = world();
  for (const d of ['2026-03-01', '2026-03-02', '2026-03-03']) await run(root, d, ok);
  const r = await run(root, '2026-03-04', world({ llmDown: () => true }));
  assert.deepEqual(r.published, ['2026-03-05']); assert.ok(r.problems.length);
  checkDeck(readJSON(path.join(root, 'deck/2026-03-05.json')));
});

test('dry run writes nothing', async () => {
  const root = temp();
  const r = await runDaily({ root, cfg, now: new Date('2026-03-01T08:30Z'), dryRun: true, fetchFn: world().fetchFn, wait: async () => {}, env, log: () => {} });
  assert.ok(r.accepted.length); assert.deepEqual(fs.readdirSync(root), []);
});

test('model chain: falls back, respects the daily cap, never lets a model verify itself', async () => {
  const c = structuredClone(cfg), hits = [];
  c.generators[0].maxRequestsPerDay = 1;
  const fetchFn = async (u, o) => { hits.push(JSON.parse(o.body).model); return res({ choices: [{ message: { content: '{}' } }] }); };
  const chain = new ModelChain(c.generators, c, {}, { fetchFn, wait: async () => {}, env, log: () => {} });
  await chain.json('', '', 'x', {}); await chain.json('', '', 'x', {});
  assert.deepEqual(hits, [c.generators[0].model, c.generators[1].model]);
  assert.ok(chain.available('gemini/' + c.generators[1].model).every(s => s.model !== c.generators[1].model));
});

test('model chain: a badly formatted reply is retried, and never drops the model for the whole run', async () => {
  const hits = [], bad = () => res({ error: { code: 'json_validate_failed' } }, 400);
  let broken = 1;
  const fetchFn = async (u, o) => { const m = JSON.parse(o.body).model; hits.push(m);
    return m === cfg.verifiers[0].model && broken-- > 0 ? bad() : res({ choices: [{ message: { content: '{}' } }] }); };
  const chain = new ModelChain(cfg.verifiers, cfg, {}, { fetchFn, wait: async () => {}, env, log: () => {} });
  const [a, b] = cfg.verifiers.map(v => v.model);
  await chain.json('', '', 'x', {}); assert.deepEqual(hits.splice(0), [a, a]);
  broken = 3;
  await chain.json('', '', 'x', {}); assert.deepEqual(hits.splice(0), [a, a, a, b]);
  await chain.json('', '', 'x', {}); assert.deepEqual(hits.splice(0), [a]);
  const all = new ModelChain(cfg.verifiers, cfg, {}, { fetchFn: async () => bad(), wait: async () => {}, env, log: () => {} });
  await assert.rejects(all.json('', '', 'x', {}), /no usable model left.*json_validate_failed/);
});

test('usage limits: tokens, overall cap, provider reserve, pause and reset', async () => {
  const now = new Date('2026-03-02T07:30:00Z'); // still 1 March in California
  const make = (change = () => {}, headers = {}, usage = {}, at = now) => { const c = structuredClone(cfg), hits = [], waits = []; change(c);
    const fetchFn = async (u, o) => { hits.push(JSON.parse(o.body).model); return res({ choices: [{ message: { content: '{}' } }], usage: { total_tokens: 4000 } }, 200, headers); };
    return { hits, waits, usage, chain: new ModelChain(c.verifiers, c, usage, { fetchFn, wait: async ms => { waits.push(ms); }, env, log: () => {}, now: at }) }; };
  const ask = async (t, n) => { for (let i = 0; i < n; i++) await t.chain.json('', '', 'x', {}); return t.hits; };
  const [a, b, g] = cfg.verifiers.map(v => v.model);

  assert.deepEqual(await ask(make(c => { c.verifiers[0].maxTokensPerDay = 8000; }), 3), [a, a, b]);
  assert.deepEqual(await ask(make(() => {}, { 'x-ratelimit-remaining-requests': '5' }), 2), [a, b]);
  const capped = make(c => { c.usage.maxRequestsPerDay = 2; });
  await ask(capped, 2); await assert.rejects(ask(capped, 1), /daily budget used\)$/); assert.equal(capped.hits.length, 2);
  const paused = make(c => { c.usage.paused = true; });
  await assert.rejects(ask(paused, 1)); assert.equal(paused.hits.length, 0);
  const slow = make(); await ask(slow, 2);
  assert.ok(slow.waits[0] > 29000 && slow.waits[0] <= 30000, '4000 tokens at 8000 a minute need 30 s');

  const id = 'gemini/' + g, only = c => { c.verifiers = [{ ...c.verifiers[2], maxRequestsPerDay: 1 }]; }, usage = {};
  await ask(make(only, {}, usage), 1); assert.deepEqual(usage[id], { day: '2026-03-01', requests: 1, tokens: 4000 });
  await assert.rejects(ask(make(only, {}, usage), 1));
  await ask(make(only, {}, usage, new Date('2026-03-02T08:30:00Z')), 1); assert.equal(usage[id].day, '2026-03-02');
});

test('paused: no AI requests, saved facts still published, no failure email', async () => {
  const root = temp(), ok = world(), c = structuredClone(cfg); c.usage.paused = true;
  const go = (r, day, w) => runDaily({ root: r, cfg: c, now: new Date(day + 'T08:30:00Z'), fetchFn: w.fetchFn, wait: async () => {}, env, log: () => {} });
  for (const d of ['2026-03-01', '2026-03-02', '2026-03-03']) await run(root, d, ok);
  const w = world(), r = await go(root, '2026-03-04', w);
  assert.deepEqual([w.calls.gen, w.calls.ver, r.published, r.problems], [0, 0, ['2026-03-05'], []]);
  assert.deepEqual((await go(temp(), '2026-03-01', world())).problems, []);
});

test('verifier report: a listed "claim" is ignored for Fact or False only; everything else stays strict', () => {
  const passage = 'The plant grows green leaves near rivers.', quote = 'plant grows green leaves';
  const ok = field => ({ field, claim: 'c', supported: true, quotes: [quote] }), stray = { field: 'claim', claim: 'c', supported: false, quotes: [] };
  const r = { topic_ok: true, touches_avoided_topic: false, quip_ok: true, verdict: 'false', verdict_quotes: [quote] };
  const fof = { type: 'fact_or_false', answer: false }, fact = { type: 'fact' };
  assert.deepEqual(judgeReport(fof, passage, { ...r, claims: [stray, ok('explanation')] }), []);
  const quotes = (...q) => judgeReport(fof, passage, { ...r, claims: [{ ...ok('explanation'), quotes: q }] }).join();
  assert.equal(quotes(quote, 'green leaves near rivers'), '');
  const long = 'The oak is a tree. It was first planted here in 1820 by monks.';
  const joined = q => judgeReport(fof, long, { ...r, verdict_quotes: ['The oak is a tree'], claims: [{ ...ok('explanation'), quotes: [q] }] }).join();
  assert.equal(joined('The oak is a tree ... first planted here in 1820'), '');
  assert.equal(joined('The oak is a tree […] first planted here in 1820'), '');
  for (const bad of ['first planted here in 1820 ... The oak is a tree', 'The oak is a tree ... by monks', 'The oak is a tree ... planted here by the king', '...'])
    assert.match(joined(bad), /quote not in source/, bad);
  for (const bad of [[], [quote, 'leaves made of solid gold'], ['The plant ... near rivers'], [quote, 'rivers']]) assert.match(quotes(...bad), /quote not in source/);
  assert.match(judgeReport(fof, passage, { ...r, claims: [stray] }).join(), /explanation not checked/);
  assert.match(judgeReport({ ...fof, answer: true }, passage, { ...r, claims: [stray, ok('explanation')] }).join(), /verdict false/);
  assert.match(judgeReport(fact, passage, { ...r, claims: [ok('short'), ok('full'), ok('recall'), stray] }).join(), /unsupported/);
  assert.match(judgeReport(fact, passage, { ...r, claims: [ok('short'), ok('full')] }).join(), /recall not checked/);
  for (const v of [true, undefined]) assert.match(judgeReport(fof, passage, { ...r, touches_avoided_topic: v, claims: [ok('explanation')] }).join(), /avoid list/);
});

test('Did You Know hooks: picks the bold article', () => {
  assert.deepEqual(parseHooks("* ... that some people put '''[[Car lashes|eyelashes on their cars]]''' in [[China]]?\n* other"), ['Car lashes']);
});
