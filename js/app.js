(() => {
  const $ = id => document.getElementById(id);
  const store = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem('mamecraft.' + k)) ?? d; } catch (e) { return d; } },
    set: (k, v) => localStorage.setItem('mamecraft.' + k, JSON.stringify(v))
  };
  let lib = null, cur = 'all', query = '';
  let favs = store.get('favs', []), recent = store.get('recent', []);
  const key = (s, g) => s + '/' + g.file;
  const hue = t => { let h = 0; for (const c of t) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

  async function load() {
    try { lib = await (await fetch('api.php', { cache: 'no-store' })).json(); }
    catch (e) { lib = window.CRAFT_LIBRARY || { data: '', systems: [] }; }
    lib.systems.forEach(s => s.games.forEach(g => { g.sys = s; }));
    drawNav(); draw();
  }

  function all() { return lib.systems.flatMap(s => s.games); }
  function find(k) { return all().find(g => key(g.sys.id, g) === k); }

  function drawNav() {
    const nav = $('systems'); nav.innerHTML = '';
    const add = (id, name, n) => {
      const b = document.createElement('button');
      b.className = id === cur ? 'on' : '';
      b.innerHTML = '<span></span><small>' + n + '</small>';
      b.firstChild.textContent = name;
      b.onclick = () => { cur = id; nav.classList.remove('open'); drawNav(); draw(); };
      nav.appendChild(b);
    };
    add('all', 'All games', all().length);
    lib.systems.filter(s => s.games.length).forEach(s => add(s.id, s.name, s.games.length));
  }

  function card(g) {
    const c = document.createElement('div');
    c.className = 'card';
    const k = key(g.sys.id, g), h = hue(g.title);
    c.innerHTML = '<div class="art"></div><div class="meta"><b></b><code class="rn"></code><span class="sub"></span><span class="det"><i class="yr"></i><i class="mk"></i><i class="cr"></i><i class="sz"></i></span></div><button class="star" aria-label="Favourite"></button>';
    const art = c.querySelector('.art');
    art.style.setProperty('--h1', 'hsl(' + h + ',60%,60%)');
    art.style.setProperty('--h2', 'hsl(' + ((h + 50) % 360) + ',60%,45%)');
    const full = g.name || g.title;
    const pic = showImages && g.img && (g.img.tile || g.img.tile2 || g.img.logo);
    if (pic) {
      const im = document.createElement('img');
      im.loading = 'lazy'; im.alt = ''; im.src = pic;
      if (!g.img.tile && !g.img.tile2) im.className = 'logo';
      im.onerror = () => { im.remove(); art.textContent = full.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase(); };
      art.appendChild(im);
    } else art.textContent = full.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase();
    c.querySelector('b').textContent = full;
    c.querySelector('.rn').textContent = g.title;
    c.querySelector('.sub').textContent = [g.year, g.maker].filter(Boolean).join(' · ') || g.sys.name;
    c.querySelector('.yr').textContent = g.year || '';
    c.querySelector('.mk').textContent = g.maker || g.sys.name;
    c.querySelector('.cr').textContent = g.core || '';
    c.querySelector('.sz').textContent = g.size ? (g.size >= 1048576 ? (g.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(g.size / 1024)) + ' KB') : '';
    c.title = full + '\n' + g.title + (g.parent ? ' (clone of ' + g.parent + ')' : '');
    if (g.agent) { const t = document.createElement('i'); t.className = 'tag'; t.textContent = 'AI + YOU'; c.appendChild(t); }
    const st = c.querySelector('.star');
    st.textContent = favs.includes(k) ? '★' : '☆';
    st.classList.toggle('on', favs.includes(k));
    st.onclick = e => {
      e.stopPropagation();
      favs = favs.includes(k) ? favs.filter(x => x !== k) : [k, ...favs];
      store.set('favs', favs); draw();
    };
    c.onclick = () => play(g);
    // So an agent (or a screen reader) can find and press a tile: a labelled button that also works from the keyboard.
    c.setAttribute('role', 'button'); c.tabIndex = 0; c.setAttribute('aria-label', 'Play ' + g.title + ', ' + g.sys.name);
    c.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); play(g); } };
    st.setAttribute('aria-label', 'Favourite ' + g.title);
    return c;
  }

  function fill(el, games) { el.innerHTML = ''; games.forEach(g => el.appendChild(card(g))); }

  let showAllNoCore = false;
  // Tile size / list view, remembered per browser: s, m, l or list.
  let view = store.get('view', 'm');
  // Pictures can be switched off: faster to draw and lighter on the network with thousands of games.
  let showImages = store.get('images', true);
  function setImages(on) {
    showImages = on; store.set('images', on);
    const b = $('imgToggle'); if (b) { b.classList.toggle('on', on); b.textContent = on ? '🖼 Images' : '🖼 Off'; b.setAttribute('aria-pressed', on); }
    if (lib) draw();
  }
  function setView(v) {
    view = v; store.set('view', v);
    document.body.dataset.view = v;
    document.querySelectorAll('#views button[data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === v));
    if (typeof draw === 'function' && lib) draw();
  }
  // ---- Carousel: Engines > Cores > Games, one wheel at a time (arrows, wheel, swipe, click; Enter opens, Esc goes back) ----
  const car = { level: 0, engine: null, core: null, pos: [0, 0, 0], els: new Map(), drag: null };
  const carQuery = () => query.toLowerCase();
  function carItems() {
    const q = carQuery();
    const label = g => g.name || g.title;
    if (q) return all().filter(g => [g.title, g.name, g.maker, g.year].some(v => (v || '').toLowerCase().includes(q))).map(g => ({ kind: 'game', id: key(g.sys.id, g), g, label: label(g) }));
    const wasm = lib.systems.filter(s => s.engine === 'wasm');
    if (car.level === 0) {
      const items = wasm.map(s => ({ kind: 'engine', id: s.id, label: s.label || s.name, sub: s.sub || 'MAME 0.289 WebAssembly', n: s.games.filter(g => !g.nocore).length }));
      const ejs = lib.systems.filter(s => s.engine !== 'wasm').reduce((a, s) => a + s.games.length, 0);
      items.push({ kind: 'engine', id: 'ejs', label: 'EmulatorJS', sub: 'Console cores', n: ejs });
      return items.filter(x => x.n);
    }
    if (car.level === 1) {
      if (car.engine !== 'ejs') {
        const by = {};
        (lib.systems.find(s => s.id === car.engine)?.games || []).forEach(g => { if (g.core) by[g.core] = (by[g.core] || 0) + 1; });
        return Object.keys(by).sort().map(c => ({ kind: 'core', id: c, label: c, sub: by[c] + ' games', n: by[c] }));
      }
      return lib.systems.filter(s => s.engine !== 'wasm' && s.games.length).map(s => ({ kind: 'core', id: s.id, label: s.name, sub: s.games.length + ' games', n: s.games.length }));
    }
    return all().filter(g => car.engine !== 'ejs' ? (g.sys.id === car.engine && g.core === car.core) : g.sys.id === car.core).map(g => ({ kind: 'game', id: key(g.sys.id, g), g, label: label(g) }));
  }  function carMove(d, abs) {
    const items = carItems(); if (!items.length) return;
    const l = car.level;
    car.pos[l] = Math.max(0, Math.min(items.length - 1, abs !== undefined ? abs : car.pos[l] + d));
    drawCarousel();
  }
  function carOpen() {
    const items = carItems(), it = items[car.pos[car.level]]; if (!it) return;
    if (it.kind === 'game') return play(it.g);
    if (it.kind === 'engine') { car.engine = it.id; car.level = 1; car.pos[1] = 0; }
    else { car.core = it.id; car.level = 2; car.pos[2] = 0; }
    car.els.forEach(e => e.remove()); car.els.clear();
    drawCarousel();
  }
  function carBack() {
    if (carQuery()) { $('q').value = ''; query = ''; draw(); return; }
    if (car.level === 0) return;
    car.level--; car.els.forEach(e => e.remove()); car.els.clear();
    drawCarousel();
  }
  function carEl(it) {
    const d = document.createElement('div');
    d.className = 'citem ' + it.kind;
    const h = hue(it.label);
    d.innerHTML = '<div class="cart"></div><div class="clabel"></div>';
    const art = d.querySelector('.cart');
    art.style.setProperty('--h1', 'hsl(' + h + ',60%,58%)'); art.style.setProperty('--h2', 'hsl(' + ((h + 50) % 360) + ',60%,40%)');
    const g = it.g, pic = g && showImages && g.img && (g.img.tile || g.img.tile2 || g.img.logo);
    if (pic) {
      const im = document.createElement('img'); im.loading = 'lazy'; im.alt = ''; im.src = pic;
      if (!g.img.tile && !g.img.tile2) im.className = 'logo';
      im.onerror = () => im.remove();
      art.appendChild(im);
    } else {
      const t = document.createElement('span');
      t.textContent = it.kind === 'game' ? it.label.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() : it.label;
      art.appendChild(t);
    }
    d.querySelector('.clabel').textContent = it.label;
    return d;
  }
  function drawCarousel() {
    const stage = $('cstage'), items = carItems(), l = car.level, q = carQuery();
    const pos = Math.min(car.pos[l], Math.max(0, items.length - 1)); car.pos[l] = pos;
    const crumbs = [['Engines', 0]];
    if (!q && l >= 1) crumbs.push([car.engine === 'ejs' ? 'EmulatorJS' : (lib.systems.find(s => s.id === car.engine)?.label || 'MAME'), 1]);
    if (!q && l >= 2) crumbs.push([car.engine !== 'ejs' ? car.core : (lib.systems.find(s => s.id === car.core)?.name || car.core), 2]);
    if (q) crumbs.length = 0, crumbs.push(['Search: ' + query, 0]);
    const bc = $('cbread'); bc.innerHTML = '';
    crumbs.forEach(([t, lv], i) => {
      const b = document.createElement('button'); b.textContent = (i ? '› ' : '') + t; b.className = i === crumbs.length - 1 ? 'on' : '';
      b.onclick = () => { if (q) return; while (car.level > lv) carBack(); };
      bc.appendChild(b);
    });
    const live = new Set();
    for (let i = Math.max(0, pos - 6); i <= Math.min(items.length - 1, pos + 6); i++) {
      const it = items[i], dd = i - pos, ad = Math.abs(dd);
      live.add(it.id);
      let el = car.els.get(it.id);
      if (!el) { el = carEl(it); el.onclick = () => (car.pos[car.level] === items.findIndex(x => x.id === it.id) ? carOpen() : carMove(0, items.findIndex(x => x.id === it.id))); stage.appendChild(el); car.els.set(it.id, el); }
      const s = dd === 0 ? 1 : Math.max(.55, 1 - ad * .12);
      el.style.transform = 'translate(-50%,-50%) translateX(' + (dd * (dd === 0 ? 0 : 150 + ad * 20)) + 'px) translateZ(' + (-ad * 110) + 'px) rotateY(' + (dd === 0 ? 0 : (dd > 0 ? -1 : 1) * 48) + 'deg) scale(' + s + ')';
      el.style.zIndex = 20 - ad; el.style.opacity = ad > 5 ? 0 : 1 - ad * .13;
      el.classList.toggle('sel', dd === 0);
    }
    car.els.forEach((el, k) => { if (!live.has(k)) { el.remove(); car.els.delete(k); } });
    const it = items[pos], info = $('cinfo');
    if (!it) { info.innerHTML = '<p>Nothing here yet.</p>'; return; }
    info.innerHTML = '';
    const t = document.createElement('h3'); t.textContent = it.label;
    const m = document.createElement('p');
    if (it.kind === 'game') {
      const g = it.g;
      m.textContent = [g.title + '.zip', g.year, g.maker, g.core ? 'core: ' + g.core : g.sys.name, g.agent ? 'AI + you' : ''].filter(Boolean).join('  ·  ');
    } else m.textContent = it.sub;
    const b = document.createElement('button'); b.className = 'go'; b.textContent = it.kind === 'game' ? '▶ Play' : 'Open ›';
    b.onclick = carOpen;
    const n = document.createElement('small'); n.textContent = (pos + 1) + ' / ' + items.length;
    info.append(t, m, b, n);
  }
  document.addEventListener('keydown', e => {
    if (view !== 'car' || !$('player').hidden || /INPUT|TEXTAREA/.test(document.activeElement?.tagName || '')) return;
    const k = e.key;
    if (k === 'ArrowRight') carMove(1); else if (k === 'ArrowLeft') carMove(-1);
    else if (k === 'PageDown') carMove(10); else if (k === 'PageUp') carMove(-10);
    else if (k === 'Home') carMove(0, 0); else if (k === 'End') carMove(0, 1e9);
    else if (k === 'Enter') carOpen(); else if (k === 'Escape' || k === 'Backspace') carBack();
    else if (k.length === 1 && /[a-z0-9]/i.test(k)) { const items = carItems(), i = items.findIndex(x => x.label.toLowerCase().startsWith(k.toLowerCase())); if (i >= 0) carMove(0, i); } else return;
    e.preventDefault();
  });
  (() => {
    const st = $('cstage');
    st.addEventListener('wheel', e => { e.preventDefault(); carMove((e.deltaY || e.deltaX) > 0 ? 1 : -1); }, { passive: false });
    st.addEventListener('pointerdown', e => { car.drag = { x: e.clientX, moved: false }; });
    st.addEventListener('pointermove', e => {
      if (!car.drag) return;
      const dx = e.clientX - car.drag.x;
      if (Math.abs(dx) > 70) { carMove(dx < 0 ? 1 : -1); car.drag.x = e.clientX; car.drag.moved = true; }
    });
    const up = () => { setTimeout(() => { car.drag = null; }, 0); };
    st.addEventListener('pointerup', up); st.addEventListener('pointerleave', up);
    st.addEventListener('click', e => { if (car.drag && car.drag.moved) e.stopImmediatePropagation(); }, true);
  })();

  function draw() {
    if (view === 'car') {
      ['agentSec', 'playSec', 'nocoreSec', 'recent', 'favs', 'empty'].forEach(id => { $(id).hidden = true; });
      $('carousel').hidden = false; drawCarousel(); return;
    }
    $('carousel').hidden = true;
    const q = query.toLowerCase();
    let games = cur === 'all' ? all() : (lib.systems.find(s => s.id === cur)?.games || []);
    if (q) games = games.filter(g => [g.title, g.name, g.maker, g.year].some(v => (v || '').toLowerCase().includes(q)));
    $('title').textContent = (cur === 'all' ? 'All games' : lib.systems.find(s => s.id === cur).name) + (q ? ' — "' + query + '"' : '');
    const part = { agent: [], play: [], nocore: [] };
    $('title').title = location.protocol === 'file:' ? 'Opened from disk: the library lists games, but they only start from a web address (serve.bat or your server).' : '';
    // A stale cached index.html lacks the new sections: reload once with a cache-buster instead of showing nothing.
    if (!$('agentSec')) { if (!/[?&]r=/.test(location.search)) location.replace(location.pathname + '?r=' + Date.now()); return; }
    games.forEach(g => (g.nocore ? part.nocore : g.agent ? part.agent : part.play).push(g));
    [['agentSec', 'grid', 'agent'], ['playSec', 'grid2', 'play'], ['nocoreSec', 'grid3', 'nocore']].forEach(([sec, grid, k]) => {
      $(sec).hidden = !part[k].length;
      const cap = k === 'nocore' && !showAllNoCore && part[k].length > 48 ? 48 : part[k].length;
      fill($(grid), part[k].slice(0, cap));
      if (cap < part[k].length) {
        const more = document.createElement('button');
        more.textContent = 'Show ' + (part[k].length - cap) + ' more';
        more.onclick = () => { showAllNoCore = true; draw(); };
        $(grid).appendChild(more);
      }
    });
    $('empty').hidden = games.length > 0;
    $('empty').innerHTML = q ? 'Nothing matches that search.' : 'No games here yet. Put ROM files in <code>roms/&lt;system&gt;/</code> and reload; cores are found automatically.';
    const r = recent.map(find).filter(Boolean), f = favs.map(find).filter(Boolean);
    $('recent').hidden = !r.length || !!q; fill($('recentRow'), r);
    $('favs').hidden = !f.length || !!q; fill($('favRow'), f);
  }

  function play(g) {
    if (location.protocol === 'file:') { alert('Games cannot start from a file:// page (the browser blocks loading ROMs and cores). Run serve.bat and open http://localhost:8080, or open the copy on your server.'); return; }
    if (g.nocore) { alert(g.title + ': no installed core lists this game yet. Unpack the matching core zip into cores/<id>/.'); return; }
    const k = key(g.sys.id, g);
    recent = [k, ...recent.filter(x => x !== k)].slice(0, 12); store.set('recent', recent);
    $('frameWrap').innerHTML = '';
    panes.length = 0;
    addPane(g);
    $('player').hidden = false;
    document.body.style.overflow = 'hidden';
    if (screen.orientation?.lock && /Android|Mobi/i.test(navigator.userAgent)) screen.orientation.lock('landscape').catch(() => {});
  }

  // Each pane is its own game instance with its own screen, text view and controller, so two players (or agents) can compete side by side.
  const panes = [];
  let focused = 0;
  // Session cap: every pane is a whole emulator, so the total is limited (default 4, never more than 6) to keep the machine and the frame rates healthy.
  const maxSessions = () => Math.max(1, Math.min(6, store.get('maxSessions', 4)));
  function setMax(n) { store.set('maxSessions', Math.max(1, Math.min(6, Math.round(n) || 4))); const b = $('cap'); if (b) b.textContent = 'Max ' + maxSessions(); }
  // Watchdog: with several sessions open, if the display rate stays low, say so instead of letting the machine run away.
  let slowCount = 0;
  setInterval(() => {
    if (panes.length < 3) { slowCount = 0; return; }
    const f = panes.map(p => p.fps).filter(x => x !== undefined);
    if (!f.length) return;
    const avg = f.reduce((a, b) => a + b, 0) / f.length;
    slowCount = avg < 20 ? slowCount + 1 : 0;
    if (slowCount >= 3) $('now').textContent = 'Running slowly (' + Math.round(avg) + ' fps) with ' + panes.length + ' sessions: close one or two';
  }, 3000);  // Controls panel: what MAME itself binds each control to (read from the running game), what the MameCraft buttons send, and the gamepad map.
  function renderControls(p) {
    const box = p.ctl; box.innerHTML = '';
    const h = (t, tag = 'h4') => { const x = document.createElement(tag); x.textContent = t; box.appendChild(x); };
    const para = t => { const x = document.createElement('p'); x.textContent = t; box.appendChild(x); };
    const table = (head, rows) => {
      const t = document.createElement('table'), th = t.createTHead().insertRow();
      head.forEach(x => { const c = document.createElement('th'); c.textContent = x; th.appendChild(c); });
      const tb = t.createTBody();
      rows.forEach(r => { const tr = tb.insertRow(); r.forEach(v => { tr.insertCell().textContent = v; }); });
      box.appendChild(t);
    };
    h('Controls: ' + (p.g.name || p.g.title), 'h3');
    h('MameCraft buttons');
    table(['Button', 'Sends', 'Does'], [['Coin', 'key 5', 'Coin 1 (player 1)'], ['Start', 'key 1', 'Start 1 (player 1)'], ['WASD switch', 'W A S D = arrow keys', 'on by default for arcade games'], ['Arrows switch', 'real arrow keys', 'on by default; off blocks them'], ['Pad switch', 'gamepad / joystick', 'pad axes are read from their resting position'], ['Mouse switch', 'mouse movement and buttons', 'paddle, light gun, cursor'], ['Trackball switch', 'click the game to capture the mouse', 'Esc releases it; mouse motion becomes ball motion'], ['Spinner switch', 'mouse wheel, [ and ] keys, pad right stick', 'turns a spinner, dial or paddle'], ['Keys switch', 'every key as typed', 'default for computers; turns WASD off'], ['Fire buttons', 'Ctrl / Alt / Space / Shift', 'buttons 1-4'], ['Esc', 'pause / resume', 'never quits the game']]);
    h('Gamepad (first connected pad)');
    table(['Pad', 'Sends'], [['D-pad / left stick', 'arrow keys'], ['A / B / X / Y', 'Ctrl / Alt / Space / Shift'], ['Start', 'key 1 (Start 1)'], ['Back / Select', 'key 5 (Coin 1)']]);
    const list = p.inputs;
    h('This game\'s bindings (read from MAME)');
    if (!list) { para('Waiting for the game to report its controls (a few seconds after it starts)...'); return; }
    const bound = r => (r.k || r.d) && (r.k || r.d) !== 'None';
    const ctl = list.filter(r => !r.a && bound(r));
    const byP = {};
    ctl.forEach(r => { (byP[r.p] ||= []).push(r); });
    const wantedFirst = r => /coin/i.test(r.n) ? 0 : /start/i.test(r.n) ? 1 : /up|down|left|right/i.test(r.n) ? 2 : 3;
    Object.keys(byP).sort((a, b) => a - b).forEach(k => {
      const rows = byP[k].sort((a, b) => wantedFirst(a) - wantedFirst(b) || a.n.localeCompare(b.n)).map(r => [r.n, r.k || r.d || '', r.d && r.k !== r.d ? r.d : '']);
      h('Player ' + (+k + 1));
      table(['Control', 'Bound to', 'MAME default'], rows);
    });
    const an = list.filter(r => r.a);
    if (an.length) { h('Analog'); table(['Control', 'Bound to'], an.map(r => [r.n, r.k || r.d || ''])); }
    para('"Bound to" lists the keyboard keys and joystick codes MAME accepts for that control, separated by "or". Defaults are in use; there is no remapping yet.');
    if (!list.some(r => /start/i.test(r.n))) para('This game reports no separate Start buttons: players join with their own fire button (Button 1), so the Start button above does nothing here.');
  }
  // Key legend: a small strip over every pane with the keys for Up/Down/Left/Right, Coin, Start and buttons A B X Y.
  // Built from the bindings MAME reports for player 1; before they arrive (or if a control is missing) the MameCraft defaults are shown.
  function renderLegend(p) {
    const box = p.leg; if (!box) return;
    if (store.get('legend', true) === false) { box.hidden = true; return; }
    const list = (p.inputs || []).filter(r => r.p === 0);
    const short = s => String(s || '').split(' or ').map(x => x.trim()).filter(x => x && !/mouse|gun|joy|lightgun|stick/i.test(x))[0] || '';
    const nice = s => s.replace('Left Ctrl', 'L-Ctrl').replace('Right Ctrl', 'R-Ctrl').replace('Left Alt', 'L-Alt').replace('Left Shift', 'L-Shift').replace('Right Shift', 'R-Shift').replace('Keypad ', 'Pad ').replace('Space', 'Space');
    const find = re => { const r = list.find(x => re.test(x.n)); return r ? nice(short(r.k || r.d)) : ''; };
    const w = p.inp && p.inp.wasd;
    const dir = (re, d, wk) => (w ? wk + ' / ' : '') + (find(re) || d);
    const items = [
      ['↑', dir(/ Up$/, 'Up', 'W')], ['↓', dir(/ Down$/, 'Down', 'S')], ['←', dir(/ Left$/, 'Left', 'A')], ['→', dir(/ Right$/, 'Right', 'D')],
      ['Coin', (p.inputs || []).length ? (nice(short((p.inputs.find(x => /^Coin 1$/.test(x.n)) || {}).k)) || '5') : '5'],
      ['Start', find(/^(1 Player Start|P1 Start|Start 1)$/i) || ((p.inputs || []).length && !(p.inputs || []).some(x => /start/i.test(x.n)) ? 'fire' : '1')],
      ['A', find(/ Button 1$/) || 'Ctrl'], ['B', find(/ Button 2$/) || 'Alt'], ['X', find(/ Button 3$/) || 'Space'], ['Y', find(/ Button 4$/) || 'Shift']
    ];
    box.innerHTML = '';
    items.forEach(([k, v]) => { const s = document.createElement('span'), b = document.createElement('b'); b.textContent = k; s.append(b, ' ' + v); box.appendChild(s); });
    box.hidden = false;
  }
  // Touch controls: a floating joystick (left), the fire buttons the game actually uses (right) and small Coin / Start chips.
  // Shown by default on touch screens; the Touch button forces them on or off. They send the same keys as the keyboard.
  const touchOn = () => { const v = store.get('touch', null); return v === null ? matchMedia('(pointer: coarse)').matches : !!v; };
  function renderTouch(p) {
    const box = p.touch; if (!box) return;
    if (!touchOn()) { box.hidden = true; box.innerHTML = ''; return; }
    const i = () => panes.indexOf(p);
    const list = p.inputs || [];
    const nb = list.length ? Math.min(4, list.reduce((m, r) => { const x = /^P1 Button (\d)/.exec(r.n); return x ? Math.max(m, +x[1]) : m; }, 0)) : 2;
    const hasStart = !list.length || list.some(r => /start/i.test(r.n));
    const sig = nb + '|' + hasStart;
    if (box.dataset.sig === sig && !box.hidden) return;
    box.dataset.sig = sig; box.hidden = false; box.innerHTML = '';
    const el = (cls, txt) => { const d = document.createElement('div'); d.className = cls; if (txt) d.textContent = txt; return d; };
    // Coin / Start chips
    const top = el('t-top');
    const chip = (label, name) => { const b = el('t-chip', label); b.onpointerdown = e => { e.preventDefault(); press(i(), name, 220); b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 200); }; return b; };
    top.appendChild(chip('Coin', 'coin'));
    if (hasStart) top.appendChild(chip('Start', 'start'));
    box.appendChild(top);
    // Joystick
    const base = el('t-stick'), knob = el('t-knob');
    base.appendChild(knob); box.appendChild(base);
    let active = null;
    const move = e => {
      const r = base.getBoundingClientRect(), R = r.width / 2;
      let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R);
      const m = Math.hypot(dx, dy) || 1, k = Math.min(1, R * 0.7 / m);
      knob.style.transform = 'translate(' + dx * k + 'px,' + dy * k + 'px)';
      const t = R * 0.28, dirs = [];
      if (dy < -t) dirs.push('up'); else if (dy > t) dirs.push('down');
      if (dx < -t) dirs.push('left'); else if (dx > t) dirs.push('right');
      steer(i(), dirs);
    };
    base.onpointerdown = e => { e.preventDefault(); active = e.pointerId; base.setPointerCapture(e.pointerId); move(e); };
    base.onpointermove = e => { if (e.pointerId === active) move(e); };
    const end = e => { if (e.pointerId !== active) return; active = null; knob.style.transform = ''; steer(i(), null); };
    base.onpointerup = end; base.onpointercancel = end;
    // Fire buttons, only as many as the game uses
    if (nb > 0) {
      const pad = el('t-btns'); pad.dataset.n = nb;
      ['fire1', 'fire2', 'fire3', 'fire4'].slice(0, nb).forEach((name, n) => {
        const b = el('t-btn', 'ABXY'[n]);
        b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('down'); sendKey(i(), name, true); };
        const up = () => { b.classList.remove('down'); sendKey(i(), name, false); };
        b.onpointerup = up; b.onpointercancel = up;
        pad.appendChild(b);
      });
      box.appendChild(pad);
    }
  }
  function addPane(g) {
    if (panes.length >= maxSessions()) { $('now').textContent = 'At the limit of ' + maxSessions() + ' sessions (raise it with the Max button, 6 at most)'; return; }
    // Input sources, each its own switch. Arcade: WASD + arrows + pad + mouse. Computers: typing + arrows + pad + mouse.
    const inpDef = g.kind === 'computer' ? { wasd: false, arrows: true, pad: true, mouse: true, keys: true, ball: false, spin: false } : { wasd: true, arrows: true, pad: true, mouse: true, keys: false, ball: false, spin: false };
    const inp = Object.assign({}, inpDef, store.get('inp2:' + g.title, {}));
    const inpList = o => Object.keys(o).filter(k => o[k]).join(',');
    const p = new URLSearchParams({ s: g.sys.dir || g.sys.id, f: g.file, c: g.core || g.sys.core, e: g.sys.engine, d: lib.data, m: inpList(inp) });
    const el = document.createElement('div');
    el.className = 'pane';
    el.innerHTML = '<div class="plabel"></div><div class="pcap" hidden></div><div class="ptools"><button data-a="coin" aria-label="Insert coin">Coin</button><button data-a="start" aria-label="Start game">Start</button><span class="inps" role="group" aria-label="Input sources"><button data-i="wasd" title="WASD plays as the arrow keys">WASD</button><button data-i="arrows" title="Arrow keys">↑↓←→</button><button data-i="pad" title="Gamepad / joystick">🎮</button><button data-i="mouse" title="Mouse: paddle, light gun, cursor">🖱</button><button data-i="ball" title="Trackball: click the game to capture the mouse (Esc releases it)">🎱</button><button data-i="spin" title="Spinner / dial / paddle: mouse wheel, [ and ] keys, or a pad right stick">🌀</button><button data-i="keys" title="Keyboard: everything you type goes to the machine (computers)">⌨</button></span><button data-a="tv-" aria-label="Smaller text" title="Smaller text (your view only)">A−</button><button data-a="tv+" aria-label="Larger text" title="Larger text (your view only)">A+</button><button data-a="gfx" aria-label="Graphics on or off" title="Graphics on/off (off = text only)">🖼</button><button data-a="snd" aria-label="Sound on or off" title="Sound on/off">🔇</button><button data-a="bot" aria-label="Bot plays this pane">Bot</button><button data-a="redo" aria-label="Restart this pane" title="Restart this pane">↻</button><button data-a="touch" aria-label="Show or hide touch controls" title="On-screen touch joystick and buttons">Touch</button><button data-a="leg" aria-label="Show or hide the key legend" title="Key legend on the game">Keys</button><button data-a="ctl" aria-label="Show the controls and key bindings" title="Controls: the keys and joystick buttons this game uses">Controls</button><button data-a="txt" aria-label="Show or hide the text map">Text</button><button data-a="agent" aria-label="Show what the agent reads" title="Show exactly what the agent reads (debug)">Agent</button></div><div class="ctl" hidden></div><div class="legend" hidden></div><div class="touch" hidden></div><iframe allow="gamepad; autoplay; fullscreen"></iframe><pre class="tv"></pre><pre class="av"></pre>';
    el.querySelector('.plabel').textContent = 'Player ' + (panes.length + 1) + ' · ' + g.title;
    el.querySelector('iframe').src = 'play.html?' + p;
    const pane = { g, el, ctl: el.querySelector('.ctl'), leg: el.querySelector('.legend'), touch: el.querySelector('.touch'), frame: el.querySelector('iframe'), tv: el.querySelector('.tv'), av: el.querySelector('.av'), text: '', inp, params: p };
    const showInp = () => el.querySelectorAll('[data-i]').forEach(b => b.classList.toggle('on', !!pane.inp[b.dataset.i]));
    showInp();
    el.addEventListener('pointerdown', () => { focused = panes.indexOf(pane); panes.forEach(x => x.el.classList.toggle('focus', x === pane)); });
    // Each pane has its own controls, so every pane works on its own.
    el.querySelector('.ptools').addEventListener('click', e => {
      const a = e.target.dataset?.a, i = panes.indexOf(pane);
      const sw = e.target.dataset?.i;
      if (sw) {
        const o = pane.inp; o[sw] = !o[sw];
        // Typing and WASD-as-arrows cannot both own the letter keys.
        if (o[sw] && sw === 'keys') o.wasd = false;
        if (o[sw] && sw === 'wasd') o.keys = false;
        if (o[sw] && sw === 'ball') o.mouse = true;
        if (!o[sw] && sw === 'mouse') o.ball = false;
        store.set('inp2:' + g.title, o); pane.params.set('m', inpList(o)); showInp(); renderLegend(pane); steer(i, null);
        const w = pane.frame.contentWindow;
        if (w && typeof w.craftSetInput === 'function') w.craftSetInput(o);
        return;
      }
      if (a === 'coin' || a === 'start') MameCraft.pressWhenReady(i, a, 900);
      else if (a === 'tv-' || a === 'tv+') { MameCraft.textScale(panes.indexOf(pane), (pane.fs || store.get('fs', 10)) + (a === 'tv+' ? 1 : -1)); }
      else if (a === 'gfx') { MameCraft.graphics(panes.indexOf(pane), pane.el.classList.contains('nogfx')); }
      else if (a === 'snd') { MameCraft.sound(panes.indexOf(pane), !pane.snd); }
      else if (a === 'bot') { MameCraft.bot(i, !pane.bot); e.target.classList.toggle('on', !!pane.bot); }
      else if (a === 'redo') { steer(i, null); pane.data = null; pane.frame.src = pane.frame.src; }
      else if (a === 'touch') { store.set('touch', !touchOn()); panes.forEach(x => { if (x.touch) x.touch.dataset.sig = ''; renderTouch(x); }); e.target.classList.toggle('on', touchOn()); }
      else if (a === 'leg') { store.set('legend', store.get('legend', true) === false); panes.forEach(renderLegend); e.target.classList.toggle('on', store.get('legend', true) !== false); }
      else if (a === 'ctl') { const open = !pane.ctl.hidden; pane.ctl.hidden = open; e.target.classList.toggle('on', !open); if (!open) renderControls(pane); }
      else if (a === 'txt') el.classList.toggle('showtext');
      else if (a === 'agent') { el.classList.toggle('agent'); e.target.classList.toggle('on', el.classList.contains('agent')); renderAgent(pane, true); }
    });
    panes.push(pane);
    if (store.get('fs', 0)) { pane.fs = store.get('fs', 10); pane.tv.style.fontSize = pane.fs + 'px'; }
    $('frameWrap').appendChild(el);
    $('now').textContent = panes.length > 1 ? panes.length + ' players' : g.title + ' · ' + g.sys.name;
    el.dispatchEvent(new Event('pointerdown'));
  }

  const KEYS = {
    coin: ['5', 'Digit5', 53], start: ['1', 'Digit1', 49], coin2: ['6', 'Digit6', 54], start2: ['2', 'Digit2', 50],
    up: ['ArrowUp', 'ArrowUp', 38], down: ['ArrowDown', 'ArrowDown', 40], left: ['ArrowLeft', 'ArrowLeft', 37], right: ['ArrowRight', 'ArrowRight', 39],
    fire1: ['Control', 'ControlLeft', 17], fire2: ['Alt', 'AltLeft', 18], fire3: [' ', 'Space', 32], fire4: ['Shift', 'ShiftLeft', 16]
  };
  function sendKey(i, name, down) {
    const w = panes[i]?.frame.contentWindow, k = KEYS[name];
    if (!w || !k) return false;
    const ev = new w.KeyboardEvent(down ? 'keydown' : 'keyup', { key: k[0], code: k[1], keyCode: k[2], which: k[2], bubbles: true, cancelable: true });
    const c = w.document.getElementById('canvas');
    (c || w).dispatchEvent(ev);
    return true;
  }
  function press(i, name, ms = 350) {
    if (!sendKey(i, name, true)) return false;
    setTimeout(() => sendKey(i, name, false), ms);
    return true;
  }
  // A bot holds one or two directions at once (the way it is going plus the next turn), like rolling a joystick.
  // New keys go down before old ones come up, so there is never a gap with nothing held.
  function steer(i, dirs) {
    const p = panes[i];
    if (!p) return;
    const want = !dirs ? [] : Array.isArray(dirs) ? dirs : [dirs], held = p.held || [];
    if (want.length === held.length && want.every((d, n) => d === held[n])) return;
    want.forEach(d => { if (!held.includes(d)) sendKey(i, d, true); });
    held.forEach(d => { if (!want.includes(d)) sendKey(i, d, false); });
    p.held = want;
  }
  // The bot decides the moment a fresh reading arrives (every reading from the game), and also on a slow timer as a backup.
  function botStep(p) {
    if (!p || !p.bot || !p.data) return;
    const fn = window.CRAFT_BOTS?.[p.data.game];
    if (fn) steer(panes.indexOf(p), fn(Object.assign({}, p.data, { goal: p.goal, lastDir: p.held && p.held[0], mem: p.mem || (p.mem = {}) })));
  }
  setInterval(() => panes.forEach(botStep), 120);
  function label(p, i) {
    const d = p.data;
    p.el.querySelector('.plabel').textContent = 'Player ' + (i + 1) + (p.bot ? ' (bot)' : '') + ' · ' + p.g.title + (d ? ' · score ' + d.score + ' · lives ' + d.lives : '') +
      (p.fps !== undefined ? ' · ' + p.fps + ' fps display' : '') + (p.emu !== undefined ? ' · game ' + p.emu + '/60' : '');
  }
  // For agents: window.MameCraft.state() lists every pane with its text view and structured data; press(i,'left',200) taps a key,
  // steer(i,'left') holds one, bot(i,true) lets the built-in player drive.
  // Event stream for agents: only things that matter get reported (dot eaten, power pellet, ghosts turn blue, a collision of centres, life lost,
  // game over), each with a sequence number. The coarse block map (one character per tile) only changes revision when one of these happens.
  // Debug panel: exactly what the agent reads (plain text, coarse block map, event log). Redrawn about 4 times a second, and only while open.
  function renderAgent(p, force) {
    if (!p.el.classList.contains('agent')) return;
    const now = performance.now();
    if (!force && p.avT && now - p.avT < 250) return;
    p.avT = now;
    const d = p.data, lines = (p.text || '').split('\n');
    let plain = lines.join('\n');
    if (d && d.mapFrom !== undefined) {
      const off = lines[0] && /^(EXACT|PIXELS)/.test(lines[0]) ? 1 : 0;
      plain = lines.slice(0, 3 + off).concat(['   [... fine map: ' + (d.mapTo - d.mapFrom - 3) + ' rows of 3x3 characters per tile, left out here; see the Text view ...]'], lines.slice(d.mapTo + off)).join('\n');
    }
    const blocks = MameCraft.blocks(panes.indexOf(p));
    const ev = (p.events || []).slice(-14).map(e => {
      const { seq, t, type, ...rest } = e;
      return '#' + seq + ' ' + type + ' ' + Object.entries(rest).filter(([k, v]) => v !== undefined && !/^(data|at)$/.test(k)).map(([k, v]) => k + '=' + (Array.isArray(v) ? '(' + v.join(',') + ')' : v)).join(' ');
    });
    // For the human only (not part of the agent's feed): who each character is and how it is behaving toward the others.
    let who = '';
    if (d && d.pac && d.pac[0] >= 0 && d.pac[0] < 28 && d.pac[1] >= 0 && d.pac[1] < 31) {
      p.lastDist = p.lastDist || {};
      const inHouse = g => g.tx >= 11 && g.tx <= 16 && g.ty >= 13 && g.ty <= 15, atDoor = g => (g.tx === 13 || g.tx === 14) && g.ty <= 12 && g.ty >= 11;
      who = d.ghosts.map(g => {
        const dist = Math.abs(g.tx - d.pac[0]) + Math.abs(g.ty - d.pac[1]), last = p.lastDist[g.name];
        const trend = last === undefined || last === dist ? 'steady' : dist < last ? 'closing in' : 'backing off';
        p.lastDist[g.name] = dist;
        const parked = g.tx < 0 || g.tx > 27 || g.ty < 0 || g.ty > 30;
        const state = parked ? 'off-screen' : g.scared ? 'frightened (can be eaten)' : inHouse(g) ? 'in the ghost house' : atDoor(g) ? 'leaving the house' : 'hunting';
        return (g.name + ':').padEnd(8) + state + (parked ? '' : ', heading ' + g.heading + ', ' + dist + ' tiles from Pac-Man, ' + trend);
      });
      const h = (p.held || []).join('+');
      const tgt = p.mem && p.mem.target ? ' target (' + p.mem.target.join(',') + ')' : '';
      const goal = p.goal ? ', goal ' + p.goal.type + (p.goal.type === 'tile' ? ' (' + p.goal.x + ',' + p.goal.y + ')' : '') : '';
      who.unshift('PacMan: ' + (p.bot ? 'driven by the bot' : 'driven by hand or an agent') + ', heading ' + (window.__noop || (d.pacInfo && d.pacInfo.heading) || '-') + (h ? ', holding ' + h : '') + tgt + goal);
      who = '\n\n== WHO IS DOING WHAT (for you, not part of the agent feed) ==\n' + who.join('\n');
    }
    p.av.textContent = '== PLAIN TEXT (what the agent reads) ==\n' + plain + '\n\n== COARSE BLOCKS' + (blocks ? ' (rev ' + blocks.rev + ')' : '') + ' ==\n' + (blocks ? blocks.map : '(no game data yet)') + '\n\n== EVENTS (latest last) ==\n' + (ev.length ? ev.join('\n') : '(none yet)') + who;
  }

  function trackEvents(p) {
    const d = p.data, prev = p.prev;
    if (!d || d.demo === undefined) return;
    p.events = p.events || []; p.seq = p.seq || 0; p.rev = p.rev || 0;
    const push = ev => { ev.seq = ++p.seq; ev.t = Date.now(); p.events.push(ev); if (p.events.length > 300) p.events.shift(); p.rev++; };
    const onBoard = (x, y) => x >= 0 && x < 28 && y >= 0 && y < 31;
    if (prev && !d.demo) {
      if (d.dots < prev.dots) push({ type: 'ate', what: d.grid.join('').split('o').length < prev.grid.join('').split('o').length ? 'power' : 'dot', dots: d.dots, score: d.score });
      if (d.lives < prev.lives && prev.lives <= 5) push({ type: 'lifeLost', lives: d.lives, at: d.pac });
      if (d.ghosts.some(g => g.scared) && !prev.ghosts.some(g => g.scared) && d.ghosts.some(g => g.scared && onBoard(g.tx, g.ty))) push({ type: 'ghostsBlue' });
      if (d.pac && d.pacInfo && onBoard(d.pac[0], d.pac[1])) for (const g of d.ghosts) {
        if (!onBoard(g.tx, g.ty)) continue;   // sprites parked off-screen (death animation, level change) are not real positions
        const dx = g.px - d.pacInfo.px, dy = g.py - d.pacInfo.py, dist = Math.abs(dx) + Math.abs(dy);
        // The small detail: exact pixel positions and headings of both sides at the moment, so a hit and a near miss can be told apart.
        const detail = { ghost: g.name, frightened: g.scared, at: d.pac, pacPx: [d.pacInfo.px, d.pacInfo.py], ghostPx: [g.px, g.py], dpx: dx, dpy: dy, pacHeading: d.pacInfo.heading, ghostHeading: g.heading };
        const wasSame = prev.pac && prev.ghosts.find(x => x.name === g.name && x.tx === d.pac[0] && x.ty === d.pac[1]);
        if (g.tx === d.pac[0] && g.ty === d.pac[1] && !wasSame) push(Object.assign({ type: 'collision' }, detail));
        p.near = p.near || {};
        if (dist < 12 && !(g.tx === d.pac[0] && g.ty === d.pac[1]) && !p.near[g.name]) { p.near[g.name] = true; push(Object.assign({ type: 'nearMiss', gap: dist }, detail)); }
        if (dist >= 20) p.near[g.name] = false;
      }
      if (d.dots === 0 && prev.dots >= 1 && prev.dots <= 3) push({ type: 'levelClear' });
    }
    if (prev && !prev.demo && d.demo) push({ type: 'gameOver', score: prev.score });
    p.prev = { dots: d.dots, lives: d.lives, grid: d.grid, ghosts: d.ghosts, pac: d.pac, demo: d.demo, score: d.score };
  }

  window.MameCraft = {
    // Navigating the interface without clicking: library() lists the games, open(title) starts one, addPane() adds a player, close() closes everything, panes() lists what is open.
    // restart(i): a fresh game in that pane (one coin per run). seq(i): the latest event number, to count what happens from now on.
    restart: i => { const p = panes[i]; if (!p) return false; steer(i, null); p.data = null; p.prev = null; p.mem = {}; p.goal = null; p.frame.src = p.frame.src; return true; },
    seq: i => panes[i]?.seq || 0,
    library: () => lib ? all().map(g => ({ title: g.title, name: g.name || g.title, year: g.year || '', maker: g.maker || '', system: g.sys.name, id: key(g.sys.id, g), core: g.core || g.sys.core, agent: !!g.agent, playable: !g.nocore })) : [],
    open: titleOrId => { const q = String(titleOrId).toLowerCase(); const g = all().find(x => key(x.sys.id, x).toLowerCase() === q || x.title.toLowerCase() === q) || all().find(x => x.title.toLowerCase().includes(q) || (x.name || '').toLowerCase().includes(q)); if (!g) return false; play(g); return g.title; },
    maxSessions: n => { if (n !== undefined) setMax(n); return maxSessions(); },
    addPane: () => { if (panes.length && panes.length < maxSessions()) { addPane(panes[focused].g); return panes.length - 1; } return -1; },
    close: () => close(),
    panes: () => panes.map((p, i) => ({ pane: i, game: p.g.title, bot: !!p.bot, sound: !!p.snd, graphics: !p.el.classList.contains('nogfx'), phase: p.data && p.data.phase })),
    keys: Object.keys(KEYS),
    press, steer,
    bot: (i, on = true) => { const p = panes[i]; if (p) { p.bot = on; if (!on) steer(i, null); label(p, i); p.el.querySelector('[data-a=bot]').classList.toggle('on', on); } },
    // goal(i,{type:'dots'|'power'|'ghosts'|'tile',x,y}) tells the bot what to go for; say(i,'text') shows a caption on the pane.
    // textScale(i,px) changes only how big the text map looks on screen (your view); the text and data agents read are unchanged.
    textScale: (i, px) => { const p = panes[i]; if (!p) return; p.fs = Math.max(4, Math.min(30, px)); p.tv.style.fontSize = p.fs + 'px'; store.set('fs', p.fs); },
    // graphics(i,false) hides the picture and shows only the text map (the game keeps running); graphics(i,true) brings the picture back.
    graphics: (i, on) => { const p = panes[i]; if (!p) return; p.el.classList.toggle('nogfx', !on); if (!on) p.el.classList.add('showtext'); const b = p.el.querySelector('[data-a=gfx]'); b.classList.toggle('on', !on); b.title = on ? 'Graphics on (click for text only)' : 'Graphics off (click to show the picture)'; },
    // sound(i,true|false) turns that pane's sound on or off (off by default).
    sound: (i, on) => { const p = panes[i]; if (!p) return; p.snd = on; try { p.frame.contentWindow.craftMute?.(!on); } catch (e) {} const b = p.el.querySelector('[data-a=snd]'); b.textContent = on ? '🔊' : '🔇'; b.classList.toggle('on', on); },
    goal: (i, g) => { if (panes[i]) panes[i].goal = g; },
    // goTo(i,x,y,timeoutMs,{risk}): give a destination; the bot finds the path and the hands do the steering. It follows the destination more firmly than the
    // default (risk 0.4 = bolder near ghosts); pass {risk:1} to be as careful as normal. Resolves when Pac-Man is there (or after timeoutMs).
    goTo: async (i, x, y, timeoutMs = 20000, opts = {}) => {
      const p = panes[i]; if (!p) return false;
      p.goal = { type: 'tile', x, y, risk: opts.risk ?? 0.4 }; MameCraft.bot(i, true);
      const t0 = Date.now();
      while (Date.now() - t0 < timeoutMs) {
        const d = p.data;
        if (d && d.pac && d.pac[0] === x && d.pac[1] === y) { p.goal = null; return true; }
        await new Promise(r => setTimeout(r, 100));
      }
      p.goal = null; return false;
    },
    // waitFor(i,'ghostNear',{tiles:5}) | 'lifeLost' | 'ghostsBlue' | 'levelClear' | 'gameOver': wakes when it happens, so agents need not poll.
    waitFor: async (i, event, opts = {}) => {
      const p = panes[i]; if (!p) return null;
      const t0 = Date.now(), timeout = opts.timeoutMs || 60000, lives0 = p.data && p.data.lives;
      while (Date.now() - t0 < timeout) {
        const d = p.data;
        if (d) {
          const near = d.pac && d.ghosts.filter(g => !g.scared).map(g => Math.abs(g.tx - d.pac[0]) + Math.abs(g.ty - d.pac[1])).sort((a, b) => a - b)[0];
          if (event === 'ghostNear' && near !== undefined && near <= (opts.tiles || 5)) return { event, distance: near, data: d };
          if (event === 'lifeLost' && lives0 !== undefined && d.lives < lives0) return { event, data: d };
          if (event === 'ghostsBlue' && d.ghosts.some(g => g.scared)) return { event, data: d };
          if (event === 'levelClear' && d.dots === 0) return { event, data: d };
          if (event === 'gameOver' && d.demo) return { event, data: d };
        }
        await new Promise(r => setTimeout(r, 80));
      }
      return { event, timedOut: true, data: p.data };
    },
    say: (i, t) => { const c = panes[i]?.el.querySelector('.pcap'); if (c) { c.textContent = t || ''; c.hidden = !t; } },
    // play(i): wait for the game's menu, insert a coin (retry until a credit registers), start, then let the bot drive.
    play: async i => {
      const p = panes[i], sleep = ms => new Promise(r => setTimeout(r, ms));
      if (!p) return;
      const say = t => MameCraft.say(i, t), started = () => p.data && p.data.ready && p.data.lives >= 2 && !p.data.demo;
      say('AI: waiting for the game menu...');
      for (let t = 0; t < 400 && !(p.data && p.data.ready); t++) await sleep(500);
      await sleep(1500);
      for (let n = 0; n < 30 && !started() && !(p.data && p.data.credits > 0); n++) { say('AI: inserting coin'); press(i, 'coin', 900); await sleep(1800); }
      for (let n = 0; n < 20 && !started(); n++) { say('AI: pressing start'); press(i, 'start', 900); await sleep(1800); }
      MameCraft.bot(i, true);
      say(started() ? 'AI: playing' : 'AI: could not start, press Coin then Start');
    },
    // pressWhenReady: coin/start only count after the game's menu is up, so wait for it.
    pressWhenReady: async (i, name, ms = 900) => {
      const p = panes[i], sleep = t => new Promise(r => setTimeout(r, t));
      if (!p) return false;
      // Games without a memory reader never produce data, so press straight away instead of waiting for it.
      // A short tap: some boards (Atari) ignore a coin switch that stays down too long, as if it were jammed.
      if (!p.g.agent) return press(i, name, Math.min(ms, 250));
      for (let t = 0; t < 60 && !p.data; t++) await sleep(500);
      if (!p.data) return press(i, name, ms);
      for (let t = 0; t < 400 && !(p.data && p.data.ready); t++) { MameCraft.say(i, 'waiting for the menu...'); await sleep(500); }
      MameCraft.say(i, '');
      // Retry until the game confirms it took the key: a credit appears for Coin, lives start for Start.
      for (let n = 0; n < 8; n++) {
        const d = p.data, c0 = d && d.credits;
        press(i, name, ms);
        await sleep(1800);
        const e = p.data;
        if (!e || !d || name !== 'coin' && name !== 'start') return true;
        if (name === 'coin' && e.credits > c0) return true;
        if (name === 'start' && ((e.lives >= 2 && !e.demo) || e.credits < c0)) return true;
      }
      return false;
    },
    state: () => panes.map((p, i) => ({ pane: i, game: p.g.title, bot: !!p.bot, score: p.data?.score, lives: p.data?.lives, held: p.held || [], target: p.mem?.target || null, data: p.data, text: p.text })),
    // events(i, sinceSeq): everything that happened since (dots eaten, collisions, life lost...). nextEvent(i, types, timeoutMs): wait for one.
    // blocks(i): the coarse map, one character per tile; {rev, map} and rev only changes when an event happens, so it is cheap to check.
    events: (i, since = 0) => (panes[i]?.events || []).filter(e => e.seq > since),
    nextEvent: async (i, types, timeoutMs = 60000) => {
      const p = panes[i]; if (!p) return null;
      const want = types ? [].concat(types) : null, start = p.seq || 0, t0 = Date.now();
      while (Date.now() - t0 < timeoutMs) {
        const hit = (p.events || []).find(e => e.seq > start && (!want || want.includes(e.type)));
        if (hit) return hit;
        await new Promise(r => setTimeout(r, 50));
      }
      return { type: 'timeout' };
    },
    blocks: i => { const p = panes[i], d = p && p.data; if (!d) return null; const g = d.grid.map(r => r.split('')); d.ghosts.forEach(x => { if (g[x.ty] && g[x.ty][x.tx] !== undefined) g[x.ty][x.tx] = x.scared ? 'f' : x.name[0]; }); if (d.pac && g[d.pac[1]] && g[d.pac[1]][d.pac[0]] !== undefined) g[d.pac[1]][d.pac[0]] = '@'; return { rev: p.rev || 0, map: g.map(r => r.join('')).join('\n') }; },
    // map(i, scale): the shared map convention for every game. (0,0) is always the UPPER-LEFT corner, x grows right, y grows down, and the map is as wide
    // as the game needs. scale is characters per game tile: 1 (one char per tile), 3 (3x3, the default for detail) or 9 (9x9, finest). A tile is d.tile pixels
    // (8 for the arcade boards). Sprites sit at their exact pixel position; the CENTRE character of a sprite is the one that counts (collision), the rest is body.
    map: (i, scale = 3) => {
      const p = panes[i], d = p && p.data; if (!d || !d.grid) return null;
      const s = [1, 3, 9].includes(scale) ? scale : 3, tile = d.tile || 8, H = d.grid.length, W = d.grid[0].length;
      const cell = { '#': '#', 'o': 'o', 'd': '=' };
      const rows = Array.from({ length: H * s }, () => Array(W * s).fill(' '));
      for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
        const ch = d.grid[ty][tx], m = Math.floor(s / 2);
        for (let r = 0; r < s; r++) for (let c = 0; c < s; c++) {
          let v = ' ';
          if (cell[ch]) v = cell[ch]; else if (ch === '.' && r === m && c === m) v = '.';
          rows[ty * s + r][tx * s + c] = v;
        }
      }
      const put = (px, py, body, centre) => {
        const cx = Math.floor(px * s / tile), cy = Math.floor(py * s / tile), half = Math.floor(s / 2);
        for (let dy = -half; dy <= half; dy++) for (let dx = -half; dx <= half; dx++) {
          const yy = cy + dy, xx = cx + dx;
          if (yy >= 0 && yy < rows.length && xx >= 0 && xx < rows[0].length) rows[yy][xx] = dx === 0 && dy === 0 ? centre : body;
        }
      };
      if (d.pacInfo) put(d.pacInfo.px, d.pacInfo.py, s === 1 ? '@' : 'm', '@');
      d.ghosts.forEach(g => { if (g.px >= 0 && g.py >= 0) put(g.px, g.py, g.scared ? '~' : g.name[0].toLowerCase(), g.scared ? 'f' : g.name[0]); });
      return { game: p.g.title, origin: 'top-left', x: 'right', y: 'down', scale, tile, width: rows[0].length, height: rows.length, map: rows.map(r => r.join('')).join('\n'),
        legend: '# wall, . dot (centre of its tile), o power pellet, = ghost door, @ Pac-Man centre, m body, B P I C ghost centres (lowercase = body), f/~ frightened ghost' };
    },
    text: i => panes[i]?.text || '',
    // ansi(i): the same map with ANSI colour codes, for terminals (text(i) stays plain for agents).
    ansi: i => (panes[i]?.data && panes[i].data.ansi) || panes[i]?.text || '',
  };

  function close() {
    $('frameWrap').innerHTML = '';
    panes.length = 0;
    $('player').hidden = true;
    document.body.style.overflow = '';
    screen.orientation?.unlock?.();
    draw();
  }

  // Minimal ANSI (SGR) to HTML: 30-37 / 90-97 foreground, 40-47 / 100-107 background, 38;5;n / 48;5;n, 1 bold, 0 reset.
  const ANSI16 = ['#000000', '#cd3131', '#0dbc79', '#e5e510', '#2472c8', '#bc3fbc', '#11a8cd', '#e5e5e5', '#666666', '#ff5555', '#55ff55', '#ffff55', '#5599ff', '#ff77ff', '#55ffff', '#ffffff'];
  const ansi256 = n => { if (n < 16) return ANSI16[n]; if (n >= 232) { const v = 8 + (n - 232) * 10; return 'rgb(' + v + ',' + v + ',' + v + ')'; } n -= 16; const q = [0, 95, 135, 175, 215, 255]; return 'rgb(' + q[Math.floor(n / 36)] + ',' + q[Math.floor(n / 6) % 6] + ',' + q[n % 6] + ')'; };
  function ansiToHtml(s) {
    const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    let out = '', st = {}, last = 0;
    const span = t => { if (!t) return ''; const css = (st.fg ? 'color:' + st.fg + ';' : '') + (st.bg ? 'background:' + st.bg + ';' : '') + (st.b ? 'font-weight:700;' : ''); return css ? '<span style="' + css + '">' + esc(t) + '</span>' : esc(t); };
    s.replace(/\x1b\[([0-9;]*)m/g, (m, codes, idx) => {
      out += span(s.slice(last, idx)); last = idx + m.length;
      const c = codes === '' ? [0] : codes.split(';').map(Number);
      for (let i = 0; i < c.length; i++) {
        const v = c[i];
        if (v === 0) st = {}; else if (v === 1) st.b = true;
        else if (v >= 30 && v <= 37) st.fg = ANSI16[v - 30]; else if (v >= 90 && v <= 97) st.fg = ANSI16[v - 90 + 8];
        else if (v >= 40 && v <= 47) st.bg = ANSI16[v - 40]; else if (v >= 100 && v <= 107) st.bg = ANSI16[v - 100 + 8];
        else if ((v === 38 || v === 48) && c[i + 1] === 5) { const col = ansi256(c[i + 2]); if (v === 38) st.fg = col; else st.bg = col; i += 2; }
      }
      return m;
    });
    return out + span(s.slice(last));
  }
  const LAYOUTS = [['', '⇅', 'Stacked'], ['cols', '⇄', 'Side by side'], ['grid', '⊞', 'Grid']];
  function setLayout(n) {
    const l = LAYOUTS[n % LAYOUTS.length];
    $('frameWrap').className = l[0];
    $('lay').textContent = l[1]; $('lay').title = 'Layout: ' + l[2];
    store.set('layout', n % LAYOUTS.length);
  }
  window.MameCraft.layout = setLayout;
  setLayout(store.get('layout', 0));
  $('lay').onclick = () => setLayout(store.get('layout', 0) + 1);
  $('cap').onclick = () => { const n = maxSessions(); setMax(n >= 6 ? 2 : n + 1); };
  setMax(maxSessions());
  $('add').onclick = () => { if (panes.length) addPane(panes[focused].g); };
  $('addbot').onclick = () => { if (panes.length < maxSessions() && panes.length) { addPane(panes[focused].g); MameCraft.play(panes.length - 1); } };
  $('close').onclick = close;
  $('full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : $('player').requestFullscreen?.()).catch?.(() => {});
  $('menu').onclick = () => $('systems').classList.toggle('open');
  const applyTheme = t => { if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; };
  applyTheme(store.get('theme', ''));
  document.querySelectorAll('#views button[data-v]').forEach(b => { b.onclick = () => setView(b.dataset.v); });
  setView(view);
  $('imgToggle').onclick = () => setImages(!showImages);
  setImages(showImages);
  $('theme').onclick = () => {
    const dark = (document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')) === 'dark';
    const t = dark ? 'light' : 'dark'; store.set('theme', t); applyTheme(t);
  };
  $('q').oninput = e => { query = e.target.value.trim(); draw(); };
  window.addEventListener('message', e => {
    if (e.data?.craft !== 'mame') return;
    const pane = panes.find(p => p.frame.contentWindow === e.source);
    if (e.data.type === 'inputs' && pane) { pane.inputs = e.data.list || []; if (!pane.ctl.hidden) renderControls(pane); renderLegend(pane); renderTouch(pane); return; }
    if (e.data.type === 'data' && pane) { pane.data = e.data.data || null; pane.fps = e.data.fps; trackEvents(pane); botStep(pane); return; }
    if (e.data.type === 'text' && pane) {
      pane.text = e.data.text; pane.data = e.data.data || null; pane.fps = e.data.fps;
      trackEvents(pane);
      // Human view: render the ANSI-coloured copy (the plain text agents read is unchanged).
      const dd = pane.data;
      // Only redraw the on-screen text when it is visible, and at most 5 times a second (redrawing it is what costs frames).
      const shown = pane.el.classList.contains('showtext') || pane.el.classList.contains('nogfx'), nowT = performance.now();
      if (shown && (!pane.drawT || nowT - pane.drawT >= 200)) {
        pane.drawT = nowT;
        const html = dd && dd.ansi ? ansiToHtml((e.data.text.startsWith('EXACT') || e.data.text.startsWith('PIXELS') ? e.data.text.split('\n')[0] + '\n' : '') + dd.ansi) : null;
        if (html === null) { pane.tv.textContent = e.data.text; pane.rowsHtml = null; }
        else {
          // Update only the lines that changed: most of the map is the same from one reading to the next.
          const lines = html.split('\n');
          if (!pane.rowsHtml || pane.rowsHtml.length !== lines.length || pane.tv.children.length !== lines.length) {
            pane.tv.innerHTML = lines.map(l => '<div>' + (l || ' ') + '</div>').join('');
            pane.rowsHtml = lines.slice();
          } else lines.forEach((l, i) => { if (l !== pane.rowsHtml[i]) { pane.tv.children[i].innerHTML = l || ' '; pane.rowsHtml[i] = l; } });
        }
      }
      // Game rate: emulated frames per second, measured from the game's own frame counter (native Pac-Man runs at 60).
      const f = pane.data && pane.data.frame, now = performance.now();
      if (f !== undefined && pane.fr && f >= pane.fr.f && now - pane.fr.t >= 800) { pane.emu = Math.round((f - pane.fr.f) * 1000 / (now - pane.fr.t)); pane.fr = { f, t: now }; }
      else if (f !== undefined && (!pane.fr || f < pane.fr.f)) pane.fr = { f, t: now };
      label(pane, panes.indexOf(pane));
      renderAgent(pane);
    }
    if (e.data.type === 'error') $('now').textContent = 'Error: ' + e.data.msg;
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  load();
})();
