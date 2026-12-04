// Building: a full house goes up in either order, snapping is exact and steady, overlaps are refused, nothing
// snaps to furniture; the pieces' models are solid, with no hole to see into or through from any side.
export default {
  name: 'Building',
  async run(t) {
    const house = (order) => `AG.S.freeBuild = true; for (const q of [...B.placed]) B.remove(q, false);
      const x0 = 20 + (${order === 'gables' ? 30 : 0}), z0 = 10, y0 = AG.heightAt(x0, z0) + 0.05;   // (the floor rests on the ground at the middle corner all four tiles share; higher ground under it is pressed down)
  P.spawn(x0, z0 + 1); for (const q of [...g.colliders.near(x0, z0, 12)]) if (q.ref?.cx !== undefined) { AG.veg.remove(q.ref.cx, q.ref.cz, q.ref.i); g.colliders.removeOne(q); }   // (walls and furniture can't stand in a tree: the trees where the house goes are felled first)
      const out = []; const put = (id, x, y, z, r = 0) => { const def = B.piece(id), pos = new V(x0 + x, y0 + y, z0 + z); const why = B.invalid(def, pos, r, true, { terrain: false }); if (why) out.push(id + ': ' + why); else B.place(id, pos, r); };
      for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) put('floor', x, 0, z);
      put('wall', -1.5, 0, -3); put('wall', 1.5, 0, -3); put('wall', -3, 0, -1.5, Math.PI / 2); put('wall', -3, 0, 1.5, Math.PI / 2); put('wall', 3, 0, -1.5, Math.PI / 2); put('wall', 3, 0, 1.5, Math.PI / 2); put('wall', -1.5, 0, 3); put('doorframe', 1.5, 0, 3); put('door', 0.8, 0, 3);
      const roofs = () => { put('roof63', -1.5, 3, -3, Math.PI); put('roof63', 1.5, 3, -3, Math.PI); put('roof63', -1.5, 3, 3, 0); put('roof63', 1.5, 3, 3, 0); }, gables = () => { put('end63', -3, 3, 0, Math.PI / 2); put('end63', 3, 3, 0, Math.PI / 2); };
      ${order === 'gables' ? 'gables(); roofs();' : 'roofs(); gables();'}
      put('workbench', 1.6, 0, -2.2); put('bed', -1.8, 0, -1.6, Math.PI / 2); put('campfire', 0, 0, 0); put('cookingStand', 0, 0, 0); put('chest', 2.2, 0, 1.5);
      window._h = { x0, z0, y0 }; return out.length === 0 || out.join('; ');`;
    await t.step('full house builds (roofs first)', house('roofs'));
    await t.step('full house builds (gable ends first)', house('gables'));
    const aim = `const { x0, z0, y0 } = window._h; g.give('hammer'); g.useSlot(inv.slots.findIndex((s) => s?.id === 'hammer'));
      const look = (cx, cy, cz, tx, ty, tz) => { AG.camera.position.set(x0 + cx, y0 + cy, z0 + cz); AG.camera.lookAt(x0 + tx, y0 + ty, z0 + tz); AG.camera.updateMatrixWorld(); AG.scene.updateMatrixWorld(true); };`;
    await t.step('gable end snaps onto the side walls', `${aim} for (const q of B.placed.filter((q) => q.id === 'end63')) B.remove(q, false); B.select('end63'); B.rot = 0.2; B.lastSnap = null; look(-9, 2.5, 0.3, -3, 2.9, 0.3); const r = B.placeGhost(); return (Math.abs(r.pos.x - (x0 - 3)) < 0.05 && Math.abs(r.pos.y - (y0 + 3)) < 0.05 && Math.abs(r.pos.z - z0) < 0.05) || 'ghost at ' + [r.pos.x - x0, r.pos.y - y0, r.pos.z - z0].map((v) => v.toFixed(2));`);
    await t.step('a duplicate roof panel is refused (already built)', `${aim} const why = B.invalid(B.piece('roof63'), new V(x0 - 1.5, y0 + 3, z0 + 3), 0, true, {}); return why === 'Already built here' || why;`);
    await t.step('a floor half over another floor is refused', `${aim} const why = B.invalid(B.piece('floor'), new V(x0 - 0.5, y0, z0 - 1.5), 0, true, {}); return why === 'Already built here' || why;`);
    await t.step('a floor next to the house is allowed', `${aim} const why = B.invalid(B.piece('floor'), new V(x0 + 4.5, y0, z0 - 1.5), 0, true, {}); return why === null || why;`);
    await t.step('nothing snaps to the workbench', `${aim} for (const q of [...B.placed]) B.remove(q, false); AG.S.freeBuild = true; const wx = x0 + 40, wz = z0, wy = AG.heightAt(wx, wz); const wb = B.place('workbench', new V(wx, wy, wz), 0); P.spawn(wx + 4, wz); B.select('beamV'); B.lastSnap = null; AG.camera.position.set(wx + 4, wy + 2, wz); AG.camera.lookAt(wx + 0.1, wy + 0.2, wz + 0.1); AG.camera.updateMatrixWorld(); AG.scene.updateMatrixWorld(true); const r = B.placeGhost(); return (r && r.pos.distanceTo(wb.pos) > 0.05) || 'the beam snapped onto the workbench';`);
    await t.step('the ghost keeps its snap while the aim wobbles (no flicker)', `${aim} for (const q of [...B.placed]) B.remove(q, false); const h = window._h; const fy = AG.heightAt(h.x0, h.z0) + 0.05; B.place('floor', new V(h.x0, fy, h.z0), 0); P.spawn(h.x0 - 5, h.z0); B.select('floor'); B.lastSnap = null; const seen = new Set(); for (let i = 0; i < 24; i++) { const j = Math.sin(i * 1.7) * 0.35; AG.camera.position.set(h.x0 - 5, fy + 2.5, h.z0 + j); AG.camera.lookAt(h.x0 + 2.7 + j * 0.5, fy, h.z0 + 0.4 + j); AG.camera.updateMatrixWorld(); AG.scene.updateMatrixWorld(true); const r = B.placeGhost(); seen.add(r.pos.x.toFixed(2) + ',' + r.pos.z.toFixed(2)); } return seen.size === 1 || 'switched between ' + [...seen].join(' | ');`);
    // tester feedback (11 Oct): a thatch panel wouldn't go in between two others. Aiming into the gap, the aim passes
    // through it and lands on the floor below, so snapping has to look along the line of aim, not just where it lands
    const wide = `AG.S.freeBuild = true; for (const q of [...B.placed]) B.remove(q, false); const x0 = window._h.x0 - 25, z0 = window._h.z0, y0 = Math.max(...[[-5, -3], [5, -3], [-5, 3], [5, 3], [0, 0]].map(([a, c]) => AG.heightAt(x0 + a, z0 + c))) + 0.05;
      const put = (id, x, y, z, r = 0) => B.place(id, new V(x0 + x, y0 + y, z0 + z), r);
      for (const x of [-3, 0, 3]) for (const z of [-1.5, 1.5]) put('floor', x, 0, z);
      for (const x of [-3, 0, 3]) { put('wall', x, 0, -3); put('wall', x, 0, 3); } for (const z of [-1.5, 1.5]) { put('wall', -4.5, 0, z, Math.PI / 2); put('wall', 4.5, 0, z, Math.PI / 2); }
      put('roof63', -3, 3, -3, Math.PI); put('roof63', 3, 3, -3, Math.PI); window._w = { x0, z0, y0 };`;
    await t.step('a thatch panel snaps into the gap between two others', `${wide} P.spawn(x0, z0 - 5); g.give('hammer'); g.useSlot(inv.slots.findIndex((s) => s?.id === 'hammer')); B.select('roof63'); B.rot = Math.PI; B.lastSnap = null;
      const res = []; for (const [cx, cy, tx, ty] of [[0.6, 6, 0, 4.2], [-0.5, 5, 0.3, 4.6], [1.2, 7, -0.4, 4.0]]) { AG.camera.position.set(x0 + cx, y0 + cy, z0 - 8); AG.camera.lookAt(x0 + tx, y0 + ty, z0 - 1.6); AG.camera.updateMatrixWorld(); AG.scene.updateMatrixWorld(true); B.lastSnap = null; const r = B.placeGhost(); res.push(r && !r.why && Math.abs(r.pos.x - x0) < 0.05 && Math.abs(r.pos.y - (y0 + 3)) < 0.05 && Math.abs(r.pos.z - (z0 - 3)) < 0.05 ? 'ok' : r ? [r.pos.x - x0, r.pos.y - y0, r.pos.z - z0].map((v) => v.toFixed(2)).join(',') + ' ' + r.why : 'no ghost'); }
      return res.every((x) => x === 'ok') || res.join(' | ');`);
    // playtest (15 Oct): beside a floor laid at an angle, the next tile was refused as "Already built here": the check used
    // boxes squared to north and south, and a turned floor's box reaches into the tile next to it
    const turned = `AG.S.freeBuild = true; for (const q of [...B.placed]) B.remove(q, false); const r = 30 * Math.PI / 180, x0 = window._h.x0 + 60, z0 = window._h.z0, y0 = AG.heightAt(x0, z0) + 0.03; P.spawn(x0 - 4, z0);
      const at = (dx, dz, dy = 0) => new V(x0 + dx * Math.cos(r) + dz * Math.sin(r), y0 + dy, z0 - dx * Math.sin(r) + dz * Math.cos(r)); B.place('floor', at(0, 0), r);`;
    await t.step('beside a floor laid at 30°, a tile fits on every side', `${turned} const bad = [[3, 0], [-3, 0], [0, 3], [0, -3]].map(([a, c]) => B.invalid(B.piece('floor'), at(a, c), r, true, {})).filter(Boolean); return bad.length === 0 || bad.join(', ');`);
    await t.step('…but not on the same spot, or half over it', `${turned} const why = [[0, 0], [1.5, 0], [0, -1.2]].map(([a, c]) => B.invalid(B.piece('floor'), at(a, c), r, true, {})); return why.every((w) => w === 'Already built here') || why.join(', ');`);
    await t.step('walls at 30°: side by side is fine, crossing one is refused', `${turned} B.place('wall', at(-1.5, -1.5), r); const ok = B.invalid(B.piece('wall'), at(1.5, -1.5), r, true, {}), cross = B.invalid(B.piece('wall'), at(-1.5, -1.5), r + Math.PI / 2, true, {}); return (ok === null && cross === 'Something is in the way') || 'beside: ' + ok + ', crossing: ' + cross;`);
    await t.step('aiming beside a floor laid at 30°, the ghost snaps there and is allowed', `${turned} g.give('hammer'); g.useSlot(inv.slots.findIndex((s) => s?.id === 'hammer')); B.select('floor'); B.rot = r; B.lastSnap = null; const want = at(3, 0);
      AG.camera.position.set(x0 - 4, y0 + 4, z0 - 3); AG.camera.lookAt(want.x, want.y, want.z); AG.camera.updateMatrixWorld(); AG.scene.updateMatrixWorld(true); const g2 = B.placeGhost();
      return (g2 && !g2.why && g2.pos.distanceTo(want) < 0.05) || (g2 ? g2.why + ' at ' + g2.pos.distanceTo(want).toFixed(2) + ' m from the spot beside' : 'no ghost');`);
    // playtest (15 Oct): a roof panel aimed at the top of a wall kept going down onto the floor instead
    const walls = `AG.S.freeBuild = true; for (const q of [...B.placed]) B.remove(q, false); const x0 = window._h.x0 + 90, z0 = window._h.z0, y0 = AG.heightAt(x0, z0) + 0.05;
      const put = (id, x, y, z, r = 0) => B.place(id, new V(x0 + x, y0 + y, z0 + z), r);
      for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) put('floor', x, 0, z);
      put('wall', -1.5, 0, -3); put('wall', 1.5, 0, -3); put('wall', -1.5, 0, 3); put('wall', 1.5, 0, 3); for (const z of [-1.5, 1.5]) { put('wall', -3, 0, z, Math.PI / 2); put('wall', 3, 0, z, Math.PI / 2); }
      g.give('hammer'); g.useSlot(inv.slots.findIndex((s) => s?.id === 'hammer')); B.select('roof63'); B.rot = Math.PI;
      const aim = (px, pz, cx, cy, cz, tx, ty, tz) => { P.spawn(x0 + px, z0 + pz); B.lastSnap = null; AG.camera.position.set(x0 + cx, y0 + cy, z0 + cz); AG.camera.lookAt(x0 + tx, y0 + ty, z0 + tz); AG.camera.updateMatrixWorld(); AG.scene.updateMatrixWorld(true); const r = B.placeGhost(); return r ? { y: r.pos.y - y0, z: r.pos.z - z0, x: r.pos.x - x0, why: r.why } : null; };
      const onTop = (r) => r && !r.why && Math.abs(r.y - 3) < 0.05 && Math.abs(r.z + 3) < 0.05 ? 'ok' : r ? 'at ' + [r.x, r.y, r.z].map((v) => v.toFixed(2)).join(',') + (r.why ? ' (' + r.why + ')' : '') : 'no ghost';`;
    await t.step('from outside, a roof panel aimed at the top of a wall goes on the wall', `${walls} const res = [[-0.4, 2.9], [0.6, 3.0], [1.2, 2.7], [-1.6, 3.1]].map(([tx, ty]) => onTop(aim(tx, -7, tx + 0.5, 3.6, -13, tx, ty, -3))); return res.every((x) => x === 'ok') || res.join(' | ');`);
    await t.step('from inside, a roof panel aimed at the top of a wall goes on the wall', `${walls} const res = [[-0.6, 2.95], [0.8, 3.0], [1.3, 2.8]].map(([tx, ty]) => onTop(aim(0, 1.5, 0.3, 2.4, 2.5, tx, ty, -3))); return res.every((x) => x === 'ok') || res.join(' | ');`);
    // gates (the reviewer, batch 9): a field gate and a pair of them in a fence row, the stockade's gate in a stockade row.
    // E at a gate opens it, both of a double gate together, every leaf swinging out to the same side, and an open gate
    // stops nobody; gates and furniture are kept in a save, a gate left open open again
    const gates = `AG.S.freeBuild = true; for (const q of [...B.placed]) B.remove(q, false); const x0 = window._h.x0 + 120, z0 = window._h.z0, y0 = AG.heightAt(x0, z0) + 0.03; P.spawn(x0, z0 - 4);
      for (const q of [...g.colliders.near(x0, z0, 16)]) if (q.ref?.cx !== undefined) { AG.veg.remove(q.ref.cx, q.ref.cz, q.ref.i); g.colliders.removeOne(q); }
      const put = (id, x, z, r = 0) => B.place(id, new V(x0 + x, y0, z0 + z), r), G = {};
      put('fence', -7, 0); G.one = put('gateL', -6, 0); put('fence', -3, 0); G.L = put('gateL', -2, 0); G.R = put('gateR', 2, 0); put('fence', 3, 0); put('stockade', 6, 0); G.S = put('stockadeGate', 10, 0); put('stockade', 14, 0); B.recompute();
      window._g = G; const side = (q, x) => q.inner.localToWorld(new V(x, 0.5, 0)).z - z0;   // (where a point along a leaf has swung to, across the row)
`;
    await t.step('gates: E opens a gate, both of a double gate together, each leaf out to the same side, and nobody is stopped by an open one', `${gates}
      const act = (x) => B.interactable(new V(x0 + x, y0, z0 - 1.4), new V(0, 0, 1)), one = act(-5), pair = act(-1), st = act(10); if (!one || !pair || !st) return 'no action at a gate';
      const sub = pair.sub; one.use(); pair.use(); st.use(); await sleep(1500);
      const S = G.S, lf = (i, x) => S.leaves[i].localToWorld(new V(x, 1, 0)).z - z0, sides = [side(G.one, 1.5), side(G.L, 1.5), side(G.R, -1.5), lf(0, 1.5), lf(1, -1.5)];
      const open = [G.one, G.L, G.R, S].every((q) => q.state.open), blocked = [G.one, G.L, G.R, S].filter((q) => [...g.colliders.near(q.pos.x, q.pos.z, 3)].some((c) => c.ref?.piece === q)).map((q) => q.id);
      return (sub === 'Double gate' && open && !blocked.length && (sides.every((z) => z > 1) || sides.every((z) => z < -1))) || JSON.stringify({ sub, open, blocked, sides: sides.map((z) => z.toFixed(2)) });`);
    await t.step('gates and furniture are kept in a save, a gate left open open again', `${gates} for (const k of ['L', 'S']) B.setDoor(G[k], true, true); const fl = B.place('floor', new V(x0, AG.heightAt(x0, z0 - 6) + 0.03, z0 - 6), 0); B.place('greekRug', fl.pos, 0); B.place('longTable', fl.pos.clone().setY(fl.pos.y + 0.03), 0); B.place('brazier', new V(x0 + 1.1, fl.pos.y, z0 - 7.1), 0);
      B.recompute(); const was = B.placed.map((q) => q.id + '@' + [q.pos.x - x0, q.pos.y - y0, q.pos.z - z0].map((v) => v.toFixed(2)) + (q.state.open ? ' open' : '')).sort().join(' '), saved = JSON.parse(JSON.stringify(B.toJSON()));
      for (const q of [...B.placed]) B.remove(q, false); B.load(saved); const now = B.placed.map((q) => q.id + '@' + [q.pos.x - x0, q.pos.y - y0, q.pos.z - z0].map((v) => v.toFixed(2)) + (q.state.open ? ' open' : '')).sort().join(' ');
      const S = B.placed.find((q) => q.id === 'stockadeGate'), weak = B.placed.filter((q) => q.support < 0.1).map((q) => q.id);
      return (was === now && !weak.length && Math.abs(S.leaves[0].rotation.y) > 1.4 && Math.abs(S.leaves[1].rotation.y) > 1.4) || JSON.stringify({ was, now, weak });`);
    // the review (Dec): what the hammer let through. Nothing on sacred ground (the bosses' arenas, the temple, Olympos's
    // altar, the caves) but in Free build, and nothing through the island's old walls; no wall through the hero or a beast;
    // no fire, bed or chest in the water, and a fire in it goes out; one door to a doorway; one roof panel to an eave,
    // whatever their pitches; furniture only on a level top facing up, never under a ceiling or on a roof's slope; nothing
    // taken down out of reach; no sleep with enemies about or a fight on; and a bed gone is no longer where you wake
    const rules = `AG.S.freeBuild = true; for (const q of [...B.placed]) B.remove(q, false); const { SITES } = await import('/src/world/sites.js'), { groundAt } = await import('/src/world/groundcut.js'), { waterAt } = await import('/src/world/river.js');
      const x0 = window._h.x0 + 60, z0 = window._h.z0 - 40, y0 = AG.heightAt(x0, z0) + 0.03; P.spawn(x0, z0 - 5); for (const q of [...g.colliders.near(x0, z0, 16)]) if (q.ref?.cx !== undefined) { AG.veg.remove(q.ref.cx, q.ref.cz, q.ref.i); g.colliders.removeOne(q); }
      const at = (x, y, z) => new V(x0 + x, y0 + y, z0 + z), put = (id, x, y, z, r = 0) => B.place(id, at(x, y, z), r), why = (id, pos, r = 0, a = {}, snapped = true) => B.invalid(B.piece(id), pos, r, snapped, a);
      const house = (up) => { for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) put('floor', x, 0, z); for (const [x, z, r] of [[-1.5, -3, 0], [1.5, -3, 0], [-1.5, 3, 0], [1.5, 3, 0], [-3, -1.5, 1], [-3, 1.5, 1], [3, -1.5, 1], [3, 1.5, 1]]) put('wall', x, 0, z, (r * Math.PI) / 2); if (up) for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) put('floor', x, 3, z); };`;
    await t.step('nothing is built on sacred ground (but in Free build), nor through the old walls of the farmhouse', `${rules}
      const out = []; for (const k of ['labyrinth', 'chimera', 'temple']) { const s = SITES[k], p = new V(s.x + 4, AG.heightAt(s.x + 4, s.z + 4), s.z + 4); P.spawn(s.x + 2, s.z + 2); AG.S.freeBuild = false; const w = why('wall', p); AG.S.freeBuild = true; const f = why('wall', p); if (!/Sacred ground/.test(w) || /Sacred ground/.test(f || '')) out.push(k + ': ' + w + ' / free: ' + f); }
      const H = SITES.house; P.spawn(H.x + 25, H.z); const c = await until(() => [...g.colliders.near(H.x, H.z, 30)].find((q) => q.ref?.site && q.wall), 20000); if (!c) return 'no wall at the farmhouse';
      P.spawn(c.x + 3, c.z + 3); const w = why('wall', new V(c.x, groundAt(c.x, c.z), c.z)); if (w !== 'Something is in the way') out.push('through the farmhouse wall: ' + w);
      P.spawn(x0, z0 - 5); return out.length === 0 || out.join('; ');`);
    await t.step("a wall can't go up through the hero, nor through a beast", `${rules}
      const me = why('wall', P.pos.clone(), 0.3); const c = g.creatures.spawn('hog', x0 + 4, z0 - 5, {}); await frames(2); const it = why('wall', c.pos.clone(), 0.3); g.creatures.remove(c); const away = why('wall', at(0, 0, 4));
      return (me === 'You are standing in the way' && /hog is in the way/.test(it) && !/in the way/.test(away || '')) || JSON.stringify({ me, it, away });`);
    await t.step("no campfire, bed or chest in the river's shallows, and a fire standing in water goes out", `${rules}
      let s = null; for (let r = 20; r < 400 && !s; r += 3) for (let a = 0; a < 6.28 && !s; a += 0.05) { const x = -286 + Math.cos(a) * r, z = -380 + Math.sin(a) * r, d = waterAt(x, z) - groundAt(x, z); if (d > 0.25 && d < 0.6) s = new V(x, groundAt(x, z), z); }
      if (!s) return 'no shallows found'; P.spawn(s.x + 2, s.z); const fire = why('campfire', s, 0, { terrain: true }), bed = why('bed', s, 0, { terrain: true }), chest = why('chest', s, 0, { terrain: true });
      const p = B.place('campfire', s, 0); p.state.lit = true; B.update(0.016); const out = !p.state.lit; B.remove(p, false);
      return (fire === 'A fire won\\'t burn in the water' && bed === 'Not in the water' && chest === 'Not in the water' && out) || JSON.stringify({ fire, bed, chest, out });`);
    await t.step("one door to a doorway: a second, ours or a pack's, is already built there", `${rules}
      const fr = put('doorframe', 0, 0, 0), hinge = at(-0.7, 0, 0); put('door', -0.7, 0, 0); const ours = why('door', at(0.7, 0, 0), Math.PI), same = why('door', hinge, 0), pack = B.piece('ag.door-03a') ? why('ag.door-03a', hinge, 0) : 'Already built here';
      return (ours === 'Already built here' && same === 'Already built here' && pack === 'Already built here') || JSON.stringify({ ours, same, pack, fr: !!fr });`);
    await t.step('one roof panel to an eave, whatever their pitches', `${rules}
      put('wall', 0, 0, 3); put('roof63', 0, 3, 3, 0); const low = why('roof615', at(0, 3, 3), 0), steep = why('roof65', at(0, 3, 3), 0), short = why('short63', at(0, 3, 3), 0);
      return (low === 'Already built here' && steep === 'Already built here' && short === 'Already built here') || JSON.stringify({ low, steep, short });`);
    await t.step("a chest aimed at a ceiling's underside or a roof's slope is refused; on the floor it goes", `${rules}
      house(true); const up = B.placed.find((q) => q.id === 'floor' && q.pos.y > y0 + 2); if (!up) return 'the upper floor fell';
      const T = up.def.tops[0], under = why('chest', at(-1.5, 3 + T.y - 0.25, -1.5), 0, { piece: up, n: new V(0, -1, 0), p: at(-1.5, 3 + T.y - 0.25, -1.5) }, false);
      const on = why('chest', at(-1.5, 3 + T.y, -1.5), 0, { piece: up, n: new V(0, 1, 0), p: at(-1.5, 3 + T.y, -1.5) }, false);
      const roof = put('roof63', 1.5, 3, -3, Math.PI), slope = why('chest', at(1.5, 4.5, -1.5), 0, { piece: roof, n: new V(0, 0.71, 0.7), p: at(1.5, 4.5, -1.5) }, false);
      g.give('hammer'); if (!g.equippedTool('build')) g.useSlot(inv.slots.findIndex((s) => s?.id === 'hammer')); B.select('chest'); P.spawn(x0 - 1.5, z0 - 1); AG.camera.position.copy(at(-1.5, 1.6, 0)); AG.camera.lookAt(at(-1.5, 3, -2)); AG.camera.updateMatrixWorld(); AG.scene.updateMatrixWorld(true);
      const r = B.placeGhost(); B.sel = null; AG.scene.remove(B.ghost); B.ghost = null;
      return (under === 'Place it on the ground or a floor' && on === null && slope === 'Place it on the ground or a floor' && r?.why === 'Place it on the ground or a floor') || JSON.stringify({ under, on, slope, aimed: r && [r.why, r.pos.y - y0] });`);
    await t.step("a wall 23 m off isn't taken down; within reach it is", `${rules}
      const I = (await import('/src/input.js')).input; g.give('hammer'); if (!g.equippedTool('build')) g.useSlot(inv.slots.findIndex((s) => s?.id === 'hammer')); B.sel = null; const w = put('wall', 0, 0, 0);
      const tryAt = (d) => { P.spawn(x0, z0 - d); AG.camera.position.copy(at(0, 1.8, -d - 2)); AG.camera.lookAt(at(0, 1.5, 0)); AG.camera.updateMatrixWorld(); AG.scene.updateMatrixWorld(true); I.clicks.push(1); B.update(0.016); I.clicks.length = 0; return !B.placed.includes(w); };
      const far = tryAt(23), near = tryAt(6); return (!far && near) || JSON.stringify({ far, near });`);
    await t.step('no sleep with a hostile beast about or a fight on; a bed taken down is no longer where you wake', `${rules}
      house(false); put('roof63', -1.5, 3, -3, Math.PI); put('roof63', 1.5, 3, -3, Math.PI); put('roof63', -1.5, 3, 3, 0); put('roof63', 1.5, 3, 3, 0);
      const bed = put('bed', -1.8, 0, -1.6, Math.PI / 2); AG.S.time = 0.8; P.stats.remove('wet'); P.spawn(x0 - 0.5, z0 - 1.6); let slept = 0; const was = g.acts.sleep; g.acts.sleep = () => { slept++; };
      try { const c = g.creatures.spawn('hog', x0 + 8, z0 + 6, { aware: true }); B.sleep(bed); const withHog = slept; g.creatures.remove(c);
        Object.defineProperty(g.trial, 'fighting', { get: () => true, configurable: true }); B.sleep(bed); const inFight = slept; delete g.trial.fighting;
        B.sleep(bed); const clear = slept; const set = !!AG.S.bed; B.remove(bed, true); const gone = AG.S.bed;
        return (withHog === 0 && inFight === 0 && clear === 1 && set && gone === null) || JSON.stringify({ withHog, inFight, clear, set, gone }); } finally { g.acts.sleep = was; }`);
    // the user, 26 Nov: walls empty from the inside, almost invisible from some angles (the kit's logs were open tubes, a
    // floor only its boards' tops: kit.js close, underside). Rays from every side at each one-sided model: the first face
    // a ray meets must face it, or the picture shows through to what lies behind
    const solid = await t.eval(`const { PIECES } = await import('/src/build/pieces.js'), T = AG.THREE; if (!(await until(() => PIECES.some((p) => p.meshes), 20000))) return { none: true };   // (no pack: the carved pieces, boxes)
      const rc = new T.Raycaster(), out = {}, o = new T.Vector3(), d = new T.Vector3(), e1 = new T.Vector3(), e2 = new T.Vector3(), M = new T.MeshBasicMaterial({ side: T.DoubleSide });
      for (const p of PIECES) if (['Walls', 'Floors', 'Roofs', 'Beams', 'Fences'].includes(p.cat)) (p.meshes || []).forEach((m, j) => { if (m.mat.side === T.DoubleSide) return;
        const mesh = new T.Mesh(m.geo, M); m.geo.computeBoundingSphere(); const { center: c, radius: R } = m.geo.boundingSphere; let hit = 0, back = 0;
        for (let k = 0; k < 40; k++) { const y = 1 - (2 * (k + 0.5)) / 40, rr = Math.sqrt(1 - y * y), a = k * 2.39996; d.set(rr * Math.cos(a), y, rr * Math.sin(a)); e1.set(0, 1, 0); if (Math.abs(d.y) > 0.9) e1.set(1, 0, 0); e1.cross(d).normalize(); e2.crossVectors(d, e1);
          for (let i = 0; i < 14; i++) for (let l = 0; l < 14; l++) { o.copy(c).addScaledVector(e1, (i / 13 - 0.5) * 2 * R).addScaledVector(e2, (l / 13 - 0.5) * 2 * R).addScaledVector(d, -2 * R); rc.set(o, d); const h = rc.intersectObject(mesh, false)[0]; if (h) { hit++; if (h.face.normal.dot(d) > 0) back++; } } }
        out[p.id + (j ? '+' + j : '')] = +((100 * back) / Math.max(hit, 1)).toFixed(1); });
      return out;`);
    t.metric('rays that see into a piece first (%)', solid);
    const holes = Object.entries(solid).filter(([k, v]) => k !== 'none' && v > 2.5);
    t.check('every wall, floor, roof end, beam and fence looks solid from every side (rays meet its outside first)', holes.length === 0, holes.map(([k, v]) => k + ' ' + v + '%').join(', '));
  },
};
