// Trials: run the same game in 1-4 panes at once (visible), each pane playing with the bot, restarting after every game over, and log every run.
// Settings (here: the bot's risk) are compared fairly by running each the same number of times. Results are kept in localStorage and can be exported.
(() => {
  const $ = id => document.getElementById(id);
  const KEY = 'mamecraft.runs';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  const save = r => localStorage.setItem(KEY, JSON.stringify(r.slice(-500)));
  let running = false, stop = false;

  const panel = document.createElement('div');
  panel.id = 'trials';
  panel.hidden = true;
  panel.innerHTML = `
    <div class="th"><b>Trials</b><span id="tstat"></span><button id="tclose" aria-label="Close trials">✕</button></div>
    <div class="tf">
      <label>Game <select id="tgame"></select></label>
      <label>At once <input id="tpar" type="number" min="1" max="4" value="2"></label>
      <label>Runs per setting <input id="truns" type="number" min="1" max="50" value="3"></label>
      <label>Risk settings <input id="trisk" value="1, 0.6" title="Comma-separated bot risk values to compare (1 = careful, lower = bolder)"></label>
      <button id="tgo">Start</button><button id="tstop" disabled>Stop</button>
    </div>
    <div class="tsum" id="tsum"></div>
    <div class="tlog" id="tlog"></div>
    <div class="tj"><input id="tnote" placeholder="Your note: what did you notice? (saved with the date, kept next to the runs)"><button id="tnoteadd">Add note</button></div>
    <div class="tlog" id="tjournal"></div>
    <div class="tb"><button id="tcsv">Export CSV</button><button id="tjson">Export full log (with timelines)</button><button id="tclear">Clear log</button></div>`;
  document.body.appendChild(panel);

  function summary(rows) {
    const by = {};
    rows.forEach(r => { (by[r.setting] = by[r.setting] || []).push(r); });
    const avg = (a, f) => a.length ? (a.reduce((s, x) => s + f(x), 0) / a.length) : 0;
    return '<table><tr><th>Setting</th><th>Runs</th><th>Avg score</th><th>Best</th><th>Avg lives lost</th><th>Avg seconds</th><th>Avg near misses</th><th>Avg dots/min</th></tr>' +
      Object.entries(by).map(([k, a]) => '<tr><td>' + k + '</td><td>' + a.length + '</td><td>' + avg(a, r => r.score).toFixed(0) + '</td><td>' + Math.max(...a.map(r => r.score)) +
        '</td><td>' + avg(a, r => r.livesLost).toFixed(1) + '</td><td>' + avg(a, r => r.seconds).toFixed(0) + '</td><td>' + avg(a, r => r.nearMisses).toFixed(1) +
        '</td><td>' + avg(a, r => r.seconds ? r.dots * 60 / r.seconds : 0).toFixed(0) + '</td></tr>').join('') + '</table>';
  }
  function render() {
    const rows = load();
    $('tsum').innerHTML = rows.length ? summary(rows) : '<i>No runs yet.</i>';
    $('tlog').textContent = rows.slice(-12).map(r => new Date(r.ts).toLocaleTimeString() + '  ' + r.game + '  [' + r.setting + ']  pane ' + (r.pane + 1) + '  score ' + r.score + '  lives lost ' + r.livesLost + '  dots ' + r.dots + '  near ' + r.nearMisses + '  hits ' + r.collisions + '  ' + r.seconds + 's  coins ' + r.coins).join('\n');
    $('tjournal').textContent = journal().slice(-6).map(j => new Date(j.ts).toLocaleString() + '  ' + j.note + (j.context ? '   [' + j.context + ']' : '')).join('\n');
  }
  const JKEY = 'mamecraft.journal';
  const journal = () => { try { return JSON.parse(localStorage.getItem(JKEY)) || []; } catch (e) { return []; } };

  async function runOne(i, job, game) {
    MameCraft.restart(i);
    const risk = job.risk;
    await new Promise(r => setTimeout(r, 1500));
    const s0 = MameCraft.seq(i);
    await MameCraft.play(i);
    MameCraft.goal(i, { type: 'dots', risk });
    const t0 = Date.now();
    const end = await MameCraft.nextEvent(i, ['gameOver'], 10 * 60 * 1000);
    const evs = MameCraft.events(i, s0), c = {};
    evs.forEach(e => { c[e.type] = (c[e.type] || 0) + 1; });
    // The path, not just the result: a compact timeline (seconds into the run), dots grouped per 10 seconds.
    const trail = []; let bucket = -1, ateN = 0;
    const flush = () => { if (ateN) trail.push(bucket * 10 + '-' + (bucket * 10 + 10) + 's ate ' + ateN); ateN = 0; };
    evs.forEach(e => {
      const sec = Math.max(0, Math.round((e.t - t0) / 1000));
      if (e.type === 'ate') { const bk = Math.floor(sec / 10); if (bk !== bucket) { flush(); bucket = bk; } ateN++; return; }
      flush();
      trail.push(sec + 's ' + e.type + (e.ghost ? ' ' + e.ghost : '') + (e.gap !== undefined ? ' gap ' + e.gap + 'px' : '') + (e.dpx !== undefined ? ' d(' + e.dpx + ',' + e.dpy + ')' : '') + (e.lives !== undefined ? ' lives ' + e.lives : ''));
    });
    flush();
    const st = MameCraft.state()[i];
    const row = { ts: Date.now(), game, setting: job.label, risk, pane: i, score: end.score ?? (st && st.score) ?? 0, livesLost: end.type === 'gameOver' ? Math.min(3, (c.lifeLost || 0) + ((c.lifeLost || 0) < 3 ? 1 : 0)) : (c.lifeLost || 0), dots: c.ate || 0, nearMisses: c.nearMiss || 0,
      collisions: c.collision || 0, levels: c.levelClear || 0, seconds: Math.round((Date.now() - t0) / 1000), coins: 1, timedOut: end.type === 'timeout', trail: trail.slice(0, 80) };
    const rows = load(); rows.push(row); save(rows); render();
  }

  async function start() {
    if (running) return;
    const par = Math.max(1, Math.min(MameCraft.maxSessions(), +$('tpar').value || 1)), per = Math.max(1, +$('truns').value || 1);
    const risks = $('trisk').value.split(',').map(s => parseFloat(s)).filter(x => !isNaN(x));
    if (!risks.length) risks.push(1);
    const game = $('tgame').value;
    running = true; stop = false; $('tgo').disabled = true; $('tstop').disabled = false;
    // Open the game and make `par` panes, laid out in a grid so you can watch them all.
    MameCraft.close();
    await new Promise(r => setTimeout(r, 300));
    MameCraft.open(game);
    await new Promise(r => setTimeout(r, 300));
    while (MameCraft.panes().length < par) { MameCraft.addPane(); await new Promise(r => setTimeout(r, 300)); }
    MameCraft.layout(2);
    // Interleave settings so slow and fast runs are spread evenly across them.
    const queue = [];
    for (let n = 0; n < per; n++) risks.forEach(r => queue.push({ risk: r, label: 'risk ' + r }));
    let done = 0; const total = queue.length;
    const tick = () => { $('tstat').textContent = ' ' + done + '/' + total + ' runs done, ' + par + ' at once'; };
    tick();
    const worker = async i => { while (!stop && queue.length) { const job = queue.shift(); try { await runOne(i, job, game); } catch (e) { console.warn(e); } done++; tick(); } };
    await Promise.all(Array.from({ length: par }, (_, i) => worker(i)));
    running = false; $('tgo').disabled = false; $('tstop').disabled = true;
    $('tstat').textContent = (stop ? ' stopped, ' : ' finished, ') + done + '/' + total + ' runs';
  }

  $('tclose').onclick = () => { panel.hidden = true; };
  $('tgo').onclick = start;
  $('tstop').onclick = () => { stop = true; $('tstat').textContent = ' stopping after the current runs...'; };
  $('tclear').onclick = () => { if (confirm('Clear all logged runs?')) { save([]); render(); } };
  $('tjson').onclick = () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ runs: load(), journal: journal() }, null, 1)], { type: 'application/json' })); a.download = 'mamecraft-runs-and-journal.json'; a.click();
  };
  $('tnoteadd').onclick = () => {
    const v = $('tnote').value.trim(); if (!v) return;
    const rows = load(), last = rows[rows.length - 1];
    const j = journal(); j.push({ ts: Date.now(), note: v, context: last ? last.game + ' ' + last.setting + ' score ' + last.score : '' });
    localStorage.setItem(JKEY, JSON.stringify(j.slice(-300))); $('tnote').value = ''; render();
  };
  $('tcsv').onclick = () => {
    const rows = load(), cols = ['ts', 'game', 'setting', 'risk', 'pane', 'score', 'livesLost', 'dots', 'nearMisses', 'collisions', 'levels', 'seconds', 'coins', 'timedOut'];
    const csv = [cols.join(',')].concat(rows.map(r => cols.map(c => r[c]).join(','))).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'mamecraft-runs.csv'; a.click();
  };
  document.querySelectorAll('.trialsBtn').forEach(btn => btn.onclick = () => {
    const sel = $('tgame');
    if (!sel.options.length) MameCraft.library().forEach(g => { const o = document.createElement('option'); o.value = g.id; o.textContent = g.title + ' (' + g.system + ')'; sel.appendChild(o); });
    panel.hidden = !panel.hidden; render();
  });
  window.MameCraftTrials = { start, runs: load, summary: () => summary(load()) };
})();
