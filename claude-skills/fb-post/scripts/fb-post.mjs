#!/usr/bin/env node
// Post to the Times of Madeira Facebook Page through the Meta Graph API.
//
//   node fb-post.mjs --latest 3                 newest live articles (skips pinned/old posts)
//   node fb-post.mjs --bold "Text 123"          text in sans-serif bold Unicode
//   node fb-post.mjs --check                    test the token, print the Page name
//   node fb-post.mjs --text-file post.txt --link <article url> [--schedule 2026-12-16T19:00] [--dry-run]
//
// Credentials (never printed):
//   token   FB_PAGE_TOKEN or ~/.facebook/page-token   (long-lived Page access token,
//           permissions pages_manage_posts + pages_read_engagement)
//   page id FB_PAGE_ID    or ~/.facebook/page-id
// Graph version: FB_GRAPH_VERSION (default v23.0).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const has = (name) => args.includes(name);
const VERSION = process.env.FB_GRAPH_VERSION || 'v23.0';
const FEED = 'https://www.timesofmadeira.com/feed';

function readCred(env, file) {
  if (process.env[env]) return process.env[env].trim();
  const p = path.join(os.homedir(), '.facebook', file);
  if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8').trim();
  return null;
}

function bold(s) {
  return [...s].map((c) => {
    const n = c.codePointAt(0);
    if (n >= 65 && n <= 90) return String.fromCodePoint(0x1d5d4 + n - 65);
    if (n >= 97 && n <= 122) return String.fromCodePoint(0x1d5ee + n - 97);
    if (n >= 48 && n <= 57) return String.fromCodePoint(0x1d7ec + n - 48);
    return c;
  }).join('');
}

async function graph(method, endpoint, params, token) {
  const url = new URL(`https://graph.facebook.com/${VERSION}/${endpoint}`);
  const body = new URLSearchParams({ ...params, access_token: token });
  const res = method === 'GET'
    ? await fetch(url + '?' + body)
    : await fetch(url, { method, body });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) {
    const e = json.error || {};
    throw new Error(`Graph ${res.status}: ${e.message || 'unknown error'} (code ${e.code ?? '-'}, subcode ${e.error_subcode ?? '-'})`);
  }
  return json;
}

function decode(s = '') {
  return s.replace(/&amp;/g, '&').replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
}

async function latest(n) {
  const xml = await (await fetch(FEED)).text();
  const cutoff = Date.now() - 30 * 864e5; // drop pinned evergreen posts from earlier years
  const items = xml.split('<entry>').slice(1).map((e) => {
    const g = (r) => (e.match(r) || [])[1];
    return {
      date: g(/<published>([^<]*)/) || g(/<updated>([^<]*)/),
      title: decode(g(/<title[^>]*>([^<]*)/)),
      url: g(/<link[^>]*href="([^"]*)/),
    };
  }).filter((i) => i.date && Date.parse(i.date) > cutoff)
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  for (const i of items.slice(0, n)) console.log(`${i.date} | ${i.title} | ${i.url}`);
}

async function main() {
  if (has('--bold')) { console.log(bold(opt('--bold') || '')); return; }
  if (has('--latest')) { await latest(Number(opt('--latest')) || 3); return; }

  const token = readCred('FB_PAGE_TOKEN', 'page-token');
  const pageId = readCred('FB_PAGE_ID', 'page-id');
  const missing = [!token && 'token (~/.facebook/page-token)', !pageId && 'page id (~/.facebook/page-id)'].filter(Boolean);

  if (has('--check')) {
    if (missing.length) { console.error('missing: ' + missing.join(', ') + ' - see SKILL.md "One-time setup"'); process.exit(2); }
    const page = await graph('GET', pageId, { fields: 'id,name,link' }, token);
    console.log(`ok: token works for Page "${page.name}" (${page.id}) ${page.link || ''}`);
    return;
  }

  const textFile = opt('--text-file');
  const link = opt('--link');
  if (!textFile) { console.error('usage: --text-file <file> [--link <url>] [--schedule <ISO time>] [--dry-run]'); process.exit(1); }
  const message = fs.readFileSync(textFile, 'utf8').replace(/\r\n/g, '\n').trim();
  const params = { message };
  if (link) params.link = link;

  const when = opt('--schedule');
  if (when) {
    const t = Math.floor(Date.parse(when) / 1000);
    const now = Date.now() / 1000;
    if (!t || t < now + 600 || t > now + 30 * 86400) {
      console.error('--schedule must be 10 minutes to 30 days ahead (ISO time, e.g. 2026-12-16T19:00)'); process.exit(1);
    }
    params.published = 'false';
    params.scheduled_publish_time = String(t);
  }

  if (has('--dry-run')) {
    console.log(`dry run - would POST /${pageId || '<page id>'}/feed`);
    console.log(`link: ${link || '(none)'}${when ? `\nscheduled: ${new Date(Date.parse(when)).toString()}` : ''}`);
    console.log(`message (${[...message].length} chars):\n${message}`);
    if (missing.length) console.log('\nmissing for a real post: ' + missing.join(', '));
    return;
  }
  if (missing.length) { console.error('missing: ' + missing.join(', ') + ' - see SKILL.md "One-time setup"'); process.exit(2); }

  const res = await graph('POST', `${pageId}/feed`, params, token);
  const [pid, postPart] = String(res.id).split('_');
  console.log(`${when ? 'scheduled' : 'posted'}: ${res.id}`);
  console.log(`url: https://www.facebook.com/${pid}/posts/${postPart || res.id}`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
