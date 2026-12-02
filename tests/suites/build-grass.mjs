// Nothing grows through what you build (reviewer, batch 9: grass and flowers came up through floors, walls and the rest),
// Valheim's way: on a meadow thick with grass and flowers, a floor, a wall on the ground, a fence, a workbench, a cooking
// stand and one of the RPGPP pack's walls each leave no grass or flowers anywhere over their footprint, read from the grass
// map as the shader reads it (blended between its texels), and the ground cover (flowers, tall grass, bushes…) reaching
// into it hidden; taken down, all of it grows back as it was. The hiding is never saved: a save loaded hides it again.
const PROBE = `const Gm = await import('/src/world/grass.js'), F = await import('/src/world/flora.js'), veg = AG.veg;
  const map = () => { const t0 = Gm.grassU.uHeight.value, o = Gm.grassU.uOrigin.value, N = t0.image.width; return { D: t0.image.data, o, N, k: Gm.TEX_SIZE / N }; };
  // the grass amount where a blade stands (the shader's blend of the four texels round it) and the flowers' (the texel's own)
  const amt = (x, z, m = map()) => { const u = (x - m.o.x) / m.k - 0.5, v = (z - m.o.y) / m.k - 0.5, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, at = (a, b) => m.D[(b * m.N + a) * 4 + 1];
    const gg = Math.max(0, at(i, j) * (1 - fu) * (1 - fv) + at(i + 1, j) * fu * (1 - fv) + at(i, j + 1) * (1 - fu) * fv + at(i + 1, j + 1) * fu * fv); return gg - Math.floor(gg * 0.5) * 2; };
  const flw = (x, z, m = map()) => { const a = m.D[(Math.floor((z - m.o.y) / m.k) * m.N + Math.floor((x - m.o.x) / m.k)) * 4 + 3]; return a - Math.floor(a / 2) * 2; };
  // each piece's own parts near the ground (its footprint, B.clearsOf less the room round it), as points 10 cm apart or closer
  const parts = (R) => R.map((r) => ({ ...r, hx: r.hx - 0.5, hz: r.hz - 0.5 })).filter((r) => r.y0 < AG.heightAt(r.x, r.z) + 2.2);
  const pts = (R) => { const out = []; for (const r of parts(R)) { const c = Math.cos(r.rot), s = Math.sin(r.rot), nx = Math.ceil(r.hx / 0.05), nz = Math.ceil(r.hz / 0.05); for (let a = -nx; a <= nx; a++) for (let b = -nz; b <= nz; b++) { const u = a * r.hx / Math.max(nx, 1), v = b * r.hz / Math.max(nz, 1); out.push([r.x + u * c + v * s, r.z - u * s + v * c]); } } return out; };
  const grass = (R) => { const m = map(); let g = 0, f = 0; for (const [x, z] of pts(R)) { g = Math.max(g, amt(x, z, m)); f = Math.max(f, flw(x, z, m)); } return { g, f }; };
  // the ground cover whose foot is inside a footprint: [hidden, shown]
  const cover = (R) => { const P = parts(R), out = [[], []]; for (const cell of veg.near.values()) { const it = cell.items; if (!it) continue;
    for (let i = 0; i < it.length / F.STRIDE; i++) { const q = i * F.STRIDE, sp = F.SPECIES[it[q]]; if (sp.res === 'tree' || sp.res === 'rock' || !(it[q + 6] > 0)) continue;
      if (!P.some((r) => { const dx = it[q + 2] - r.x, dz = it[q + 4] - r.z, c = Math.cos(r.rot), s = Math.sin(r.rot); return Math.abs(dx * c - dz * s) <= r.hx && Math.abs(dx * s + dz * c) <= r.hz; })) continue;
      out[veg.gone(cell.cx + ',' + cell.cz + ',' + i) ? 0 : 1].push(cell.cx + ',' + cell.cz + ',' + i + ' ' + sp.name); } } return out; };`;

export default {
  name: 'Building over grass',
  viewport: { w: 1100, h: 620 },
  async run(t) {
    // the thickest patch of the meadows' flowers on level ground near the start (Pedias; the flowers grow in patches)
    const spot = await t.eval(`const F = await import('/src/world/flora.js'), G = await import('/src/world/gen.js'), fl = F.SPECIES.findIndex((s) => s.name === 'flowers'); let best = null;
      for (let cx = -8; cx <= 0; cx++) for (let cz = 2; cz <= 9; cz++) { const it = F.layoutCell(cx, cz), at = []; for (let o = 0; o < it.length; o += F.STRIDE) if (it[o] === fl) at.push([it[o + 2], it[o + 4]]);
        for (const [x, z] of at) { if (G.biomeWeights(x, z).p < 0.9 || G.isRock(x, z)) continue; const h = [[-6, -6], [6, -6], [-6, 6], [6, 6], [0, 0]].map(([a, b]) => AG.heightAt(x + a, z + b)); if (Math.max(...h) - Math.min(...h) > 0.8) continue;
          const n = at.filter(([a, b]) => Math.hypot(a - x, b - z) < 4).length; if (!best || n > best.n) best = { n, x, z }; } }
      if (!best) return null; AG.S.freeBuild = true; P.spawn(best.x + 9, best.z - 9); return best;`);
    if (!spot) { t.check('a flowery meadow near the start', false, 'none found'); return; }
    await t.page.waitForFunction(() => AG.terrain.pending === 0, null, { timeout: 90000 });
    await t.eval(`const Gm = await import('/src/world/grass.js'); return (await until(() => Gm.grassAround(P.pos) && AG.veg.near.size >= 4 && [...AG.veg.near.values()].every((c) => c.items), 60000)) || 'the grass and ground cover never came in';`);
    await t.wait(500);
    const S = `const sx = ${spot.x}, sz = ${spot.z};`;
    // where each piece goes: the floor on the patch, the rest round it on the bare ground (a wall standing on it, not on the floor)
    const PUT = `${S} const { PIECES } = await import('/src/build/pieces.js'); await until(() => B.packOn, 20000); const pw = B.packOn && PIECES.find((p) => p.pack && !p.trial && p.kind === 'Walls');
      const lv = (x, z, d) => Math.max(...[[-d, -d], [d, -d], [-d, d], [d, d], [0, 0]].map(([a, b]) => AG.heightAt(x + a, z + b))) + 0.03;
      const want = [['floor', 0, 0, 0, lv(sx, sz, 1.5)], ['wall', 3.6, 0, Math.PI / 2], ['fence', -0.5, 3.2, 0], ['workbench', -3.4, 0.3, 0.3], ['cookingStand', -3.4, -2.4, 0], ...(pw ? [[pw.id, -7, 4, 0.2]] : [])];`;
    // before: the same footprints, worked out without placing (a stand-in piece for B.clearsOf), have grass and ground cover
    const before = await t.eval(`${PROBE} ${PUT} const out = {};
      for (const [id, x, z, r, y] of want) { const R = B.clearsOf({ def: B.piece(id), pos: new V(sx + x, y ?? AG.heightAt(sx + x, sz + z), sz + z), rot: r }); out[id] = { ...grass(R), cover: cover(R)[1].length }; } return out;`);
    t.metric('before building: the most grass and flowers over each footprint, and the ground cover in it', Object.entries(before).map(([k, v]) => `${k} ${v.g.toFixed(2)}/${v.f.toFixed(2)}/${v.cover}`).join(', '));
    t.check('there was grass over every footprint before', Object.values(before).every((v) => v.g > 0.2), JSON.stringify(before));
    t.check('and ground cover in them', Object.values(before).reduce((a, v) => a + v.cover, 0) > 0, JSON.stringify(before));
    await t.step('built: no grass, no flowers and no ground cover showing under any piece', `${PROBE} ${PUT} window._built = [];
      for (const [id, x, z, r, y] of want) { const p = B.place(id, new V(sx + x, y ?? AG.heightAt(sx + x, sz + z), sz + z), r); if (!p) return id + ' was not placed'; window._built.push(p); }
      B.recompute(); await frames(3); const bad = [];
      for (const p of window._built) { const R = B.clearsOf(p), gr = grass(R), [, shown] = cover(R); if (gr.g > 0.005 || gr.f > 0 || shown.length) bad.push(p.id + ': grass ' + gr.g.toFixed(3) + ', flowers ' + gr.f.toFixed(3) + (shown.length ? ', shown ' + shown.join(' ') : '')); }
      return bad.length === 0 || bad.join(' | ');`);
    await t.step('…the ground cover is hidden, not taken: nothing of it saved as felled', `const H = g.harvest.toJSON().removed, cov = [...AG.veg.covered]; return (cov.length > 0 && !cov.some((id) => H.includes(id))) || 'hidden ' + cov.length + ', saved as felled ' + cov.filter((id) => H.includes(id)).length;`);
    await t.step('…and no stump or log of it stands in the way (its collider goes with it)', `const F = await import('/src/world/flora.js'); const bad = [];
      for (const id of AG.veg.covered) { const [cx, cz, i] = id.split(',').map(Number); for (const c of g.colliders.near((cx + 0.5) * F.CELL, (cz + 0.5) * F.CELL, F.CELL)) if (c.ref?.cx === cx && c.ref.cz === cz && c.ref.i === i) bad.push(id); }
      return bad.length === 0 || bad.join(', ');`);
    await t.step('a save and a load: the pieces hide it all again', `${PROBE} const SV = await import('/src/game/save.js'); if (!SV.save(g)) return 'save failed';
      for (const q of [...B.placed]) B.remove(q, false); veg.covered.clear(); SV.load(g); localStorage.removeItem('argonisos.world.v1'); await frames(3);
      const bad = []; for (const p of B.placed) { const R = B.clearsOf(p), gr = grass(R), [, shown] = cover(R); if (gr.g > 0.005 || gr.f > 0 || shown.length) bad.push(p.id + ': grass ' + gr.g.toFixed(3) + (shown.length ? ', shown ' + shown.join(' ') : '')); }
      window._built = [...B.placed]; return (B.placed.length >= 5 && bad.length === 0) || B.placed.length + ' pieces; ' + bad.join(' | ');`);
    await t.step('taken down: the grass, the flowers and the ground cover all come back as they were', `${PROBE} const R = window._built.map((p) => B.clearsOf(p)), was = R.map((r) => cover(r)[0]);
      for (const q of [...B.placed]) B.remove(q, true); await frames(3);
      const back = R.map((r) => grass(r)), still = R.flatMap((r) => cover(r)[0]);
      return (veg.covered.size === 0 && still.length === 0 && was.flat().length > 0 && back.every((b) => b.g > 0.2)) || JSON.stringify({ covered: veg.covered.size, still, hid: was.flat().length, back });`);
  },
};
