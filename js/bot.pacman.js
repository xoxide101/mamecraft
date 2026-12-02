// Pac-Man player built to clear the stage quickly while staying alive: it COMMITS to a target (a dot cluster) and keeps it,
// and weighs danger by timing (can a ghost reach a cell before I can?), not by plain distance.
// Returns the directions to HOLD: the way it is going, plus the next turn if that turn is within 2 tiles (a pre-turn).
// Input: {grid, pac, ghosts, goal, lastDir, mem}. `mem` is a per-game scratch object that keeps the committed target between calls.
window.CRAFT_BOTS = window.CRAFT_BOTS || {};
window.CRAFT_BOTS.pacman = d => {
  if (!d || !d.pac) return null;
  const W = 28, H = 31, [px, py] = d.pac, mem = d.mem || {};
  // Inside a warp tunnel (off the board edge): commit and keep going until out the other side.
  if (px < 0 || px >= W) return d.lastDir ? [d.lastDir] : null;
  if (py < 0 || py >= H) return null;
  const wrap = x => ((x % W) + W) % W;
  const open = (x, y) => y >= 0 && y < H && !'#hd'.includes(d.grid[y][wrap(x)]);         // Pac-Man: not walls, not the ghost house or its door
  const gopen = (x, y) => y >= 0 && y < H && d.grid[y][wrap(x)] !== '#';                 // ghosts may use the house and the door
  const key = (x, y) => y * W + x;
  const dirs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const opposite = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const goal = d.goal || { type: 'dots' };
  // Boldness: the longer it goes without eating, the less it fears distant ghosts (hesitation is also a way to lose). Resets when a dot is eaten.
  const nowMs = Date.now();
  if (mem.lastDots !== d.dots) { mem.lastDots = d.dots; mem.lastAte = nowMs; }
  const stall = (nowMs - (mem.lastAte || nowMs)) / 1000;
  const risk = (goal.risk ?? 1) * Math.max(0.3, 1 - stall * 0.12);

  // A corner (only one way on besides straight back) is not a choice: just take it.
  if (d.lastDir) {
    const ways = Object.entries(dirs).filter(([n, [dx, dy]]) => n !== opposite[d.lastDir] && open(wrap(px + dx), py + dy)).map(([n]) => n);
    if (ways.length === 1) { mem.target = null; return ways; }
  }

  // How many steps until the nearest hostile ghost can stand on each cell.
  const ghostDist = new Map();
  for (const g of d.ghosts) {
    if (g.scared || g.tx < 0 || g.tx >= W || g.ty < 0 || g.ty >= H) continue;
    const seen = new Map([[key(g.tx, g.ty), 0]]), queue = [[g.tx, g.ty]];
    for (let h = 0; h < queue.length; h++) {
      const [x, y] = queue[h], dd = seen.get(key(x, y));
      for (const [dx, dy] of Object.values(dirs)) {
        const nx = wrap(x + dx), ny = y + dy;
        if (!gopen(nx, ny) || seen.has(key(nx, ny))) continue;
        seen.set(key(nx, ny), dd + 1); queue.push([nx, ny]);
      }
    }
    for (const [k, v] of seen) if (v < (ghostDist.get(k) ?? 99)) ghostDist.set(k, v);
  }

  const hasPower = d.grid.some(r => r.includes('o'));
  const scaredAt = new Set(d.ghosts.filter(g => g.scared).map(g => g.ty + ',' + g.tx));
  const isTarget = (x, y) => {
    const ch = d.grid[y][x];
    if (goal.type === 'power') return hasPower ? ch === 'o' : (ch === '.' || ch === 'o');
    if (goal.type === 'tile') return x === goal.x && y === goal.y;
    if (goal.type === 'ghosts' && scaredAt.size) return scaredAt.has(y + ',' + x);
    return ch === '.' || ch === 'o';
  };
  const cluster = (x, y) => {
    let n = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const yy = y + dy, xx = wrap(x + dx);
      if (yy >= 0 && yy < H && (d.grid[yy][xx] === '.' || d.grid[yy][xx] === 'o')) n++;
    }
    return n;
  };

  // Dijkstra over every reachable cell: cost, steps taken and the parent step.
  const cost = new Map([[key(px, py), 0]]), steps = new Map([[key(px, py), 0]]), parent = new Map();
  const open_ = [[0, px, py]];
  while (open_.length) {
    let bi = 0;
    for (let i = 1; i < open_.length; i++) if (open_[i][0] < open_[bi][0]) bi = i;
    const [c, x, y] = open_.splice(bi, 1)[0];
    if (c > cost.get(key(x, y))) continue;
    const s = steps.get(key(x, y));
    for (const [name, [dx, dy]] of Object.entries(dirs)) {
      const nx = wrap(x + dx), ny = y + dy;
      if (!open(nx, ny)) continue;
      const gd = ghostDist.get(key(nx, ny)) ?? 99, ns = s + 1;
      // Same tile or next tile is a hard no (the game takes a life on one shared tile); further out is a risk weighed against the reward.
      let pen = gd <= ns ? 90 : gd <= ns + 1 ? 45 * risk : gd <= ns + 3 ? 9 * risk : gd <= ns + 5 ? 2 * risk : 0;
      const reverse = x === px && y === py && d.lastDir && name === opposite[d.lastDir] ? 2.5 : 0;
      const nc = c + 1 + pen + reverse;
      if (nc < (cost.get(key(nx, ny)) ?? Infinity)) {
        cost.set(key(nx, ny), nc); steps.set(key(nx, ny), ns); parent.set(key(nx, ny), { from: key(x, y), dir: name });
        open_.push([nc, nx, ny]);
      }
    }
  }

  // Choose a target: dense clusters win; keep the committed target while it is still worth it.
  let best = null, bestScore = Infinity;
  for (const [k, c] of cost) {
    if (k === key(px, py)) continue;
    const x = k % W, y = Math.floor(k / W);
    if (!isTarget(x, y)) continue;
    const score = c - 1.2 * cluster(x, y);
    if (score < bestScore) { bestScore = score; best = [x, y]; }
  }
  if (!best) {
    // Nothing to aim for (or no route): never stand still. Step to the open neighbour that is farthest from the ghosts.
    mem.target = null;
    let bestDir = null, bestGd = -1;
    for (const [name, [dx, dy]] of Object.entries(dirs)) {
      const nx = wrap(px + dx), ny = py + dy;
      if (!open(nx, ny)) continue;
      const gd = ghostDist.get(key(nx, ny)) ?? 99;
      if (gd > bestGd) { bestGd = gd; bestDir = name; }
    }
    return bestDir ? [bestDir] : null;
  }
  let target = best;
  if (mem.target && isTarget(mem.target[0], mem.target[1]) && cost.has(key(mem.target[0], mem.target[1])) && !(mem.target[0] === px && mem.target[1] === py)) {
    const cc = cost.get(key(mem.target[0], mem.target[1])) - 1.2 * cluster(mem.target[0], mem.target[1]);
    if (cc <= bestScore * 1.5 + 6) target = mem.target;   // commit
  }
  mem.target = target;
  const moves = [];
  for (let k = key(target[0], target[1]); k !== key(px, py); k = parent.get(k).from) moves.unshift(parent.get(k).dir);
  if (!moves.length) return null;
  const m0 = moves[0], turn = moves.findIndex(m => m !== m0);
  return turn > 0 && turn <= 2 ? [m0, moves[turn]] : [m0];
};
