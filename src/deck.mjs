import { shuffle, daysBetween } from './util.mjs';

const strip = ({ question, recall_answer, ...rest }) => rest;

/** Which past facts to drill today: due 7-, then 3-, then 1-day recalls, plus a few new tracks. */
export function pickRecalls(tracks, date, cfg) {
  const picks = [];
  const due = tracks.filter(t => t.done > 0 && t.done < cfg.recallDays.length && daysBetween(t.firstShown, date) >= cfg.recallDays[t.done] && t.last !== date)
    .sort((a, b) => b.done - a.done || a.firstShown.localeCompare(b.firstShown));
  picks.push(...due.slice(0, cfg.mix.recallPairs));
  const age = t => daysBetween(t.firstShown, date);
  const fresh = shuffle(tracks.filter(t => t.done === 0 && age(t) >= cfg.recallDays[0] && age(t) <= 2), date);
  picks.push(...fresh.slice(0, Math.min(cfg.mix.newRecallTracksPerDay, cfg.mix.recallPairs - picks.length)));
  return picks;
}

/**
 * Build one day. Returns {deck, used, recalls, reused} or null if 64 slots cannot be filled honestly.
 * buffer: verified unused items. older: items from past decks, least recently shown first.
 */
export function buildDeck(date, buffer, tracks, older, cfg) {
  const N = cfg.slotsPerDay;
  const recalls = pickRecalls(tracks, date, cfg);
  const fof = buffer.filter(i => i.type === 'fact_or_false').slice(0, cfg.mix.factOrFalsePairs);
  let room = N - 2 * (recalls.length + fof.length);
  const facts = buffer.filter(i => i.type === 'fact').slice(0, room);
  room -= facts.length;
  const usedIds = new Set([...fof, ...facts].map(i => i.id));
  // Short on plain facts: use spare Fact or False pairs, then repeats from older decks.
  const extraFof = buffer.filter(i => i.type === 'fact_or_false' && !usedIds.has(i.id)).slice(0, Math.floor(room / 2));
  room -= 2 * extraFof.length;
  const reused = older.filter(i => i.type === 'fact').slice(0, room);
  room -= reused.length;
  if (room > 0) return null;

  const blocks = shuffle([
    ...facts.map(i => [{ phase: 'fact', item: strip(i) }]),
    ...reused.map(i => [{ phase: 'fact', item: strip(i) }]),
    ...[...fof, ...extraFof].map(i => [{ phase: 'claim', item: i }, { phase: 'verdict', item: i }]),
    ...recalls.map(t => {
      const item = { id: `${t.item.id}-r${cfg.recallDays[t.done]}`, type: 'recall', category: t.item.category, question: t.item.question,
        recall_answer: t.item.recall_answer, full: t.item.full, quip: t.item.quip, refers_to: t.item.id,
        source_title: t.item.source_title, source_url: t.item.source_url, verified: t.item.verified, seed: false };
      return [{ phase: 'question', item }, { phase: 'answer', item }];
    }),
  ], date);
  // Avoid the same category, or two two-slot items, back to back where possible.
  const slots = [];
  while (blocks.length) {
    const prev = slots.at(-1);
    let k = blocks.findIndex(b => !prev || (b[0].item.category !== prev.item.category && !(b.length > 1 && prev.phase !== 'fact')));
    if (k < 0) k = 0;
    slots.push(...blocks.splice(k, 1)[0]);
  }
  if (slots.length !== N) throw new Error(`deck ${date} has ${slots.length} slots`);
  return { deck: { date, version: 1, slots }, used: [...fof, ...extraFof, ...facts], recalls, reused: reused.length };
}
