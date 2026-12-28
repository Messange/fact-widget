import { sleep, dateIn } from './util.mjs';

/** Today's use of one model: {day, requests, tokens}. Starts again when that provider's own day changes. */
export function usageOf(usage, id, cfg, now) {
  const day = dateIn(cfg.providers[id.split('/')[0]]?.resetTimeZone ?? 'UTC', now);
  return usage[id]?.day === day ? usage[id] : { day, requests: 0, tokens: 0 };
}
export const totalRequests = (usage, cfg, now) => Object.keys(usage).reduce((n, id) => n + usageOf(usage, id, cfg, now).requests, 0);

/** One line per model, for the log and `npm run usage`. */
export function usageReport(usage, cfg, now) {
  const specs = new Map([...cfg.generators, ...cfg.verifiers].map(s => [`${s.provider}/${s.model}`, s]));
  return [...specs].map(([id, s]) => { const u = usageOf(usage, id, cfg, now);
    return `${id}: ${u.requests}/${s.maxRequestsPerDay} requests, ${u.tokens}/${s.maxTokensPerDay ?? 'no cap'} tokens`; })
    .concat(`all models: ${totalRequests(usage, cfg, now)}/${cfg.usage.maxRequestsPerDay} requests`);
}

/** Runs one role (generator or verifier) over an ordered provider list. Moves on when one is dead or out of budget. */
export class ModelChain {
  constructor(specs, cfg, usage, { fetchFn = fetch, wait = sleep, env = process.env, log = console.error, now = new Date() } = {}) {
    // now stays fixed for the whole run, so a run that crosses midnight cannot spend two days' budget.
    Object.assign(this, { cfg, usage, fetchFn, wait, env, log, now, dead: new Map(), spent: new Set(), last: {}, cost: {} });
    this.specs = specs;
  }
  id(s) { return `${s.provider}/${s.model}`; }
  available(avoid) {
    return this.specs.filter(s => {
      const id = this.id(s);
      if (id === avoid || this.dead.has(id)) return false;
      if (!this.env[this.cfg.providers[s.provider].keyEnv]) { this.dead.set(id, 'no API key'); return false; }
      return this.hasBudget(s);
    });
  }
  hasBudget(s) {
    const id = this.id(s), u = usageOf(this.usage, id, this.cfg, this.now);
    return !this.cfg.usage.paused && !this.spent.has(id) && u.requests < s.maxRequestsPerDay && u.tokens < (s.maxTokensPerDay ?? Infinity)
      && totalRequests(this.usage, this.cfg, this.now) < this.cfg.usage.maxRequestsPerDay;
  }
  #count(id, requests, tokens) {
    const u = usageOf(this.usage, id, this.cfg, this.now);
    this.usage[id] = { day: u.day, requests: u.requests + requests, tokens: u.tokens + tokens };
    this.cost[id] = tokens;
  }
  /** The first choice must have a key: a missing one is a setup fault, never a normal quiet day. */
  requireKeys(role) {
    const key = this.cfg.providers[this.specs[0].provider].keyEnv;
    if (!this.env[key]) throw new Error(`${key} is not set, so the ${role} cannot run`);
  }
  /** avoid: model id that must not be used (the generator, when verifying). Returns {data, model}. */
  async json(system, user, name, schema, avoid) {
    const garbled = new Map(); // badly formatted replies: skip the model for this request only
    for (let s; (s = this.available(avoid).find(x => !garbled.has(this.id(x))));) {
      const id = this.id(s);
      try { return { data: await this.#call(s, id, system, user, name, schema), model: id }; }
      catch (e) { (e.garbled ? garbled : this.dead).set(id, e.message); this.log(`${id}: ${e.message}`); }
    }
    throw new Error('no usable model left (' + ([...this.dead, ...garbled].map(([k, v]) => `${k}: ${v}`).join('; ') || 'daily budget used') + ')');
  }
  async #call(s, id, system, user, name, schema) {
    const p = this.cfg.providers[s.provider];
    let problem = '', garbled = false;
    for (let attempt = 0; attempt < 3; attempt++) {
      if (!this.hasBudget(s)) throw Object.assign(new Error(problem || 'daily budget used'), { garbled });
      // A large last call needs a longer gap to stay under the tokens-per-minute limit.
      const gap = Math.max(s.minIntervalMs, s.tokensPerMinute ? (this.cost[id] ?? 0) / s.tokensPerMinute * 60000 : 0);
      const pause = (this.last[id] ?? 0) + gap - Date.now();
      if (pause > 0) await this.wait(pause);
      this.last[id] = Date.now();
      this.#count(id, 1, 0);
      const guess = Math.ceil((system.length + user.length) / 4) + s.maxTokens; // used when the reply does not say what it cost
      let res;
      garbled = false;
      try {
        res = await this.fetchFn(p.url, {
          method: 'POST', signal: AbortSignal.timeout(120000),
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.env[p.keyEnv]}` },
          body: JSON.stringify({ model: s.model, max_completion_tokens: s.maxTokens, reasoning_effort: 'low',
            messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
            response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } } }),
        });
      } catch (e) { problem = e.message; await this.wait(5000 * 2 ** attempt); continue; }
      const left = res.headers.get('x-ratelimit-remaining-requests'); // Groq: requests left today, whoever used them
      if (left !== null && Number(left) <= this.cfg.usage.keepInReserve) this.spent.add(id);
      if (res.ok) {
        const reply = await res.json().catch(() => null);
        this.#count(id, 0, reply?.usage?.total_tokens ?? guess);
        try { return JSON.parse(reply.choices[0].message.content); }
        catch { problem = 'unreadable reply'; garbled = true; continue; }
      }
      const text = await res.text();
      problem = `HTTP ${res.status} ${text.replace(/\s+/g, ' ').slice(0, 200)}`;
      if (res.status === 400 && text.includes('json_validate_failed')) { this.#count(id, 0, guess); garbled = true; continue; } // Groq: the model broke the schema; a new try often works
      if (res.status !== 429 && res.status < 500) throw new Error(problem);
      const after = Number(res.headers.get('retry-after')) || 0;
      if (after > 180) throw new Error(problem); // daily quota: do not sit and wait
      await this.wait(Math.max(after * 1000, 15000 * 2 ** attempt));
    }
    throw Object.assign(new Error(problem), { garbled });
  }
}
