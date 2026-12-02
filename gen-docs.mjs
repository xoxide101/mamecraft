import fs from 'fs';
const root = new URL('./', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const cfg = JSON.parse(fs.readFileSync(root + 'cores/cores.json', 'utf8'));
const cores = cfg.systems.find(s => s.id === 'mame').cores;
const rows = [];
for (const c of cores) {
  const zip = root + `dist/mame-0.289-${c.id}-wasm.zip`;
  const wasm = root + `cores/${c.id}/${c.id}.wasm`;
  rows.push(`| \`${c.id}\` | ${c.games.length} | ${Math.round(fs.statSync(wasm).size / 1048576)} MB | ${(fs.statSync(zip).size / 1048576).toFixed(1)} MB | \`mame-0.289-${c.id}-wasm.zip\` |`);
}
const out = `# MAME 0.289 WebAssembly cores

Prebuilt browser builds of **MAME 0.289**, one per maker family, published as release assets. Each zip holds \`<id>.js\` + \`<id>.wasm\` (an Emscripten module). Games per core are listed in \`cores/cores.json\` (\`cores[].games\`).

A game is assigned to the first core that lists it. Left out on purpose: 3D-era boards, laserdisc and CHD-based games, and \`src/mame/shared\` (helper code with no games).

| Core id | Games | .wasm size | Download (zip) | Release asset |
|---|---|---|---|---|
${rows.join('\n')}

Total: ${cores.length} cores, ${cores.reduce((a, c) => a + c.games.length, 0)} game entries.

## Using a core

Load \`<id>.js\` with the matching \`.wasm\` next to it and start it with a ROM zip, e.g. \`-video accel -nowindow <game>\`. \`-video soft\` is not supported in the Emscripten build. See \`js/mame-wasm.js\` for the loader MameCraft uses.

## Building / source

See \`build/README.md\`. MAME is GPL-2.0+ / BSD-3-Clause (see its \`COPYING\` and \`LICENSE\`); the corresponding source is the upstream tag \`mame0289\` at https://github.com/mamedev/mame plus the small patches listed in \`build/README.md\`.
`;
fs.mkdirSync(root + 'docs', { recursive: true });
fs.writeFileSync(root + 'docs/CORES.md', out);
console.log(rows.length);
