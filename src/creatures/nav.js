// Finding the way (the user, 25 Nov: the Minotaur and his dead walked into what stood of the Labyrinth and stuck there;
// 2 Dec: the skeletons to walk round things and cope with a real maze). Valheim's way: each size of body has its own map
// of where it fits (Unity's navmesh agent types, a troll's not a greyling's), and a creature follows a path over it round
// what stands, straight at you once nothing does.
// Here a grid of CELL-metre cells over a square n cells across (NavGrid: 128, more for a bigger arena), one per size of body: a cell is solid where a
// collider itself stands (its core: nothing ever finds a way through one, so a way never goes through a wall), blocked
// where that body's middle can't go (within its radius of a collider), and marked near within a margin past that (a path
// keeps a little off what it goes round). Two kinds of way over it:
//   the flow (one target, many hunters: you): a few times a second a flow is spread out from where you stand (Dijkstra,
//   every cell's cost of the way to you), stopping a little after it has reached every hunter; each hunter then follows it
//   downhill and makes for the furthest point on that path it can see in a straight line (any-angle: no zig-zag along
//   the cells). One flow serves every hunter after the same target.
//   the path (one creature, a place of its own: where it last saw you, its post, the next point of its round): A* from it
//   to there, pulled tight into the few corners it has to turn (route), followed corner by corner and planned again when
//   the grid or the place changes.
// Everything is allocated once; a flow over the whole grid is about a millisecond, a path well under one.
const N0 = 128, CELL = 1;
// what a step costs: through a blocked cell (taken only to get out of one: a hunter pressed against a rock, or you, hiding
// right up against it, where its body can't be) and beside something (within the margin). A solid cell is never entered
// (it may only be left, by whoever starts in one). CORE: how far round a collider's middle its cells are solid, at least
// (so a thin post still marks a cell, and a row of them a wall with no gap a corner could slip through)
const SOFT = 30, NEAR = 1.6, DIAG = Math.SQRT2, ESCAPE = 1.5, CORE = 0.72;
const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1];
// A path's search gives up after this many cells (a place it can't reach: shut in, or off the grid)
const SEARCH_MAX = 9000;

export class NavGrid {
  // r: how far the body's middle keeps from a collider's edge; filter: which colliders stop it; margin: the band beside them
  constructor(r, filter, margin, n = N0) { this.r = r; this.filter = filter; this.margin = margin; this.resize(n); }
  // (everything sized for a grid n cells across, made again only when that changes: Nav.update, an arena's navR)
  resize(n) {
    if (this.n === n) return; this.n = n; this.ok = false; this.flows = 0; this.ox = 0; this.oz = 0; this.ver = (this.ver || 0) + 1; this.trail = null;
    n = n * n; this.block = new Uint8Array(n); this.dist = new Float32Array(n); this.seen = new Uint32Array(n); this.done = new Uint32Array(n); this.want = new Uint32Array(n);
    this.heap = new Int32Array(n); this.at = new Int32Array(n); this.size = 0; this.gen = 0; this.key = this.dist;
    // (the path's own: its costs, its estimates, where each cell was reached from, and its own stamps, so a path found
    // never spoils the flow the hunters are following)
    this.pg = new Float32Array(n); this.pf = new Float32Array(n); this.from = new Int32Array(n); this.pseen = new Uint32Array(n); this.pdone = new Uint32Array(n); this.pgen = 0;
  }
  // which cell a point is in, or -1 off the grid
  cell(x, z) { const N = this.n; const i = Math.floor((x - this.ox) / CELL), j = Math.floor((z - this.oz) / CELL); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; }
  cx(c) { const N = this.n; return this.ox + ((c % N) + 0.5) * CELL; }
  cz(c) { const N = this.n; return this.oz + (Math.floor(c / N) + 0.5) * CELL; }
  // whether (x, z) is on the grid and at least m metres in from its edge
  inside(x, z, m = 0) { const N = this.n; return x > this.ox + m && z > this.oz + m && x < this.ox + N * CELL - m && z < this.oz + N * CELL - m; }
  // the grid over the colliders round (x, z): solid in each that stops it, blocked within r of it, near within the margin past that
  build(colliders, x, z) {
    const N = this.n, HALF = (N * CELL) / 2; this.ox = Math.round(x / CELL) * CELL - HALF; this.oz = Math.round(z / CELL) * CELL - HALF; const B = this.block; B.fill(0);
    for (const k of colliders.near(x, z, HALF + 4)) {
      if (this.filter && !this.filter(k)) continue;
      const R = k.r + this.r, R2 = R * R, S = Math.max(k.r, CORE), S2 = S * S, M = R + this.margin, M2 = M * M, i0 = Math.max(0, Math.floor((k.x - M - this.ox) / CELL)), i1 = Math.min(N - 1, Math.floor((k.x + M - this.ox) / CELL));
      const j0 = Math.max(0, Math.floor((k.z - M - this.oz) / CELL)), j1 = Math.min(N - 1, Math.floor((k.z + M - this.oz) / CELL));
      for (let j = j0; j <= j1; j++) { const dz = this.oz + (j + 0.5) * CELL - k.z; for (let i = i0; i <= i1; i++) { const dx = this.ox + (i + 0.5) * CELL - k.x, d2 = dx * dx + dz * dz, c = j * N + i;
        if (d2 < S2) B[c] = 3; else if (d2 < R2) { if (B[c] < 2) B[c] = 2; } else if (d2 < M2 && !B[c]) B[c] = 1; } }
    }
    this.ok = true; this.gen++; this.ver++; this.flowed = false;   // (a flow and the paths over the old grid are stale)
  }
  // ---- the flow: every cell's cost of the way to (tx, tz), out as far as a little past the furthest of the cells in
  // hunters (a list of cell indices, n of them). False if (tx, tz) is off the grid.
  flow(tx, tz, hunters, n) {
    const N = this.n, s = this.cell(tx, tz); if (s < 0 || !this.ok) return false;
    const G = ++this.gen, D = this.dist, B = this.block, seen = this.seen, done = this.done, W = this.want; let left = 0, far = 0;
    for (let k = 0; k < n; k++) { const c = hunters[k]; if (c >= 0 && W[c] !== G) { W[c] = G; left++; far = Math.max(far, Math.hypot(this.cx(c) - tx, this.cz(c) - tz) / CELL); } }
    // (and never further than a long way round to the furthest of them: one shut in a pocket no way reaches, the flow
    // still stops; out of a blocked ring round you, SOFT a step, counted in)
    let stop = far * 4 + SOFT * 5 + 20;
    this.key = D; this.size = 0; D[s] = 0; seen[s] = G; this.push(s);
    while (this.size) {
      const u = this.pop(), du = D[u]; if (du > stop) break; done[u] = G;
      if (W[u] === G && --left === 0) stop = Math.min(stop, du + 10);   // (every hunter reached: a little further, for the way they'll go next)
      const ui = u % N, uj = (u - ui) / N, out = B[u] >= 2;
      for (let q = 0; q < 8; q++) {
        const i = ui + DI[q], j = uj + DJ[q]; if (i < 0 || j < 0 || i >= N || j >= N) continue; const v = j * N + i; if (done[v] === G) continue;
        const b = B[v]; if (b === 3) continue;   // (never through what stands: a way round a wall, however long, not through it)
        // (no cutting a corner past something blocked, unless it's getting out of a blocked place; never past a solid one)
        if (q >= 4) { const a = B[uj * N + i], b2 = B[j * N + ui]; if (a === 3 || b2 === 3 || (!out && (a >= 2 || b2 >= 2))) continue; }
        const nd = du + (q >= 4 ? DIAG : 1) * (b === 2 ? SOFT : b === 1 ? NEAR : 1);
        if (seen[v] !== G) { seen[v] = G; D[v] = nd; this.push(v); } else if (nd < D[v]) { D[v] = nd; this.up(this.at[v]); }
      }
    }
    this.flows++; this.flowed = true; return true;
  }
  // ---- the way from (x, z) to (tx, tz) over the last flow: writes the point to make for into out ({x, z}) and returns 2
  // if that's (tx, tz) itself (nothing in the way), 1 for a point on the path, 0 if there's no path from here (off the
  // grid, or not reached: then the hunter goes as it always did)
  way(x, z, tx, tz, out, clear, who) {
    const N = this.n, G = this.gen, D = this.dist, B = this.block, done = this.done; let c = this.cell(x, z); if (c < 0) return 0;
    if (done[c] !== G) {   // (standing in a cell no way comes into, pressed against a post: from the best of those round it)
      const ci = c % N, cj = (c - ci) / N; let nb = -1; for (let q = 0; q < 8; q++) { const i = ci + DI[q], j = cj + DJ[q]; if (i < 0 || j < 0 || i >= N || j >= N) continue; const v = j * N + i; if (done[v] === G && (nb < 0 || D[v] < D[nb])) nb = v; }
      if (nb < 0) return 0; c = nb;
    }
    if (D[c] === 0) { out.x = tx; out.z = tz; return 2; }   // (in your cell)
    let best = -1, first = -1, zone = false;
    for (let k = 0; k < 96 && D[c] > 0; k++) {
      // downhill: the neighbour nearest the target by the flow
      const ci = c % N, cj = (c - ci) / N; let nx = -1, nd = D[c];
      for (let q = 0; q < 8; q++) { const i = ci + DI[q], j = cj + DJ[q]; if (i < 0 || j < 0 || i >= N || j >= N) continue; const v = j * N + i; if (done[v] === G && D[v] < nd) { nd = D[v]; nx = v; } }
      if (nx < 0) break; c = nx; if (first < 0) first = c;
      if (B[c] >= 2 && best >= 0) { zone = true; break; }   // (into the blocked ring round where you stand, hugging a rock: as far as it can go)
      if (k % 2 === 0 || D[c] === 0) { if (this.sees(x, z, c)) best = c; else break; }
    }
    // straight at you: the path's end in sight, or as near as its body fits with nothing solid between (clear)
    if ((best >= 0 && D[best] === 0) || (zone && clear(who))) { out.x = tx; out.z = tz; return 2; }
    const w = best >= 0 ? best : first; if (w < 0) return 0;
    out.x = this.cx(w); out.z = this.cz(w); return 1;
  }
  // a straight line from (x, z) to cell c's middle over free cells (the blocked cells it starts in, if it does, don't count,
  // for its first ESCAPE metres: a giant brushing a brazier stands in its blocked ring, and that ring ran on unbroken into
  // a column's beside it, so a line through the gap between them, too narrow for him, passed as open and he pressed into
  // it until he had to be shouldered free, again and again: the chase test, 26 Nov)
  sees(x, z, c) { return this.line(x, z, this.cx(c), this.cz(c)); }
  line(x, z, ex, ez) {
    const B = this.block, dx = ex - x, dz = ez - z, steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / (CELL * 0.5)), far = ESCAPE / (CELL * 0.5); let start = true;
    for (let s = 1; s <= steps; s++) { const k = this.cell(x + (dx * s) / steps, z + (dz * s) / steps); if (k < 0) return false; if (B[k] >= 2) { if (!start || s > far) return false; } else start = false; }
    return true;
  }
  // the cell a hunter at (x, z) is reached in by a flow: its own, unless that's solid (a flow never enters one: a hunter
  // stood in one was never reached, and the flow, waiting for it, ran on over the whole grid), then the nearest one that
  // isn't, within a few metres; -1 if none
  seed(x, z) {
    const N = this.n, c = this.cell(x, z); if (c < 0 || this.block[c] < 3) return c;
    const ci = c % N, cj = (c - ci) / N;
    for (let r = 1; r <= 4; r++) { let best = -1, bd = Infinity; for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      if (i < 0 || j < 0 || i >= N || j >= N || (Math.abs(i - ci) !== r && Math.abs(j - cj) !== r)) continue; const v = j * N + i; if (this.block[v] === 3) continue;
      const d = (this.cx(v) - x) ** 2 + (this.cz(v) - z) ** 2; if (d < bd) { bd = d; best = v; } } if (best >= 0) return best; }
    return -1;
  }
  // the nearest cell to (x, z) a body fits in (itself if it does), within a few metres; -1 if none
  free(x, z) {
    const N = this.n, c = this.cell(x, z); if (c < 0) return -1; if (this.block[c] < 2) return c;
    const ci = c % N, cj = (c - ci) / N; let best = -1, bd = Infinity;
    for (let r = 1; r <= 4 && best < 0; r++) for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      if (i < 0 || j < 0 || i >= N || j >= N || (Math.abs(i - ci) !== r && Math.abs(j - cj) !== r)) continue; const v = j * N + i; if (this.block[v] >= 2) continue;
      const d = (this.cx(v) - x) ** 2 + (this.cz(v) - z) ** 2; if (d < bd) { bd = d; best = v; }
    }
    return best;
  }
  // ---- a path from (x, z) to (tx, tz): A* over the cells (the same costs as the flow), then pulled tight: the corners it
  // turns, each in a straight line of free cells from the last, ending at (tx, tz) itself (or the nearest place a body
  // fits, if that's in a wall). Into out.pts (reused points), out.n of them; false if there's none (shut in, off the grid)
  path(x, z, tx, tz, out) {
    const N = this.n, s = this.cell(x, z), e0 = this.cell(tx, tz), e = e0 < 0 ? -1 : this.block[e0] >= 2 ? this.free(tx, tz) : e0; out.n = 0; if (s < 0 || e < 0 || !this.ok) return false;
    const G = ++this.pgen, g = this.pg, f = this.pf, from = this.from, seen = this.pseen, done = this.pdone, B = this.block, ei = e % N, ej = (e - ei) / N;
    const h = (c) => { const di = Math.abs((c % N) - ei), dj = Math.abs(((c - (c % N)) / N) - ej); return (di + dj + (DIAG - 2) * Math.min(di, dj)) * 1.02; };
    this.key = f; this.size = 0; g[s] = 0; f[s] = h(s); from[s] = -1; seen[s] = G; this.push(s); let found = false, n = 0;
    while (this.size && n++ < SEARCH_MAX) {
      const u = this.pop(); if (u === e) { found = true; break; } done[u] = G;
      const ui = u % N, uj = (u - ui) / N, out2 = B[u] >= 2, gu = g[u];
      for (let q = 0; q < 8; q++) {
        const i = ui + DI[q], j = uj + DJ[q]; if (i < 0 || j < 0 || i >= N || j >= N) continue; const v = j * N + i; if (done[v] === G) continue;
        const b = B[v]; if (b === 3 && v !== e) continue;
        if (q >= 4) { const a = B[uj * N + i], b2 = B[j * N + ui]; if (a === 3 || b2 === 3 || (!out2 && (a >= 2 || b2 >= 2))) continue; }
        const ng = gu + (q >= 4 ? DIAG : 1) * (b >= 2 ? SOFT : b === 1 ? NEAR : 1);
        if (seen[v] !== G) { seen[v] = G; g[v] = ng; f[v] = ng + h(v); from[v] = u; this.push(v); } else if (ng < g[v]) { g[v] = ng; f[v] = ng + h(v); from[v] = u; this.up(this.at[v]); }
      }
    }
    this.key = this.dist; if (!found) return false;
    // (the cells back from the end, then the corners: from each, the furthest cell along it still in a straight line)
    const cells = this.trail || (this.trail = new Int32Array(N * N)); let m = 0; for (let c = e; c >= 0; c = from[c]) cells[m++] = c;
    const pts = (out.pts ||= []), put = (px, pz) => { const p = (pts[out.n] ||= { x: 0, z: 0 }); p.x = px; p.z = pz; out.n++; };
    let ax = x, az = z, k = m - 1;
    while (k > 0) {
      let j = k - 1; while (j > 0 && this.line(ax, az, this.cx(cells[j - 1]), this.cz(cells[j - 1]))) j--;
      if (j === 0) break; ax = this.cx(cells[j]); az = this.cz(cells[j]); put(ax, az); k = j;
      if (out.n > 60) break;
    }
    if (e === e0) put(tx, tz); else put(this.cx(e), this.cz(e));
    return true;
  }
  // (an indexed binary heap of cells by key: the flow's costs so far, or the path's estimates)
  push(c) { const h = this.heap, i = this.size++; h[i] = c; this.at[c] = i; this.up(i); }
  pop() {
    const h = this.heap, top = h[0], last = h[--this.size]; if (this.size) { h[0] = last; this.at[last] = 0; this.down(0); } return top;
  }
  up(i) {
    const h = this.heap, D = this.key, at = this.at, c = h[i], d = D[c];
    while (i > 0) { const p = (i - 1) >> 1, pc = h[p]; if (D[pc] <= d) break; h[i] = pc; at[pc] = i; i = p; }
    h[i] = c; at[c] = i;
  }
  down(i) {
    const h = this.heap, D = this.key, at = this.at, n = this.size, c = h[i], d = D[c];
    for (;;) { let m = 2 * i + 1; if (m >= n) break; if (m + 1 < n && D[h[m + 1]] < D[h[m]]) m++; if (D[h[m]] >= d) break; h[i] = h[m]; at[h[i]] = i; i = m; }
    h[i] = c; at[c] = i;
  }
}

// The hunters' ways. In a boss's arena: a grid for the boss's body and one for a man's (its dead, the dryads), built
// from the colliders when the fight starts and again only when they change (a wall falling, what you build, the woods
// streaming in: colliders.v), at most every REBUILD seconds, and a flow over each every FLOW seconds, in turn, while
// something of that size hunts you there.
// Anywhere else (roaming): the man's grid alone, for the creatures that find their way (TYPES smart: the skeletons),
// laid round you whenever one of them is up and about near you, laid again once you've gone RECENTRE metres from its
// middle or what stands has changed (at most once every REBUILD_ROAM seconds), and a flow over it from you while any of
// them hunts you. Each hunter asks for its way (toward) and keeps it for a fifth of a second or so; a creature going
// somewhere of its own asks for a path (goTo). stats: what it has cost.
const AWAKE = new Set(['chase', 'attack', 'throw', 'alert', 'search', 'return']);
const REBUILD = 0.5, FLOW = 0.25, MAN = 0.7, RECENTRE = 20, REBUILD_ROAM = 1, ROAM_R = 70, REPLAN = 2.5;
export class Nav {
  // (clear(c): nothing solid on the straight line from c to you)
  constructor(colliders, bigFilter, clear, heavyFilter) {
    this.C = colliders; this.clear = clear; this.heavy = new NavGrid(1.05, heavyFilter, 0.9);   // (a Giant's own map, as big as it is: it steps over what's low)
    this.big = new NavGrid(1.9, bigFilter, 1.2); this.man = new NavGrid(0.4, null, 0.5);
    this.roamGs = []; this.on = false; this.roam = false; this.t = 0; this.buildT = 0; this.flowT = 0; this.turn = 0; this.cells = new Int32Array(32);
    this.stats = { flows: 0, flowMs: 0, flowMax: 0, builds: 0, buildMs: 0, buildMax: 0, ways: 0, wayMs: 0, paths: 0, pathMs: 0, pathMax: 0 };
  }
  // the grid a creature finds its way by (null: none for it). In an arena every body that fits a man's; roaming, only
  // the kinds that think about their way (smart), and the Giants by theirs (heavy)
  grid(c) { return c.boss ? (this.roam ? null : this.big) : c.T.heavy ? this.heavy : this.roam ? (c.T.smart ? this.man : null) : c.T.r <= MAN ? this.man : null; }
  // each frame: arena (a Vector3: the middle of a boss's arena while it fights) or null; list: the creatures; pp: you
  update(dt, arena, list, pp) {
    this.t += dt; if (!arena) return this.roaming(dt, list, pp);
    if (this.roam) { this.roam = false; this.man.ok = this.heavy.ok = false; }   // (the arena's own grids from here)
    // (as big as the arena asks, arena.navR: its radius in metres, the grids reaching a little past it; 128 m across at least)
    const n = Math.min(256, Math.max(N0, Math.ceil(((arena.navR || 0) * 2 + 16) / CELL))); if (this.big.n !== n) { this.big.resize(n); this.man.resize(n); }
    const S = this.stats; let boss = null; for (const c of list) if (c.boss && !c.dead) boss = c;
    if (boss && Math.abs(this.big.r - boss.T.r * 0.8) > 0.01) { this.big.r = boss.T.r * 0.8; this.big.ok = false; }   // (its body's own radius, as it's pushed out of things: creatures.js)
    // (again once what blocks has changed, a wall falling or something you built, though not more than twice a second)
    this.buildT -= dt; if (!this.on || !this.big.ok || !this.man.ok || this.ax !== arena.x || this.az !== arena.z || (this.C.v !== this.v && this.buildT <= 0)) {
      this.on = true; this.buildT = REBUILD; this.v = this.C.v; this.ax = arena.x; this.az = arena.z; const t0 = performance.now(); this.big.build(this.C, arena.x, arena.z); this.man.build(this.C, arena.x, arena.z);
      const ms = performance.now() - t0; S.builds++; S.buildMs += ms; S.buildMax = Math.max(S.buildMax, ms); this.flowT = 0;
    }
    if ((this.flowT -= dt) > 0) return; this.flowT = FLOW / 2; this.turn ^= 1;   // (the two grids' flows in turn, so a frame has one at most)
    this.flowFor(this.turn ? this.big : this.man, list, pp);
  }
  // a flow from you over grid G, if anything finding its way by it is hunting you
  flowFor(G, list, pp) {
    const S = this.stats; let n = 0;
    for (const c of list) if (!c.dead && (c.state === 'chase' || c.state === 'attack') && this.grid(c) === G && n < this.cells.length) this.cells[n++] = G.seed(c.pos.x, c.pos.z);   // (one stood in a wall's core: from beside it)
    if (!n) return; const t0 = performance.now(); G.flow(pp.x, pp.z, this.cells, n); const ms = performance.now() - t0; S.flows++; S.flowMs += ms; S.flowMax = Math.max(S.flowMax, ms);
  }
  // ---- out of an arena: the man's grid round you while a creature that finds its way is up and about within ROAM_R of
  // you (hunting, looking for you, going back to its post or walking its round: not one standing calm at its post, nor
  // one idly wandering, which only steers round what's in front of it)
  roaming(dt, list, pp) {
    this.big.ok = false; let man = false, heavy = false;
    for (const c of list) if (!c.dead && (c.T.smart || c.T.heavy) && !c.boss && (c.T.heavy ? !heavy : !man) && (AWAKE.has(c.state) || (c.state === 'wander' && c.post?.patrol)) && Math.abs(c.pos.x - pp.x) < ROAM_R && Math.abs(c.pos.z - pp.z) < ROAM_R) { if (c.T.heavy) heavy = true; else man = true; }
    if (!man && !heavy) { if (this.roam && (this.idleT = (this.idleT || 0) + dt) > 5) { this.on = false; this.man.ok = this.heavy.ok = false; } return; }
    this.idleT = 0; const Gs = this.roamGs; Gs.length = 0; if (man) Gs.push(this.man); if (heavy) Gs.push(this.heavy); const S = this.stats; this.buildT -= dt; for (const G of Gs) G.resize(N0);
    if (!this.roam || Gs.some((G) => !G.ok) || Math.hypot(pp.x - this.rx, pp.z - this.rz) > RECENTRE || (this.C.v !== this.v && this.buildT <= 0)) {
      this.roam = true; this.on = true; this.v = this.C.v; this.buildT = REBUILD_ROAM; this.rx = pp.x; this.rz = pp.z;
      this.man.ok = this.heavy.ok = false; for (const G of Gs) { const t0 = performance.now(); G.build(this.C, pp.x, pp.z); const ms = performance.now() - t0; S.builds++; S.buildMs += ms; S.buildMax = Math.max(S.buildMax, ms); } this.flowT = 0;
    }
    if ((this.flowT -= dt) > 0) return; this.flowT = FLOW / Gs.length; this.turn = (this.turn + 1) % Gs.length; this.flowFor(Gs[this.turn], list, pp);
  }
  // whether c's body fits at (x, z) by its grid (true where there's none to say)
  fits(c, x, z) { const G = this.on && this.grid(c); if (!G?.ok) return true; const k = G.cell(x, z); return k < 0 || G.block[k] < 2; }
  // whether c could walk straight from where it stands to (x, z) by its grid (true where there's none to say)
  open(c, x, z) { const G = this.on && this.grid(c); if (!G?.ok || !G.inside(x, z) || !G.inside(c.pos.x, c.pos.z)) return true; return G.line(c.pos.x, c.pos.z, x, z); }
  // Where c should make for to reach you (pp): c.nav (a point, made once per creature) and c.navDirect (nothing in the
  // way); null where there's no way to be had (no arena, off the grid), and it goes as before; c.navNone: there's a grid
  // round both and a flow over it, and none of it reaches c (shut off from you: a maze without a way out, a wall all round)
  toward(c, pp) {
    const G = this.on && this.grid(c); if (!G?.ok) return null;
    const P = (c.nav ||= { x: 0, z: 0, at: -1, gen: -1, ok: 0 });
    if (P.at > this.t && P.gen === G.gen && Math.hypot(P.x - c.pos.x, P.z - c.pos.z) > 1.2) return P.ok ? P : null;
    const t0 = performance.now(); P.ok = G.way(c.pos.x, c.pos.z, pp.x, pp.z, P, this.clear, c); P.gen = G.gen; P.at = this.t + 0.15 + Math.random() * 0.1;
    this.stats.ways++; this.stats.wayMs += performance.now() - t0; c.navDirect = P.ok === 2; c.navNone = !P.ok && G.flowed && G.cell(c.pos.x, c.pos.z) >= 0 && G.cell(pp.x, pp.z) >= 0; return P.ok ? P : null;
  }
  // Where c should make for on its way to (tx, tz), a place of its own: the next corner of its path there (c.route),
  // planned when it first asks, again when the place moves, the grid is laid again, it got stuck (c.route.at = 0) or
  // every REPLAN seconds; null where there's no grid to go by (it goes straight, steering round what's in its way:
  // creatures.js avoid), false where there's no way there at all
  goTo(c, tx, tz) {
    const G = this.on && this.grid(c); if (!G?.ok || !G.inside(c.pos.x, c.pos.z, 1) || !G.inside(tx, tz, 1)) return null;
    let R = c.route;
    if (!R || R.ver !== G.ver || R.at < this.t || Math.hypot(R.tx - tx, R.tz - tz) > 1.5) {
      R = c.route ||= { pts: [], n: 0, i: 0 }; const t0 = performance.now(); R.ok = G.path(c.pos.x, c.pos.z, tx, tz, R); const ms = performance.now() - t0, S = this.stats; S.paths++; S.pathMs += ms; S.pathMax = Math.max(S.pathMax, ms);
      R.i = 0; R.ver = G.ver; R.tx = tx; R.tz = tz; R.at = this.t + REPLAN * (0.8 + Math.random() * 0.4);
    }
    if (!R.ok || !R.n) return false;
    // (on to the next corner once at this one, or once the one after it is in a straight line from here)
    while (R.i < R.n - 1 && (Math.hypot(R.pts[R.i].x - c.pos.x, R.pts[R.i].z - c.pos.z) < 0.9 || G.line(c.pos.x, c.pos.z, R.pts[R.i + 1].x, R.pts[R.i + 1].z))) R.i++;
    return R.pts[R.i];
  }
  // what a path from (x, z) to (tx, tz) would be for c, without its going (the tests: none on the grid → null)
  plan(c, x, z, tx, tz) { const G = this.on && this.grid(c); if (!G?.ok) return null; const R = { pts: [], n: 0 }; return G.path(x, z, tx, tz, R) ? R.pts.slice(0, R.n).map((p) => ({ ...p })) : false; }
}
