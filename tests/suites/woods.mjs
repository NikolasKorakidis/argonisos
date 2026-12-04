// The woods of Pedias (tester feedback, 15 and 16 Oct): trees grow in woods covering about 70% of the plain, with open
// clearings of every size between, never alone or in pairs out in the open; and every tree has a clear trunk, its crown starting above 1.5× the hero's height.
const LAYOUT = `const G = await import('/src/world/gen.js'), F = await import('/src/world/flora.js'); const w = { p: 0, y: 0, v: 0, r: 0 }; const all = [];
  for (let cx = -13; cx < 13; cx++) for (let cz = -13; cz < 13; cz++) { const it = F.layoutCell(cx, cz); for (let o = 0; o < it.length; o += 7) if (F.SPECIES[it[o]].res === 'tree' && it[o + 6] > 0) all.push([it[o + 2], it[o + 4], F.SPECIES[it[o]].name]); }
  const grid = new Map(), cell = (x, z) => Math.floor(x / 12) + ',' + Math.floor(z / 12); for (const t of all) (grid.get(cell(t[0], t[1])) || grid.set(cell(t[0], t[1]), []).get(cell(t[0], t[1]))).push(t);
  const around = (x, z, r) => { const out = []; const k = Math.ceil(r / 12); for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) for (const u of grid.get((Math.floor(x / 12) + i) + ',' + (Math.floor(z / 12) + j)) || []) if (Math.hypot(u[0] - x, u[1] - z) < r) out.push(u); return out; };
  const meadow = (x, z) => G.biomeWeights(x, z, w).p > 0.8 && Math.abs(x) < 760 && Math.abs(z) < 760;`;   // (meadow, well inside the sampled square)

export default {
  name: 'Woods',
  async run(t) {
    await t.step('out in the meadows no tree stands alone or in a pair (trees within 11 m make a group; the giants, 22 m)', `${LAYOUT}
      const seen = new Set(), bad = []; let groups = 0;
      for (const t of all) { if (seen.has(t) || !meadow(t[0], t[1])) continue; const g = [t]; seen.add(t); for (let q = 0; q < g.length; q++) for (const u of around(g[q][0], g[q][1], g[q][2] === 'titan' ? 22 : 11)) if (!seen.has(u)) { seen.add(u); g.push(u); } groups++; if (g.length <= 2) bad.push(g.length + ' at ' + t[0].toFixed(0) + ',' + t[1].toFixed(0)); }
      return (groups > 15 && bad.length === 0) || bad.length + ' of ' + groups + ' groups are 1-2 trees: ' + bad.slice(0, 4).join(' | ');`);
    // (wooded: a tree within 9 m. It was 8 m until the woods were thinned by a fifth in Patch 20, which spaced their trees
    // about 1.12 times further apart, √(1 / 0.8): the woods themselves cover as much of the plain as before)
    // (the woods are laid out to cover about 70%: flora.js pediasWood. Measured by trees within 9 m on a 9 m grid, it comes
    // to 63.6% today, December 2026, against a pass mark of 62: the title says what is measured, the mark is kept)
    await t.step('more wood than clearing: 62 to 85% wooded (some 64% today), with real clearings between', `${LAYOUT} let land = 0, wooded = 0, open = 0;
      for (let x = -740; x < 740; x += 9) for (let z = -740; z < 740; z += 9) { if (G.heightAt(x, z) < 1.6 || !meadow(x, z)) continue; land++; if (around(x, z, 9).length) wooded++; if (!around(x, z, 30).length) open++; }
      const wp = 100 * wooded / land, op = 100 * open / land; return (wp > 62 && wp < 85 && op > 4) || 'wooded ' + wp.toFixed(0) + '%, open ' + op.toFixed(0) + '%';`);
    await t.step('clearings of every size: small glades and wide open meadows', `${LAYOUT} const S = 9, open = new Map();
      for (let x = -740; x < 740; x += S) for (let z = -740; z < 740; z += S) if (G.heightAt(x, z) >= 1.6 && meadow(x, z) && !around(x, z, 12).length) open.set(x + ',' + z, [x, z]);
      const seen = new Set(), sizes = []; for (const [k, p] of open) { if (seen.has(k)) continue; seen.add(k); const q = [p]; for (let i = 0; i < q.length; i++) for (const [a, b] of [[S, 0], [-S, 0], [0, S], [0, -S]]) { const kk = (q[i][0] + a) + ',' + (q[i][1] + b); if (open.has(kk) && !seen.has(kk)) { seen.add(kk); q.push(open.get(kk)); } } sizes.push(q.length * S * S); }
      const small = sizes.filter((a) => a < 2500).length, wide = sizes.filter((a) => a > 15000).length; return (small >= 5 && wide >= 3) || JSON.stringify({ small, wide, n: sizes.length });`);
    await t.step('olives and pomegranates for the tributes grow near the start', `${LAYOUT} const n = { olive: 0, pomegranate: 0 }; const St = (await import('/src/world/sites.js')).START; for (const t of around(St.x, St.z, 400)) if (n[t[2]] !== undefined) n[t[2]]++; return (n.olive >= 40 && n.pomegranate >= 10) || JSON.stringify(n);`);
    // (the reviewer, 30 Nov: two thirds of the flowers gone, the rest "in clusters, like the trees": flora.js flowerPatch.
    // Before, nine tenths of the open meadow had a flower within 15 m and one in thirteen stood nearly alone)
    await t.step('the meadows\' flowers grow in patches: most of the open meadow has none near, and nearly every one has others round it', `const G = await import('/src/world/gen.js'), F = await import('/src/world/flora.js'); const w = { p: 0, y: 0, v: 0, r: 0 }, fl = [];
      for (let cx = -13; cx < 13; cx++) for (let cz = -13; cz < 13; cz++) { const it = F.layoutCell(cx, cz); for (let o = 0; o < it.length; o += 7) if (it[o] === F.SP.flowers) fl.push([it[o + 2], it[o + 4]]); }
      const grid = new Map(), key = (x, z) => Math.floor(x / 15) + ',' + Math.floor(z / 15); for (const f of fl) (grid.get(key(...f)) || grid.set(key(...f), []).get(key(...f))).push(f);
      const near = (x, z, r) => { let n = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const u of grid.get((Math.floor(x / 15) + i) + ',' + (Math.floor(z / 15) + j)) || []) if (Math.hypot(u[0] - x, u[1] - z) < r) n++; return n; };
      const lone = fl.filter(([x, z]) => near(x, z, 10) < 4).length / fl.length; let land = 0, some = 0;
      for (let x = -740; x < 740; x += 9) for (let z = -740; z < 740; z += 9) { if (G.heightAt(x, z) < 1.6 || G.biomeWeights(x, z, w).p < 0.8 || F.pediasWood(x, z).wood > 0.5) continue; land++; if (near(x, z, 15)) some++; }
      const r = { flowers: fl.length, lone: +(lone * 100).toFixed(1), withFlowers: +(100 * some / land).toFixed(1) }; return (fl.length > 2000 && r.lone < 4 && r.withFlowers < 40) || JSON.stringify(r);`);
    await t.step('every meadow tree has a clear trunk: the crown starts above 2.9 m (1.5× the hero) even at its smallest', `const F = await import('/src/world/flora.js'); const low = [];
      for (const name of ['olive', 'oak', 'cypress', 'pomegranate', 'fig', 'plane', 'qtree', 'holm']) { const sp = F.SP[name], S = F.SPECIES[sp].s; let min = 1e9; for (let v = 0; v < 3; v++) { const o = AG.veg.single(sp, v); o.updateMatrixWorld(true); if (o.children[1]) min = Math.min(min, new AG.THREE.Box3().setFromObject(o.children[1]).min.y); } if (min * S[0] < 2.9) low.push(name + ' ' + (min * S[0]).toFixed(2) + ' m'); }
      return low.length === 0 || 'too low: ' + low.join(', ');`);
  },
};
