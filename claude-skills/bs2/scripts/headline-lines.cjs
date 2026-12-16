// Counts how many lines a headline takes in the article cards on the live
// homepage (the tightest card at each screen width), so a headline never
// wraps to 4 lines in a preview.
//
//   node headline-lines.cjs "Headline one" "Headline two" ...
//   node headline-lines.cjs --file articles/<slug>.summary.md
//
// Run from the website repo (Playwright in node_modules). Prints the worst
// line count per headline; exits 1 if any headline needs more than 3 lines.
const fs = require('fs');
const path = require('path');
const { chromium } = require(path.join(process.cwd(), 'node_modules', 'playwright'));

const args = process.argv.slice(2);
let titles = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--file') {
    const md = fs.readFileSync(args[++i], 'utf8');
    const m = md.match(/^title:\s*(.+)$/m);
    if (!m) { console.error(`No title in ${args[i]}`); process.exit(2); }
    titles.push(m[1].trim().replace(/^["']|["']$/g, ''));
  } else titles.push(args[i]);
}
if (!titles.length) { console.error('Usage: headline-lines.cjs "Headline" ... | --file <summary.md>'); process.exit(2); }

const VIEWPORTS = [[1440, 900], [1280, 800], [1024, 800], [390, 844]];

(async () => {
  const browser = await chromium.launch();
  const worst = titles.map(() => ({ lines: 0, where: '' }));
  for (const [w, h] of VIEWPORTS) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.goto('https://www.timesofmadeira.com/', { waitUntil: 'networkidle' });
    const res = await page.evaluate((titles) => {
      const cards = [...document.querySelectorAll('.article__title')].filter((e) => e.offsetParent);
      if (!cards.length) return null;
      const el = cards.reduce((a, b) => (b.getBoundingClientRect().width < a.getBoundingClientRect().width ? b : a));
      const target = el.querySelector('a') || el;
      const cs = getComputedStyle(el);
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
      return {
        width: Math.round(el.getBoundingClientRect().width),
        font: cs.fontSize,
        lines: titles.map((t) => { target.textContent = t; return Math.round(el.getBoundingClientRect().height / lh); }),
      };
    }, titles);
    await page.close();
    if (!res) { console.error(`No article card found at ${w}px`); continue; }
    res.lines.forEach((n, i) => { if (n > worst[i].lines) worst[i] = { lines: n, where: `${w}px screen, ${res.width}px card, ${res.font}` }; });
  }
  await browser.close();
  let bad = 0;
  titles.forEach((t, i) => {
    const { lines, where } = worst[i];
    const flag = lines > 3 ? 'TOO LONG' : lines === 3 ? 'ok (3)' : `ok (${lines})`;
    if (lines > 3) bad++;
    console.log(`${flag.padEnd(9)} ${lines} lines  ${t.length} chars  ${t}  [worst: ${where}]`);
  });
  process.exit(bad ? 1 : 0);
})();
