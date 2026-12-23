// Olympos: a massif of several summits, carved beforehand (tools/olympos.mjs), with three ways laid into it. The ways can be
// climbed (switchbacks at an even grade, the ledges, the crests and their rock steps, each jumped once), nothing stands in them, its
// faces can't be walked straight up, and the old altar on the top opens the whole map once, and remembers it in the save.
// The hero is driven along a way's line (gen.js PEAK.ways) as a player would go: W held, the camera turned towards the line a
// few metres ahead, Space where the ground ahead rises more than a stride can take.
const climb = (way, from, to, secs) =>   // (from and to: indices into the way, or expressions of R)
  `const G = await import('/src/world/gen.js'), R = G.PEAK.ways[${way}].pts, key = (type, code) => dispatchEvent(new KeyboardEvent(type, { code })), from = ${from}, end = ${to}, E = R[end], steps = G.PEAK.ways[${way}].steps.filter((q) => { let b = 0, bd = 1e9; R.forEach((p, i) => { const d = Math.hypot(p.x - q.x, p.z - q.z) + Math.abs(p.y - q.y); if (d < bd) { bd = d; b = i; } }); return b > from && b < end; }).length;
  AG.teleport(R[from].x, R[from].z); await until(() => AG.terrain.pending === 0, 20000); await sleep(1500); P.stats.stamina = P.stats.maxStamina;
  let i = from, jumps = 0, slid = 0, off = 0, t0 = performance.now(), lastI = i, lastT = t0; key('keydown', 'KeyW');
  return await new Promise((done) => { const iv = setInterval(() => {
    const p = P.pos; { let b = i, bd = 1e9; for (let j = i; j < Math.min(R.length, i + 12); j++) { const d = Math.hypot(R[j].x - p.x, R[j].z - p.z); if (d < bd) { bd = d; b = j; } } i = b; off = Math.max(off, bd); }
    let a = i + 1; while (a < end && Math.hypot(R[a].x - p.x, R[a].z - p.z) < 3) a++; const q = R[a], dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1; P.camYaw = Math.atan2(-dx, -dz);
    if (P.onGround && P.groundHere(p.x + dx / l * 1.1, p.z + dz / l * 1.1) - p.y > 1.15) { key('keydown', 'Space'); setTimeout(() => key('keyup', 'Space'), 60); jumps++; }
    if (P.sliding) slid++; const now = performance.now(); if (i !== lastI) { lastI = i; lastT = now; }
    const top = Math.hypot(p.x - E.x, p.z - E.z) < 3 && Math.abs(p.y - E.y) < 1.5;
    if (top || now - lastT > 12000 || now - t0 > ${secs * 1000}) { clearInterval(iv); key('keyup', 'KeyW'); done({ top, secs: Math.round((now - t0) / 1000), at: i, of: end, y: +p.y.toFixed(1), end: +E.y.toFixed(1), jumps, steps, slid, off: +off.toFixed(1) }); }
  }, 50); });`;

export default {
  name: 'Olympos',
  async run(t) {
    await t.eval(`AG.S.timeScale = 0; AG.S.time = 0.32; for (const c of [...g.creatures.list]) g.creatures.remove(c); g.owl.update = () => {}; g.frostproof = () => true; return true;`);   // (dressed for the heights: up there the cold freezes a hero without warm gear, game.js climate, and the climb is about the path)
    // the mountain: Mytikas the highest one can stand on, the Throne of Zeus (Stefani) over it, Skolio and Profitis Ilias at the ends
    // of the crest, and between each of them and the next the crest falls away, so each is a summit
    await t.step('it is a massif: Mytikas over 600 m, the Throne higher still, two more summits over 440, each standing clear of the next', `const G = await import('/src/world/gen.js'), W = G.PEAK.ways, end = (w) => W[w].pts.at(-1), T = G.PEAK.towers[0], h = [end(0).y, T.h, end(1).y, end(2).y];
      const dip = (a, b) => { let lo = 1e9; for (let f = 0; f <= 1; f += 0.01) lo = Math.min(lo, AG.heightAt(a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f)); return Math.min(AG.heightAt(a.x, a.z), AG.heightAt(b.x, b.z)) - lo; };
      const dips = [dip(end(0), T), dip(T, end(1)), dip(end(0), end(2))]; return (h[0] > 598 && h[1] > h[0] + 8 && h[2] > 480 && h[3] > 440 && dips[0] > 10 && dips[1] > 30 && dips[2] > 20) || JSON.stringify({ h, dips });`);
    await t.step('three ways are laid: from the foot of the steep ground to the top, and from it to the two other summits, each with rock steps', `const G = await import('/src/world/gen.js'), W = G.PEAK.ways, R = G.PEAK.route, s = g.SITES.peak, e = R.at(-1), on = (p) => Math.min(...R.map((q) => Math.hypot(q.x - p.x, q.z - p.z, q.y - p.y)));
      return (W.length === 3 && R === W[0].pts && R.length > 500 && R[0].y < 40 && !G.climbable(R[0].x, R[0].z) && Math.hypot(e.x - s.x, e.z - s.z) < 12 && Math.abs(e.y - s.y) < 1.5 && W.every((w) => w.steps.length >= 2) && on(W[1].pts[0]) < 1.5 && on(W[2].pts[0]) < 1.5) || JSON.stringify({ n: W.map((w) => w.pts.length), steps: W.map((w) => w.steps.length), end: [e.x - s.x, e.z - s.z, e.y - s.y], leave: [on(W[1].pts[0]), on(W[2].pts[0])] });`);
    // (the player, 21 Nov: the way up wasn't smooth) walked along each line every half metre, but for the rock steps, the ground
    // climbs no steeper than a path may (CLIMB.path is where it stops one) and lies on the line: no step, ramp or bump
    await t.step('each way climbs at an even grade, without steps or bumps', `const G = await import('/src/world/gen.js'), out = [];
      for (const w of G.PEAK.ways) { const R = w.pts; let worst = 0, off = 0, at = -1, offAt = -1;
        for (let i = 0; i < R.length - 1; i++) { if (w.steps.some((q) => Math.hypot(q.x - R[i].x, q.z - R[i].z) < 2.6)) continue; for (let f = 0; f < 1; f += 0.25) { const p = (k) => [R[i].x + (R[i + 1].x - R[i].x) * k, R[i].z + (R[i + 1].z - R[i].z) * k], [x, z] = p(f), [x2, z2] = p(f + 0.25), l = Math.hypot(x2 - x, z2 - z); if (l < 0.05) continue;
          const g = (AG.heightAt(x2, z2) - AG.heightAt(x, z)) / l, o = Math.abs(AG.heightAt(x, z) - (R[i].y + (R[i + 1].y - R[i].y) * f)); if (Math.abs(g) > Math.abs(worst)) { worst = g; at = i; } if (o > off) { off = o; offAt = i; } } }
        out.push({ way: w.name, worst: +worst.toFixed(2), at, off: +off.toFixed(2), offAt, of: R.length }); }
      return out.every((o) => Math.abs(o.worst) < 0.85 && o.off < 0.7) || JSON.stringify(out);`);
    await t.step('nothing stands in the ways, and a man\'s width either side of their middle is ground to walk on', `const G = await import('/src/world/gen.js'), bad = [], P1 = { x: 0, y: 0, z: 0 };
      for (const w of G.PEAK.ways) { const R = w.pts; for (let i = 2; i < R.length - 4; i++) { const a = R[i - 1], b = R[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l, stepped = w.steps.some((q) => Math.hypot(q.x - R[i].x, q.z - R[i].z) < 3) || G.PEAK.ways.some((v) => v !== w && v.pts.some((q) => Math.hypot(q.x - R[i].x, q.z - R[i].z) < 6));   // (where one way leaves another the ground between them ramps from one to the other: driven below)
        for (const k of [-0.9, 0, 0.9]) { P1.x = R[i].x + nx * k; P1.z = R[i].z + nz * k; P1.y = AG.heightAt(P1.x, P1.z); const d = g.colliders.depth(P1, 0.4); if (d > 0.05) bad.push(w.name + ' ' + i + ' blocked ' + d.toFixed(2)); if (!stepped && Math.abs(P1.y - R[i].y) > 0.9) bad.push(w.name + ' ' + i + ' leans ' + (P1.y - R[i].y).toFixed(2)); } } }
      return bad.length === 0 || bad.length + ': ' + bad.slice(0, 8).join(' | ');`);
    // the upper path from the end of the ledges: round to the north face, its hairpins, the notch and every rock step
    const all = (u) => u.top && u.jumps >= u.steps && u.jumps <= u.steps + 2;
    const up = await t.eval(climb(0, 'R.length - 170', 'R.length - 1', 200));
    t.check('the upper path climbs to the summit at the first go (the north face, the crest, each rock step jumped once)', all(up), JSON.stringify(up)); t.metric('upper path', up);
    const zig = await t.eval(climb(0, 'G.PEAK.turns[0] - 10', 'G.PEAK.turns[3] + 10', 160));
    t.check('…and so do the zigzags on the wooded shoulder below', all(zig), JSON.stringify(zig)); t.metric('zigzags', zig);
    const sko = await t.eval(climb(1, 0, 'R.length - 1', 150)); t.check('Skolio can be climbed from the saddle', all(sko), JSON.stringify(sko)); t.metric('Skolio', sko);
    const ili = await t.eval(climb(2, 0, 'R.length - 1', 150)); t.check('Profitis Ilias can be climbed over the Muses\' plateau', all(ili), JSON.stringify(ili)); t.metric('Profitis Ilias', ili);
    // a face: steep ground on the upper mountain, off the path, walked straight up for six seconds
    const face = await t.eval(`const G = await import('/src/world/gen.js'), P0 = G.PEAK; let f = null;   // (the Throne's wall, over the ledges)
      for (let a = 0; a < 6.28 && !f; a += 0.05) for (let d = 45; d < 120 && !f; d += 6) { const x = P0.x + Math.cos(a) * d, z = P0.z + Math.sin(a) * d;
        if (G.climbable(x, z) && G.routeAt(x, z).k === 0 && G.slopeGrade(x, z) > 1.8 && AG.heightAt(x, z) > 430) f = { x, z }; }
      if (!f) return 'no steep face found'; const gx = AG.heightAt(f.x + 1, f.z) - AG.heightAt(f.x - 1, f.z), gz = AG.heightAt(f.x, f.z + 1) - AG.heightAt(f.x, f.z - 1);
      P.stats.god = true; AG.teleport(f.x, f.z, Math.atan2(-gx, -gz)); await new Promise((r) => setTimeout(r, 2000));   // (unhurt: it is a long way down)
      const y0 = P.pos.y, key = (type, code) => dispatchEvent(new KeyboardEvent(type, { code }));
      let best = y0; key('keydown', 'KeyW'); key('keydown', 'ShiftLeft'); for (let k = 0; k < 60; k++) { P.camYaw = Math.atan2(-gx, -gz); if (k % 8 === 0) { key('keydown', 'Space'); setTimeout(() => key('keyup', 'Space'), 60); } await new Promise((r) => setTimeout(r, 100)); best = Math.max(best, P.pos.y); }
      key('keyup', 'KeyW'); key('keyup', 'ShiftLeft'); await until(() => P.onGround, 15000); P.stats.god = false; return { grade: +G.slopeGrade(f.x, f.z).toFixed(2), gained: +(best - y0).toFixed(2), end: +(P.pos.y - y0).toFixed(2) };`);
    t.metric('steep face', face);
    t.check('a steep face can\'t be run, walked or hopped straight up (it slides you back)', typeof face === 'object' && face.gained < 2.5 && face.end < 1, JSON.stringify(face));
    // the altar on the top
    const pray = `const { PEAK } = await import('/src/world/gen.js'), u = g.structures.uses.find((q) => q.kind === 'olympos'); P.spawn(u.at.x + Math.cos(PEAK.a) * 2.2, u.at.z + Math.sin(PEAK.a) * 2.2);`;   // (in front of the altar, where the path comes up)
    await t.step('at the summit the altar offers a prayer', `${pray} await new Promise((r) => setTimeout(r, 600)); const tr = g.trial.interactable(P.pos); return (tr?.label === 'Pray to Zeus' && /Olympos/.test(tr.sub)) || JSON.stringify(tr && { label: tr.label, sub: tr.sub });`);
    await t.step('…before it, most of the map is fog and few places are known', `const m = g.map, d = m.fctx.getImageData(0, 0, m.fog.width, m.fog.height).data; let fog = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 128) fog++; return (fog / (d.length / 4) > 0.5 && m.sites().filter((s) => m.isKnown(s)).length < m.sites().length) || 'fog ' + (fog / (d.length / 4)).toFixed(2);`);
    await t.step('praying (E, kneeling until Zeus answers)', `const u = g.structures.uses.find((q) => q.kind === 'olympos'); await gaze(u.at.x, u.at.y + 0.9, u.at.z); g.interact(); return g.acts.pose?.kind === 'pray' || 'not kneeling: ' + g.acts.pose?.kind;`);
    await t.wait(4500);
    await t.step('…clears the fog everywhere and marks every place of the trial on the map', `const m = g.map, d = m.fctx.getImageData(0, 0, m.fog.width, m.fog.height).data; let fog = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 8) fog++; const known = m.sites().filter((s) => m.isKnown(s)).length;
      return (fog === 0 && known === m.sites().length && g.trial.st.olympos === true) || JSON.stringify({ fog, known, of: m.sites().length, flag: g.trial.st.olympos });`);
    await t.wait(3000);
    await t.step('…and opens the map to show it', `return g.map.open || 'map closed';`);
    await t.shot('map-revealed');
    await t.step('a second prayer: the altar says the island already lies open', `g.map.toggle(false); g.acts.rise?.(); await new Promise((r) => setTimeout(r, 1500)); ${pray} await new Promise((r) => setTimeout(r, 300)); const tr = g.trial.interactable(P.pos); return /already/.test(tr?.label || '') || JSON.stringify(tr && tr.label);`);
    await t.step('the save keeps it: saved, forgotten, loaded back', `const SV = await import('/src/game/save.js'); if (!SV.save(g)) return 'save failed'; g.trial.st.olympos = false; const ok = SV.load(g); SV.clearSave(); return (ok && g.trial.st.olympos === true) || 'flag ' + g.trial.st.olympos;`);
  },
};
