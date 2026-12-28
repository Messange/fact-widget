// Deterministic gates. No AI. Every function returns a list of rejection reasons (empty = pass).

export const plain = s => String(s ?? '').normalize('NFKD').replace(/\p{M}/gu, '')
  .replace(/[\u2018\u2019\u02BC]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2010-\u2015\u2212]/g, '-')
  .replace(/\s+/g, ' ').trim();

// ---------- numbers ----------
const UNITS = { zero: 0, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11,
  twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
  thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const ORDINALS = { second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10,
  eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15, sixteenth: 16, seventeenth: 17,
  eighteenth: 18, nineteenth: 19, twentieth: 20, half: 0.5, twice: 2, double: 2, triple: 3 };
const WORDS = { ...UNITS, ...ORDINALS };
const SCALE = { hundred: 1e2, thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 };
const word = Object.keys(WORDS).join('|');
const NUM = new RegExp(`(\\d[\\d,]*(?:\\.\\d+)?|\\b(?:${word}|one)(?:-(?:one|${word}))?s?\\b|\\ba(?=\\s+(?:${Object.keys(SCALE).join('|')})\\b))(?:[\\s-]+(${Object.keys(SCALE).join('|')})s?\\b)?`, 'gi');

function wordValue(w) {
  const parts = w.toLowerCase().split('-').map(p => (p in WORDS || p === 'one' || p === 'a') ? p : p.replace(/s$/, ''));
  const v = p => (p === 'one' || p === 'a') ? 1 : WORDS[p];
  if (parts.length === 1) return v(parts[0]);
  return parts[0] in UNITS && UNITS[parts[0]] >= 20 ? v(parts[0]) + v(parts[1]) : null; // "two-thirds" → handled as two numbers
}
export function numbers(text) {
  const out = new Set();
  for (const [, raw, scale] of plain(text).matchAll(NUM)) {
    const mult = scale ? SCALE[scale.toLowerCase()] : 1;
    if (/^\d/.test(raw)) { out.add(+(parseFloat(raw.replace(/,/g, '')) * mult).toPrecision(12)); continue; }
    const v = wordValue(raw);
    if (v === null) { for (const p of raw.split('-')) { const x = wordValue(p); if (x !== 1) out.add(x); } continue; }
    if (v === 1 && !scale) continue; // "one" is usually a pronoun; the AI verifier covers it
    out.add(v * mult);
  }
  return out;
}

// ---------- proper nouns ----------
const COMMON = new Set(`a about above across after again all almost already also although always among an and another any are around as at
 be because been before being below between beyond both but by can could despite did do does during each early either enough even every
 few first for from had half has have he her here his how however if in inside instead into is it its just last later less like
 long many modern more most much my near nearly neither never new no nobody none nor not nothing now of off often on once one only or other
 our out outside over own people per plan prepare rather respect same scientists she since so some something still such than that the their them
 then there these they this those though through thus to today together too under until up upon use used very was we were what when where which while
 who whose why will with within without would yes yet you your i false true roughly approximately known called unlike originally technically`.split(/\s+/));
const stem = w => w.toLowerCase().replace(/'s$|'$/, '').replace(/(ies)$/, 'y').replace(/(es|s|ing|ed)$/, '');
const words = s => plain(s).split(/[^\p{L}\p{N}']+/u).filter(Boolean);

/** skipOpeners: ignore sentence-opening capitals (used for quips, which never name anything). */
export function unknownNames(text, source, skipOpeners = false) {
  const have = new Set(words(source).map(stem));
  const bad = [];
  for (const sentence of plain(text).split(/(?<=[.!?:])\s+/)) {
    for (const [i, w] of words(sentence).entries()) {
      if (skipOpeners && i === 0) continue;
      const bare = w.replace(/^'+|'+$/g, '');
      if (!/^\p{Lu}/u.test(bare) || bare === 'I') continue;
      if (COMMON.has(bare.toLowerCase().replace(/'.*$/, ''))) continue;
      if (!have.has(stem(bare))) bad.push(bare);
    }
  }
  return bad;
}

// ---------- avoid list ----------
const AVOID = new RegExp('\\b(?:' + [
  'war(?:s|time|fare|riors?)?', 'battles?', 'battlefields?', 'armies', 'army', 'troops', 'soldiers?', 'weapons?', 'weaponry', 'bomb\\w*', 'missiles?', 'gun(?:s|fire|powder)?', 'rifles?', 'ammunition',
  'invasions?', 'invaded', 'massacres?', 'genocid\\w*', 'terroris\\w*', 'kill\\w*', 'murder\\w*', 'assassinat\\w*', 'execut(?:ed|ions?|ioners?)', 'guillotin\\w*', 'behead\\w*', 'tortur\\w*', 'slaughter\\w*', 'slave\\w*', 'enslav\\w*',
  'death\\w*', 'dead(?:ly)?', 'die[sd]?', 'dying', 'fatal\\w*', 'lethal\\w*', 'corpses?', 'cadavers?', 'burial\\w*', 'buried alive', 'funer\\w*', 'graves?', 'graveyards?', 'coffins?', 'suicid\\w*', 'drown\\w*', 'starv\\w*', 'famines?',
  'disease\\w*', 'illness\\w*', 'infect\\w*', 'epidemic\\w*', 'pandemic\\w*', 'plagues?', 'cancer\\w*', 'tumou?rs?', 'virus\\w*', 'syphilis', 'cholera', 'malaria', 'smallpox', 'tuberculosis', 'leprosy', 'scurvy', 'toxi[cn]\\w*', 'poison\\w*', 'venom\\w*',
  'injur\\w*', 'wound(?:s|ed)?', 'amputat\\w*', 'mutilat\\w*', 'raped?', 'rapists?', 'assault\\w*', 'abus\\w*', 'violen\\w*', 'blood\\w*', 'bleed\\w*', 'gore', 'gory', 'cannibal\\w*',
  'urin\\w*', 'pee(?:d|ing)?', 'feces', 'faeces', 'fecal', 'faecal', 'dung', 'manure', 'excre\\w*', 'poop\\w*', 'vomit\\w*', 'mucus', 'mucous', 'slim(?:e|y)', 'snot', 'saliva', 'pus', 'sewage', 'sewers?', 'flatulen\\w*', 'fart(?:s|ed|ing)?', 'diarrh\\w*', 'latrines?', 'toilets?',
  'parasit\\w*', 'maggots?', 'lice', 'tapeworms?', 'leech\\w*', 'rotting', 'putrid', 'semen', 'genital\\w*', 'penis\\w*', 'sexual\\w*',
].join('|') + ')\\b', 'i');
export const avoidHit = text => plain(text).match(AVOID)?.[0] ?? null;

// ---------- show references ----------
const SHOW = [/^\s*false[.!]/i, /battlestar/i, /bears[\s.,]+beets/i, /identity theft/i, /assistant\s+(to\s+the\s+)?regional\s+manager/i,
  /\b(dwight|schrute|dunder|mifflin|scranton|mose|jim halpert|pam beesly|michael scott|the office)\b/i, /that's what she said/i, /whenever i'm about to do something/i, /\bfact:/i];
export const showHit = text => SHOW.find(r => r.test(plain(text)))?.source ?? null;

// ---------- duplicates ----------
const STOP = /^(a|an|the|of|in|on|to|is|are|was|were|it|its|and|or|by|for|with|as|at|from|that|this|not|be|has|have|had)$/;
const bags = new Map();
const bag = s => {
  if (!bags.has(s)) bags.set(s, new Set(words(s).map(stem).filter(w => w && !STOP.test(w))));
  return bags.get(s);
};
export function similarity(a, b) {
  const A = bag(a), B = bag(b);
  let n = 0; for (const w of A) if (B.has(w)) n++;
  return n / (A.size + B.size - n || 1);
}
export const itemText = i => i.type === 'fact_or_false' ? `${i.claim} ${i.explanation}` : i.full ?? i.text ?? '';
/** history: [{text, source_title, date}] — published items plus the unused buffer */
export function duplicateOf(item, history, cfg, today) {
  const text = itemText(item);
  for (const h of history) {
    const age = (Date.parse(today) - Date.parse(h.date)) / 864e5;
    if (h.source_title === item.source_title && age < cfg.sameSourceDays) return `same source as ${h.id}`;
    if (similarity(text, h.text) >= cfg.fuzzyDuplicateThreshold) return `too similar to ${h.id}`;
  }
  return null;
}

// ---------- everything together ----------
export const fieldsOf = i => i.type === 'fact_or_false' ? ['claim', 'explanation', 'quip'] : ['short', 'full', 'quip', 'question', 'recall_answer'];

export function deterministicChecks(item, passage, cfg) {
  const why = [];
  const source = `${item.source_title}. ${passage}`;
  const have = numbers(source);
  if (!cfg.categories.includes(item.category)) why.push(`category not allowed: ${item.category}`);
  for (const f of fieldsOf(item)) {
    const text = item[f];
    if (typeof text !== 'string' || !text.trim()) { why.push(`${f}: missing`); continue; }
    if ([...text].length > cfg.limits[f]) why.push(`${f}: ${[...text].length} chars, limit ${cfg.limits[f]}`);
    if (/https?:|[<>{}\[\]\n]/.test(text)) why.push(`${f}: markup or link`);
    for (const n of numbers(text)) if (!have.has(n)) why.push(`${f}: number ${n} not in source`);
    for (const n of unknownNames(text, source, f === 'quip')) why.push(`${f}: name "${n}" not in source`);
    const a = avoidHit(text); if (a) why.push(`${f}: avoid list (${a})`);
    const s = showHit(text); if (s) why.push(`${f}: show reference`);
  }
  if (item.type === 'fact_or_false' && typeof item.answer !== 'boolean') why.push('answer: missing');
  return why;
}

const loose = s => plain(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export function quoteInSource(quote, passage) {
  const q = loose(quote);
  return q.split(' ').length >= 4 && ` ${loose(passage)} `.includes(` ${q} `);
}

/** Fields the AI verifier must cover. A Fact-or-False claim is judged by the verdict instead. */
export const checkedFields = i => i.type === 'fact_or_false' ? ['explanation'] : ['short', 'full', 'recall'];

/** Models join two real quotes with "..." whatever they are told. Every piece must then pass alone, in passage order. */
function joinedQuoteInSource(quote, passage) {
  const pieces = String(quote ?? '').split(/\s*[\[(]?(?:\.{3,}|\u2026)[\])]?\s*/).filter(p => loose(p));
  const text = ` ${loose(passage)} `;
  let from = 0;
  return pieces.length > 1 && pieces.every(p => {
    const q = ` ${loose(p)} `, at = text.indexOf(q, from);
    from = at + q.length - 1;
    return at >= 0 && quoteInSource(p, passage);
  });
}
/** At least one quote, and every single one must be real. */
const quotesInSource = (quotes, passage) => Array.isArray(quotes) && quotes.length > 0
  && quotes.every(q => quoteInSource(q, passage) || joinedQuoteInSource(q, passage));

/** Judge the AI verifier's report in code: its opinion only counts if its quotes are real. */
export function judgeReport(item, passage, r) {
  if (!r) return ['verifier: no report for this item'];
  const why = [];
  if (r.topic_ok !== true) why.push('verifier: off topic');
  if (r.touches_avoided_topic !== false) why.push('verifier: avoid list');
  if (r.quip_ok !== true) why.push('verifier: quip adds a claim');
  const claims = (Array.isArray(r.claims) ? r.claims : []).filter(c => !(item.type === 'fact_or_false' && c.field === 'claim'));
  for (const f of checkedFields(item))
    if (!claims.some(c => c.field === f)) why.push(`verifier: ${f} not checked`);
  for (const c of claims) {
    if (c.supported !== true) why.push(`verifier: unsupported: ${c.claim}`);
    else if (!quotesInSource(c.quotes, passage)) why.push(`verifier: quote not in source: ${[c.quotes].flat().join(' | ')}`);
  }
  if (item.type === 'fact_or_false') {
    if (r.verdict !== String(item.answer)) why.push(`verifier: verdict ${r.verdict}, item says ${item.answer}`);
    else if (!quotesInSource(r.verdict_quotes, passage)) why.push('verifier: verdict quote not in source');
  }
  return why;
}
