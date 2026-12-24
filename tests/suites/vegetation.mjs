// Trees and buildings that block the camera: a tree between the camera and the hero fades (just that one, swapped out
// of its batch for a faded copy) and comes back (its trunk holds the camera off since Patch 25, so the camera's collision
// is turned off for it: what's left to fade is a crown); felling takes a tree out of its batch; a site building no
// longer fades but holds the camera in front of it (Patch 25: camera.mjs has the rest).
export default {
  name: 'Vegetation and occlusion',
  async run(t) {
    await t.page.waitForFunction(() => AG.veg.near.size > 4, null, { timeout: 60000 });
    // (cypresses grow only in the hills since Patch 20: off to the nearest stand of them first)
    await t.step('(to the nearest cypresses, in the hills)', `const F = await import('/src/world/flora.js'); for (let r = 0; r < 24; r++) for (let cx = -r; cx <= r; cx++) for (let cz = -r; cz <= r; cz++) { if (Math.max(Math.abs(cx), Math.abs(cz)) !== r) continue;
      const it = F.layoutCell(cx, cz); let n = 0; for (let o = 0; o < it.length; o += 7) if (it[o] === F.SP.cypress && it[o + 6] > 0.8) n++; if (n > 3) { P.spawn((cx + 0.5) * F.CELL, (cz + 0.5) * F.CELL); return true; } } return 'no cypresses anywhere';`);
    await t.page.waitForFunction(() => [...AG.veg.near.values()].filter((c) => c.items).length > 8 && AG.terrain.pending === 0, null, { timeout: 60000 }); await t.wait(500);
    // (a cypress: its trunk grows straight up, so the line of sight can be laid through it exactly; the other trees' crowns
    // start above head height and their trunks lean. One with clear ground where the hero will stand, or a rock there
    // would push him out of line.)
    await t.step('a tree between the camera and the hero fades', `const F = await import('/src/world/flora.js'); let tr = null; for (const b of AG.veg.batches.values()) { if (!b.n) continue; for (let k = 0; k < b.n; k++) { const c = b.refs[k * 2], i = b.refs[k * 2 + 1], o = i * 7; if (c.items[o] === F.SP.cypress && c.items[o + 6] > 0.8 && Math.hypot(c.items[o + 2] - P.pos.x, c.items[o + 4] - P.pos.z) < 60 && ![...g.colliders.near(c.items[o + 2], c.items[o + 4] - 3.2, 4)].some((q) => Math.hypot(q.x - c.items[o + 2], q.z - c.items[o + 4] + 3.2) < q.r + 0.8)) { tr = { c, i, x: c.items[o + 2], z: c.items[o + 4] }; break; } } if (tr) break; }
      if (!tr) return 'no tree'; window._t = tr; window._cast = P.camCast; P.camCast = null; P.spawn(tr.x, tr.z - 3.2); P.camYaw = 0; P.camPitch = -0.05; P.camDist = 7; return true;`);
    await t.wait(600);
    // the camera sits off the hero's shoulder: shift the hero so the line from the camera passes through the trunk
    await t.step('…(lined up so the camera looks through the trunk)', `for (let i = 0, last = null; i < 60; i++) { const c = AG.camera.position.clone(); if (last && c.distanceTo(last) < 0.005) break; last = c; await new Promise((r) => setTimeout(r, 50)); }   // (once the camera has caught up with the jump)
      const tr = window._t, c = AG.camera.position, x = c.x + ((tr.z - c.z) / (P.pos.z - c.z)) * (P.pos.x - c.x); P.spawn(P.pos.x + tr.x - x, P.pos.z); return true;`);
    await t.wait(1200);
    await t.step('…(its leaves and boughs only: its trunk stays whole, and keeps its depth)', `const e = [...g.occlusion.faded.values()].find((e) => e.kind === 'tree'), w = e?.mats.find((m) => m.thin); return !e ? 'nothing faded' : !w ? (g.veg.geoFor(e.cell.items[e.i * 7], 0).own ? 'no wood kept' : true) : (!w.transparent && w.depthWrite && w.opacity === 1) || JSON.stringify([w.transparent, w.depthWrite, w.opacity]);`);
    await t.step('…(hidden in its batch, a faded copy stands in)', `const e = [...g.occlusion.faded.values()].find((e) => e.kind === 'tree'); return (e && window._t.c.hidden?.has(window._t.i)) || 'faded: ' + [...g.occlusion.faded.keys()].join(',');`);
    await t.step('…turn the camera away', `P.camYaw = Math.PI; return true;`);
    await t.wait(1500);
    // (from the other side another tree may stand in the way and fade: only this one has to come back)
    await t.step('…(restored: back in its batch, no faded copy)', `const k = 't:' + window._t.c.cx + ',' + window._t.c.cz + ',' + window._t.i; return (!window._t.c.hidden?.has(window._t.i) && !g.occlusion.faded.has(k)) || 'still hidden';`);
    await t.eval(`P.camCast = window._cast; return true;`);
    await t.step('felling a tree takes it out of its batch', `const tr = window._t, n = () => [...AG.veg.batches.values()].reduce((a, b) => a + b.n, 0); const before = n(); AG.veg.remove(tr.c.cx, tr.c.cz, tr.i); AG.veg.cull(AG.camera, P.pos); const after = n(); return after === before - 1 || before + ' → ' + after;`);
    // (the user, 24 Dec: "sometimes you see them hollow, you see the inside": the trunks were wider than the game took them for)
    await t.step('from against any trunk, whichever way you look, the camera stays out of the bark', `const { castCamera } = await import('/src/render/occlusion.js'), { BOLE } = await import('/src/world/vegetation.js'), { SPECIES } = await import('/src/world/flora.js'); const bad = {}, seen = new Set(); let n = 0;
      for (const [k, list] of g.colliders.groups) if (k[0] === 'v') for (const c of list) { if (SPECIES[c.ref?.sp]?.res !== 'tree') continue; const name = SPECIES[c.ref.sp].name; if ((seen[name] = (seen[name] || 0) + 1) > 6) continue;
        for (let q = 0; q < 12; q++) for (let w = 0; w < 16; w++) { const a = q * Math.PI / 6, b = w * Math.PI / 8, h = new V(c.px + Math.sin(a) * (c.r + 0.36), c.y + 1.65, c.pz + Math.cos(a) * (c.r + 0.36)), e = h.clone().add(new V(Math.sin(b) * 4, 0.6, Math.cos(b) * 4)), l = castCamera(g, h, e, { ground: false }), p = h.clone().lerp(e, l / h.distanceTo(e)); n++;
          if (!c.bole) continue; const s = Math.min(BOLE.n - 1, Math.max(0, Math.floor((p.y - c.y) / (BOLE.step * c.ref.s)))) * 3; if (l > 0.02 && Math.hypot(p.x - c.bole[s], p.z - c.bole[s + 1]) < c.bole[s + 2]) bad[name] = (bad[name] || 0) + 1; } }
      return n > 500 && !Object.keys(bad).length ? true : n + ' looks, inside: ' + JSON.stringify(bad);`);
    await t.step('a site building between the camera and the hero holds the camera in front of it, and nothing fades', `const H = AG.game.SITES.house; const grp = g.structures.groups.reduce((a, b) => (Math.hypot(b.position.x - H.x, b.position.z - H.z) < Math.hypot(a.position.x - H.x, a.position.z - H.z) ? b : a)); const box = new AG.THREE.Box3(); for (const m of grp.children) if (m.isMesh && !m.isInstancedMesh) box.expandByObject(m); const c = box.getCenter(new V()), sz = box.getSize(new V());   /* (the building itself, not the trees planted round it) */ window._grp = grp; window._orig = grp.children.filter((m) => m.isMesh).map((m) => m.material); P.spawn(c.x, c.z - sz.z / 2 - 2); P.camYaw = 0; P.camDist = 7; return true;`);
    await t.wait(1500);
    await t.step('…(pulled in short of the full 7 m, its own materials on every mesh, no site faded)', `const now = window._grp.children.filter((m) => m.isMesh).map((m) => m.material); return (P.camD < 6.5 && now.every((m, i) => m === window._orig[i]) && ![...g.occlusion.faded.values()].some((e) => e.kind !== 'tree')) || JSON.stringify({ camD: P.camD, faded: [...g.occlusion.faded.keys()] });`);
    await t.shot('house-held');
  },
};
