// The workbench's reach, Valheim's way (the reviewer's batch 8): before any bench the hammer offers only the bench, the
// campfire and the cooking stand; every building piece is learned once a bench is built and goes up only within 20 m of
// one, as taking it down and mending it do; Free build asks for none. And RPGPP's pieces, learned with the bench like our
// own, in our own tabs, with costs of their kind and size, built where a player aims and standing.
const FLAT = `const flat = (x0, z0) => { for (let r = 0; r < 400; r += 7) for (let a = 0; a < 6.28; a += 0.5) { const x = x0 + r * Math.cos(a), z = z0 + r * Math.sin(a), h = AG.heightAt(x, z); let ok = h > 2; for (const [u, v] of [[-24, -24], [24, -24], [-24, 24], [24, 24], [0, 0], [24, 0], [-24, 0]]) if (Math.abs(AG.heightAt(x + u, z + v) - h) > 1.2) ok = false; if (ok) return { x, z, y: h }; } return null; };
  const clearAround = (x, z, r) => { for (const q of [...g.colliders.near(x, z, r)]) if (q.ref?.cx !== undefined) { AG.veg.remove(q.ref.cx, q.ref.cz, q.ref.i); g.colliders.removeOne(q); } };`;
// (a spot east of the bench, d metres out, on the ground; the hero a few metres short of it, so it's within reach)
const AT = `const H = window._W, at = (d, dz = 0) => new V(H.x + d, AG.heightAt(H.x + d, H.z + dz), H.z + dz), near = (d, dz = 0) => P.spawn(H.x + d - 4, H.z + dz + 2);
  const I = (await import('/src/input.js')).input, { PIECES, BENCH_R } = await import('/src/build/pieces.js');`;
// (a piece placed as a player places it: picked, the camera aimed at the ground at d, one click)
const CLICK = `const build = (id, d, dz = 0) => { const q = at(d, dz); near(d, dz); B.select(id); B.rot = 0; B.lastSnap = null; AG.camera.position.set(q.x - 5, q.y + 3, q.z + 0.3); AG.camera.lookAt(q); AG.camera.updateMatrixWorld(); AG.scene.updateMatrixWorld(true);
    const r = B.placeGhost(), before = new Set(B.placed); if (r?.why) { B.sel = null; AG.scene.remove(B.ghost); B.ghost = null; return [null, r.why]; } I.clicks.push(0); B.update(0.016); I.clicks.length = 0; B.sel = null; if (B.ghost) AG.scene.remove(B.ghost); B.ghost = null; const p = B.placed.find((x) => !before.has(x)); return [p, p ? null : 'the click placed nothing']; };`;

export default {
  name: 'Workbench',
  async run(t) {
    await t.step('find open ground, hammer in hand', `${FLAT} const f = flat(40, -60); if (!f) return 'no flat ground'; clearAround(f.x, f.z, 32); window._W = f; P.spawn(f.x - 4, f.z + 2);
      AG.S.freeBuild = false; g.give('hammer'); if (!g.equippedTool('build')) g.useSlot(inv.slots.findIndex((s) => s?.id === 'hammer' && !s.worn)); g.give('wood', 200); g.give('rope', 100); g.give('stone', 100); return !!g.equippedTool('build') || 'no hammer';`);
    await t.step('before any bench: only the bench, the campfire and the cooking stand are offered, and a wall is refused', `${AT} for (const q of [...B.placed]) B.remove(q, false); inv.seen.delete('@workbench'); C.known.clear(); C.discover(true);
      const ids = g.buildMenu.pieces().map((p) => p.id), why = B.invalid(B.piece('wall'), at(3), 0, true, { terrain: true });
      return (['workbench', 'campfire', 'cookingStand'].every((k) => ids.includes(k)) && !ids.includes('wall') && !ids.some((k) => k.startsWith('ag.')) && why === 'Needs a workbench within ' + BENCH_R + ' m') || JSON.stringify({ ids, why });`);
    await t.step("a workbench needs none, and once built the building pieces are learned, told of in one line by kind", `${AT} ${CLICK} await until(() => !C.news?.length, 2000); /* (what the first step's things taught, still waiting its quarter second, told first: it was counted in with the bench's line) */ const said = [], t0 = g.hud.toast; g.hud.toast = (m, c) => { said.push(m); t0.call(g.hud, m, c); };
      const [wb, why] = build('workbench', 0); await sleep(500); g.hud.toast = t0; if (!wb) return 'the bench: ' + why; window._wb = wb; const line = said.filter((m) => /workbench opens building: walls, .* and more/.test(m)).length, named = said.filter((m) => /Wall 3×3|Log Wall/.test(m) && !/LMB/.test(m)).length;
      return (C.known.has('b:wall') && C.known.has('b:floor') && C.known.has('b:chest') && g.buildMenu.pieces().some((p) => p.id === 'wall') && line === 1 && !named) || JSON.stringify({ said, wall: C.known.has('b:wall') });`);
    await t.step('with the bench, a wall 19 m off goes up where you aim; one 21 m off is refused, and a floor too', `${AT} ${CLICK} const [w, why] = build('wall', 19); if (!w) return '19 m: ' + why; B.recompute(); if (w.support < 0.99) return 'the wall is not on the ground: ' + w.support;
      const [w2, why2] = build('wall', 0, -21), hints = [...document.querySelectorAll('#toasts .toast')].filter((e) => /^Wooden Wall 3×3: /.test(e.textContent)).length; near(21, 4); const far = B.invalid(B.piece('floor'), at(21, 4), 0, true, { terrain: true }); return (!w2 && why2 === 'Needs a workbench within 20 m' && far === why2 && w.pos.distanceTo(window._wb.pos) < 20 && hints === 1) || JSON.stringify({ placed: !!w2, why2, far, hints });`);
    await t.step('(the ring, from inside it)', `${AT} P.spawn(H.x + 14, H.z + 3); P.yaw = Math.PI / 2; P.camYaw = -Math.PI / 2 - 0.35; P.camPitch = -0.32; P.camDist = 6; await sleep(3600); return B.rings.size === 1 || 'no ring';`);
    await t.shot('ring');
    await t.step("the hammer shows the bench's reach as a ring of markers 20 m round it, and only with the hammer out", `${AT} near(0); B.update(0.016); const m = B.rings.get(window._wb); if (!m) return 'no ring'; m.geometry.computeBoundingSphere(); const s = m.geometry.boundingSphere;
      const round = Math.hypot(s.center.x - window._wb.pos.x, s.center.z - window._wb.pos.z) < 0.5 && Math.abs(s.radius - BENCH_R) < 1.5;
      const slot = inv.slots.findIndex((x) => x?.id === 'hammer'); g.useSlot(slot); B.update(0.016); const off = B.rings.size; g.useSlot(slot); B.update(0.016); return (round && off === 0 && B.rings.size === 1) || JSON.stringify({ round, r: s.radius, off, on: B.rings.size });`);
    await t.step('taking a piece down and mending it need the bench in reach too', `${AT} const w = B.placed.find((q) => q.id === 'wall'), wb = window._wb; near(19); B.arm = null;
      const press = () => { I.clicks.push(1); B.takeDown(w, 0.016); I.clicks.length = 0; };
      B.remove(wb, false); B.recompute(); const reach = B.inReach(w.def, w.pos); press(); const kept = !w.gone;
      window._wb = B.place('workbench', at(0), 0); B.arm = null; press(); return (!reach && kept && w.gone) || JSON.stringify({ reach, kept, gone: w.gone });`);
    await t.step('Free build asks for no bench', `${FLAT} ${AT} clearAround(H.x + 28, H.z, 8); near(28); AG.S.freeBuild = true; const a = B.invalid(B.piece('wall'), at(28), 0, true, { terrain: true }), menu = g.buildMenu.noBench(B.piece('wall')); AG.S.freeBuild = false; const b = B.invalid(B.piece('wall'), at(28), 0, true, { terrain: true });
      return (a === null && !menu && b === 'Needs a workbench within 20 m') || JSON.stringify({ a, b, menu });`);

    // ---- RPGPP's pieces in normal play
    await t.step("every RPGPP piece but its light and doubled ones is learned with the bench, in our own tabs; Vikings' and Ancient Empire's stay on trial", `${AT} if (!await until(() => B.packOn, 20000)) return 'no RPGPP models here';
      C.discover(true); const ag = PIECES.filter((p) => p.id.startsWith('ag.') && !p.trial), known = ag.filter((p) => C.known.has('b:' + p.id)).length, trial = PIECES.filter((p) => p.trial && C.known.has('b:' + p.id)).length;
      const tabs = new Set(ag.map((p) => p.cat)), menu = g.buildMenu.cats(), stray = [...tabs].filter((c) => !menu.includes(c));
      return (ag.length > 750 && known === ag.length && !trial && !stray.length && !g.buildMenu.cats().some((c) => c.includes(' · '))) || JSON.stringify({ n: ag.length, known, trial, stray });`);
    await t.step('their costs go by kind and size, as our own pieces do (a 3×3 wall as ours, stone in stone, a roof panel cheaper than a wall)', `${AT} const c = (id) => JSON.stringify(B.piece(id).mats), bad = [];
      for (const p of PIECES.filter((q) => q.id.startsWith('ag.') && !q.trial)) { const m = Object.entries(p.mats); if (!m.length || !m.every(([k, n]) => ['wood', 'rope', 'stone'].includes(k) && n >= 1 && n <= 40) || !(p.hp >= 50)) bad.push(p.id + ' ' + JSON.stringify(p.mats) + ' ' + p.hp); }
      const wall = c('ag.wall-01-3x3-a'), half = B.piece('ag.wall-01-1-5x3-a').mats.wood, stone = B.piece('ag.wall-03-3x3-a').mats, roof = B.piece('ag.roof-02b-6x3x3-half').mats.wood;
      return (!bad.length && wall === c('wall') && half === 2 && stone.stone >= 4 && !stone.wood && roof < 4 && B.piece('ag.wall-03-3x3-a').hp > B.piece('ag.wall-01-3x3-a').hp) || JSON.stringify({ bad: bad.slice(0, 4), wall, half, stone, roof });`);
    await t.step('with the bench, RPGPP floors, a wall on their edge and a stone wall go up where you aim, cost what they say, and stand', `${AT} ${CLICK} near(6); const w0 = inv.count('wood'), s0 = inv.count('stone');
      const [f, wf] = build('ag.floor-01a-3x3', 6); if (!f) return 'floor: ' + wf; const [f2, wf2] = build('ag.floor-01a-3x3', 9); if (!f2) return 'second floor: ' + wf2;
      const [w, ww] = build('ag.wall-01-3x3-a', 6, 1.3); if (!w) return 'wall: ' + ww; const [s, ws] = build('ag.wall-03-3x3-a', 12, -4); if (!s) return 'stone wall: ' + ws;
      const wood = 2 * B.piece('ag.floor-01a-3x3').mats.wood + B.piece('ag.wall-01-3x3-a').mats.wood; B.recompute(); await until(() => [f, w, s].every((p) => p.def.meshes), 20000); [f, f2, w, s].forEach((p) => B.dress(p));
      return ([f, f2, w, s].every((p) => !p.gone && p.support >= 0.1) && w0 - inv.count('wood') === wood && s0 - inv.count('stone') === B.piece('ag.wall-03-3x3-a').mats.stone) || JSON.stringify({ wood: w0 - inv.count('wood'), want: wood, stone: s0 - inv.count('stone'), sup: [f, f2, w, s].map((p) => p.support) });`);
    await t.step("the hammer's menu keeps its tabs on the panel, RPGPP's pieces after our own, each tile with a picture of the piece itself", `${AT} near(6); g.buildMenu.toggle(true); g.buildMenu.cat = 'Walls'; g.buildMenu.draw(); await frames(2);
      const shown = () => [...document.querySelectorAll('#buildMenu .bmtile[data-id]')].filter((e) => { const r = e.getBoundingClientRect(), q = document.querySelector('#buildMenu .bmgrid').getBoundingClientRect(); return r.bottom > q.top && r.top < q.bottom; });
      const drawn = await until(() => shown().every((e) => e.querySelector('img.th')?.complete), 30000); if (!drawn) return 'pictures missing: ' + shown().filter((e) => !e.querySelector('img.th')).map((e) => e.dataset.id).join(', ');
      const nav = document.querySelector('#buildMenu nav').getBoundingClientRect(), pnl = document.querySelector('#buildMenu > .pnl').getBoundingClientRect(), tiles = [...document.querySelectorAll('#buildMenu .bmtile[data-id]')].map((e) => e.dataset.id);
      return (nav.right <= pnl.right + 1 && tiles[0] === 'wall' && tiles.some((k) => k.startsWith('ag.')) && tiles.findIndex((k) => k.startsWith('ag.')) > tiles.indexOf('door')) || JSON.stringify({ nav: nav.right, pnl: pnl.right, first: tiles.slice(0, 3) });`);
    await t.shot('menu');
    await t.step('(further down, RPGPP\'s walls, all drawn too)', `const grid = document.querySelector('#buildMenu .bmgrid'); grid.scrollTop = 900; await frames(3); const ok = await until(() => [...grid.querySelectorAll('.bmtile[data-id]')].filter((e) => { const r = e.getBoundingClientRect(), q = grid.getBoundingClientRect(); return r.bottom > q.top + 4 && r.top < q.bottom - 4; }).every((e) => e.querySelector('img.th')?.complete), 30000); return ok || 'not drawn';`);
    await t.shot('menu-rpgpp');
    await t.step('(the Stone tab)', `g.buildMenu.cat = 'Stone'; g.buildMenu.draw(); const grid = document.querySelector('#buildMenu .bmgrid'); const ok = await until(() => [...grid.querySelectorAll('.bmtile[data-id]')].slice(0, 18).every((e) => e.querySelector('img.th')?.complete), 30000); return ok || 'not drawn';`);
    await t.shot('menu-stone');
    await t.eval(`g.buildMenu.toggle(false); return true;`);
    await t.step('look at them', `${AT} P.spawn(H.x + 8, H.z - 9); P.yaw = 0; P.camYaw = Math.PI; P.camPitch = -0.3; P.camDist = 9; await frames(40); return true;`);
    await t.shot('rpgpp');

    // ---- furniture (the reviewer, batch 9: "20 furniture pieces, for sure"), from the packs, in normal play
    await t.step("twenty-odd pieces of furniture from the packs, in the Furniture tab, learned with the bench once you've held what they're made of", `${AT} const furn = PIECES.filter((p) => p.furn); g.give('fiber', 60); g.give('leather', 10); g.give('resin', 10); C.discover(true);
      const known = furn.filter((p) => C.known.has('b:' + p.id)).length, tab = g.buildMenu.pieces().filter((p) => p.cat === 'Furniture').length, bad = furn.filter((p) => !p.pack || p.needs !== 'workbench' || !p.equip || p.trial).map((p) => p.id);
      return (furn.length >= 20 && known === furn.length && tab >= furn.length + 3 && !bad.length) || JSON.stringify({ n: furn.length, known, tab, bad });`);
    await t.step('furniture goes where you aim on a floor, squared with it, a table on a rug and a jar on the table; it costs what it says and stands', `${AT} near(6); const I2 = I, fl = B.place('floor', at(6, 8).setY(AG.heightAt(H.x + 6, H.z + 8) + 0.2), 0.5); B.recompute(); const c = Math.cos(0.5), s = Math.sin(0.5);
      const aimAt = (id, lx, lz, y) => { const q = new V(fl.pos.x + lx * c + lz * s, fl.pos.y + y, fl.pos.z - lx * s + lz * c); P.spawn(q.x - 2.5, q.z - 2.5); B.select(id); B.rot = 0.2; B.lastSnap = null; AG.camera.position.set(q.x - 2.4, q.y + 2.6, q.z - 2); AG.camera.lookAt(q); AG.camera.updateMatrixWorld(); AG.scene.updateMatrixWorld(true);
        const r = B.placeGhost(), before = new Set(B.placed); if (!r || r.why) { B.sel = null; AG.scene.remove(B.ghost); B.ghost = null; return [null, r ? r.why : 'no ghost']; } I2.clicks.push(0); B.update(0.016); I2.clicks.length = 0; B.sel = null; if (B.ghost) AG.scene.remove(B.ghost); B.ghost = null; return [B.placed.find((x) => !before.has(x)), null]; };
      const f0 = inv.count('fiber'), [rug, w1] = aimAt('greekRug', 0.2, 0.2, 0); if (!rug) return 'rug: ' + w1; const [tb, w2] = aimAt('longTable', 0.2, 0.2, 0.03); if (!tb) return 'table: ' + w2; const [jar, w3] = aimAt('amphora', 0.3, 0.5, 0.86); if (!jar) return 'amphora: ' + w3; const [br, w4] = aimAt('brazier', -1.2, -1.2, 0); if (!br) return 'brazier: ' + w4;
      B.recompute(); const sq = (p) => { const k = (p.rot - fl.rot) / (Math.PI / 8); return Math.abs(k - Math.round(k)) < 0.01; }, all = [rug, tb, jar, br];
      return (all.every(sq) && all.every((p) => p.support >= 0.1) && Math.abs(rug.pos.y - fl.pos.y) < 0.02 && Math.abs(tb.pos.y - fl.pos.y - 0.03) < 0.02 && Math.abs(jar.pos.y - tb.pos.y - 0.83) < 0.03 && f0 - inv.count('fiber') === 12 && br.state.lit) || JSON.stringify({ rot: all.map((p) => +(p.rot - fl.rot).toFixed(3)), y: all.map((p) => +(p.pos.y - fl.pos.y).toFixed(2)), sup: all.map((p) => p.support), fiber: f0 - inv.count('fiber') });`);
    await t.step('(their models in)', `${AT} const all = B.placed.filter((p) => p.def.furn); if (!await until(() => all.every((p) => p.def.meshes), 20000)) return 'not loaded: ' + all.filter((p) => !p.def.meshes).map((p) => p.id); all.forEach((p) => B.dress(p)); const fl = B.placed.find((p) => p.id === 'floor');
      P.spawn(fl.pos.x + 3, fl.pos.z + 3); P._cam = P.updateCamera; P.updateCamera = () => {}; AG.camera.position.set(fl.pos.x - 3.2, fl.pos.y + 2.6, fl.pos.z - 3.4); AG.camera.lookAt(fl.pos.x, fl.pos.y + 0.5, fl.pos.z); await frames(40); return true;`);   // (the camera held, looking at them)
    await t.shot('furniture', { hud: false });
    await t.eval(`P.updateCamera = P._cam; return true;`);
    await t.step("the Furniture tab, each tile with a picture of the piece", `${AT} near(6); g.buildMenu.toggle(true); g.buildMenu.cat = 'Furniture'; g.buildMenu.draw(); g.buildMenu.hover = 'couch'; g.buildMenu.drawInfo();
      const ok = await until(() => [...document.querySelectorAll('#buildMenu .bmtile[data-id]')].slice(0, 18).every((e) => e.querySelector('img.th')?.complete), 40000); return ok || 'pictures missing';`);
    await t.shot('menu-furniture');
    await t.eval(`g.buildMenu.toggle(false); return true;`);
    await t.eval(`for (const q of [...B.placed]) B.remove(q, false); B.recompute(); return true;`);
  },
};
