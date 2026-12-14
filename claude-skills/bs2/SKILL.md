---
name: bs2
description: Turn a source URL, PDF, screenshot or pasted text into a full Times of Madeira news article in New York Times style - B2 English, strictly fact-checked, data-rich H2s, statistics shown as mobile-friendly charts (tables only for mixed figures), the source's videos and embeds taken over - then publish it to the dev blog and the live timesofmadeira.com blog and return both links, the gaps, and Twitter/X and Facebook posts. Use when asked to "do the same with <link>", to write a full article (not a short summary) for Times of Madeira, or when the user types /bs2.
---

# bs2

Input: a URL, several URLs, a PDF, a screenshot (e.g. a DREM Power BI
dashboard) or pasted text, often in Portuguese. Output: a full news article,
published on **both** blogs, plus a report and two social posts.

This is the long form of `/bs`. It shares `/bs`'s fetcher, publisher, tag
taxonomy, cover library and front matter; the **writing rules below are the
complete brief for an article** and override `/bs` on length, H2s and
paragraphs. Scripts live in `C:/Users/samad/.claude/skills/<skill>/scripts/`
(`bs2`, `blog-summary`, `blog-writer`); run them from the website repo, which
has Playwright in `node_modules`. Python is not installed. The canonical copy
of this skill is `~/.claude/skills/bs2`; `claude-skills/bs2` in the website
repo is a backup, keep the two identical.

The one rule behind all the others: **nothing reaches the page that is not in
the source or checked against another reliable source.** No remembered
context, no filled-in causes, no invented quotes. The user checks quotes
word by word ("did you make up that quote?"), so every quote must be traceable
to an exact place in a source.

## Writing rules

| Element      | Rule |
| ------------ | ---- |
| Style        | **New York Times news style.** Lead with the news, then the details, then the context. Neutral tone, no opinion, no hype, no teasers, no rhetorical questions, no exclamation marks. |
| Language     | **English only**, **B2 level**. Everyday words, one idea per sentence, nothing over about 25 words. Translate everything, quotes included. |
| Length       | As long as the source supports. **Use everything relevant in the source**; do not cut it down to a summary. Do not pad. |
| Headline     | **One H1**, Title Case, active voice, ideally under about 60 characters. The same text goes in `title`. |
| H2s          | **6-15 words each**, Title Case. **Each H2 carries a concrete data point** (a figure, date, amount, count or place). **No figure repeated across H2s**, and no H2 repeating the H1's figure. As many as the story needs (usually 3-7); each answers a different question. |
| Paragraphs   | **2-4 short sentences**, most of them 3-4; a one-liner only now and then. Every paragraph adds something new. |
| Bold         | In every paragraph, the **1-4 most important consecutive words**. Never a whole clause, never inside a quote. |
| Links        | **Every hyperlink is bold**: `**[text](url)**`, the `Source:` lines included. Public figures with an English Wikipedia article get linked on first mention (three at most, checked with `check-wikipedia.mjs`, never guessed). Evergreen links from `blog-summary/URLs.md` only where they really help. |
| Quotes       | Translated **accurately**, never invented, merged or smoothed. A paraphrase in the source gets **no quotation marks**. A garbled transcript is paraphrased, not quoted. Quote block `> Text.`, then a bare `>` line, then `> **Speaker**, role` as the last line of the **same block**, so the speaker sits inside the quote and the theme sets it in small type under it (see "Quote block"). **No quotation marks around the block**, the theme draws its own. Several quote blocks are fine when the source carries them. A powerful or controversial quote moves up front and shapes the article (see "Strong quotes"). |
| Allegations  | Crime and court stories: "according to the charges", "prosecutors say", "allegedly". Never state an accusation as fact. End with the presumption of innocence where it fits. |
| People       | **They/them** or no pronoun when the source does not show someone's gender. A Portuguese title like "o presidente" is grammatically masculine and does **not** show it. Do not name someone the source does not name. |
| Times        | 24-hour clock: `08:00`, `16:27`. |
| Today        | Something on the **day the article goes out** is "today", "tonight" or "this morning", **never its weekday**: on a Monday, write "from 21:00 tonight", not "from 21:00 on Monday", which reads like some other Monday. The same in the headline, description, H2s, charts and social posts. Other days keep their weekday ("on Tuesday", "until 12:00 on Tuesday"). The linter warns when today's weekday appears. |
| Euros        | **Symbol in front, no space**, English style: `€14`, `€4.50`, `€2.5 million`, `€72 million hospital`. Never "14 euros", "14€" or "EUR 14". The same in headlines, H2s, charts, tables and social posts. **Quotes are the exception**: inside a quote, write the amount as the speaker said it in the original. The linter flags the rest. |
| Dashes       | Plain hyphen `-`. **Never an em dash** (—) or en dash. |
| Author       | `author: Mat` in the front matter only. **Never write "By Mat"** or any byline in the body. |
| Emoji        | None in the article. |
| Callout      | At most one `:::callout` with a `did-you-know.md` entry, only if it genuinely fits. None is the norm. |
| Sources      | A `Source:` line per source at the very end (only the related card may follow), link text = bare domain, bold: `Source: **[dnoticias.pt](url)**`. |
| Tags         | **Exactly two existing tags** from the live taxonomy (`blog-writer/references/tags.md`, check the live list). Never create one. Write them with their accents (`Câmara de Lobos`): the tag search is accent-sensitive, so `Camara de Lobos` silently drops the tag. |
| Cover        | An existing library image you have **looked at**, picked with `find-media.mjs` (see `/bs` "The cover image"), published with `--featured-url`. |
| Description  | 110-160 characters, factual, for search results. |
| Poll         | **Only when the user asks for one** (they call it a survey: "add a survey", "with a poll"). Never add one on your own. When asked: right after the lead paragraph(s), before the first H2, one question, **3 answers (never more than 4)**. See "Poll". |
| Related      | **One other Times of Madeira article** as a preview card (image, headline, one-sentence description), **evergreen only**: never a past one-off event, cancellation or announcement. Two cards are fine on an article without a poll. Cards sit **inside the body**, each under the paragraph that raises its topic, spread through the article; never bunched at the end or parked after the Source line. See "Related article card". |
| Google box   | When **two H2 sections in a row** carry only text (no chart, table, embed, related card, poll, callout or image), put the **preferred-source box** once, **directly above the second H2**. Never more than one. See "Preferred source box". |
| Comments     | Where it genuinely fits, end with one short question that invites readers to the comments. Not on every article, and never the poll's question when there is a poll. See "Comment prompt". |

### Quote block

The speaker line is part of the blockquote, written after a bare `>` line.
`publish.mjs` turns the two paragraphs into one quote node, and the theme
shows the second one in small, normal-weight type under the quote; a speaker
line outside the block renders as a loose paragraph and the linter flags it.

```markdown
> If the fees are meant to fund conservation, how can this degradation be justified?
>
> **Enia Gouveia**, author of the post
```

### Strong quotes

When planning, sort the quotes: is any of them **powerful or controversial**
(a sharp accusation, a blunt admission, a striking number in someone's own
words, a clash between two sides)? If not, use the quotes as usual and move on.

If yes, let the quote help carry the article:

- **Bring it up early.** Put the strongest quote block right after the lead
  paragraph(s) (after the poll, if there is one) or in the first H2 section,
  not deep in the piece. The lead itself still gives the news.
- **Build on it.** Let the next sections answer what the quote raises: the
  facts behind the claim, the reply from the other side when the source has
  one, the figures that confirm or contradict it. An H2 may pick up its topic,
  still with its own concrete data point.
- **Give both sides room.** When the source quotes an opponent or a reply, set
  it as its own quote block so the clash is visible. Never invent a reply;
  if the other side did not respond, say so only if the source says so, and
  list it as a gap.
- The headline may use the quote's idea but does not have to; a quoted word
  in the headline must be in the source exactly.
- Still neutral: the quote is the speaker's view, attributed every time, never
  repeated as fact in the article's own voice. Allegations stay allegations.

### Banned words

Never, in any form (plural, -ing, -ed): boost, heading (incl. "heading to"),
sparks, enhancing, marks ("this marks..."), bolstered, equity, outpaces,
soared, disparities, propel, leveraging, reflecting, exacerbate, dampening.
The linter catches them, plus em dashes, "By Mat", AI tells ("underscores",
"pivotal", "robust"...) and Portuguese leftovers. It also applies to the poll
and the social posts.

### Fact-checking

- After drafting, check every number, name, date and place against the source
  a second time, reading source and draft side by side.
- **Check the arithmetic.** A derived figure (sum, share, average) is marked
  as derived in the report and must fit the source's other numbers
  (occupancy x ADR = RevPAR, the parts add up to the total).
- No "usually", "a record" or "the first time" unless the source says so. Use
  the source's own terms: an "estimated economic impact" is not revenue.
- If the source contradicts itself, use the version that fits the data and
  mention it in the report.
- Added context the user asks for ("mention the security risks from Russia")
  comes from the primary document or Wikipedia, quoted only where you can
  point to the page or section.

## Charts

Whenever a story has statistics, **show them as a chart, not a table**, if
the figures fit one of the shapes below; the user asked for charts that add
something for the reader. Pick the chart by the shape of the data:

| The figures are...                                   | Chart      | Example |
| ---------------------------------------------------- | ---------- | ------- |
| One measure over 5+ years or months                   | `columns`  | Budget 2016-2027 |
| A rate that can turn negative, or with forecasts      | `columns` (negatives hang below zero; `est: true` hatches estimates and forecasts) | GDP growth |
| A few price or rule steps, uneven dates               | `columns` with `sub` lines; a related price as `ghost` | Trail fees, minimum wage |
| A total split into parts over time ("who pays")       | `stacked`  | Doctor fee: patient vs IASAÚDE |
| Shares of one whole (adds up to ~100%)                | `split`    | Electricity by source |
| A ranking, or rises and falls by category or place    | `hbars`    | Change by customer type, by municipality |
| Places compared on two measures at once               | `scatter`  | Price per m² vs annual change by region |
| Before and after for a few places or groups           | `dumbbell` | Seat occupancy Oct 2025 vs Oct 2026 |

Rules:

- The chart **title states the finding** as a sentence ("Households used 9.2%
  more power, while industry used less"), the `dek` says what is measured and
  the unit. Both follow the writing rules (B2, no banned words, no em dash).
- **Red marks the story's subject** (`hi: true`, usually one bar, dot or row),
  everything else is grey. Never more than one or two red marks.
- Only figures from the source. A source that names only some places or
  categories says so in the `dek` ("DREM names only these municipalities").
- Keep a **table** for mixed figures that share no unit (a "key figures" box
  of GWh, consumers and euros) and for lists with text in the cells. Max one
  or two tables per article; everything chartable becomes a chart.
- One chart per H2 section at most, under the paragraph it illustrates. The
  key figures still appear in the text.

Write the spec (every type and field is documented at the top of the script)
and generate:

```bash
node C:/Users/samad/.claude/skills/bs2/scripts/make-chart.mjs <scratchpad>/charts.json
```

It prints one `:::html` fence per chart: plain HTML and CSS with its own
small stylesheet, no JavaScript. Charts follow the site's dark mode, show the
exact value on hover or tap, carry the source link and a "Show the numbers"
table, and are built for a 390px phone. After publishing, step 6's
`check-page.cjs` must report a mobile `scrollWidth` of 390; also look at the
charts on the mobile screenshot (labels not clipped or overlapping).

## Tables

For figures that do not fit a chart (see above), use **tables**.
Write the spec (format documented at the top of the script) and generate:

```bash
node C:/Users/samad/.claude/skills/bs2/scripts/make-table.mjs <scratchpad>/tables.json
```

It prints `:::html` fences in the house style (green ▲ rises, red ▼ falls,
grey "was" lines, blue bars for rankings, body-size text, horizontal scroll
on a phone). Paste each under the lead or the H2 it belongs to. A table does
not replace the prose: the key figures still appear in the text.

## Poll

**Polls are opt-in.** Add one only when the user asks for it in the request
(a "survey" or "poll"). Without that ask, skip this section entirely, write
"Poll: none (not requested)" in the report, and do not create one in
`polls.json`. Everything below applies only to an article the user wants a
poll on.

**The question** asks the one thing the story leaves open for readers: a
decision they can take a side on (a fee, a closure, a new rule), a trade-off
with no clear right answer, or their own expectation ("Will this change your
plans?"). Not a quiz on the facts, not "do you agree with the headline", not
"what do you think". Neutral, B2, under about 90 characters.

**The answers**: 3 options (4 at most), short labels under about 45
characters, mutually exclusive, covering the realistic range. A yes/no gets a
third option for the middle ground or "Not sure". No loaded or joke options.

**Register and embed it** with one command, from the website repo. Check
`--list` first: if an existing poll asks the same question, reuse its id so
the votes accumulate. A new id is kebab-case and names the topic, not the
article.

```bash
node C:/Users/samad/.claude/skills/bs2/scripts/add-poll.mjs --list
node C:/Users/samad/.claude/skills/bs2/scripts/add-poll.mjs trail-fee-level \
  --question "What should Madeira charge hikers for the levada trails?" \
  --option free="Nothing, the trails should stay free" \
  --option same="The current fee is about right" \
  --option more="More, to fund maintenance and rangers" \
  --post https://www.timesofmadeira.com/<article-slug> \
  --commit --wait
```

`--post` is the live article URL (the slug is known before publishing); the
footer "Reader poll" widget links to it once the poll has 6 votes.

It validates the poll, writes `worker/src/polls.json`, commits and pushes,
deploys the Worker with the local Wrangler login (the GitHub deploy action
has a broken Cloudflare token and fails every run), waits until the Worker
serves the id, and prints the `tom-poll` fence. Paste it right after the
lead, before the first H2. The widget shows nothing until the Worker knows
the id, so **the live publish waits for "live"**; `add-poll.mjs <id> --check`
asks again. The poll cannot load on the dev blog (its hyvorblogs.io origin is
not on the Worker's allowlist), so check it on the live page.

## Related article card

One other Times of Madeira article that genuinely relates (the story's
follow-up, the policy it reacts to, the place or person).

**Only pieces that are still true today.** Never a card for something that
happened once and is over: a cancellation, a storm, an incident, a strike, a
closure that has ended, an event or protest whose date has passed, or any
"X will happen on <date>" announcement once that date is gone. The user sent
back "Bad Weather Cancels Lobo Marinho Trips on 7 and 8 November" on a ferry
article for this. Pick evergreen pieces instead: a lasting change (the ferry
now runs on shore power), statistics, a guide, a policy or rule that still
applies. If the only matches are past one-off news, use no card and say so
in the report. Find candidates with
`grep -rl` over `articles/*.summary.md` or `blog-summary/URLs.md`, then build
the card **from the live page**, never from the local draft (posts get edited
in Hyvor after drafting):

```bash
node C:/Users/samad/.claude/skills/bs2/scripts/make-related.mjs https://www.timesofmadeira.com/<slug>
```

**Placement is part of the job.** Paste each fence inside the body, directly
under the paragraph that raises its topic, so the card reads as a natural
"more on this" and not as a footer. With two cards, spread them: one in the
first half of the article, one in the second, never back to back and never
both under the last section. Nothing goes after the `Source:` line, and a
card only sits at the very end when no paragraph in the body relates to it.
The user has sent cards back for being "awkward at the bottom". Skip the
card only when nothing on the blog relates, and say so in the report.

## Preferred source box

A long run of plain text is where readers drift, so it gets a small box
asking them to make Times of Madeira a preferred source on Google (the same
idea as the button under every article, in the body's own style). It shows
the Times of Madeira favicon on the left and the Google "G" inside the button.

**When:** walk the H2 sections in order. A section is text-only when nothing
between its H2 and the next one is a chart, table, embed, video, related
card, poll, callout or image (quote blocks and lists count as text). When
two text-only sections follow each other, paste the fence after the last
paragraph of the first one, directly above the second H2. The box breaks
the run, and an article carries **at most one**. No such run, no box.
`lint-summary.mjs --long` warns when one is due and errors on a second.

```
:::html
<style>.tomgs{margin:1.4em 0;display:flex;align-items:center;gap:14px;flex-wrap:wrap;border-left:4px solid #c91400;background:rgba(201,20,0,.05);border-radius:0 14px 14px 0;padding:14px 16px;box-sizing:border-box}.mode-dark .tomgs{border-left-color:#ec4a3c;background:rgba(236,74,60,.09)}.tomgs-logo{width:40px!important;height:40px!important;border-radius:50%;flex:0 0 auto;margin:0!important;box-shadow:none!important}.tomgs-c{flex:1 1 220px;min-width:0}.tomgs-t{display:block;font-weight:700;font-size:1em;line-height:1.3}.tomgs-d{display:block;font-size:.85em;line-height:1.4;opacity:.75;margin-top:2px}.tomgs a{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:44px;padding:0 18px 0 9px;border-radius:30px;box-sizing:border-box;white-space:nowrap;text-decoration:none!important;color:#fff!important;background:#c91400;font-family:sans-serif;font-size:15px;font-weight:bold;line-height:1}.mode-dark .tomgs a{background:#ec4a3c}.tomgs a:hover{background:#f21b05;color:#fff!important}.tomgs-g{width:28px;height:28px;border-radius:50%;background:#fff;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto}.tomgs-g svg{width:18px;height:18px}@media (max-width:520px){.tomgs a{flex:1 1 100%}}</style>
<div class="tomgs"><img class="tomgs-logo" src="https://www.timesofmadeira.com/media/uDunK3n4Hdj37hADifahuHjFRff4Kqkg0ysVlAI3.png" alt="Times of Madeira" width="40" height="40"><span class="tomgs-c"><span class="tomgs-t">Make Times of Madeira a preferred source</span><span class="tomgs-d">See more of our Madeira news in Google's Top Stories.</span></span><a href="https://www.google.com/preferences/source?q=timesofmadeira.com" target="_blank" rel="noopener"><span class="tomgs-g"><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg></span>Add on Google</a></div>
:::
```

Paste it exactly as is: the text, link and look are fixed. Mention in the
report whether the box went in and above which H2.

## Comment prompt

The comments widget sits right under the article, so a closing question can
seed discussion, but only when the story has a real fork readers can take a
side on or an experience they plausibly have. Skip it for routine reporting
(court updates, statistics releases, obituaries, process stories) and
whenever it would restate the headline. One neutral sentence after the last
paragraph, specific to this article's facts, phrased differently each time,
no heading, no emoji, not bolded. **Never ask what the poll already asks**:
the comment asks for what a tap cannot give (an experience, an example, a
reason). Note the decision, either way, in the report.

## Embeds

Take over the source's **videos, Instagram posts and charts** where they add
something. Find them with
`node C:/Users/samad/.claude/skills/bs2/scripts/find-embeds.cjs "<url>"`.
Datawrapper, YouTube and other iframes go straight into a `:::html` fence.

### Source videos (RTP Madeira and other broadcasters)

**Whenever the source page or one of its iframes carries a video, always put
it in the article as a playable `<video>`**, so readers can watch it on the
article without leaving the page. Never embed the broadcaster's player iframe
(RTP's player does not run on Hyvor) and never just link to the video.
`find-embeds.cjs` catches the video file the player loads, prints `VIDEO`
lines, and for a direct MP4 an `MP4 <url> [206 video/mp4]` line plus a ready
fence. For RTP it turns the `streaming-vod.rtp.pt/hls/...mp4/master.m3u8`
stream into the progressive file on `cdn-ondemand.rtp.pt`, the version that
plays everywhere. Fill in the placeholders (title like `Gato Legal report by
RTP Madeira`, broadcaster name as the link text) and paste it:

```markdown
:::html
<figure style="max-width:720px;margin:1.2em auto"><video src="https://cdn-ondemand.rtp.pt/nas2.share/informacao/madeira/2026/<file>.mp4#t=0.5" title="<Subject> report by RTP Madeira" controls playsinline preload="metadata" style="display:block;width:100%;aspect-ratio:16/9;background:#000;border-radius:8px"></video><figcaption style="font-size:.85em;opacity:.7;margin-top:6px">Video: <a href="<source article url>" style="font-weight:700">RTP Madeira</a></figcaption></figure>
:::
```

- `#t=0.5` makes the player show a frame instead of a black box;
  `preload="metadata"` loads only the header until the reader presses play.
- The caption credits the broadcaster and links the source article, bold.
- Place it right after the lead paragraph(s), before the first H2 (after the
  poll if there is one), unless the clip shows one specific section.
- Only an MP4 that answers `200`/`206` with `video/...` goes in. If the script
  finds only an HLS stream (`.m3u8`) and no MP4, a plain `<video>` will not
  play it in Chrome, so say so in the report rather than embed a broken player.
- In step 6, check the live page has the `<video` tag and that its `src`
  still answers with `video/mp4`; list the video under "embeds" in the report.
Instagram's `blockquote` + `embed.js` does **not** run on Hyvor; use a direct
iframe (`/p/<ID>/` instead of `/reel/<ID>/` for a photo post):

```markdown
:::html
<div style="max-width:540px;margin:1em auto"><iframe src="https://www.instagram.com/reel/<ID>/embed/captioned/" title="<Name> on Instagram" style="width:100%;height:860px;border:0;border-radius:8px;background:#fff" scrolling="no" allowtransparency="true" allowfullscreen loading="lazy"></iframe></div>
:::
```

## Reading the source

| Source | How |
| ------ | --- |
| Normal page | `node C:/Users/samad/.claude/skills/blog-writer/scripts/fetch-source.mjs "<url>" --out articles/<slug>.source.txt` |
| JavaScript page (jm-madeira.pt, idealista; under 180 words extracted) | `node C:/Users/samad/.claude/skills/bs2/scripts/fetch-rendered.cjs "<url>"` |
| EU press release (ec.europa.eu presscorner) | `https://ec.europa.eu/commission/presscorner/api/documents?reference=IP/25/856&language=en`, field `docuLanguageResource.htmlContent` |
| PDF | `node C:/Users/samad/.claude/skills/bs2/scripts/pdf-text.mjs <file.pdf> <out.txt>` (font warnings are harmless). Text is tagged `[p1]`, `[p2]`... so quotes can be cited by page. |
| Screenshot / dashboard | Read the image yourself, carefully. Note the period and the comparison base. |
| Pasted text | Use it as the source. Still put the article URL in `source_url` and the Source line. |

## Steps

1. **Read every source** and save the text to `articles/<date>-<slug>.source.txt`.
2. **Plan.** Note the lead, every fact with its source line, the quotes
   (original beside your translation, and whether one is strong enough to
   lead with; see "Strong quotes"), the figures for charts or tables (and which chart type fits), the embeds,
   the poll question (only if the user asked for a poll), the related
   article, and what the source does **not** say.
3. **Draft** `articles/<date>-<slug>.summary.md` with the `/bs` front matter
   (title, slug, description, tags, `author: Mat`, source_url, cover_url).
   Pick the tags from the live list and the cover with `find-media.mjs`,
   looking at the images. If the user asked for a poll, register it with
   `add-poll.mjs` and paste its fence after the lead; build the related card
   with `make-related.mjs`.
4. **Lint, then check by hand.**

   ```bash
   node C:/Users/samad/.claude/skills/blog-summary/scripts/lint-summary.mjs articles/<slug>.summary.md --long
   ```

   `--long` applies the article rules (length, H2s, poll placement when there
   is one, related card, bold links). Fix every error, judge every warning, then read the source and the
   draft side by side once more.
5. **Publish, dev first, then live**, with the `/bs` step 5 commands and
   `--featured-url <cover_url>`. Live uses
   `HYVOR_CONSOLE_KEY=$(cat ~/.hyvor/console-key-prod)` and
   `--blog times-of-madeira`; **never print the prod key**. Before the live
   call, check that the tags exist and the slug is free on `times-of-madeira`,
   and, if there is a poll, that it is live. A Hyvor 522 is usually temporary: retry once.
   **A post that is already published is a different procedure** (below);
   never just re-run publish on it.
6. **Verify both pages.** curl each URL for HTTP 200, the H2 count, the cover,
   zero "By Mat", the poll div (if the article has one) and the source link. Then
   `node C:/Users/samad/.claude/skills/bs2/scripts/check-page.cjs <url> <scratchpad>`
   saves desktop and mobile screenshots and prints the table count and
   `scrollWidth`; on mobile it must be 390 (no sideways scrolling). **Look at
   the screenshots** and, with a poll, check it shows its question and options.
7. **Report back** (format below).

## Editing a published post

The user edits covers, headlines and text in the Hyvor editor after
publishing, and those edits exist only on the blog. **Before any change to a
live post, pull it first** with `pull-post.mjs`, make only the requested edit,
then publish dev and live with their own post ids. The full procedure is in
`C:/Users/samad/.claude/skills/blog-writer/references/editing-published-post.md`;
read it before touching a live post. Never use `--force` on your own.

## Report format

1. One line saying it is published on both blogs and verified.
2. The **headline**, the **live URL** with post id, and the **dev URL** with
   post id.
3. The **sections**: a numbered list of the H2s.
4. The **setup**: source and date, tags, cover, and any decisions such as
   allegation wording, avoided pronouns, translated terms, charts (type each) and tables, embeds, the
   related card, and whether a comment prompt was added or skipped, and why.
5. The **gaps**: what a reader might expect that the source does not give,
   derived figures, contradictions in the source, quotes or callouts left out
   and why.
6. The **poll**, as plain text (no code block): the id and whether it is new
   or reused, the question, then one line per answer. Without a poll, one
   line: "Poll: none (not requested)".
7. The **social posts**, as plain text (no code block, so they paste clean),
   short, neutral and factual, banned words excluded:
   - **Open with a quote when there is a good one.** If the article has an
     interesting quote, start both posts with it, trimmed to its strongest
     words (exactly as in the article, cut only with "..."), in quotation
     marks, followed by "- Name, short role". Then one line of the news. A
     quote catches more than a passive summary. Without a good quote, open
     with the news as usual.
   - **Twitter/X:** under 280 characters **including the quote** (the link
     counts as 23), so shorten the news line rather than going over. 2-3
     emojis, key terms in **sans-serif bold Unicode** (𝗹𝗶𝗸𝗲 𝘁𝗵𝗶𝘀), the real
     live link, `#Madeira` plus 1-2 more hashtags.
   - **Facebook:** the quote (if any) first, then a bold Unicode headline,
     1-2 short paragraphs, 2-3 emojis, "Read more 👇", the real live link,
     hashtags.

## Hard rules

- Nothing invented. Unsure means leave it out and list it as a gap.
- Quotes only from the source's words, accurately translated, with the exact
  location known. Allegations always worded as allegations.
- No banned words, no em dashes, no "By Mat" in the body, every link bold.
- Exactly two existing tags, and a cover you have looked at.
- No poll unless the user asked for one. When asked: one poll, 3 answers (4
  at most), live on the Worker before the live publish, and printed in the
  report. One related card with a poll, up to two without.
- Lint with `--long` and publish nothing that still has errors.
- Publish to the dev blog first, then live, every time, and verify both pages.
- Never update a published post without pulling it first. The user's edits in
  the Hyvor editor always win over the local draft.
- Never print or commit the prod key.
