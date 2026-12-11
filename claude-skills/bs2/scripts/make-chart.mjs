// Builds house-style charts as :::html fences, ready to paste into a draft.
// Usage: node make-chart.mjs spec.json > charts.md
//
// Plain HTML + CSS, no JavaScript, no library. Each fence carries its own small
// <style> block (class prefix "tomc"), follows the site's light/dark mode
// (.mode-dark on <html>), and is built for a 390px phone: bars and positions are
// percentages, long year labels shorten to '16, sub-labels and corner notes hide.
// Values appear on hover/tap; "Show the numbers" opens the full table.
//
// Colour rule: the story's subject is red ("hi": true), everything else grey.
//
// spec.json is an array of charts. Common fields on every chart:
//   "title":  the finding, as a sentence ("Budget has grown 47% since 2016")
//   "dek":    what is measured and the unit ("Regional budget, million euros")
//   "source": [{"text": "dnoticias.pt", "url": "https://..."}]
//   "note":   optional small text after the source (e.g. "Residents don't pay.")
//   "fmt":    {"prefix": "€", "suffix": "%", "decimals": 1, "plus": true, "trim": true}
//             trim:true writes whole numbers without decimals (€3, €4.50)
//             plus:true writes +1.2% for positives (growth rates)
//   "legend": optional [{"key": "ctx|hi|est|esthi|ghost|soft|dot|dothi", "text": "..."}]
//
// 1. Columns, change over time (also negatives, forecasts, a few price steps):
//   {"type": "columns", "title": ..., "dek": ..., "fmt": {...},
//    "points": [
//      {"label": "2016", "value": 1643, "show": true},          show: print value
//      {"label": "2020", "value": 1743, "overlay": 2030.7,       dashed outline behind
//       "tip": "€2,031 M after mid-year top-up"},                extra tooltip line
//      {"label": "2026", "value": 2.3, "est": true},             hatched = estimate/forecast
//      {"label": "2027", "value": 2414, "hi": true, "show": true},
//      {"label": "2027", "sub": "Fanal circuit", "value": 18, "ghost": true}  comparison only
//    ]}
//   Negative values hang below a zero line automatically. With 6 or fewer
//   points the columns get wide and "sub" lines show under the labels.
//
// 2. Stacked columns, parts of a total ("who pays what"):
//   {"type": "stacked", "series": [{"name": "Patient pays", "key": "ctx"},
//                                  {"name": "IASAÚDE repays", "key": "soft"}],
//    "points": [{"label": "Until", "sub": "Nov 2024", "values": [46.75, 8.25]},
//               {"label": "From", "sub": "1 Dec 2026", "values": [51.75, 18.25], "hi": true}]}
//   The first series sits at the bottom and turns red on the "hi" column.
//
// 3. Scatter, places compared on two measures:
//   {"type": "scatter", "x": {"label": "Median asking price per m²", "min": 1500, "max": 5000,
//                              "ticks": [2000, 3000, 4000], "fmt": {"suffix": " €"}},
//                       "y": {"label": "Annual change", "min": 0, "max": 16,
//                              "ticks": [0, 5, 10, 15], "fmt": {"suffix": "%"}},
//    "ref": {"x": 3273, "y": 6.8, "label": "Portugal: 3,273 €, +6.8%"},
//    "corners": {"tl": "Cheaper, rising fast", "br": "Pricier, rising slowly"},
//    "points": [{"label": "Madeira", "x": 3774, "y": 3.4, "hi": true, "pos": "b"}]}
//   pos = r|l|a|b (label right, left, above, below the dot). Max ~8 points.
//
// 4. Dumbbell, before vs after for a few rows:
//   {"type": "dumbbell", "from": "October 2025", "to": "October 2026",
//    "min": 70, "max": 95, "ticks": [70, 75, 80, 85, 90, 95], "fmt": {"suffix": "%", "decimals": 1},
//    "deltaSuffix": " pts",
//    "rows": [{"label": "Porto Santo", "sub": "26,000 pax", "from": 75.7, "to": 88.4, "hi": true}]}
//
// 5. Horizontal bars, a ranking or rises and falls by category (long names):
//   {"type": "hbars", "fmt": {"suffix": "%", "decimals": 1, "plus": true}, "valueHeader": "Change",
//    "rows": [{"label": "Households", "value": 9.2, "hi": true},
//             {"label": "Industry", "value": -7.9}]}
//   Negative values grow left from a zero line. Keep the order the story needs
//   (usually largest first). Up to ~12 rows.
//
// 6. Split bar, shares of one whole (must add up to about 100%):
//   {"type": "split", "fmt": {"suffix": "%", "decimals": 1},
//    "parts": [{"label": "Thermal", "value": 68.9, "hi": true}, {"label": "Wind", "value": 13.5}]}
//   2-5 parts. Small parts get their label in the key below the bar.
import fs from 'fs';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pct = (n) => `${(+n).toFixed(2)}%`;

function fmtNum(v, f = {}) {
  const d = f.trim && Number.isInteger(v) ? 0 : f.decimals ?? (Number.isInteger(v) ? 0 : 1);
  const abs = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const sign = v < 0 ? '−' : (f.plus && v > 0 ? '+' : '');
  return `${sign}${f.prefix ?? ''}${abs}${f.suffix ?? ''}`;
}

function niceStep(range, count = 4) {
  const raw = range / count, mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
}

const CSS = `<style>
.tomc{margin:1.6em 0;font-variant-numeric:tabular-nums;overflow-x:clip;--hi:#c91400;--ctx:#8b8b94;--mid:#aeaeb6;--soft:#c9c9d0;--grid:rgba(128,128,128,.2);--mut:rgba(128,128,128,1);color:var(--text-color,#05051c)}
.mode-dark .tomc{--hi:#ec4a3c;--ctx:#6e6e78;--mid:#5a5a63;--soft:#45454d}
.tomc *{box-sizing:border-box}
.tomc-t{display:block;font-size:1.1em;font-weight:700;line-height:1.3;margin:0}
.tomc-d{display:block;font-size:.85em;opacity:.75;margin:2px 0 14px;line-height:1.4}
.tomc-g{position:absolute;left:0;right:0;height:0;border-top:1px solid var(--grid)}
.tomc-g span{position:absolute;right:calc(100% + 6px);top:-.75em;font-size:11px;line-height:1.4;color:var(--mut);white-space:nowrap}
.tomc-g.z{border-top:1.5px solid currentColor;z-index:1}
.tomc-plot{position:relative;margin:30px 12px 0 40px}
.tomc-row{position:absolute;inset:0;display:flex;align-items:flex-end;gap:4px}
.tomc-c{position:relative;flex:1 1 0;height:100%;display:flex;align-items:flex-end;justify-content:center;outline:none}
.tomc-b{position:relative;width:100%;max-width:40px;background:var(--ctx);border-radius:4px 4px 0 0}
.tomc-sg .tomc-b{position:absolute;left:50%;transform:translateX(-50%)}
.tomc-b.n{border-radius:0 0 4px 4px}
.tomc-c.h .tomc-b{background:var(--hi)}
.tomc-b.e{background:repeating-linear-gradient(135deg,var(--ctx) 0 3px,transparent 3px 6px);box-shadow:inset 0 0 0 1.5px var(--ctx)}
.tomc-c.h .tomc-b.e{background:repeating-linear-gradient(135deg,var(--hi) 0 3px,transparent 3px 6px);box-shadow:inset 0 0 0 1.5px var(--hi)}
.tomc-o{position:absolute;bottom:0;left:50%;transform:translateX(-50%);width:100%;max-width:40px;border:1.5px dashed var(--mut);border-bottom:0;border-radius:4px 4px 0 0}
.tomc-v{position:absolute;bottom:calc(100% + 4px);left:50%;transform:translateX(-50%);font-size:12px;font-weight:700;white-space:nowrap}
.tomc-v.u{bottom:auto;top:calc(100% + 4px)}
.tomc-c.h .tomc-v{color:var(--hi)}
.tomc-o .tomc-v{opacity:.7}
.tomc-x{display:flex;gap:4px;margin:6px 12px 0 40px}
.tomc-x>span{flex:1 1 0;text-align:center;font-size:11px;line-height:1.3;color:var(--mut)}
.tomc-x>span.h{color:var(--hi);font-weight:700}
.tomc-x small{display:block;font-size:10.5px}
.tomc-w .tomc-row,.tomc-w.tomc-x{gap:14px}
.tomc-w .tomc-b,.tomc-w .tomc-o,.tomc-st{max-width:84px}
.tomc-w .tomc-v{font-size:13px}
.tomc-st{display:flex;flex-direction:column-reverse;width:100%}
.tomc-s{display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:#fff;overflow:hidden;white-space:nowrap}
.tomc-s+.tomc-s{border-bottom:2px solid var(--background-color,#fff)}
.tomc-s:last-child{border-radius:4px 4px 0 0;position:relative;overflow:visible}
.tomc-s.k-ctx{background:var(--ctx)}.tomc-s.k-soft{background:var(--soft);color:inherit;font-weight:500}.tomc-c.h .tomc-s.k-ctx{background:var(--hi)}
.tomc-tip{position:absolute;bottom:calc(100% + 8px);left:50%;transform:translateX(-50%);background:var(--text-color,#05051c);color:var(--background-color,#fff);font-size:12px;line-height:1.35;font-weight:400;padding:6px 9px;border-radius:6px;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .15s;z-index:5}
.tomc-tip.l{left:0;transform:none}.tomc-tip.r{left:auto;right:0;transform:none}
.tomc [tabindex]:hover .tomc-tip,.tomc [tabindex]:focus .tomc-tip{opacity:1}
.tomc-lg{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:.78em;opacity:.85;margin:12px 0 0;padding:0;list-style:none}
.tomc-lg li{display:flex;align-items:center;gap:6px;margin:0}
.tomc-k{width:12px;height:12px;border-radius:3px;background:var(--ctx);flex:none}
.tomc-k.hi{background:var(--hi)}.tomc-k.soft{background:var(--soft)}
.tomc-k.ghost{background:none;border:1.5px dashed var(--mut)}
.tomc-k.est{background:repeating-linear-gradient(135deg,var(--ctx) 0 2px,transparent 2px 4px);box-shadow:inset 0 0 0 1.5px var(--ctx)}
.tomc-k.esthi{background:repeating-linear-gradient(135deg,var(--hi) 0 2px,transparent 2px 4px);box-shadow:inset 0 0 0 1.5px var(--hi)}
.tomc-k.dot,.tomc-k.dothi{border-radius:50%}.tomc-k.dothi{background:var(--hi)}
.tomc-f{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px 16px;font-size:.75em;opacity:.85;margin-top:12px;padding-top:8px;border-top:1px solid var(--grid)}
.tomc-f a{font-weight:700;color:inherit}
.tomc-f summary{cursor:pointer;font-weight:600}
.tomc-f table{width:100%;border-collapse:collapse;margin-top:8px;font-size:1.25em}
.tomc-f th,.tomc-f td{padding:6px 8px;border-bottom:1px solid var(--grid);text-align:right}
.tomc-f th:first-child,.tomc-f td:first-child{text-align:left}
.tomc-sc{position:relative;height:300px;margin:26px 12px 0 40px;border-left:1.5px solid currentColor;border-bottom:1.5px solid currentColor}
.tomc-vg{position:absolute;top:0;bottom:0;width:0;border-left:1px solid var(--grid)}
.tomc-vg span{position:absolute;top:calc(100% + 6px);transform:translateX(-50%);font-size:11px;color:var(--mut);white-space:nowrap}
.tomc-rx{position:absolute;top:0;bottom:0;width:0;border-left:1.5px dashed var(--mut)}
.tomc-ry{position:absolute;left:0;right:0;height:0;border-top:1.5px dashed var(--mut)}
.tomc-rl{position:absolute;top:2px;font-size:11px;color:var(--mut);white-space:nowrap;font-weight:500}
.tomc-q{position:absolute;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--mut);line-height:1.3;opacity:.8}
.tomc-p{position:absolute;width:0;height:0;outline:none}
.tomc-p i{position:absolute;width:14px;height:14px;left:-7px;top:-7px;border-radius:50%;background:var(--ctx);box-shadow:0 0 0 2px var(--background-color,#fff)}
.tomc-p.h i{width:18px;height:18px;left:-9px;top:-9px;background:var(--hi)}
.tomc-p::after{content:"";position:absolute;width:32px;height:32px;left:-16px;top:-16px}
.tomc-p .tomc-tip{bottom:16px}
.tomc-pl{position:absolute;font-size:12.5px;font-weight:500;white-space:nowrap;line-height:1.2}
.tomc-pl.r{left:12px;top:-.62em}.tomc-pl.l{right:12px;top:-.62em}.tomc-pl.b{top:11px;left:0;transform:translateX(-50%)}.tomc-pl.a{bottom:11px;left:0;transform:translateX(-50%)}
.tomc-p.h .tomc-pl{font-weight:800;color:var(--hi);font-size:14px}
.tomc-pl small{display:block;font-size:11px;font-weight:400;opacity:.75}
.tomc-ya{position:absolute;left:-40px;top:-22px;font-size:11px;color:var(--mut);white-space:nowrap}
.tomc-xa{text-align:right;font-size:11px;color:var(--mut);margin:26px 12px 0 0}
.tomc-dr{display:grid;grid-template-columns:100px 1fr 70px;align-items:center;gap:10px;padding:14px 0 12px;border-bottom:1px solid var(--grid)}
.tomc-dn{font-size:.88em;font-weight:700;line-height:1.2}
.tomc-dn small{display:block;font-weight:400;opacity:.7;font-size:.85em}
.tomc-tr{position:relative;height:34px}
.tomc-db{position:absolute;top:50%;height:0;outline:none}
.tomc-db .ln{position:absolute;left:0;right:0;top:-2px;height:4px;border-radius:2px;background:linear-gradient(to right,var(--soft),var(--ctx))}
.tomc-db.h .ln{background:linear-gradient(to right,var(--soft),var(--hi))}
.tomc-db .d0,.tomc-db .d1{position:absolute;top:-8px;width:16px;height:16px;border-radius:50%;box-shadow:0 0 0 2px var(--background-color,#fff)}
.tomc-db .d0{left:-8px;background:var(--ctx)}.tomc-db .d1{right:-8px;background:var(--hi)}
.tomc-db .n0,.tomc-db .n1{position:absolute;top:-27px;font-size:11.5px;white-space:nowrap}
.tomc-db .n0{left:0;transform:translateX(-50%);color:var(--mut)}.tomc-db .n0.u{top:12px}
.tomc-db .n1{right:0;transform:translateX(50%);color:var(--hi);font-weight:700}
.tomc-db .tomc-tip{bottom:14px}
.tomc-db::after{content:"";position:absolute;left:-10px;right:-10px;top:-16px;height:32px}
.tomc-dl{justify-self:end;font-size:.8em;font-weight:700;padding:3px 8px;border-radius:999px;background:var(--grid);white-space:nowrap}
.tomc-dl.h{background:var(--hi);color:#fff}
.tomc-ds{display:grid;grid-template-columns:100px 1fr 70px;gap:10px;margin-top:6px}
.tomc-ds div{position:relative;height:16px}
.tomc-ds div span{position:absolute;transform:translateX(-50%);font-size:11px;color:var(--mut)}
.tomc-tk{background:repeating-linear-gradient(to right,var(--grid) 0 1px,transparent 1px 100%)}
.tomc-hr{display:grid;grid-template-columns:minmax(0,150px) 1fr;align-items:center;gap:12px;padding:7px 0;outline:none;position:relative}
.tomc-hl{font-size:.85em;line-height:1.25;font-weight:500}
.tomc-hr.h .tomc-hl{font-weight:800;color:var(--hi)}
.tomc-ht{position:relative;height:22px}.tomc-hi{position:absolute;top:0;bottom:0}
.tomc-hz{position:absolute;top:-7px;bottom:-7px;width:0;border-left:1.5px solid currentColor}
.tomc-hb{position:absolute;top:0;bottom:0;background:var(--ctx);border-radius:0 4px 4px 0}
.tomc-hb.n{border-radius:4px 0 0 4px}
.tomc-hr.h .tomc-hb{background:var(--hi)}
.tomc-hv{position:absolute;left:calc(100% + 6px);top:50%;transform:translateY(-50%);font-size:12.5px;font-weight:700;white-space:nowrap}
.tomc-hb.n .tomc-hv{left:auto;right:calc(100% + 6px)}
.tomc-hr.h .tomc-hv{color:var(--hi)}
.tomc-hr .tomc-tip{left:auto;right:0;transform:none;bottom:calc(100% - 4px)}
.tomc-sp{display:flex;height:46px;border-radius:6px;overflow:hidden;margin-top:6px}
.tomc-sp>div{position:relative;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;padding:0 8px;min-width:0;color:#fff;font-size:12px;line-height:1.2;white-space:nowrap;overflow:hidden;outline:none}
.tomc-sp>div+div{border-left:2px solid var(--background-color,#fff)}
.tomc-sp b{font-size:14px}
.tomc-sp .k-hi{background:var(--hi)}.tomc-sp .k-ctx{background:var(--ctx)}.tomc-sp .k-mid{background:var(--mid)}.tomc-sp .k-soft{background:var(--soft);color:inherit}
.tomc-k.mid{background:var(--mid)}
.tomc-lg b{font-weight:700;margin-left:2px}
@media (max-width:520px){.tomc-hr{grid-template-columns:minmax(0,104px) 1fr;gap:8px}.tomc-hl{font-size:.78em}.tomc-hv{font-size:11.5px}.tomc-sp>div{padding:0 5px}.tomc-sp span.nm{display:none}}
@media (max-width:520px){.tomc-yy{display:none}.tomc-x.y>span::before{content:"\\2019"}.tomc-q,.tomc-pl small,.tomc-dn small{display:none}.tomc-w .tomc-row,.tomc-w.tomc-x{gap:8px}.tomc-v,.tomc-w .tomc-v{font-size:11px}.tomc-s{font-size:10.5px}.tomc-dr,.tomc-ds{grid-template-columns:76px 1fr 58px;gap:8px}.tomc-plot,.tomc-sc{margin-left:36px}.tomc-x{margin-left:36px}}
</style>`.replace(/\n/g, '');

const tip = (i, n) => (i === 0 ? ' l' : i === n - 1 ? ' r' : '');

function legendHtml(items) {
  if (!items?.length) return '';
  return `<ul class="tomc-lg">${items.map((l) => `<li><span class="tomc-k ${esc(l.key || 'ctx')}"></span>${esc(l.text)}</li>`).join('')}</ul>`;
}

function footHtml(c, headers, rows) {
  const src = (c.source || []).map((s) => `<a href="${esc(s.url)}">${esc(s.text)}</a>`).join(', ');
  const table = `<table><thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  return `<div class="tomc-f"><span>${src ? 'Source: ' + src : ''}${c.note ? (src ? '. ' : '') + esc(c.note) : ''}</span><details><summary>Show the numbers</summary>${table}</details></div>`;
}

const head = (c) => `<span class="tomc-t">${esc(c.title)}</span>${c.dek ? `<span class="tomc-d">${esc(c.dek)}</span>` : ''}`;
const fig = (c, inner) => `:::html\n${CSS}<figure class="tomc" role="group" aria-label="${esc(c.title)}" style="margin:1.6em 0;padding:0">${head(c)}${inner}</figure>\n:::`;

function xLabels(points, wide) {
  const years = !wide && points.length > 8 && points.every((p) => /^\d{4}$/.test(p.label));
  return `<div class="tomc-x${wide ? ' tomc-w' : ''}${years ? ' y' : ''}" aria-hidden="true">${points.map((p) => {
    const lab = years ? `<span class="tomc-yy">${p.label.slice(0, 2)}</span>${p.label.slice(2)}` : esc(p.label);
    return `<span${p.hi ? ' class="h"' : ''}>${lab}${p.sub && wide ? `<small>${esc(p.sub)}</small>` : ''}</span>`;
  }).join('')}</div>`;
}

function gridLines(ticks, lo, hi, f, zero) {
  return ticks.map((t) => `<div class="tomc-g${zero && t === 0 ? ' z' : ''}" style="bottom:${pct(((t - lo) / (hi - lo)) * 100)}"><span>${fmtNum(t, { ...f, plus: f.plus, decimals: Number.isInteger(t) ? 0 : f.decimals })}</span></div>`).join('');
}

function columns(c) {
  const f = c.fmt || {};
  const pts = c.points;
  const vals = pts.flatMap((p) => [p.value, p.overlay ?? p.value]);
  const minV = Math.min(0, ...vals), maxV = Math.max(0, ...vals);
  const step = niceStep(maxV - minV, minV < 0 ? 4 : 4);
  const hi = maxV > 0 ? Math.ceil((maxV * 1.08) / step) * step : 0;
  const lo = minV < 0 ? Math.floor((minV * 1.12) / step) * step : 0;
  const span = hi - lo, z = ((0 - lo) / span) * 100;
  const ticks = [];
  for (let t = lo; t <= hi + 1e-9; t += step) ticks.push(+t.toFixed(6));
  const wide = pts.length <= 6;
  const signed = lo < 0;
  const n = pts.length;
  const cols = pts.map((p, i) => {
    const lab = fmtNum(p.value, f);
    const val = p.show || p.hi || wide ? `<span class="tomc-v${p.value < 0 ? ' u' : ''}">${lab}</span>` : '';
    const tipText = `<b>${esc(p.label)}${p.sub ? ' ' + esc(p.sub) : ''}</b> · ${lab}${p.tip ? '<br>' + esc(p.tip) : ''}`;
    let mark;
    if (p.ghost) {
      mark = `<div class="tomc-o" style="height:${pct((Math.abs(p.value) / span) * 100)};bottom:${pct(z)}">${val}</div>`;
    } else {
      const h = pct((Math.abs(p.value) / span) * 100);
      const pos = signed ? (p.value < 0 ? `top:${pct(100 - z)};` : `bottom:${pct(z)};`) : '';
      const ov = p.overlay != null ? `<div class="tomc-o" style="height:${pct((p.overlay / span) * 100)};bottom:${pct(z)}"></div>` : '';
      mark = `${ov}<div class="tomc-b${p.est ? ' e' : ''}${p.value < 0 ? ' n' : ''}" style="${pos}height:${h}">${val}</div>`;
    }
    return `<div class="tomc-c${p.hi ? ' h' : ''}" tabindex="0">${mark}<span class="tomc-tip${tip(i, n)}">${tipText}</span></div>`;
  }).join('');
  const plot = `<div class="tomc-plot${wide ? ' tomc-w' : ''}${signed ? ' tomc-sg' : ''}" style="height:${c.height || 250}px${signed ? '' : ';border-bottom:1.5px solid currentColor'}">${gridLines(ticks.filter((t) => signed || t !== 0), lo, hi, f, signed)}${signed ? '' : `<div class="tomc-g" style="bottom:0;border:0"><span>0</span></div>`}<div class="tomc-row">${cols}</div></div>`;
  const legend = c.legend || autoLegendColumns(pts);
  const rows = pts.map((p) => [p.label + (p.sub ? ' ' + p.sub : ''), fmtNum(p.value, f) + (p.overlay != null ? ` (${fmtNum(p.overlay, f)})` : ''), p.est ? 'Estimate/forecast' : p.ghost ? 'Comparison' : ''].filter((x, k) => k < 2 || pts.some((q) => q.est || q.ghost)));
  const hdr = ['', c.valueHeader || 'Value'].concat(pts.some((q) => q.est || q.ghost) ? ['Note'] : []);
  return fig(c, plot + xLabels(pts, wide) + legendHtml(legend) + footHtml(c, hdr, rows));
}

function autoLegendColumns(pts) {
  if (!pts.some((p) => p.est || p.ghost || p.overlay != null)) return null;
  const l = [{ key: 'ctx', text: 'Reported' }];
  if (pts.some((p) => p.est && !p.hi)) l.push({ key: 'est', text: 'Estimate or forecast' });
  if (pts.some((p) => p.hi)) l.push({ key: pts.some((p) => p.hi && p.est) ? 'esthi' : 'hi', text: 'Latest' });
  if (pts.some((p) => p.ghost || p.overlay != null)) l.push({ key: 'ghost', text: 'For comparison' });
  return l;
}

function stacked(c) {
  const f = c.fmt || {};
  const pts = c.points;
  const totals = pts.map((p) => p.values.reduce((a, b) => a + b, 0));
  const maxV = Math.max(...totals);
  const step = niceStep(maxV, 4);
  const hi = Math.ceil((maxV * 1.1) / step) * step;
  const ticks = [];
  for (let t = step; t <= hi + 1e-9; t += step) ticks.push(+t.toFixed(6));
  const n = pts.length;
  const cols = pts.map((p, i) => {
    const tot = totals[i];
    const segs = p.values.map((v, k) => {
      const key = c.series[k]?.key || (k === 0 ? 'ctx' : 'soft');
      const last = k === p.values.length - 1;
      return `<div class="tomc-s k-${esc(key)}" style="height:${pct((v / tot) * 100)}">${(v / hi) * (c.height || 270) > 18 ? fmtNum(v, f) : ''}${last ? `<span class="tomc-v">${fmtNum(tot, { ...f, decimals: Number.isInteger(tot) ? 0 : f.decimals })}</span>` : ''}</div>`;
    }).join('');
    const tipText = `<b>${esc(p.label)}${p.sub ? ' ' + esc(p.sub) : ''}</b> · ${fmtNum(tot, f)}<br>${c.series.map((s, k) => `${esc(s.name)} ${fmtNum(p.values[k], f)}`).join(' · ')}`;
    return `<div class="tomc-c${p.hi ? ' h' : ''}" tabindex="0"><div class="tomc-st" style="height:${pct((tot / hi) * 100)}">${segs}</div><span class="tomc-tip${tip(i, n)}">${tipText}</span></div>`;
  }).join('');
  const plot = `<div class="tomc-plot tomc-w" style="height:${c.height || 270}px;border-bottom:1.5px solid currentColor"><div class="tomc-g" style="bottom:0;border:0"><span>0</span></div>${gridLines(ticks, 0, hi, f)}<div class="tomc-row">${cols}</div></div>`;
  const legend = c.legend || c.series.map((s, k) => ({ key: s.key || (k === 0 ? 'ctx' : 'soft'), text: s.name }));
  const rows = pts.map((p, i) => [p.label + (p.sub ? ' ' + p.sub : ''), fmtNum(totals[i], f), ...p.values.map((v) => fmtNum(v, f))]);
  return fig(c, plot + xLabels(pts, true) + legendHtml(legend) + footHtml(c, ['', 'Total', ...c.series.map((s) => s.name)], rows));
}

function scatter(c) {
  const X = c.x, Y = c.y;
  const px = (v) => ((v - X.min) / (X.max - X.min)) * 100;
  const py = (v) => ((v - Y.min) / (Y.max - Y.min)) * 100;
  let h = `<span class="tomc-ya">${esc(Y.label)}</span>`;
  h += (Y.ticks || []).map((t) => `<div class="tomc-g" style="bottom:${pct(py(t))}${t === Y.min ? ';border:0' : ''}"><span>${fmtNum(t, { ...Y.fmt, decimals: 0 })}</span></div>`).join('');
  h += (X.ticks || []).map((t) => `<div class="tomc-vg" style="left:${pct(px(t))}"><span>${fmtNum(t, { ...X.fmt, decimals: 0 })}</span></div>`).join('');
  if (c.ref) {
    h += `<div class="tomc-rx" style="left:${pct(px(c.ref.x))}"></div><div class="tomc-ry" style="bottom:${pct(py(c.ref.y))}"></div>`;
    if (c.ref.label) h += px(c.ref.x) > 60 ? `<span class="tomc-rl" style="right:calc(${pct(100 - px(c.ref.x))} + 6px)">${esc(c.ref.label)}</span>` : `<span class="tomc-rl" style="left:calc(${pct(px(c.ref.x))} + 6px)">${esc(c.ref.label)}</span>`;
  }
  const q = c.corners || {};
  if (q.tl) h += `<span class="tomc-q" style="left:8px;top:6px">${esc(q.tl)}</span>`;
  if (q.tr) h += `<span class="tomc-q" style="right:8px;top:24px;text-align:right">${esc(q.tr)}</span>`;
  if (q.bl) h += `<span class="tomc-q" style="left:8px;bottom:6px">${esc(q.bl)}</span>`;
  if (q.br) h += `<span class="tomc-q" style="right:6px;bottom:6px;text-align:right">${esc(q.br)}</span>`;
  const sorted = [...c.points].sort((a, b) => (a.hi ? 1 : 0) - (b.hi ? 1 : 0));
  h += sorted.map((p) => {
    const x = px(p.x);
    const tipCls = x < 20 ? ' l' : x > 80 ? ' r' : '';
    const pos = p.pos || (x > 75 ? 'l' : 'r');
    const val = `${fmtNum(p.x, X.fmt)} · ${fmtNum(p.y, { plus: true, ...Y.fmt })}`;
    return `<div class="tomc-p${p.hi ? ' h' : ''}" style="left:${pct(x)};bottom:${pct(py(p.y))}" tabindex="0"><i></i><span class="tomc-pl ${pos}">${esc(p.label)}${p.hi ? `<small>${esc(val)}</small>` : ''}</span><span class="tomc-tip${tipCls}"><b>${esc(p.label)}</b> · ${esc(val)}</span></div>`;
  }).join('');
  const plot = `<div class="tomc-sc" style="height:${c.height || 300}px">${h}</div><div class="tomc-xa">${esc(X.label)} →</div>`;
  const rows = c.points.map((p) => [p.label, fmtNum(p.x, X.fmt), fmtNum(p.y, { plus: true, ...Y.fmt })]);
  return fig(c, plot + legendHtml(c.legend) + footHtml(c, ['', X.label, Y.label], rows));
}

function dumbbell(c) {
  const f = c.fmt || {};
  const px = (v) => ((v - c.min) / (c.max - c.min)) * 100;
  const ticks = c.ticks || [];
  const tickBg = ticks.length > 1 ? `background:repeating-linear-gradient(to right,var(--grid) 0 1px,transparent 1px ${pct(100 / (ticks.length - 1))})` : '';
  const rows = c.rows.map((r) => {
    const a = px(Math.min(r.from, r.to)), b = px(Math.max(r.from, r.to));
    const close = b - a < 14;
    const d = r.to - r.from;
    const dTxt = `${d > 0 ? '+' : d < 0 ? '−' : '±'}${Math.abs(d).toFixed(f.decimals ?? 1)}${c.deltaSuffix ?? ''}`;
    const tipCls = a < 20 ? ' l' : b > 80 ? ' r' : '';
    return `<div class="tomc-dr"><div class="tomc-dn">${esc(r.label)}${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</div><div class="tomc-tr" style="${tickBg}"><div class="tomc-db${r.hi ? ' h' : ''}" style="left:${pct(a)};right:${pct(100 - b)}" tabindex="0"><span class="ln"></span><span class="d0"${r.to < r.from ? ' style="left:auto;right:-8px"' : ''}></span><span class="d1"${r.to < r.from ? ' style="right:auto;left:-8px"' : ''}></span><span class="n0${close ? ' u' : ''}">${fmtNum(r.from, f)}</span><span class="n1">${fmtNum(r.to, f)}</span><span class="tomc-tip${tipCls}"><b>${esc(r.label)}</b> · ${fmtNum(r.from, f)} → ${fmtNum(r.to, f)}</span></div></div><div class="tomc-dl${r.hi ? ' h' : ''}">${dTxt}</div></div>`;
  }).join('');
  const scale = `<div class="tomc-ds" aria-hidden="true"><i></i><div>${ticks.map((t) => `<span style="left:${pct(px(t))}">${fmtNum(t, { ...f, decimals: 0 })}</span>`).join('')}</div><i></i></div>`;
  const legend = c.legend || [{ key: 'dot', text: c.from }, { key: 'dothi', text: c.to }];
  const data = c.rows.map((r) => [r.label, fmtNum(r.from, f), fmtNum(r.to, f)]);
  return fig(c, rows + scale + legendHtml(legend) + footHtml(c, ['', c.from, c.to], data));
}

function hbars(c) {
  const f = c.fmt || {};
  const vals = c.rows.map((r) => r.value);
  const minV = Math.min(0, ...vals), maxV = Math.max(0, ...vals);
  // value labels get room at each end that has bars, sized to the longest label
  // (about 7.5px a character at 12.5px bold, plus the 6px gap), so they never clip
  const room = Math.max(46, Math.ceil(Math.max(...vals.map((v) => fmtNum(v, f).length)) * 7.5) + 8);
  const lo = minV, hi = maxV;
  const span = hi - lo || 1, z = ((0 - lo) / span) * 100;
  const rows = c.rows.map((r) => {
    const w = (Math.abs(r.value) / span) * 100;
    const pos = r.value < 0 ? `right:${pct(100 - z)}` : `left:${pct(z)}`;
    const lab = fmtNum(r.value, f);
    return `<div class="tomc-hr${r.hi ? ' h' : ''}" tabindex="0"><span class="tomc-hl">${esc(r.label)}</span><div class="tomc-ht"><div class="tomc-hi" style="left:${minV < 0 ? room : 0}px;right:${maxV > 0 ? room : 0}px">${minV < 0 ? `<div class="tomc-hz" style="left:${pct(z)}"></div>` : ''}<div class="tomc-hb${r.value < 0 ? ' n' : ''}" style="${pos};width:${pct(w)}"><span class="tomc-hv">${lab}</span></div></div></div>${r.tip ? `<span class="tomc-tip"><b>${esc(r.label)}</b> · ${lab}<br>${esc(r.tip)}</span>` : ''}</div>`;
  }).join('');
  const data = c.rows.map((r) => [r.label, fmtNum(r.value, f)]);
  return fig(c, `<div style="margin-top:4px">${rows}</div>` + legendHtml(c.legend) + footHtml(c, ['', c.valueHeader || 'Value'], data));
}

function split(c) {
  const f = c.fmt || {};
  const total = c.parts.reduce((a, p) => a + p.value, 0);
  const greys = ['ctx', 'mid', 'soft', 'mid'];
  let g = 0;
  const parts = c.parts.map((p) => ({ ...p, key: p.key || (p.hi ? 'hi' : greys[g++ % greys.length]), w: (p.value / total) * 100 }));
  const bar = parts.map((p) => `<div class="k-${p.key}" style="width:${pct(p.w)}" title="${esc(p.label)}: ${esc(fmtNum(p.value, f))}">${p.w >= 11 ? `<b>${fmtNum(p.value, f)}</b><span class="nm">${esc(p.label)}</span>` : ''}</div>`).join('');
  const legend = `<ul class="tomc-lg" style="opacity:1">${parts.map((p) => `<li><span class="tomc-k ${p.key === 'ctx' ? '' : p.key}"></span>${esc(p.label)} <b>${fmtNum(p.value, f)}</b></li>`).join('')}</ul>`;
  const data = parts.map((p) => [p.label, fmtNum(p.value, f)]);
  return fig(c, `<div class="tomc-sp">${bar}</div>` + legend + footHtml(c, ['', c.valueHeader || 'Share'], data));
}

const spec = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const out = spec.map((c) => {
  if (!c.title) throw new Error('every chart needs a title (the finding)');
  if (c.type === 'columns') return columns(c);
  if (c.type === 'stacked') return stacked(c);
  if (c.type === 'scatter') return scatter(c);
  if (c.type === 'dumbbell') return dumbbell(c);
  if (c.type === 'hbars') return hbars(c);
  if (c.type === 'split') return split(c);
  throw new Error(`unknown chart type "${c.type}"`);
});
console.log(out.join('\n\n'));
