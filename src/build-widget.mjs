// Bundles seeds/seeds.txt into widget/FACT.js (the file you put on the phone).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadConfig } from './util.mjs';
import { avoidHit, showHit } from './checks.mjs';

export function readSeeds(text, cfg) {
  const good = [], bad = [];
  text.split('\n').forEach((line, n) => {
    if (!line.trim() || line.startsWith('#')) return;
    const [category, short, full, quip] = line.split('|').map(s => s.trim());
    const why = [];
    if (!cfg.categories.includes(category)) why.push('category ' + category);
    for (const [k, v] of Object.entries({ short, full, quip })) {
      if (!v) why.push(k + ' missing');
      else if (v.length > cfg.limits[k]) why.push(`${k} is ${v.length} chars, limit ${cfg.limits[k]}`);
    }
    const hit = avoidHit(line) || showHit(line);
    if (hit) why.push('avoid list: ' + hit);
    if (why.length) bad.push({ line: n + 1, why, short }); else good.push({ type: 'fact', category, short, full, quip, seed: true });
  });
  return { good, bad };
}
if (process.argv[1] === import.meta.filename) {
  const { good, bad } = readSeeds(fs.readFileSync(path.join(ROOT, 'seeds/seeds.txt'), 'utf8'), loadConfig());
  for (const b of bad) console.log(`left out line ${b.line}: ${b.why.join(', ')} — ${b.short}`);
  if (good.length < 64) throw new Error('Need at least 64 usable seed facts, have ' + good.length);
  const js = fs.readFileSync(path.join(ROOT, 'widget/FACT.template.js'), 'utf8')
    .replace('/*SEEDS*/[]', () => '[\n' + good.map(g => '  ' + JSON.stringify(g)).join(',\n') + '\n]');
  fs.writeFileSync(path.join(ROOT, 'widget/FACT.js'), js);
  console.log(`widget/FACT.js built with ${good.length} built-in facts`);
}
