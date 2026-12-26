#!/usr/bin/env node
// Collect the last day or two of Madeira news from dnoticias.pt, JM Madeira,
// RTP Madeira (incl. Antena 1 Madeira audio pieces), Google News, and the
// statistics releases of DREM and Pordata (last 7/14 days), group the
// same story across outlets, attach popularity signals and print a ranked
// candidate list for the /news-scout skill.
//
//   node news-scout.mjs [--hours 36] [--json] [--repo <website repo>]
//   node news-scout.mjs --mark <yes|no> "<url>" [--title "<headline>"]
//
// Popularity signals, all public, no login:
//   - dnoticias "Mais Lidas" rank and comment count (comentarios.dnoticias.pt)
//   - JM "Mais Lidas" rank
//   - how many outlets carry the story (our four sources + Google News, where
//     national outlets picking it up counts extra)
//   - Madeira Island News view counts (tips only, see below)
//
// Tips: madeiraislandnews.com and madeira-weekly.com show what English-speaking
// residents are reading. They are never a source and never linked: their items
// go into a story's `tips` (research only), never into `links`.
// Facebook/Instagram reactions are not readable without a login and are not used.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPerformance, topicsOf } from './performance.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SEEN_FILE = path.join(HERE, '..', 'seen.json');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

const argv = process.argv.slice(2);
const arg = (name, fallback = null) => {
  const i = argv.indexOf(`--${name}`);
  return i === -1 ? fallback : argv[i + 1];
};
const HOURS = Number(arg('hours', 36));
const REPO = arg('repo', process.cwd());
const since = Date.now() - HOURS * 3600e3;

// ---------- seen log ----------
const loadSeen = () => {
  try { return JSON.parse(fs.readFileSync(SEEN_FILE, 'utf8')); } catch { return {}; }
};
if (argv.includes('--mark')) {
  const decision = arg('mark');
  const url = argv.find((a) => /^https?:\/\//.test(a));
  if (!['yes', 'no'].includes(decision) || !url) {
    console.error('usage: node news-scout.mjs --mark <yes|no> "<url>" [--title "<headline>"]');
    process.exit(2);
  }
  const seen = loadSeen();
  seen[url] = { decision, title: arg('title', ''), date: new Date().toISOString().slice(0, 10) };
  fs.writeFileSync(SEEN_FILE, JSON.stringify(seen, null, 2));
  console.log(`marked ${decision}: ${url}`);
  process.exit(0);
}

// ---------- helpers ----------
const get = async (url, opts = {}) => {
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 1500 * attempt));
    try {
      const res = await fetch(url, {
        ...opts,
        headers: { 'User-Agent': UA, 'Accept-Language': 'pt-PT,pt;q=0.9,en;q=0.8', ...(opts.headers || {}) },
        signal: AbortSignal.timeout(30000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (e) {
      if (attempt === 3) throw new Error(`${url}: ${e.message}`);
    }
  }
};
const decode = (s = '') => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&([a-z]+);/gi, (m, n) => ({ amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ',
    aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', atilde: 'ã', otilde: 'õ',
    ccedil: 'ç', ecirc: 'ê', acirc: 'â', ocirc: 'ô', agrave: 'à', ordf: 'ª', ordm: 'º',
    ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…' }[n.toLowerCase()] ?? m))
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (xml, name) => decode((xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`)) || [])[1] || '');
const rssItems = (xml) => xml.match(/<item>[\s\S]*?<\/item>/g) || [];
// Pordata press releases share one page; the #date fragment keeps them apart.
const normUrl = (u) => (/pordata\.pt\/imprensa#/.test(u) ? u
  : u.replace(/^http:/, 'https:').replace(/[?#].*$/, '').replace(/\/$/, ''));

const STOP = new Set(('para pela pelo pelos pelas como mais menos sobre entre desde ainda depois antes quando onde '
  + 'esta este estes estas isso isto essa esse aquela aquele muito muitos muita foram será serão está estão '
  + 'pode podem diz dizem disse afirma garante vai vão tem têm teve seus suas mesmo também apenas contra '
  + 'madeira madeirense madeirenses região regional funchal hoje ontem amanhã video vídeo audio áudio fotos '
  + 'with from that this have will após qual quais cada todos todas').split(' '));
const tokens = (title) => new Set(title.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length >= 4 && !STOP.has(w)));

const errors = [];
const items = []; // {outlet, title, url, date, section, extra:{}}

// ---------- dnoticias ----------
async function dnoticias() {
  const home = await get('https://www.dnoticias.pt/');
  const mostRead = [];
  const mr = home.split(/<h2>Mais Lidas<\/h2>/)[1] || '';
  for (const m of mr.matchAll(/https:\/\/www\.dnoticias\.pt\/\d{4}\/\d\d\/\d\d\/\d+-[^"#/]+\//g)) {
    const u = normUrl(m[0]);
    if (!mostRead.includes(u)) mostRead.push(u);
    if (mostRead.length >= 10) break;
  }
  // The day archive lists every article of the day; RSS only has ~20.
  const days = [];
  for (let t = Date.now(); t >= since - 864e5; t -= 864e5) {
    const d = new Date(t);
    days.push(`${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${String(d.getUTCDate()).padStart(2, '0')}`);
  }
  for (const day of days) {
    let html;
    try { html = await get(`https://www.dnoticias.pt/archive/${day}/`); } catch (e) { errors.push(`dnoticias archive ${day}: ${e.message}`); continue; }
    for (const block of html.split(/data-article="/).slice(1)) {
      const id = block.match(/^(\d+)/)?.[1];
      const url = block.match(/https:\/\/www\.dnoticias\.pt\/\d{4}\/\d\d\/\d\d\/\d+-[^"#/]+\//)?.[0];
      if (!id || !url) continue;
      const section = decode(block.match(/teaser--category[^"]*"[^>]*>[\s\S]*?<\/span>([\s\S]*?)<\/span>/)?.[1] || '');
      const title = decode(block.match(/<h\d[^>]*>([\s\S]*?)<\/h\d>/)?.[1] || '')
        || url.split('/').slice(-2)[0].replace(/^\d+-/, '').replace(/-/g, ' ');
      const premium = /data-paywall="true"/.test(block);
      const d = url.match(/(\d{4})\/(\d\d)\/(\d\d)/);
      items.push({ outlet: 'dnoticias', title, url: normUrl(url), id, section, date: Date.UTC(+d[1], d[2] - 1, +d[3], 12), extra: { premium } });
    }
  }
  // RSS gives exact times for the newest items.
  try {
    for (const it of rssItems(await get('https://www.dnoticias.pt/rss.xml'))) {
      const u = normUrl(tag(it, 'link'));
      const found = items.find((x) => x.url === u);
      const date = Date.parse(tag(it, 'pubDate'));
      if (found) { found.date = date; found.title = tag(it, 'title'); found.section ||= tag(it, 'category'); }
    }
  } catch (e) { errors.push(`dnoticias rss: ${e.message}`); }
  const dn = items.filter((x) => x.outlet === 'dnoticias');
  dn.forEach((x) => { const r = mostRead.indexOf(x.url); if (r >= 0) x.extra.mostRead = r + 1; });
  for (const u of mostRead) {
    if (!dn.some((x) => x.url === u)) {
      const d = u.match(/(\d{4})\/(\d\d)\/(\d\d)\/(\d+)/);
      items.push({ outlet: 'dnoticias', url: u, id: d[4], title: u.split('/').pop().replace(/^\d+-/, '').replace(/-/g, ' '),
        section: '', date: Date.UTC(+d[1], d[2] - 1, +d[3], 12), extra: { mostRead: mostRead.indexOf(u) + 1 } });
    }
  }
  // Comment counts, batched.
  const all = items.filter((x) => x.outlet === 'dnoticias');
  for (let i = 0; i < all.length; i += 50) {
    const batch = all.slice(i, i + 50);
    try {
      const res = JSON.parse(await get('https://comentarios.dnoticias.pt/api/comments/count/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://www.dnoticias.pt' },
        body: JSON.stringify({ data: batch.map((x) => ({ origin: 'www.dnoticias.pt', origin_id: x.id })) }),
      }));
      for (const r of res.results || []) {
        const x = batch.find((b) => b.id === String(r.origin_id));
        if (x) x.extra.comments = r.count;
      }
    } catch (e) { errors.push(`dnoticias comments: ${e.message}`); }
  }
}

// ---------- JM Madeira ----------
const JM_SECTIONS = { 930: 'Início', 996: 'Região', 997: 'Ocorrências', 1001: 'Economia', 1002: 'Cultura', 1005: 'Nacional' };
async function jm() {
  for (const [id, section] of Object.entries(JM_SECTIONS)) {
    let xml;
    try { xml = await get(`https://www.jm-madeira.pt/rss.jsp?sezione=${id}`); } catch (e) { errors.push(`JM ${section}: ${e.message}`); continue; }
    for (const it of rssItems(xml)) {
      const url = normUrl(tag(it, 'link'));
      if (items.some((x) => x.url === url)) continue;
      items.push({ outlet: 'JM', title: tag(it, 'title'), url, section, date: Date.parse(tag(it, 'pubDate')), extra: {} });
    }
  }
  try {
    const home = await get('https://www.jm-madeira.pt/');
    const mr = home.split(/Mais Lidas/)[1] || '';
    const mostRead = [];
    for (const m of mr.matchAll(/https:\/\/www\.jm-madeira\.pt\/not[^"]+?\/\d+\/[^"]+?\.html/g)) {
      const u = normUrl(m[0]);
      if (!mostRead.includes(u)) mostRead.push(u);
      if (mostRead.length >= 10) break;
    }
    mostRead.forEach((u, i) => {
      let x = items.find((y) => y.url === u);
      if (!x) {
        x = { outlet: 'JM', url: u, title: decodeURIComponent(u.split('/').pop()).replace(/\.html$/, '').replace(/-/g, ' '), section: '', date: Date.now(), extra: {} };
        items.push(x);
      }
      x.extra.mostRead = i + 1;
    });
  } catch (e) { errors.push(`JM home: ${e.message}`); }
}

// ---------- RTP Madeira (+ Antena 1 Madeira audio pieces) ----------
async function rtp() {
  const after = new Date(since).toISOString().slice(0, 19);
  const cats = {};
  try {
    for (const c of JSON.parse(await get('https://madeira.rtp.pt/wp-json/wp/v2/categories?per_page=100&_fields=id,name'))) cats[c.id] = decode(c.name);
  } catch { /* names are a nicety */ }
  for (let page = 1; page <= 3; page++) {
    let posts;
    try {
      posts = JSON.parse(await get(`https://madeira.rtp.pt/wp-json/wp/v2/posts?per_page=100&page=${page}&after=${after}&_fields=date_gmt,link,title,categories`));
    } catch (e) { if (page === 1) errors.push(`RTP Madeira: ${e.message}`); break; }
    for (const p of posts) {
      const title = decode(p.title.rendered);
      const audio = /\(áudio\)|-audio\/?$/i.test(title + p.link);
      items.push({ outlet: audio ? 'Antena 1 Madeira' : 'RTP Madeira', title, url: normUrl(p.link),
        section: (p.categories || []).map((c) => cats[c]).filter(Boolean).join(', '),
        date: Date.parse(p.date_gmt + 'Z'), extra: { media: /\(vídeo\)/i.test(title) ? 'video' : audio ? 'audio' : '' } });
    }
    if (posts.length < 100) break;
  }
}

// ---------- DREM (regional statistics office) ----------
// Statistics stay newsworthy for days, so releases count for STATS_DAYS.
const STATS_DAYS = 7;
async function drem() {
  const html = await get('https://estatistica.madeira.gov.pt/');
  const seenUrls = new Set();
  for (const m of html.matchAll(/class="jsn-themeslider-caption-link" href="([^"]+\/\d+-(\d\d)-(\d\d)-(\d{4})-[^"]+\.html)"\s*>([^<]+)/g)) {
    const url = normUrl(m[1]);
    if (seenUrls.has(url)) continue;
    seenUrls.add(url);
    const date = Date.parse(`${m[4]}-${m[3]}-${m[2]}T12:00:00Z`);
    if (date < Date.now() - STATS_DAYS * 864e5) continue;
    items.push({ outlet: 'DREM', title: decode(m[5]).replace(/\s*\(Ler mais\.*\)\s*$/i, ''), url,
      section: 'Estatística', date, extra: { stats: true } });
  }
}

// ---------- Pordata (national statistics, press releases) ----------
const PT_MONTHS = { janeiro: 1, fevereiro: 2, 'março': 3, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7,
  agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
async function pordata() {
  const html = await get('https://www.pordata.pt/imprensa');
  // <a ...>25 de novembro de 2026: Title</a><br/><span class="Text_Note">Summary</span>
  for (const m of html.matchAll(/>(\d{1,2}) de ([a-zç]+) de (\d{4}): ([^<]+)<\/a>(?:<br\/?>)?\s*<span class="Text_Note">([^<]*)/gi)) {
    const month = PT_MONTHS[m[2].toLowerCase()];
    if (!month) continue;
    const iso = `${m[3]}-${String(month).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    const date = Date.parse(`${iso}T12:00:00Z`);
    if (date < Date.now() - 2 * STATS_DAYS * 864e5) continue;
    const title = decode(m[4]);
    items.push({ outlet: 'Pordata', title, url: `https://www.pordata.pt/imprensa#${iso}`, section: 'Estatística',
      date, extra: { stats: true, madeira: /madeira|regi(õ|o)es aut(ó|o)nomas/i.test(title + decode(m[5])) } });
  }
}

// ---------- Google News ----------
const OWN = /^(dnoticias\.pt|JM Madeira|RTP Madeira)$/i;
const TIP = /madeira island news|madeira ?weekly/i;
async function googleNews() {
  const feeds = [
    ['pt', 'https://news.google.com/rss/search?q=Madeira+when:2d&hl=pt-PT&gl=PT&ceid=PT:pt-150'],
    ['en', 'https://news.google.com/rss/search?q=Madeira+island+when:3d&hl=en-GB&gl=GB&ceid=GB:en'],
  ];
  for (const [lang, url] of feeds) {
    let xml;
    try { xml = await get(url); } catch (e) { errors.push(`Google News ${lang}: ${e.message}`); continue; }
    for (const it of rssItems(xml)) {
      const source = tag(it, 'source');
      if (OWN.test(source) || TIP.test(source)) continue; // already fetched directly
      const title = tag(it, 'title').replace(new RegExp(`\\s+-\\s+${source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), '');
      items.push({ outlet: source, title, url: tag(it, 'link'), section: lang === 'en' ? 'English press' : '',
        date: Date.parse(tag(it, 'pubDate')), extra: { gn: true, national: !/funchal not|madeira/i.test(source) } });
    }
  }
}

// ---------- tips: Madeira Island News + Madeira Weekly (never a source) ----------
async function tips() {
  const wp = async (outlet, base) => {
    const posts = JSON.parse(await get(`${base}/wp-json/wp/v2/posts?per_page=40&_fields=date_gmt,link,title`));
    return posts.map((p) => ({ outlet, title: decode(p.title.rendered), url: p.link, section: 'tip',
      date: Date.parse(p.date_gmt + 'Z'), extra: { tip: true } }));
  };
  const [min, mw] = await Promise.allSettled([
    wp('Madeira Island News', 'https://www.madeiraislandnews.com'),
    wp('Madeira Weekly', 'https://madeira-weekly.com'),
  ]);
  for (const [r, name] of [[min, 'Madeira Island News'], [mw, 'Madeira Weekly']]) {
    if (r.status === 'fulfilled') items.push(...r.value); else errors.push(`${name}: ${r.reason.message}`);
  }
  // View counts sit in the listing pages ("454 views").
  const views = new Map();
  for (const page of ['', 'page/2/', 'page/3/']) {
    let html;
    try { html = await get(`https://www.madeiraislandnews.com/${page}`); } catch { continue; }
    for (const a of html.match(/<article[\s\S]*?<\/article>/g) || []) {
      const url = (a.match(/<a href="([^"]+\.html)"/) || [])[1];
      const v = (a.match(/view-count[^>]*>\s*([\d.,]+)\s*views?/i) || [])[1];
      if (url && v && !views.has(url)) views.set(url, +v.replace(/[.,]/g, ''));
    }
  }
  for (const x of items) if (x.outlet === 'Madeira Island News' && views.has(x.url)) x.extra.views = views.get(x.url);
}

// ---------- already covered ----------
function covered() {
  const urls = new Set();
  const dir = path.join(REPO, 'articles');
  try {
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith('.source.txt') && !f.endsWith('.md')) continue;
      const txt = fs.readFileSync(path.join(dir, f), 'utf8');
      for (const m of txt.matchAll(/https?:\/\/[^\s)\]"'>]+/g)) urls.add(normUrl(m[0]));
    }
  } catch { errors.push(`could not read ${dir}`); }
  for (const [u] of Object.entries(loadSeen())) urls.add(normUrl(u));
  return urls;
}
async function liveTitles() {
  try {
    const xml = await get('https://www.timesofmadeira.com/feed');
    return (xml.match(/<entry>[\s\S]*?<\/entry>/g) || []).map((e) => tag(e, 'title')).slice(0, 40);
  } catch (e) { errors.push(`timesofmadeira feed: ${e.message}`); return []; }
}

// ---------- run ----------
await Promise.all([
  dnoticias().catch((e) => errors.push(`dnoticias: ${e.message}`)),
  jm().catch((e) => errors.push(`JM: ${e.message}`)),
  rtp().catch((e) => errors.push(`RTP: ${e.message}`)),
  googleNews().catch((e) => errors.push(`Google News: ${e.message}`)),
  drem().catch((e) => errors.push(`DREM: ${e.message}`)),
  pordata().catch((e) => errors.push(`Pordata: ${e.message}`)),
  tips().catch((e) => errors.push(`tips: ${e.message}`)),
]);
const done = covered();
const seen = loadSeen();
const ours = await liveTitles();
// Our own readers' engagement per topic (performance.mjs). A story on a topic
// that beats our norm gets up to +5, one that trails it up to -3.
const perf = await loadPerformance();
// A missing Facebook token is the normal setup, not a fetch problem.
if (perf?.errors?.length) errors.push(...perf.errors.filter((e) => !/no token/.test(e)).map((e) => `reader performance, ${e}`));
const readerFit = (titles) => {
  const hits = topicsOf(titles, 1).map((t) => [t, perf?.topics?.[t]]).filter(([, v]) => v && v.n >= 2);
  if (!hits.length) return { bonus: 0, label: null };
  const [t, v] = hits.sort((a, b) => Math.abs(b[1].index - 1) - Math.abs(a[1].index - 1))[0];
  return { bonus: Math.max(-3, Math.min(5, 10 * (v.index - 1))), label: `readers: ${t} x${v.index.toFixed(2)}` };
};

const SKIP_SECTION = /desporto|sport|opini|crónica|cronica|análise|artigos|necrolog|patrocinad|mundo|pessoas|religi/i;
const SKIP_TITLE = /concerto de natal do di[aá]rio|obituary|euromilh|totoloto|totobola|eurodreams|chave (vencedora|do sorteio)|horóscopo|farmácias de serviço|^dr\.? |^d\.? /i;
const fresh = items.filter((x) => x.date >= since - 12 * 3600e3 || x.extra.mostRead || x.extra.stats)
  .filter((x) => !SKIP_SECTION.test(x.section) && !SKIP_TITLE.test(x.title) && !/\/desporto\//.test(x.url));

// Group the same story across outlets: union-find on title-token overlap.
const parent = fresh.map((_, i) => i);
const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
const toks = fresh.map((x) => tokens(x.title));
for (let i = 0; i < fresh.length; i++) {
  for (let j = i + 1; j < fresh.length; j++) {
    const a = toks[i], b = toks[j];
    let shared = 0;
    for (const w of a) if (b.has(w)) shared++;
    if (shared >= 2 && shared / Math.min(a.size, b.size) >= 0.6 && shared / Math.max(a.size, b.size) >= 0.3) parent[find(i)] = find(j);
  }
}
const groups = new Map();
fresh.forEach((x, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(x); });

const ACCIDENT = /acidente|atropel|despiste|colis|queda|caiu|ferid|resgat|socorrid|desaparecid|afogad|incêndio|incendio/i;
const DEATH = /morre|morte|mortal|óbito|faleceu|falece|sem vida|cadáver|vítima mortal|morto/i;

const stories = [...groups.values()].map((all) => {
  // Tips count as a reader signal only; they never become a link or the primary.
  const tipItems = all.filter((x) => x.extra.tip);
  const g = all.filter((x) => !x.extra.tip);
  const tipOnly = !g.length;
  if (tipOnly) g.push(...tipItems);
  const views = Math.max(0, ...tipItems.map((x) => x.extra.views || 0));
  const outlets = [...new Set(g.map((x) => x.outlet))];
  const comments = Math.max(0, ...g.map((x) => x.extra.comments || 0));
  const dnRank = Math.min(99, ...g.filter((x) => x.outlet === 'dnoticias').map((x) => x.extra.mostRead || 99));
  const jmRank = Math.min(99, ...g.filter((x) => x.outlet === 'JM').map((x) => x.extra.mostRead || 99));
  const national = outlets.filter((o) => g.some((x) => x.outlet === o && x.extra.national));
  // National / English pickup only counts when the story is also local news.
  const local = g.some((x) => /dnoticias|JM|RTP|Antena|Funchal Not|DREM/i.test(x.outlet));
  // Official statistics: DREM is always Madeira; Pordata only when it covers Madeira.
  const stats = g.some((x) => x.outlet === 'DREM' || (x.outlet === 'Pordata' && x.extra.madeira));
  const english = local && g.some((x) => x.section === 'English press');
  const titles = g.map((x) => x.title).join(' | ');
  const fit = readerFit(titles);
  const score = (tipOnly ? 0 : 3 * (outlets.length - 1))
    + (dnRank < 99 ? 11 - dnRank : 0) + (jmRank < 99 ? 11 - jmRank : 0)
    + 2.5 * Math.log2(1 + comments)
    + (local ? 2 * Math.min(national.length, 3) : 0) + (english ? 3 : 0)
    + (stats ? 4 : 0)
    + (views ? Math.max(-1, Math.min(5, 2.5 * Math.log2(views / 300))) : 0)
    + fit.bonus;
  const primary = g.find((x) => x.outlet === 'dnoticias') || g.find((x) => x.outlet === 'JM')
    || g.find((x) => /RTP|Antena/.test(x.outlet)) || g.find((x) => x.outlet === 'DREM') || g[0];
  const alreadyCovered = g.some((x) => done.has(x.url));
  const declined = g.find((x) => seen[x.url]?.decision === 'no');
  return {
    score: Math.round(score * 10) / 10,
    readers: fit.label,
    title: primary.title,
    outlets: tipOnly ? [] : outlets, comments, views,
    mostRead: [dnRank < 99 && `dnoticias #${dnRank}`, jmRank < 99 && `JM #${jmRank}`].filter(Boolean),
    national, english,
    sections: [...new Set(g.map((x) => x.section).filter(Boolean))],
    media: [...new Set(g.map((x) => x.extra.media).filter(Boolean))],
    premium: !!primary.extra.premium,
    flags: [stats && 'official-statistics', g.some((x) => x.outlet === 'Pordata' && !x.extra.madeira) && 'national-statistics',
      ACCIDENT.test(titles) && (DEATH.test(titles) ? 'accident-with-death' : 'accident-no-death'),
      tipOnly && 'tip-only'].filter(Boolean),
    status: alreadyCovered ? 'covered' : declined ? 'declined' : 'new',
    newest: new Date(Math.max(...g.map((x) => x.date || 0))).toISOString().slice(0, 16).replace('T', ' '),
    links: tipOnly ? [] : g.map((x) => ({ outlet: x.outlet, title: x.title, url: x.url })),
    tips: tipItems.map((x) => ({ outlet: x.outlet, title: x.title, views: x.extra.views || null, url: x.url })),
  };
}).sort((a, b) => b.score - a.score);

// Every tip of the window plus two days, most-viewed first: English titles rarely
// group with the Portuguese ones, so the skill matches them by meaning.
const tipList = items.filter((x) => x.extra.tip && x.date >= since - 48 * 3600e3)
  .sort((a, b) => (b.extra.views || 0) - (a.extra.views || 0))
  .map((x) => ({ outlet: x.outlet, title: x.title, views: x.extra.views || null,
    date: new Date(x.date).toISOString().slice(0, 16).replace('T', ' '), url: x.url }));
const viewed = tipList.map((t) => t.views).filter(Boolean).sort((a, b) => a - b);
const tipViewsMedian = viewed.length ? viewed[Math.floor(viewed.length / 2)] : null;

if (argv.includes('--json')) {
  console.log(JSON.stringify({ hours: HOURS, errors, ourRecentTitles: ours, tipViewsMedian, tips: tipList, stories }, null, 2));
  process.exit(0);
}
console.log(`News scout: last ${HOURS}h, ${items.length} items, ${stories.length} stories (${stories.filter((s) => s.status === 'new').length} new)\n`);
if (errors.length) console.log(`Fetch problems:\n  ${errors.join('\n  ')}\n`);
for (const [i, s] of stories.entries()) {
  if (s.status !== 'new' && !argv.includes('--all')) continue;
  const sig = [s.outlets.length && `${s.outlets.length} outlet${s.outlets.length > 1 ? 's' : ''}`, s.comments && `${s.comments} comments`,
    s.views && `MIN ${s.views} views`,
    ...s.mostRead, s.national.length && `national: ${s.national.join(', ')}`, s.english && 'English press',
    ...s.media, s.premium && 'paywall', ...s.flags, s.readers, s.status !== 'new' && s.status].filter(Boolean).join(' · ');
  console.log(`[${s.score}] ${s.title}\n   ${sig}\n   ${s.sections.join(', ')} · newest ${s.newest}`);
  for (const l of s.links.slice(0, 4)) console.log(`   - ${l.outlet}: ${l.url}`);
  for (const t of s.tips.slice(0, 2)) console.log(`   ~ tip, never link: ${t.outlet}: ${t.title}${t.views ? ` (${t.views} views)` : ''}`);
  console.log('');
  if (i > 60) break;
}
console.log(`Tips (never a source, never linked; median ${tipViewsMedian ?? '?'} views):`);
for (const t of tipList.slice(0, 30)) console.log(`  ${t.views ?? '-'}\t${t.outlet}: ${t.title}`);
console.log('');
console.log(`Our latest posts (for duplicate check):\n  ${ours.slice(0, 25).join('\n  ')}`);
