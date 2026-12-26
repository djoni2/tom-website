#!/usr/bin/env node
// Builds the theme's string dictionary `tx` from lang/en.yaml and lang/de.yaml
// into the generated block of templates/@base.twig and templates/tag.twig.
//
//   node tools/build-strings.cjs          rewrite the blocks
//   node tools/build-strings.cjs --check  exit 1 if a block is out of date
//
// Why not Hyvor's `| lang` filter: hosted Hyvor keeps the parsed lang files
// cached, so keys added later come back empty for hours or days (see commit
// 680b0c6). A dictionary inside the templates is live as soon as the theme is.
// Templates read it as tx['key']; {name} placeholders are filled with
// replace({'{name}': value}). Edit the yaml files, never the generated block.
//
// The lang files are flat `key: value` lines (plain, "double" or 'single'
// quoted), the only form they use; anything else stops the build.
// deploy.yml runs this before syncing, so the deployed block always matches.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const TARGETS = ['templates/@base.twig', 'templates/tag.twig'];
const BEGIN = '{# strings:begin';
const END = '{# strings:end #}';

function parse(file) {
  const out = {};
  fs.readFileSync(path.join(ROOT, file), 'utf8').split(/\r?\n/).forEach((line, i) => {
    if (!line.trim() || line.trim().startsWith('#')) return;
    const m = line.match(/^([a-z0-9_]+):\s*(.*?)\s*$/);
    if (!m) throw new Error(`${file}:${i + 1}: not a flat "key: value" line`);
    let v = m[2];
    if (v.startsWith('"')) v = JSON.parse(v);
    else if (v.startsWith("'")) v = v.slice(1, -1).replace(/''/g, "'");
    if (Object.prototype.hasOwnProperty.call(out, m[1])) throw new Error(`${file}:${i + 1}: duplicate key ${m[1]}`);
    out[m[1]] = v;
  });
  return out;
}

const twigString = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const twigMap = (o) => `{\n${Object.entries(o).map(([k, v]) => `  ${twigString(k)}: ${twigString(v)}`).join(',\n')}\n}`;

const en = parse('lang/en.yaml');
const de = parse('lang/de.yaml');
for (const k of Object.keys(de)) if (!(k in en)) throw new Error(`lang/de.yaml: key ${k} is missing in en.yaml`);

const block = `${BEGIN} - generated from lang/*.yaml by tools/build-strings.cjs; edit the yaml, not this block #}
{% if tx is not defined %}
{% set tx = ${twigMap(en)} %}
{% if _lang.code == 'de' %}
{% set tx = tx | merge(${twigMap(de)}) %}
{% endif %}
{% endif %}
${END}`;

const check = process.argv.includes('--check');
let stale = false;
for (const rel of TARGETS) {
  const file = path.join(ROOT, rel);
  const src = fs.readFileSync(file, 'utf8');
  const a = src.indexOf(BEGIN);
  const b = src.indexOf(END);
  if (a < 0 || b < a) throw new Error(`${rel}: no strings:begin/end block`);
  const next = src.slice(0, a) + block + src.slice(b + END.length);
  if (next !== src) {
    stale = true;
    if (!check) fs.writeFileSync(file, next);
  }
  console.log(`${rel}: ${next === src ? 'up to date' : check ? 'OUT OF DATE' : 'written'}`);
}
console.log(`${Object.keys(en).length} keys, ${Object.keys(de).length} German`);
if (check && stale) process.exit(1);
