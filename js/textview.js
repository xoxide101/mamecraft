// Second "screen" for both of us: a text rendering of the game, updated live.
// Universal mode reads the canvas pixels; exact mode uses a per-game decoder fed by window.craftState (from MAME memory).
(() => {
  const decoders = window.CRAFT_DECODERS = window.CRAFT_DECODERS || {};
  // Display rate: how many times the browser redraws this pane per second.
  let frames = 0, lastT = performance.now(), fps = 0;
  (function raf() { frames++; requestAnimationFrame(raf); })();
  setInterval(() => { const now = performance.now(); fps = frames * 1000 / (now - lastT); frames = 0; lastT = now; }, 1000);
  const post = (text, data) => { window.craftText = text; parent.postMessage({ craft: 'mame', type: 'text', text, data, fps: Math.round(fps) }, '*'); };

  function classify(r, g, b) {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), v = mx / 255, s = mx ? (mx - mn) / mx : 0;
    if (v < 0.2) return ' ';
    if (s < 0.25) return v > 0.75 ? 'W' : 'g';
    let h = 0, d = mx - mn;
    if (mx === r) h = ((g - b) / d + 6) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h *= 60;
    return h < 20 || h >= 340 ? 'R' : h < 45 ? 'O' : h < 70 ? 'Y' : h < 160 ? 'G' : h < 200 ? 'C' : h < 260 ? 'B' : h < 340 ? 'M' : 'R';
  }

  function pixelView(cv) {
    const w = cv.width, h = cv.height;
    if (!w || !h) return null;
    const scale = Math.min(70 / w, 90 / h), cols = Math.max(8, Math.round(w * scale)), rows = Math.max(4, Math.round(h * scale / 2));
    const off = pixelView.off || (pixelView.off = document.createElement('canvas'));
    off.width = cols; off.height = rows;
    const x = off.getContext('2d', { willReadFrequently: true });
    x.drawImage(cv, 0, 0, cols, rows);
    const d = x.getImageData(0, 0, cols, rows).data;
    const grid = [];
    for (let y = 0; y < rows; y++) {
      const row = [];
      for (let c = 0; c < cols; c++) { const i = (y * cols + c) * 4; row.push(classify(d[i], d[i + 1], d[i + 2])); }
      grid.push(row);
    }
    // small same-colour blobs are reported as objects (sprites), with centres as % of the screen
    const seen = grid.map(r => r.map(() => false)), objs = [];
    for (let y = 0; y < rows; y++) for (let c = 0; c < cols; c++) {
      const ch = grid[y][c];
      if (ch === ' ' || seen[y][c]) continue;
      const st = [[y, c]], cells = []; seen[y][c] = true;
      while (st.length) {
        const [a, b] = st.pop(); cells.push([a, b]);
        for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const na = a + da, nb = b + db;
          if (na >= 0 && nb >= 0 && na < rows && nb < cols && !seen[na][nb] && grid[na][nb] === ch) { seen[na][nb] = true; st.push([na, nb]); }
        }
      }
      if (cells.length >= 2 && cells.length <= 14) {
        const my = cells.reduce((s, p) => s + p[0], 0) / cells.length, mc = cells.reduce((s, p) => s + p[1], 0) / cells.length;
        objs.push(ch + ' size ' + cells.length + ' at x ' + Math.round(100 * (mc + .5) / cols) + '% y ' + Math.round(100 * (my + .5) / rows) + '%');
      }
    }
    return grid.map(r => r.join('')).join('\n') + '\nobjects (colour: R red O orange Y yellow G green C cyan B blue M magenta W white g grey):\n' + objs.slice(0, 20).join('\n');
  }

  let lastPix = 0, lastFrame = -1, lastFull = 0;
  const postData = data => parent.postMessage({ craft: 'mame', type: 'data', data, fps: Math.round(fps) }, '*');
  function tick() {
    const game = window.CRAFT_GAME, dec = decoders[game], st = window.craftState;
    if (dec && st) {
      // A new reading from the game: send the numbers at once (every reading), and the heavy text/map only about 5 times a second.
      if (st.frame === lastFrame) return;
      lastFrame = st.frame;
      const now = performance.now(), full = now - lastFull >= 200;
      try {
        const r = dec(st, full);
        if (full) { lastFull = now; post('EXACT (game memory)\n' + r.text, r.data); } else postData(r.data);
      } catch (e) { /* skip a bad reading */ }
      return;
    }
    if (Date.now() - lastPix > 250) {
      lastPix = Date.now();
      const cv = document.querySelector('canvas');
      if (cv) { try { const text = pixelView(cv); if (text) post('PIXELS (universal)\n' + text, null); } catch (e) { /* ignore */ } }
    }
  }
  setInterval(tick, 16);})();
