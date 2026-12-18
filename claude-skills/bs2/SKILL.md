---
name: bs2
description: Turn a source URL, PDF, screenshot or pasted text into a full Times of Madeira news article in New York Times style - B2 English, strictly fact-checked, data-rich H2s, statistics shown as mobile-friendly charts (tables only for mixed figures), the source's videos and embeds taken over - then publish it to the dev blog and the live timesofmadeira.com blog and return both links, the gaps, and Twitter/X and Facebook posts. Use when asked to "do the same with <link>", to write a full article (not a short summary) for Times of Madeira, or when the user types /bs2.
---

# bs2

Input: one or more URLs, a PDF, a screenshot (e.g. a DREM Power BI
dashboard) or pasted text, often in Portuguese. Output: a full news article
on **both** blogs, a report and two social posts.

The long form of `/bs`: same fetcher, publisher, tags, cover library and
front matter, but the writing rules below are the complete brief and
override `/bs`. Scripts: `C:/Users/samad/.claude/skills/<skill>/scripts/`
(`bs2`, `blog-summary`, `blog-writer`), run from the website repo (Playwright
is in its `node_modules`; Python is not installed). Details that are not
needed on every run live in `references/` next to this file. Canonical copy:
`~/.claude/skills/bs2`; `claude-skills/bs2` in the website repo is a backup,
keep them identical.

The rule behind all others: **nothing reaches the page that is not in the
source or checked against another reliable source.** No remembered context,
no filled-in causes, no invented quotes. The user checks quotes word by
word, so every quote must trace to an exact place in a source.

## Writing rules

| Element     | Rule |
| ----------- | ---- |
| Style       | **New York Times news style**: the news, then details, then context. Neutral; no opinion, hype, teasers, rhetorical questions or exclamation marks. |
| Language    | **English, B2.** Everyday words, one idea per sentence, nothing over ~25 words. Translate everything, quotes included. |
| Length      | Use **everything relevant** in the sources. No summary, no padding. |
| Headline    | One H1 = `title`, Title Case, active voice, **2-3 lines in a homepage card, never 4**. Names the reader's stake. See "The headline". |
| Sources     | **Combine several sources** when they add facts (see "Combining sources"). **One line** at the very end, bare domains as bold link text, commas between: `Source: **[dnoticias.pt](url)**` or `Sources: **[dnoticias.pt](url)**, **[jm-madeira.pt](url)**`. Never one paragraph per source. The line is **its own paragraph**, never glued to the end of the last text paragraph. |
| H2s         | **6-15 words**, Title Case, each with a **concrete data point** (figure, date, amount, count, place) and answering a different question. No figure repeated across H2s or from the H1. Usually 3-7. |
| Paragraphs  | **2-4 short sentences**, mostly 3-4; a one-liner only now and then. Each adds something new. |
| Bold        | In every paragraph the **1-4 most important consecutive words**. Never a whole clause, never inside a quote. |
| Links       | **Every link bold**: `**[text](url)**`. Public figures with an English Wikipedia page linked on first mention (max three, checked with `check-wikipedia.mjs`). Evergreen links from `blog-summary/URLs.md` only where they help. |
| Quotes      | Accurate translation, never invented, merged or smoothed. A paraphrase gets no quotation marks; a garbled transcript is paraphrased. Format in "Quote block". |
| Allegations | "According to the charges", "prosecutors say", "allegedly". Never an accusation as fact; presumption of innocence where it fits. |
| People      | **They/them** or no pronoun unless the source shows gender ("o presidente" does not). Never name someone the source does not. |
| Times       | 24-hour clock: `08:00`, `16:27`. |
| Today       | The publication day is "today", "tonight", "this morning", **never its weekday** (anywhere: headline, H2s, charts, social posts). Other days keep their weekday. |
| Euros       | `€14`, `€4.50`, `€2.5 million`: symbol in front, no space, everywhere. Inside quotes, the amount as the speaker said it. |
| Dashes      | Hyphen `-` only, **never an em or en dash**. |
| Author      | `author: Mat` in front matter only, **never "By Mat"** in the body. |
| Emoji       | None in the article. |
| Callout     | At most one `:::callout` from `did-you-know.md`, only if it truly fits. None is the norm. |
| Tags        | **Exactly two existing tags** from the live list (`blog-writer/references/tags.md`). Never create one. Keep accents (`Câmara de Lobos`): the tag search is accent-sensitive. |
| Cover       | A library image you have **looked at**, picked with `find-media.mjs` (`/bs` "The cover image"), published with `--featured-url`. |
| Image names | Every image we upload (body pictures, a new cover) goes in with `node C:/Users/samad/.claude/skills/blog-writer/scripts/upload-media.mjs <file|url> "<what it shows>" [--blog ...] [--post-id ...]`, which names it `no-<meaningful-words>.webp` (e.g. `no-winston-churchill.webp`): **not public domain, and the name must say so**. Never a hash name, no digits (Hyvor drops the hyphen before them). |
| Description | 110-160 characters, factual, the second-most important fact (not the headline again). |
| Poll        | **Only when the user asks** ("survey", "poll"). Then read `references/poll.md`. Otherwise "Poll: none (not requested)" in the report. |
| Summary     | **Always.** A summary box directly under the H1, before the lead: 3-5 points plus 2-3 key numbers when the story has them. See "Summary box". |
| Related     | One evergreen Times of Madeira article as a card, two without a poll, **inside the body**. See "Related article card". |
| Google box  | Once, above the second of **two text-only H2 sections in a row**. See "Preferred source box". |
| Comments    | Sometimes one closing question. See "Comment prompt". |

### Quote block

The speaker is the last line of the same blockquote, after a bare `>` line;
the theme sets it small under the quote. No quotation marks around the
block (the theme draws them). Several blocks are fine.

```markdown
> If the fees are meant to fund conservation, how can this degradation be justified?
>
> **Enia Gouveia**, author of the post
```

### Strong quotes

When planning, ask: is any quote **powerful or controversial** (a sharp
accusation, a blunt admission, a striking number, a clash)? If yes:

- **Bring it up early**: right after the lead (after the poll, if any) or in
  the first H2 section. The lead still gives the news.
- **Build on it**: the next sections give the facts behind it, the reply,
  the figures that confirm or contradict it.
- **Both sides get a quote block** when the source has a reply. Never invent
  one; "did not respond" only if the source says so.
- Still neutral: always attributed, never repeated as fact in our voice.
  A quoted word in the headline must be in the source exactly.

### Chega (far-right party)

Report what Chega **does** (votes, proposals, formal questions) only when
the reader needs it, in plain attributed paraphrase ("Chega questioned the
spending"). Do not amplify it:

- **No direct quotes**, unless the statement itself is the news (a remark
  other outlets report as controversial); then once, with context or the
  reply.
- **Never prominent**: not in the headline, description, lead, an H2, a
  quote block, a chart title or the social posts.
- **No section of its own**: one or two sentences inside a section on the
  topic, only when it adds something other parties have not said.
- No labels in our voice beyond "far-right" where context is needed.

### The headline

It decides whether anyone reads or shares the article: **informative,
engaging and powerful, yet professional.** The model: "Opposition Asks Where
€11 Million in Madeira Trail Fees Go", which did exceptionally well on
social media.

**Strong:**

1. **The reader's stake**: what residents, expats, property owners or
   visitors pay, lose, gain or must do (money, home, trip, health, safety,
   time). Not the institution's process.
2. **One concrete detail**: a figure, place or date ("€11 Million", "8 of 14
   Deaths"). One number, two at most.
3. **A named actor and a precise active verb**: Asks, Cuts, Doubles, Bans,
   Closes, Warns.
4. **Tension when the story has it** (a gap, a clash, a reversal), reported,
   never asked in our voice. The article must then give the facts behind it.
5. **Madeira or the place in it**, key words in the first 4-5 words.
6. **Plain**: no acronyms readers do not know ("Nature Institute", not
   IFCN), no Portuguese words except names.
7. **2-3 lines in the cards, never 4**: 2 when it is strong enough to be
   short. About 40-63 characters, but word breaks decide, so measure.

**Professional:** every word backed by the article, no stronger claim than
the source; no hype words (shocking, huge), exclamation marks, caps, emoji
or teasers; allegations attributed ("Police Say..."); neutral speech verbs
(Says, Warns, not Slams).

**Picking it:** write **five** candidates from different angles (stake,
figure, conflict, change, quote), pick the best against the points above,
and measure the shortlist:

```bash
node C:/Users/samad/.claude/skills/bs2/scripts/headline-lines.cjs "Headline one" "Headline two"
```

It puts each headline in the narrowest live homepage card at four screen
widths and exits 1 above 3 lines. Give two runners-up in the report.

Approved rewrites (16 December 2026):

| Weak | Strong |
| ---- | ------ |
| Seguro Signs Rules That Put the New Nationality Law Into Effect | Citizenship in Portugal Now Means 10 Years and a Language Test |
| New Porto Santo Ferry Waits Until Fresh EU Funding Arrives | Porto Santo's New Ferry Postponed as 800 Homes Come First |
| Northern Madeira Hotels Report Drop in Festive Demand | North Madeira Hotel Points to High Prices as Festive Guests Drop |
| PSD MP Says Air Fares Rose 12% and Disputes €79 Claim | Madeira Residents Still Pay Full Air Fare Up Front, PSD Says |
| Madeira Drops Grid Charge on Self-Made Renewable Power | Madeira Waives Grid Charge for 7 Years on Self-Made Green Power |

### Combining sources

The trail-fee article worked because it joined three reports into one view:
the opposition's questions, the government's trail plan and the PSD reply.
**Do this whenever the sources allow it.**

- **Look for more before writing**: other outlets (dnoticias, JM Madeira, RTP
  Madeira, Lusa pickup, the government's press release) with the same event,
  the reply, extra figures or a video. News-scout groups them; otherwise
  search the outlets for the same or the previous day.
- **One story, not a list of reports**: lead with the strongest news, each
  section answers a different question, overlapping facts told once.
- **Traceable**: note each fact's source in the plan. If outlets disagree,
  use the primary source and mention it in the report. Never merge quotes,
  never add separately reported counts into a new total.
- **Only what adds**: skip outlets that only repeat. Older pieces are dated
  context, never today's news.

### Banned words

Never, in any form: boost, heading (incl. "heading to"), sparks, enhancing,
marks ("this marks..."), bolstered, equity, outpaces, soared, disparities,
propel, leveraging, reflecting, exacerbate, dampening. The linter also
catches em dashes, "By Mat", AI tells ("underscores", "pivotal",
"robust"...) and Portuguese leftovers. Applies to polls and social posts too.

### Fact-checking

- After drafting, check every number, name, date and place against the
  source again, side by side.
- **Arithmetic**: a derived figure (sum, share, average) is marked as derived
  in the report and must fit the source's other numbers.
- No "usually", "a record" or "the first time" unless the source says so.
  Keep the source's terms ("estimated economic impact" is not revenue).
- A source that contradicts itself: use the version that fits the data, say
  so in the report.
- Context the user asks for comes from the primary document or Wikipedia,
  with the page or section known.

## Charts and tables

Statistics become a **chart**, picked by the shape of the data:

| The figures are...                                | Chart |
| ------------------------------------------------- | ----- |
| One measure over 5+ years or months               | `columns` |
| A rate that can go negative, or forecasts         | `columns` (`est: true` hatches estimates) |
| A few price or rule steps, uneven dates           | `columns` with `sub` lines; related price as `ghost` |
| A total split into parts over time ("who pays")   | `stacked` |
| Shares of one whole (~100%)                       | `split` |
| A ranking, or rises and falls by category/place   | `hbars` |
| Places on two measures at once                    | `scatter` |
| Before and after for a few places or groups       | `columns`, a "before"/"now" pair per item (`sub` lines), "now" red. **Never `dumbbell`**: readers found it too complicated |

- The **title states the finding** as a sentence; the `dek` says what is
  measured and the unit (and "DREM names only these municipalities" when the
  source is partial). Writing rules apply.
- **Red (`hi: true`) marks the story's subject**, one or two marks at most;
  the rest is grey. Only figures from the source.
- One chart per H2 section, under the paragraph it illustrates. The key
  figures stay in the text.
- **No accent stripes**: no box, chip or card gets a coloured bar on one edge (red left border, inset shadow, green/red top border). Neutral 1px border, soft tint or coloured text instead; the user finds stripes look AI-made.
- **Tables** only for mixed figures with no shared unit or text cells, one
  or two per article at most.

```bash
node C:/Users/samad/.claude/skills/bs2/scripts/make-chart.mjs <scratchpad>/charts.json
node C:/Users/samad/.claude/skills/bs2/scripts/make-table.mjs <scratchpad>/tables.json
```

Both document their spec at the top of the script and print `:::html`
fences (no JavaScript, dark mode, built for a 390px phone). After
publishing, look at every chart on the mobile screenshot: no clipped or
overlapping labels.

## Summary box

Every article gets one. Readers open it with the red **Summary** button the
theme adds to the share row under the headline (C3 "Key numbers first"); in
the body it stays hidden. Write it **after** the article, from the article
only: nothing that is not in the text.

- **Points**: 3-5, one sentence each (max ~25 words), the whole story in
  order of importance: the news, the key details, what happens next. Writing
  rules apply (B2, euro sign, no em dashes); bold the 1-3 key words per point.
- **Numbers**: 2 or 3 figures that carry the story (amount, height, date,
  count, share), each with a short label (max ~5 words) saying what it is.
  The value fits a tile: 8 characters at most (`30 m`, `€1.8m`, `2027`,
  `+3.4%`). Only figures from the article, none summed or derived. **No
  real numbers, no tiles**: leave `numbers` out and the box shows the
  points only. Never pad with a weak number to reach three.

```bash
node C:/Users/samad/.claude/skills/bs2/scripts/make-summary.mjs <scratchpad>/summary.json
```

The script documents the spec at the top and prints the `:::html` fence.
Paste it right after the H1. On a published article without one, the same
fence goes in through the pull/edit/publish steps for published posts.

## Related article card

One article that genuinely relates (the follow-up, the policy, the place or
person), **still true today**: a lasting change, statistics, a guide, a rule
that still applies. Never a past one-off (a cancellation, storm, incident,
strike, ended closure, past event, or an announcement whose date is gone);
the user sent back "Bad Weather Cancels Lobo Marinho Trips" for this. No
fitting match, no card, and say so in the report.

Find candidates with `grep -rl` over `articles/*.summary.md` or
`blog-summary/URLs.md`, then build the card **from the live page**:

```bash
node C:/Users/samad/.claude/skills/bs2/scripts/make-related.mjs https://www.timesofmadeira.com/<slug>
```

**Placement**: directly under the paragraph that raises its topic, so it
reads as "more on this". Two cards: one per half, never back to back. Never
after the source line, and at the end only if nothing in the body relates.

## Preferred source box

Walk the H2 sections in order. A section is text-only when it has no chart,
table, embed, video, related card, poll, callout or image (quotes and lists
count as text). At the **first two text-only sections in a row**, paste the
box after the first one's last paragraph, directly above the second H2.
**At most one** per article; no such run, no box. Print it with:

```bash
cat C:/Users/samad/.claude/skills/bs2/references/google-box.html
```

Paste it unchanged. The linter warns when one is due and errors on a
second. Say in the report above which H2 it went.

## Comment prompt

Only when the story has a real fork readers can take a side on, or an
experience they plausibly share. Skip it for routine reporting (court
updates, statistics releases, obituaries, process stories) or when it would
restate the headline. One neutral sentence after the last paragraph,
specific to the article, worded fresh each time, not bold, no emoji. Never
the poll's question. Note the decision in the report.

## Embeds and videos

Find the source's videos, Instagram posts and charts with
`node C:/Users/samad/.claude/skills/bs2/scripts/find-embeds.cjs "<url>"`.

- **A source video always goes in as a playable `<video>`** (never the
  broadcaster's iframe, never just a link). The script prints the MP4 and a
  ready fence (for RTP it turns the HLS stream into the `cdn-ondemand.rtp.pt`
  file). Put it after the lead, before the first H2, unless the clip shows
  one section. Only an MP4 answering `200`/`206` with `video/...`; an HLS-only
  video is a gap in the report.
- Datawrapper and YouTube iframes go in a `:::html` fence as they are.
- Instagram, the video fence and the checks: `references/embeds.md`.

### Look for a YouTube video

When the sources bring no video, **search YouTube** for one that shows the
story (WebSearch `site:youtube.com` with the names, places and dates, in
Portuguese and English). Most worth it for history, nature, places and
people; daily news rarely has one beyond the source's own.

- **Only a real fit**: the same event, place or person, from a credible
  channel (RTP Madeira and other broadcasters, official bodies, museums,
  known documentary makers). Nothing loosely related, no clickbait, no
  footage of another event passed off as this one.
- **Check each candidate** with
  `node C:/Users/samad/.claude/skills/bs2/scripts/check-youtube.cjs <url> [...]`:
  it drops videos that are gone or not embeddable and prints title, channel
  and the ready `:::html` fence.
- **At most one**, under the section it shows (after the lead if it covers
  the whole story). Name what it shows in the sentence before it.
- **Report** the video and channel under embeds, or "YouTube: none fitting".

## Reading the source

| Source | How |
| ------ | --- |
| Normal page | `node C:/Users/samad/.claude/skills/blog-writer/scripts/fetch-source.mjs "<url>" --out articles/<slug>.source.txt` |
| JavaScript page (jm-madeira.pt, idealista; <180 words extracted) | `node C:/Users/samad/.claude/skills/bs2/scripts/fetch-rendered.cjs "<url>"` |
| EU press release | `https://ec.europa.eu/commission/presscorner/api/documents?reference=IP/25/856&language=en`, field `docuLanguageResource.htmlContent` |
| PDF | `node C:/Users/samad/.claude/skills/bs2/scripts/pdf-text.mjs <file.pdf> <out.txt>`; text tagged `[p1]`... for page citations. |
| Screenshot / dashboard | Read it carefully; note the period and the comparison base. |
| Pasted text | The source. Still put the article URL in `source_url` and the source line. |

## Steps

1. **Read every source** into `articles/<date>-<slug>.source.txt`
   (`.source-2.txt`... for more), then **look for more sources** on the story.
2. **Plan**: first read what works with our readers:
   `node C:/Users/samad/.claude/skills/news-scout/scripts/performance.mjs --playbook`
   (one run per session is enough). Its **strong** findings shape the
   headline angle and the social posts; "tentative" ones only break ties.
   Then: five headline candidates; the lead; every fact with its source;
   the quotes (original beside translation, strong ones marked); figures and
   chart types; embeds (a YouTube search when the sources have no video);
   the related article; what the sources do **not** say.
3. **Draft** `articles/<date>-<slug>.summary.md` with the `/bs` front matter
   (title, slug, description, tags, `author: Mat`, source_url, cover_url).
   Tags from the live list, cover with `find-media.mjs`, related card with
   `make-related.mjs`, poll only if asked. Last, the summary box with
   `make-summary.mjs`, pasted under the H1.
4. **Lint and measure**, fix every error, judge every warning, then reread
   source and draft side by side:

   ```bash
   node C:/Users/samad/.claude/skills/blog-summary/scripts/lint-summary.mjs articles/<slug>.summary.md --long
   node C:/Users/samad/.claude/skills/bs2/scripts/headline-lines.cjs --file articles/<slug>.summary.md
   ```

5. **Publish dev first, then live**, with the `/bs` step 5 commands and
   `--featured-url <cover_url>`. Live: `HYVOR_CONSOLE_KEY=$(cat
   ~/.hyvor/console-key-prod)` and `--blog times-of-madeira`; **never print the
   key**. First check the tags exist, the slug is free and any poll is live.
   A Hyvor 522 is usually temporary: retry once.
6. **Verify both pages**: HTTP 200, H2 count, cover, no "By Mat", source line,
   poll div and `<video` if any (its `src` still `video/mp4`). Then
   `node C:/Users/samad/.claude/skills/bs2/scripts/check-page.cjs <url> <scratchpad>`:
   mobile `scrollWidth` must be 390. **Look at the screenshots.**
7. **Tag the article** for the performance stats: its topics (from
   `tourism flights ferry housing money health transport nature politics
   weather statistics safety jobs culture events business sport world`) and
   one angle (`practical` a rule/price/closure/guide readers act on,
   `warning` an alert, `drama` an incident as it happened, `data` led by a
   figure, `clash` a dispute, `policy` a decision or plan, `story` feature
   or history, `business` a company or opening):
   `node C:/Users/samad/.claude/skills/news-scout/scripts/performance.mjs --tag <live url> --topics housing,money --angle data`
8. **Report** (below).

**A post that is already published** is a different procedure: the user
edits in Hyvor, so pull it first with `pull-post.mjs`, change only what was
asked, republish dev and live with their post ids. Read
`C:/Users/samad/.claude/skills/blog-writer/references/editing-published-post.md`
first. Never `--force` on your own.

## Report format

1. Published on both blogs and verified (one line).
2. The **headline** plus two runners-up, the **live URL** and **dev URL**
   with post ids.
3. The **sections**: the H2s, numbered.
4. The **setup**: sources and dates, tags, cover, decisions (allegation
   wording, pronouns, translated terms), charts (type) and tables, embeds,
   related card, Google box, comment prompt (added or skipped, why),
   summary (the key numbers, or "no tiles: no fitting figures").
5. The **gaps**: what the sources do not give, derived figures,
   contradictions, quotes or callouts left out and why.
6. The **poll** as plain text (id, new or reused, question, answers), or
   "Poll: none (not requested)".
7. The **social posts**, plain text (no code block), neutral, banned words
   excluded. The rules below are defaults; a **strong** finding in the
   playbook overrides them (say which in one line). The goal is link clicks
   with enough reach, so the post must leave a reason to click: show the
   scene or the stake, keep the full answer (the list, the outcome, what it
   costs you) for the article. Posts that tell the whole story get reach
   and comments but few clicks. Add the **best time to post** from the
   playbook ("Post at 18-22h; avoid 10-14h and Fridays").
   - **Open with a good quote** when there is one, trimmed only with "...",
     `💬` in front, in quotation marks, then "- Name, short role", then the
     news: `💬 "Quote..." - Name, role`. Every quoted line in a post gets 💬.
   - **Twitter/X**: under 280 characters with the quote (link counts 23),
     2-3 emojis, key terms in **sans-serif bold Unicode** (𝗹𝗶𝗸𝗲 𝘁𝗵𝗶𝘀), live
     link, `#Madeira` plus 1-2 hashtags.
   - **Facebook**: quote first, a bold Unicode headline, 1-2 short
     paragraphs, 2-3 emojis, "Read more 👇", live link, hashtags.
   - **A money gap, question or clash** gets the trail-fee format that did
     exceptionally well: a named question quote; "X did the maths" with 2-3
     bold figures to compare; a second short quote naming the gap; one line
     on what comes next for the reader; one emoji per line. All from the
     article.

## Hard rules

- Nothing invented; unsure means leave it out and list it as a gap. Quotes
  only from the source, location known. Allegations as allegations.
- Headline from five candidates, the reader's stake, 2-3 card lines.
- No banned words, no em dashes, no "By Mat", every link bold, one source line.
- Two existing tags, a cover you have looked at.
- A summary box under the H1 in every article.
- No poll unless asked. One related card with a poll, up to two without.
- Lint with `--long`; publish nothing with errors. Dev first, then live, verify both.
- Pull a published post before changing it; the user's Hyvor edits win.
- Never print or commit the prod key.
