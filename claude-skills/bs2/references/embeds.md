# bs2: Embeds and source videos

Take over the source's **videos, Instagram posts and charts** where they add
something. Find them with
`node C:/Users/samad/.claude/skills/bs2/scripts/find-embeds.cjs "<url>"`.
Datawrapper, YouTube and other iframes go straight into a `:::html` fence.

## Source videos (RTP Madeira and other broadcasters)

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

## Instagram

Instagram's `blockquote` + `embed.js` does **not** run on Hyvor; use a direct
iframe (`/p/<ID>/` instead of `/reel/<ID>/` for a photo post):

```markdown
:::html
<div style="max-width:540px;margin:1em auto"><iframe src="https://www.instagram.com/reel/<ID>/embed/captioned/" title="<Name> on Instagram" style="width:100%;height:860px;border:0;border-radius:8px;background:#fff" scrolling="no" allowtransparency="true" allowfullscreen loading="lazy"></iframe></div>
:::
```
