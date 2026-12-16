#!/usr/bin/env node
// What our own readers engage with, per topic, for news-scout's ranking.
//
//   node performance.mjs [--days 120] [--json]
//
// Signals, each optional (a missing one is skipped and reported):
//   - poll votes per article, from the polls Worker (GET /polls/recent)
//   - Facebook Page posts: reactions + 2x comments + 3x shares, read with the
//     fb-post token (~/.facebook/page-token and page-id, see fb-post SKILL.md)
//
// Each article is sorted into topics by its title and tags. A topic's index is
// its average engagement over the average of all articles in that signal,
// shrunk toward 1.0 for small samples, so 1.6 means "60% above our norm".
// Writes ../performance.json; news-scout.mjs reads it and refreshes it when it
// is older than a day.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PERF_FILE = path.join(HERE, '..', 'performance.json');
const WORKER = 'https://tom-polls.timesofmadeira.workers.dev';
const FB_VERSION = process.env.FB_GRAPH_VERSION || 'v23.0';

// One regex for our English titles and tags, one for the Portuguese headlines
// news-scout ranks. Keep the two sides of a topic about the same subject.
export const TOPICS = {
  tourism: [/touris|hotel|visitor|cruise|rent-a-car|holiday|guest/i, /turis|hotel|hóspede|cruzeiro|rent-a-car|dormida|alojamento local/i],
  flights: [/flight|airline|airport|easyjet|ryanair|air fare|\bfares?\b|\btap\b|mobility subsidy/i, /\bvoos?\b|companhia aérea|aeroporto|easyjet|ryanair|tarifa|subsídio (social )?de mobilidade|\btap\b/i],
  ferry: [/ferry|porto santo|lobo marinho/i, /ferry|navio|porto santo|lobo marinho/i],
  housing: [/hous|\brents?\b|rental|homes?\b|property|real estate/i, /habita|\bcasas?\b|\brendas?\b|arrendamento|imobili/i],
  money: [/price|cost of living|inflation|salar|wage|pension|\btax|\bfees?\b|deposit/i, /preço|custo de vida|inflação|salári|pens(ão|ões)|impost|\birs\b|taxa|caução/i],
  health: [/health|hospital|sesaram|doctor|patient|nurse/i, /saúde|hospital|sesaram|médic|doente|utente|enfermeir/i],
  transport: [/road|traffic|\bbus|uber|bolt|tvde|ride|transport|tunnel|car\b/i, /estrada|trânsito|autocarro|tvde|uber|bolt|transporte|túnel|viaduto|via rápida/i],
  nature: [/trail|levada|nature|park|wildfire|beach|praia|sea\b|wastewater/i, /percurso|levada|vereda|natureza|parque natural|incêndio|praia|\bmar\b|esgoto|\betar\b/i],
  // "governo" / "government" is in almost every headline, so it is no signal.
  politics: [/budget|parliament|election|opposition|albuquerque|\bjpp\b|\bps\b|\bpsd\b/i, /orçamento|parlamento|assembleia legislativa|eleiç|oposição|albuquerque|\bjpp\b|\bps\b|\bpsd\b/i],
  weather: [/weather|storm|rain|wind|alert|swell|warning/i, /\btempo\b|tempestade|chuva|vento|aviso|agitação marítima|ondulação|ipma/i],
  statistics: [/statistic|pordata|drem|record|percent|\d+%/i, /estatística|drem|pordata|recorde|\binstituto nacional\b/i],
  safety: [/police|arrest|crime|court|accident|injur|violence/i, /polícia|detid|crime|tribunal|\bpsp\b|\bgnr\b|acidente|ferid|violência/i],
  jobs: [/employ|jobs?\b|worker|strike|social security|foreigner|immigra/i, /emprego|trabalhador|greve|segurança social|estrangeir|imigra/i],
};

export const topicsOf = (text, side = 0) =>
  Object.entries(TOPICS).filter(([, res]) => res[side].test(text)).map(([k]) => k);

const readCred = (env, file) => {
  if (process.env[env]) return process.env[env].trim();
  const p = path.join(os.homedir(), '.facebook', file);
  return fs.existsSync(p) ? fs.readFileSync(p, 'utf8').trim() : '';
};

async function pollSignal(days) {
  const res = await fetch(`${WORKER}/polls/recent?days=${days}`, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const { polls } = await res.json();
  return polls.map((p) => ({ url: p.post, title: p.title || p.post, tags: p.tags || [], value: p.total || 0, date: p.date }));
}

async function facebookSignal(days) {
  const token = readCred('FB_PAGE_TOKEN', 'page-token');
  const pageId = readCred('FB_PAGE_ID', 'page-id');
  if (!token || !pageId) throw new Error('no token (~/.facebook/page-token, page-id) - see fb-post SKILL.md "One-time setup"');
  const since = Math.floor((Date.now() - days * 864e5) / 1000);
  const fields = 'created_time,message,attachments{url,unshimmed_url,title},reactions.summary(true).limit(0),comments.summary(true).limit(0),shares';
  let url = `https://graph.facebook.com/${FB_VERSION}/${pageId}/posts?fields=${encodeURIComponent(fields)}&since=${since}&limit=100&access_token=${encodeURIComponent(token)}`;
  const out = [];
  for (let page = 0; url && page < 10; page++) {
    const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
    const j = await res.json();
    if (j.error) throw new Error(j.error.message);
    for (const p of j.data || []) {
      const att = p.attachments?.data?.[0] || {};
      const link = att.unshimmed_url || att.url || '';
      if (!/timesofmadeira\.com/.test(link)) continue;
      const value = (p.reactions?.summary?.total_count || 0) + 2 * (p.comments?.summary?.total_count || 0) + 3 * (p.shares?.count || 0);
      out.push({ url: link.split('?')[0], title: att.title || (p.message || '').split('\n')[0], tags: [], value, date: p.created_time.slice(0, 10) });
    }
    url = j.paging?.next || null;
  }
  return out;
}

// Average per topic over the signal's overall average, shrunk toward 1 with
// K pseudo-articles at the norm, so one viral post does not crown a topic.
const K = 3;
function indexTopics(items) {
  const mean = items.reduce((s, x) => s + x.value, 0) / (items.length || 1);
  const by = {};
  for (const x of items) {
    for (const t of topicsOf(`${x.title} ${x.tags.join(' ')}`)) (by[t] ||= []).push(x.value / (mean || 1));
  }
  return Object.fromEntries(Object.entries(by).map(([t, v]) => [t, { index: (v.reduce((a, b) => a + b, 0) + K) / (v.length + K), n: v.length }]));
}

export async function buildPerformance(days = 120) {
  const signals = {};
  const errors = [];
  const top = [];
  for (const [name, fn] of [['polls', pollSignal], ['facebook', facebookSignal]]) {
    try {
      const items = await fn(days);
      if (!items.length) { errors.push(`${name}: no data`); continue; }
      signals[name] = { articles: items.length, topics: indexTopics(items) };
      const mean = items.reduce((s, x) => s + x.value, 0) / items.length;
      top.push(...items.map((x) => ({ signal: name, title: x.title, url: x.url, ratio: Math.round((x.value / (mean || 1)) * 100) / 100 })));
    } catch (e) { errors.push(`${name}: ${e.message}`); }
  }
  // Combine the signals per topic, weighting each by its sample size.
  const topics = {};
  for (const s of Object.values(signals)) {
    for (const [t, { index, n }] of Object.entries(s.topics)) {
      const c = (topics[t] ||= { sum: 0, n: 0 });
      c.sum += index * n; c.n += n;
    }
  }
  for (const [t, c] of Object.entries(topics)) topics[t] = { index: Math.round((c.sum / c.n) * 100) / 100, n: c.n };
  const result = {
    generatedAt: new Date().toISOString(),
    days,
    errors,
    topics,
    signals,
    top: top.sort((a, b) => b.ratio - a.ratio).slice(0, 10),
  };
  fs.writeFileSync(PERF_FILE, JSON.stringify(result, null, 2));
  return result;
}

// Fresh enough (under a day) or rebuilt; null when nothing could be read.
export async function loadPerformance() {
  try {
    const cached = JSON.parse(fs.readFileSync(PERF_FILE, 'utf8'));
    if (Date.now() - Date.parse(cached.generatedAt) < 864e5) return cached;
  } catch { /* rebuild */ }
  try { return await buildPerformance(); } catch { return null; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const i = argv.indexOf('--days');
  const r = await buildPerformance(i === -1 ? 120 : Number(argv[i + 1]));
  if (argv.includes('--json')) {
    console.log(JSON.stringify(r, null, 2));
  } else {
    console.log(`Reader performance, last ${r.days} days (${Object.entries(r.signals).map(([k, s]) => `${k}: ${s.articles} articles`).join(', ') || 'no signals'})`);
    if (r.errors.length) console.log(`Skipped:\n  ${r.errors.join('\n  ')}`);
    console.log('\nTopic index (1.0 = our norm):');
    for (const [t, v] of Object.entries(r.topics).sort((a, b) => b[1].index - a[1].index)) {
      console.log(`  ${t.padEnd(11)} ${v.index.toFixed(2)}  (${v.n} article${v.n === 1 ? '' : 's'})`);
    }
    console.log('\nBest performers:');
    for (const x of r.top) console.log(`  ${x.ratio.toFixed(2)}x  [${x.signal}] ${x.title}`);
  }
}
