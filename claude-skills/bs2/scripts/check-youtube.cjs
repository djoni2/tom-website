#!/usr/bin/env node
// Check YouTube candidates for an article: title, channel, and whether the
// video still exists and may be embedded (YouTube's oEmbed answers 401 when
// embedding is off and 404 when the video is gone). Prints a ready :::html
// fence for each usable one.
//
//   node check-youtube.cjs <youtube-url-or-id> [...]
const ids = process.argv.slice(2).map((a) => {
  const m = a.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/) || a.match(/^([\w-]{11})$/);
  return m ? m[1] : null;
});
if (!ids.length || ids.includes(null)) {
  console.error('usage: node check-youtube.cjs <youtube-url-or-id> [...]');
  process.exit(2);
}
(async () => {
  for (const id of ids) {
    const url = `https://www.youtube.com/watch?v=${id}`;
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`);
    if (!res.ok) {
      console.log(`${url}\n  NOT USABLE: ${res.status === 401 ? 'embedding disabled' : res.status === 404 ? 'video gone or private' : 'HTTP ' + res.status}\n`);
      continue;
    }
    const o = await res.json();
    // Length, date, views and description come from the watch page; they
    // tell whether the clip really shows the story. Missing is not fatal.
    const page = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'en' } })
      .then((r) => r.text()).catch(() => '');
    const grab = (re) => (page.match(re) || [])[1];
    const secs = Number(grab(/"lengthSeconds":"(\d+)"/) || 0);
    const desc = grab(/"shortDescription":"((?:[^"\\]|\\.)*)"/);
    const text = desc ? JSON.parse(`"${desc}"`).replace(/\s+/g, ' ').slice(0, 400) : '';
    console.log(`${url}\n  title:   ${o.title}\n  channel: ${o.author_name} (${o.author_url})`);
    console.log(`  length:  ${secs ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : '?'}` +
      `  published: ${(grab(/"publishDate":"([^"]+)"/) || '?').slice(0, 10)}  views: ${grab(/"viewCount":"(\d+)"/) || '?'}`);
    if (text) console.log(`  about:   ${text}`);
    console.log('  fence:');
    console.log(':::html');
    console.log(`<div style="max-width:100%;margin:1em auto"><iframe width="100%" style="aspect-ratio:16/9;border:0;border-radius:8px" src="https://www.youtube.com/embed/${id}" title="${o.title.replace(/"/g, '&quot;')}" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>`);
    console.log(':::\n');
  }
})();
