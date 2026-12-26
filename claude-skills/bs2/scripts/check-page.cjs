// Checks a published article the way a reader sees it.
// Usage (from the website repo, Playwright lives in its node_modules):
//   node check-page.cjs <article url> <out dir>
// Prints scrollWidth for desktop (1200px) and mobile (390px; must be 390) and
// saves, in <out dir>:
//   mob-full.png    the whole article on a 390px phone (always - look at it)
//   mob-block-N.png each chart, table, video and iframe on the phone
//   desk.png        the top of the article on desktop
const { chromium } = require(process.cwd() + '/node_modules/playwright');
const path = require('path');
const fs = require('fs');

const [url, out] = process.argv.slice(2);
if (!url || !out) { console.error('usage: node check-page.cjs <url> <out dir>'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });

(async () => {
  const b = await chromium.launch();
  let bad = false;
  for (const [w, n] of [[1200, 'desk'], [390, 'mob']]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    await p.goto(url, { waitUntil: 'networkidle' });
    // Accept the cookie dialogs (Google's "Consent", the site's own "Accept All")
    // so they do not cover the screenshots.
    for (const name of [/^Consent$/, /^Accept All$/, /^Aceitar/]) {
      const btn = p.getByRole('button', { name }).first();
      if (await btn.isVisible().catch(() => false)) { await btn.click().catch(() => {}); await p.waitForTimeout(500); }
    }
    const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    const blocks = await p.$$('article figure.tomc, article .tomt, article video, article iframe');
    console.log(n, 'scrollWidth', sw, '| blocks', blocks.length);
    if (n === 'mob') {
      if (sw !== 390) { bad = true; console.log('FAIL mobile scrollWidth is', sw, '- something is wider than the phone'); }
      const el = (await p.$('article')) || (await p.$('main')) || (await p.$('body'));
      await el.screenshot({ path: path.join(out, 'mob-full.png') });
      let i = 0;
      for (const blk of blocks) {
        const box = await blk.boundingBox();
        if (!box || box.width < 50 || box.height < 50) continue;
        await blk.scrollIntoViewIfNeeded();
        await p.waitForTimeout(800); // let iframes (YouTube, Facebook) paint
        await blk.screenshot({ path: path.join(out, `mob-block-${++i}.png`) });
      }
      console.log('saved mob-full.png and', i, 'block screenshot(s) in', out);
    } else {
      await p.screenshot({ path: path.join(out, 'desk.png') });
    }
    await p.close();
  }
  await b.close();
  process.exit(bad ? 1 : 0);
})();
