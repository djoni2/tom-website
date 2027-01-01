#!/usr/bin/env node
// Translate a published Times of Madeira post or page into German with
// Claude Sonnet 5.5 and publish it as the post's German variant (/de/<slug>).
//
//   node translate.mjs <post-id|slug> [--blog <subdomain>] [--draft] [--force] [--dry-run]
//   node translate.mjs --pages  [--blog ...]   the static pages (About, Contact, ...)
//   node translate.mjs --check  [--blog ...] [--fix]
//                                              translated posts whose English changed
//                                              since, plus static pages and new posts
//                                              with no German yet; --fix translates them
//   node translate.mjs --setup  [--blog ...]   blog name/description, menu and tag
//                                              names in German (run once per blog)
//   node translate.mjs --polls [id ...] [--force] [--deploy] [--dry-run] [--blog ...] [--repo ...]
//                                              German question and answers for the
//                                              polls in worker/src/polls.json (all
//                                              without German, or the ids given);
//                                              --deploy deploys the polls Worker
//
// Translating a post that embeds a poll also translates that poll and, on the
// live blog, deploys the Worker, so German readers see the poll in German.
//
// The English version must be live: write and publish first, translate after.
// Only the reader-visible text changes. Marks, links, images, embeds and the
// structure of charts, tables, related cards, polls and FAQ blocks are kept
// exactly; links to other posts point to their German version when one exists.
//
// Sonnet is called through the Claude Code CLI (`claude -p`), so it runs on
// the Claude plan of this computer and needs no API key.
//
// translations.json (next to this script's skill folder, see STATE) remembers
// a fingerprint of the English text each German variant was made from, which
// is how --check knows what to redo, and a fingerprint of the German text that
// was written, so a German edit made by hand in Hyvor is never overwritten
// without --force.
//
// The key is HYVOR_CONSOLE_KEY, or ~/.hyvor/console-key-prod for the live blog
// and ~/.hyvor/console-key for the dev blog.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEV_BLOG = 'dev-d287e71c-2526-4197-ae4c-a7f2efbf7c83';
const LIVE_BLOG = 'times-of-madeira';
const MODEL = 'claude-sonnet-5-5';
const LANG = 'de';
const STATE = path.join(HERE, '..', 'translations.json');
// Posts first published before this day are old articles: never translated
// by --check. New articles from this day on are.
const LAUNCH = Date.parse('2026-12-26T23:00:00Z') / 1000;
// The static pages that get a German version, with their German slugs
// (the same slugs as url_* in the theme's lang/de.yaml).
const PAGE_SLUGS = {
  about: 'ueber-uns',
  contact: 'kontakt',
  privacy: 'datenschutz',
  'editorial-standards': 'redaktionelle-grundsaetze',
  'subscribe-to-the-times-of-madeira-newsletter': 'newsletter-abonnieren',
  handpicked: 'empfehlungen',
};
// Fixed German titles where the menu and footer use the same words.
const PAGE_TITLES = {
  about: 'Über Times of Madeira',
  contact: 'Kontakt',
  privacy: 'Datenschutzerklärung',
  'editorial-standards': 'Redaktionelle Grundsätze',
};
// Theme routes and other paths that exist in both languages under the same
// path; links to them get /de in front.
const SAME_PATH = /^\/(tag\/[^/?#]+|weather-forecast|whats-on|madeira-quiz|reader-polls|press-media|author\/[^/?#]+|feed)?\/?$/;

const argv = process.argv.slice(2);
const arg = (n, d = null) => { const i = argv.indexOf(`--${n}`); return i === -1 ? d : argv[i + 1]; };
const flag = (n) => argv.includes(`--${n}`);
const VALUED = new Set(['blog', 'repo']);
const target = argv.find((a, i) => !a.startsWith('--') && !VALUED.has((argv[i - 1] || '').slice(2)));

const subdomain = arg('blog') || process.env.HYVOR_BLOG_SUBDOMAIN || DEV_BLOG;
const isLive = subdomain === LIVE_BLOG;
const SITE = isLive ? 'https://www.timesofmadeira.com' : `https://${subdomain}.hyvorblogs.io`;
const dryRun = flag('dry-run');
const log = (...a) => console.log(...a);

function readKey() {
  if (process.env.HYVOR_CONSOLE_KEY) return process.env.HYVOR_CONSOLE_KEY.trim();
  const f = path.join(os.homedir(), '.hyvor', isLive ? 'console-key-prod' : 'console-key');
  if (fs.existsSync(f)) return fs.readFileSync(f, 'utf8').trim();
  console.error(`No Console API key: set HYVOR_CONSOLE_KEY or save it to ${f}`);
  process.exit(3);
}
const KEY = readKey();
const BASE = `https://blogs.hyvor.com/api/console/v0/blog/${subdomain}`;

async function api(method, pathname, body) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${BASE}${pathname}`, {
      method,
      headers: { 'X-API-KEY': KEY, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    if (res.status >= 500 && attempt < 2) { await new Promise((r) => setTimeout(r, 1500)); continue; }
    if (!res.ok) { const e = new Error(`${method} ${pathname} failed (${res.status}): ${text.slice(0, 300)}`); e.status = res.status; throw e; }
    return text ? JSON.parse(text) : {};
  }
}

const sha1 = (s) => crypto.createHash('sha1').update(s).digest('hex');
// Fingerprint by meaning, not serialisation: the published copy and the
// editor's copy differ in key order and empty attrs.
function fingerprint(title, description, docJson) {
  const strip = (n) => {
    if (Array.isArray(n)) return n.map(strip);
    if (n && typeof n === 'object') {
      const o = {};
      for (const k of Object.keys(n).sort()) if (k !== 'suggestions' && n[k] !== null && k !== 'id') o[k] = strip(n[k]);
      return o;
    }
    return n;
  };
  return sha1(JSON.stringify([title || '', description || '', strip(JSON.parse(docJson || '{}'))]));
}

function loadState() {
  try { return JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch { return {}; }
}
function saveState(state) {
  fs.writeFileSync(STATE, JSON.stringify(state, null, 2) + '\n');
}

// ---------------------------------------------------------------------------
// Languages, posts and link map
// ---------------------------------------------------------------------------
let LANGS = null;
async function languages() {
  if (!LANGS) {
    const all = await api('GET', '/languages');
    LANGS = { en: all.find((l) => l.is_primary), de: all.find((l) => l.code === LANG) };
    if (!LANGS.de) {
      console.error(`The blog ${subdomain} has no "${LANG}" language yet. Add it in the Hyvor Console (Name: Deutsch, Code: de).`);
      process.exit(4);
    }
  }
  return LANGS;
}

async function listAll(pathname) {
  const out = [];
  for (let offset = 0; ; offset += 100) {
    const sep = pathname.includes('?') ? '&' : '?';
    const page = await api('GET', `${pathname}${sep}limit=100&offset=${offset}`);
    out.push(...page);
    if (page.length < 100) return out;
  }
}

// English path ("/some-slug") -> German URL, for every post and page that
// already has a published German variant.
let LINKS = null;
async function linkMap() {
  if (LINKS) return LINKS;
  const { en, de } = await languages();
  const [enPosts, dePosts, pages] = await Promise.all([
    listAll(`/posts?status=published&language_id=${en.id}`),
    listAll(`/posts?status=published&language_id=${de.id}`),
    api('GET', '/pages'),
  ]);
  const enSlug = new Map();
  for (const p of [...enPosts, ...pages]) {
    const v = (p.variants || []).find((x) => x.language_id === en.id);
    const slug = p.slug || v?.slug;
    if (slug) enSlug.set(p.id, slug);
  }
  LINKS = new Map();
  for (const p of dePosts) {
    const v = (p.variants || []).find((x) => x.language_id === de.id);
    if (v && v.status !== 'published') continue;
    const s = enSlug.get(p.id);
    if (s && p.url) LINKS.set(`/${s}`, p.url);
  }
  return LINKS;
}

// Rewrites one href for the German page. External links stay.
function germanHref(href, links) {
  if (!href) return href;
  let m = href.match(/^(?:https?:\/\/(?:www\.)?timesofmadeira\.com|https?:\/\/[a-z0-9-]+\.hyvorblogs\.io)?(\/[^?#]*)?([?#].*)?$/i);
  if (!m || (!m[1] && !/^(https?:)?\/\//.test(href) && !href.startsWith('/'))) return href;
  if (!/^\//.test(href) && !/timesofmadeira\.com|hyvorblogs\.io/i.test(href)) return href;
  const p = (m[1] || '/').replace(/\/+$/, '') || '/';
  const rest = m[2] || '';
  if (p.startsWith('/de/') || p === '/de' || p.startsWith('/media/')) return href;
  if (links.has(p)) return links.get(p) + rest;
  if (SAME_PATH.test(p)) return `${SITE}/de${p === '/' ? '' : p}${rest}`;
  return href; // an English post with no German version yet
}

// ---------------------------------------------------------------------------
// Pull the translatable text out of a ProseMirror document
// ---------------------------------------------------------------------------
// Inline content becomes a small HTML string the model translates in one
// piece, so word order can change around bold text and links:
//   <b> strong, <i> em, <sup>, <code>, <a n="3"> link number 3, <br>.
// custom_html blocks are split into text runs and translatable attributes,
// so chart markup and SVG paths never reach the model.
const MARK_TAG = { strong: 'b', em: 'i', sup: 'sup', code: 'code' };
const TAG_MARK = Object.fromEntries(Object.entries(MARK_TAG).map(([k, v]) => [v, k]));
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const HAS_WORDS = /\p{L}{2,}/u;

function inlineToMini(nodes, links) {
  let out = '';
  for (const n of nodes) {
    if (n.type === 'hard_break') { out += '<br>'; continue; }
    if (n.type !== 'text') return null;
    let t = esc(n.text);
    const marks = n.marks || [];
    for (const m of marks) {
      if (m.type === 'link') {
        links.push(m.attrs);
        t = `<a n="${links.length - 1}">${t}</a>`;
      } else if (MARK_TAG[m.type]) {
        t = `<${MARK_TAG[m.type]}>${t}</${MARK_TAG[m.type]}>`;
      } else return null;
    }
    out += t;
  }
  return out;
}

// Mini HTML back to ProseMirror inline nodes. Throws when the model broke
// the markup, so the caller can retry or keep the English block.
function miniToInline(str, linkAttrs, linkFix) {
  const nodes = [];
  const stack = [];
  const re = /<(\/?)(b|i|sup|code|a|br)(?:\s+n="(\d+)")?\s*\/?>/g;
  let last = 0;
  const pushText = (raw) => {
    if (!raw) return;
    if (/[<>]/.test(raw)) throw new Error(`stray markup in "${raw.slice(0, 60)}"`);
    const marks = stack.map((s) => s.mark);
    nodes.push(marks.length ? { type: 'text', text: unesc(raw), marks } : { type: 'text', text: unesc(raw) });
  };
  for (let m; (m = re.exec(str));) {
    pushText(str.slice(last, m.index));
    last = re.lastIndex;
    const [, close, tag, n] = m;
    if (tag === 'br') { nodes.push({ type: 'hard_break' }); continue; }
    if (close) {
      const top = stack.pop();
      if (!top || top.tag !== tag) throw new Error(`unbalanced </${tag}>`);
      continue;
    }
    if (tag === 'a') {
      const attrs = linkAttrs[Number(n)];
      if (!attrs) throw new Error(`unknown link n="${n}"`);
      stack.push({ tag, mark: { type: 'link', attrs: { ...attrs, href: linkFix(attrs.href) } } });
    } else stack.push({ tag, mark: { type: TAG_MARK[tag] } });
  }
  pushText(str.slice(last));
  if (stack.length) throw new Error('unclosed tag');
  // Merge neighbours with the same marks, as the editor would.
  const merged = [];
  for (const n of nodes) {
    const prev = merged[merged.length - 1];
    if (prev && n.type === 'text' && prev.type === 'text' && JSON.stringify(prev.marks || []) === JSON.stringify(n.marks || [])) prev.text += n.text;
    else merged.push(n);
  }
  return merged;
}

const TRANSLATABLE_ATTRS = /\s(alt|title|aria-label|placeholder|data-label|data-title|data-question|data-options)="([^"]*)"/g;
const JSONLD_KEYS = new Set(['name', 'text', 'description', 'headline', 'caption']);

// Splits custom_html into [{kind:'raw'|'text'|'attr'|'jsonld', ...}] so only
// the human text is sent and everything else is put back byte for byte.
function splitHtml(html) {
  const parts = [];
  const re = /(<script\b[^>]*>)([\s\S]*?)(<\/script>)|(<style\b[^>]*>[\s\S]*?<\/style>)|(<!--[\s\S]*?-->)|(<[^>]+>)|([^<]+)/gi;
  for (let m; (m = re.exec(html));) {
    if (m[1]) {
      if (/application\/ld\+json/i.test(m[1])) parts.push({ kind: 'raw', s: m[1] }, { kind: 'jsonld', s: m[2] }, { kind: 'raw', s: m[3] });
      else parts.push({ kind: 'raw', s: m[0] });
    } else if (m[4] || m[5]) parts.push({ kind: 'raw', s: m[0] });
    else if (m[6]) parts.push({ kind: 'tag', s: m[6] });
    else parts.push({ kind: 'text', s: m[7] });
  }
  return parts;
}

// Walks the document once, collecting segments and remembering how to put
// each translation back. Returns { segments, apply(translations) -> doc }.
function collect(doc, linkFix) {
  const segments = [];
  const setters = [];
  const add = (text, note, set) => { segments.push(note ? { text, note } : { text }); setters.push(set); };

  function walk(node) {
    if (!node || !node.content) return;
    // custom_html: one text child holding the HTML
    if (node.type === 'custom_html') {
      const tn = node.content[0];
      if (!tn || typeof tn.text !== 'string') return;
      const parts = splitHtml(tn.text);
      const rebuild = () => { tn.text = parts.map((p) => p.s).join(''); };
      for (const p of parts) {
        if (p.kind === 'text') {
          const core = p.s.trim();
          if (!HAS_WORDS.test(unesc(core))) continue;
          const lead = p.s.match(/^\s*/)[0];
          const trail = p.s.match(/\s*$/)[0];
          add(unesc(core), 'html text', (t) => { p.s = lead + esc(t) + trail; rebuild(); });
        } else if (p.kind === 'tag') {
          // links inside the HTML (related cards) go to the German version
          p.s = p.s.replace(/\shref="([^"]*)"/g, (all, h) => ` href="${linkFix(unesc(h)).replace(/"/g, '&quot;')}"`);
          rebuild();
          const attrs = [...p.s.matchAll(TRANSLATABLE_ATTRS)].filter((a) => HAS_WORDS.test(a[2]));
          for (const a of attrs) {
            const original = a[0];
            add(unesc(a[2]), `html ${a[1]} attribute`, (t) => {
              p.s = p.s.replace(original, ` ${a[1]}="${esc(t).replace(/"/g, '&quot;')}"`);
              rebuild();
            });
          }
        } else if (p.kind === 'jsonld') {
          let data;
          try { data = JSON.parse(p.s); } catch { continue; }
          const visit = (o) => {
            if (Array.isArray(o)) return o.forEach(visit);
            if (!o || typeof o !== 'object') return;
            for (const k of Object.keys(o)) {
              if (typeof o[k] === 'string' && JSONLD_KEYS.has(k) && HAS_WORDS.test(o[k])) {
                add(o[k], `structured data ${k}`, (t) => { o[k] = t; p.s = JSON.stringify(data); rebuild(); });
              } else visit(o[k]);
            }
          };
          visit(data);
        }
      }
      return;
    }
    // a block whose children are inline (text, hard_break)
    if (node.content.some((c) => c.type === 'text' || c.type === 'hard_break')) {
      const linkAttrs = [];
      const mini = inlineToMini(node.content, linkAttrs);
      if (mini === null) { log(`  keeps English: a ${node.type} with an unknown inline mark`); return; }
      if (!HAS_WORDS.test(mini.replace(/<[^>]+>/g, ''))) {
        // numbers only: still fix the links
        node.content = miniToInline(mini, linkAttrs, linkFix);
        return;
      }
      add(mini, node.type === 'heading' ? 'heading' : null, (t) => { node.content = miniToInline(t, linkAttrs, linkFix); });
      return;
    }
    if (node.type === 'image' && node.attrs?.alt && HAS_WORDS.test(node.attrs.alt)) {
      add(node.attrs.alt, 'image alt text', (t) => { node.attrs.alt = t; });
    }
    node.content.forEach(walk);
  }
  walk(doc);
  return {
    segments,
    apply(translations) {
      const failures = [];
      translations.forEach((t, i) => {
        try { setters[i](t); } catch (e) { failures.push(`segment ${i}: ${e.message}`); }
      });
      return failures;
    },
  };
}

// ---------------------------------------------------------------------------
// The model
// ---------------------------------------------------------------------------
const SYSTEM = `You translate articles of Times of Madeira, an English-language news site about Madeira, into German for German readers (many are holidaymakers and residents from Germany, Austria and Switzerland).

Write natural, clear German as a good German news site would (Spiegel, Zeit, tagesschau.de), B2 level, short sentences. Translate the meaning, not word for word. Never add, drop or change a fact, number, name, date or quote.

Rules:
- Address readers with "Sie" where the English addresses them. In the site's own voice never use "wir", "uns", "unser", "ich", "mich", "mein": the site never speaks as we or I. Use impersonal wording. "Times of Madeira" is never the subject of a verb (never "Times of Madeira wünscht/berichtete/bringt"): write "Beste Wünsche an alle Leserinnen und Leser von Times of Madeira", never "Times of Madeira wünscht allen...". Inside a quote, keep the speaker's own words ("wir" is fine there).
- Numbers and money in German style: 1.000, 2,5 %, 1,76 €, 45.000 €, 1,8 Millionen Euro, 2 Milliarden Euro. Dates: 26. Dezember 2026. Times: 15:00 Uhr in running text.
- Keep place names, people's names, party names, outlet names (dnoticias, JM Madeira, RTP Madeira, Antena 1) and Portuguese institution names as in the English (e.g. Câmara Municipal, Governo Regional, IPMA, PRR). Where the English explains a term, explain it in German too.
- Quotes: translate the quoted words faithfully; keep who said it.
- "Source:" becomes "Quelle:", "Sources:" becomes "Quellen:". "Read more" style labels, poll and FAQ texts are translated like the rest.
- Headline: a German news headline, about as long as the English, no clickbait, no colon-heavy style unless the English has one.
- Each segment may contain these tags: <b> <i> <sup> <code> <br> and <a n="N">. Keep every tag, with the same n numbers, exactly as many times as in the input; you may move a tag pair to wrap the German words that match. Do not add other markup. Keep &amp; &lt; &gt; escapes as they are.
- A segment marked "html text" or "attribute" is a short label from a chart, table or card: translate it alone, keep it short; leave it unchanged if it is a name, a unit or already German.

Reply with ONE JSON object and nothing else.`;

function buildPrompt({ title, description, segments, wantMeta, isPage }) {
  const header = wantMeta
    ? `Translate this ${isPage ? 'page of the site' : 'news article'} into German.

Return JSON: {"title": "...", "description": "...", "slug": "...", "seo_keyword": "...", "segments": ["...", ...]}
- description: German meta description, at most 300 characters, same topic as the headline.
- slug: German URL slug, 3 to 7 words, lowercase ASCII, words joined with -, ae/oe/ue/ss instead of umlauts and ß, no stop words where avoidable.
- seo_keyword: the German search phrase a German reader would type to find this (2 to 4 words).
- segments: the German text of every input segment, in the same order, exactly ${segments.length} strings.

TITLE: ${title}
DESCRIPTION: ${description || ''}
`
    : `Translate these segments of the same article into German. Return JSON: {"segments": ["...", ...]} with exactly ${segments.length} strings in the same order.\n`;
  const body = segments.map((s, i) => `[${i}]${s.note ? ` (${s.note})` : ''} ${s.text}`).join('\n');
  return `${header}\nSEGMENTS:\n${body}`;
}

function callModel(prompt, system = SYSTEM) {
  const res = spawnSync('claude', [
    '-p', '--model', MODEL, '--output-format', 'json', '--tools', '',
    '--no-session-persistence', '--setting-sources', '', '--strict-mcp-config',
    '--system-prompt', system,
  ], { input: prompt, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, cwd: os.tmpdir(), timeout: 15 * 60 * 1000 });
  if (res.error) throw res.error;
  let out;
  try { out = JSON.parse(res.stdout); } catch { throw new Error(`claude CLI gave no JSON: ${(res.stdout || res.stderr || '').slice(0, 300)}`); }
  if (out.is_error) throw new Error(`claude CLI error: ${String(out.result).slice(0, 300)}`);
  const text = String(out.result || '');
  const a = text.indexOf('{');
  const b = text.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error(`model reply has no JSON: ${text.slice(0, 200)}`);
  return { json: JSON.parse(text.slice(a, b + 1)), cost: out.total_cost_usd || 0 };
}

// Sends the segments in chunks the model handles comfortably, retrying a
// chunk once when the count comes back wrong.
async function translateAll({ title, description, segments, isPage }) {
  const MAX = 14000;
  const chunks = [];
  let cur = [];
  let size = 0;
  for (const s of segments) {
    if (cur.length && size + s.text.length > MAX) { chunks.push(cur); cur = []; size = 0; }
    cur.push(s); size += s.text.length;
  }
  chunks.push(cur);
  let meta = null;
  const out = [];
  let cost = 0;
  for (let c = 0; c < chunks.length; c++) {
    const wantMeta = c === 0;
    for (let attempt = 0; ; attempt++) {
      const { json, cost: k } = callModel(buildPrompt({ title, description, segments: chunks[c], wantMeta, isPage }));
      cost += k;
      const segs = json.segments;
      if (Array.isArray(segs) && segs.length === chunks[c].length && (!wantMeta || (json.title && json.slug))) {
        if (wantMeta) meta = json;
        out.push(...segs.map(String));
        break;
      }
      if (attempt) throw new Error(`model returned ${segs?.length} of ${chunks[c].length} segments twice`);
      log('  segment count off, asking again');
    }
  }
  return { meta, translations: out, cost };
}

// ---------------------------------------------------------------------------
// One post
// ---------------------------------------------------------------------------
function germanSlug(s) {
  return String(s).toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');
}

async function readVariant(postId, code) {
  try {
    return await api('GET', `/documents/post?post_id=${postId}&variant_language_code=${code}`);
  } catch (e) {
    if (e.status === 404 || e.status === 422) return null;
    throw e;
  }
}

async function findPost(ref) {
  if (/^\d+$/.test(ref)) return Number(ref);
  const slug = ref.replace(/^https?:\/\/[^/]+\//, '').replace(/^\/|\/$/g, '');
  const hits = (await api('GET', `/posts?search=${encodeURIComponent(slug)}&limit=50`))
    .filter((p) => p.slug === slug || (p.variants || []).some((v) => v.slug === slug));
  const pages = (await api('GET', '/pages')).filter((p) => p.slug === slug || (p.variants || []).some((v) => v.slug === slug));
  const all = [...hits, ...pages];
  if (!all.length) throw new Error(`no post or page with slug "${slug}"`);
  return all[0].id;
}

async function translatePost(postId, { force = false, draft = false } = {}) {
  const { en, de } = await languages();
  const state = loadState();
  const key = `${subdomain}:${postId}`;
  const enDoc = await api('GET', `/documents/post?post_id=${postId}`);
  const v = enDoc.variant;
  if (v.language_id !== en.id) throw new Error(`post ${postId}: primary variant is not English`);
  if (v.status !== 'published' && !force) throw new Error(`post ${postId} "${v.title}" is ${v.status}; publish the English version first (or --force)`);
  const enContent = v.content || enDoc.document?.checkpoint_content;
  if (!enContent) throw new Error(`post ${postId} has no content`);
  const enPrint = fingerprint(v.title, v.description, enContent);

  const deDoc = await readVariant(postId, LANG);
  const deVariant = deDoc && deDoc.variant?.language_id === de.id ? deDoc.variant : null;
  const prev = state[key];
  if (deVariant && prev) {
    const deNow = fingerprint(deVariant.title, deVariant.description, deVariant.content || deDoc.document?.checkpoint_content);
    if (prev.de_print && deNow !== prev.de_print && !force) {
      throw new Error(`post ${postId}: the German version was edited in Hyvor since the last translation; re-run with --force to overwrite it`);
    }
    if (prev.en_print === enPrint && !force) { log(`post ${postId}: German is up to date`); return { skipped: true }; }
  }
  if (deDoc?.document?.checkpoint_content && deVariant?.content && deDoc.document.checkpoint_content !== deVariant.content && !force) {
    // the editor holds unsaved German changes
    const a = fingerprint('', '', deDoc.document.checkpoint_content);
    const b = fingerprint('', '', deVariant.content);
    if (a !== b) throw new Error(`post ${postId}: the German editor holds unsaved changes - open it in Hyvor first`);
  }

  log(`post ${postId} "${v.title}" -> German (${MODEL}) on ${subdomain}${isLive ? ' (LIVE BLOG)' : ' (dev)'}`);
  const links = await linkMap();
  const linkFix = (h) => germanHref(h, links);
  const doc = JSON.parse(enContent);
  const { segments, apply } = collect(doc, linkFix);
  const isPage = !!enDoc.post?.is_page;
  log(`  ${segments.length} text segments`);

  const { meta, translations, cost } = await translateAll({ title: v.title, description: v.description, segments, isPage });
  const failures = apply(translations);
  if (failures.length) {
    // A block the model broke keeps its English text; say which.
    for (const f of failures) log(`  kept English, ${f}`);
  }
  const title = (isPage && PAGE_TITLES[v.slug]) || String(meta.title).trim();
  const description = String(meta.description || '').trim().slice(0, 350);
  const enSlug = v.slug;
  let slug = germanSlug(isPage && PAGE_SLUGS[enSlug] ? PAGE_SLUGS[enSlug] : (deVariant?.slug && prev ? deVariant.slug : meta.slug));
  const content = JSON.stringify(doc);
  log(`  title  ${title}`);
  log(`  slug   /de/${slug}`);
  log(`  model  $${cost.toFixed(4)} (list price; billed to the Claude plan)`);

  if (dryRun) {
    const out = path.join(os.tmpdir(), `translate-${postId}.de.json`);
    fs.writeFileSync(out, JSON.stringify({ title, description, slug, seo_keyword: meta.seo_keyword, doc }, null, 2));
    log(`  dry run: nothing sent, German document in ${out}`);
    return { dryRun: true };
  }

  // the German variant, created on first run
  let variantId = deVariant?.id;
  let version = deVariant ? (deDoc.document?.checkpoint_version || 0) : 0;
  let status = deVariant?.status || 'draft';
  if (!variantId) {
    const created = await api('POST', `/post/${postId}/variant`, { language_id: de.id });
    variantId = created.id;
    const fresh = await readVariant(postId, LANG);
    version = fresh?.document?.checkpoint_version || 0;
    status = created.status || 'draft';
  }
  await api('POST', '/documents/checkpoint', { post_variant_id: variantId, version, content });

  // A slug can be taken by another post: add a word, as publish.mjs advises.
  for (const candidate of [slug, `${slug}-madeira`, `${slug}-${postId}`]) {
    try {
      await api('PATCH', `/post/${postId}/variant`, {
        language_id: de.id, title, slug: candidate, description: description || undefined,
        seo_primary_keyword: meta.seo_keyword || undefined,
      });
      slug = candidate;
      break;
    } catch (e) {
      if (!/slug/i.test(e.message) || candidate.endsWith(`-${postId}`)) throw e;
    }
  }

  if (!draft) {
    if (status === 'published' || status === 'scheduled') await api('POST', `/post/${postId}/variant/update-content`, { post_variant_id: variantId });
    else await api('POST', `/post/${postId}/variant/publish`, { post_variant_id: variantId });
  }
  const after = await readVariant(postId, LANG);
  const av = after?.variant || {};
  state[key] = {
    title_en: v.title,
    en_print: enPrint,
    de_print: fingerprint(av.title, av.description, av.content || content),
    de_slug: av.slug || slug,
    translated_at: new Date().toISOString(),
  };
  saveState(state);
  log(`  ${draft ? 'saved as draft' : 'live'}: ${SITE}/de/${av.slug || slug}`);

  // A poll embedded in the article gets its German text too
  const pollIds = [...new Set([...enContent.matchAll(/data-poll-id=\\?"([a-z0-9-]+)/g)].map((m) => m[1]))];
  if (pollIds.length && !draft) {
    LINKS = null; // the German article is new: let the poll link to it
    try { await translatePolls(pollIds, { force: true, deploy: isLive }); } catch (e) { log(`  poll translation failed: ${e.message}`); }
  }
  return { url: `${SITE}/de/${av.slug || slug}` };
}

// ---------------------------------------------------------------------------
// Polls: German text in worker/src/polls.json, served by the tom-polls Worker
// for German pages (?lang=de). Votes are stored by answer key, so both
// languages share one result. The German block holds the question, the
// answer labels by key, and, when the poll's article has a German version,
// its German URL, title and tags.
// ---------------------------------------------------------------------------
// The website repo: run from it (as /bs2 does) or pass --repo
const REPO = path.resolve(arg('repo') || process.cwd());
const POLLS_FILE = path.join(REPO, 'worker', 'src', 'polls.json');
const POLL_SYSTEM = `You translate reader polls of Times of Madeira, an English-language news site about Madeira, into German.

Rules:
- Natural, short German, as a German news site would ask its readers. Translate the meaning, not word for word. Never change a fact, number or name.
- Address the reader with "du" (informal), never "Sie". Never use "wir", "uns", "unser", "ich" in the site's voice.
- German quotation marks: „...“. Numbers and money in German style (1.000, 2,5 %, 45.000 €).
- Keep place names, people's names, party and institution names as in the English.
- Question at most 90 characters. Each answer at most 45 characters. Answers stay distinct from each other, in the same order and meaning.

Reply with ONE JSON object and nothing else.`;

// English tag name -> German tag name, from the blog's tag variants
async function tagNamesDe() {
  const { en, de } = await languages();
  const out = new Map();
  for (const t of await listAll('/tags')) {
    const name = (id) => (t.variants || []).find((x) => x.language_id === id)?.name;
    const e = t.name || name(en.id);
    const g = name(de.id);
    if (e && g) out.set(e, g);
  }
  return out;
}

async function translatePolls(ids, { force = false, deploy = false } = {}) {
  if (!fs.existsSync(POLLS_FILE)) throw new Error(`no polls.json at ${POLLS_FILE}: run from the website repo or pass --repo`);
  const polls = JSON.parse(fs.readFileSync(POLLS_FILE, 'utf8'));
  const todo = (ids && ids.length ? ids : Object.keys(polls)).filter((id) => {
    if (!polls[id]) { log(`poll ${id}: not in polls.json`); return false; }
    return force || !polls[id].de?.question;
  });
  if (!todo.length) { log('polls: all have German already'); return { changed: 0 }; }

  // One call for all polls; answers come back by key
  const input = todo.map((id) => ({ id, question: polls[id].question, answers: Object.fromEntries(polls[id].options.map((o) => [o.key, o.label])) }));
  const prompt = `Translate these reader polls into German. Return JSON {"polls": {"<id>": {"question": "...", "answers": {"<key>": "...", ...}}, ...}} with every id and every answer key.\n\n${JSON.stringify(input, null, 1)}`;
  let { json, cost } = callModel(prompt, POLL_SYSTEM);
  json.polls = json.polls || {};
  const tooLong = (g) => !g || !g.question || g.question.length > 95 || Object.values(g.answers || {}).some((a) => !a || a.length > 50);
  const redo = todo.filter((id) => tooLong(json.polls[id]));
  if (redo.length) {
    const again = callModel(`${prompt}\n\nKeep it shorter: the question at most 90 characters, every answer at most 45. Only these ids: ${redo.join(', ')}`, POLL_SYSTEM);
    cost += again.cost;
    for (const id of redo) if (again.json.polls?.[id]) json.polls[id] = again.json.polls[id];
  }

  // German article, title and tags where the poll's article has a German
  // version (only on the live blog: polls.json links to the live site)
  const links = isLive ? await linkMap() : new Map();
  const tagsDe = isLive ? await tagNamesDe() : new Map();
  let changed = 0;
  for (const id of todo) {
    const g = json.polls[id];
    const p = polls[id];
    if (!g?.question || p.options.some((o) => !g.answers?.[o.key])) { log(`poll ${id}: no complete German reply, skipped`); continue; }
    const de = { question: g.question, options: Object.fromEntries(p.options.map((o) => [o.key, g.answers[o.key]])) };
    const enPath = p.post ? (p.post.replace(/^https?:\/\/[^/]+/, '').replace(/\/+$/, '') || '/') : null;
    const deUrl = enPath && links.get(enPath);
    if (deUrl) {
      de.post = deUrl;
      const slug = deUrl.replace(/^https?:\/\/[^/]+\/de\//, '').replace(/\/+$/, '');
      try {
        const hit = (await api('GET', `/posts?search=${encodeURIComponent(slug)}&limit=20`)).find((x) => (x.variants || []).some((v) => v.slug === slug));
        const dv = hit && (await readVariant(hit.id, LANG))?.variant;
        if (dv?.title) de.title = dv.title;
      } catch { /* keep the English title */ }
      const tags = (p.tags || (p.tag ? [p.tag] : [])).map((t) => tagsDe.get(t) || t);
      if (tags.length) de.tags = tags;
    }
    log(`poll ${id}\n  ${de.question}\n  ${p.options.map((o) => `${o.key}: ${de.options[o.key]}`).join('\n  ')}${de.post ? `\n  -> ${de.post}` : ''}`);
    if (JSON.stringify(p.de) !== JSON.stringify(de)) { p.de = de; changed++; }
  }
  log(`  model $${cost.toFixed(4)} (list price; billed to the Claude plan)`);
  if (dryRun) { log('  dry run: polls.json not written'); return { changed: 0 }; }
  if (!changed) { log('polls: nothing changed'); return { changed: 0 }; }
  fs.writeFileSync(POLLS_FILE, JSON.stringify(polls, null, 2) + '\n');
  log(`polls: German written for ${changed} poll(s) in worker/src/polls.json`);
  if (deploy) {
    log('  deploying the polls Worker with wrangler...');
    try {
      execSync('npx wrangler deploy', { cwd: path.join(REPO, 'worker'), stdio: 'pipe' });
      log('  Worker deployed; commit and push worker/src/polls.json');
    } catch (e) {
      log(`  wrangler failed: ${String(e.stderr || e.message).slice(0, 300)}\n  run "npx wrangler deploy" in worker/ by hand`);
    }
  } else {
    log('  not deployed: run with --deploy, or "npx wrangler deploy" in worker/');
  }
  return { changed };
}

// ---------------------------------------------------------------------------
// Blog-level German names (run once): blog, menus, tags
// ---------------------------------------------------------------------------
const TAG_NAMES = {
  Airport: 'Flughafen', Culture: 'Kultur', Crime: 'Kriminalität', Economy: 'Wirtschaft',
  Funchal: 'Funchal', History: 'Geschichte', Politics: 'Politik', 'Public Transport': 'Nahverkehr',
  Society: 'Gesellschaft', Tourism: 'Tourismus', Traffic: 'Verkehr', Weather: 'Wetter',
  Health: 'Gesundheit', Environment: 'Umwelt', Sports: 'Sport', Sport: 'Sport', Events: 'Veranstaltungen',
  Housing: 'Wohnen', Education: 'Bildung', Nature: 'Natur', Hiking: 'Wandern', Food: 'Essen & Trinken',
  'Porto Santo': 'Porto Santo', Portugal: 'Portugal', Madeira: 'Madeira', News: 'Nachrichten',
};

async function setup() {
  const { en, de } = await languages();
  const enName = (o) => o.name || (o.variants || []).find((x) => x.language_id === en.id)?.name || (o.variants || [])[0]?.name;
  const tryCreate = async (p, body) => { try { await api('POST', p, body); } catch (e) { if (![400, 409, 422, 500].includes(e.status)) throw e; } };

  // tags: known names from the table, the rest translated in one call
  const tags = await listAll('/tags');
  for (const t of tags) t.name = enName(t);
  const unknown = tags.filter((t) => t.name && !TAG_NAMES[t.name]);
  let extra = {};
  if (unknown.length) {
    const prompt = `Translate these news site tag names into short German tag names. Return JSON {"names": {"English": "Deutsch", ...}}.\n${unknown.map((t) => t.name).join('\n')}`;
    extra = callModel(prompt).json.names || {};
  }
  for (const t of tags) {
    if (!t.name) continue;
    const name = TAG_NAMES[t.name] || extra[t.name] || t.name;
    if (dryRun) { log(`tag  ${t.name} -> ${name}`); continue; }
    if (!(t.variants || []).some((x) => x.language_id === de.id)) await tryCreate(`/tag/${t.id}/variant`, { language_id: de.id });
    await api('PATCH', `/tag/${t.id}/variant`, { language_id: de.id, name });
    log(`tag  ${t.name} -> ${name}`);
  }

  // menus
  const NAV = { 'Times of Madeira': 'Times of Madeira', 'Press & Media': 'Presse & Medien', 'Privacy Policy': 'Datenschutz', Contact: 'Kontakt', About: 'Über uns', Newsletter: 'Newsletter', 'Subscribe to the Newsletter': 'Newsletter abonnieren' };
  let navs = [];
  try { navs = await api('GET', '/navigations'); } catch { try { navs = await api('GET', '/navigation'); } catch (e) { log(`menus: could not list (${e.message.slice(0, 80)}); set German menu names in the Console`); } }
  for (const n of navs || []) {
    n.name = enName(n);
    if (!n.name) continue;
    const name = Object.entries(NAV).find(([k]) => k.toLowerCase() === n.name.toLowerCase())?.[1] || n.name;
    if (dryRun) { log(`menu ${n.name} -> ${name}`); continue; }
    if (!(n.variants || []).some((x) => x.language_id === de.id)) await tryCreate(`/navigation/${n.id}/variant`, { language_id: de.id });
    await api('PATCH', `/navigation/${n.id}/variant`, { language_id: de.id, name });
    log(`menu ${n.name} -> ${name}`);
  }

  // the blog's own name and description
  if (!dryRun) {
    await tryCreate('/blog/variant', { language_id: de.id });
    await api('PATCH', '/blog/variant', { language_id: de.id, name: 'Times of Madeira', description: 'Nachrichten von der Insel Madeira.' });
  }
  log('blog name/description set for German');
}

// ---------------------------------------------------------------------------
// --check / --pages
// ---------------------------------------------------------------------------
async function staticPages() {
  const pages = await api('GET', '/pages');
  return pages.filter((p) => PAGE_SLUGS[p.slug || p.variants?.[0]?.slug] && (p.variants || []).some((v) => v.status === 'published'));
}

async function check(fix) {
  const { en, de } = await languages();
  const state = loadState();
  const todo = [];
  // translated before: did the English change?
  for (const [k, s] of Object.entries(state)) {
    const [blog, id] = k.split(':');
    if (blog !== subdomain) continue;
    let d;
    try { d = await api('GET', `/documents/post?post_id=${id}`); } catch { continue; }
    const now = fingerprint(d.variant.title, d.variant.description, d.variant.content);
    if (now !== s.en_print) todo.push({ id: Number(id), why: 'English changed', title: d.variant.title });
  }
  // static pages and new articles with no German yet
  const known = new Set(Object.keys(state).filter((k) => k.startsWith(`${subdomain}:`)).map((k) => Number(k.split(':')[1])));
  for (const p of await staticPages()) {
    if (!known.has(p.id) && !(p.variants || []).some((v) => v.language_id === de.id)) todo.push({ id: p.id, why: 'static page, no German', title: p.title || p.slug });
  }
  const recent = await api('GET', `/posts?status=published&language_id=${en.id}&limit=100`);
  for (const p of recent) {
    const ev = (p.variants || []).find((v) => v.language_id === en.id);
    const hasDe = (p.variants || []).some((v) => v.language_id === de.id);
    if (ev?.status === 'published' && (p.published_at || 0) >= LAUNCH && !hasDe && !known.has(p.id)) {
      todo.push({ id: p.id, why: 'new article, no German', title: p.title || p.slug });
    }
  }
  if (!todo.length) { log('German is up to date.'); return; }
  for (const t of todo) log(`${t.id}  ${t.why}  ${t.title || ''}`);
  if (!fix) { log(`\n${todo.length} to translate. Run with --fix to translate them.`); return; }
  for (const t of todo) {
    try { await translatePost(t.id); } catch (e) { log(`  ${t.id} failed: ${e.message}`); }
  }
}

// ---------------------------------------------------------------------------
try {
  if (flag('setup')) await setup();
  else if (flag('polls')) await translatePolls(argv.filter((a, i) => !a.startsWith('--') && !VALUED.has((argv[i - 1] || '').slice(2))), { force: flag('force'), deploy: flag('deploy') });
  else if (flag('check')) await check(flag('fix'));
  else if (flag('pages')) {
    for (const p of await staticPages()) {
      try { await translatePost(p.id, { force: flag('force'), draft: flag('draft') }); } catch (e) { log(`  page ${p.id} failed: ${e.message}`); }
    }
  } else if (target) {
    await translatePost(await findPost(target), { force: flag('force'), draft: flag('draft') });
  } else {
    console.error('usage: node translate.mjs <post-id|slug> [--blog <subdomain>] [--draft] [--force] [--dry-run]\n       node translate.mjs --pages | --check [--fix] | --setup  [--blog <subdomain>]\n       node translate.mjs --polls [id ...] [--force] [--deploy] [--dry-run] [--blog <subdomain>]');
    process.exit(2);
  }
} catch (e) {
  console.error(`translate: ${e.message}`);
  process.exit(1);
}
