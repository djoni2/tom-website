// Builds the "Questions and Answers" block as a :::html fence, ready to paste
// at the end of an article (after the last paragraph, before the
// Source line). Usage: node make-faq.mjs spec.json > faq.md
//
// spec.json:
// {
//   "questions": [                                  // 3-5
//     { "q": "What is the carapuça?",
//       "a": "A small woollen cap with a **pointed tail**, part of Madeira's traditional costume." }
//   ]
// }
//
// Rules (bs2 "Questions and answers"):
// - Only for stories that stay true for months (rules, schemes, places,
//   history, how-to); never one-off news. At least 3 timeless questions.
// - Only timeless facts: no prices, fees, timetables, opening hours, dates of
//   coming events, "this year", current officeholders or counts that change.
// - Questions in the words readers search (check Search Console queries for
//   the page); answers from the article only, 1-3 sentences, each answer
//   understandable on its own (name the place, the thing, the figure).
// - Impersonal: no we/our, no I/me.
//
// Look: style "A Classic" - one framed box like the Summary box, a dark bar
// holding the heading, questions divided by thin lines, red chevrons. Own
// <style> (prefix "tomfaq"), follows .mode-dark, neutral 1px border, no
// accent stripe.
//
// SEO / GEO built in:
// - The bar heading is a real <h2 id="questions-and-answers">, each question
//   a real <h3> inside <summary> (valid HTML), so search engines and AI tools
//   see a clean question-and-answer outline.
// - Native <details>/<summary>, no script: every answer is in the HTML even
//   when collapsed (Google gives collapsed content full weight), and the
//   browser's find-in-page opens a matching answer. The first item is open.
// - Each question has its own id (faq-<words>) for deep links and citations.
// - FAQPage JSON-LD with exactly the visible text. Google shows no FAQ rich
//   result any more, but the markup is valid and other engines (Bing, whose
//   index feeds ChatGPT search) read structured data.

import fs from 'fs';

const file = process.argv[2];
if (!file) {
  console.error('Usage: node make-faq.mjs spec.json');
  process.exit(1);
}
const spec = JSON.parse(fs.readFileSync(file, 'utf8'));
const items = spec.questions || [];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) => esc(s)
  .replace(/\*\*\[(.+?)\]\((https?:[^)\s]+)\)\*\*/g, '<a href="$2"><b>$1</b></a>')
  .replace(/\[(.+?)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>')
  .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const plain = (s) => String(s)
  .replace(/\*\*\[(.+?)\]\([^)]*\)\*\*/g, '$1')
  .replace(/\[(.+?)\]\([^)]*\)/g, '$1')
  .replace(/\*\*(.+?)\*\*/g, '$1');
const slugify = (s) => 'faq-' + plain(s).normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').split('-').slice(0, 7).join('-');

const errors = [];
if (items.length < 3 || items.length > 5) errors.push(`questions: ${items.length}, need 3-5`);
const dated = /\b(20\d\d|this year|next year|today|tomorrow|currently|now costs?|€\s?\d|\d+\s?euros?|opening hours|open from|timetable)\b/i;
for (const it of items) {
  if (!it.q || !it.a) { errors.push(`item without q or a: ${JSON.stringify(it)}`); continue; }
  if (!it.q.trim().endsWith('?')) errors.push(`question must end with "?": ${it.q}`);
  if (/[—–]/.test(it.q + it.a)) errors.push(`em/en dash: ${it.q}`);
  if (/\b(we|our|us|I|me|my)\b/.test(it.q + ' ' + it.a)) errors.push(`we/our/I in: ${it.q}`);
  const words = plain(it.a).split(/\s+/).length;
  if (words > 70) errors.push(`answer over 70 words (${words}): ${it.q}`);
  const m = (it.q + ' ' + it.a).match(dated);
  if (m) console.error(`WARN may date: "${m[0]}" in: ${it.q}`);
}
const ids = items.map((it) => slugify(it.q));
if (new Set(ids).size !== ids.length) errors.push('two questions give the same id; reword one');
if (errors.length) {
  console.error(errors.map((e) => 'ERROR ' + e).join('\n'));
  process.exit(1);
}

const css = '<style>'
  + '.tomfaq{margin:2em 0 1.4em;border:1px solid var(--border-color,#e6e6e6);border-radius:12px;overflow:hidden;background:var(--background-color,#fff)}'
  + '.tomfaq__bar{background:#05051c;color:#fff;padding:10px 16px}'
  + '.tomfaq .tomfaq__bar h2{margin:0;color:#fff;font-family:sans-serif;font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;line-height:1.4}'
  + '.tomfaq details+details{border-top:1px solid var(--border-color,#e6e6e6)}'
  + '.tomfaq summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:15px 18px}'
  + '.tomfaq summary::-webkit-details-marker{display:none}'
  + '.tomfaq summary:focus-visible{outline:2px solid #c91400;outline-offset:-2px}'
  + '.tomfaq summary h3{margin:0;font-size:1em;font-weight:700;line-height:1.35}'
  + '.tomfaq summary::after{content:"";flex:0 0 auto;width:8px;height:8px;border-right:2px solid #c91400;border-bottom:2px solid #c91400;transform:rotate(45deg);margin-top:-4px;transition:transform .2s}'
  + '.tomfaq details[open] summary::after{transform:rotate(-135deg);margin-top:4px}'
  + '.tomfaq__a{padding:0 18px 16px;line-height:1.6}'
  + '.tomfaq__a p{margin:0}'
  + '.mode-dark .tomfaq summary::after{border-color:#ec4a3c}'
  + '@media (prefers-reduced-motion:reduce){.tomfaq summary::after{transition:none}}'
  + '</style>';

const body = items.map((it, i) =>
  `<details${i === 0 ? ' open' : ''}><summary><h3 id="${ids[i]}">${inline(it.q)}</h3></summary><div class="tomfaq__a"><p>${inline(it.a)}</p></div></details>`
).join('');

const ld = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: items.map((it) => ({
    '@type': 'Question',
    name: plain(it.q),
    acceptedAnswer: { '@type': 'Answer', text: plain(it.a) },
  })),
};
const json = JSON.stringify(ld).replace(/</g, '\\u003c');

process.stdout.write(`:::html\n${css}<section class="tomfaq" aria-labelledby="questions-and-answers"><div class="tomfaq__bar"><h2 id="questions-and-answers">Questions and Answers</h2></div>${body}</section><script type="application/ld+json">${json}</script>\n:::\n`);
