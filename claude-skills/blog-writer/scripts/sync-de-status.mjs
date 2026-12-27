#!/usr/bin/env node
// Keeps the German versions (/de) online exactly when the English ones are.
//
//   node sync-de-status.mjs [--blog <subdomain>] [--dry-run]
//
// For every post and page that has a German variant:
//   English published, German not  -> publish the German variant
//   English draft or scheduled, German published or scheduled
//                                   -> unpublish the German variant (to draft)
// Only the status changes, never the text: a German version edited by hand
// stays as it is. English posts with no German variant at all are only
// listed (from the German launch on) - translating needs translate.mjs,
// which runs on this computer's Claude plan, not in CI.
//
// Runs every 10 minutes from .github/workflows/sync-de-status.yml, so
// unpublishing or publishing an English article in Hyvor is mirrored on the
// German site shortly after.
//
// The key is HYVOR_CONSOLE_KEY, or ~/.hyvor/console-key-prod for the live blog
// and ~/.hyvor/console-key for the dev blog.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DEV_BLOG = 'dev-d287e71c-2526-4197-ae4c-a7f2efbf7c83';
const LIVE_BLOG = 'times-of-madeira';
const LANG = 'de';
// Same as LAUNCH in translate.mjs: new articles from here on get German.
const LAUNCH = Date.parse('2026-12-26T23:00:00Z') / 1000;

const argv = process.argv.slice(2);
const arg = (n, d = null) => { const i = argv.indexOf(`--${n}`); return i === -1 ? d : argv[i + 1]; };
const dryRun = argv.includes('--dry-run');
const subdomain = arg('blog') || process.env.HYVOR_BLOG_SUBDOMAIN || LIVE_BLOG;
const isLive = subdomain === LIVE_BLOG;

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
    if (!res.ok) throw new Error(`${method} ${pathname} failed (${res.status}): ${text.slice(0, 300)}`);
    return text ? JSON.parse(text) : {};
  }
}

async function listAll(pathname) {
  const out = [];
  for (let offset = 0; ; offset += 100) {
    const page = await api('GET', `${pathname}?limit=100&offset=${offset}`);
    out.push(...page);
    if (page.length < 100) return out;
  }
}

const languages = await api('GET', '/languages');
const en = languages.find((l) => l.is_primary);
const de = languages.find((l) => l.code === LANG);
if (!de) { console.log(`${subdomain} has no "${LANG}" language; nothing to sync.`); process.exit(0); }

const [posts, pages] = await Promise.all([listAll('/posts'), api('GET', '/pages')]);
let changed = 0, failed = 0;
const untranslated = [];

for (const p of [...posts, ...pages]) {
  const ev = (p.variants || []).find((v) => v.language_id === en.id);
  const dv = (p.variants || []).find((v) => v.language_id === de.id);
  const label = `${p.is_page ? 'page' : 'post'} ${p.id} "${p.title || p.slug}"`;
  if (!ev) continue;
  const enLive = ev.status === 'published';
  if (!dv) {
    if (enLive && !p.is_page && (p.published_at || 0) >= LAUNCH) untranslated.push(label);
    continue;
  }
  const deOn = dv.status === 'published' || dv.status === 'scheduled';
  let action = null;
  if (enLive && dv.status !== 'published') action = 'publish';
  else if (!enLive && deOn) action = 'unpublish';
  if (!action) continue;

  console.log(`${action === 'publish' ? 'publish  ' : 'unpublish'} German of ${label} (English: ${ev.status}, German: ${dv.status})`);
  if (dryRun) continue;
  try {
    // A scheduled German variant must go back to draft before it can be
    // published now.
    if (action === 'publish' && dv.status === 'scheduled') await api('POST', `/post/${p.id}/variant/unpublish`, { post_variant_id: dv.id });
    await api('POST', `/post/${p.id}/variant/${action}`, { post_variant_id: dv.id });
    changed++;
  } catch (e) {
    failed++;
    console.log(`  failed: ${e.message}`);
  }
}

console.log(`${dryRun ? 'Dry run: ' : ''}${changed} German version(s) changed${failed ? `, ${failed} failed` : ''}.`);
if (untranslated.length) {
  console.log(`\nPublished in English since the German launch, no German version yet (run translate.mjs --check --fix):`);
  untranslated.forEach((l) => console.log(`  ${l}`));
}
if (failed) process.exit(1);
