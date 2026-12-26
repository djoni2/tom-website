# Editing a post that is already published

The user changes covers, headlines and text **in the Hyvor editor** after a
post goes live. Those edits exist only on the blog. `publish.mjs --post-id`
writes the whole document from the local draft, so re-running it on a stale
draft silently undoes them. **The live post is the source of truth, never the
local file.** This applies to every later request on a post ("add a
sentence", "change the picture", "fix the headline"), whatever skill it
arrives through.

1. **Pull the live post into the draft first.**

   ```bash
   HYVOR_CONSOLE_KEY=$(cat ~/.hyvor/console-key-prod) \
   node C:/Users/samad/.claude/skills/blog-writer/scripts/pull-post.mjs articles/<slug>.summary.md --blog times-of-madeira
   ```

   It finds the post by the draft's slug (or `--post-id <id>`), rewrites the
   body from the live content, refreshes `title`, `description`, `tags` and
   `cover_url`, and records `pulled_from`, `pulled_post_id`, `pulled_hash` and
   `pulled_at` in the front matter. It prints what differed from the local
   draft: **read that**, it is the list of the user's edits, and they stay.
   A `:::node` fence is a block with no Markdown form; leave it alone. If the
   script warns that the editor holds unsaved changes, tell the user before
   publishing.
2. **Make the requested edit** in the refreshed draft, and nothing else. Do
   not re-pick the cover, re-word paragraphs or re-choose tags.
3. **Publish dev, then live, each with its own post id.** The dev id comes
   from `pull-post.mjs articles/<slug>.summary.md --id-only` (dev key, default
   blog); the live id is `pulled_post_id`. Pass `--featured-url <the cover_url
   the pull wrote>`; the script skips the cover and tag calls when they
   already match. On the live blog the script **refuses** a draft that was not
   pulled from that post, or a post that changed since the pull: pull again,
   redo the edit, publish again. `--force` exists for the case the user
   explicitly wants the live version replaced; never use it on your own.
4. **Verify both pages** and check the user's own edits are still there (the
   cover, the changed wording). The Source(s) line must be its own
   paragraph: deleting a line in the Hyvor editor can join it to the
   paragraph above. `pull-post.mjs` splits it back and prints a `note`.

5. **Update the German version.** Every edit to the English text of a
   published post or page (and every `seo-edit.mjs`, `make-related.mjs`,
   `add-poll.mjs` or `make-faq.mjs` change to it) is followed by:

   ```bash
   node C:/Users/samad/.claude/skills/blog-writer/scripts/translate.mjs <live post id> --blog times-of-madeira
   ```

   It re-translates only when the English changed since the last
   translation, and it creates the German version if a static page or a
   post from 2026-12-27 on has none yet. Old articles get no German unless
   the user asks. It **stops** when someone edited the German version in
   Hyvor since; report that, and pass `--force` only when the user says so.
   A cover change needs no translation (the cover is shared).

Changing only the cover is the same procedure: pull, set `cover_url`, publish
with `--featured-url <new url>`.

Edits the user makes directly in the Hyvor editor are caught by
`translate.mjs --check --blog times-of-madeira` (it lists English that
changed since its translation, static pages and new posts without German);
`--fix` translates them. `/news-scout` runs it at the start.
