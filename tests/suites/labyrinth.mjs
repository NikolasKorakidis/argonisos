// The Labyrinth (world/maze.js lays it out, world/labyrinth.js builds it) in the Dead Lands, beyond the far
// eastern hills (world/dead-form.js; tests/suites/deadlands.mjs): a real maze, huge, under a stone roof that steps up towards its middle, its walls well over twice the Minotaur's
// height (none under 24 m) and no way to see into its arena from outside; dark inside at noon (black without a torch, lit
// round you with one, its wall fires burning here and there, a basket of torches at its gate); the creatures find their way through it by its
// doorways (navTarget); its dead keep their posts, one destroyed is back the next day, and none once it has fallen; the
// Minotaur's coming brings the whole of it down on the card (no draw or shader more than standing), leaving an even floor,
// a few stubs at its edge and a dozen and more great pieces as cover; and the fight arena stands it up again. Pictures of the gate,
// a corridor, a dead end, the arena, the maze from above (the free camera, high on its own and 250 m off, as from a hill:
// the player's mist lies round the camera, so the maze stands past it in clear air), the collapse half way and the ruin.
// (Built from the packs where they are; the maze itself, its walls and its fall are its own, so this runs without them.)
import fs from 'node:fs';
import { read } from '../lib/image.mjs';
// a picture's mean brightness (0-255)
const luma = (file) => { const img = read(fs.readFileSync(file)); let s = 0; for (let i = 0; i < img.data.length; i += 4) s += 0.2126 * img.data[i] + 0.7152 * img.data[i + 1] + 0.0722 * img.data[i + 2]; return +(s / (img.data.length / 4)).toFixed(1); };
// a torch in hand (on) or none
const HOLD = (on) => `const i0 = inv.slots.findIndex((q) => q?.id === 'torch'); if (${on} && i0 < 0) inv.add('torch', 1); const i = inv.slots.findIndex((q) => q?.id === 'torch'); if (i >= 0 && !!inv.slots[i].worn !== ${on}) g.equip(i, { quiet: true });`;
const SETUP = `localStorage.removeItem('argonisos.world.v1'); g.save = () => false; AG.S.peaceful = true; AG.S.timeScale = 0; AG.S.still = true; AG.S.time = 0.33; AG.setWeather('clear'); AG.snapWeather(); g.weatherRain = () => 0;
  for (const c of [...g.creatures.list]) g.creatures.remove(c); g.owl.update = () => {}; g.owl.o.g.visible = false;
  window._over ||= (q) => { if (!window._overUp) { const up = P.update.bind(P); window._overUp = up; P.update = function (dt) { const r = up(dt), o = window._overAt; if (o) { AG.camera.position.set(o[0], o[1], o[2]); AG.camera.lookAt(o[3], o[4], o[5]); } return r; }; } window._overAt = q; };
  return true;`;
// the land in round where you stand, then a moment for the picture
const SETTLE = async (t, ms = 2500) => { await t.page.waitForFunction(() => AG.terrain.pending === 0, null, { timeout: 90000 }); await t.wait(ms); };
// a cell's middle in the world (c: a maze cell)
const MID = `const mid = (c) => { const L = g.structures.lab.c, a = (c.a0 + c.a1) / 2, r = (c.r0 + c.r1) / 2; return [L.x + Math.cos(a) * r, L.z + Math.sin(a) * r, a]; };`;

export default {
  name: 'The Labyrinth',
  async run(t) {
    await t.eval(SETUP);
    const plan = await t.eval(`const { LAB, LAB_R } = await import('/src/world/maze.js'), M = g.structures.lab.maze, seen = new Set([M.gate.cell.id]), q = [M.gate.cell];
      for (let h = 0; h < q.length; h++) for (const e of q[h].nb) if (e.open) { const o = M.other(e, q[h]); if (!seen.has(o.id)) { seen.add(o.id); q.push(o); } }
      const open = M.edges.filter((e) => e.open).length;
      const { DEAD, roadAt, deadWorld } = await import('/src/world/dead-form.js'), Lc = g.structures.lab.c, gt = M.gate.at, rd = roadAt(...deadWorld(0, 165)), side = Math.hypot(Lc.x - DEAD.x, Lc.z - DEAD.z) < 1 && Math.abs(Math.atan2(Math.sin(gt - DEAD.gate), Math.cos(gt - DEAD.gate))) < 0.2 && !!rd && rd.d < 4;
      return { side, across: 2 * LAB_R, cells: M.cells.length, reached: seen.size, steps: M.steps, deadEnds: M.deadEnds.length, loops: open - (M.cells.length - 1), halls: M.halls.length, posts: g.structures.lab.posts.length, cell: [LAB.ring, LAB.arc], h: LAB.h, holes: g.structures.lab.holes.length };`);
    t.metric('the maze', plan);
    t.check('huge: 200 m across and more, its corridors ten metres wall to wall, its roof well over twice the Minotaur\'s 10.5 m, broken through in a few places', plan.across > 200 && plan.cell[0] >= 8 && plan.h >= 24 && plan.holes >= 6 && plan.holes <= 40, JSON.stringify(plan));
    t.check('…in the Dead Lands, its gate looking down its avenue to the old road, and its dead six of them', plan.posts === 6 && plan.side, JSON.stringify(plan));
    t.check('a real maze: every cell reached from the gate, dead ends and a few loops', plan.reached === plan.cells && plan.deadEnds >= 12 && plan.loops >= 6 && plan.loops <= 40, JSON.stringify(plan));
    // (the user, 19 Dec: "2 paths in total… not going to get lost there for an hour")
    await t.step('two ways in, with nothing in common but the gate and the arena\'s door: each 20 to 30 cells, its every step open, and no shorter way than 16', `const M = g.structures.lab.maze, [a, b] = M.ways, open = (w) => w.every((c, i) => !i || c.nb.some((e) => e.open && M.other(e, c) === w[i - 1])), ends = (w) => w[0] === M.gate.cell && w.at(-1) === M.door.cell; const out = { n: M.ways.map((w) => w.length), shared: a.filter((c) => b.includes(c)).length, open: M.ways.every(open), ends: M.ways.every(ends), least: M.steps }; return (M.ways.length === 2 && out.n.every((n) => n >= 20 && n <= 30) && out.shared === 2 && out.open && out.ends && out.least >= 16) || JSON.stringify(out);`);
    for (const way of [0, 1]) await t.step(`…and you can walk the ${way ? 'second' : 'first'} of them, from outside the gate to the arena's middle`, `const { input } = await import('/src/input.js'), { LAB, LAB_R } = await import('/src/world/maze.js'), L = g.structures.lab, M = L.maze, w = M.ways[${way}], ga = M.gate.at, pol = (a, r) => [L.c.x + Math.cos(a) * r, L.c.z + Math.sin(a) * r], rm = (c) => (c.r0 + c.r1) / 2;
      const peace = AG.S.peaceful; AG.S.peaceful = true; P.stats.god = true; for (const c of [...g.creatures.list]) g.creatures.remove(c); AG.teleport(...pol(ga, LAB_R + 22), 0, 0); await until(() => AG.terrain.pending === 0, 60000); await sleep(800);
      const go = async (x, z) => { let best = 1e9, t0 = performance.now(); input.keys.KeyW = true; for (;;) { const dx = x - P.pos.x, dz = z - P.pos.z, d = Math.hypot(dx, dz); if (d < 1.3) return true; P.camYaw = Math.atan2(-dx, -dz); if (d < best - 0.3) { best = d; t0 = performance.now(); } if (performance.now() - t0 > 4000) return false; await frames(1); } };
      const round = async (to, r) => { const a0 = Math.atan2(P.pos.z - L.c.z, P.pos.x - L.c.x), da = Math.atan2(Math.sin(to - a0), Math.cos(to - a0)), n = Math.max(1, Math.ceil(Math.abs(da) * r / 4)); for (let i = 1; i <= n; i++) if (!await go(...pol(a0 + da * i / n, r))) return false; return true; };
      let at = 'the gate', ok = true; for (const v of [8, 0, -LAB.ring / 2]) ok = ok && await go(...pol(ga, LAB_R + v));
      for (let i = 0; ok && i + 1 < w.length; i++) { const c = w[i], n = w[i + 1], e = c.nb.find((q) => q.open && M.other(q, c) === n); at = 'cell ' + i; if (e.kind === 'ring') ok = await round(e.at, rm(c)) && await go(...pol(e.at, rm(n))); else ok = await round((n.a0 + n.a1) / 2, rm(c)); }
      if (ok) { at = 'the arena'; ok = await round(M.door.at, rm(M.door.cell)) && await go(...pol(M.door.at, LAB.arena - 6)); } input.keys.KeyW = false; AG.S.peaceful = peace; return ok || 'stuck at ' + at + ' ' + [P.pos.x - L.c.x, P.pos.z - L.c.z, P.pos.y - L.c.y].map((v) => v.toFixed(1));`, 300000);

    // no line of sight to the arena from outside: every straight line from round the maze (and from the gate's way up)
    // to its middle runs into a wall as tall as it is; and its walls are all that tall
    const sight = await t.eval(`const L = g.structures.lab.c, { LAB, LAB_R } = await import('/src/world/maze.js'), W = g.colliders.groups.get('ruin:labyrinth'), tall = W.filter((k) => k.h >= 18);
      const blocked = (x0, z0, x1, z1) => { const dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz; return tall.some((k) => { const u = Math.max(0, Math.min(1, ((k.x - x0) * dx + (k.z - z0) * dz) / l2)); return Math.hypot(x0 + dx * u - k.x, z0 + dz * u - k.z) < k.r; }); };
      let seen = 0, n = 0; const ga = g.structures.lab.maze.gate.at;
      for (let i = 0; i < 180; i++) { const a = (i / 180) * Math.PI * 2; for (const R of [LAB_R + 12, LAB_R + 40]) { n++; if (!blocked(L.x + Math.cos(a) * R, L.z + Math.sin(a) * R, L.x + Math.cos(a) * 20, L.z + Math.sin(a) * 20)) seen++; } }
      for (let d = -4; d <= 4; d += 1) for (const R of [LAB_R + 6, LAB_R + 25]) { const tx = -Math.sin(ga), tz = Math.cos(ga), x = L.x + Math.cos(ga) * R + tx * d, z = L.z + Math.sin(ga) * R + tz * d; for (const b of [-12, 0, 12]) { n++; if (!blocked(x, z, L.x + tx * b, L.z + tz * b)) seen++; } }
      return { lines: n, seen, walls: W.filter((k) => k.wall).length, low: W.filter((k) => k.wall && k.h < 18).length, highest: Math.max(...W.filter((k) => k.wall).map((k) => k.h)), lowest: Math.min(...W.filter((k) => k.wall).map((k) => k.h)) };`);
    t.metric('lines of sight to the arena', sight);
    t.check('no line of sight into the arena from anywhere round it, the gate\'s way up too', sight.seen === 0, JSON.stringify(sight));
    t.check('…its walls all up to the roof, none under 24 m (none to see over), the tallest, towards its middle, over 35', sight.walls > 1000 && sight.low === 0 && sight.lowest >= 24 && sight.highest > 35, JSON.stringify(sight));

    // the ways through it: a point walked by navTarget from outside the gate to the altar, and from a dead end at the back
    // to the gate, a step at a time, never into a wall
    const ways = await t.eval(`${MID} const S = g.structures, L = S.lab, M = L.maze, out = [], V3 = AG.THREE.Vector3, W = g.colliders.groups.get('ruin:labyrinth');
      const walk = (from, to) => { const p = new V3(from[0], L.c.y, from[1]), goal = new V3(to[0], L.c.y, to[1]); let len = 0, hits = 0, steps = 0;
        for (; steps < 4000 && p.distanceTo(goal) > 2.5; steps++) { const w = S.navTarget(p, goal) || goal, dx = w.x - p.x, dz = w.z - p.z, l = Math.hypot(dx, dz) || 1; p.x += (dx / l) * 0.5; p.z += (dz / l) * 0.5; len += 0.5;
          if (g.colliders.near(p.x, p.z, 4).some((k) => W.includes(k) && Math.hypot(k.x - p.x, k.z - p.z) < k.r + 0.15)) hits++; }
        return { len: Math.round(len), hits, got: p.distanceTo(goal) <= 2.5 }; };
      const { LAB_R } = await import('/src/world/maze.js'), ga = M.gate.at, outside = [L.c.x + Math.cos(ga) * (LAB_R + 18), L.c.z + Math.sin(ga) * (LAB_R + 18)];
      out.push(walk(outside, [L.c.x, L.c.z + 4]));
      const far = M.deadEnds.reduce((b, c) => (Math.abs(Math.atan2(Math.sin((c.a0 + c.a1) / 2 - ga), Math.cos((c.a0 + c.a1) / 2 - ga))) > Math.abs(Math.atan2(Math.sin((b.a0 + b.a1) / 2 - ga), Math.cos((b.a0 + b.a1) / 2 - ga))) ? c : b), M.deadEnds[0]);
      out.push(walk(mid(far), outside)); return out;`);
    t.metric('walked through the maze by its doorways (metres, steps into a wall)', ways);
    t.check('the creatures\' way through the maze (navTarget): from outside the gate to the altar and from the furthest dead end out, and never into a wall', ways.every((w) => w.got && w.hits === 0), JSON.stringify(ways));

    // the pictures, standing (and what it costs to draw from its gate and from inside)
    const cost = {};
    await t.step('the way to it: three colossi of the Minotaur by the avenue (and one in each hall), and the great stair walked down to the gate and back up', `const { input } = await import('/src/input.js'), { LAB_R } = await import('/src/world/maze.js'), L = g.structures.lab, a = L.maze.gate.at, n = [Math.cos(a), Math.sin(a)], R = LAB_R, W = (u, v) => [L.c.x + n[0] * (R + v) - n[1] * u, L.c.z + n[1] * (R + v) + n[0] * u], out = () => (P.pos.x - L.c.x) * n[0] + (P.pos.z - L.c.z) * n[1] - R;
      const stood = await Promise.race([L.figures, sleep(30000)]); if (!stood || stood.filter(Boolean).length !== 3 + L.maze.halls.length) return 'colossi: ' + stood?.filter(Boolean).length;
      const went = {}; for (const [name, v, to] of [['down', 34, 4], ['up', 4, 34]]) { const [x, z] = W(3, v), [tx, tz] = W(3, to); AG.teleport(x, z, Math.atan2(x - tx, z - tz), 0); await until(() => AG.terrain.pending === 0 && P.onGround, 20000); await frames(20); input.keys.KeyW = true; went[name] = !!(await until(() => (to < v ? out() < to : out() > to), 60000)); input.keys.KeyW = false; went[name + 'Y'] = +(P.pos.y - L.c.y).toFixed(1); }
      return (went.down && went.up && Math.abs(went.downY) < 0.5 && went.upY > 4) || JSON.stringify(went);`);
    await t.step('no grass grows on the arena\'s floor', `const { grassU } = await import('/src/world/grass.js'), L = g.structures.lab; AG.teleport(L.c.x, L.c.z + 8, 0, 0); const near = () => { const T = grassU.uHeight.value, o = grassU.uOrigin.value; return T && Math.hypot(o.x + grassU.uSize.value / 2 - L.c.x, o.y + grassU.uSize.value / 2 - L.c.z) < 30; }; if (!(await until(near, 30000))) return 'the grass map never came round';
      const T = grassU.uHeight.value, o = grassU.uOrigin.value, N = T.image.width, k = grassU.uSize.value / N; let grown = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (Math.hypot(o.x + (i + 0.5) * k - L.c.x, o.y + (j + 0.5) * k - L.c.z) < 30 && T.image.data[(j * N + i) * 4 + 1] > 0) grown++; return grown === 0 || grown + ' texels of it';`);
    const shot = async (name, go, ms) => { await t.step(`a picture: ${name}`, go); await SETTLE(t, ms); cost[name] = await t.eval('const i = AG.renderer.info.render; return { draws: i.calls, tris: +(i.triangles / 1e6).toFixed(2) };'); await t.shot(name, { hud: false }); };
    await shot('gate', `window._over(null); const L = g.structures.lab, a = L.maze.gate.at, x = L.c.x + Math.cos(a) * 150, z = L.c.z + Math.sin(a) * 150; AG.teleport(x, z, Math.atan2(x - L.c.x, z - L.c.z), 0.18); P.camDist = 8; return true;`);
    await shot('corridor', `${MID} const c = g.structures.lab.maze.path[12], [x, z, a] = mid(c); AG.teleport(x, z, a + Math.PI / 2, 0.1); P.camDist = 6; return true;`);
    await shot('dead-end', `${MID} const M = g.structures.lab.maze, c = M.deadEnds[2], o = M.other(c.nb.find((e) => e.open), c), [x, z] = mid(c), [ox, oz] = mid(o), px = x * 0.35 + ox * 0.65, pz = z * 0.35 + oz * 0.65; AG.teleport(px, pz, Math.atan2(px - x, pz - z), 0.08); P.camDist = 5; return true;`);
    await shot('arena', `const L = g.structures.lab, a = L.maze.door.at, x = L.c.x + Math.cos(a) * 21, z = L.c.z + Math.sin(a) * 21; AG.teleport(x, z, Math.atan2(x - L.c.x, z - L.c.z), 0.15); P.camDist = 7; return true;`);
    await shot('above', `const L = g.structures.lab.c, F = new V(L.x + 150, L.y + 180, L.z + 200); g.setFly(true); AG.fly.pos.copy(F); AG.fly.yaw = Math.atan2(F.x - L.x, F.z - L.z); AG.fly.pitch = -Math.atan2(F.y - L.y, Math.hypot(F.x - L.x, F.z - L.z)); return true;`, 4000);
    t.metric('drawn (draws, millions of triangles)', cost);
    t.budget('within the draw and triangle budgets standing, from its gate and inside it (650 draws, 3.5M triangles)', Object.values(cost).every((c) => c.draws <= 650 && c.tris <= 3.5), JSON.stringify(cost));

    // Dark under its roof (the user, 18 Dec: "when you go in it should be dark. The idea is to navigate in there with a torch
    // but also have some fires on the walls"): at noon, in a corridor under the roof and away from its fires and the holes
    // in it, the picture is black without a torch and lit round you with one; by a fire on the wall it is lit without;
    // outside the gate it is the day's. The fires: a share of the cells, most of them burning, each a light of its own.
    const lit = {};
    const look = async (name, go) => { await t.step(`a picture: ${name}`, `${MID} window._over(null); g.setFly(false); AG.S.time = 0.33; ${go} return true;`); await SETTLE(t); lit[name] = luma(await t.shot(name, { hud: false })); };
    const DEEP = `const S = g.structures, L = S.lab, { underLab } = await import('/src/world/labyrinth.js'), far = (c) => { const [x, z] = mid(c); return Math.min(...L.holes.map((h) => Math.hypot(L.c.x + h.x - x, L.c.z + h.z - z))); }, c = L.maze.cells.filter((c) => !L.maze.path.includes(c)).filter((c) => { const [x, z] = mid(c); return underLab(L, new V(x, L.c.y + 2, z)) && !S.lights.some((l) => Math.hypot(l.x - x, l.z - z) < 24); }).sort((p, q) => far(q) - far(p))[0], [x, z, a] = mid(c);   /* (the furthest of them from any hole in the roof: the sun through one shows a long way down a corridor) */ AG.teleport(x, z, a + Math.PI / 2, 0.1); P.camDist = 6;`;
    await look('corridor-dark', `${HOLD(false)} ${DEEP}`);
    await look('corridor-torch', `${HOLD(true)} ${DEEP}`);
    // Your own shadow by the torch in your hand (the user, 21 Dec: "I didn't want you to remove completely this shadow… just… a
    // little bit more stable"): cast by your own body on a second set of bones a moment behind yours (render/figure.js), its hands
    // going half as far as yours on the run
    await t.step('the torch in your hand throws your shadow, and on the run its hand swings little more than half as far as your own', `const { FIRE_SHADOW } = await import('/src/render/lights.js'), { figureJoint } = await import('/src/render/figure.js'), { input: k } = await import('/src/input.js'); if (!await until(() => FIRE_SHADOW.on && FIRE_SHADOW.figure, 8000)) return 'no shadow of you: ' + JSON.stringify({ on: FIRE_SHADOW.on, figure: FIRE_SHADOW.figure });
      const { FIGURE } = await import('/src/render/figure.js'), P0 = P.pos.clone(), n = FIGURE.children.filter((m) => m.visible).length, own = P.hero.parts.base_body && FIGURE.children.some((m) => m.visible && m.geometry === P.hero.parts.base_body.geometry); ${MID} ${DEEP} AG.S.still = false; await frames(20); k.keys.KeyW = true; await sleep(900); const ra = [], rb = [], HB = P.hero.bones.mixamorigLeftHand, w = new V(), J = () => figureJoint('LeftHand')?.sub(P.pos); if (!J()) { k.keys.KeyW = false; return 'no such joint'; }
      for (let i = 0; i < 50; i++) { await frames(1); HB.getWorldPosition(w).sub(P.pos); ra.push(w.x * Math.sin(P.yaw) + w.z * Math.cos(P.yaw)); const j = J(); rb.push(j.x * Math.sin(P.yaw) + j.z * Math.cos(P.yaw)); } k.keys.KeyW = false; AG.S.still = true; P.spawn(P0.x, P0.z); const r = (l) => Math.max(...l) - Math.min(...l); return (n > 2 && own && r(ra) > 0.15 && r(rb) < r(ra) * 0.62) || JSON.stringify({ n, own, body: +r(ra).toFixed(3), figure: +r(rb).toFixed(3) });`);
    const fires = await t.eval(`const S = g.structures, L = S.lab, sc = S.lights.filter((l) => l.sconce && Math.hypot(l.x - L.c.x, l.z - L.c.z) < 110); return { lit: sc.length, torches: S.stores.filter((s) => s.kind === 'torches' && Math.hypot(s.at.x - L.c.x, s.at.z - L.c.z) < 110).length };`);
    await look('by-a-wall-fire', `${HOLD(false)} const S = g.structures, L = S.lab, { underLab } = await import('/src/world/labyrinth.js');
      const f = S.lights.filter((l) => l.sconce).map((l) => { const a = Math.atan2(l.z - L.c.z, l.x - L.c.x), r = Math.hypot(l.x - L.c.x, l.z - L.c.z); return [-1, 1].map((sd) => ({ l, x: L.c.x + Math.cos(a) * (r + sd * 6), z: L.c.z + Math.sin(a) * (r + sd * 6) })).find((q) => !g.colliders.near(q.x, q.z, 2).length && underLab(L, new V(q.x, L.c.y + 2, q.z))); }).find((q) => q && !L.holes.some((h) => Math.hypot(L.c.x + h.x - q.x, L.c.z + h.z - q.z) < 20));
      AG.teleport(f.x, f.z, Math.atan2(f.x - f.l.x, f.z - f.l.z) + 0.5, 0.05); P.camDist = 5;`);
    await look('gate-noon', `${HOLD(false)} const L = g.structures.lab, { LAB_R } = await import('/src/world/maze.js'), a = L.maze.gate.at, x = L.c.x + Math.cos(a) * (LAB_R + 30), z = L.c.z + Math.sin(a) * (LAB_R + 30); AG.teleport(x, z, Math.atan2(x - L.c.x, z - L.c.z), 0.15); P.camDist = 8;`);
    const k = await t.eval(`return (await import('/src/world/labyrinth.js')).LAB_DARK.k;`);
    t.metric('dark under the roof at noon (mean brightness of the picture, 0-255)', { ...lit, ...fires, outside: +k.toFixed(2) });
    t.check('dark inside at noon: a corridor black without a torch, lit round you with one, a fire on the wall lit without, the day outside the gate', lit['corridor-dark'] < 8 && lit['corridor-torch'] > lit['corridor-dark'] * 2.5 && lit['by-a-wall-fire'] > lit['corridor-dark'] * 2 && lit['gate-noon'] > 35 && k < 0.01, JSON.stringify(lit));
    await t.step('the fires show the way: every one that burns in the maze stands on one of the two ways to the arena, and along each none is further than five cells from the next', `const L = g.structures.lab, M = L.maze, { LAB } = await import('/src/world/maze.js'), cellAt = (x, z) => { const r = Math.hypot(x, z), a = Math.atan2(z, x); return M.cells.find((c) => r >= c.r0 && r < c.r1 && Math.abs(Math.atan2(Math.sin(a - (c.a0 + c.a1) / 2), Math.cos(a - (c.a0 + c.a1) / 2))) <= (c.a1 - c.a0) / 2 + 1e-6); };
      const on2 = M.ways.flat(), at = g.structures.lights.map((l) => [l, Math.hypot(l.x - L.c.x, l.z - L.c.z)]).filter(([, r]) => r > LAB.arena + 0.5 && r < LAB.arena + LAB.ring * LAB.rings - 1).map(([l]) => cellAt(l.x - L.c.x, l.z - L.c.z)).filter((c) => c && (on2.includes(c) || !M.halls.some((h) => h.cells.includes(c)))), off = at.filter((c) => !on2.includes(c)), gaps = M.ways.map((w) => { const on = [0, ...w.map((c, i) => (at.includes(c) ? i : -1)).filter((i) => i > 0), w.length - 1]; return Math.max(...on.slice(1).map((i, k) => i - on[k])); }); return (!off.length && gaps.every((n) => n <= 5)) || JSON.stringify({ off: off.length, gaps });`);
    t.check('…fires on its walls here and there (a dozen and more burning) and a basket of torches at its gate', fires.lit >= 12 && fires.lit <= 60 && fires.torches === 1, JSON.stringify(fires));

    // its guards: ten of the dead at their posts while you're about the maze; one destroyed stays down that day and is
    // back the next, never rising where you can see it
    await t.step('its dead keep their posts while you\'re about the maze', `window._over(null); g.setFly(false); const L = g.structures.lab; P.stats.god = true; P.spawn(L.c.x, L.c.z + 5); AG.S.peaceful = false; g.trial.labT = 0;
      const n = await until(() => g.creatures.list.filter((c) => c.labPost !== undefined && !c.dead).length >= L.posts.length, 8000); const gs = g.creatures.list.filter((c) => c.labPost !== undefined);
      window._g0 = gs.map((c) => c.labPost); const { underLab } = await import('/src/world/labyrinth.js');
      if (n && !gs.every((c) => underLab(L, new V(c.pos.x, L.c.y + 2, c.pos.z)))) return 'a guard out from under the roof'; return (n && gs.every((c) => c.type === ([1, 4].includes(c.labPost) ? 'skeletonArcher' : 'skeleton') && Math.hypot(c.pos.x - L.posts[c.labPost].x, c.pos.z - L.posts[c.labPost].z) < 3)) || JSON.stringify({ n: gs.length, posts: L.posts.length, kinds: gs.map((c) => c.labPost + ':' + c.type) });`);
    await t.step('…one destroyed stays down that day (the others back as you return), and is back at its post the next', `const L = g.structures.lab, k = g.creatures.list.find((c) => c.labPost !== undefined && !c.dead), i = k.labPost; g.creatures.hurt(k, [[1e6, 'force']], null);
      await until(() => k.gone, 4000); for (const c of [...g.creatures.list]) g.creatures.remove(c); g.trial.labT = 0;
      await until(() => g.creatures.list.filter((c) => c.labPost !== undefined).length >= L.posts.length - 1, 8000); const today = g.creatures.list.filter((c) => c.labPost !== undefined).map((c) => c.labPost);
      AG.S.day++; g.trial.labT = 0; const back = await until(() => g.creatures.list.some((c) => c.labPost === i), 6000);
      for (const c of [...g.creatures.list]) g.creatures.remove(c); AG.S.peaceful = true;
      return (today.length === L.posts.length - 1 && !today.includes(i) && back) || JSON.stringify({ today, i, back });`);

    // the fall: on the card, the walls coming down from the arena out, dust, the ruin left; no shader linked for it
    await t.step('the Minotaur\'s coming brings it all down (the collapse half way)', `const S = g.structures, L = S.lab, R = S.ruins.labyrinth; S.keep = true; P.spawn(L.c.x, L.c.z + 5); AG.S.timeScale = 0; AG.S.still = false;
      window._prog = AG.renderer.info.programs.length; window._over([L.c.x + 80, L.c.y + 70, L.c.z + 105, L.c.x, L.c.y, L.c.z - 15]); await frames(10);
      if (!S.ruin('labyrinth', { live: true })) return 'did not break'; const half = await until(() => R.t > 3.2, 15000); g.paused = false;
      const i = AG.renderer.info.render; window._mid = { t: +R.t.toFixed(1), draws: i.calls, tris: +(i.triangles / 1e6).toFixed(2), standing: R.wholeMeshes.length };
      return (half && R.wholeMeshes.length > 0 && !g.colliders.groups.has('ruin:labyrinth')) || JSON.stringify(window._mid);`);
    await t.shot('collapse', { hud: false });
    const fall = await t.eval(`const S = g.structures, R = S.ruins.labyrinth, L = S.lab, { LAB } = await import('/src/world/maze.js'); const done = await until(() => !S.falling?.includes(R), 30000);
      const rub = g.colliders.groups.get('rubble:labyrinth') || [], CV = L.cover, stubs = g.colliders.groups.get('sites').filter((k) => k.wall && Math.hypot(k.x - L.c.x, k.z - L.c.z) < 100);
      const near = g.colliders.groups.get('sites').filter((k) => Math.hypot(k.x - L.c.x, k.z - L.c.z) < 75 && Math.hypot(k.x - L.c.x, k.z - L.c.z) > LAB.arena), gap = Math.min(...CV.map((p) => Math.min(...CV.filter((q) => q !== p).map((q) => Math.hypot(p.x - q.x, p.z - q.z)))));
      return { done: !!done, standing: R.wholeMeshes.length, debris: R.debrisG.visible, lumps: rub.filter((k) => k.low).length, cover: CV.length, coverH: +Math.min(...CV.map((k) => k.h)).toFixed(1), coverL: +Math.min(...CV.map((k) => k.hl * 2)).toFixed(1), coverMax: +Math.max(...CV.map((k) => k.hl * 2)).toFixed(1), apart: +gap.toFixed(1),
        stubs: stubs.length, stubH: +Math.max(...stubs.map((k) => k.h)).toFixed(1), stubIn: +Math.min(...stubs.map((k) => Math.hypot(k.x - L.c.x, k.z - L.c.z))).toFixed(0), litter: near.length, programs: AG.renderer.info.programs.length - window._prog, mid: window._mid, h: LAB.h };`);
    t.metric('the collapse', fall);
    t.check('it comes down whole within half a minute, its walls gone but for a few stubs at its edge, well under their height', fall.done && !fall.standing && fall.debris && fall.stubs > 10 && fall.stubs < 160 && fall.stubH < fall.h / 2 && fall.stubIn > 75, JSON.stringify(fall));
    t.check('…its floor even and clear: no rubble to trip on, nothing standing between the arena and the stubs but the cover', fall.lumps === 0 && fall.litter === 0, JSON.stringify(fall));
    t.check('…and the cover it leaves a dozen and more great pieces (4 to 8 m), each too tall for him to stride over, spaced to lead him round', fall.cover >= 12 && fall.cover <= 16 && fall.coverH > 3.6 && fall.coverL >= 4 && fall.coverMax <= 8.5 && fall.apart >= 15, JSON.stringify(fall));
    t.check('…drawn within the budgets as it falls, and no shader made for it (it falls on the card)', fall.mid.draws <= 650 && fall.mid.tris <= 3.5 && fall.programs === 0, JSON.stringify(fall));
    await t.step('a picture: the ruin and its great blocks', `const L = g.structures.lab; window._over(null); g.setFly(false); AG.S.still = true; const b = L.cover.slice().sort((p, q) => Math.hypot(p.x - L.c.x, p.z - L.c.z) - Math.hypot(q.x - L.c.x, q.z - L.c.z))[0];
      const a = Math.atan2(b.z - L.c.z, b.x - L.c.x), x = b.x + Math.cos(a) * 16, z = b.z + Math.sin(a) * 16; AG.teleport(x, z, Math.atan2(x - b.x, z - b.z), 0.08); P.camDist = 8; return true;`);
    await SETTLE(t); await t.shot('ruin', { hud: false });
    await t.step('a picture: the ruin from above', `const L = g.structures.lab.c, F = new V(L.x + 150, L.y + 180, L.z + 200); g.setFly(true); AG.fly.pos.copy(F); AG.fly.yaw = Math.atan2(F.x - L.x, F.z - L.z); AG.fly.pitch = -Math.atan2(F.y - L.y, Math.hypot(F.x - L.x, F.z - L.z)); return true;`);
    await SETTLE(t, 4000); await t.shot('ruin-above', { hud: false });

    // and stood up again (the fight arena's reset), its walls back and their colliders, nothing of the ruin showing, and
    // its dead back at their posts
    await t.step('the fight arena stands it up again, and it falls again', `window._over(null); g.setFly(false); const S = g.structures, R = S.ruins.labyrinth, L = S.lab; if (!S.restore('labyrinth')) return 'not restored';
      const up = !R.broken && !L.broken && R.wholeMeshes.length > 0 && R.wholeMeshes.every((m) => m.parent && m.castShadow) && !R.debrisG.visible && g.colliders.groups.has('ruin:labyrinth') && !g.colliders.groups.has('rubble:labyrinth') && S.navTarget(new V(L.c.x + 60, 0, L.c.z), new V(L.c.x, 0, L.c.z + 3)) !== null;
      const again = S.ruin('labyrinth', { live: false }), down = R.broken && !R.wholeMeshes.length && R.debrisG.visible; S.restore('labyrinth'); S.keep = false;
      return (up && again && down) || JSON.stringify({ up, again, down });`);
  },
};
