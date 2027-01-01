---
name: bs2
description: Turn a source URL, PDF, screenshot or pasted text into a full Times of Madeira news article in New York Times style - B2 English, strictly fact-checked, data-rich H2s, statistics shown as mobile-friendly charts (tables only for mixed figures), the source's videos and embeds taken over - then publish it to the dev blog and the live timesofmadeira.com blog and return both links, the gaps, and Twitter/X and Facebook posts. Use when asked to "do the same with <link>", to write a full article (not a short summary) for Times of Madeira, or when the user types /bs2.
---

# bs2

Input: one or more URLs, a PDF, a screenshot (e.g. a DREM Power BI
dashboard) or pasted text, often in Portuguese. Output: a full news article
on **both** blogs, a report and two social posts.

The long form of `/bs`: same fetcher, publisher, tags, cover library and
front matter, but this file is the complete brief and overrides `/bs`.
Scripts live in `C:/Users/samad/.claude/skills/<skill>/scripts/` (`bs2`,
`blog-summary`, `blog-writer`, `news-scout`) and run from the website repo
(Playwright is in its `node_modules`; Python is not installed). Rarely needed
details are in `references/`. Canonical copy: `~/.claude/skills/bs2`;
`claude-skills/bs2` in the website repo is a backup, keep them identical.

**The rule behind all others: nothing reaches the page that is not in the
source or checked against another reliable source.** No remembered context,
no filled-in causes, no invented quotes, no figures we worked out ourselves.
The user checks quotes word by word, so every quote must trace to an exact
place in a source.

**The goal:** a reader who sees the headline on Facebook clicks, gets the
news fast, and finishes with the facts that touch their money, home, health,
trip or safety. Concise beats complete.

## Workflow

Do the steps in order. Each points to the section with the rules.

1. **Read every source** into `articles/<date>-<slug>.source.txt`
   (`.source-2.txt`... for more), transcribe any source video, then **look
   for more sources** on the same story. See "Reading sources" and
   "Combining sources".
2. **Read the playbook** (once per session):
   `node C:/Users/samad/.claude/skills/news-scout/scripts/performance.mjs --playbook`.
   Its **strong** findings shape the headline angle and the social posts;
   "tentative" ones only break ties.
3. **Plan** before writing: five headline candidates; the lead; every fact
   with its source; the quotes (original beside translation, ranked by
   reader stake); figures and chart types; embeds (a YouTube search when the
   sources have no video); the related card; what the sources do **not**
   say; side topics you will leave out.
4. **Draft** `articles/<date>-<slug>.summary.md` (front matter below). Cover
   with `find-media.mjs`, related card with `make-related.mjs`, charts with
   `make-chart.mjs`, poll only if asked. Last, the summary box with
   `make-summary.mjs`, pasted under the H1, and the questions and answers
   block with `make-faq.mjs` when the story passes its test.
5. **Lint and measure**, fix every error, judge every warning:

   ```bash
   node C:/Users/samad/.claude/skills/blog-summary/scripts/lint-summary.mjs articles/<slug>.summary.md --long
   node C:/Users/samad/.claude/skills/bs2/scripts/headline-lines.cjs --file articles/<slug>.summary.md
   ```

6. **Fact-check pass**: source and draft side by side (see "Facts and
   figures"). Fix, then lint again.
7. **Publish dev first, then live**, then **verify both** (see "Publish and
   verify"), then **translate the live article to German** with
   `translate.mjs` (same section).
8. **Tag** the live article for the performance stats; if the story came
   from `/news-scout`, mark it there too (see "Publish and verify").
9. **Report** with the social posts (see "Report").

Front matter:

```yaml
---
title: <the H1, exactly>
slug: <short-keyword-slug>
description: <110-160 characters>
tags: [<Tag>, <Tag>]
author: Mat
seo_keyword: <primary keyword no other post uses>
source_url: <main source>
cover_url: https://www.timesofmadeira.com/media/<file>
---
```

## Writing rules

| Element     | Rule |
| ----------- | ---- |
| Style       | **New York Times news style**: the news, then details, then context. Neutral; no opinion, hype, teasers, rhetorical questions or exclamation marks. |
| Voice       | Impersonal. Never "we", "us", "our", "I" or "me" in the article. **Times of Madeira never acts in the text**: it is never the subject of a verb ("Times of Madeira wishes/reports/brings"), so no "as Times of Madeira reported", "Times of Madeira reported earlier", "its article", "our earlier article" (one person writes the site; it sounds ridiculous). A greeting is objective: "Wishes for a happy 2027 go out to every Times of Madeira reader." An earlier piece is a bold link on the fact itself: "The **[show lasts eight minutes](url)**." |
| Language    | **English, B2.** Everyday words, one idea per sentence, nothing over ~25 words. Translate everything, quotes included. |
| Length      | **Concise, no word cap.** Everything that serves the headline, nothing that does not: the facts that touch readers' money, home, health, daily life or safety. Typically 3-5 H2s. Side topics the source covers go under gaps in the report, not into the article. Under 300 words is fine for a small story. History features are the exception: about 800 words for the average reader, visual (public-domain images, a YouTube clip, a table and a chart), no minor names or details. |
| Headline    | One H1 = `title`, Title Case, active voice, **2-3 lines in a homepage card, never 4**. Names the reader's stake. See "The headline". |
| Lead        | The first 1-2 paragraphs give the news: who, what, where, when, and the reader's stake. No background first. |
| H2s         | **6-15 words**, Title Case, each with a **concrete data point** (figure, date, amount, count, place) and answering a different question. No figure repeated across H2s or from the H1. |
| Paragraphs  | **2-4 short sentences**, mostly 3-4; a one-liner only now and then. Each adds something new. |
| Bold        | In every paragraph the **1-4 most important consecutive words** (one run is the norm, two at most). Never a whole clause, never inside a quote. |
| Links       | **Every link bold**: `**[text](url)**`. Public figures with an English Wikipedia page linked on first mention (max three, checked with `check-wikipedia.mjs`). **1-3 inline links to existing Times of Madeira articles in every post** that add real context (the earlier decision, the rule, the place, the figure behind a claim), bold on the fact itself, each URL checked for 200 (find them with `grep -rl` over `articles/*.summary.md`). Evergreen links from `blog-summary/URLs.md` only where they help. Never link or name madeiraislandnews.com or madeira-weekly.com. |
| Sources     | **One line** at the very end, its own paragraph, bare domains as bold link text, commas between: `Source: **[dnoticias.pt](url)**` or `Sources: **[dnoticias.pt](url)**, **[jm-madeira.pt](url)**`. Never one paragraph per source. Research added for context (a law, an official page) goes on the same line. Call the outlet "dnoticias", never "DIÁRIO". |
| Allegations | "According to the charges", "prosecutors say", "allegedly". Never an accusation as fact; presumption of innocence where it fits. Attacks: lead with victims and damage, never with the target's link to the attacker's enemy. |
| People      | **They/them** or no pronoun unless the source shows gender ("o presidente" does not). Never name someone the source does not. |
| Times       | 24-hour clock: `08:00`, `16:27`. |
| Today       | The publication day is "today", "tonight", "this morning", **never its weekday** (headline, H2s, charts, social posts). Other days keep their weekday. |
| Euros       | `€14`, `€4.50`, `€2.5 million`: symbol in front, no space, everywhere. Inside quotes, the amount as the speaker said it. |
| Dashes      | Hyphen `-` only, **never an em or en dash**. |
| Author      | `author: Mat` in front matter only, **never "By Mat"** in the body. |
| Emoji       | None in the article, callouts included. |
| Description | 110-160 characters, factual, the second-most important fact (not the headline again), **about the same story as the headline**: a reader sees them together, so a side topic under the H1 reads as unrelated. |
| SEO keyword | `seo_keyword` in front matter: a primary keyword no other post uses; the best article on a topic owns the head term. |
| Tags        | **Exactly two existing tags** from the live list (`blog-writer/references/tags.md`), one subject, one angle or place. Never create one. Keep accents (`Câmara de Lobos`): the tag search is accent-sensitive. |
| Cover       | A library image you have **looked at**, picked with `find-media.mjs` (`/bs` "The cover image"), published with `--featured-url`. No exact match: the closest real photo of the subject (e.g. a firefighting helicopter for a wildfire), named in the report. Never an image that suggests the wrong culprit or place. |
| Image files | Every image we upload goes in as `.webp`, ideally under 100 KB (max 200 KB, convert with ffmpeg), via `node C:/Users/samad/.claude/skills/blog-writer/scripts/upload-media.mjs <file|url> "<what it shows>" [--blog ...] [--post-id ...]`, which names it `no-<meaningful-words>.webp` (**not public domain, and the name says so**). Never a hash name, no digits (Hyvor drops the hyphen before them). |
| Poll        | **Only when the user asks** ("survey", "poll"). Then read `references/poll.md`. Otherwise "Poll: none (not requested)" in the report. |
| Summary     | **Always.** A summary box directly under the H1. See "Summary box". |
| Related     | One evergreen Times of Madeira article as a card (two allowed without a poll), **inside the body**. See "Related article card". |
| Google box  | Once, above the second of **two text-only H2 sections in a row**. See "Preferred source box". |
| Comments    | Sometimes one closing question. See "Comment prompt". |

### Banned words

Never, in any form: boost, heading (incl. "heading to"), sparks, enhancing,
marks ("this marks..."), bolstered, equity, outpaces, soared, disparities,
propel, leveraging, reflecting, exacerbate, dampening, dearer (write "more
expensive"). The linter also catches em dashes, "By Mat", AI tells
("underscores", "pivotal", "robust"...) and Portuguese leftovers. Applies to
polls and social posts too.

## The headline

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
4. **Tension when the story has it** (a gap, a clash, a reversal, a race
   against time), reported, never asked in our voice. The article must then
   give the facts behind it.
5. **Madeira or the place in it**, key words in the first 4-5 words.
6. **Plain**: no acronyms readers do not know ("Nature Institute", not
   IFCN), no Portuguese words except names.
7. **2-3 lines in the cards, never 4**: 2 when it is strong enough to be
   short. About 40-63 characters, but word breaks decide, so measure.

**Professional:** every word backed by the article, no stronger claim than
the source ("Could" stays when the source says could); no hype words
(shocking, huge), exclamation marks, caps, emoji or teasers; allegations
attributed ("Police Say..."); neutral speech verbs (Says, Warns, not Slams);
no ranking words ("Tops", "First") unless the source calls it a ranking.

**Data releases** (DREM, INE, Pordata, Eurostat): statistics headlines run
7% below the norm on Facebook ("Madeira Sells 4.5% Fewer Homes" got 0.8%
clicks), because they copy the release's own framing. Name what the figure
means for the reader instead: their monthly payment, rent, wage, bill, trip
or town. Lead with the figure that touches them, not the headline total.

- **Only a figure the source states.** No self-made difference, sum or
  "x times" in the headline either: "€423 a month" (stated), never "€30 more
  a month" (€423 - €393, our arithmetic).
- **Their thing, not the institution's**: "mortgage payment", "rent",
  "pay", "your town", not "implicit interest rate", "transactions",
  "non-financial revenue".
- Still neutral and exact: the release's period stays clear in the article,
  and the headline never claims more than the figure shows.

| Release framing | Reader's stake |
| --------------- | -------------- |
| Implicit Mortgage Rate in Madeira Rises to 3.396% | Madeira Mortgage Payments Climb to €423 a Month |
| Madeira Sells 4.5% Fewer Homes, but Buyers Spend 5.3% More | Madeira Home Buyers Spend €221.7 Million Despite Fewer Sales |
| DREM Publishes 2025 Local Government Accounts | Porto Moniz Town Hall Takes €4,095 per Resident, Câmara de Lobos €746 |

**Picking it:** write **five** candidates from different angles (stake,
figure, conflict, change, quote), pick the best against the points above,
and measure the shortlist:

```bash
node C:/Users/samad/.claude/skills/bs2/scripts/headline-lines.cjs "Headline one" "Headline two"
```

It puts each headline in the narrowest live homepage card at four screen
widths and exits 1 above 3 lines. Give two runners-up in the report.

Approved rewrites:

| Weak | Strong |
| ---- | ------ |
| Seguro Signs Rules That Put the New Nationality Law Into Effect | Citizenship in Portugal Now Means 10 Years and a Language Test |
| New Porto Santo Ferry Waits Until Fresh EU Funding Arrives | Porto Santo's New Ferry Postponed as 800 Homes Come First |
| Northern Madeira Hotels Report Drop in Festive Demand | North Madeira Hotel Points to High Prices as Festive Guests Drop |
| PSD MP Says Air Fares Rose 12% and Disputes €79 Claim | Madeira Residents Still Pay Full Air Fare Up Front, PSD Says |
| Madeira Drops Grid Charge on Self-Made Renewable Power | Madeira Waives Grid Charge for 7 Years on Self-Made Green Power |
| Madeira Orders Socorridos Spill Clean-Up Before Sunday Rain | Race Against Rain to Dig Out Socorridos Fuel Spill (26 Dec, user's pick for "more drama") |
| Madeira Police Stations Could Close Within 3 Years | 150 Officers Missing: Madeira Police Stations at Risk of Closing (27 Dec, user's pick: a number people can picture + the dramatic outcome) |

## Quotes

Accurate translation, never invented, merged or smoothed. A paraphrase gets
no quotation marks; a garbled transcript is paraphrased.

**Pick by reader stake.** List every traceable quote and rank it by what it
tells readers they gain, pay, lose or must do. The quote block and the
social opener need that stake ("...around 240 people... in that space"
beat "we think we will start close to 50% occupied"). Weak organiser
estimates and PR lines stay out. No strong quote, no quote block: that is
fine, and the lint note can be ignored.

**Quote block format.** The speaker is the last line of the same
blockquote, after a bare `>` line; the theme sets it small under the quote.
No quotation marks around the block (the theme draws them). Several blocks
are fine.

```markdown
> If the fees are meant to fund conservation, how can this degradation be justified?
>
> **Enia Gouveia**, author of the post
```

**Strong quotes.** When planning, ask: is any quote **powerful or
controversial** (a sharp accusation, a blunt admission, a striking number,
a clash)? If yes:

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
  reply. A joint statement with others is paraphrased too.
- **Never prominent**: not in the headline, description, lead, an H2, a
  quote block, a chart title, bold, or the social posts.
- **No section of its own**: one or two sentences inside a section on the
  topic, only when it adds something other parties have not said.
- No labels in our voice beyond "far-right" where context is needed.

## Facts and figures

### Combining sources

The trail-fee article worked because it joined three reports into one view:
the opposition's questions, the government's trail plan and the PSD reply.
**Do this whenever the sources allow it.**

- **Look for more before writing**: other outlets (dnoticias, JM Madeira, RTP
  Madeira, Funchal Notícias, Lusa pickup, the government's press release)
  with the same event, the reply, extra figures or a video. News-scout
  groups them; otherwise search the outlets for the same or previous day.
- **One story, not a list of reports**: lead with the strongest news, each
  section answers a different question, overlapping facts told once.
- **Traceable**: note each fact's source in the plan. When outlets disagree
  (a count, a time, "1,000" vs "3,000 litres"), give both, attributed, or
  use the primary source, and say so in the report. Never merge quotes.
- **Only what adds**: skip outlets that only repeat the same press release.
  Older pieces are dated context, never today's news.
- **One data source per figure set**: never mix DREM sale prices with
  idealista asking prices, or two surveys, in one article.

### Our own figures: none

Only print figures a source states. **No derived totals, differences,
ratios, shares, "x times", households covered or real-terms maths**, not in
the text, tables, charts, summary tiles or social posts, not even labelled
as an estimate. Never add separately reported counts into a new total
(100 complaints + 200 complaints is not "300 complaints"). If a comparison
would help, find a source that states it, or leave it out and list it as a
gap.

### Context

**Explain, then say why it matters.** Every programme, fund, plan, law or
body gets a plain explanation on first mention ("PRR, the EU's post-Covid
recovery fund for housing and health projects"). A figure ("44% spent", "a
very serious offence") gets its consequence: the deadline, the penalty, what
is lost or delayed, what readers wait for. If the sources do not say,
research it (dnoticias/JM/RTP archive, official pages, the law itself), add
it with its source on the Sources line, and attribute contested claims
(government vs opposition).

- **Our context is not the source's claim.** When we add context (the
  weather that day, an earlier remark, a law's fine range), say plainly that
  the source does not link them; never word it as cause ("None of the
  sources links the weather to the fire").
- **Inflation**: real-terms comparisons use DREM's 12-month average, not the
  single month's year-on-year figure; say when the source did not give it.
- **Statistics articles** get one short "what it means" section (about 3
  short paragraphs): likely consequences for readers (slower services,
  hiring pressure, housing costs), worded "could" or "may", never as fact,
  with no headcounts we calculated. Its H2 still carries a source figure.
- **Weather forecasts** go by town: Funchal plus five towns including Porto
  Santo, from the IPMA aggregate API, not lowland/highland ranges.

### Fact-check pass

- Check every number, name, date, time and place against the source again,
  side by side.
- Every "X said / X reported" attribution matches who actually said it
  (an outlet's own figure is not the fire brigade's).
- No "usually", "unusually", "a record" or "the first time" unless the
  source says so. Keep the source's terms ("estimated economic impact" is
  not revenue; "damping down" is not "extinguished").
- Every later statement still holds after you added a later source ("no
  official figures yet" is wrong once a later report gives them).
- A source that contradicts itself (a wrong weekday, two counts): use the
  version that fits the data, say so in the report.
- Context the user asks for comes from the primary document or Wikipedia,
  with the page or section known.

## Page elements

### Callouts

- **Why it matters**: when a figure or term needs context to judge it,
  one short bare `:::callout` (no emoji; the site adds its own icon) right
  under that paragraph: `**Why it matters**:` then 1-2 sentences, what the
  thing is and what the figure means. Several terms in one section share one
  callout, never two boxes in a row.
- **Core subject explainer**: whenever the story turns on anything the
  average reader may not really know, of any kind (an illness, a weather
  event, a law or tax, an institution, a scheme, a tradition or festival, a
  historical period, a sport, a technology, a place, a job title...), put one
  bare `:::callout` right after the lead paragraphs, before the first H2:
  `**What <it> is**:` then at most 40 words with what the reader needs to
  follow the story. Pick the questions the subject calls for: what it is,
  how it works or happens, who it affects, what follows from it, how serious
  it is (cholera: how you catch it, how it develops, how deadly). Take the
  facts from an authority (WHO, IPMA, the official body, the law) and add it
  to the Sources line. Skip it only when the subject is everyday knowledge.
  If the "Why it matters" box would sit in the same spot, this one replaces
  it.
  Never for a Madeira place (a municipality, town, parish or beach): no
  "What Santa Cruz is" box, it reads awkwardly. Weave a few words into the
  lead instead, e.g. "across Madeira's second most populous municipality,
  which runs along the east coast from Caniço to Santa Cruz town".
- **Price data**: every article on home prices, price rises or rents gets
  an Info callout under the first paragraph with price figures:
  `**Info**: Data relies on DREM, which counts what buyers really paid,
  based on tax data. Property portals count what sellers ask in their ads,
  so their figures can differ a lot.` Adapt only the source and measure:
  INE (same tax data as DREM); rents from DREM/INE = new lease contracts;
  idealista or another portal = "Data relies on idealista, which counts what
  sellers ask in their ads. DREM and INE count what buyers really paid,
  based on tax data, so their figures can differ a lot."
- Otherwise at most one `:::callout` from `did-you-know.md`, only if it
  truly fits.

### Charts and tables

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
- **No accent stripes**: no box, chip or card gets a coloured bar on one
  edge (red left border, inset shadow, green/red top border). Neutral 1px
  border, soft tint or coloured text instead; stripes look AI-made.
- **Tables** only for mixed figures with no shared unit or text cells, one
  or two per article at most, text at full body size.

```bash
node C:/Users/samad/.claude/skills/bs2/scripts/make-chart.mjs <scratchpad>/charts.json
node C:/Users/samad/.claude/skills/bs2/scripts/make-table.mjs <scratchpad>/tables.json
```

Both document their spec at the top and print `:::html` fences (no
JavaScript, dark mode, built for a 390px phone). Every chart is checked on
the phone after publishing (`check-page.cjs` saves one screenshot per
chart): no clipped or overlapping labels.

### Summary box

Every article gets one. Readers open it with the red **Summary** button the
theme adds to the share row under the headline; in the body it stays
hidden. Write it **after** the article, from the article only.

- **Points**: 3-5, one sentence each (max ~25 words), the whole story in
  order of importance: the news, the key details, what happens next. Writing
  rules apply; bold the 1-3 key words per point.
- **Numbers**: 2 or 3 figures that carry the story, each with a short label
  (max ~5 words). The value fits a tile: 8 characters at most (`30 m`,
  `€1.8m`, `2027`, `+3.4%`). Only figures from the article, none derived.
  **No real numbers, no tiles**: leave `numbers` out. Never pad with a weak
  number to reach three.

```bash
node C:/Users/samad/.claude/skills/bs2/scripts/make-summary.mjs <scratchpad>/summary.json
```

Paste the printed `:::html` fence right after the H1.

### Questions and answers

Decide this yourself for every article; never ask the user. Add the block
when the story **stays true for months** and readers will keep searching
it: a new rule, law, fee system, grant scheme or service; a place, trail,
building, dish or tradition; how something works or who it affects; history.
Skip it for one-off news: incidents, accidents, fires, storms, court
updates, crimes, strikes, cancellations, events, obituaries, weather,
monthly statistics, political rows.

**The test**: write the questions first. Keep one only if a reader could
search it in six months and the article's answer would still be right.
**At least 3 survive, add the block; fewer, skip it.** A question that just
restates the headline does not count.

- 3-5 questions in the words people search ("Who can apply for PRIME-RAM?",
  "What is the PRR?", "Can tourists walk the Caldeirão Verde levada?").
  Use the page's Search Console queries when it already has some.
- Answers from the article only, 1-3 sentences, each one understandable on
  its own (name the place, scheme or thing). Writing rules apply.
- Timeless only: no prices, fees, amounts, dates, deadlines, timetables,
  opening hours, "this year", current officeholders or counts that change.
  In a news story those stay in the body; the block takes the stable part
  (what it is, who it covers, where it applies, how it works).

```bash
node C:/Users/samad/.claude/skills/bs2/scripts/make-faq.mjs <scratchpad>/faq.json
```

Paste the printed `:::html` fence after the last paragraph (and the comment
prompt), directly above the Sources line. Say in the report whether it was
added, or which type of story made you skip it.

### Related article card

One article that genuinely relates (the follow-up, the policy, the place or
person), **still true today**: a lasting change, statistics, a guide, a rule
that still applies (e.g. the closed-trails page for a fire below a levada).
Never a past one-off (a cancellation, storm, incident, strike, ended
closure, past event, or an announcement whose date is gone). An earlier
article on the same incident goes in as an inline bold link, not a card. No
fitting match, no card, and say so in the report.

Find candidates with `grep -rl` over `articles/*.summary.md` or
`blog-summary/URLs.md`, then build the card **from the live page**:

```bash
node C:/Users/samad/.claude/skills/bs2/scripts/make-related.mjs https://www.timesofmadeira.com/<slug>
```

**Placement**: directly under the paragraph that raises its topic, so it
reads as "more on this". Two cards: one per half, never back to back. Never
after the source line, and at the end only if nothing in the body relates.

### Preferred source box

Walk the H2 sections in order. A section is text-only when it has no chart,
table, embed, video, related card, poll, callout or image (quotes and lists
count as text). At the **first two text-only sections in a row**, paste the
box after the first one's last paragraph, directly above the second H2.
**At most one** per article; no such run, no box:

```bash
cat C:/Users/samad/.claude/skills/bs2/references/google-box.html
```

Paste it unchanged. The linter warns when one is due and errors on a
second. Say in the report above which H2 it went.

### Comment prompt

Only when the story has a real fork readers can take a side on, or an
experience they plausibly share ("Did you see the flames...?"). Skip it for
routine reporting (court updates, statistics releases, obituaries, process
stories) or when it would restate the headline. **One sentence** (the
linter only accepts a single sentence) as the last paragraph before the
Sources line, specific to the article, worded fresh, not bold, no emoji.
Never the poll's question. Note the decision in the report.

### Videos and embeds

Find the source's videos, Instagram posts and charts with
`node C:/Users/samad/.claude/skills/bs2/scripts/find-embeds.cjs "<url>"`.
Details and fences: `references/embeds.md`.

- **A source video always goes in as a playable `<video>`** (never the
  broadcaster's iframe, never just a link). The script prints the MP4 and a
  ready fence (for RTP it turns the HLS stream into the `cdn-ondemand.rtp.pt`
  file). Fill in the title and broadcaster. Put it after the lead, before
  the first H2, unless the clip shows one section; one sentence before it
  says what it shows. Only an MP4 answering `200`/`206` with `video/...`;
  an HLS-only video is a gap in the report.
- **Transcribe every source video** and use the transcript as a source
  (RTP pages often carry almost no text): `references/embeds.md`
  "Transcribing".
- Datawrapper and YouTube iframes go in a `:::html` fence as they are.
- **Facebook videos and reels** the user sends: look at the thumbnail first
  (og:image), then embed with the `plugins/video.php` fence in
  `references/embeds.md`. Credit the poster under it; describe only what
  the clip shows, never a place or time no source confirms.

**Look for a YouTube video** when the sources bring none (WebSearch
`site:youtube.com` with names, places and dates, in Portuguese and English).
Most worth it for history, nature, places and people; daily news rarely has
one.

- **Only a real fit**: the same event, place or person, from a credible
  channel (broadcasters, official bodies, museums, known documentary
  makers). Nothing loosely related, no footage of another event (a "Fire
  near Arco" clip turned out to be Idaho, 2021).
- **Check each candidate** with
  `node C:/Users/samad/.claude/skills/bs2/scripts/check-youtube.cjs <url> [...]`:
  it drops videos that are gone or not embeddable and prints title,
  channel, date and the ready fence.
- **At most one**, under the section it shows. Name what it shows in the
  sentence before it. Report it, or "YouTube: none fitting".

## Reading sources

| Source | How |
| ------ | --- |
| Normal page | `node C:/Users/samad/.claude/skills/blog-writer/scripts/fetch-source.mjs "<url>" --out articles/<slug>.source.txt` |
| JavaScript page (jm-madeira.pt, idealista; <180 words extracted) | `node C:/Users/samad/.claude/skills/bs2/scripts/fetch-rendered.cjs "<url>"`. jm-madeira.pt resets IPv6: set `NODE_OPTIONS=--dns-result-order=ipv4first`, `curl -4`. |
| RTP Madeira (fetch gives ~6 words) | WordPress API: `curl -s4 "https://madeira.rtp.pt/wp-json/wp/v2/posts?slug=<slug>&_fields=date,link,title,content"`; `?search=<words>&after=<ISO date>` finds related pieces. Then transcribe its video. |
| Funchal Notícias | Same WordPress API on `https://funchalnoticias.net/wp-json/wp/v2/posts?search=...` |
| Google News link | Cannot be resolved (consent wall). Find the outlet's own URL: its API, day archive or a site search. |
| EU press release | `https://ec.europa.eu/commission/presscorner/api/documents?reference=IP/25/856&language=en`, field `docuLanguageResource.htmlContent` |
| PDF | `node C:/Users/samad/.claude/skills/bs2/scripts/pdf-text.mjs <file.pdf> <out.txt>`; text tagged `[p1]`... for page citations. |
| Screenshot / dashboard | Read it carefully; note the period and the comparison base. |
| Pasted text | The source. Still put the article URL in `source_url` and the source line. |
| madeiraislandnews.com, madeira-weekly.com | **Tips, never sources.** Read only to find the original story; never take facts, quotes or figures from them, never link or name them. |

## Publish and verify

**Before publishing**, this must print nothing (self-citing, see Voice):

```bash
grep -n -i -E "times of madeira (reported|said|wrote|has reported|wishes|thanks|brings|does|is bringing)|as reported (earlier|before)|our (earlier|previous) article|in its article" articles/<slug>.summary.md
```

**Before live**, check on `times-of-madeira` that both tags exist and the
slug is free (base path `https://blogs.hyvor.com/api/console/v0/blog/<blog>`,
header `X-API-KEY`; **never print the key**):

```bash
K=$(cat ~/.hyvor/console-key-prod); B=https://blogs.hyvor.com/api/console/v0/blog/times-of-madeira
curl -s -H "X-API-KEY: $K" "$B/tags?search=<Tag>" | grep -o '"name":"[^"]*"'
curl -s -H "X-API-KEY: $K" "$B/posts?search=<words>" | grep -o '"slug":"[^"]*"'
```

**Publish** dev, then live:

```bash
node C:/Users/samad/.claude/skills/blog-writer/scripts/publish.mjs articles/<slug>.summary.md --featured-url <cover_url>
HYVOR_CONSOLE_KEY=$(cat ~/.hyvor/console-key-prod) node C:/Users/samad/.claude/skills/blog-writer/scripts/publish.mjs articles/<slug>.summary.md --blog times-of-madeira --featured-url <cover_url>
```

A Hyvor 522 is usually temporary: retry once. Any poll must be live first.

**Verify both pages**: HTTP 200, H2 count, cover, no "By Mat", Sources line,
summary box (`tom-sum`), poll div and `<video` if any (its MP4 still answers
`206 video/mp4`). Then look at the page the way a reader does:

```bash
node C:/Users/samad/.claude/skills/bs2/scripts/check-page.cjs <live url> <scratchpad>/check
```

It exits 1 unless mobile `scrollWidth` is 390 and saves `mob-full.png`
(the whole article on a phone) plus one `mob-block-N.png` per chart, table,
video and iframe. **Open and look at them**: clipped labels, a broken embed,
a card in the wrong place. The cookie banner over the lower part is normal.

**Translate to German** once the live English article is verified. It
creates and publishes the German version (`/de/<german-slug>`) with Claude
Sonnet 5.5 through the Claude Code CLI; nothing to write by hand:

```bash
node C:/Users/samad/.claude/skills/blog-writer/scripts/translate.mjs <live post id> --blog times-of-madeira
```

It prints the German title and URL: check that URL answers 200. Only the
live blog gets German (dev is skipped). If it stops with "the German version
was edited in Hyvor", tell the user; `--force` only when they say so.
If the article has a poll, the script also writes the poll in German (du
form) into `worker/src/polls.json` and deploys the Worker; commit and push
`worker/src/polls.json` with the rest. German pages then show the German
question; votes from both languages count towards one result.

**Tag** the live article for the performance stats, topics from
`tourism flights ferry housing money health transport nature politics
weather statistics safety jobs culture events business sport world` and one
angle (`practical` a rule/price/closure/guide readers act on, `warning` an
alert, `drama` an incident as it happened, `data` led by a figure, `clash` a
dispute, `policy` a decision or plan, `story` feature or history,
`business` a company or opening):

```bash
node C:/Users/samad/.claude/skills/news-scout/scripts/performance.mjs --tag <live url> --topics nature,safety --angle drama
```

From `/news-scout`, also mark the story so it never comes back:
`node C:/Users/samad/.claude/skills/news-scout/scripts/news-scout.mjs --mark yes "<primary source url>" --title "<headline>"`.

**A post that is already published** is a different procedure: the user
edits in Hyvor, so pull it first with `pull-post.mjs`, change only what was
asked, republish dev and live with their post ids, then run `translate.mjs
<live post id> --blog times-of-madeira` so the German version follows. Read
`C:/Users/samad/.claude/skills/blog-writer/references/editing-published-post.md`
first. A pulled `:::callout 💡` is the theme's icon: write it back as bare
`:::callout`. Never `--force` on your own.

## Report

1. Published on both blogs and verified (one line).
2. The **headline** plus two runners-up, the **live URL**, the **German
   URL** and the **dev URL**, with post ids.
3. The **sections**: the H2s, numbered.
4. The **setup**: sources and dates, tags, cover (and why, if not an exact
   match), decisions (allegation wording, pronouns, translated terms),
   charts (type) and tables, embeds, related card, Google box, comment
   prompt (added or skipped, why), questions and answers (added or skipped,
   why), summary tiles (or "no tiles"), stats tags.
5. The **gaps**: what the sources do not give, contradictions between
   outlets, side topics left out, quotes or callouts left out and why.
6. The **poll** as plain text (id, new or reused, question, answers), or
   "Poll: none (not requested)".
7. The **social posts** (below) and the **best time to post** from the
   playbook.

### Social posts

Plain text, never in a code block (terminal padding breaks pasting).
Neutral, banned words excluded, all facts from the article. The goal is
**link clicks with enough reach**: show the scene or the stake and leave a
reason to click; keep the full answer (the list, the outcome, what it costs
you) for the article. Posts that tell the whole story get reach and
comments but few clicks.

The defaults below follow the playbook's strong findings (December 2026:
quote openings -15%, "Read more" lines -15%, hashtags -5%, late evening
+15%). Re-read the playbook each session; a new strong finding wins, say
which in one line.

- **Facebook, focused alert format** (the default):
  1. A headline in **sans-serif bold Unicode** (𝗹𝗶𝗸𝗲 𝘁𝗵𝗶𝘀) with one emoji.
  2. One short paragraph: what happened and what is at stake for the
     reader, with the places and status in bold Unicode.
  3. One side fact on its own line, with one emoji.
  4. The bare live link last.

  No "Read more", no hashtags, no side story.
- **Name the stake, keep the detail** (Facebook and X): the post names
  what is at stake (your rent, your flight, a fine, a closed road) but
  keeps the key detail for the article: who exactly is affected, when, how
  much. "Who qualifies and how much you get" beats printing the €3,000 and
  the income limit. Hold a detail back only when the source really has it
  and the article answers it; if the source gives no figure or date, don't
  hint at one. When the detail is the news itself (a warning level, a death
  toll), say it plainly.
- **Twitter/X**: under 280 characters (a link counts 23), 2-3 emojis, key
  terms in bold Unicode, live link, `#Madeira` plus one more hashtag.
- **Quotes** open a post only when the quote itself is the news and carries
  a reader stake. Trim only with "...", and start every quoted line with
  💬: `💬 "Quote..." - Name, role`.
- **A money gap, question or clash** may use the trail-fee format, which
  wins comments and shares rather than clicks: a named question quote; "X
  did the maths" with 2-3 bold figures **the source states**; a second
  short quote naming the gap; one line on what comes next for the reader;
  one emoji per line.
- **Chega** never appears in a social post.

## Hard rules

- Nothing invented, no figures of our own; unsure means leave it out and
  list it as a gap. Quotes only from the source, location known.
  Allegations as allegations. Tip sites are never sources.
- Headline from five candidates, the reader's stake, 2-3 card lines.
- Concise: only what serves the headline.
- No banned words, no em dashes, no emoji in the article, no "By Mat", no
  we/our/I, every link bold, one Sources line.
- Two existing tags, a cover you have looked at, a unique `seo_keyword`.
- A summary box under the H1 in every article. A questions and answers
  block when the story stays true for months (3+ timeless questions).
- No poll unless asked. One related card with a poll, up to two without.
- Lint with `--long`; publish nothing with errors. Dev first, then live,
  verify both, look at the phone screenshots.
- Pull a published post before changing it; the user's Hyvor edits win.
- Never print or commit the prod key.
