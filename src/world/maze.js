// The Labyrinth's plan (the user, 2 Dec: "a very big, God of War style labyrinth… double the size of the Minotaur… an
// actual labyrinth, so I need to get lost a little bit in there"). A round maze of RINGS rings of corridors round the
// arena in its middle, each ring cut into cells about ARC metres long (more cells the further out, so they stay that
// size), carved by a recursive backtracker from the gate (a perfect maze: one way between any two cells), then opened a
// little more: a few chambers of three or four cells together, and a few walls left out here and there, so there are
// loops and the way round is not a single thread. Then two ways in are made through it (the user, 19 Dec: "way too
// complicated… 2 paths in total… not going to get lost there for an hour and then you just give up": it was one, 66
// cells long): the arena's door stands on the far side from the gate, and one way goes round to it on the left and one on
// the right, WAY cells each, winding, with no cell in common, by the maze's own openings as far as they go and a wall or
// two opened where they don't (ways, below). The fires burn along them (labyrinth.js). Pure (no three.js, no DOM): the site's builder (labyrinth.js) lays its walls, the creatures find
// their way by it, and the tests and sites.js measure it. Its own dice, so nothing else on the island changes.
import { seeded } from '../util/math.js';

// arena: the round floor in the middle under its dome (its wall's radius); ring: a corridor's width, wall to wall's
// middle; wall: how thick the walls are; door: a doorway between two rings, doorH: how high (a lintel over it, up to the
// roof); gate: the way in through the outer wall; arc: a cell's length along its ring; h: the height of the outer ring's
// roof, two and a half times the Minotaur's (10.5 m); step: how much higher each ring's roof is than the one outside it
// (the user, 18 Dec: "even larger, more epic… an epic roof": the whole of it roofed over, in terraces rising to the
// dome); pad: the flat ground under it all and how far out the land is eased back to its own (sites.js)
export const LAB = { arena: 30, ring: 11, rings: 7, wall: 2.6, door: 5.8, doorH: 12, gate: 11, arc: 13, h: 26, step: 2, pad: [118, 136], seed: 5 };
export const LAB_R = LAB.arena + LAB.ring * LAB.rings;   // (the outer wall's radius: 107 m, 214 m across)
// the dome over the arena (a tholos): how many courses, each how high, how thick, the oculus's radius at its crown, how
// many pieces each course comes down in; ridge: how far the walls stand up through the roofs, which it springs from
// (labyrinth.js builds it; render/indoor.js works out what light comes in under it)
export const DOME = { courses: 13, course: 1.75, thick: 3.2, oculus: 10, pieces: 10, ridge: 0.9 };
// The roof over ring j (0 the innermost), metres up, and the height of the wall on ring boundary k (0 the arena's, RINGS the
// outer): as high as the roof of the ring inside it, which rests on it (the arena's wall carries the dome)
export const roofH = (j) => LAB.h + (LAB.rings - 1 - Math.min(LAB.rings - 1, Math.max(0, j))) * LAB.step;
export const wallH = (k) => roofH(k - 1);
const TAU = Math.PI * 2, JAMB = 1.6, LOOPS = 20, LOOP_KEEP = 0.7, WAY = [22, 28], TRIES = 200, HALLS = 3, POSTS = 6;
const wrap = (a) => ((a % TAU) + TAU) % TAU;

// (the maze is laid out from its gate round: turned another way, it is the same maze turned with it, so the one that came
// of the dice for the gate's first bearing, GATE0, when it stood in its old field, is the one that stands today)
const GATE0 = 1.31122;
// The maze for a gate looking out at angle gateA (site-local: x = cos, z = sin). Returns { cells, rings, edges, gate,
// door (the arena's), ways (the two from the gate to it, each its cells in order), path (the shortest there is), deadEnds, halls, posts (the guards' cells) }.
export function layMaze(gateA, seed = LAB.seed, { loops = LOOPS, keep = LOOP_KEEP } = {}) {
  const r = seeded(seed), rings = [], cells = [], edges = [];
  for (let k = 0; k < LAB.rings; k++) {
    const r0 = LAB.arena + k * LAB.ring, r1 = r0 + LAB.ring, n = Math.round((TAU * (r0 + r1)) / 2 / LAB.arc), ph = gateA - GATE0 + (r() * TAU) / n, ring = [];
    for (let i = 0; i < n; i++) { const c = { id: cells.length, k, i, n, r0, r1, a0: ph + (i / n) * TAU, a1: ph + ((i + 1) / n) * TAU, nb: [] }; ring.push(c); cells.push(c); }
    rings.push(ring);
  }
  const link = (a, b, e) => { Object.assign(e, { id: edges.length, a: a.id, b: b.id, open: false }); edges.push(e); a.nb.push(e); b.nb.push(e); };
  // (round each ring: the radial walls between its cells; across each ring's outer edge: a doorway wherever two cells
  // share enough of it for a door and its jambs)
  for (const ring of rings) for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; link(a, b, { kind: 'radial', ang: a.a1, r0: a.r0, r1: a.r1 }); }
  for (let k = 0; k + 1 < rings.length; k++) {
    const R = rings[k][0].r1;
    for (const a of rings[k]) for (const b of rings[k + 1]) for (const s of [-TAU, 0, TAU]) {
      const lo = Math.max(a.a0, b.a0 + s), hi = Math.min(a.a1, b.a1 + s), room = (hi - lo) * R - LAB.door - 2 * JAMB; if (room < 0) continue;
      link(a, b, { kind: 'ring', R, at: (lo + hi) / 2 + ((r() - 0.5) * room) / R });   // (the doorway somewhere along what they share)
    }
  }
  const other = (e, c) => cells[e.a === c.id ? e.b : e.a];
  // the gate: in the outer ring's cell the gate's angle falls in, a little off its ends
  const outer = rings[LAB.rings - 1], gc = outer.find((c) => wrap(gateA - c.a0) < c.a1 - c.a0) || outer[0], gAt = gc.a0 + Math.min(Math.max(wrap(gateA - gc.a0), 0.3 * (gc.a1 - gc.a0)), 0.7 * (gc.a1 - gc.a0));
  // the recursive backtracker, from the gate
  const seen = new Uint8Array(cells.length), stack = [gc]; seen[gc.id] = 1;
  while (stack.length) {
    const c = stack[stack.length - 1], next = c.nb.filter((e) => !seen[other(e, c).id]);
    if (!next.length) { stack.pop(); continue; }
    const e = next[Math.floor(r() * next.length)]; e.open = true; const o = other(e, c); seen[o.id] = 1; stack.push(o);
  }
  // how many steps every cell is from a cell, by the open ways
  const bfs = (from) => { const d = new Int32Array(cells.length).fill(-1), q = [from.id]; d[from.id] = 0; for (let h = 0; h < q.length; h++) { const c = cells[q[h]]; for (const e of c.nb) if (e.open) { const o = other(e, c); if (d[o.id] < 0) { d[o.id] = d[c.id] + 1; q.push(o.id); } } } return d; };
  // (the ring-0 cell furthest from the gate by the maze's ways, where the arena's one door was until 19 Dec: the chambers
  // and loops are still laid by it, so that the maze stays the one it was but for the walls opened for the ways)
  let d = bfs(gc); const oc = rings[0].reduce((b, c) => (d[c.id] > d[b.id] ? c : b), rings[0][0]);
  const far = d[oc.id];
  // chambers: a cell, its neighbour round the ring and the cells outside them they have doorways to, all opened into one
  // (rings 2 to 5, away from the gate's and the arena's cells and from each other)
  const halls = [];
  for (let tries = 0; tries < 60 && halls.length < HALLS; tries++) {
    const k = 2 + Math.floor(r() * 4), ring = rings[k], c = ring[Math.floor(r() * ring.length)], c2 = ring[(c.i + 1) % ring.length];
    const out = [c, c2].flatMap((x) => x.nb.filter((e) => e.kind === 'ring' && other(e, x).k === k + 1).map((e) => other(e, x))), group = [...new Set([c, c2, ...out])];
    if (group.some((x) => x === gc || x === oc || halls.some((h) => h.cells.some((y) => y === x || y.nb.some((e) => other(e, y) === x))))) continue;
    for (const e of edges) if (group.some((x) => x.id === e.a) && group.some((x) => x.id === e.b)) e.open = true;
    halls.push({ cells: group, k, at: c.a1, r: (c.r0 + c.r1) / 2 });
  }
  // a few walls left out: only where the way from the gate to the arena stays nearly as long as the maze made it
  const shut = edges.filter((e) => !e.open), want = Math.min(loops, shut.length);
  for (let n = 0, tries = 0; n < want && tries < 400; tries++) {
    const e = shut[Math.floor(r() * shut.length)]; if (e.open) continue; e.open = true;
    if (bfs(gc)[oc.id] < far * keep) e.open = false; else n++;
  }
  // the arena's door: from the ring-0 cell across the arena from the gate; and the two ways to it
  const mid = (c) => (c.a0 + c.a1) / 2, turn = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ac = rings[0].reduce((b, c) => (Math.abs(turn(mid(c) - gAt)) > Math.abs(turn(mid(b) - gAt)) ? c : b)), aAt = mid(ac);
  const ways = [1, -1].map((sd) => wayRound(cells, edges, other, gc, ac, (c) => turn(mid(c) - mid(gc)) * sd, seed * 2 + (sd > 0 ? 1 : 2)));
  for (const w of ways) for (let i = 1; i < w.length; i++) w[i].nb.find((e) => other(e, w[i]) === w[i - 1]).open = true;
  d = bfs(gc);
  // the shortest way in, from the arena's door back to the gate (each step to a neighbour one nearer)
  const path = [ac]; for (let c = ac; c !== gc;) { const e = c.nb.find((q) => q.open && d[other(q, c).id] === d[c.id] - 1); c = other(e, c); path.push(c); }
  path.reverse();
  const deadEnds = cells.filter((c) => c !== gc && c !== ac && c.nb.filter((e) => e.open).length === 1);
  // the guards' posts: deep in, spread out (as many steps apart by the maze's ways as six will go), the dead ends and chambers
  // first, then the ways' meeting places; none within two steps of the gate
  const posts = [], cand = [...halls.map((h) => h.cells[0]), ...deadEnds.filter((c) => c.k < 6), ...cells.filter((c) => c.nb.filter((e) => e.open).length >= 3)];
  for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
  cand.sort((a, b) => (halls.some((h) => h.cells[0] === b) ? 1 : 0) - (halls.some((h) => h.cells[0] === a) ? 1 : 0));
  // (as far apart as they will go: you meet them one or two at a time)
  for (let gap = 8; gap >= 3 && posts.length < POSTS; gap--) for (const c of cand) { if (posts.length >= POSTS) break; if (d[c.id] < 3 || posts.includes(c)) continue; const dc = bfs(c); if (posts.every((p) => dc[p.id] >= gap)) posts.push(c); }
  return { cells, rings, edges, gate: { cell: gc, at: gAt }, door: { cell: ac, at: aAt }, ways, path, deadEnds, halls, posts, steps: d[ac.id], other };
}

// A way from one cell to another keeping to one side of the plan (side(c) over 0), through a cell somewhere out on that
// side so that it winds: of TRIES thrown with dice of their own, the one of WAY cells that opens the fewest walls, and of
// those the one that turns the most. Returns its cells in order.
function wayRound(cells, edges, other, from, to, side, seed) {
  const r = seeded(seed), mine = cells.filter((c) => side(c) > 0.05 && c !== from && c !== to), out = mine.filter((c) => c.k > 0 && c.k < LAB.rings - 1), D = new Float64Array(cells.length);
  const leg = (a, b, ok, cost) => {   // (the cheapest way between two cells: Dijkstra's)
    D.fill(1e9); D[a.id] = 0; const back = [], open = new Set([a]); while (open.size) { let c = null; for (const q of open) if (!c || D[q.id] < D[c.id]) c = q; open.delete(c); if (c === b) break; for (const e of c.nb) { const o = other(e, c), n = D[c.id] + cost[e.id]; if ((o === b || ok.has(o)) && n < D[o.id] - 1e-9) { D[o.id] = n; back[o.id] = e; open.add(o); } } }
    if (D[b.id] > 1e8) return null; const w = [b]; while (w[0] !== a) w.unshift(other(back[w[0].id], w[0])); return w;
  };
  let best = null, score = Infinity;
  for (let t = 0; t < TRIES; t++) {
    const cost = edges.map((e) => (e.open ? 1 : 5) + r() * 3), via = out[Math.floor(r() * out.length)], ok = new Set(mine), a = leg(from, via, ok, cost); if (!a) continue; for (const c of a) ok.delete(c);
    const b = leg(via, to, ok, cost); if (!b) continue; const w = [...a, ...b.slice(1)], es = w.slice(1).map((c, i) => c.nb.find((e) => other(e, c) === w[i]));
    const off = Math.max(0, WAY[0] - w.length, w.length - WAY[1]), s = off * 100 + es.filter((e) => !e.open).length * 3 - es.filter((e, i) => i && e.kind !== es[i - 1].kind).length; if (s < score) { score = s; best = w; }
  }
  return best;
}

// The cell a site-local point lies in: a cell, 'arena', 'out', or null on a wall's line between rings
export function cellAt(M, x, z) {
  const rr = Math.hypot(x, z); if (rr < LAB.arena) return 'arena'; if (rr >= LAB_R) return 'out';
  const k = Math.min(LAB.rings - 1, Math.floor((rr - LAB.arena) / LAB.ring)), ring = M.rings[k], c0 = ring[0], n = c0.n, a = wrap(Math.atan2(z, x) - c0.a0);
  return ring[Math.floor((a / TAU) * n) % n];
}
// The walls as straight lengths (site-local), each { x0, z0, x1, z1, k: the ring boundary it stands on (0 the arena's,
// RINGS the outer) or -1 for one between two cells of a ring, ring: which ring, a: its middle's angle }, at most seg metres
// long; and the openings, each { x, z, a, R, w, kind: 'door' | 'gate' | 'arena' }
export function mazeWalls(M, seg = 6) {
  const walls = [], doors = [], T = LAB.wall / 2;
  const arc = (R, a0, a1, k) => { const n = Math.max(1, Math.ceil(((a1 - a0) * R) / seg)); for (let j = 0; j < n; j++) { const s = a0 + ((a1 - a0) * j) / n, e = a0 + ((a1 - a0) * (j + 1)) / n; walls.push({ x0: Math.cos(s) * R, z0: Math.sin(s) * R, x1: Math.cos(e) * R, z1: Math.sin(e) * R, k, ring: Math.min(k, LAB.rings - 1), a: (s + e) / 2, R }); } };
  // each ring boundary: the whole round less its openings
  for (let k = 0; k <= LAB.rings; k++) {
    const R = LAB.arena + k * LAB.ring, gaps = [];
    if (k === 0) gaps.push({ at: M.door.at, w: LAB.door + 1.6, kind: 'arena' });
    else if (k === LAB.rings) gaps.push({ at: M.gate.at, w: LAB.gate, kind: 'gate' });
    else for (const e of M.edges) if (e.kind === 'ring' && e.open && Math.abs(e.R - R) < 1e-6) gaps.push({ at: e.at, w: LAB.door, kind: 'door' });
    gaps.sort((p, q) => wrap(p.at) - wrap(q.at));
    for (const g of gaps) doors.push({ x: Math.cos(g.at) * R, z: Math.sin(g.at) * R, a: g.at, R, w: g.w, kind: g.kind, k });
    if (!gaps.length) { arc(R, 0, TAU, k); continue; }
    for (let j = 0; j < gaps.length; j++) { const g = gaps[j], h = gaps[(j + 1) % gaps.length], s = wrap(g.at) + g.w / 2 / R; let e = wrap(h.at) - h.w / 2 / R; if (j === gaps.length - 1 || e < s) e += TAU; if (e - s > 0.2 / R) arc(R, s, e, k); }
  }
  // the radial walls left standing between the cells of a ring (stopping short of the ring walls' thickness)
  for (const e of M.edges) if (e.kind === 'radial' && !e.open) { const c = Math.cos(e.ang), s = Math.sin(e.ang), a = e.r0 + T, b = e.r1 - T; walls.push({ x0: c * a, z0: s * a, x1: c * b, z1: s * b, k: -1, ring: Math.round((e.r0 - LAB.arena) / LAB.ring), a: e.ang, R: (a + b) / 2, radial: true }); }
  return { walls, doors };
}
