// Runs last, after publishing: a failed step makes GitHub email the owner.
import path from 'node:path';
import { ROOT, readJSON } from './util.mjs';
const s = readJSON(path.join(ROOT, 'state/status.json'));
if (!s) { console.error('No status file: the daily job has never finished.'); process.exit(1); }
if (s.problems.length) { console.error('Needs attention:\n- ' + s.problems.join('\n- ')); process.exit(1); }
console.log(`OK. Buffer: ${s.buffer} verified items.`);
