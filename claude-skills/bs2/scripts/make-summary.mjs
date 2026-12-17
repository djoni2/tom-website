// Builds the article summary box as a :::html fence, ready to paste into a draft
// directly under the H1 (before the lead).
// Usage: node make-summary.mjs spec.json > summary.md
//
// spec.json:
// {
//   "numbers": [                                   // optional: 0, 2 or 3 key figures
//     { "v": "30 m",   "label": "max height in 4 locations" },
//     { "v": "200 m²", "label": "max home on farmland" },
//     { "v": "2027",   "label": "approval expected by March" }
//   ],
//   "points": [                                    // 3-5 points, **bold** allowed
//     "Machico's draft plan would allow buildings of **up to 30 metres** in four locations.",
//     "..."
//   ]
// }
//
// The theme (styles/post.scss, assets/script.js) hides the box in the body,
// adds a red "Summary" button to the top share row and opens the box under
// it: a "SUMMARY" bar (site black, red underline), the numbers as red tiles,
// then the points. No numbers in the spec: the tiles row is left out.
import fs from 'fs';

const file = process.argv[2];
if (!file) {
  console.error('Usage: node make-summary.mjs spec.json');
  process.exit(1);
}
const spec = JSON.parse(fs.readFileSync(file, 'utf8'));

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

const points = spec.points || [];
const numbers = spec.numbers || [];
const errors = [];
if (points.length < 3 || points.length > 5) errors.push(`points: ${points.length}, need 3-5`);
if (numbers.length === 1 || numbers.length > 3) errors.push(`numbers: ${numbers.length}, need 0, 2 or 3`);
for (const n of numbers) {
  if (!n.v || !n.label) errors.push(`number without v or label: ${JSON.stringify(n)}`);
  else if (String(n.v).length > 8) errors.push(`number "${n.v}" is too long for a tile (max 8 characters)`);
}
for (const p of points) {
  if (/[—–]/.test(p)) errors.push(`em/en dash in point: ${p}`);
}
if (errors.length) {
  console.error(errors.map((e) => 'ERROR ' + e).join('\n'));
  process.exit(1);
}

const nums = numbers.length
  ? `<div class="tom-sum__nums">${numbers.map((n) => `<div><b>${esc(n.v)}</b><span>${inline(n.label)}</span></div>`).join('')}</div>`
  : '';
const list = `<ul class="tom-sum__pts">${points.map((p) => `<li>${inline(p)}</li>`).join('')}</ul>`;

process.stdout.write(`:::html\n<div class="tom-sum"><div class="tom-sum__bar">Summary</div>${nums}${list}</div>\n:::\n`);
