#!/usr/bin/env node
// Mechanical style gate for a Times of Madeira summary post.
//   node lint-summary.mjs <draft.summary.md> [--allow word] [--json] [--long]
//
// --long lints a full /bs2 article instead of a summary: no length cap, H2s of
// 6-15 words that each carry a figure not repeated in another heading, several
// quotes allowed, no callout required, every link bold, and exactly one
// tom-poll div before the first H2 plus one related-article card. It also
// enforces the house rules from user feedback: related cards inside the body
// (never after Source, never back to back), Chega never prominent, table text
// at 1em, no quote marks around quote blocks, and mostly 3-4 sentence paragraphs.
//
// Errors must be fixed before publishing. Warnings need a judgement call.
// It cannot check facts or a translation - only reading the sources beside the
// summary does that.
//
// Front matter parsing is shared with the blog-writer skill, which also owns
// the fetcher and the publisher this skill calls.
import { parseDraft } from '../../blog-writer/scripts/lib-article.mjs';

const args = process.argv.slice(2);
let file = null;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--allow') { i++; continue; }
  if (args[i].startsWith('--')) continue;
  file = args[i];
  break;
}
const asJson = args.includes('--json');
const long = args.includes('--long');
const form = long ? 'an article' : 'a summary';
const allow = new Set(
  args.flatMap((a, i) => (a === '--allow' ? [String(args[i + 1] || '').toLowerCase()] : []))
);

if (!file) {
  console.error('usage: node lint-summary.mjs <draft.summary.md> [--allow word] [--json] [--long]');
  process.exit(2);
}

// Covers come from the blog's own media library, which the theme renders as a
// wide band above the headline. This one is the fallback when nothing fits.
const MEDIA_PREFIX = 'https://www.timesofmadeira.com/media/';
const PANORAMA = `${MEDIA_PREFIX}housing-crisis-shock-policy.webp`;

// Same banned list as the long form, with the plain replacement to reach for.
const BANNED = [
  [/\bboost(s|ed|ing)?\b/gi, 'increase / raise / help'],
  [/\bhead(ing|ings|ed)\b/gi, 'go to / lead / title'],
  [/\bspark(s|ed|ing)?\b/gi, 'start / cause / set off'],
  [/\benhanc(e|es|ed|ing|ement|ements)\b/gi, 'improve'],
  [/\bmark(s|ed|ing)\b/gi, 'is / shows / records'],
  [/\bbolster(s|ed|ing)?\b/gi, 'strengthen / support'],
  [/\bequit(y|ies)\b/gi, 'fairness / equal treatment'],
  [/\boutpac(e|es|ed|ing)\b/gi, 'grow faster than'],
  [/\bsoar(s|ed|ing)?\b/gi, 'rise sharply / increase'],
  [/\bdisparit(y|ies)\b/gi, 'gap / difference'],
  [/\bpropel(s|led|ling)?\b/gi, 'push / drive'],
  [/\bleverag(e|es|ed|ing)\b/gi, 'use'],
  [/\breflect(s|ed|ing)?\b/gi, 'show / match / is in line with'],
  [/\bexacerbat(e|es|ed|ing)\b/gi, 'make worse'],
  [/\bdampen(s|ed|ing)?\b/gi, 'reduce / weaken'],
  [/\bmarks a shift\b/gi, 'is a change'],
];

const AI_TELLS = [
  /\bin conclusion\b/gi,
  /\bin summary\b/gi,
  /\bit(?:'s| is) worth noting\b/gi,
  /\bdelve[sd]?\b/gi,
  /\ba testament to\b/gi,
  /\bthe (?:political |economic |media )?landscape\b/gi,
  /\btapestry\b/gi,
  /\bunderscor(?:e|es|ed|ing)\b/gi,
  /\bpivotal\b/gi,
  /\bcrucial\b/gi,
  /\bgame[- ]chang(?:er|ing)\b/gi,
  /\brobust\b/gi,
  /\bmyriad\b/gi,
  /\bfurthermore\b/gi,
  /\bmoreover\b/gi,
];

const errors = [];
const warnings = [];
const notes = [];

const { meta, body, hasFrontMatter, offset } = parseDraft(file);
const lines = body.split('\n');
// +offset so reported lines match the file on disk, front matter included.
const lineOf = (index) => body.slice(0, Math.max(0, index)).split('\n').length + offset;

// --- front matter -----------------------------------------------------------
if (!hasFrontMatter) {
  errors.push({ line: 1, rule: 'front-matter', msg: 'draft has no YAML front matter' });
}
for (const key of ['title', 'description', 'cover_url']) {
  if (!meta[key]) errors.push({ line: 1, rule: 'front-matter', msg: `front matter is missing "${key}"` });
}
if (!meta.source_url && !meta.source_urls) {
  errors.push({ line: 1, rule: 'front-matter', msg: 'front matter is missing "source_url" (or "source_urls")' });
}
if (meta.cover_url && !meta.cover_url.startsWith(MEDIA_PREFIX)) {
  errors.push({ line: 1, rule: 'cover', msg: `cover_url must be an image already in the blog's library (${MEDIA_PREFIX}...), found ${meta.cover_url}` });
}
if (meta.cover_url === PANORAMA) {
  notes.push({ line: 1, rule: 'cover', msg: 'using the house panorama - correct only if no library image fitted the story; say so when reporting back' });
}
if (meta.cover_url && /\/[0-9a-f]{32}\.[a-z]+$/i.test(meta.cover_url)) {
  warnings.push({ line: 1, rule: 'cover', msg: 'that is a hash-named upload, not an editorial image - pick one by name with find-media.mjs' });
}
if (meta.description && meta.description.length > 350) {
  errors.push({ line: 1, rule: 'description', msg: `description is ${meta.description.length} chars, the API limit is 350` });
}
if (meta.description && (meta.description.length < 80 || meta.description.length > 170)) {
  warnings.push({ line: 1, rule: 'description', msg: `description is ${meta.description.length} chars; 110-160 reads best in search results` });
}
if (meta.title && meta.title.length > 70) {
  warnings.push({ line: 1, rule: 'title', msg: `title is ${meta.title.length} chars; search results cut off near 60-70` });
}

// Exactly two tags, both from the blog's existing taxonomy, never invented.
const tagList = Array.isArray(meta.tags) ? meta.tags : meta.tags ? [meta.tags] : [];
if (tagList.length !== 2) {
  errors.push({ line: 1, rule: 'tags', msg: `${tagList.length} tags in front matter, the rule is exactly 2 - see blog-writer/references/tags.md` });
}
if (new Set(tagList.map((t) => t.toLowerCase())).size !== tagList.length) {
  errors.push({ line: 1, rule: 'tags', msg: 'the two tags must be different from each other' });
}

// --- banned words, dashes, times, emoji -------------------------------------
// `:::html` and `:::node` fences hold tables, embeds, the poll and the related
// card. They are not prose, so the word rules scan a copy with those lines
// blanked out (same line count, so reported line numbers still match).
const masked = (() => {
  let inFence = false;
  return lines.map((l) => {
    const t = l.trim();
    if (/^:::\s*(html|node)\b/i.test(t)) { inFence = true; return ''; }
    if (inFence) { if (t === ':::') inFence = false; return ''; }
    // Link targets are URLs, not prose ("...-1050-euros-para-2027"): blank them.
    return l.replace(/\]\(([^)\s]+)\)/g, (m, url) => `](${' '.repeat(url.length)})`);
  }).join('\n');
})();

for (const [re, better] of BANNED) {
  for (const m of masked.matchAll(re)) {
    if (allow.has(m[0].toLowerCase())) continue;
    errors.push({ line: lineOf(m.index), rule: 'banned-word', msg: `"${m[0]}" is on the banned list - use ${better}` });
  }
}
for (const m of masked.matchAll(/[—–]/g)) {
  errors.push({ line: lineOf(m.index), rule: 'dash', msg: 'em/en dash found - write a plain hyphen "-" instead' });
}
for (const m of masked.matchAll(/\b\d{1,2}(?::\d{2})?\s?(?:a\.?m\.?|p\.?m\.?)\b/gi)) {
  errors.push({ line: lineOf(m.index), rule: 'time-format', msg: `"${m[0].trim()}" - use 24-hour European time (08:00, 20:00)` });
}
// Euro amounts take the symbol in front, English style: €14, €2.5 million.
// Quotes are written as in the original: skip quote blocks and text inside "...".
const inQuote = (i) => {
  const start = masked.lastIndexOf('\n', i - 1) + 1;
  const before = masked.slice(start, i);
  return /^\s*>/.test(before) || (before.match(/"/g) || []).length % 2 === 1;
};
for (const m of masked.matchAll(/\b\d[\d.,]*(?:\s(?:thousand|million|billion))?[\s-](?:euros?|EUR)\b/gi)) {
  if (inQuote(m.index)) continue;
  errors.push({ line: lineOf(m.index), rule: 'euro', msg: `"${m[0]}" - write the amount with the symbol in front: €14, €2.5 million` });
}
for (const m of masked.matchAll(/\d\s?€/g)) {
  if (inQuote(m.index)) continue;
  errors.push({ line: lineOf(m.index), rule: 'euro', msg: `"${m[0]}" - the € sign goes before the number in English: €14` });
}
// No emoji at all, the callout fence included.
for (const m of masked.matchAll(/\p{Extended_Pictographic}/gu)) {
  errors.push({ line: lineOf(m.index), rule: 'emoji', msg: `emoji "${m[0]}" - the post carries none, not even in a callout` });
}
// Same-day references read "today" (or "tonight", "this morning"): the post
// goes out today, and a bare weekday sounds like some other day. Madeira time.
const todayName = new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'Atlantic/Madeira' }).format(new Date());
for (const m of masked.matchAll(new RegExp(`\\b${todayName}s?\\b`, 'g'))) {
  if (inQuote(m.index)) continue;
  warnings.push({ line: lineOf(m.index), rule: 'today', msg: `"${m[0]}" - today is ${todayName}: write "today" / "tonight" / "this morning", unless it means a different ${todayName}` });
}
for (const key of ['title', 'description']) {
  if (new RegExp(`\\b${todayName}s?\\b`).test(meta[key] || '')) {
    warnings.push({ line: 1, rule: 'today', msg: `${key} names ${todayName}, which is today: write "today" / "tonight" instead` });
  }
}
for (const m of masked.matchAll(/[“”‘’]/g)) {
  warnings.push({ line: lineOf(m.index), rule: 'quote-mark', msg: 'curly quote - use straight quotes so the editor does not double-convert' });
}
// `![` opens a Markdown image, which is not an exclamation.
for (const m of masked.matchAll(/!(?!\[)/g)) {
  warnings.push({ line: lineOf(m.index), rule: 'exclamation', msg: `exclamation mark - ${form} states the fact instead` });
}
// The author is set in the front matter; Hyvor shows the byline itself.
for (const m of masked.matchAll(/\bBy Mat\b/g)) {
  errors.push({ line: lineOf(m.index), rule: 'byline', msg: '"By Mat" in the body - the author is set only through author: Mat in the front matter' });
}

// --- walk the body ----------------------------------------------------------
// Two passes. The first gives every line a kind; the second turns the prose
// line that follows a quote block into that quote's attribution, so the bold,
// quote, source and length rules each look at the right lines.
const kinds = [];       // one entry per body line
const callouts = [];    // { line, fence, text[] }
const htmlBlocks = [];  // { line, text[] } - :::html / :::node fences
let inCallout = false;
let inHtml = false;
let calloutCount = 0;

lines.forEach((l, i) => {
  const t = l.trim();
  if (/^:::\s*(html|node)\b/i.test(t)) {
    inHtml = true;
    kinds[i] = 'html';
    htmlBlocks.push({ line: i + 1 + offset, text: [] });
    return;
  }
  if (inHtml) {
    kinds[i] = 'html';
    if (t === ':::') inHtml = false;
    else if (t) htmlBlocks[htmlBlocks.length - 1].text.push(t);
    return;
  }
  if (/^:::\s*callout/i.test(t)) {
    inCallout = true;
    calloutCount++;
    kinds[i] = 'callout';
    callouts.push({ line: i + 1 + offset, fence: t, text: [] });
    return;
  }
  if (inCallout) {
    kinds[i] = 'callout';
    if (t === ':::') inCallout = false;
    else if (t) callouts[callouts.length - 1].text.push(t);
    return;
  }
  if (!t) { kinds[i] = 'blank'; return; }
  if (/^>/.test(t)) { kinds[i] = 'quote'; return; }
  if (/^#\s/.test(t)) { kinds[i] = 'h1'; return; }
  if (/^##\s/.test(t)) { kinds[i] = 'h2'; return; }
  if (/^#{3,}\s/.test(t)) { kinds[i] = 'h'; return; }
  if (/^!\[/.test(t)) { kinds[i] = 'image'; return; }
  if (/^[-*+]\s/.test(t) || /^\d+[.)]\s/.test(t)) { kinds[i] = 'list'; return; }
  if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) { kinds[i] = 'rule'; return; }
  if (/^Sources?:/i.test(t)) { kinds[i] = 'source'; return; }
  if (/^Image:/i.test(t)) { kinds[i] = 'image-credit'; return; }
  kinds[i] = 'prose';
});
if (inCallout) errors.push({ line: 1, rule: 'callout', msg: 'a ::: callout fence was never closed' });
if (inHtml) errors.push({ line: 1, rule: 'html', msg: 'a :::html fence was never closed' });

const lineNoAt = (i) => i + 1 + offset;
const quoteBlocks = [];  // { start, end, text[], attribution }
for (let i = 0; i < lines.length; i++) {
  if (kinds[i] !== 'quote') continue;
  const start = i;
  // The block's paragraphs: runs of `> text` lines, split by a bare `>` line.
  const paras = [];
  let cur = null;
  while (i < lines.length && kinds[i] === 'quote') {
    const t = lines[i].trim().replace(/^>\s?/, '').trim();
    if (!t) cur = null;
    else {
      if (!cur) { cur = { line: i, text: [] }; paras.push(cur); }
      cur.text.push(t);
    }
    i++;
  }
  const end = i - 1;
  // The speaker line (`**Name**, role`) is the last paragraph of the block,
  // after a bare `>` line, so it sits inside the quote node and the theme sets
  // it in small type under the quote. A short bold line is read as that.
  let attribution = null;
  if (paras.length > 1) {
    const last = paras[paras.length - 1];
    const text = last.text.join(' ');
    if (/\*\*[^*]+\*\*/.test(text) && text.split(/\s+/).filter(Boolean).length <= 14) {
      attribution = { text, line: lineNoAt(last.line), inside: true };
      paras.pop();
    }
  }
  const text = paras.map((p) => p.text.join(' '));
  // The older form: the speaker line as the next prose line after the block,
  // with or without a blank line in between. Only a short run counts: a full
  // paragraph after the quote means the attribution is missing, not that the
  // paragraph is one.
  if (!attribution) {
    let j = i;
    while (j < lines.length && kinds[j] === 'blank') j++;
    let k = j;
    while (k < lines.length && kinds[k] === 'prose') k++;
    if (k > j) {
      const text = lines.slice(j, k).map((l) => l.trim()).join(' ');
      if (text.split(/\s+/).filter(Boolean).length <= 14) {
        attribution = { text, line: lineNoAt(j), inside: false };
        for (let m = j; m < k; m++) kinds[m] = 'attribution';
      }
    }
  }
  quoteBlocks.push({ start: lineNoAt(start), end: lineNoAt(end), text, attribution });
}

const paragraphs = [];   // prose that must carry a bold run
const sourceLines = [];  // the credit block at the end
const h2 = [];
let imageLines = 0;
for (let i = 0; i < lines.length; i++) {
  const t = lines[i].trim();
  const lineNo = lineNoAt(i);
  // A wrapped paragraph is one paragraph: consecutive prose lines join up.
  if (kinds[i] === 'prose') {
    const start = i;
    while (i + 1 < lines.length && kinds[i + 1] === 'prose') i++;
    paragraphs.push({ text: lines.slice(start, i + 1).map((l) => l.trim()).join(' '), line: lineNoAt(start) });
    continue;
  }
  if (kinds[i] === 'source') sourceLines.push({ text: t, line: lineNo });
  else if (kinds[i] === 'h2') h2.push({ text: t.replace(/^##\s+/, ''), line: lineNo });
  else if (kinds[i] === 'image') imageLines++;
  else if (kinds[i] === 'image-credit') {
    errors.push({ line: lineNo, rule: 'image-credit', msg: 'no "Image:" credit - the cover comes from the blog library' });
  }
}

// --- poll and related card (articles) ---------------------------------------
// A /bs2 article carries a tom-poll div only when the user asked for a poll;
// when present it sits right after the lead, before the first H2. Every
// article carries a related-article preview card (two without a poll).
const polls = htmlBlocks.filter((b) => b.text.some((t) => /class="tom-poll"/.test(t)));
const cards = htmlBlocks.filter((b) => b.text.some((t) => />Related<\/span>/.test(t)));
if (long) {
  if (polls.length === 0) {
    notes.push({ line: 1, rule: 'poll', msg: 'no poll - fine unless the user asked for a survey (add-poll.mjs prints the fence)' });
  } else if (polls.length > 1) {
    errors.push({ line: polls[1].line, rule: 'poll', msg: `${polls.length} polls - one per article` });
  } else if (h2.length && polls[0].line > h2[0].line) {
    errors.push({ line: polls[0].line, rule: 'poll', msg: 'the poll sits after the first H2 - move it right after the lead paragraph(s)' });
  }
  if (cards.length === 0) {
    warnings.push({ line: 1, rule: 'related', msg: 'no related-article card - add one (make-related.mjs) unless nothing on the blog relates, and say so in the report' });
  } else if (cards.length > 1 && polls.length) {
    errors.push({ line: cards[1].line, rule: 'related', msg: 'two related cards on an article with a poll - one is the limit' });
  }
} else if (polls.length || cards.length) {
  notes.push({ line: (polls[0] || cards[0]).line, rule: 'poll', msg: 'poll or related card found - lint with --long if this is a full article' });
}
// Cards sit inside the body, each directly under the paragraph that raises
// its topic: never after the source line, never back to back.
if (long) {
  const firstSourceLine = lines.findIndex((l) => /^Sources?:/i.test(l.trim()));
  const cardStarts = new Set(cards.map((c) => c.line - 1 - offset));
  cards.forEach((c) => {
    const start = c.line - 1 - offset;
    if (firstSourceLine >= 0 && start > firstSourceLine) {
      errors.push({ line: c.line, rule: 'related', msg: 'related card after the source line - move it under the paragraph that raises its topic' });
    }
    // What precedes the card, skipping blank lines; for an html fence, where it starts.
    let i = start - 1;
    while (i >= 0 && kinds[i] === 'blank') i--;
    const kind = kinds[i];
    let j = i;
    while (j > 0 && kinds[j - 1] === 'html' && !/^:::\s*(html|node)\b/i.test(lines[j].trim())) j--;
    if (kind === 'html' && cardStarts.has(j)) {
      errors.push({ line: c.line, rule: 'related', msg: 'two related cards back to back - one per half of the article' });
    } else if (kind !== 'prose') {
      warnings.push({ line: c.line, rule: 'related', msg: 'related card does not follow a paragraph - place it directly under the paragraph that raises its topic' });
    }
  });
}

// --- tables -----------------------------------------------------------------
// Table text runs at body size (1em / 18px); only secondary notes in a <span>
// may be smaller. Statistics read better as a make-chart.mjs chart.
const tables = htmlBlocks.filter((b) => b.text.some((t) => /<table\b/i.test(t)));
for (const tb of tables) {
  const html = tb.text.join(' ');
  for (const m of html.matchAll(/<(table|thead|tbody|tr|td|th)\b[^>]*font-size:\s*([\d.]+)\s*(em|rem|px)/gi)) {
    const v = parseFloat(m[2]);
    if ((m[3].toLowerCase() === 'px' && v < 18) || (m[3].toLowerCase() !== 'px' && v < 1)) {
      errors.push({ line: tb.line, rule: 'table-size', msg: `<${m[1]}> sets font-size ${m[2]}${m[3]} - table text is 1em like the body` });
    }
  }
  if (long) notes.push({ line: tb.line, rule: 'table', msg: 'table found - statistics go in a make-chart.mjs chart; keep a table only for mixed figures' });
}

// --- Chega (articles) -------------------------------------------------------
// Low prominence: never in the title, description, headline, lead, an H2, a
// quote block or a chart/table title. A brief paraphrase in the body is fine.
if (long) {
  const CHEGA = /\bChega\b/;
  for (const key of ['title', 'description']) {
    if (CHEGA.test(meta[key] || '')) errors.push({ line: 1, rule: 'chega', msg: `Chega in the ${key} - never prominent; mention it only in the body` });
  }
  lines.forEach((l, i) => {
    if (!CHEGA.test(l)) return;
    const where = { h1: 'the headline', h2: 'an H2', h: 'a subheading', quote: 'a quote block' }[kinds[i]];
    if (where) errors.push({ line: lineNoAt(i), rule: 'chega', msg: `Chega in ${where} - never prominent; a brief paraphrase in the body only` });
  });
  for (const q of quoteBlocks) {
    if (q.attribution && !q.attribution.inside && CHEGA.test(q.attribution.text)) {
      errors.push({ line: q.attribution.line, rule: 'chega', msg: 'Chega speaker on a quote block - no direct Chega quotes; paraphrase in the body' });
    }
  }
  const lead = paragraphs[0];
  if (lead && CHEGA.test(lead.text)) errors.push({ line: lead.line, rule: 'chega', msg: 'Chega in the lead paragraph - never prominent' });
  for (const b of htmlBlocks) {
    const html = b.text.join(' ');
    for (const m of html.matchAll(/<(caption|h[1-6])\b[^>]*>([\s\S]*?)<\/\1>|"title"\s*:\s*"([^"]*)"/gi)) {
      if (CHEGA.test(m[2] || m[3] || '')) errors.push({ line: b.line, rule: 'chega', msg: 'Chega in a chart or table title - never prominent' });
    }
  }
}

// --- Google preferred-source box (articles) ---------------------------------
// Two H2 sections in a row with nothing but text (no chart, table, embed,
// card, poll, callout or image) get the box once, directly above the second
// H2. The box itself breaks the run, so a long article still carries only one.
const gboxes = htmlBlocks.filter((b) => b.text.some((t) => /class="tomgs"/.test(t)));
if (long) {
  // h2 and source lines carry file line numbers; kinds[] is indexed by body line.
  const idx = (lineNo) => lineNo - 1 - offset;
  const firstSourceIdx = sourceLines.length ? idx(sourceLines[0].line) : lines.length;
  let run = 0;
  let due = null;
  for (let s = 0; s < h2.length && !due; s++) {
    const from = idx(h2[s].line) + 1;
    const to = Math.min(s + 1 < h2.length ? idx(h2[s + 1].line) : lines.length, firstSourceIdx);
    const plain = !kinds.slice(from, to).some((k) => k === 'html' || k === 'callout' || k === 'image');
    run = plain ? run + 1 : 0;
    if (run === 2) due = h2[s];
  }
  if (gboxes.length > 1) {
    errors.push({ line: gboxes[1].line, rule: 'google-source', msg: `${gboxes.length} preferred-source boxes - one per article` });
  } else if (due && !gboxes.length) {
    warnings.push({ line: due.line, rule: 'google-source', msg: `two text-only H2 sections in a row - put the preferred-source box directly above the H2 "${due.text}" (see /bs2 "Preferred source box")` });
  }
}

// --- quotes -----------------------------------------------------------------
if (quoteBlocks.length === 0) {
  notes.push({ line: 1, rule: 'quote', msg: 'no quote block - correct only if no source carries a usable quote' });
}
if (quoteBlocks.length > 1 && !long) {
  warnings.push({ line: quoteBlocks[1].start, rule: 'quote', msg: `${quoteBlocks.length} quote blocks; a summary runs the single most important one` });
}
for (const q of quoteBlocks) {
  const text = q.text.join(' ').trim();
  if (!q.attribution) {
    errors.push({ line: q.end, rule: 'quote-attribution', msg: 'quote has no speaker line - end the block with a bare ">" line and "> **Name**, role"' });
  } else {
    // Articles (/bs2) keep the speaker inside the quote block, so it renders
    // in small type under the quote instead of as a loose paragraph.
    if (long && !q.attribution.inside) {
      errors.push({ line: q.attribution.line, rule: 'quote-attribution', msg: 'the speaker line goes inside the quote block: a bare ">" line, then "> **Name**, role"' });
    }
    if (!/\*\*[^*]+\*\*/.test(q.attribution.text)) {
      errors.push({ line: q.attribution.line, rule: 'quote-attribution', msg: `the speaker's name goes in bold: "${q.attribution.text.slice(0, 60)}"` });
    }
    const n = q.attribution.text.split(/\s+/).filter(Boolean).length;
    if (n > 12) {
      warnings.push({ line: q.attribution.line, rule: 'quote-attribution', msg: `the speaker line is ${n} words - name and role are enough` });
    }
  }
  if (/\*\*/.test(text)) {
    errors.push({ line: q.start, rule: 'quote-bold', msg: 'bold inside a quote - a quote is reproduced as it was said' });
  }
  if (/\[[^\]]+\]\(/.test(text)) {
    errors.push({ line: q.start, rule: 'quote-link', msg: 'link inside a quote - keep the quote plain' });
  }
  // The theme draws its own quote sign, so marks around the block show twice.
  if (/^["'“‘]/.test(text) || /["'”’]\.?$/.test(text)) {
    errors.push({ line: q.start, rule: 'quote-marks', msg: 'quotation marks around a quote block - write > Text. without them, the theme adds its own' });
  }
  notes.push({ line: q.start, rule: 'verify-quote', msg: `check this matches the source exactly, in meaning and in English: "${text.slice(0, 90)}${text.length > 90 ? '...' : ''}"` });
}

// --- the context callout ----------------------------------------------------
// One per summary, carrying context the source does not give. The linter can
// only check its shape; whether the context is true is a judgement call, and
// an unverified fact in here is worse than no callout at all.
if (calloutCount > 1) {
  (long ? warnings : errors).push({ line: callouts[1].line, rule: 'callout', msg: `${calloutCount} callouts - ${long ? 'an article carries at most one did-you-know callout' : 'a summary carries exactly one'}` });
}
if (calloutCount === 0 && !long) {
  warnings.push({ line: 1, rule: 'callout', msg: 'no context callout - add one unless there is genuinely no context you can stand behind, and say so when reporting back' });
}
for (const c of callouts) {
  if (/^:::\s*callout\s+\S/i.test(c.fence)) {
    errors.push({ line: c.line, rule: 'callout', msg: `write a bare ":::callout" - the site adds its own icon, not "${c.fence}"` });
  }
  const text = c.text.join(' ');
  if (!text) {
    errors.push({ line: c.line, rule: 'callout', msg: 'callout is empty' });
    continue;
  }
  if (!/^\*\*[^*]+\*\*\s*:/.test(text)) {
    errors.push({ line: c.line, rule: 'callout', msg: 'callout opens with a bold label and a colon, e.g. "**Who he is**: ..."' });
  }
  const words = text.replace(/\*\*/g, '').split(/\s+/).filter(Boolean).length;
  if (words > 45) {
    warnings.push({ line: c.line, rule: 'callout', msg: `callout is ${words} words - one or two short sentences is the format` });
  }
  // Hedged context is unverified context, and unverified context does not ship.
  // `\b` after a digit never matches mid-number, so the vague-figure hedges
  // ("about 2015") are a separate alternative with no trailing boundary.
  const HEDGE = /\b(?:probably|reportedly|allegedly|apparently|some say|it is believed|may have|might have|is thought to)\b|\b(?:roughly|about|around|some)\s+\d/gi;
  for (const m of text.matchAll(HEDGE)) {
    errors.push({ line: c.line, rule: 'callout-hedge', msg: `"${m[0]}" in the callout - context goes in only when you are sure of it` });
  }
  notes.push({ line: c.line, rule: 'verify-callout', msg: `confirm every fact here is true and does not go stale: "${text.replace(/\*\*/g, '').slice(0, 90)}${text.length > 90 ? '...' : ''}"` });
}

// --- Wikipedia links --------------------------------------------------------
// People only, English only, first mention only, three at most, and never in
// the headline or inside the quote.
const wikiLinks = [];
lines.forEach((l, i) => {
  for (const m of l.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g)) {
    let host = '';
    try { host = new URL(m[2]).hostname.toLowerCase(); } catch { continue; }
    if (!/(^|\.)wikipedia\.org$/.test(host)) continue;
    wikiLinks.push({ label: m[1], url: m[2], host, line: i + 1 + offset, kind: kinds[i] });
  }
});
if (wikiLinks.length > 3) {
  errors.push({ line: wikiLinks[3].line, rule: 'wikipedia', msg: `${wikiLinks.length} Wikipedia links - three per summary is the limit` });
}
const seenWiki = new Set();
for (const w of wikiLinks) {
  if (w.host !== 'en.wikipedia.org') {
    errors.push({ line: w.line, rule: 'wikipedia', msg: `${w.host} - English Wikipedia only, or no link at all` });
  }
  if (w.kind === 'h1' || w.kind === 'h2' || w.kind === 'h') {
    errors.push({ line: w.line, rule: 'wikipedia', msg: 'no link in a headline or subheading' });
  }
  if (w.kind === 'quote') {
    errors.push({ line: w.line, rule: 'wikipedia', msg: 'no link inside the quote - it is reproduced as it was said' });
  }
  const key = w.url.replace(/[#?].*$/, '').toLowerCase();
  if (seenWiki.has(key)) {
    errors.push({ line: w.line, rule: 'wikipedia', msg: `${w.label} is linked twice - first mention only` });
  }
  seenWiki.add(key);
  if (/\/wiki\/[^/]*%3F|\/wiki\/$/i.test(w.url)) {
    errors.push({ line: w.line, rule: 'wikipedia', msg: `malformed Wikipedia URL: ${w.url}` });
  }
}
if (wikiLinks.length) {
  notes.push({
    line: wikiLinks[0].line,
    rule: 'verify-wikipedia',
    msg: `confirm with check-wikipedia.mjs: ${wikiLinks.map((w) => `"${w.label}"`).join(', ')}`,
  });
}

// --- bold keywords ----------------------------------------------------------
// An article may close with one plain comment prompt: a single short question
// (or a "tell us in the comments" line) as the last paragraph before the
// Source lines. It reads as a closing line, not a banner, so no bold.
const firstSource = sourceLines.length ? sourceLines[0].line : Infinity;
const closing = long ? [...paragraphs].reverse().find((p) => p.line < firstSource) : null;
const isCommentPrompt = (p) => p === closing
  && p.text.split(/(?<=[.!?])\s+/).filter((s) => s.trim()).length === 1
  && p.text.split(/\s+/).length <= 30
  && (/\?\s*$/.test(p.text) || /\bcomments?\b/i.test(p.text));
for (const p of paragraphs) {
  const bolds = [...p.text.matchAll(/\*\*([^*]+)\*\*/g)].map((m) => m[1].trim());
  if (bolds.length === 0 && isCommentPrompt(p)) {
    notes.push({ line: p.line, rule: 'comment-prompt', msg: `closing comment prompt - make sure it asks something other than the poll: "${p.text.slice(0, 80)}"` });
    continue;
  }
  if (bolds.length === 0) {
    errors.push({ line: p.line, rule: 'bold', msg: 'paragraph has no bold keywords - mark the 1-4 most important consecutive words' });
    continue;
  }
  for (const b of bolds) {
    const n = b.split(/\s+/).filter(Boolean).length;
    if (n > 4) {
      errors.push({ line: p.line, rule: 'bold', msg: `bold run is ${n} words, the limit is 4: "${b}"` });
    }
  }
  if (bolds.length > 2) {
    warnings.push({ line: p.line, rule: 'bold', msg: `${bolds.length} bold runs in one paragraph - one is the norm, two at most` });
  }
}
// In an article every hyperlink is bold, **[text](url)**: paragraphs, list
// items and callouts alike (the source line is checked with the source block).
if (long) {
  lines.forEach((l, i) => {
    if (!['prose', 'list', 'callout', 'attribution'].includes(kinds[i])) return;
    for (const m of l.matchAll(/\[[^\]]+\]\((https?:\/\/[^)\s]+)\)/g)) {
      const before = l.slice(Math.max(0, m.index - 2), m.index);
      const after = l.slice(m.index + m[0].length, m.index + m[0].length + 2);
      if (before !== '**' || after !== '**') {
        errors.push({ line: lineNoAt(i), rule: 'link-bold', msg: `link is not bold - write **[text](url)**: ${m[0].slice(0, 60)}` });
      }
    }
  });
}

// --- headings ---------------------------------------------------------------
const h1 = lines.filter((l) => /^#\s+\S/.test(l.trim()));
if (h1.length !== 1) {
  errors.push({ line: 1, rule: 'h1', msg: `found ${h1.length} H1 headlines, the summary needs exactly 1` });
}
if (h2.length < (long ? 2 : 1)) {
  errors.push({ line: 1, rule: 'h2-count', msg: `${form} needs at least ${long ? 2 : 1} H2 section${long ? 's' : ''}` });
}
if (h2.length > 3 && !long) {
  warnings.push({ line: h2[3].line, rule: 'h2-count', msg: `${h2.length} H2 sections; a summary carries 1-3` });
}
const maxH2 = long ? 15 : 8;
for (const h of h2) {
  const words = h.text.split(/\s+/).filter(Boolean).length;
  if (words > maxH2) {
    errors.push({ line: h.line, rule: 'h2-length', msg: `H2 is ${words} words, the limit is ${maxH2}: "${h.text}"` });
  }
  if (long && words < 6) {
    warnings.push({ line: h.line, rule: 'h2-length', msg: `H2 is ${words} words; an article H2 runs 6-15 and carries a data point: "${h.text}"` });
  }
  if (/[.!?]$/.test(h.text)) {
    warnings.push({ line: h.line, rule: 'h2-punctuation', msg: `H2 ends with punctuation: "${h.text}"` });
  }
}
// Article H2s each carry a concrete data point, and no figure appears in two
// headings (the H1 included). Numbers are mechanical to check; a place or
// date in words is not, so a heading without a digit only gets a note.
if (long) {
  const figures = (s) => [...s.replace(/\*\*/g, '').matchAll(/\d[\d.,]*%?/g)].map((m) => m[0].replace(/[.,]$/, ''));
  const seen = new Map(); // figure -> heading text
  if (h1[0]) for (const f of figures(h1[0].replace(/^#\s+/, ''))) seen.set(f, 'the H1');
  const NUMBER_WORDS = /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|half|dozen|first|second|third|january|february|march|april|may|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i;
  for (const h of h2) {
    const fs = figures(h.text);
    if (!fs.length && !NUMBER_WORDS.test(h.text)) {
      notes.push({ line: h.line, rule: 'h2-data', msg: `no figure in this H2 - make sure it carries a date, amount, count or place: "${h.text}"` });
    }
    for (const f of fs) {
      if (seen.has(f)) {
        errors.push({ line: h.line, rule: 'h2-repeat', msg: `"${f}" already appears in ${seen.get(f)} - no figure repeats across headings` });
      } else {
        seen.set(f, `the H2 "${h.text.slice(0, 40)}"`);
      }
    }
  }
}

// --- images -----------------------------------------------------------------
if (imageLines) {
  errors.push({ line: 1, rule: 'image', msg: `${imageLines} image(s) in the body - the library cover is the only image` });
}

// --- the source block -------------------------------------------------------
// All sources sit on ONE line at the end, separated by commas:
//   Source: **[dnoticias.pt](url)**                       (one source)
//   Sources: **[dnoticias.pt](url)**, **[jm-madeira.pt](url)**  (several)
// The link text is the bare domain. The links may be bold; in an article they must be.
const LINK_RE = /^(\*\*)?\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)(\*\*)?$/;
const LINE_RE = /^(Sources?):\s*(.+?)\s*$/i;
const domainOf = (host) => host.replace(/^www\./i, '').toLowerCase();
const sourceLinks = (text) => {
  const m = text.match(LINE_RE);
  return m ? m[2].split(/\s*,\s*/).map((part) => part.match(LINK_RE)) : [];
};
if (!sourceLines.length) {
  errors.push({ line: 1, rule: 'source', msg: `no "Source: [domain](url)" line at the end of ${form}` });
}
if (sourceLines.length > 1) {
  errors.push({ line: sourceLines[1].line, rule: 'source', msg: 'all sources go on ONE line: Sources: **[domain](url)**, **[domain](url)**' });
}
sourceLines.forEach((s) => {
  const word = (s.text.match(LINE_RE) || [])[1];
  const links = sourceLinks(s.text);
  if (!word || !links.length || links.some((l) => !l)) {
    errors.push({ line: s.line, rule: 'source', msg: 'source line must read: Source: **[domain](url)** or Sources: **[domain](url)**, **[domain](url)**' });
    return;
  }
  if (links.length > 1 && word !== 'Sources') {
    errors.push({ line: s.line, rule: 'source', msg: 'several sources start with "Sources:"' });
  } else if (links.length === 1 && word !== 'Source') {
    errors.push({ line: s.line, rule: 'source', msg: 'one source starts with "Source:"' });
  }
  for (const [, openBold, label, href, closeBold] of links) {
    if (!!openBold !== !!closeBold) {
      errors.push({ line: s.line, rule: 'source', msg: 'unbalanced ** around a source link' });
    } else if (long && !openBold) {
      errors.push({ line: s.line, rule: 'link-bold', msg: 'source link is not bold - write **[domain](url)**' });
    }
    let host = '';
    try { host = new URL(href).hostname; } catch { /* reported below */ }
    if (!host) {
      errors.push({ line: s.line, rule: 'source', msg: `source URL is not a valid URL: ${href}` });
    } else if (label !== domainOf(host)) {
      errors.push({ line: s.line, rule: 'source', msg: `the link text is the bare domain "${domainOf(host)}", not "${label}"` });
    }
  }
});
const declared = []
  .concat(meta.source_urls || [], meta.source_url ? [meta.source_url] : [])
  .filter(Boolean);
const linked = sourceLines.flatMap((s) => sourceLinks(s.text).filter(Boolean).map((l) => l[3]));
for (const u of declared) {
  if (!linked.includes(u)) {
    warnings.push({ line: 1, rule: 'source', msg: `front matter names ${u}, which has no Source line` });
  }
}
// The source block closes the post. In an article the related card may still
// follow it (its own :::html fence), nothing else.
const lastIdx = [...lines.keys()].reverse().find((i) => lines[i].trim() && (!long || kinds[i] !== 'html'));
if (sourceLines.length && lastIdx != null && lines[lastIdx].trim() !== sourceLines[sourceLines.length - 1].text) {
  errors.push({ line: sourceLines[sourceLines.length - 1].line, rule: 'source', msg: `the source block closes ${form} - nothing comes after it${long ? ' except the related card' : ''}` });
}

// --- length and readability (B2, short phrases) -----------------------------
const prose = paragraphs.map((p) => p.text).join(' ');
const bodyWords = prose.replace(/\*\*/g, '').split(/\s+/).filter(Boolean).length;
if (long) {
  if (bodyWords < 300) warnings.push({ line: 1, rule: 'length', msg: `${bodyWords} words of prose - an article uses everything relevant in the source; under 300 reads as a summary` });
} else if (bodyWords > 400) {
  errors.push({ line: 1, rule: 'length', msg: `${bodyWords} words of prose - over 400 is an article, not a summary (target 150-300)` });
} else if (bodyWords > 300 || bodyWords < 150) {
  warnings.push({ line: 1, rule: 'length', msg: `${bodyWords} words of prose; the target is 150-300` });
}

const sentences = [];
for (const p of paragraphs) {
  for (const s of p.text.split(/(?<=[.!?])\s+/)) {
    if (s.trim().length > 1) sentences.push({ text: s, line: p.line });
  }
}
let longest = 0;
let total = 0;
for (const { text, line } of sentences) {
  const n = text.split(/\s+/).filter(Boolean).length;
  total += n;
  longest = Math.max(longest, n);
  if (n > 25) {
    warnings.push({ line, rule: 'sentence-length', msg: `${n}-word sentence - split it, B2 means nothing over about 25 words` });
  }
}
const avg = sentences.length ? total / sentences.length : 0;
if (avg > 20) {
  warnings.push({ line: 1, rule: 'readability', msg: `average sentence is ${avg.toFixed(1)} words; aim under 18 for B2` });
}
const maxSentences = long ? 4 : 3;
for (const p of paragraphs) {
  const n = p.text.split(/(?<=[.!?])\s+/).filter((s) => s.trim().length > 1).length;
  if (n > maxSentences) {
    warnings.push({ line: p.line, rule: 'paragraph-length', msg: `${n} sentences in one paragraph - ${long ? 'an article paragraph runs 2-4 short sentences' : 'a summary paragraph runs 1-3'}` });
  }
}
// Article paragraphs mostly run 3-4 short sentences; a one-liner now and then.
if (long && paragraphs.length >= 6) {
  const ones = paragraphs.filter((p) => !isCommentPrompt(p) && p.text.split(/(?<=[.!?])\s+/).filter((s) => s.trim().length > 1).length === 1);
  if (ones.length / paragraphs.length > 0.3) {
    warnings.push({ line: ones[0].line, rule: 'paragraph-shape', msg: `${ones.length} of ${paragraphs.length} paragraphs are one sentence - most should run 3-4 short sentences; merge related one-liners` });
  }
}
notes.push({ line: 1, rule: 'stats', msg: `${bodyWords} words, ${sentences.length} sentences, avg ${avg.toFixed(1)}, longest ${longest}, ${paragraphs.length} paragraphs, ${linked.length} source(s)` });

// --- AI tells ---------------------------------------------------------------
for (const re of AI_TELLS) {
  for (const m of masked.matchAll(re)) {
    warnings.push({ line: lineOf(m.index), rule: 'ai-tell', msg: `"${m[0]}" reads as machine-written - rephrase` });
  }
}

// --- non-English leftovers --------------------------------------------------
// A summary translated from Portuguese sometimes keeps a word or a whole quote
// in the original. These are the giveaways worth a second look.
const LEFTOVERS = /\b(?:disse|afirmou|segundo|governo regional|câmara municipal|não|também|sobre o|que a|dos|das|sagte|laut|der Regierung)\b/gi;
for (const m of masked.matchAll(LEFTOVERS)) {
  warnings.push({ line: lineOf(m.index), rule: 'language', msg: `"${m[0]}" is not English - the whole post, quotes included, runs in English` });
}

// --- report -----------------------------------------------------------------
if (asJson) {
  console.log(JSON.stringify({ file, errors, warnings, notes }, null, 2));
} else {
  const show = (label, list) => {
    if (!list.length) return;
    console.log(`\n${label} (${list.length})`);
    for (const e of [...list].sort((a, b) => a.line - b.line)) {
      console.log(`  ${String(e.line).padStart(4)}  ${e.rule.padEnd(17)} ${e.msg}`);
    }
  };
  console.log(`lint ${file}`);
  show('ERRORS - must fix', errors);
  show('WARNINGS - judge each', warnings);
  show('NOTES', notes);
  console.log(errors.length ? `\nFAIL: ${errors.length} error(s)` : '\nPASS: no errors');
}
process.exit(errors.length ? 1 : 0);
