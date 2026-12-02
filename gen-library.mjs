// Writes library.js for running MameCraft straight from disk (file://) where api.php cannot run.
// Same scan as api.php: roms/<system>/, installed cores in cores/, memory readers in states/. Run: node gen-library.mjs
import fs from 'fs';
import path from 'path';
const root = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1'));
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'cores/cores.json'), 'utf8'));
const names = fs.existsSync(path.join(root, 'cores/names.json')) ? JSON.parse(fs.readFileSync(path.join(root, 'cores/names.json'), 'utf8')) : {};
const out = { data: cfg.data, systems: [] };
const isFile = p => fs.existsSync(p) && fs.statSync(p).isFile();

for (const s of cfg.systems) {
  const cores = [...(s.cores || [])];
  const map = {};
  if (s.engine === 'wasm') {
    const known = new Set(cores.map(c => c.id));
    const cdir = path.join(root, 'cores');
    for (const id of fs.readdirSync(cdir)) {
      const d = path.join(cdir, id);
      if (!fs.statSync(d).isDirectory() || known.has(id) || !isFile(`${d}/${id}.wasm`) || !isFile(`${d}/${id}.js`)) continue;
      const list = isFile(`${d}/${id}.games`) ? `${d}/${id}.games` : isFile(`${d}/games.txt`) ? `${d}/games.txt` : null;
      if (list) cores.push({ id, games: fs.readFileSync(list, 'utf8').split(/\r?\n/).map(x => x.trim()).filter(Boolean) });
    }
    for (const c of cores) for (const g of c.games || []) if (!(g in map)) map[g] = c.id;
  }
  const installed = Object.fromEntries(cores.map(c => [c.id, isFile(path.join(root, 'cores', c.id, c.id + '.wasm'))]));
  const dir = path.join(root, 'roms', s.id);
  const games = [];
  if (fs.existsSync(dir)) {
    for (const f of fs.readdirSync(dir)) {
      if (f.startsWith('.') || /^readme/i.test(f)) continue;
      const ext = path.extname(f).slice(1).toLowerCase();
      if (!s.ext.includes(ext)) continue;
      const stem = path.basename(f, path.extname(f)).toLowerCase();
      let name = path.basename(f, path.extname(f));
      name = name.replace(/\s*[(\[][^)\]]*[)\]]/g, '').trim() || name;
      const game = { file: f, title: name, size: fs.statSync(path.join(dir, f)).size };
      if (s.engine === 'wasm') {
        if (map[stem] && installed[map[stem]]) game.core = map[stem]; else game.nocore = true;
        game.agent = isFile(path.join(root, 'states', stem + '.lua'));
        game.kind = names[stem] && names[stem][4] !== 'c' ? 'arcade' : 'computer';
        const n = names[stem];
        if (n) { game.name = n[0]; game.year = n[1]; game.maker = n[2]; game.parent = n[3]; }
        const img = {};
        for (const cand of [stem, game.parent || '']) {
          if (!cand) continue;
          for (const [kind, slot] of [['select', 'tile'], ['artpreview', 'tile2'], ['logo', 'logo'], ['icons', 'icon']]) {
            if (img[slot]) continue;
            for (const x of ['png', 'jpg', 'ico']) if (isFile(path.join(root, 'images', kind, `${cand}.${x}`))) { img[slot] = `images/${kind}/${cand}.${x}`; break; }
          }
        }
        if (Object.keys(img).length) game.img = img;
      }
      games.push(game);
    }
  }
  games.sort((a, b) => (a.name || a.title).localeCompare(b.name || b.title, undefined, { sensitivity: 'base' }));
  const o = { ...s, games, coreCount: cores.length, coresInstalled: Object.values(installed).filter(Boolean).length };
  delete o.cores;
  if (s.engine === 'wasm') {
    const arc = games.filter(x => (x.kind || 'arcade') === 'arcade'), sys = games.filter(x => (x.kind || 'arcade') !== 'arcade');
    out.systems.push({ ...o, games: arc, name: 'Arcade (MAME 0.289)', label: 'Arcade', sub: 'MAME 0.289 arcade machines', dir: s.id });
    out.systems.push({ ...o, games: sys, id: s.id + 'sys', name: 'Computers & consoles (MAME 0.289)', label: 'Computers & consoles', sub: 'MAME 0.289 systems', dir: s.id });
  } else out.systems.push(o);
}
fs.writeFileSync(path.join(root, 'library.js'), 'window.CRAFT_LIBRARY = ' + JSON.stringify(out) + ';\n');
console.log('library.js:', out.systems.reduce((n, s) => n + s.games.length, 0), 'games');
