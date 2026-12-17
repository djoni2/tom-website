---
name: fb-post
description: Write Facebook posts for Times of Madeira articles that are live on timesofmadeira.com and post them to the Times of Madeira Facebook Page through the Meta Graph API (now or scheduled). Use when the user types /fb-post, asks to "post it on Facebook", "share the last N articles on Facebook", or wants social posts for the latest live posts published, not just drafted.
---

# fb-post

Input: "the last 3 posts", one or more live article URLs, or "post the
Facebook text above". Output: one Facebook post per article, shown to the
user, then published to the Page (or scheduled) once they approve, with the
link to each post.

Script: `C:/Users/samad/.claude/skills/fb-post/scripts/fb-post.mjs`, run
from the website repo. Backup copy: `claude-skills/fb-post/` in the website
repo, keep the two identical.

## One-time setup (the user does this; Claude never sees the password)

1. On **developers.facebook.com**, as an admin of the Times of Madeira Page:
   My Apps → Create App → type "Business" (or "Other" → "Business").
2. In the app, open **Tools → Graph API Explorer**. Pick the app, then
   "Get Page Access Token", select the Times of Madeira Page, and grant
   `pages_manage_posts`, `pages_read_engagement`, `pages_show_list` and
   `read_insights` (the last one is for the post stats on the admin page).
   No app review is needed for a Page you admin yourself.
3. Make it **long-lived**: open the **Access Token Debugger**, paste the
   user token, "Extend Access Token". Then in the Explorer, with the
   long-lived user token, run `GET me/accounts`. The `access_token` next
   to the Page is a Page token that does not expire (until the password
   changes or the app is removed). Note the Page `id` too.
   If `me/accounts` comes back empty (it does for this account), run
   `GET timesofmadeira?fields=id,name,access_token` with the long-lived
   user token instead: same Page token. Done on 2026-12-17; the token is in
   place and does not expire.
4. Save both, without printing them in the chat:
   `~/.facebook/page-token` (the Page token) and `~/.facebook/page-id`.
   Never commit them, never echo them.
5. `node .../fb-post.mjs --check` must print `ok: token works for Page "..."`.
6. Claude then hands the same two values to the tom-rotate worker as the
   secrets `FB_PAGE_TOKEN` and `FB_PAGE_ID` (Cloudflare API, `PUT
   .../workers/scripts/tom-rotate/secrets`, token in ~/.cloudflare/api-token),
   reading them from the files without printing them. The worker then syncs
   reach, link clicks, reactions, comments and shares of every Page post from
   the last 45 days each hour (minute 13) into D1 `fb_posts`; they show in
   the "Facebook posts" card on https://tom-rotate.timesofmadeira.workers.dev/admin#stats
   next to how Facebook readers read the article. Redo this step whenever the
   Page token is replaced.

If `--check` fails with code 190 the token expired or was revoked: redo
steps 2-4. Code 200 or 10 means a permission is missing.

## Steps

1. **Find the articles.** For "the last N", run
   `node .../fb-post.mjs --latest N` (it reads the live feed and skips the
   pinned evergreen posts). Otherwise use the URLs given.
2. **Read each article** from its local `articles/*.summary.md` (prefer the
   `.prod.summary.md` or pulled version; `grep -rl "^slug: <slug>"`) or the
   live page. The post may only say what the live article says.
3. **Read the playbook** once per session:
   `node C:/Users/samad/.claude/skills/news-scout/scripts/performance.mjs --playbook`
   (goal: high click rate with enough reach). Its **strong** findings
   override the post rules below and set the time: schedule in the best
   slot it names unless the news cannot wait, and avoid the slots it marks
   below our norm. If an article is untagged (`--untagged`), tag it as in
   the /bs2 step "Tag the article".
   **Write one post per article** (rules below). Show all of them to the
   user as plain text, no code fences, numbered, each with its link.
4. **Wait for the go-ahead.** Posting is public. Post only what the user
   approved ("post 1 and 3", "all", "schedule 2 for 19:00"). Approval of
   one batch does not cover the next one.
5. **Post.** Save each approved text to the scratchpad as UTF-8 and run
   `node .../fb-post.mjs --text-file <file> --link <live url>` (add
   `--schedule 2026-12-16T19:00` for a time, local; 10 minutes to 30 days
   ahead). Use `--dry-run` first if anything about the text changed. Space
   several posts out (schedule them an hour or more apart) unless the user
   wants them at once.
6. **Report**: for each post, the article title, "posted" or the scheduled
   time, and the Facebook post URL the script printed.

If the credentials are missing, do steps 1-3, say posting needs the
one-time setup above, and stop. Do not try to log in to Facebook in a
browser instead unless the user asks for that.

## Post rules

- **Leave a reason to click.** Show the scene, the stake or the question;
  keep the answer (the full list, the outcome, the exact cost for you) for
  the article. Our weakest posts with normal reach told the whole story.

- **Facts only from the article.** Quotes exactly as in the article (cut
  only with "..."), figures as the article gives them, no new claims.
- **Open with a quote** when the article has a strong one: in quotation
  marks with `💬` in front, then "- Name, short role":
  `💬 "Quote..." - Name, role`. Every quoted line in a post gets 💬.
  Otherwise open with the headline line.
- **Headline line**: one emoji, then the headline in sans-serif bold Unicode
  (`node .../fb-post.mjs --bold "Headline"`). Put a plain `€` before bold
  digits (`€𝟭𝟬`), since the € has no bold form.
- **1-2 short paragraphs** with the key facts, B2 English, one emoji at the
  end of each paragraph, 2-3 emojis in the whole post.
- When the story has a **money gap or a clash** (figures that don't add up,
  two sides contradicting each other), build it the way that worked for the
  trail-fee post: a named question quote, the figures readers can compare
  themselves, and what is at stake for them. Never invent the gap.
- `Read more 👇`, the live link on its own line, then 2-4 hashtags starting
  with `#Madeira`.
- The `/bs2` banned words, euro and dash rules apply: `€14`, no em dashes,
  no "boost", "sparks" and so on. Today's events are "today"/"tonight",
  never their weekday.
- The link goes in the message **and** as `--link`, so Facebook shows the
  preview card with the cover.
