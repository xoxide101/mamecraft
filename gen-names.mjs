// Builds cores/names.json (rom short name -> full name, year, maker, parent) from the GAME() lines in the MAME sources.
// Usage: node gen-names.mjs <path to mame/src/mame>
import fs from 'fs';
import path from 'path';
const src = process.argv[2];
if (!src) { console.error('usage: node gen-names.mjs <mame>/src/mame'); process.exit(1); }
const root = new URL('./', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (p.endsWith('.cpp')) files.push(p); } })(src);

// Splits the argument list of a macro call (after the opening paren) at top-level commas, honouring strings and nested parens.
function args(text, i) {
  const out = []; let depth = 0, cur = '', inStr = false;
  for (; i < text.length; i++) {
    const c = text[i];
    if (inStr) { cur += c; if (c === '\\') cur += text[++i]; else if (c === '"') inStr = false; continue; }
    if (c === '"') { inStr = true; cur += c; continue; }
    if (c === '(') { depth++; cur += c; continue; }
    if (c === ')') { if (depth === 0) { out.push(cur.trim()); return out; } depth--; cur += c; continue; }
    if (c === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  return null;
}
const str = s => { const m = /^"((?:[^"\\]|\\.)*)"$/s.exec((s || '').replace(/"\s*"/g, '')); return m ? m[1].replace(/\\(.)/g, '$1') : null; };

const names = {};
const re = /^[ \t]*(GAME|GAMEL|GAMEB|COMP|CONS|SYST)\s*\(/gm;
for (const f of files) {
  const t = fs.readFileSync(f, 'utf8');
  let m;
  while ((m = re.exec(t))) {
    const a = args(t, re.lastIndex);
    if (!a) continue;
    const off = m[1] === 'GAMEB' ? 1 : 0;
    const [year, name, parent] = a;
    const maker = str(a[8 + off]), full = str(a[9 + off]);
    if (!/^\w+$/.test(name || '') || full === null) continue;
    if (!(name in names)) names[name] = [full, (year || '').replace(/[^\d?]/g, ''), maker || '', /^\w+$/.test(parent) && parent !== '0' ? parent : '', /^(COMP|CONS|SYST)$/.test(m[1]) ? 'c' : ''];
  }
}
fs.writeFileSync(root + 'cores/names.json', JSON.stringify(names));
console.log(Object.keys(names).length, 'names from', files.length, 'files');
