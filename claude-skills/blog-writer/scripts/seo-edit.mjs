#!/usr/bin/env node
// SEO touch-ups on a live Times of Madeira post, edited in place in its
// ProseMirror document, so nothing else in the article moves (no Markdown
// round trip that could reflow embeds, tables or captions on older posts).
//
//   node seo-edit.mjs dump <post-id> [--full] [--blog <subdomain>]
//   node seo-edit.mjs apply <spec.json> [--dry-run] [--blog <subdomain>]
//
// dump prints the title, slug, description, keywords and the text blocks
// (headings, the first paragraphs, image alts) with the exact text of each
// text node, which is what an edit's `find` must sit inside.
//
// spec.json is one object or an array of them:
//   { "id": 61623,
//     "keyword": "madeira tourism fees",            // Hyvor primary keyword
//     "keywords": ["tourist tax", "pico ruivo"],    // secondary keywords
//     "title": "...", "description": "...",        // optional
//     "edits": [{ "find": "old words", "replace": "new words" }],
//     "alts":  [{ "img": 0, "alt": "new alt text" }] }
// Each `find` must occur exactly once in the whole document and lie inside a
// single text node (one run of formatting); otherwise nothing is written for
// that post. `img` is the image index from dump.
//
// The post is re-read right before the write; if its document version moved
// or the editor holds unsaved changes, the post is skipped.
//
// The key is read from HYVOR_CONSOLE_KEY, or from ~/.hyvor/console-key.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const argv = process.argv.slice(2);
const arg = (name, fallback = null) => {
  const i = argv.indexOf(`--${name}`);
  return i === -1 ? fallback : argv[i + 1];
};
const flag = (name) => argv.includes(`--${name}`);
const [mode, target] = argv;
if (!['dump', 'apply'].includes(mode) || !target) {
  console.error('usage: node seo-edit.mjs dump <post-id> [--full] | apply <spec.json> [--dry-run]   [--blog <subdomain>]');
  process.exit(2);
}

const DEV_BLOG = 'dev-d287e71c-2526-4197-ae4c-a7f2efbf7c83';
const subdomain = arg('blog') || process.env.HYVOR_BLOG_SUBDOMAIN || DEV_BLOG;
const BASE = `https://blogs.hyvor.com/api/console/v0/blog/${subdomain}`;
function readKey() {
  if (process.env.HYVOR_CONSOLE_KEY) return process.env.HYVOR_CONSOLE_KEY.trim();
  const keyFile = path.join(os.homedir(), '.hyvor', 'console-key');
  if (fs.existsSync(keyFile)) return fs.readFileSync(keyFile, 'utf8').trim();
  return null;
}
const KEY = readKey();
if (!KEY) {
  console.error('No Console API key: set HYVOR_CONSOLE_KEY or save it to ~/.hyvor/console-key');
  process.exit(3);
}
const log = (...a) => console.log(...a);

async function api(method, pathname, body) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${BASE}${pathname}`, {
      method,
      headers: { 'X-API-KEY': KEY, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    // A Hyvor 5xx is usually temporary.
    if (res.status >= 500 && attempt < 2) { await new Promise((r) => setTimeout(r, 1500)); continue; }
    if (!res.ok) throw new Error(`${method} ${pathname} failed (${res.status}): ${text.slice(0, 300)}`);
    return text ? JSON.parse(text) : {};
  }
}

const getPost = (id) => api('GET', `/documents/post?post_id=${id}`);
const plain = (n) => (n.type === 'text' ? n.text || '' : (n.content || []).map(plain).join((n.content || []).some((c) => c.type === 'text') ? '' : ' '));

// Every text node in document order, plus every image node.
function walk(doc) {
  const texts = [];
  const images = [];
  (function visit(n, top) {
    if (n.type === 'text') texts.push({ node: n, top });
    if (n.type === 'image') images.push({ node: n, top });
    for (const c of n.content || []) visit(c, top ?? n);
  })(doc, null);
  return { texts, images };
}

// --- dump ---------------------------------------------------------------------
if (mode === 'dump') {
  const j = await getPost(target);
  const v = j.variant;
  const doc = JSON.parse(v.content || '{"type":"doc","content":[]}');
  log(`id       ${target}  (${j.post.variants?.[0]?.words ?? '?'} words, score ${v.seo_score ?? '-'})`);
  log(`title    ${v.title}`);
  log(`slug     ${v.slug}`);
  log(`descr.   ${v.description || '-'}`);
  log(`keyword  ${v.seo_primary_keyword || '-'}   + ${(v.seo_secondary_keywords || []).join(', ') || '-'}`);
  log(`tags     ${(j.post.tags || []).map((t) => t.slug).join(', ')}`);
  const full = flag('full');
  let paragraphs = 0;
  for (const [i, n] of (doc.content || []).entries()) {
    const t = plain(n).replace(/\s+/g, ' ').trim();
    if (n.type === 'heading') { log(`\n[${i}] H${n.attrs?.level}  ${t}`); continue; }
    if (n.type === 'paragraph' && t) {
      paragraphs++;
      if (!full && paragraphs > 3) continue;
      const runs = (n.content || []).filter((c) => c.type === 'text').map((c) => c.text);
      log(`[${i}] P  ${runs.map((r) => `«${r}»`).join('')}`);
    } else if (full && t) log(`[${i}] ${n.type}  ${t.slice(0, 300)}`);
  }
  const { images } = walk(doc);
  log('');
  images.forEach((im, k) => log(`img ${k}  alt="${im.node.attrs?.alt || ''}"  ${im.node.attrs?.src || ''}`));
  if (!images.length) log('img      none in the body');
}

// --- apply --------------------------------------------------------------------
if (mode === 'apply') {
let specs = JSON.parse(fs.readFileSync(target, 'utf8'));
if (!Array.isArray(specs)) specs = [specs];
const dryRun = flag('dry-run');
let failed = 0;

for (const s of specs) {
  const tag = `post ${s.id}`;
  try {
    const j = await getPost(s.id);
    const v = j.variant;
    if (j.document && j.document.checkpoint_content && j.document.checkpoint_content !== v.content) {
      throw new Error('the editor holds unsaved changes - open the post in Hyvor first');
    }
    const version = j.document?.checkpoint_version || 0;
    const doc = JSON.parse(v.content);
    const { texts, images } = walk(doc);

    for (const e of s.edits || []) {
      const whole = texts.map((t) => t.node.text).join('\u0000');
      const total = whole.split(e.find).length - 1;
      const hits = texts.filter((t) => t.node.text.includes(e.find));
      if (total !== 1 || hits.length !== 1 || hits[0].node.text.split(e.find).length !== 2) {
        throw new Error(`edit not applied: "${e.find}" found ${total} time(s) inside single text runs (needs exactly 1)`);
      }
      hits[0].node.text = hits[0].node.text.replace(e.find, () => e.replace);
    }
    for (const a of s.alts || []) {
      const im = images[a.img];
      if (!im) throw new Error(`no image ${a.img}`);
      im.node.attrs = { ...im.node.attrs, alt: a.alt };
    }

    const variantPatch = { language_id: v.language_id };
    if (s.keyword) variantPatch.seo_primary_keyword = s.keyword;
    if (s.keywords) variantPatch.seo_secondary_keywords = s.keywords;
    if (s.title) variantPatch.title = s.title;
    if (s.description) variantPatch.description = s.description.slice(0, 350);
    const content = JSON.stringify(doc);
    const contentChanged = content !== v.content;

    log(`${tag}  ${v.slug}`);
    if (s.title && s.title !== v.title) log(`  title  ${v.title}\n      -> ${s.title}`);
    if (s.description && s.description !== v.description) log(`  descr. ${s.description}`);
    log(`  kw     ${s.keyword || v.seo_primary_keyword} + ${(s.keywords || v.seo_secondary_keywords || []).join(', ')}`);
    for (const e of s.edits || []) log(`  edit   "${e.find}" -> "${e.replace}"`);
    for (const a of s.alts || []) log(`  alt ${a.img}  "${a.alt}"`);
    if (dryRun) { log('  (dry run - nothing written)'); continue; }

    if (contentChanged) {
      const again = await getPost(s.id);
      if ((again.document?.checkpoint_version || 0) !== version || again.variant.content !== v.content) {
        throw new Error('the post changed while editing - run again');
      }
      await api('POST', '/documents/checkpoint', { post_variant_id: v.id, version, content });
    }
    await api('PATCH', `/post/${s.id}/variant`, variantPatch);
    if (contentChanged && (v.status === 'published' || v.status === 'scheduled')) {
      await api('POST', `/post/${s.id}/variant/update-content`, { post_variant_id: v.id });
    }
    log('  written');
  } catch (err) {
    failed++;
    log(`${tag}  SKIPPED: ${err.message}`);
  }
}
if (failed) { log(`\n${failed} post(s) skipped`); process.exitCode = 1; }
}
