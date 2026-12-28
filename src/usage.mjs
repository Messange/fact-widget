// Prints today's AI usage against the limits in config.json. Makes no requests.
import path from 'node:path';
import { ROOT, loadConfig, readJSON } from './util.mjs';
import { usageReport } from './llm.mjs';
const cfg = loadConfig();
if (cfg.usage.paused) console.log('PAUSED: no AI requests will be made.');
console.log(usageReport(readJSON(path.join(ROOT, 'state/usage.json'), {}).models ?? {}, cfg, new Date()).join('\n'));
