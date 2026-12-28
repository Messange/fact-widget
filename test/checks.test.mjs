import test from 'node:test';
import assert from 'node:assert/strict';
import { numbers, unknownNames, avoidHit, showHit, quoteInSource, similarity, duplicateOf, deterministicChecks, judgeReport } from '../src/checks.mjs';
import { loadConfig } from '../src/util.mjs';
const cfg = loadConfig();
const passage = 'Beetroot is the taproot of Beta vulgaris. In 1747 the chemist Andreas Marggraf extracted sugar from beets. The plant has 18 chromosomes and grew in Babylon about 5,000 years ago. Its color comes from betalains.';
const item = (o = {}) => ({ type: 'fact', category: 'Beets', short: 'Sugar was extracted from beets in 1747.', full: 'In 1747 the chemist Andreas Marggraf extracted sugar from beets.', quip: 'Good man.',
  question: 'When was sugar first extracted from beets?', recall_answer: '1747', source_title: 'Beetroot', source_url: 'x', ...o });
const report = (o = {}) => ({ claims: ['short', 'full', 'recall'].map(field => ({ field, claim: 'c', supported: true, quotes: ['In 1747 the chemist Andreas Marggraf extracted sugar'] })),
  verdict: 'not_stated', verdict_quotes: [], topic_ok: true, touches_avoided_topic: false, quip_ok: true, ...o });

test('numbers are normalized', () => {
  assert.deepEqual([...numbers('5,000 and 5000')], [5000]);
  assert.deepEqual([...numbers('5 million')], [5e6]);
  assert.deepEqual([...numbers('the sixteenth, twenty-three')], [16, 23]);
  assert.deepEqual([...numbers('one of them')], []);
  assert.deepEqual([...numbers('the 1970s')], [1970]);
});
test('good item passes every gate', () => {
  assert.deepEqual(deterministicChecks(item(), passage, cfg), []);
  assert.deepEqual(judgeReport(item(), passage, report()), []);
});
test('planted wrong number, scale and name are rejected', () => {
  assert.match(deterministicChecks(item({ full: 'In 1748 the chemist Andreas Marggraf extracted sugar.' }), passage, cfg).join(), /1748/);
  assert.match(deterministicChecks(item({ full: 'It grew in Babylon 5 million years ago.' }), passage, cfg).join(), /5000000/);
  assert.match(deterministicChecks(item({ full: 'Napoleon extracted sugar from beets.' }), passage, cfg).join(), /Napoleon/);
});
test('length, category and missing fields are rejected', () => {
  assert.match(deterministicChecks(item({ short: 'beet '.repeat(20) }), passage, cfg).join(), /limit 80/);
  assert.match(deterministicChecks(item({ category: 'Sports' }), passage, cfg).join(), /category/);
  assert.match(deterministicChecks(item({ quip: '' }), passage, cfg).join(), /quip: missing/);
});
test('avoid list catches banned topics but not lookalikes', () => {
  for (const s of ['the Great Emu War', 'it was fatal', 'Roman urine laundry', 'hagfish slime', 'the guillotine', 'Panama disease', 'buried in a grave']) assert.ok(avoidHit(s), s);
  for (const s of ['farther away', 'warm soil', 'rapeseed oil', 'a farthing', 'the diet of goats', 'award', 'software', 'begun']) assert.equal(avoidHit(s), null, s);
});
test('show catchphrases are rejected', () => {
  assert.ok(showHit('Bears. Beets. Battlestar Galactica.')); assert.ok(showHit('False. Black bear.')); assert.equal(showHit('Beets grow well here.'), null);
});
test('verifier: unsupported claims, invented quotes and skipped fields are rejected', () => {
  const bad = report(); bad.claims[1] = { ...bad.claims[1], supported: false };
  assert.match(judgeReport(item(), passage, bad).join(), /unsupported/);
  const fake = report(); fake.claims[0] = { ...fake.claims[0], quotes: ['beets were invented by a wizard'] };
  assert.match(judgeReport(item(), passage, fake).join(), /quote not in source/);
  assert.match(judgeReport(item(), passage, report({ claims: report().claims.slice(1) })).join(), /short not checked/);
  assert.ok(judgeReport(item(), passage, undefined).length);
  assert.ok(judgeReport(item(), passage, report({ touches_avoided_topic: true })).length);
});
test('Fact or False: verdict must match and be proven, "not stated" is rejected', () => {
  const f = { type: 'fact_or_false', category: 'Beets', claim: 'Marggraf extracted sugar from beets in Babylon.', answer: false, explanation: 'x', quip: 'x' };
  const r = o => report({ claims: [{ field: 'explanation', claim: 'c', supported: true, quotes: ['color comes from betalains'] }], verdict: 'false', verdict_quotes: ['grew in Babylon about 5,000 years ago'], ...o });
  assert.deepEqual(judgeReport(f, passage, r()), []);
  assert.ok(judgeReport(f, passage, r({ verdict: 'not_stated' })).length);
  assert.ok(judgeReport(f, passage, r({ verdict: 'true' })).length);
  assert.ok(judgeReport(f, passage, r({ verdict_quotes: ['made up words right here'] })).length);
});
test('quotes tolerate punctuation, not different words', () => {
  assert.ok(quoteInSource('grew in Babylon about 5000 years', 'It grew in Babylon about 5000 years ago'));
  assert.ok(!quoteInSource('Babylon', passage));
});
test('duplicates: same source within 60 days, and similar wording', () => {
  const h = [{ id: 'a', text: 'In 1747 Andreas Marggraf extracted sugar from beets.', source_title: 'Marggraf', date: '2026-01-01' }];
  assert.match(duplicateOf(item(), h, cfg, '2026-12-01'), /similar/);
  const other = item({ full: 'Goats have rectangular pupils.' });
  assert.match(duplicateOf(other, [{ ...h[0], source_title: 'Beetroot' }], cfg, '2026-02-01'), /same source/);
  assert.equal(duplicateOf(other, [{ ...h[0], source_title: 'Beetroot' }], cfg, '2026-06-01'), null);
  assert.ok(similarity('goats have rectangular pupils', 'beets are red') < 0.1);
});
test('sentence-opening capitals: ordinary words pass, unknown names do not', () => {
  assert.deepEqual(unknownNames('The plant has roots.', passage), []);
  assert.deepEqual(unknownNames('Einstein liked beets.', passage), ['Einstein']);
});
