#!/usr/bin/env node
// Upload an image to a Hyvor blog's media library under a meaningful name with
// "no-" in front: the images we use are not public domain, and the file name
// has to say so. The name is sent as Hyvor's `name` field, which sets the URL
// (/media/no-winston-churchill.webp); without it Hyvor stores a hash.
//
//   node upload-media.mjs <file|url> <words> [--blog <subdomain>] [--post-id <id>]
//
//   node upload-media.mjs statue.webp "winston churchill statue camara de lobos"
//     -> https://<blog>/media/no-winston-churchill-statue-camara-de-lobos.webp
//
// Prints the media URL. The key is HYVOR_CONSOLE_KEY, or ~/.hyvor/console-key
// (~/.hyvor/console-key-prod for --blog times-of-madeira).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MIME_BY_EXT, mediaName } from './lib-image.mjs';

const argv = process.argv.slice(2);
const arg = (name) => { const i = argv.indexOf(`--${name}`); return i === -1 ? null : argv[i + 1]; };
const pos = argv.filter((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--'));
const [src, words] = pos;
if (!src || !words) {
  console.error('usage: node upload-media.mjs <file|url> <words> [--blog <subdomain>] [--post-id <id>]');
  process.exit(2);
}
const subdomain = arg('blog') || process.env.HYVOR_BLOG_SUBDOMAIN || 'dev-d287e71c-2526-4197-ae4c-a7f2efbf7c83';
const keyFile = path.join(os.homedir(), '.hyvor', subdomain === 'times-of-madeira' ? 'console-key-prod' : 'console-key');
const KEY = (process.env.HYVOR_CONSOLE_KEY || (fs.existsSync(keyFile) && fs.readFileSync(keyFile, 'utf8')) || '').trim();
if (!KEY) { console.error(`No Console API key (HYVOR_CONSOLE_KEY or ${keyFile}).`); process.exit(3); }

let buf, ext;
if (/^https?:\/\//.test(src)) {
  const res = await fetch(src, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error(`GET ${src} failed (${res.status})`);
  buf = Buffer.from(await res.arrayBuffer());
  ext = path.extname(new URL(src).pathname).toLowerCase();
} else {
  buf = fs.readFileSync(src);
  ext = path.extname(src).toLowerCase();
}
if (!MIME_BY_EXT[ext]) throw new Error(`unsupported image type "${ext}"`);
const name = mediaName(words, ext);

const form = new FormData();
form.append('file', new Blob([buf], { type: MIME_BY_EXT[ext] }), name);
form.append('name', name);
if (arg('post-id')) form.append('post_id', arg('post-id'));
const res = await fetch(`https://blogs.hyvor.com/api/console/v0/blog/${subdomain}/media`, {
  method: 'POST', headers: { 'X-API-KEY': KEY }, body: form,
});
const text = await res.text();
if (!res.ok) throw new Error(`POST /media failed (${res.status}): ${text.slice(0, 300)}`);
const media = JSON.parse(text);
if (media.name !== name) console.error(`note: Hyvor stored "${media.name}" (asked for "${name}"; the name may be taken)`);
console.log(media.url);
