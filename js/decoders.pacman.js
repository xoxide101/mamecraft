// Exact text view of Pac-Man from MAME memory (tiles, sprites, score). Tile grid is 28 wide, maze rows 0..30.
(window.CRAFT_DECODERS = window.CRAFT_DECODERS || {}).pacman = (s, full = true) => {
  const b = (str, i) => parseInt(str.substr(i * 2, 2), 16);
  const grid = [];
  for (let c = 3; c <= 33; c++) {
    const k = c - 2, line = [];
    for (let r = 0; r < 28; r++) {
      const off = (k & 0x20) ? (r + 2) + ((k & 0x1f) << 5) : k + ((r + 2) << 5);
      const t = b(s.vram, off);
      line.push(t === 0x40 ? ' ' : t === 0x10 ? '.' : t === 0x14 ? 'o' : '#');
    }
    grid.push(line);
  }
  let dots = 0;
  grid.forEach(r => r.forEach(ch => { if (ch === '.' || ch === 'o') dots++; }));
  const base = grid.map(r => r.join(''));
  // Ghost house: interior cells are 'h' (ghosts only) and the two door cells 'd'. Pac-Man never enters them.
  const baseRows = base.map(r => r.split(''));
  for (let y = 13; y <= 15; y++) for (let x = 11; x <= 16; x++) baseRows[y][x] = 'h';
  baseRows[12][13] = 'd'; baseRows[12][14] = 'd';
  for (let y = 0; y < 31; y++) base[y] = baseRows[y].join('');
  const names = { 1: ['Blinky', 'B'], 3: ['Pinky', 'P'], 5: ['Inky', 'I'], 7: ['Clyde', 'C'], 9: ['PacMan', '@'] };
  // Sprites are identified by their slot, never by colour: slots 1-4 are Blinky, Pinky, Inky, Clyde and slot 5 is Pac-Man.
  // A ghost is frightened when its colour is the frightened blue (0x11) or flashing white (0x12).
  const GH = [['Blinky', 'B', 1], ['Pinky', 'P', 3], ['Inky', 'I', 5], ['Clyde', 'C', 7]];
  const list = [], ghosts = [];
  let pac = null;
  window.__craftPrev = window.__craftPrev || {};
  for (let i = 1; i <= 5; i++) {
    const x = 247 - b(s.sprxy, i * 2), y = 280 - b(s.sprxy, i * 2 + 1), col = b(s.sprcode, i * 2 + 1);
    const n = i === 5 ? ['PacMan', '@'] : GH[i - 1];
    const tx = Math.floor(x / 8), ty = Math.floor(y / 8) - 3, scared = i !== 5 && (col === 0x11 || col === 0x12);
    // Pixel precision: where inside its 8x8 tile it is, and which way it moved since the last reading.
    const prev = window.__craftPrev[i], dx = prev ? x - prev[0] : 0, dy = prev ? y - prev[1] : 0;
    const heading = Math.abs(dx) + Math.abs(dy) > 12 || (dx === 0 && dy === 0) ? (prev && prev[2]) || '-' : Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    window.__craftPrev[i] = [x, y, heading];
    if (tx >= 0 && tx < 28 && ty >= 0 && ty < 31) grid[ty][tx] = scared ? n[1].toLowerCase() : n[1];
    const info = { px: x, py: y - 24, offx: ((x % 8) + 8) % 8, offy: (((y - 24) % 8) + 8) % 8, heading };
    if (i === 5) pac = [tx, ty]; else ghosts.push(Object.assign({ name: n[0], tx, ty, scared }, info));
    if (i === 5) window.__craftPacInfo = info;
    list.push(n[0] + ' tile (' + tx + ',' + ty + ') pixel (' + x + ',' + (y - 24) + ') offset in tile (' + info.offx + ',' + info.offy + ') heading ' + heading + (scared ? ' frightened/eaten' : ''));
  }
  const score = parseInt(s.score.match(/../g).reverse().join(''), 10);
  // The game is past its boot/RAM test once the "HIGH" of "HIGH SCORE" is on screen (tile codes H I G H in a row or column).
  let ready = false;
  for (let o = 0; o < 0x400 && !ready; o++) {
    for (const st of [1, 32, -1, -32]) {
      const e = o + 3 * st;
      if (e >= 0 && e < 0x400 && b(s.vram, o) === 0x48 && b(s.vram, o + st) === 0x49 && b(s.vram, o + 2 * st) === 0x47 && b(s.vram, e) === 0x48) ready = true;
    }
  }
  // The demo / game-over screen shows the words GAME OVER, and a finished game with credits left shows PUSH START BUTTON; a real game shows neither.
  const find = (...codes) => { for (let o = 0; o < 0x400; o++) for (const st of [1, 32, -1, -32]) {
    const e = o + (codes.length - 1) * st; if (e < 0 || e >= 0x400) continue;
    if (codes.every((c, k) => b(s.vram, o + k * st) === c)) return true; } return false; };
  const gameOverText = find(0x45, 0x4d, 0x41, 0x47);            // "GAME" (stored backwards)
  const pushStart = find(0x48, 0x53, 0x55, 0x50);               // "PUSH" (stored backwards)
  const demo = gameOverText || pushStart;
  const lives = ready ? s.lives : null, level = ready ? s.level + 1 : null, credits = ready ? s.credits : null;   // junk until the game has booted
  // phase: boot (RAM test) / attract (demo or game over) / pushStart (credit in, waiting) / playing. `ready` only means "booted".
  const phase = !ready ? 'boot' : pushStart ? 'pushStart' : gameOverText ? 'attract' : 'playing';
  const exitsAt = (x, y) => [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]]
    .filter(([n, dx, dy]) => { const yy = y + dy; return yy >= 0 && yy < 31 && !'#hd'.includes(base[yy][((x + dx) % 28 + 28) % 28]); }).map(e => e[0]);
  // Fast path (every frame): just the numbers an agent or bot acts on, without drawing the map or the text.
  if (!full) return { data: { game: 'pacman', tile: 8, grid: base, pac, ghosts, score, lives, level, dots, credits, ready, phase, demo, frame: s.frame, pacInfo: window.__craftPacInfo } };
  // Fine map: each 8x8-pixel tile is 3x3 characters (one character is about 2.7 pixels). A dot is always the CENTRE character of its tile;
  // a corridor is 3 characters wide and high, and Pac-Man / a ghost is a 3x3 body that fits it exactly.
  const fine = [];
  for (let ty = 0; ty < 31; ty++) {
    const rows3 = [[], [], []];
    for (let tx = 0; tx < 28; tx++) {
      const ch = base[ty][tx];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        let v = ' ';
        if (ch === '#') v = '#';
        else if (ch === 'o') v = 'o';
        else if (ch === 'd') v = '=';
        else if (ch === '.' && r === 1 && c === 1) v = '.';
        rows3[r].push(v);
      }
    }
    fine.push(...rows3);
  }
  // Sprites look 3x3 characters, but only the CENTRE cell is lethal (collision is where the centres meet).
  // Body = harmless lowercase; centre = capital (ghosts) or @ (Pac-Man). Frightened ghosts: body ~ and centre f.
  const put = (px, py, body, centre) => {
    const fx = Math.floor(px * 3 / 8), fy = Math.floor(py * 3 / 8);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const yy = fy + dy, xx = fx + dx;
      if (yy >= 0 && yy < 93 && xx >= 0 && xx < 84) fine[yy][xx] = dx === 0 && dy === 0 ? centre : body;
    }
  };
  for (let i = 1; i <= 5; i++) {
    const x = 247 - b(s.sprxy, i * 2), y = 280 - b(s.sprxy, i * 2 + 1) - 24, col = b(s.sprcode, i * 2 + 1);
    const n = i === 5 ? ['PacMan', '@'] : GH[i - 1];
    const scared = i !== 5 && (col === 0x11 || col === 0x12);
    if (i === 5) put(x, y, 'm', '@');
    else put(x, y, scared ? '~' : n[1].toLowerCase(), scared ? 'f' : n[1]);
  }
  const colHead1 = '    ' + Array.from({ length: 28 }, (_, i) => (i >= 10 ? Math.floor(i / 10) : ' ') + '  ').join('');
  const colHead2 = '    ' + Array.from({ length: 28 }, (_, i) => String(i % 10) + '  ').join('');
  const rows = fine.map((r, i) => (i % 3 === 1 ? String((i - 1) / 3).padStart(2, ' ') : '  ') + '  ' + r.join(''));
  const text = 'score ' + score + '  lives ' + (lives ?? '?') + '  level ' + (level ?? '?') + '  credits ' + (credits ?? '?') + '  phase ' + phase + '  dots left ' + dots +
    '\n' + colHead1 + '\n' + colHead2 + '\n' + rows.join('\n') + '\n' + list.join('\n') +
    (pac && pac[0] >= 0 && pac[0] < 28 && pac[1] >= 0 && pac[1] < 31 ? '\nexits from Pac-Man (' + pac[0] + ',' + pac[1] + '): ' + exitsAt(pac[0], pac[1]).join(', ') : '') +
    '\nkey: # wall  . dot (always the centre character of its tile)  o power pellet. Every tile is 3x3 characters, so a corridor is 3 wide and 3 high, and Pac-Man and the ghosts are 3x3 bodies that fit it exactly: Pac-Man = m around @, ghosts = lowercase body around a CAPITAL centre (B P I C), frightened ghost = ~ around f, = is the ghost-house door (the house itself is blank and only ghosts use it). ONLY THE CENTRE CELL IS LETHAL: Pac-Man and a ghost collide when their centres meet; overlapping bodies are harmless. The numbers count tiles (x across, y down; the number sits on the centre line of its tile). Offset is the pixel position inside the tile (0-7); a turn is cleanest near 3-4.';
  // ANSI-coloured copy of the map for terminals and the human view (the plain `text` stays uncoloured for agents).
  const sgr = { '#': '38;5;29', '.': '97', 'o': '1;92', '@': '1;30;107', 'm': '97;107', 'B': '1;97;41', 'b': '31', 'P': '1;30;105', 'p': '95', 'I': '1;30;106', 'i': '36', 'C': '1;30;48;5;208', 'c': '38;5;208', 'f': '1;97;44', '~': '34', '=': '95' };
  const ansiRow = r => { let out = '', run = '', cur = null; const flush = () => { if (run) out += cur ? '\x1b[' + cur + 'm' + run + '\x1b[0m' : run; run = ''; };
    for (const ch of r) { const c = sgr[ch] || null; if (c !== cur) { flush(); cur = c; } run += ch; } flush(); return out; };
  const ansiMap = rows.map(l => l.slice(0, 4) + ansiRow(l.slice(4)));
  const textLines = text.split('\n');
  const ansi = textLines.slice(0, 3).concat(ansiMap, textLines.slice(3 + rows.length)).join('\n');
  return { text, data: { game: 'pacman', tile: 8, grid: base, pac, ghosts, score, lives, level, dots, credits, ready, phase, demo, frame: s.frame, pacInfo: window.__craftPacInfo, mapFrom: 3, mapTo: 3 + fine.length, ansi } };
};

// Ms. Pac-Man runs on the same hardware and memory layout, so it uses the same decoder (the mazes differ).
window.CRAFT_DECODERS.mspacman = window.CRAFT_DECODERS.pacman;
