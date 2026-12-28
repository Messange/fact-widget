import { sleep } from './util.mjs';

/** Runs one role (generator or verifier) over an ordered provider list. Moves on when one is dead or out of budget. */
export class ModelChain {
  constructor(specs, cfg, usage, { fetchFn = fetch, wait = sleep, env = process.env, log = console.error } = {}) {
    Object.assign(this, { cfg, usage, fetchFn, wait, env, log, dead: new Map(), last: {} });
    this.specs = specs;
  }
  id(s) { return `${s.provider}/${s.model}`; }
  available(avoid) {
    return this.specs.filter(s => {
      const id = this.id(s);
      if (id === avoid || this.dead.has(id)) return false;
      if (!this.env[this.cfg.providers[s.provider].keyEnv]) { this.dead.set(id, 'no API key'); return false; }
      return (this.usage[id] ?? 0) < s.maxRequestsPerDay;
    });
  }
  /** The first choice must have a key: a missing one is a setup fault, never a normal quiet day. */
  requireKeys(role) {
    const key = this.cfg.providers[this.specs[0].provider].keyEnv;
    if (!this.env[key]) throw new Error(`${key} is not set, so the ${role} cannot run`);
  }
  /** avoid: model id that must not be used (the generator, when verifying). Returns {data, model}. */
  async json(system, user, name, schema, avoid) {
    for (let s; (s = this.available(avoid)[0]);) {
      const id = this.id(s);
      try { return { data: await this.#call(s, id, system, user, name, schema), model: id }; }
      catch (e) { this.dead.set(id, e.message); this.log(`${id}: ${e.message}`); }
    }
    throw new Error('no usable model left (' + ([...this.dead].map(([k, v]) => `${k}: ${v}`).join('; ') || 'daily budget used') + ')');
  }
  async #call(s, id, system, user, name, schema) {
    const p = this.cfg.providers[s.provider];
    let problem = '';
    for (let attempt = 0; attempt < 3; attempt++) {
      if ((this.usage[id] ?? 0) >= s.maxRequestsPerDay) throw new Error(problem || 'daily budget used');
      const pause = (this.last[id] ?? 0) + s.minIntervalMs - Date.now();
      if (pause > 0) await this.wait(pause);
      this.last[id] = Date.now();
      this.usage[id] = (this.usage[id] ?? 0) + 1;
      let res;
      try {
        res = await this.fetchFn(p.url, {
          method: 'POST', signal: AbortSignal.timeout(120000),
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.env[p.keyEnv]}` },
          body: JSON.stringify({ model: s.model, max_completion_tokens: s.maxTokens, reasoning_effort: 'low',
            messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
            response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } } }),
        });
      } catch (e) { problem = e.message; await this.wait(5000 * 2 ** attempt); continue; }
      if (res.ok) {
        try { return JSON.parse((await res.json()).choices[0].message.content); }
        catch { problem = 'unreadable reply'; continue; }
      }
      problem = `HTTP ${res.status} ${(await res.text()).replace(/\s+/g, ' ').slice(0, 200)}`;
      if (res.status !== 429 && res.status < 500) throw new Error(problem);
      const after = Number(res.headers.get('retry-after')) || 0;
      if (after > 180) throw new Error(problem); // daily quota: do not sit and wait
      await this.wait(Math.max(after * 1000, 15000 * 2 ** attempt));
    }
    throw new Error(problem);
  }
}
