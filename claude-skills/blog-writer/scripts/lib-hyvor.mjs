// Shared Hyvor Console API access for scripts that edit a live post's
// ProseMirror document in place (seo-edit.mjs, update-trail-closures.mjs).
//
// The key is read from HYVOR_CONSOLE_KEY, or from ~/.hyvor/console-key.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const DEV_BLOG = 'dev-d287e71c-2526-4197-ae4c-a7f2efbf7c83';

export function readKey() {
  if (process.env.HYVOR_CONSOLE_KEY) return process.env.HYVOR_CONSOLE_KEY.trim();
  const keyFile = path.join(os.homedir(), '.hyvor', 'console-key');
  if (fs.existsSync(keyFile)) return fs.readFileSync(keyFile, 'utf8').trim();
  return null;
}

export function hyvorClient(subdomain) {
  const KEY = readKey();
  if (!KEY) {
    console.error('No Console API key: set HYVOR_CONSOLE_KEY or save it to ~/.hyvor/console-key');
    process.exit(3);
  }
  const BASE = `https://blogs.hyvor.com/api/console/v0/blog/${subdomain}`;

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

  // Reads the post, refuses when the editor holds unsaved changes, and returns
  // its parsed document plus save(doc), which stores it as long as nobody
  // touched the post in between (false when nothing changed), and publish(),
  // which pushes the saved document live on a published or scheduled post.
  async function openPost(id) {
    const j = await getPost(id);
    const v = j.variant;
    if (j.document && j.document.checkpoint_content && j.document.checkpoint_content !== v.content) {
      throw new Error('the editor holds unsaved changes - open the post in Hyvor first');
    }
    const version = j.document?.checkpoint_version || 0;
    async function save(doc) {
      const content = JSON.stringify(doc);
      if (content === v.content) return false;
      const again = await getPost(id);
      if ((again.document?.checkpoint_version || 0) !== version || again.variant.content !== v.content) {
        throw new Error('the post changed while editing - run again');
      }
      await api('POST', '/documents/checkpoint', { post_variant_id: v.id, version, content });
      return true;
    }
    async function publish() {
      if (v.status === 'published' || v.status === 'scheduled') {
        await api('POST', `/post/${id}/variant/update-content`, { post_variant_id: v.id });
      }
    }
    return { post: j.post, variant: v, doc: JSON.parse(v.content || '{"type":"doc","content":[]}'), save, publish };
  }

  return { api, getPost, openPost };
}
