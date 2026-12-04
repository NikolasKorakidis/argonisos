// A house as a home, Valheim's way (build/home.js): comfort from the distinct kinds of furniture round where you rest,
// Rested for 8 minutes and a minute a level, resting only under a roof by a fire and out of the smoke; a fire's smoke
// filling a closed room and clearing where the roof is open; wood out in the rain wearing down to half its hit points
// (not under a roof, not stone, not roofing), kept through a save; the prompt over a piece telling its support.
export default {
  name: 'Comfort, smoke and weathering',
  async run(t) {
    // a closed house 6 × 6: floors, eight walls (a door frame and its door), a 6×3 panel up each side and both gable ends
    const HOUSE = `AG.S.freeBuild = true; P.stats.god = false;
      const x0 = 20, z0 = 10, y0 = AG.heightAt(x0, z0) + 0.05; P.spawn(x0, z0 + 1);
      for (const q of [...g.colliders.near(x0, z0, 14)]) if (q.ref?.cx !== undefined) { AG.veg.remove(q.ref.cx, q.ref.cz, q.ref.i); g.colliders.removeOne(q); }
      const at = (x, y, z) => new V(x0 + x, y0 + y, z0 + z), put = (id, x, y, z, r = 0) => { const p = B.place(id, at(x, y, z), r); if (!p) throw new Error('could not build ' + id); return p; };
      const build = () => { for (const q of [...B.placed]) B.remove(q, false); for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) put('floor', x, 0, z);
        put('wall', -1.5, 0, -3); put('wall', 1.5, 0, -3); put('wall', -3, 0, -1.5, Math.PI / 2); put('wall', -3, 0, 1.5, Math.PI / 2); put('wall', 3, 0, -1.5, Math.PI / 2); put('wall', 3, 0, 1.5, Math.PI / 2); put('wall', -1.5, 0, 3); put('doorframe', 1.5, 0, 3); put('door', 0.8, 0, 3);
        put('roof63', -1.5, 3, -3, Math.PI); put('roof63', 1.5, 3, -3, Math.PI); put('roof63', -1.5, 3, 3, 0); put('roof63', 1.5, 3, 3, 0); put('end63', -3, 3, 0, Math.PI / 2); put('end63', 3, 3, 0, Math.PI / 2); };
      const { comfortAt, restedFor, REST, SMOKE } = await import('/src/build/home.js'), H = B.home, S = P.stats;`;
    await t.step('the house stands, sheltered inside, and nothing in it yet', `${HOUSE} build(); window._hx = { x0, z0, y0 }; B.recompute({ full: true });
      const fell = 19 - B.placed.length; return (fell === 0 && B.sheltered(at(0, 0.3, 0)) && !B.sheltered(at(0, 0.3, 8))) || JSON.stringify({ placed: B.placed.length, inside: B.sheltered(at(0, 0.3, 0)) });`);
    await t.step('comfort: 1, one more under the roof, and the best piece of each kind (a second seat adds nothing)', `${HOUSE} const p = at(0, 0, 0), lv = [];
      lv.push(comfortAt(B, p, false), comfortAt(B, p, true));
      const fire = put('campfire', 0, 0, 0.6); lv.push(comfortAt(B, p, true));
      put('bed', -1.8, 0, -1.6, Math.PI / 2); lv.push(comfortAt(B, p, true));
      put('woodStool', 1.8, 0, -2.2); lv.push(comfortAt(B, p, true)); put('woodBench', 1.8, 0, 1.6); lv.push(comfortAt(B, p, true)); put('greekChair', -1.8, 0, 2.2); lv.push(comfortAt(B, p, true));
      put('longTable', 1.9, 0, -0.4); lv.push(comfortAt(B, p, true)); put('wovenRug', -0.6, 0, -1); lv.push(comfortAt(B, p, true));
      fire.state.lit = false; const out = comfortAt(B, p, true); fire.state.lit = true;
      const want = [1, 2, 3, 4, 5, 5, 6, 7, 8]; return (JSON.stringify(lv) === JSON.stringify(want) && out === 7) || 'levels ' + lv + ' (want ' + want + '), fire out ' + out;`);
    await t.step('resting by the fire under the roof: Resting with its comfort, then Rested for 8 minutes and a minute a level', `${HOUSE} P.spawn(x0 - 0.5, z0 - 1); P.pos.y = y0 + 0.05;
      for (const f of B.placed) if (f.def.fire) { f.state.smoke = 0; f.state.lit = true; f.state.fuel = 5; } S.remove('rested'); S.remove('smoked'); S.set('underRoof', true);
      H.rest(1); const resting = S.has('resting'), label = (await import('/src/player/stats.js')).CONDITIONS.resting.label(S);
      for (let i = 0; i < REST.wait; i++) { S.set('underRoof', true); H.rest(1); }
      const want = restedFor(S.comfort); return (resting && S.comfort === 8 && label === 'Comfort 8' && Math.abs(S.cond.rested - want) < 1.01 && want === 960) || JSON.stringify({ resting, comfort: S.comfort, label, rested: S.cond.rested, want });`);
    await t.step('no rest out under the sky by a fire, nor under a roof with no fire', `${HOUSE} S.remove('rested');
      const f = B.place('campfire', new V(x0, AG.heightAt(x0, z0 + 9), z0 + 9), 0); P.spawn(x0 + 1, z0 + 9); S.set('underRoof', false); for (let i = 0; i < 25; i++) H.rest(1); const open = S.has('rested') || S.has('resting'); B.remove(f, false);
      for (const q of B.placed) if (q.def.fire) q.state.lit = false; P.spawn(x0 - 0.5, z0 - 1); S.set('underRoof', true); for (let i = 0; i < 25; i++) { S.set('underRoof', true); H.rest(1); } const cold = S.has('rested');
      for (const q of B.placed) if (q.def.fire) q.state.lit = true; return (!open && !cold) || JSON.stringify({ open, cold });`);
    await t.step("a night in bed rests you as long as the bed's comfort allows", `${HOUSE} const bed = B.placed.find((q) => q.id === 'bed'); const t0 = H.restedAt(bed.pos); return (S.comfort >= 7 && t0 === restedFor(S.comfort)) || JSON.stringify({ comfort: S.comfort, t0 });`);
    await t.step('the smoke of a fire in the closed house fills it: it hurts, stops the rest, and is seen', `${HOUSE} const f = B.placed.find((q) => q.id === 'campfire'), { EMIT } = await import('/src/render/emit.js');
      const r = H.room(f); if (r.open) return 'the closed house lets the smoke out at ' + r.at; P.spawn(x0 - 0.5, z0 - 1); P.pos.y = y0 + 0.05; S.god = true; const born = EMIT.born;
      for (let i = 0; i < 2 * SMOKE.fill + 10; i++) H.smoke(0.5); S.god = false; const k = f.state.smoke, smoked = S.has('smoked'), hp0 = S.health; H.smoke(1); const hurt = hp0 - S.health;
      S.set('underRoof', true); S.remove('resting'); H.rest(1); const rest = S.has('resting');
      return (k > 0.99 && smoked && hurt > 0.9 && !rest && EMIT.born - born > 100 && r.cells.length >= 25) || JSON.stringify({ k, smoked, hurt, rest, puffs: EMIT.born - born, cells: r.cells.length });`);
    await t.step('a gap in the roof lets it out: the room opens and the smoke clears', `${HOUSE} const f = B.placed.find((q) => q.id === 'campfire');
      for (const q of B.placed.filter((q) => q.id === 'roof63' && q.pos.x > window._hx.x0)) B.remove(q, false); B.recompute();
      const r = H.room(f); for (let i = 0; i < 2 * SMOKE.clear + 4; i++) H.smoke(0.5); H.smoke(0.1);
      return (r.open && f.state.smoke < 0.01 && !S.has('smoked')) || JSON.stringify({ open: r.open, smoke: f.state.smoke, smoked: S.has('smoked') });`);
    await t.step('a fire under the sky makes no smoke; nor does one out under a lean-to whose high side is open', `${HOUSE} for (const q of [...B.placed]) B.remove(q, false); const x1 = window._hx.x0 + 30, z1 = window._hx.z0, y1 = AG.heightAt(x1, z1) + 0.05;
      for (const q of [...g.colliders.near(x1, z1, 10)]) if (q.ref?.cx !== undefined) { AG.veg.remove(q.ref.cx, q.ref.cz, q.ref.i); g.colliders.removeOne(q); }
      const f = B.place('campfire', new V(x1, y1, z1 + 1.5), 0); const sky = H.room(f).open;
      for (const x of [-1.5, 1.5]) { B.place('wall', new V(x1 + x, y1, z1), 0); B.place('roof63', new V(x1 + x, y1 + 3, z1), Math.PI); } B.recompute();
      const lean = H.room(f); return (sky && lean.open) || JSON.stringify({ sky, lean });`);
    await t.step('wood out in the rain wears down to half; under a roof, stone and roofing it does not; the hit points are kept in a save', `${HOUSE} build(); B.recompute({ full: true }); const x1 = x0 + 12, z1 = z0;
      for (const q of [...g.colliders.near(x1, z1, 8)]) if (q.ref?.cx !== undefined) { AG.veg.remove(q.ref.cx, q.ref.cz, q.ref.i); g.colliders.removeOne(q); }
      const out = B.place('wall', new V(x1, AG.heightAt(x1, z1), z1), 0), stone = B.place('ag.wall-04-3x3-a', new V(x1 + 4, AG.heightAt(x1 + 4, z1), z1), 0), inside = B.placed.find((q) => q.id === 'wall' && Math.abs(q.pos.z - (z0 - 3)) < 0.1), roof = B.placed.find((q) => q.id === 'roof63');
      if (!stone) return 'no cobble wall'; const rain = g.weatherRain; g.weatherRain = () => 1; for (let i = 0; i < 400; i++) { H.wearT = 0; H.wear(1); } const half = out.hp; for (let i = 0; i < 400; i++) { H.wearT = 0; H.wear(1); } g.weatherRain = () => 0; const end = out.hp; H.wearT = 0; H.wear(1); g.weatherRain = rain;
      const k = (p) => p.hp / p.def.hp, saved = JSON.parse(JSON.stringify(B.toJSON())); for (const q of [...B.placed]) B.remove(q, false); B.load(saved); const back = B.placed.find((q) => q.uid === out.uid);
      const r = { half: half / out.def.hp, end: k(out), inside: k(inside), stone: k(stone), roof: k(roof), back: back && k(back) };
      return (r.half > 0.6 && r.half < 0.75 && Math.abs(r.end - 0.5) < 1e-6 && r.inside === 1 && r.stone === 1 && r.roof === 1 && Math.abs(r.back - 0.5) < 1e-6) || JSON.stringify(r);`);
    await t.step('aimed at a piece with the hammer, the prompt tells its hit points and its support', `const { x0, z0, y0 } = window._hx; g.give('hammer'); if (!g.equippedTool('build')) g.useSlot(inv.slots.findIndex((s) => s?.id === 'hammer')); B.sel = null; P.spawn(x0 - 0.5, z0 - 0.5);
      AG.camera.position.set(x0 - 0.5, y0 + 1.7, z0 - 0.5); AG.camera.lookAt(x0 - 1.5, y0 + 1.5, z0 - 3); AG.camera.updateMatrixWorld(); AG.scene.updateMatrixWorld(true); B.update(0.016);
      const el = document.getElementById('prompt'), txt = el.textContent; return (/Remove Wooden Wall/.test(txt) && /\\d+ \\/ 800/.test(txt) && /(support \\d+%|on the ground)/.test(txt)) || txt;`);
    // ---- the looks (Dec): shingle roof tops, gable ends for 6, 9 and 12 m at every pitch, the awning as RPGPP made it, the
    // door into its frame with no light round it, a beam over RPGPP's door walls as high as their doorway
    const GAP = `AG.S.freeBuild = true; for (const q of [...B.placed]) B.remove(q, false); B.setFree(false); await until(() => B.packOn, 20000);
      const { PIECE } = await import('/src/build/pieces.js'), { loadPackLook } = await import('/src/build/kit.js'); await loadPackLook(PIECE['ag.roof-01a-6x3x3-half']);
      const x1 = window._hx.x0 + 40, z1 = window._hx.z0, y1 = AG.heightAt(x1, z1) + 1; P.spawn(x1 + 2, z1 + 2);
      const slopes = (pan, gap) => { for (const q of [...B.placed]) B.remove(q, false); for (const x of [-1.5, 1.5]) { B.place(pan, new V(x1 + x, y1 + 3, z1 + gap / 2 + 3), 0, { defer: true }); B.place(pan, new V(x1 + x, y1 + 3, z1 - gap / 2 - 3), Math.PI, { defer: true }); } };
      const aimTop = (id) => { B.select(id); B.rot = 0; B.lastSnap = null; AG.camera.position.set(x1 + 0.4, y1 + 3.5, z1 + 0.6); AG.camera.lookAt(x1, y1 + 6.5, z1 + 0.2); AG.camera.updateMatrixWorld(); AG.scene.updateMatrixWorld(true); const r = B.placeGhost(); B.sel = null; AG.scene.remove(B.ghost); B.ghost = null; return r; };`;
    await t.step('a roof top aimed into the gap between shingle slopes is a shingle one, between thatch a thatch one, whichever is held', `${GAP} const out = [];
      for (const [pan, held, want] of [['roof63', 'top63', 'top63'], ['ag.roof-01a-6x3x3-half', 'top63', 'topSh63'], ['ag.roof-01a-6x3x3-half', 'topSh63', 'topSh63'], ['roof63', 'topSh63', 'top63'], ['ag.roof-01a-6x3x3-half', 'roof63', 'topSh63']]) { slopes(pan, 3); const r = aimTop(held); if (r?.def?.id !== want || r.why) out.push(pan + ' holding ' + held + ': ' + (r ? r.def?.id + ' ' + (r.why || '') : 'no ghost')); }
      for (const q of [...B.placed]) B.remove(q, false); return !out.length || out.join(' | ');`);
    await t.step('placed freely (Q), a roof top still takes the width of the gap it is aimed into', `${GAP} const out = [];
      for (const gap of [1.5, 4.5, 7.5]) { slopes('roof63', gap); B.setFree(true); const r = aimTop('top63'); B.setFree(false); if (Math.abs((r?.def?.peak ?? 0) - gap) > 0.01) out.push(gap + ' m: ' + (r?.def?.peak ?? 'no ghost')); }
      for (const q of [...B.placed]) B.remove(q, false); return !out.length || out.join(' | ');`);
    await t.step('every pitch has gable ends 6, 9 and 12 m across, each its pitch, drawn as wide and as high as it is', `const { PIECE } = await import('/src/build/pieces.js'), T = AG.THREE, bad = [];
      await until(() => PIECE.end63x12.meshes, 30000);
      for (const [k, own, pitch] of [['63', 6, Math.atan2(3, 3)], ['65', 6, Math.atan2(5, 3)], ['94', 9, Math.atan2(4, 4.5)], ['615', 6, Math.atan2(1.5, 3)]]) for (const s of [6, 9, 12]) {
        const id = s === own ? 'end' + k : s === 9 ? 'end' + k + 'w' : 'end' + k + 'x' + s, d = PIECE[id]; if (!d) { bad.push(id + ' missing'); continue; }
        const rise = Math.max(...d.snaps.map((q) => q[1])), span = Math.max(...d.snaps.map((q) => q[0])) * 2, b = new T.Box3(); for (const m of d.meshes || []) { m.geo.computeBoundingBox(); b.union(m.geo.boundingBox); }
        if (Math.abs(span - s) > 0.01 || Math.abs(rise - (s / 2) * Math.tan(pitch)) > 0.01) bad.push(id + ' snaps ' + span + '×' + rise.toFixed(2));
        if (!d.meshes || b.max.x - b.min.x < s - 0.05 || b.max.x - b.min.x > s * 1.35 + 0.2 || b.max.y < rise - 0.1 || b.max.y > rise * 1.25 + 0.3) bad.push(id + ' drawn ' + (b.max.x - b.min.x).toFixed(2) + ' × ' + b.max.y.toFixed(2) + ' for ' + s + ' × ' + rise.toFixed(2)); }
      return !bad.length || bad.join(' | ');`);
    await t.step('the awning is drawn as RPGPP made it (2.8 m from its top to its braces\' feet, 2.35 out), its top edge at its snap points', `const { PIECE } = await import('/src/build/pieces.js'), T = AG.THREE; await until(() => PIECE.awning.meshes, 30000);
      const b = new T.Box3(); for (const m of PIECE.awning.meshes) { m.geo.computeBoundingBox(); b.union(m.geo.boundingBox); } const e = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z];
      return (Math.abs(e[0] - 3) < 0.02 && Math.abs(e[1] - 2.82) < 0.05 && Math.abs(e[2] - 2.35) < 0.05 && Math.abs(b.max.y - 0.55) < 0.02 && Math.abs(b.min.z + 1.54) < 0.02) || JSON.stringify({ e, top: b.max.y, back: b.min.z });`);
    await t.step('the door reaches into its frame all round: no light between them', `const { PIECE } = await import('/src/build/pieces.js'), T = AG.THREE; await until(() => PIECE.door.meshes && PIECE.doorframe.meshes, 30000);
      const fr = new T.Mesh(PIECE.doorframe.meshes[0].geo, new T.MeshBasicMaterial({ side: T.DoubleSide })), dr = new T.Group(); for (const m of PIECE.door.meshes) dr.add(new T.Mesh(m.geo, new T.MeshBasicMaterial({ side: T.DoubleSide }))); dr.position.x = PIECE.door.door.hinge; dr.updateMatrixWorld(true); fr.updateMatrixWorld(true);
      const rc = new T.Raycaster(), leak = [];   // (rays straight through the doorway, front to back, round its edge just inside the frame: each meets the door or the frame)
      for (let y = 0.05; y < 2.9; y += 0.05) for (let x = -1.0; x <= 1.0; x += 0.02) { rc.set(new T.Vector3(x, y, 1), new T.Vector3(0, 0, -1)); if (!rc.intersectObject(fr, false).length && !rc.intersectObjects(dr.children, false).length) leak.push(x.toFixed(2) + ',' + y.toFixed(2)); }
      return !leak.length || leak.length + ' rays through, at ' + leak.slice(0, 6).join(' ');`);
    await t.step("RPGPP's door walls as high as their doorway have a beam over it, and a solid there", `const { PIECES } = await import('/src/build/pieces.js'), { loadPackLook } = await import('/src/build/kit.js'), T = AG.THREE, bad = [];
      const list = PIECES.filter((d) => d.pack?.tpl === 'wall' && d.frame && d.id.startsWith('ag.') && !d.trial); let n = 0;
      for (const d of list) { await loadPackLook(d); const full = d.snaps.some((q) => q[1] > 3.5) ? 4 : 3; if (!d.lintel) continue; n++;
        const top = d.solids.find((q) => q[1] > d.frame.oh); const has = (d.meshes || []).some((m) => { m.geo.computeBoundingBox(); const b = m.geo.boundingBox; return b.min.y > full - 0.4 && b.max.x - b.min.x > d.frame.ow; });
        if (!top || !has) bad.push(d.name + (top ? '' : ' no solid') + (has ? '' : ' no beam drawn')); }
      return (n >= 10 && !bad.length) || n + ' with a beam; ' + bad.slice(0, 5).join(' | ');`);
  },
};
