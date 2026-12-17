#!/usr/bin/env node
// What works with our readers: which topics and angles to write about, and how
// to word and time the Facebook post. Used by news-scout (topic bonus), /bs2
// and /fb-post (the playbook).
//
//   node performance.mjs [--days 120]      table of everything
//   node performance.mjs --playbook        short "what works" brief (markdown)
//   node performance.mjs --json
//   node performance.mjs --tag <url|path> --topics housing,money --angle data
//   node performance.mjs --untagged        Facebook-linked articles with no tags
//   node performance.mjs --import tags.json   {"slug": "topic,topic|angle"}
//
// The goal (set by the editor, 2026-12-17): Facebook posts with a high click
// rate, provided their reach is high enough. Signals, strongest first:
//   - facebook: every Page post since the sync started (D1 fb_posts, synced
//     hourly by the tom-rotate worker). Score per post = click rate (link
//     clicks / reach, shrunk toward the Page average so 2 clicks out of 20 do
//     not look like a hit) x a reach gate (posts below 60% of the median reach
//     count proportionally less). 1.0 = our norm.
//   - reading: how far and how long readers read each article on the site
//     (D1 traffic + engage, since 17 Dec 2026). Score = read-to-end rate and
//     active time per view, each over the average.
//   - polls: votes per article (polls Worker), a weak engagement signal.
// Topics and angles of our own articles come from D1 article_tags (set by
// /bs2 at publish time); untagged articles fall back to the TOPICS regexes.
// A group's index is the mean post score, shrunk toward 1.0 with K posts at
// the norm. Findings get a 90% bootstrap interval: "strong" when n >= 12 and
// the interval is clear of 1.0, "tentative" when n >= 6 and the index is at
// least 20% off; the rest is not reported in the playbook.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PERF_FILE = path.join(HERE, '..', 'performance.json');
const WORKER = 'https://tom-polls.timesofmadeira.workers.dev';
const ACCOUNT = '4722a619eef6d99d85616e1e8540076d';
const STATS_DB = '14333cec-4d1a-4148-8461-7097390b02f2';
const MAX_AGE_MS = 6 * 36e5;

// One regex for our English titles and tags, one for the Portuguese headlines
// news-scout ranks. Keep the two sides of a topic about the same subject.
// The keys are also the topic vocabulary for article_tags.
export const TOPICS = {
  tourism: [/touris|hotel|visitor|cruise|rent-a-car|holiday|guest/i, /turis|hotel|hóspede|cruzeiro|rent-a-car|dormida|alojamento local/i],
  flights: [/flight|airline|airport|easyjet|ryanair|air fare|\bfares?\b|\btap\b|mobility subsidy/i, /\bvoos?\b|companhia aérea|aeroporto|easyjet|ryanair|tarifa|subsídio (social )?de mobilidade|\btap\b/i],
  ferry: [/ferry|porto santo|lobo marinho/i, /ferry|navio|porto santo|lobo marinho/i],
  housing: [/hous|\brents?\b|rental|homes?\b|property|real estate/i, /habita|\bcasas?\b|\brendas?\b|arrendamento|imobili/i],
  money: [/price|cost of living|inflation|salar|wage|pension|\btax|\bfees?\b|deposit/i, /preço|custo de vida|inflação|salári|pens(ão|ões)|impost|\birs\b|taxa|caução/i],
  health: [/health|hospital|sesaram|doctor|patient|nurse/i, /saúde|hospital|sesaram|médic|doente|utente|enfermeir/i],
  transport: [/road|traffic|\bbus|uber|bolt|tvde|ride|transport|tunnel|car\b/i, /estrada|trânsito|autocarro|tvde|uber|bolt|transporte|túnel|viaduto|via rápida/i],
  nature: [/trail|levada|nature|park|wildfire|beach|praia|sea\b|wastewater|whale|seal/i, /percurso|levada|vereda|natureza|parque natural|incêndio|praia|\bmar\b|esgoto|\betar\b|baleia|lobo-marinho/i],
  // "governo" / "government" is in almost every headline, so it is no signal.
  politics: [/budget|parliament|election|opposition|albuquerque|\bjpp\b|\bps\b|\bpsd\b/i, /orçamento|parlamento|assembleia legislativa|eleiç|oposição|albuquerque|\bjpp\b|\bps\b|\bpsd\b/i],
  weather: [/weather|storm|rain|wind|alert|swell|warning/i, /\btempo\b|tempestade|chuva|vento|aviso|agitação marítima|ondulação|ipma/i],
  statistics: [/statistic|pordata|drem|record|percent|\d+%/i, /estatística|drem|pordata|recorde|\binstituto nacional\b/i],
  safety: [/police|arrest|crime|court|accident|injur|violence/i, /polícia|detid|crime|tribunal|\bpsp\b|\bgnr\b|acidente|ferid|violência/i],
  jobs: [/employ|jobs?\b|worker|strike|social security|foreigner|immigra/i, /emprego|trabalhador|greve|segurança social|estrangeir|imigra/i],
  culture: [/history|heritage|museum|wine|legacy|story of|tradition|embroider/i, /história|património|museu|vinho|tradição|bordado|cultura/i],
  events: [/christmas|new year|festival|concert|fireworks|carnival|market night/i, /natal|fim do ano|festival|concerto|fogo de artifício|carnaval|noite do mercado|festa/i],
  business: [/company|firm|launch|opens|startup|investor|sales/i, /empresa|abre|inaugura|startup|investidor|vendas|negócio/i],
  sport: [/ronaldo|football|marítimo|nacional|sport/i, /ronaldo|futebol|marítimo|nacional|desporto/i],
  world: [/nato|russia|ukraine|eu asks|g20|ecb/i, /nato|rússia|ucrânia|g20|\bbce\b/i],
};
// What the article does for the reader. Set per article in article_tags.
export const ANGLES = {
  practical: 'a rule, price, closure, reopening, app or guide that changes what readers do',
  warning: 'weather, sea or safety alert for the coming hours or days',
  drama: 'an incident as it happened: accident, rescue, emergency, storm damage, crime',
  data: 'led by a new statistic or figure',
  clash: 'a dispute: criticism, protest, opposition, two sides',
  policy: 'a government or institution decision, plan or investment',
  story: 'feature, history, explainer, human interest, nature story',
  business: 'a company, product or opening',
};

export const topicsOf = (text, side = 0) =>
  Object.entries(TOPICS).filter(([, res]) => res[side].test(text)).map(([k]) => k);

// --- D1 over the Cloudflare API (token in ~/.cloudflare/api-token) ----------
function cfToken() {
  if (process.env.CLOUDFLARE_API_TOKEN) return process.env.CLOUDFLARE_API_TOKEN.trim();
  const p = path.join(os.homedir(), '.cloudflare', 'api-token');
  return fs.existsSync(p) ? fs.readFileSync(p, 'utf8').trim() : '';
}
async function d1(sql, params = []) {
  const token = cfToken();
  if (!token) throw new Error('no Cloudflare token (~/.cloudflare/api-token)');
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/d1/database/${STATS_DB}/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql, params }),
    signal: AbortSignal.timeout(30000),
  });
  const j = await res.json().catch(() => ({}));
  if (!j.success) throw new Error(`D1: ${JSON.stringify(j.errors || res.status).slice(0, 200)}`);
  return j.result[0].results;
}
const ensureTags = () => d1('CREATE TABLE IF NOT EXISTS article_tags (path TEXT PRIMARY KEY, topics TEXT NOT NULL, angle TEXT, tagged_at TEXT NOT NULL)');
const pathOf = (s) => '/' + String(s).replace(/^https?:\/\/[^/]+/, '').replace(/[?#].*$/, '').replace(/^\/+|\/+$/g, '');

export async function tagArticle(urlOrPath, topics, angle) {
  const bad = topics.filter((t) => !TOPICS[t]);
  if (bad.length) throw new Error(`unknown topic(s): ${bad.join(', ')}; use ${Object.keys(TOPICS).join(', ')}`);
  if (angle && !ANGLES[angle]) throw new Error(`unknown angle: ${angle}; use ${Object.keys(ANGLES).join(', ')}`);
  await ensureTags();
  await d1('INSERT INTO article_tags (path, topics, angle, tagged_at) VALUES (?, ?, ?, ?) ON CONFLICT (path) DO UPDATE SET topics = excluded.topics, angle = excluded.angle, tagged_at = excluded.tagged_at',
    [pathOf(urlOrPath), topics.join(','), angle || null, new Date().toISOString()]);
}

// --- small statistics helpers ----------------------------------------------
const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
const median = (a) => { const v = [...a].sort((x, y) => x - y); return v.length ? (v[(v.length - 1) >> 1] + v[v.length >> 1]) / 2 : NaN; };
let seed = 7;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const K = 3;
// Group index (mean score shrunk toward 1) with a 90% bootstrap interval.
function groupIndex(values) {
  const n = values.length;
  const idx = (vs) => (vs.reduce((s, x) => s + x, 0) + K) / (vs.length + K);
  const boots = [];
  for (let b = 0; b < 600; b++) boots.push(idx(Array.from({ length: n }, () => values[Math.floor(rand() * n)])));
  boots.sort((x, y) => x - y);
  const index = idx(values);
  const lo = boots[Math.floor(0.05 * boots.length)], hi = boots[Math.floor(0.95 * boots.length)];
  const strength = n >= 12 && (lo > 1 || hi < 1) ? 'strong' : n >= 6 && Math.abs(index - 1) >= 0.2 ? 'tentative' : 'weak';
  return { index: Math.round(index * 100) / 100, n, lo: Math.round(lo * 100) / 100, hi: Math.round(hi * 100) / 100, strength };
}
function groupBy(items, keysOf) {
  const by = {};
  for (const x of items) for (const k of keysOf(x)) (by[k] ||= []).push(x.value);
  return Object.fromEntries(Object.entries(by).map(([k, v]) => [k, groupIndex(v)]));
}

// --- signals -----------------------------------------------------------------
const madeiraHour = (iso) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Atlantic/Madeira', hour: 'numeric', hourCycle: 'h23' }).format(new Date(iso)));
const madeiraDay = (iso) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Atlantic/Madeira', weekday: 'short' }).format(new Date(iso));
const BOLD = /[\u{1D5D4}-\u{1D7FF}]/u;
const unbold = (s) => s.replace(/[\u{1D7EC}-\u{1D7F5}]/gu, (c) => String(c.codePointAt(0) - 0x1d7ec));

// How a Facebook post is written, read from its text.
function styleOf(message, created) {
  const m = String(message || '');
  const lines = m.split('\n').map((l) => l.trim()).filter(Boolean);
  const first = lines[0] || '';
  const emojis = (m.match(/\p{Extended_Pictographic}/gu) || []).length;
  const h = madeiraHour(created);
  return {
    opening: /^(💬|["“'])/u.test(first) ? 'quote' : /\?/.test(first) ? 'question' : BOLD.test(first) ? 'bold headline' : 'plain sentence',
    'figure in first line': /\d|€|%/.test(unbold(first)) ? 'yes' : 'no',
    length: m.length < 280 ? 'short (<280 chars)' : m.length <= 520 ? 'medium (280-520)' : 'long (>520)',
    emojis: emojis <= 1 ? '0-1' : emojis <= 3 ? '2-3' : '4+',
    'read more line': /read more/i.test(m) ? 'yes' : 'no',
    hashtags: /#\w/.test(m) ? 'yes' : 'no',
    'posted at': h < 6 ? 'night (0-6h)' : h < 10 ? 'morning (6-10h)' : h < 14 ? 'midday (10-14h)' : h < 18 ? 'afternoon (14-18h)' : h < 22 ? 'evening (18-22h)' : 'late (22-24h)',
    weekday: madeiraDay(created),
  };
}

async function facebookSignal(days, tags) {
  // Posts younger than 2 days are still collecting clicks.
  const rows = await d1(`SELECT f.post_id, f.created_time, f.path, f.message, f.permalink, f.reach, f.link_clicks, f.reactions, f.comments, f.shares, p.title FROM fb_posts f LEFT JOIN pages p ON p.path = f.path WHERE f.reach > 0 AND f.link_clicks IS NOT NULL AND f.created_time >= ? AND f.created_time <= ?`,
    [new Date(Date.now() - days * 864e5).toISOString(), new Date(Date.now() - 2 * 864e5).toISOString()]);
  if (!rows.length) return [];
  const p0 = rows.reduce((s, r) => s + r.link_clicks, 0) / rows.reduce((s, r) => s + r.reach, 0);
  const gate = 0.6 * median(rows.map((r) => r.reach));
  const KR = 150; // reach of prior at the Page average click rate
  return rows.map((r) => {
    const ctr = (r.link_clicks + KR * p0) / (r.reach + KR);
    const tag = tags[r.path];
    const title = r.title || (r.message || '').split('\n')[0];
    return {
      url: r.path ? `https://www.timesofmadeira.com${r.path}` : r.permalink, path: r.path, title,
      topics: tag ? tag.topics : r.path ? topicsOf(`${title} ${r.path.replace(/-/g, ' ')}`) : [],
      angle: tag ? tag.angle : null,
      value: (ctr / p0) * Math.min(1, r.reach / gate),
      reach: r.reach, clicks: r.link_clicks, rawCtr: r.link_clicks / r.reach,
      style: styleOf(r.message, r.created_time), opening: (r.message || '').split('\n').find((l) => l.trim()) || '',
      date: r.created_time.slice(0, 10), p0, gate,
    };
  });
}

async function readingSignal(days, tags) {
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  const rows = await d1(`WITH t AS (SELECT path, SUM(views) AS views FROM traffic WHERE day >= ?1 GROUP BY path), e AS (SELECT path, SUM(d100) AS d100, SUM(active_s) AS active_s FROM engage WHERE day >= ?1 GROUP BY path), c AS (SELECT path, SUM(n) AS shares FROM clicks WHERE day >= ?1 AND button IN ('whatsapp','facebook','x','copy') GROUP BY path) SELECT t.path, t.views, COALESCE(e.d100, 0) AS d100, COALESCE(e.active_s, 0) AS active_s, COALESCE(c.shares, 0) AS shares, p.title FROM t LEFT JOIN e ON e.path = t.path LEFT JOIN c ON c.path = t.path LEFT JOIN pages p ON p.path = t.path WHERE t.views >= 15`, [since]);
  if (rows.length < 8) return [];
  const endAvg = rows.reduce((s, r) => s + r.d100, 0) / rows.reduce((s, r) => s + r.views, 0);
  const timeAvg = rows.reduce((s, r) => s + r.active_s, 0) / rows.reduce((s, r) => s + r.views, 0);
  const KV = 20;
  return rows.map((r) => {
    const end = (r.d100 + KV * endAvg) / (r.views + KV);
    const time = (r.active_s + KV * timeAvg) / (r.views + KV);
    const tag = tags[r.path];
    return {
      url: `https://www.timesofmadeira.com${r.path}`, path: r.path, title: r.title || r.path,
      topics: tag ? tag.topics : topicsOf(`${r.title || ''} ${r.path.replace(/-/g, ' ')}`), angle: tag ? tag.angle : null,
      value: 0.5 * (end / (endAvg || 1)) + 0.5 * (time / (timeAvg || 1)),
      end: r.d100 / r.views, time: r.active_s / r.views, views: r.views, shares: r.shares,
    };
  });
}

async function pollSignal(days) {
  const res = await fetch(`${WORKER}/polls/recent?days=${days}`, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const { polls } = await res.json();
  const items = polls.map((p) => ({ url: p.post, title: p.title || p.post, tags: p.tags || [], raw: p.total || 0, date: p.date }));
  const avg = mean(items.map((x) => x.raw)) || 1;
  return items.map((x) => ({ ...x, path: pathOf(x.url), topics: topicsOf(`${x.title} ${x.tags.join(' ')}`), angle: null, value: x.raw / avg }));
}

// How much each signal counts when topics are combined.
const WEIGHT = { facebook: 1, reading: 0.6, polls: 0.3 };

export async function buildPerformance(days = 120) {
  seed = 7;
  const errors = [];
  let tags = {};
  try {
    await ensureTags();
    tags = Object.fromEntries((await d1('SELECT path, topics, angle FROM article_tags')).map((r) => [r.path, { topics: r.topics.split(',').filter(Boolean), angle: r.angle }]));
  } catch (e) { errors.push(`article tags: ${e.message}`); }

  const signals = {};
  const items = {};
  for (const [name, fn] of [['facebook', facebookSignal], ['reading', readingSignal], ['polls', pollSignal]]) {
    try {
      const list = await fn(days, tags);
      if (!list.length) { errors.push(`${name}: not enough data yet`); continue; }
      items[name] = list;
      signals[name] = { articles: list.length, topics: groupBy(list, (x) => x.topics), angles: groupBy(list.filter((x) => x.angle), (x) => [x.angle]) };
    } catch (e) { errors.push(`${name}: ${e.message}`); }
  }

  // Combined topic index for news-scout: weighted by signal and sample size.
  const topics = {};
  for (const [name, s] of Object.entries(signals)) {
    for (const [t, g] of Object.entries(s.topics)) {
      const c = (topics[t] ||= { sum: 0, w: 0, n: 0 });
      c.sum += g.index * g.n * WEIGHT[name]; c.w += g.n * WEIGHT[name]; c.n += g.n;
    }
  }
  for (const [t, c] of Object.entries(topics)) topics[t] = { index: Math.round((c.sum / c.w) * 100) / 100, n: c.n };

  const fb = items.facebook || [];
  const style = {};
  if (fb.length) for (const dim of Object.keys(fb[0].style)) style[dim] = groupBy(fb, (x) => [x.style[dim]]);
  const sortedFb = [...fb].sort((a, b) => b.value - a.value);
  const pick = (x) => ({ title: x.title, url: x.url, date: x.date, score: Math.round(x.value * 100) / 100, reach: x.reach, clicks: x.clicks, ctr: Math.round(x.rawCtr * 1000) / 10, angle: x.angle, opening: x.opening.slice(0, 160) });
  const result = {
    generatedAt: new Date().toISOString(),
    days,
    errors,
    baseline: fb.length ? { posts: fb.length, clickRate: Math.round(fb[0].p0 * 1000) / 10, medianReach: median(fb.map((x) => x.reach)), reachGate: Math.round(fb[0].gate) } : null,
    topics,
    angles: signals.facebook?.angles || {},
    style,
    reading: signals.reading ? { articles: signals.reading.articles, topics: signals.reading.topics, angles: signals.reading.angles } : null,
    signals,
    best: sortedFb.slice(0, 8).map(pick),
    worst: sortedFb.filter((x) => x.reach >= fb[0].gate).slice(-6).reverse().map(pick),
    top: sortedFb.slice(0, 10).map((x) => ({ signal: 'facebook', title: x.title, url: x.url, ratio: Math.round(x.value * 100) / 100 })),
  };
  result.playbook = playbook(result);
  fs.writeFileSync(PERF_FILE, JSON.stringify(result, null, 2));
  return result;
}

// --- the brief the skills read -----------------------------------------------
const pct = (i) => `${i >= 1 ? '+' : ''}${Math.round((i - 1) * 100)}%`;
function findings(groups, label) {
  return Object.entries(groups || {})
    .filter(([, g]) => g.strength !== 'weak')
    .sort((a, b) => b[1].index - a[1].index)
    .map(([k, g]) => `${label}${k}: ${pct(g.index)} vs our norm (${g.n} posts, ${g.strength})`);
}
export function playbook(r) {
  const out = [];
  out.push('# What works on Facebook (Times of Madeira)');
  out.push(`Generated ${r.generatedAt.slice(0, 16).replace('T', ' ')} UTC from the last ${r.days} days.`);
  if (r.baseline) {
    out.push(`Goal: link clicks. A post scores well with a high click rate AND enough reach (gate: ${r.baseline.reachGate} people). Norm: ${r.baseline.clickRate}% click rate, median reach ${r.baseline.medianReach}, over ${r.baseline.posts} posts. +50% means a post of that kind scores 1.5x our norm.`);
  }
  if (r.errors.length) out.push(`Missing: ${r.errors.join('; ')}.`);
  const up = (g) => Object.entries(g || {}).filter(([, x]) => x.strength !== 'weak' && x.index > 1);
  const down = (g) => Object.entries(g || {}).filter(([, x]) => x.strength !== 'weak' && x.index < 1);
  const list = (pairs, label) => pairs.sort((a, b) => b[1].index - a[1].index).map(([k, g]) => `- ${label}**${k}** ${pct(g.index)} (${g.n} posts, ${g.strength})`);
  const fbTopics = r.signals.facebook?.topics;
  out.push('\n## Write more of');
  out.push(...list(up(r.angles), 'angle: '), ...list(up(fbTopics), 'topic: '));
  if (!up(r.angles).length && !up(fbTopics).length) out.push('- nothing clear yet');
  out.push('\n## Write less of, or find a sharper angle');
  out.push(...list(down(r.angles), 'angle: '), ...list(down(fbTopics), 'topic: '));
  if (!down(r.angles).length && !down(fbTopics).length) out.push('- nothing clear yet');
  out.push('\n## How to write the Facebook post');
  const st = Object.entries(r.style || {}).flatMap(([dim, g]) => findings(g, `${dim} = `));
  out.push(...(st.length ? st.map((s) => `- ${s}`) : ['- no clear style effect yet']));
  if (r.reading) {
    out.push('\n## How the articles hold readers (read to end + time)');
    const rd = [...findings(r.reading.angles, 'angle: '), ...findings(r.reading.topics, 'topic: ')];
    out.push(...(rd.length ? rd.map((s) => `- ${s}`) : ['- no clear difference yet']));
  } else {
    out.push('\n(Reading depth: not enough tracked views yet; started 17 Dec 2026.)');
  }
  out.push('\n## Best posts (copy what they do)');
  for (const x of r.best || []) out.push(`- ${x.ctr}% of ${x.reach} reached, ${x.clicks} clicks [${x.angle || '?'}] ${x.title}\n  opening: ${x.opening}`);
  out.push('\n## Weakest posts with normal reach');
  for (const x of r.worst || []) out.push(`- ${x.ctr}% of ${x.reach} reached [${x.angle || '?'}] ${x.title}\n  opening: ${x.opening}`);
  out.push('\nRule of use: news value comes first. Use "strong" findings as defaults, "tentative" ones as a tiebreaker; never invent a gap or drama the source does not have.');
  return out.join('\n');
}

// Fresh enough (under 6 hours) or rebuilt; null when nothing could be read.
export async function loadPerformance() {
  try {
    const cached = JSON.parse(fs.readFileSync(PERF_FILE, 'utf8'));
    if (Date.now() - Date.parse(cached.generatedAt) < MAX_AGE_MS && cached.playbook) return cached;
  } catch { /* rebuild */ }
  try { return await buildPerformance(); } catch { return null; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const opt = (k) => { const i = argv.indexOf(k); return i === -1 ? null : argv[i + 1]; };
  if (opt('--tag')) {
    await tagArticle(opt('--tag'), String(opt('--topics') || '').split(',').map((s) => s.trim()).filter(Boolean), opt('--angle'));
    console.log(`tagged ${pathOf(opt('--tag'))}`);
  } else if (opt('--import')) {
    const map = JSON.parse(fs.readFileSync(opt('--import'), 'utf8'));
    let n = 0;
    for (const [slug, v] of Object.entries(map)) {
      const [t, angle] = v.split('|');
      await tagArticle(slug, t.split(','), angle);
      n++;
    }
    console.log(`imported ${n} tags`);
  } else if (argv.includes('--untagged')) {
    await ensureTags();
    const rows = await d1('SELECT DISTINCT f.path, p.title FROM fb_posts f LEFT JOIN pages p ON p.path = f.path LEFT JOIN article_tags t ON t.path = f.path WHERE f.path IS NOT NULL AND t.path IS NULL');
    for (const r of rows) console.log(`${r.path}  ${r.title || ''}`);
    console.log(`${rows.length} untagged`);
  } else {
    const r = await buildPerformance(Number(opt('--days')) || 120);
    if (argv.includes('--json')) console.log(JSON.stringify(r, null, 2));
    else if (argv.includes('--playbook')) console.log(r.playbook);
    else {
      console.log(`Reader performance, last ${r.days} days (${Object.entries(r.signals).map(([k, s]) => `${k}: ${s.articles}`).join(', ') || 'no signals'})`);
      if (r.errors.length) console.log(`Skipped:\n  ${r.errors.join('\n  ')}`);
      const table = (title, g) => {
        console.log(`\n${title}`);
        for (const [k, v] of Object.entries(g || {}).sort((a, b) => b[1].index - a[1].index)) {
          console.log(`  ${k.padEnd(22)} ${v.index.toFixed(2)}  [${v.lo.toFixed(2)}-${v.hi.toFixed(2)}]  n=${String(v.n).padEnd(4)} ${v.strength}`);
        }
      };
      table('Topics, Facebook (1.0 = our norm):', r.signals.facebook?.topics);
      table('Angles, Facebook:', r.angles);
      for (const [dim, g] of Object.entries(r.style)) table(`Post style: ${dim}`, g);
      if (r.reading) { table('Topics, reading:', r.reading.topics); table('Angles, reading:', r.reading.angles); }
      console.log('\nCombined topic index for news-scout:');
      for (const [t, v] of Object.entries(r.topics).sort((a, b) => b[1].index - a[1].index)) console.log(`  ${t.padEnd(11)} ${v.index.toFixed(2)}  (${v.n})`);
    }
  }
}
