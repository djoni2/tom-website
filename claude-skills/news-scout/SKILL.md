---
name: news-scout
description: Find today's most important Madeira news for Times of Madeira - fetch dnoticias.pt, JM Madeira, RTP Madeira, Antena 1 Madeira and Google News, rank stories by popularity (most-read lists, reader comments, how many outlets carry it) and fit with our readers, and suggest a short numbered list the user approves with yes/no; approved items go to /bs2 or /bs. Use when the user types /news-scout, asks "what's in the news", "find me news", "suggest articles/topics", or wants news suggestions instead of looking them up manually.
---

# news-scout

Output: a short numbered list of story suggestions. The user answers yes/no
per item; approved items are written with `/bs2` (or `/bs`). This skill
writes nothing itself.

## Steps

1. From the website repo, run:
   ```bash
   node C:/Users/samad/.claude/skills/news-scout/scripts/news-scout.mjs --json --hours 36
   ```
   (`--hours 60` on a Monday or after a break.) It fetches:
   - **dnoticias.pt**: full day archives, RSS, the "Mais Lidas" list, and the
     comment count of every article (public API `comentarios.dnoticias.pt`).
   - **JM Madeira**: section RSS feeds (Início, Região, Ocorrências, Economia,
     Cultura, Nacional) and the "Mais Lidas" list.
   - **RTP Madeira**: WordPress API. Pieces marked "(áudio)" are **Antena 1
     Madeira** and are labelled so.
   - **Google News** "Madeira" (Portuguese, 2 days) and "Madeira island"
     (English, 3 days): other outlets, national pickup, English press.
   - **DREM** (estatistica.madeira.gov.pt): the regional statistics office's
     latest releases (prices, tourism, housing, health, energy...), kept for
     7 days, flagged `official-statistics`. The release itself is the best
     primary source for /bs2; the press articles on it are secondary.
   - **Pordata** (pordata.pt/imprensa): national press releases, kept for 14
     days. Only ones with Madeira data count as `official-statistics`; the
     rest are flagged `national-statistics` and only fit with a Madeira angle.
   - **Tips, never sources:** **Madeira Island News** (madeiraislandnews.com,
     with each post's view count) and **Madeira Weekly** (madeira-weekly.com),
     via their WordPress APIs. They show what English-speaking residents
     are talking about and reading. **Never use them as a source, never link
     to them, never pass their URLs to /bs2 or /bs, never name them in an
     article or post.** Their items go into each story's `tips` and the
     top-level `tips` list (most-viewed first, with `tipViewsMedian`), never
     into `links`.

   It groups the same story across outlets, drops anything already in
   `articles/` (source URLs) or marked in `seen.json`, and gives each story
   a popularity `score` with its signals: outlets, comments, most-read rank,
   national/English pickup, video/audio, paywall, accident flags. It also
   returns `ourRecentTitles` (the live blog's latest posts).

   **Our own readers** also count: `scripts/performance.mjs` scores each
   topic (tourism, flights, housing, money, ...) by how our articles on it
   did. The goal the editor set: **Facebook posts with a high click rate,
   provided their reach is high enough** (link clicks / reach, synced hourly
   from the Page into D1 by the tom-rotate worker). Reading depth on the site
   (read to end, active time) and poll votes count less. A story on a topic
   above our norm gets up to +5, below it up to -3, shown as
   `readers: tourism x1.22`. Cached in `performance.json` for 6 hours.

   **Read the playbook first**, every run:
   `node scripts/performance.mjs --playbook`. Its "Write more of" lists
   the topics and **angles** (drama, practical, data, clash, ...) that beat
   our norm. The score only knows topics, so judge the angle yourself: a
   story that fits a **strong** angle moves up, and say so in its line
   (`readers: drama angle +30%`). Clash and quote-led stories bring reach
   and comments but few clicks; suggest them for their news value, not as
   traffic. News value still comes first.

   **Use the tips list** to see what is going on and what readers care about:
   - Most of them are translated dnoticias/JM/RTP stories, and their English
     titles rarely group with the Portuguese ones. Match them **by meaning**
     to the stories. A topic whose tip is well above `tipViewsMedian` is a
     strong reader-interest signal; say so in its line
     (`readers: MIN 777 views, ~2x median`). Views keep growing for days,
     so compare tips of a similar age.
   - A tip with no matching story (`tip-only`, or not in `stories` at all):
     find the original yourself. Search dnoticias, JM, RTP Madeira, the
     official source (government, câmara, DREM, IPMA...) or Google News,
     and suggest it only with those links. If no primary source turns up,
     leave it out. Never suggest a story with only a tip behind it.
   - You may read a tip (fetch-source.mjs) to understand the story and find
     its original, never to take facts, quotes or figures from it.

   If a source fails (listed in `errors`), say so in one line and go on.

2. **Judge every story yourself; the score is only the popularity half.**
   Rank by popularity *and* fit with our readers: English-speaking
   residents, expats, property owners and visitors.

   A DREM release is a strong fit by itself (figures, lasting, chartable);
   suggest it even without press pickup, and pass the DREM URL first.

   Strong fit: tourism and visitor numbers, flights, airlines, ferries,
   cruise ships, airport; housing, rents, property, cost of living, prices,
   taxes and fees (tourist tax), wages; new rules, bans, closures, roadworks,
   promenades, levadas and trails; weather warnings, storms, fires, water;
   health service; nature, whales, sea life, environment; regional
   statistics; big investments and public works; crime that affects public
   safety; awards and rankings for Madeira; culture and events with lasting
   interest.

   **Leave out:**
   - **Accidents of individual people** (falls, crashes, someone injured,
     rescued, missing) **unless someone died.** `accident-no-death` flags
     need checking, since the flag is keyword-based: an accident *statistic*
     ("fires up 30%") is fine.
   - Sport (incl. Marítimo, Nacional, Ronaldo), lottery results, obituaries
     and funerals, opinion and columns, horoscopes.
   - National or world news with no Madeira angle (EU politics, Venezuela,
     Serbia...).
   - Party sniping and statements with no decision behind them. A decision,
     vote, budget or new law is fine.
   - Stories where **Chega** is the only or main actor, unless a real
     decision depends on its vote (see /bs2 "Chega").
   - Past one-off events and announcements that will be old news by
     publication.
   - Anything that duplicates `ourRecentTitles` (they are English, so match
     by meaning). If ours covered it but the story has moved on
     substantially, suggest it as a follow-up and say so.
   - Paid (`premium`) dnoticias pieces only if another outlet carries the
     same story, so /bs2 has readable text.

   When in doubt about the content, read the article
   (`node C:/Users/samad/.claude/skills/blog-writer/scripts/fetch-source.mjs <url>`)
   before suggesting it. Never guess what a story says from its headline.

   **Planned follow-ups:** read `C:/Users/samad/.claude/skills/news-scout/follow-ups.md`. Any item whose "From" date has passed goes into the list as a suggestion marked *follow-up*, after a quick search for fresh sources (it does not need to be in today's scrape). Delete the item there once it is published or the user drops it.

3. **Show 5 to 10 suggestions**, best first, plain text, no code fences:

   **1. English headline**, *suggest /bs2*
   One sentence: what happened and why our readers care.
   Signals: 3 outlets · 42 comments · dnoticias most-read #2 · on LUSA · MIN 777 views
   Links: dnoticias · JM · RTP Madeira (as bold markdown links to the direct
   articles, not Google News redirect links where a direct one exists;
   never Madeira Island News or Madeira Weekly)

   Suggest **/bs2** for stories with substance (figures, decisions,
   several sources, a lasting change) and **/bs** for short news. End with
   one line of what you dropped and why (e.g. "Skipped: 4 sport, 2 accidents
   without deaths, 3 world news"), then ask for a yes/no.

4. **On the reply** ("yes 1, 3, 4", "2 as bs", "no"):
   - Run `/bs2` (or `/bs`) for each yes, one after another, using the links
     of that story (several outlets → pass all of them as sources). Follow
     those skills exactly; their rules and the user's memory rules apply.
   - After each article is published, mark it:
     `node .../news-scout.mjs --mark yes "<primary source url>" --title "<headline>"`
   - Mark every item the user said no to with `--mark no` so it never comes
     back. Items without an answer are not marked.

## Notes

- Facebook and Instagram reactions need a login and are not read. dnoticias
  comments are the reader-feedback signal. If the user wants Facebook
  counts, they can be read via Claude in Chrome in their logged-in browser.
- JM sometimes drops connections; the script retries 4 times.
- `seen.json` sits next to this file. Backup copy of this skill:
  `claude-skills/news-scout/` in the website repo, keep it identical.
