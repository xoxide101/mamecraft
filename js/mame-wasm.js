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
  // Input sources, each switched on its own (the page sets ?m=wasd,arrows,pad,mouse,keys and can change them live):
  //   wasd = WASD plays as the arrow keys, arrows = real arrow keys reach the game, pad = gamepad/joystick, mouse = trackball/paddle/gun,
  //   keys = everything typed goes to the machine through MAME's natural keyboard (computers).
  const inp = { wasd: false, arrows: false, pad: false, mouse: false, keys: false, ball: false, spin: false };
  (q.has('m') ? q.get('m').split(',') : (q.get('i') === 'keys' ? ['arrows', 'pad', 'mouse', 'keys'] : ['wasd', 'arrows', 'pad', 'mouse'])).forEach(f => { if (f in inp) inp[f] = true; });
  window.craftSetInput = o => {
    if (o && typeof o === 'object') Object.keys(inp).forEach(k => { if (k in o) inp[k] = !!o[k]; });
    try { FS.writeFile('/nat.txt', inp.keys ? '1' : '0'); } catch (e) {}
    if (window.craftReleaseAll) window.craftReleaseAll();
  };
  const wasd = { KeyW: ['ArrowUp', 38], KeyA: ['ArrowLeft', 37], KeyS: ['ArrowDown', 40], KeyD: ['ArrowRight', 39] };
  const remap = e => {
    if (!inp.wasd || inp.keys) return;
    const m = wasd[e.code];
    if (!m) return;
    e.stopImmediatePropagation(); e.preventDefault();
    const ev = new KeyboardEvent(e.type, { key: m[0], code: m[0], keyCode: m[1], which: m[1], bubbles: true, cancelable: true });
    ev.__wasd = true;
    cv.dispatchEvent(ev);
  };
  window.addEventListener('keydown', remap, true);
  window.addEventListener('keyup', remap, true);
  // Escape pauses and resumes the game. In MAME it would quit the emulator and leave a dead picture, so it never reaches the game.
  let paused = false;
  const pauseTag = document.createElement('div');
  pauseTag.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);display:none;padding:8px 18px;border-radius:20px;background:#000c;color:#ffd24a;font:700 16px system-ui,sans-serif;z-index:8;pointer-events:none';
  pauseTag.id = 'pausetag';
  pauseTag.textContent = '⏸ Paused: press Esc to resume';
  document.body.appendChild(pauseTag);
  window.craftPause = on => {
    paused = on === undefined ? !paused : !!on;
    // Pause the browser's main loop (MAME's own Lua pause cannot resume itself, since its hooks stop while paused).
    try { if (paused) Module.pauseMainLoop(); else Module.resumeMainLoop(); } catch (e) {}
    pauseTag.style.display = paused ? 'block' : 'none';
    if (paused && window.craftReleaseAll) window.craftReleaseAll();
  };
  const escGate = e => {
    if (e.key !== 'Escape' || !e.isTrusted) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (e.type === 'keydown' && !e.repeat) window.craftPause();
  };
  window.addEventListener('keydown', escGate, true);
  window.addEventListener('keyup', escGate, true);
  // Real arrow keys can be switched off; the page's own key events (bot, pad, WASD) are not real and always pass.
  const arrowKeys = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  const gateArrows = e => { if (e.isTrusted && arrowKeys.has(e.key) && !inp.arrows && !inp.keys) { e.stopImmediatePropagation(); e.preventDefault(); } };
  window.addEventListener('keydown', gateArrows, true);
  window.addEventListener('keyup', gateArrows, true);
  // Mouse (trackball, paddle, light gun) can be switched off the same way; clicking still focuses the game.
  ['mousemove', 'mousedown', 'mouseup', 'wheel', 'pointermove', 'pointerdown', 'pointerup'].forEach(t => window.addEventListener(t, e => { if (e.isTrusted && !inp.mouse) e.stopImmediatePropagation(); }, true));
  window.addEventListener('pointerdown', () => cv.focus(), true);
  // Trackball: the mouse is captured (pointer lock) so it moves without edges, like a real ball.
  window.addEventListener('pointerdown', e => { if (e.isTrusted && inp.ball && inp.mouse && document.pointerLockElement !== cv && cv.requestPointerLock) { try { cv.requestPointerLock(); } catch (er) {} } }, true);
  // Spinner / dial / paddle: MAME turns these with the Left/Right keys as well as the mouse, and that is reliable here, so the wheel,
  // the [ and ] keys and a pad's right stick are turned into short Left/Right taps (longer tap = faster turn).
  const spinHold = {};
  const spin = dx => {
    if (!dx) return;
    const name = dx > 0 ? 'ArrowRight' : 'ArrowLeft', kc = dx > 0 ? 39 : 37;
    const fire = type => cv.dispatchEvent(new KeyboardEvent(type, { key: name, code: name, keyCode: kc, which: kc, bubbles: true, cancelable: true }));
    if (spinHold[name]) { clearTimeout(spinHold[name]); } else fire('keydown');
    spinHold[name] = setTimeout(() => { delete spinHold[name]; fire('keyup'); }, 30 + Math.min(Math.abs(dx), 40) * 4);
  };
  window.craftSpin = spin;
  window.addEventListener('wheel', e => { if (e.isTrusted && inp.spin) { e.stopImmediatePropagation(); e.preventDefault(); spin(Math.sign(e.deltaY || e.deltaX) * 12); } }, { capture: true, passive: false });
  const spinKey = e => {
    if (!inp.spin || inp.keys || (e.code !== 'BracketLeft' && e.code !== 'BracketRight')) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (e.type === 'keydown') spin(e.code === 'BracketRight' ? 14 : -14);
  };
  window.addEventListener('keydown', spinKey, true);
  window.addEventListener('keyup', spinKey, true);
  let rom;
  let lua = null;
  // Extra zips MAME may need beside the game: parent sets (merged), BIOS and device ROMs. They are found by retrying:
  // when MAME reports "NOT FOUND (tried in a b c)" the frame reloads once more with those zips added (?x=a,b).
  const depKey = 'mamecraft.deps.' + game;
  let remembered = ''; try { remembered = localStorage.getItem(depKey) || ''; } catch (e) {}
  const extraNames = (q.get('x') || remembered).split(',').filter(Boolean);
  const attempt = +(q.get('n') || 0);
  const zipUrls = n => ['roms/' + encodeURIComponent(sys) + '/_devices/' + n + '.zip', 'roms/' + encodeURIComponent(sys) + '/' + n + '.zip'];
  const fetchZip = async n => {
    for (const u of zipUrls(n)) { try { const r = await fetch(u); if (r.ok) return new Uint8Array(await r.arrayBuffer()); } catch (e) {} }
    return null;
  };
  const extras = [];
  try {
    const r = await fetch('roms/' + encodeURIComponent(sys) + '/' + encodeURIComponent(file));
    if (!r.ok) throw new Error('ROM not found: ' + file);
    rom = new Uint8Array(await r.arrayBuffer());
    for (const n of extraNames) { const z = await fetchZip(n); if (z) extras.push([n, z]); }
  } catch (e) { post('error', { msg: String(e.message || e) }); return; }
  // Disk images: roms/<sys>/chd/<game>/<game>.chd (also the parent's folder). Loaded into the browser's file system before MAME starts.
  const chds = [];
  try {
    const names = [game].concat((q.get('p') || '').split(',').filter(Boolean));
    for (const n of names) {
      const u = 'roms/' + encodeURIComponent(sys) + '/chd/' + n + '/' + n + '.chd';
      const h = await fetch(u, { method: 'HEAD' });
      if (!h.ok) continue;
      post('status', { msg: 'Loading disk image ' + n + '.chd (' + Math.round(h.headers.get('content-length') / 1048576) + ' MB)' });
      const r = await fetch(u);
      chds.push([n, new Uint8Array(await r.arrayBuffer())]);
    }
  } catch (e) { console.warn('CHD load failed: ' + e); }
  const wanted = new Set();
  // Files MAME says it cannot find (and no zip we have supplies): shown on screen as <needs ...> instead of a blank game.
  const missing = new Map();
  const showNeeds = () => {
    if (!missing.size || document.getElementById('needs')) return;
    const list = [...missing.values()];
    const d = document.createElement('div');
    d.id = 'needs';
    d.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:#000c;color:#ff6b6b;font:700 22px ui-monospace,Consolas,monospace;text-align:center;padding:20px;z-index:9';
    const h = document.createElement('div'); h.textContent = '<needs ' + list.map(m => m.file).join(', ') + '>'; d.appendChild(h);
    const s = document.createElement('div'); s.style.cssText = 'font:400 13px system-ui,sans-serif;color:#ccc;max-width:560px';
    s.textContent = list.some(m => /\.chd$/i.test(m.file)) ? 'Disk images go in roms/' + sys + '/chd/' + game + '/. Other files come from the BIOS / device zips in roms/' + sys + '/_devices/.' : 'Add the zip that contains these files (BIOS or device set) to roms/' + sys + '/_devices/.';
    d.appendChild(s); document.body.appendChild(d);
    post('error', { msg: 'Needs ' + list.map(m => m.file).join(', ') });
  };
  let retried = false;
  const retry = async () => {
    if (retried || attempt >= 4) { showNeeds(); return; }
    retried = true;
    const have = new Set(extraNames.concat([game]));
    const add = [];
    for (const n of wanted) { if (!have.has(n) && await fetchZip(n)) add.push(n); }
    if (!add.length) { showNeeds(); return; }
    q.set('x', extraNames.concat(add).join(',')); q.set('n', attempt + 1);
    location.replace(location.pathname + '?' + q.toString());
  };
  window.addEventListener('error', () => setTimeout(retry, 800));
  window.addEventListener('unhandledrejection', () => setTimeout(retry, 800));
  // Optional per-game memory script: states/<game>.lua feeds window.craftState for the exact text view.
  const getLua = async n => { try { const r = await fetch('states/' + n + '.lua'); return r.ok ? await r.text() : ''; } catch (e) { return ''; } };
  // One autoboot script: the game's own memory reader (if any), then the typing helper and the input-binding report, each in its own scope.
  lua = [await getLua(game), await getLua('_keys'), await getLua('_inputs')].filter(Boolean).map(s => 'do\n' + s + '\nend').join('\n') || null;
  // Keys mode types through MAME's natural keyboard (the Lua helper reports craftNK when the machine accepts typing).
  const typed = [];
  const keyText = e => (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) ? e.key : ({ Enter: '\n', Backspace: '\b', Tab: '\t' })[e.key] || null;
  window.addEventListener('keydown', e => {
    if (!inp.keys || !window.craftNK) return;
    const t = keyText(e);
    if (t === null) return;
    e.stopImmediatePropagation(); e.preventDefault();
    typed.push(t);
  }, true);
  window.addEventListener('keyup', e => { if (inp.keys && window.craftNK && keyText(e) !== null) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  setInterval(() => {
    if (!typed.length || typeof FS === 'undefined') return;
    try { if (FS.analyzePath('/post.txt').exists) return; FS.writeFile('/post.txt', typed.splice(0).join('')); } catch (e) {}
  }, 60);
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
  // Gamepad: d-pad / left stick = arrows, A/B/X/Y = Ctrl/Alt/Space/Shift (MAME's default fire buttons), Start = 1, Back = 5 (coin).
  (() => {
    const K = { up: ['ArrowUp', 38], down: ['ArrowDown', 40], left: ['ArrowLeft', 37], right: ['ArrowRight', 39], b0: ['Control', 17, 'ControlLeft'], b1: ['Alt', 18, 'AltLeft'], b2: [' ', 32, 'Space'], b3: ['Shift', 16, 'ShiftLeft'], start: ['1', 49, 'Digit1'], coin: ['5', 53, 'Digit5'] };
    const down = {};
    const send = (n, on) => {
      if (!!down[n] === on) return;
      down[n] = on;
      const k = K[n];
      cv.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { key: k[0], code: k[2] || k[0], keyCode: k[1], which: k[1], bubbles: true, cancelable: true }));
    };
    window.craftReleaseAll = () => Object.keys(down).forEach(n => send(n, false));
    // Axes are read relative to where they rested when the pad was first seen, so a pad that rests at -1 (or drifts) cannot hold a direction down.
    let rest = null, restId = null;
    const tick = () => {
      const g = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(x => x && x.connected);
      if (g && inp.pad) {
        if (restId !== g.index + g.id) { restId = g.index + g.id; rest = g.axes.slice(); }
        const b = i => !!(g.buttons[i] && g.buttons[i].pressed), ax = i => (g.axes[i] || 0) - (rest[i] || 0);
        send('up', b(12) || ax(1) < -0.5); send('down', b(13) || ax(1) > 0.5); send('left', b(14) || ax(0) < -0.5); send('right', b(15) || ax(0) > 0.5);
        send('b0', b(0)); send('b1', b(1)); send('b2', b(2)); send('b3', b(3)); send('start', b(9)); send('coin', b(8));
        if (inp.spin && g.axes.length > 2) { const sx = ax(2); if (Math.abs(sx) > 0.15) window.craftSpin(Math.round(sx * 20)); }
      } else window.craftReleaseAll();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  })();
  window.Module = {
    canvas: cv,
    arguments: [game, '-rompath', '/roms', '-video', 'accel', '-window', '-skip_gameinfo'].concat(lua ? ['-autoboot_script', '/state.lua'] : []),
    locateFile: p => 'cores/' + core + '/' + p,
    preRun: [() => { FS.mkdir('/roms'); FS.writeFile('/roms/' + file, rom); extras.forEach(([n, z]) => FS.writeFile('/roms/' + n + '.zip', z)); chds.forEach(([n, d]) => { FS.mkdir('/roms/' + n); FS.writeFile('/roms/' + n + '/' + n + '.chd', d, { canOwn: true }); }); if (lua) FS.writeFile('/state.lua', lua); if (inp.keys) FS.writeFile('/nat.txt', '1'); }],
    postRun: [() => { try { if (extraNames.length) localStorage.setItem(depKey, extraNames.join(',')); } catch (e) {} post('started'); window.dispatchEvent(new FocusEvent('focus')); cv.focus(); }],
    print: t => {
      if (t.startsWith('CRAFTIN ')) { try { window.craftInputs = JSON.parse(t.slice(8)); post('inputs', { list: window.craftInputs }); } catch (e) {} return; }
      if (t.startsWith('CRAFTNK')) { window.craftNK = t.trim().endsWith('1'); return; }
      if (t.startsWith('CRAFT ')) { try { window.craftState = JSON.parse(t.slice(6)); } catch (e) {} return; }
      console.log(t);
    },
    printErr: t => {
      const m = /NOT FOUND \(tried in ([^)]+)\)/.exec(t);
      if (m) m[1].split(/\s+/).forEach(n => n && wanted.add(n));
      const f = /^(\S+) NOT FOUND/.exec(t);
      if (f && m && !/NO GOOD DUMP|NO DUMP/i.test(t)) missing.set(f[1], { file: f[1], sets: m[1].split(/\s+/) });
      console.warn(t);
    },
    onAbort: m => { setTimeout(retry, 800); post('error', { msg: 'MAME stopped: ' + m }); }
  };
  const s = document.createElement('script');
  s.src = 'cores/' + core + '/' + core + '.js';
  s.onerror = () => post('error', { msg: 'Could not load the MAME core' });
  document.body.appendChild(s);
})();
