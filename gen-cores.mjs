import fs from 'fs';
const p = new URL('./cores/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const cfg = JSON.parse(fs.readFileSync(p + 'cores.json', 'utf8'));
const sys = cfg.systems.find(s => s.id === 'mame');
const seen = new Set(['pacman', 'mspacman', 'jrpacman']);
const cores = [sys.cores[0]];
// Cores already registered keep their order, so a game stays on the core it already runs on; new cores are added after them.
const oldOrder = sys.cores.map(c => c.id);
const rank = n => { const i = oldOrder.indexOf(n); return i < 0 ? 1e6 : i; };
const fams = fs.readdirSync(p, { withFileTypes: true }).filter(d => d.isDirectory() && fs.existsSync(p + d.name + '/' + d.name + '.wasm') && d.name !== 'pacfamily' && d.name !== 'pacmantest').map(d => d.name).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
const info = [];
for (const f of fams) {
  const games = fs.readFileSync(p + f + '/' + f + '.games', 'utf8').split('\n').map(s => s.trim()).filter(g => g && !seen.has(g));
  games.forEach(g => seen.add(g));
  const mb = Math.round(fs.statSync(p + f + '/' + f + '.wasm').size / 1048576);
  if (games.length) { cores.push({ id: f, games, mb }); info.push(f + ':' + mb + 'MB/' + games.length); }
}
sys.cores = cores;
sys.name = 'Arcade (MAME 0.289)';
sys.core = 'pacfamily';
fs.writeFileSync(p + 'cores.json', JSON.stringify(cfg, null, 1));
console.log(cores.length, seen.size, info.join(' '));
