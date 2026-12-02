// Runs a self-built MAME WebAssembly subset (cores/<id>/<id>.js + .wasm) with one romset zip.
(async () => {
  const q = new URLSearchParams(location.search);
  const core = q.get('c'), sys = q.get('s'), file = q.get('f');
  const game = file.replace(/\.zip$/i, '');
  const post = (t, x) => parent.postMessage(Object.assign({ craft: 'mame', type: t }, x), '*');
  const cv = document.createElement('canvas');
  cv.id = 'canvas';
  cv.style.cssText = 'width:100%;height:100%;object-fit:contain;background:#000;outline:0;display:block';
  cv.tabIndex = 0;
  document.getElementById('game').appendChild(cv);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  // WASD plays as the arrow keys.
  const wasd = { KeyW: ['ArrowUp', 38], KeyA: ['ArrowLeft', 37], KeyS: ['ArrowDown', 40], KeyD: ['ArrowRight', 39] };
  const remap = e => {
    const m = wasd[e.code];
    if (!m) return;
    e.stopImmediatePropagation(); e.preventDefault();
    const ev = new KeyboardEvent(e.type, { key: m[0], code: m[0], keyCode: m[1], which: m[1], bubbles: true, cancelable: true });
    ev.__wasd = true;
    cv.dispatchEvent(ev);
  };
  window.addEventListener('keydown', remap, true);
  window.addEventListener('keyup', remap, true);
  let rom;
  let lua = null;
  try {
    const r = await fetch('roms/' + encodeURIComponent(sys) + '/' + encodeURIComponent(file));
    if (!r.ok) throw new Error('ROM not found: ' + file);
    rom = new Uint8Array(await r.arrayBuffer());
  } catch (e) { post('error', { msg: String(e.message || e) }); return; }
  // Optional per-game memory script: states/<game>.lua feeds window.craftState for the exact text view.
  try { const r = await fetch('states/' + game + '.lua'); if (r.ok) lua = await r.text(); } catch (e) {}
  window.CRAFT_GAME = game;
  // Per-pane sound switch: route all audio through one gain node, so it can be muted and unmuted without restarting the game.
  (() => {
    const Orig = window.AudioContext || window.webkitAudioContext;
    if (!Orig) return;
    window.craftMuted = true;
    const masters = [];
    const Patched = function (...a) {
      const c = new Orig(...a), g = c.createGain();
      g.gain.value = window.craftMuted ? 0 : 1;
      g.connect(c.destination);
      Object.defineProperty(c, 'destination', { get: () => g });
      masters.push(g);
      return c;
    };
    Patched.prototype = Orig.prototype;
    window.AudioContext = window.webkitAudioContext = Patched;
    window.craftMute = on => { window.craftMuted = on; masters.forEach(g => { g.gain.value = on ? 0 : 1; }); };
  })();
  // Each pane must keep working when another pane (or the page) holds focus: hide blur from the emulator and announce focus.
  window.addEventListener('blur', e => e.stopImmediatePropagation(), true);
  document.addEventListener('visibilitychange', e => e.stopImmediatePropagation(), true);
  window.Module = {
    canvas: cv,
    arguments: [game, '-rompath', '/roms', '-video', 'accel', '-window', '-skip_gameinfo'].concat(lua ? ['-autoboot_script', '/state.lua'] : []),
    locateFile: p => 'cores/' + core + '/' + p,
    preRun: [() => { FS.mkdir('/roms'); FS.writeFile('/roms/' + file, rom); if (lua) FS.writeFile('/state.lua', lua); }],
    postRun: [() => { post('started'); window.dispatchEvent(new FocusEvent('focus')); cv.focus(); }],
    print: t => {
      if (t.startsWith('CRAFT ')) { try { window.craftState = JSON.parse(t.slice(6)); } catch (e) {} return; }
      console.log(t);
    },
    printErr: t => console.warn(t),
    onAbort: m => post('error', { msg: 'MAME stopped: ' + m })
  };
  const s = document.createElement('script');
  s.src = 'cores/' + core + '/' + core + '.js';
  s.onerror = () => post('error', { msg: 'Could not load the MAME core' });
  document.body.appendChild(s);
})();
