// node src/import-seeds.mjs facts.txt  — turns `Category|text` lines into a draft for seeds/seeds.txt.
// Drops facts that break the avoid list. Lines marked TODO still need a short version or a quip.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadConfig } from './util.mjs';
import { avoidHit, showHit } from './checks.mjs';
const cfg = loadConfig(), keep = [], drop = [];
for (const line of fs.readFileSync(process.argv[2], 'utf8').split('\n').filter(l => l.includes('|'))) {
  const [category, ...rest] = line.split('|'), text = rest.join(' ').trim(), hit = avoidHit(text) || showHit(text);
  if (hit) { drop.push(`${hit}: ${text}`); continue; }
  const sentences = text.split(/(?<=[.!?])\s+/), last = sentences.length > 1 && sentences.at(-1).length <= cfg.limits.quip ? sentences.pop() : 'TODO';
  const full = sentences.join(' ');
  keep.push([category.trim(), full.length <= cfg.limits.short ? full : 'TODO', full, last].join('|'));
}
fs.writeFileSync(path.join(ROOT, 'seeds/import-draft.txt'), keep.join('\n') + '\n');
console.log(`Kept ${keep.length} in seeds/import-draft.txt (${keep.filter(k => k.includes('TODO')).length} need finishing). Dropped ${drop.length}:\n` + drop.join('\n'));
