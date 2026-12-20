#!/usr/bin/env node
// Refreshes the closed-trails table in "All Currently Closed Levadas And
// Hiking Paths" (timesofmadeira.com/currently-closed-hiking-paths-and-levadas)
// from the IFCN list of recommended walking trails. Runs once a day from
// .github/workflows/trail-closures.yml.
//
//   node update-trail-closures.mjs [--dry-run] [--init] [--blog <subdomain>] [--post-id <id>]
//
// Only closed and partly closed trails are listed: a trail is closed when its
// IFCN status says ENCERRADO, partly closed when it is open but a section of
// it is marked closed. Each trail name gets a pin linking to it on Google
// Maps. The table is built by bs2/scripts/make-table.mjs and lives in the
// post as one custom_html block marked data-tom="ifcn-trails";
// only that block is replaced, the rest of the article is left alone.
// --init replaces the post's first native table with the block instead (the
// one-time switch from the old hand-made table).
//
// Nothing is written when the IFCN page cannot be read or no longer looks
// like the trail table, so a site change never empties the article.
// --dry-run prints the table HTML and the trail list instead of writing.
//
// The key is read from HYVOR_CONSOLE_KEY, or from ~/.hyvor/console-key.
import { DEV_BLOG, hyvorClient } from './lib-hyvor.mjs';
import { pinLink, renderTable } from '../../bs2/scripts/make-table.mjs';

const IFCN_URL = 'https://ifcn.madeira.gov.pt/en/atividades-de-natureza/percursos-pedestres-recomendados/percursos-pedestres-recomendados.html';
const LIVE_BLOG = 'times-of-madeira';
const POST_ID = 18665;
const MARK = 'ifcn-trails';

const argv = process.argv.slice(2);
const arg = (name, fallback = null) => {
  const i = argv.indexOf(`--${name}`);
  return i === -1 ? fallback : argv[i + 1];
};
const flag = (name) => argv.includes(`--${name}`);
const subdomain = arg('blog') || process.env.HYVOR_BLOG_SUBDOMAIN || LIVE_BLOG;
const postId = Number(arg('post-id') || POST_ID);
const warn = (m) => console.log(process.env.GITHUB_ACTIONS ? `::warning::${m}` : `warning: ${m}`);

// --- read the IFCN table -----------------------------------------------------
async function fetchPage() {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(IFCN_URL, { headers: { 'User-Agent': 'Mozilla/5.0 (TimesOfMadeira trail status)' } });
      if (!res.ok) throw new Error(`IFCN answered ${res.status}`);
      return await res.text();
    } catch (err) {
      if (attempt >= 2) throw err;
      await new Promise((r) => setTimeout(r, 10000));
    }
  }
}

const decode = (s) => s
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));
// A cell's text as lines (one per <p> or <br>).
const lines = (cell) => decode(cell.replace(/<\/p>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''))
  .split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter((l) => l && l !== 'MAPA');

function parseTrails(page) {
  const start = page.indexOf('<table id="data-table"');
  if (start === -1) throw new Error('the IFCN page has no trail table (id="data-table")');
  const table = page.slice(start, page.indexOf('</table>', start));
  const head = lines(table.slice(0, table.indexOf('</thead>'))).join(' ');
  if (!/NOME DO PERCURSO/.test(head) || !/ESTADO/.test(head)) throw new Error(`unexpected IFCN table header: ${head}`);
  const trails = [];
  for (const [row] of table.matchAll(/<tr[\s\S]*?<\/tr>/g)) {
    const cells = [...row.matchAll(/<td[\s\S]*?<\/td>/g)].map((m) => lines(m[0]));
    if (cells.length < 7) continue;
    const [, pr, name, distance, places, status] = cells;
    trails.push({ pr: pr.join(' '), name: name.join(' '), distance: distance.join(' '), places, status });
  }
  if (trails.length < 20) throw new Error(`only ${trails.length} trails found on the IFCN page`);
  return trails;
}

// --- Portuguese notes to English -----------------------------------------------
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const date = (d, m, y) => `${+d} ${MONTHS[m - 1]} ${y}`;
const CLOSED_RE = /encerrad[oa]|fechad[oa]|interdit[oa]/i;
const PHRASES = [
  [/^\*\s*/, ''],
  [/\bVereda oeste\b/i, 'Western path'],
  [/\bVereda este\b/i, 'Eastern path'],
  [/\(pelos túneis\)/i, '(through the tunnels)'],
  [/\(pel[oa]s? ([^)]+)\)/i, '(via $1)'],
  [/\s*[-–]\s*(encerrad[oa]|fechad[oa]|interdit[oa])$/i, ': closed'],
  [/^Percurso nos dois sentidos entre o (.+?) e o (.+)$/i, 'Two-way between $1 and $2'],
  [/^Percurso de sentido único entre o (.+?) e o (.+?) reaberto a partir de (\d+)\/(\d+)\/(\d{4})$/i,
    (_, a, b, d, m, y) => `One-way from ${a} to ${b}, reopened on ${date(d, m, y)}`],
];
// Words that show a note is still (partly) Portuguese.
const PORTUGUESE = /\b(percurso|entre|sentido|aberto|até|desde|reaberto|troço|apenas|pelo|pela|regresso|encerrad[oa])\b/i;

function translate(line) {
  let out = line;
  for (const [re, to] of PHRASES) out = out.replace(re, to);
  if (PORTUGUESE.test(out)) return null;
  return out;
}
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const dashes = (s) => s.replace(/ - /g, ' – ');
// A Google Maps search for the trail by PR number and name (that finds the
// trail itself, the name alone sometimes a list); IFCN gives no coordinates.
const mapUrl = (t) => `https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(`PR${t.pr} ${t.name}, Madeira`)}`;
const km = (s) => s.replace(/(\d),(\d)/g, '$1.$2').replace(/\bKm\b/g, 'km').replace(/\s*de regresso\)/i, ' back)');

function classify(t) {
  const label = t.status[0] || '';
  const closed = /ENCERRAD|FECHAD|CLOSED/i.test(label);
  const open = /ABERT|OPEN/i.test(label);
  if (!closed && !open) warn(`PR${t.pr} ${t.name}: unknown IFCN status "${label}"`);
  if (closed) return 'closed';
  const rest = [...t.places.slice(1), ...t.status.slice(1)];
  if (rest.some((l) => CLOSED_RE.test(l) || /parcial/i.test(l))) return 'partly';
  return open ? 'open' : 'unknown';
}

// The extra lines of a partly closed trail: its route variants (closed or
// open) and the IFCN notes, in English. A note without a translation is left
// out with a warning, so add its wording to PHRASES.
function partlyNote(t) {
  const variants = t.places.slice(1).map((l) => (CLOSED_RE.test(l) ? l : `${l}: open`));
  const notes = [...variants.filter((l) => CLOSED_RE.test(l)), ...variants.filter((l) => !CLOSED_RE.test(l)), ...t.status.slice(1)];
  return notes.map((l) => {
    const en = translate(l);
    if (!en) warn(`PR${t.pr} ${t.name}: no English for "${l}" - left out of the table`);
    return en;
  }).filter(Boolean).join('. ');
}

function buildTable(trails, today) {
  const listed = trails.map((t) => ({ ...t, state: classify(t) })).filter((t) => t.state !== 'open');
  const closed = listed.filter((t) => t.state === 'closed').length;
  const partly = listed.filter((t) => t.state === 'partly').length;
  const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Atlantic/Madeira' }).format(today);
  const counts = [`${closed} trail${closed === 1 ? '' : 's'} closed`, partly && `${partly} partly closed`].filter(Boolean).join(', ');
  const rows = listed.map((t) => {
    const route = [t.places[0] && dashes(t.places[0]), km(t.distance)].filter(Boolean).join(' · ');
    const label = `PR${esc(t.pr)} ${esc(t.name)}${pinLink(mapUrl(t), `${esc(t.name)} on Google Maps`)}<span class="d n">${esc(route)}</span>`;
    if (t.state === 'closed') return [label, { v: 'Closed 🚧' }];
    if (t.state === 'partly') return [label, { v: 'Partly closed ⚠️', note: esc(partlyNote(t)) }];
    return [label, { v: esc(t.status[0] || 'Unknown') }];
  });
  const html = renderTable({
    type: 'table',
    id: MARK,
    align: 'left',
    caption: `${counts} · IFCN status checked ${day}`,
    columns: ['Trail', 'Status'],
    rows,
  });
  return { html, listed };
}

// --- write the post --------------------------------------------------------------
const trails = parseTrails(await fetchPage());
const { html, listed } = buildTable(trails, new Date());
for (const t of listed) console.log(`${t.state.padEnd(7)} PR${t.pr} ${t.name}`);
console.log(`${listed.length} of ${trails.length} trails listed`);

if (flag('dry-run')) {
  console.log(`\n${html}`);
  process.exit(0);
}

const { doc, save, publish } = await hyvorClient(subdomain).openPost(postId);
const nodes = doc.content || [];
const textOf = (n) => (n.content || []).map((c) => c.text || '').join('');
let at = nodes.findIndex((n) => n.type === 'custom_html' && textOf(n).includes(`data-tom="${MARK}"`));
if (at === -1 && flag('init')) at = nodes.findIndex((n) => n.type === 'table');
if (at === -1) throw new Error(`post ${postId} has no data-tom="${MARK}" block (run once with --init to replace its first table)`);
nodes[at] = { type: 'custom_html', content: [{ type: 'text', text: html }] };

if (await save(doc)) {
  await publish();
  console.log(`post ${postId} on ${subdomain}${subdomain === DEV_BLOG ? ' (dev)' : ''}: table updated`);
} else {
  console.log(`post ${postId} on ${subdomain}: already up to date`);
}
