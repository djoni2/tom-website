// Builds the house-style HTML tables as :::html fences, ready to paste into a draft.
// Usage: node make-table.mjs spec.json > tables.md
// Or import { renderTable } to get one table's HTML (no fence), as
// blog-writer/scripts/update-trail-closures.mjs does.
//
// spec.json is an array of tables:
// [
//   { "type": "table", "caption": "Madeira's airports, September 2026",
//     "columns": ["", "Madeira", "Porto Santo"],
//     "wasLabel": "Sept 2025",
//     "rows": [
//       ["Passengers", {"v": "502,400", "chg": "2.1%"}, {"v": "32,300", "chg": "5.5%"}],
//       ["Seat occupancy", {"v": "88.1%", "was": "86.4%"}, null]
//     ] },
//   { "type": "bars", "caption": "Top countries", "columns": ["Country", "Share"],
//     "unit": "%", "rows": [["United Kingdom", 26.8], ["Germany", 19.7]] }
// ]
// chg "-0.5%" renders red with a down arrow, anything else green with an up arrow.
// was renders a grey "<wasLabel>: <value>" line. note renders a grey line that
// may wrap. null renders a faded n/a. "align": "left" left-aligns every column
// (for text tables); "narrowFirst": true shrinks the first column to its
// content (years, short labels); "id" sets a data-tom attribute on the wrapper.
// pinLink(url, label) gives a red map-pin icon link for a cell.
//
// Look: site-black (#05051c) header band with a red (#c91400) underline; the
// hovered row gets a faint red tint, a red bar on the left and red numbers.
// Under 520px of article width each row label moves above its numbers.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const CSS = `<style>.tomt{container-type:inline-size;margin:1.2em 0;--hd:#05051c;--red:#c91400;--acc:#b31200;--hov:rgba(201,20,0,.055);--ln:rgba(128,128,128,.25);--alt:rgba(128,128,128,.08);--up:#1a7f37;--down:#cf222e;--bar:#8b8b94}.mode-dark .tomt{--acc:#ff6a55;--hov:rgba(236,74,60,.1);--up:#4cc47f;--down:#f0675a;--bar:#6e6e78}.tomt table{width:100%;border-collapse:separate;border-spacing:0;font-size:1em;line-height:1.4;font-variant-numeric:tabular-nums;border:1px solid var(--ln);border-radius:12px;overflow:hidden;margin:0}.tomt caption{caption-side:top;text-align:left;font-size:1.05em;font-weight:700;line-height:1.3;padding:0 0 10px}.tomt th,.tomt td{padding:12px 14px;vertical-align:middle;border:0;transition:background-color .18s,color .18s}.tomt thead th{background:var(--hd);color:#fff;font-weight:700;font-size:.88em;text-align:right;vertical-align:bottom;box-shadow:inset 0 -4px 0 var(--red)}.tomt thead th:first-child,.tomt td:first-child,.tomt .l{text-align:left}.tomt td{border-top:1px solid var(--ln);text-align:right}.tomt td:first-child{font-weight:500}.tomt td strong{font-weight:800;transition:color .18s}.tomt .d{display:block;font-size:.78em;opacity:.7;white-space:nowrap}.tomt .d.up,.tomt .d.down{opacity:1;font-weight:600}.tomt .d.up{color:var(--up)}.tomt .d.down{color:var(--down)}.tomt .d.n{white-space:normal}.tomt.al th,.tomt.al td{text-align:left}.tomt.al td:first-child{width:55%}.tomt.nf td:first-child{width:1%;white-space:nowrap}.tomt .na{opacity:.5}.tomt a.pin{display:inline-flex;vertical-align:-3px;margin-left:6px;color:var(--red);text-decoration:none}.tomt a.pin svg{width:18px;height:18px;fill:currentColor}.tomt a.pin:hover{color:var(--acc)}.tomt .br{display:flex;align-items:center;gap:8px}.tomt .br i{height:12px;background:var(--bar);border-radius:3px}.tomt tbody tr:hover td{background:var(--hov)}.tomt tbody tr:hover td strong{color:var(--acc)}.tomt tbody tr:hover .br i{background:var(--red)}@container (max-width:520px){.tomt.g table,.tomt.g caption,.tomt.g thead,.tomt.g tbody{display:block}.tomt.g table{border:0;border-radius:0;overflow:visible}.tomt.g thead{border-radius:12px 12px 0 0;overflow:hidden}.tomt.g tbody{border:1px solid var(--ln);border-top:0;border-radius:0 0 12px 12px;overflow:hidden}.tomt.g tr{display:grid;grid-template-columns:repeat(var(--cols),minmax(0,1fr))}.tomt.g thead th:first-child{display:none}.tomt.g thead th{padding:9px 8px;font-size:.74em;line-height:1.25}.tomt.g td:first-child{grid-column:1/-1;width:auto;background:var(--alt);font-size:.85em;padding:7px 10px 5px}.tomt.g td{padding:6px 8px 10px}.tomt.g td:not(:first-child){border-top:0}.tomt.g tbody tr:hover td:first-child{background:var(--hov)}}@media (prefers-reduced-motion:reduce){.tomt th,.tomt td,.tomt td strong{transition:none}}</style>`;

const html = (cap, inner, cls = '', attrs = '') =>
  `${CSS}<div class="tomt${cls}"${attrs}><table><caption>${cap}</caption>${inner}</table></div>`;

function cell(c, wasLabel) {
  if (c == null) return `<td class="na">n/a</td>`;
  if (typeof c !== 'object') c = { v: String(c) };
  let extra = '';
  if (c.chg) {
    const down = c.chg.startsWith('-');
    extra = `<span class="d ${down ? 'down' : 'up'}">${down ? '▼ ' + c.chg : '▲ +' + c.chg.replace(/^\+/, '')}</span>`;
  } else if (c.was) {
    extra = `<span class="d">${wasLabel || 'Before'}: ${c.was}</span>`;
  } else if (c.note) {
    extra = `<span class="d n">${c.note}</span>`;
  }
  return `<td><strong>${c.v}</strong>${extra}</td>`;
}

function table(t) {
  const head = t.columns.map(h => `<th scope="col">${h}</th>`).join('');
  const body = t.rows.map(r =>
    `<tr><td>${r[0]}</td>${r.slice(1).map(c => cell(c, t.wasLabel)).join('')}</tr>`).join('');
  return html(t.caption, `<thead><tr>${head}</tr></thead><tbody>${body}</tbody>`,
    ` g${t.align === 'left' ? ' al' : ''}${t.narrowFirst ? ' nf' : ''}`,
    `${t.id ? ` data-tom="${t.id}"` : ''} style="--cols:${t.columns.length - 1}"`);
}

function bars(t) {
  const max = Math.max(...t.rows.map(r => r[1]));
  const unit = t.unit ?? '';
  const head = `<th scope="col">${t.columns[0]}</th><th scope="col" class="l" style="width:55%">${t.columns[1]}</th>`;
  const body = t.rows.map(([label, v]) =>
    `<tr><td>${label}</td><td class="l"><div class="br"><i style="width:${(v / max * 75).toFixed(1)}%"></i><strong>${t.decimals != null ? v.toFixed(t.decimals) : v}${unit}</strong></div></td></tr>`).join('');
  return html(t.caption, `<thead><tr>${head}</tr></thead><tbody>${body}</tbody>`);
}

const PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>';
export const pinLink = (url, label) =>
  `<a class="pin" href="${url}" target="_blank" rel="noopener" aria-label="${label}" title="${label}">${PIN}</a>`;

export const renderTable = (t) => (t.type === 'bars' ? bars(t) : table(t));

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const spec = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  console.log(spec.map(t => `:::html\n${renderTable(t)}\n:::`).join('\n\n'));
}
