const { chromium } = require(process.cwd() + '/node_modules/playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36' });
  // Video files the page (or its player iframe) loads, e.g. RTP's cdn-ondemand MP4s.
  const media = new Set();
  p.on('request', (r) => { const u = r.url(); if (/\.(mp4|m3u8)(\?|#|$)/i.test(u) || r.resourceType() === 'media') media.add(u.split('#')[0]); });
  await p.goto(process.argv[2], { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(6000);
  for (const f of p.frames()) {
    try {
      // Some players only fetch the file on play.
      await f.evaluate(() => document.querySelectorAll('video').forEach((v) => { v.muted = true; v.play().catch(() => {}); }));
      const srcs = await f.evaluate(() => [...document.querySelectorAll('video, video source')].map((v) => v.currentSrc || v.src).filter(Boolean));
      srcs.forEach((s) => { if (!s.startsWith('blob:')) media.add(s.split('#')[0]); });
      // Players that keep the file URL in their config instead of the DOM.
      const html = await f.content();
      (html.match(/https?:[^"'\s<>]+?\.(?:mp4|m3u8)/gi) || []).forEach((s) => media.add(s.replace(/\\\//g, '/')));
    } catch {}
  }
  await p.waitForTimeout(2000);
  const d = await p.evaluate(() => [...document.querySelectorAll('iframe, blockquote.instagram-media, a[href*="instagram.com"], a[href*="gofundme"]')].map(e => e.tagName+' '+(e.src||e.href||e.getAttribute('data-instgrm-permalink')||'')));
  // Ad, analytics and empty iframes are never embeds.
  const noise = /imasdk|gemius|doubleclick|googlesyndication|google\.com\/recaptcha|facebook\.com\/tr/i;
  console.log(d.filter((x) => !/^IFRAME\s*$/.test(x) && !noise.test(x)).join('\n'));
  [...media].forEach((m) => console.log('VIDEO ' + m));
  // A direct MP4 plays in a plain <video> on Hyvor (the RTP player iframe does not).
  // RTP streams the file as HLS/DASH from streaming-vod; the same path on
  // cdn-ondemand.rtp.pt is the progressive MP4.
  const mp4s = new Set();
  for (const m of media) {
    const rtp = m.match(/rtp\.pt\/(?:hls|dash)\/(.+?\.mp4)/i);
    if (rtp) mp4s.add('https://cdn-ondemand.rtp.pt/' + rtp[1]);
    else if (/\.mp4(\?|$)/i.test(m) && !/streaming-vod\.rtp\.pt/i.test(m)) mp4s.add(m);
  }
  for (const u of mp4s) {
    let ok = '';
    try {
      const r = await fetch(u, { headers: { Range: 'bytes=0-1023' } });
      ok = `${r.status} ${r.headers.get('content-type') || ''}`;
    } catch (e) { ok = 'fetch failed: ' + e.message; }
    console.log(`\nMP4 ${u}  [${ok}]`);
    if (/^20[06] video\//.test(ok)) {
      console.log([
        ':::html',
        `<figure style="max-width:720px;margin:1.2em auto"><video src="${u}#t=0.5" title="<Subject> report by <Broadcaster>" controls playsinline preload="metadata" style="display:block;width:100%;aspect-ratio:16/9;background:#000;border-radius:8px"></video><figcaption style="font-size:.85em;opacity:.7;margin-top:6px">Video: <a href="${process.argv[2]}" style="font-weight:700"><Broadcaster></a></figcaption></figure>`,
        ':::',
      ].join('\n'));
    }
  }
  await b.close();
})();
