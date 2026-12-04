// The Labyrinth (world/maze.js lays it out, world/labyrinth.js builds it) in its field across the river from where you
// wake: a real maze, huge, its walls about twice the Minotaur's height (each length its own, none under 18 m) and no way to
// see into its arena from outside; the creatures find their way through it by its
// doorways (navTarget); its dead keep their posts, one destroyed is back the next day, and none once it has fallen; the
// Minotaur's coming brings the whole of it down on the card (no draw or shader more than standing), leaving an even floor,
// a few stubs at its edge and a dozen and more great pieces as cover; and the fight arena stands it up again. Pictures of the gate,
// a corridor, a dead end, the arena, the maze from above (the free camera, high on its own and 250 m off, as from a hill:
// the player's mist lies round the camera, so the maze stands past it in clear air), the collapse half way and the ruin.
// (Built from the packs where they are; the maze itself, its walls and its fall are its own, so this runs without them.)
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
      const Rv = (await import('/src/world/river.js')).RIVER, S0 = (await import('/src/world/sites.js')).START, Lc = g.structures.lab.c, b = Rv.bridge, side = !!b && ((S0.x - b.x) * Math.sin(b.rot) + (S0.z - b.z) * Math.cos(b.rot)) * ((Lc.x - b.x) * Math.sin(b.rot) + (Lc.z - b.z) * Math.cos(b.rot)) < 0;
      return { side, across: 2 * LAB_R, cells: M.cells.length, reached: seen.size, steps: M.steps, deadEnds: M.deadEnds.length, loops: open - (M.cells.length - 1), halls: M.halls.length, posts: g.structures.lab.posts.length, cell: [LAB.ring, LAB.arc], h: LAB.h };`);
    t.metric('the maze', plan);
    t.check('huge: well over 150 m across, its corridors ten metres wall to wall, its walls twice the Minotaur\'s 10.5 m', plan.across > 170 && plan.cell[0] >= 8 && plan.h >= 21, JSON.stringify(plan));
    t.check('…across the river from where you wake (the footbridge between), and its dead six of them', plan.posts === 6 && plan.side, JSON.stringify(plan));
    t.check('a real maze: every cell reached from the gate, a long way in (40 cells and more), dead ends and a few loops', plan.reached === plan.cells && plan.steps >= 40 && plan.deadEnds >= 12 && plan.loops >= 6 && plan.loops <= 40, JSON.stringify(plan));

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
    t.check('…its walls each its own height, none under 18 m (none to see over), the tallest over 21', sight.walls > 1000 && sight.low === 0 && sight.highest > 21 && sight.lowest < 20, JSON.stringify(sight));

    // the ways through it: a point walked by navTarget from outside the gate to the altar, and from a dead end at the back
    // to the gate, a step at a time, never into a wall
    const ways = await t.eval(`${MID} const S = g.structures, L = S.lab, M = L.maze, out = [], V3 = AG.THREE.Vector3, W = g.colliders.groups.get('ruin:labyrinth');
      const walk = (from, to) => { const p = new V3(from[0], L.c.y, from[1]), goal = new V3(to[0], L.c.y, to[1]); let len = 0, hits = 0, steps = 0;
        for (; steps < 4000 && p.distanceTo(goal) > 2.5; steps++) { const w = S.navTarget(p, goal) || goal, dx = w.x - p.x, dz = w.z - p.z, l = Math.hypot(dx, dz) || 1; p.x += (dx / l) * 0.5; p.z += (dz / l) * 0.5; len += 0.5;
          if (g.colliders.near(p.x, p.z, 4).some((k) => W.includes(k) && Math.hypot(k.x - p.x, k.z - p.z) < k.r + 0.15)) hits++; }
        return { len: Math.round(len), hits, got: p.distanceTo(goal) <= 2.5 }; };
      const ga = M.gate.at, outside = [L.c.x + Math.cos(ga) * 112, L.c.z + Math.sin(ga) * 112];
      out.push(walk(outside, [L.c.x, L.c.z + 4]));
      const far = M.deadEnds.reduce((b, c) => (Math.abs(Math.atan2(Math.sin((c.a0 + c.a1) / 2 - ga), Math.cos((c.a0 + c.a1) / 2 - ga))) > Math.abs(Math.atan2(Math.sin((b.a0 + b.a1) / 2 - ga), Math.cos((b.a0 + b.a1) / 2 - ga))) ? c : b), M.deadEnds[0]);
      out.push(walk(mid(far), outside)); return out;`);
    t.metric('walked through the maze by its doorways (metres, steps into a wall)', ways);
    t.check('the creatures\' way through the maze (navTarget): from outside the gate to the altar and from the furthest dead end out, and never into a wall', ways.every((w) => w.got && w.hits === 0), JSON.stringify(ways));

    // the pictures, standing (and what it costs to draw from its gate and from inside)
    const cost = {};
    const shot = async (name, go, ms) => { await t.step(`a picture: ${name}`, go); await SETTLE(t, ms); cost[name] = await t.eval('const i = AG.renderer.info.render; return { draws: i.calls, tris: +(i.triangles / 1e6).toFixed(2) };'); await t.shot(name, { hud: false }); };
    await shot('gate', `window._over(null); const L = g.structures.lab, a = L.maze.gate.at, x = L.c.x + Math.cos(a) * 150, z = L.c.z + Math.sin(a) * 150; AG.teleport(x, z, Math.atan2(x - L.c.x, z - L.c.z), 0.18); P.camDist = 8; return true;`);
    await shot('corridor', `${MID} const c = g.structures.lab.maze.path[12], [x, z, a] = mid(c); AG.teleport(x, z, a + Math.PI / 2, 0.1); P.camDist = 6; return true;`);
    await shot('dead-end', `${MID} const M = g.structures.lab.maze, c = M.deadEnds[2], o = M.other(c.nb.find((e) => e.open), c), [x, z] = mid(c), [ox, oz] = mid(o), px = x * 0.35 + ox * 0.65, pz = z * 0.35 + oz * 0.65; AG.teleport(px, pz, Math.atan2(px - x, pz - z), 0.08); P.camDist = 5; return true;`);
    await shot('arena', `const L = g.structures.lab, a = L.maze.door.at, x = L.c.x + Math.cos(a) * 21, z = L.c.z + Math.sin(a) * 21; AG.teleport(x, z, Math.atan2(x - L.c.x, z - L.c.z), 0.15); P.camDist = 7; return true;`);
    await shot('above', `const L = g.structures.lab.c, F = new V(L.x + 150, L.y + 180, L.z + 200); g.setFly(true); AG.fly.pos.copy(F); AG.fly.yaw = Math.atan2(F.x - L.x, F.z - L.z); AG.fly.pitch = -Math.atan2(F.y - L.y, Math.hypot(F.x - L.x, F.z - L.z)); return true;`, 4000);
    t.metric('drawn (draws, millions of triangles)', cost);
    t.budget('within the draw and triangle budgets standing, from its gate and inside it (650 draws, 3.5M triangles)', Object.values(cost).every((c) => c.draws <= 650 && c.tris <= 3.5), JSON.stringify(cost));

    // its guards: ten of the dead at their posts while you're about the maze; one destroyed stays down that day and is
    // back the next, never rising where you can see it
    await t.step('its dead keep their posts while you\'re about the maze', `window._over(null); g.setFly(false); const L = g.structures.lab; P.stats.god = true; P.spawn(L.c.x, L.c.z + 5); AG.S.peaceful = false; g.trial.labT = 0;
      const n = await until(() => g.creatures.list.filter((c) => c.labPost !== undefined && !c.dead).length >= L.posts.length, 8000); const gs = g.creatures.list.filter((c) => c.labPost !== undefined);
      window._g0 = gs.map((c) => c.labPost); return (n && gs.every((c) => c.type === ([1, 4].includes(c.labPost) ? 'skeletonArcher' : 'skeleton') && Math.hypot(c.pos.x - L.posts[c.labPost].x, c.pos.z - L.posts[c.labPost].z) < 3)) || JSON.stringify({ n: gs.length, posts: L.posts.length, kinds: gs.map((c) => c.labPost + ':' + c.type) });`);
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
      const near = g.colliders.groups.get('sites').filter((k) => Math.hypot(k.x - L.c.x, k.z - L.c.z) < 75 && Math.hypot(k.x - L.c.x, k.z - L.c.z) > 26), gap = Math.min(...CV.map((p) => Math.min(...CV.filter((q) => q !== p).map((q) => Math.hypot(p.x - q.x, p.z - q.z)))));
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
