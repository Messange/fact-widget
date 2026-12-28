import { sleep, daysBetween, shuffle, addDays } from './util.mjs';

/** Paced, serial client for the MediaWiki Action API. Honours Retry-After. */
export function wikiClient(cfg, fetchFn = fetch, wait = sleep) {
  const w = cfg.wikipedia;
  let last = 0, used = 0;
  return async function api(params) {
    for (let attempt = 0; attempt < 4; attempt++) {
      if (used >= w.maxRequestsPerRun) throw new Error('Wikipedia request budget for this run is used up');
      const pause = last + w.minIntervalMs - Date.now();
      if (pause > 0) await wait(pause);
      last = Date.now(); used++;
      const url = 'https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ format: 'json', formatversion: 2, maxlag: 5, ...params });
      let res;
      try { res = await fetchFn(url, { headers: { 'User-Agent': w.userAgent }, signal: AbortSignal.timeout(30000) }); }
      catch (e) { if (attempt === 3) throw e; await wait(5000 * 2 ** attempt); continue; }
      const retryAfter = Number(res.headers.get('retry-after')) || 0;
      if (res.status === 429 || res.status >= 500) { await wait(Math.max(retryAfter * 1000, 10000 * 2 ** attempt)); continue; }
      if (!res.ok) throw new Error(`Wikipedia HTTP ${res.status}`);
      const data = await res.json();
      if (data.error?.code === 'maxlag') { await wait(Math.max(retryAfter * 1000, 5000)); continue; }
      if (data.error) throw new Error(`Wikipedia: ${data.error.info}`);
      return data;
    }
    throw new Error('Wikipedia kept refusing requests');
  };
}

export function parseHooks(wikitext) {
  const titles = [];
  for (const line of wikitext.split('\n')) {
    if (!/^\*\s*\.\.\./.test(line)) continue;
    const m = line.match(/'''.*?\[\[([^\]|#]+)/);
    if (m) titles.push(m[1].trim());
  }
  return [...new Set(titles)];
}

/** Refresh the oldest part of the article pool. pool = { key: {at, titles} } */
export async function refreshPool(api, pool, groups, cfg, today) {
  const w = cfg.wikipedia;
  const month = d => `Wikipedia:Did you know archive/${d.slice(0, 4)}/${new Date(d + 'T00:00Z').toLocaleString('en', { month: 'long', timeZone: 'UTC' })}`;
  const errors = [];
  // Last month's archive is complete and has a few hundred hooks.
  const hookPage = month(addDays(today.slice(0, 8) + '01', -1));
  if (pool.hooks?.page !== hookPage) {
    try {
      const d = await api({ action: 'parse', page: hookPage, prop: 'wikitext' });
      pool.hooks = { group: 'Did you know', page: hookPage, at: today, titles: parseHooks(d.parse.wikitext) };
    } catch (e) { errors.push(`${hookPage}: ${e.message}`); }
  }
  // Interleave the four groups so the first run already has variety.
  const lists = Object.entries(groups).map(([g, cs]) => cs.map(c => [g, c]));
  const all = Array.from({ length: Math.max(...lists.map(l => l.length)) }, (_, i) => lists.map(l => l[i]).filter(Boolean)).flat();
  const age = c => pool[c] ? daysBetween(pool[c].at, today) : Infinity;
  const due = all.filter(([, c]) => age(c) > w.poolMaxAgeDays).slice(0, w.categoriesRefreshedPerRun);
  for (const [group, c] of due) {
    try {
      const d = await api({ action: 'query', list: 'categorymembers', cmtitle: `Category:${c}`, cmtype: 'page', cmnamespace: 0, cmlimit: 500 });
      pool[c] = { group, at: today, titles: d.query.categorymembers.map(m => m.title).filter(t => !/^(List|Index|Outline|Glossary|Timeline) of /.test(t)) };
    } catch (e) { errors.push(`${c}: ${e.message}`); if (/budget|refusing/.test(e.message)) break; }
  }
  return errors;
}

/** Round-robin across groups, skipping recently used articles. */
export function pickTitles(pool, seen, n, today, cfg) {
  const byGroup = {};
  for (const { group, titles } of Object.values(pool)) (byGroup[group] ??= []).push(...titles);
  const fresh = t => !seen[t] || daysBetween(seen[t], today) >= cfg.sameSourceDays;
  const queues = Object.entries(byGroup).map(([g, t]) => ({ g, q: shuffle([...new Set(t)].filter(fresh), today + g + Object.keys(seen).length) }));
  const out = new Map();
  for (let round = 0; out.size < n && queues.some(x => x.q.length); round++)
    for (const { g, q } of queues) {
      if (g === 'Did you know' && round % 2) continue; // hooks skew to biographies; take fewer
      const t = q.pop();
      if (t && out.size < n) out.set(t, g);
    }
  return [...out].map(([title, group]) => ({ title, group }));
}

/** Lead sections plus revision ids, up to 20 articles per request. */
export async function fetchPassages(api, picks, cfg) {
  const d = await api({ action: 'query', prop: 'extracts|revisions|pageprops', ppprop: 'disambiguation', rvprop: 'ids',
    exintro: 1, explaintext: 1, exlimit: 20, redirects: 1, titles: picks.map(p => p.title).join('|') });
  const from = {};
  for (const r of [...(d.query.normalized ?? []), ...(d.query.redirects ?? [])]) from[r.to] = r.from;
  const groupOf = t => { for (let i = 0; i < 4 && t; i++) { const p = picks.find(p => p.title === t); if (p) return p.group; t = from[t]; } };
  return (d.query.pages ?? []).flatMap(p => {
    let text = (p.extract ?? '').replace(/\s+/g, ' ').trim();
    if (!p.revisions || p.pageprops?.disambiguation !== undefined || text.length < cfg.passageMinChars) return [];
    if (text.length > cfg.passageMaxChars) { text = text.slice(0, cfg.passageMaxChars); text = text.slice(0, text.lastIndexOf('. ') + 1) || text; }
    return [{ title: p.title, group: groupOf(p.title), passage: text, url: `https://en.wikipedia.org/w/index.php?oldid=${p.revisions[0].revid}` }];
  });
}
