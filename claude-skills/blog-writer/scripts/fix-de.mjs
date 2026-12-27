// Patch text in a post's German variant on Hyvor: node fix-de.mjs <postId> <fixes.json> [--apply]
// fixes.json: {"replace": [["old", "new"], ...], "description": "...", "title": "..."}
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [postId, fixFile] = process.argv.slice(2);
const apply = process.argv.includes('--apply');
const KEY = fs.readFileSync(path.join(os.homedir(), '.hyvor', 'console-key-prod'), 'utf8').trim();
const BASE = 'https://blogs.hyvor.com/api/console/v0/blog/times-of-madeira';
async function api(method, p, body) {
  const res = await fetch(BASE + p, { method, headers: { 'X-API-KEY': KEY, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const t = await res.text();
  if (!res.ok) throw new Error(`${method} ${p} ${res.status}: ${t.slice(0, 300)}`);
  return t ? JSON.parse(t) : {};
}
const fixes = JSON.parse(fs.readFileSync(fixFile, 'utf8'));
const doc = await api('GET', `/documents/post?post_id=${postId}&variant_language_code=de`);
const v = doc.variant;
let content = v.content || doc.document?.checkpoint_content;
let ok = true;
for (const [a, b] of fixes.replace || []) {
  const n = content.split(a).length - 1;
  console.log(`${n}x  ${a}`);
  if (!n) ok = false;
  content = content.split(a).join(b);
}
if (!ok) { console.log('some fixes not found - nothing sent'); process.exit(1); }
if (!apply) { console.log('dry run'); process.exit(0); }
await api('POST', '/documents/checkpoint', { post_variant_id: v.id, version: doc.document?.checkpoint_version || 0, content });
const patch = { language_id: v.language_id };
if (fixes.description) patch.description = fixes.description;
if (fixes.title) patch.title = fixes.title;
if (Object.keys(patch).length > 1) await api('PATCH', `/post/${postId}/variant`, patch);
await api('POST', `/post/${postId}/variant/update-content`, { post_variant_id: v.id });
console.log('applied, status', v.status);
