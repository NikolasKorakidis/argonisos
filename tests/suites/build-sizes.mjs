// One size for every set of building pieces (the user, Dec: "when one piece is 3 m × 2 and the other piece is also
// 3 m × 2 from the other pack, when I put them side by side, they're not equal size"; the standard and the rule in
// docs/plans/pack-pieces.md, tools/assets/pack-pieces.mjs piece, build/kit.js twin). For every piece in normal play,
// ours and RPGPP's, what is drawn once its model is in: the model at its pack's own scale (no axis stretched or squeezed
// past 10 %), filling its module where the module is its whole extent, reaching past it only where the pack made it to
// (eaves, gable edges, points), its snap points that module and its name that size; a roof's thatch resting on the wall;
// ours drawn exactly as RPGPP's piece of the same model. Then pieces of one size from the two sets built side by side
// and on top of each other where a player aims, meeting edge to edge.
import { LIB } from '../lib/building.mjs';

const FLAT = `const flat = (x0, z0) => { for (let r = 0; r < 400; r += 7) for (let a = 0; a < 6.28; a += 0.5) { const x = x0 + r * Math.cos(a), z = z0 + r * Math.sin(a), h = AG.heightAt(x, z); let ok = h > 2; for (const [u, v] of [[-10, -10], [10, -10], [-10, 10], [10, 10], [0, 0]]) if (Math.abs(AG.heightAt(x + u, z + v) - h) > 0.5) ok = false; if (ok) return { x, z, y: h }; } return null; };
  const clearAround = (x, z, r) => { for (const q of [...g.colliders.near(x, z, r)]) if (q.ref?.cx !== undefined) { AG.veg.remove(q.ref.cx, q.ref.cz, q.ref.i); g.colliders.removeOne(q); } };`;
// (the drawn model's box in the piece's own frame, and the model's own, as the pack made it, turned as the piece is)
const BOX = `const T = AG.THREE, { PIECES, PIECE } = await import('/src/build/pieces.js'), { loadPackLook } = await import('/src/build/kit.js'), { loadPack, bake } = await import('/src/assets.js');
  const drawn = (def) => { const b = new T.Box3(); for (const m of def.meshes || []) { m.geo.computeBoundingBox(); b.union(m.geo.boundingBox); } return b; };
  const own = async (def) => { const gl = await loadPack(def.pack.file); gl.scene.updateMatrixWorld(true); const g0 = bake(gl.scene); g0.rotateY((def.pack.turn * Math.PI) / 2); g0.computeBoundingBox(); return g0.boundingBox; };
  const ext = (b) => [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z];
  const normal = PIECES.filter((p) => p.pack && p.id.startsWith('ag.') && !p.trial);`;

export default {
  name: 'Building sizes',
  async run(t) {
    await t.step('find flat open ground, the packs in', `${FLAT} await until(() => B.packOn, 20000); const f = flat(-60, 80); if (!f) return 'no flat ground'; clearAround(f.x, f.z, 30); P.spawn(f.x - 8, f.z - 8); window._H = { x: f.x, z: f.z, y: f.y + 0.05, R: 0 };
      const { PIECES } = await import('/src/build/pieces.js'); return (await until(() => PIECES.find((p) => p.id === 'wall').meshes, 30000)) ? true : 'the kit never loaded';`);
    await t.step("every RPGPP piece in normal play loads its model", `${BOX} await Promise.all(normal.map((d) => loadPackLook(d))); const none = normal.filter((d) => !d.meshes).map((d) => d.id); return (normal.length > 750 && !none.length) || JSON.stringify({ n: normal.length, none: none.slice(0, 5) });`);

    // ---- each piece on its own
    await t.step('no model is stretched or squeezed past 10 % along any axis (RPGPP is our scale, 1:1)', `${BOX} const bad = [];
      for (const d of normal) { const a = ext(drawn(d)), o = await own(d); const b = ext(o); for (let k = 0; k < 3; k++) if (b[k] > 0.05 && Math.abs(a[k] / b[k] - 1) > 0.101) bad.push(d.name + ' ' + 'xyz'[k] + ' ×' + (a[k] / b[k]).toFixed(2)); }
      return !bad.length || bad.length + ': ' + bad.slice(0, 6).join(' | ');`);
    await t.step('walls, floors, fences, posts, beams and stairs fill their module, which is where they snap', `${BOX} const bad = [], near = (a, b) => Math.abs(a - b) <= 0.015;
      const span = (d, k) => { const v = d.snaps.map((s) => s[k]); return Math.max(...v) - Math.min(...v); };
      for (const d of normal) { const b = drawn(d), e = ext(b), t = d.pack.tpl;
        if (t === 'wall' && !(near(e[0], d.w) && near(span(d, 0), d.w) && near(b.min.y, 0) && near(b.max.y, span(d, 1)))) bad.push(d.name + ' ' + e.map((v) => v.toFixed(2)) + ' snaps ' + span(d, 0) + '×' + span(d, 1));
        if (t === 'floor' && !(near(e[0], span(d, 0)) && near(e[2], span(d, 2)) && near(b.max.y, 0))) bad.push(d.name + ' ' + e.map((v) => v.toFixed(2)));
        if (t === 'fence' && !(near(e[0], span(d, 0)) && near(b.min.y, 0))) bad.push(d.name + ' ' + e.map((v) => v.toFixed(2)));
        if ((t === 'post' || t === 'ladder') && !(near(b.min.y, 0) && (near(b.max.y, span(d, 1)) || b.max.y > span(d, 1)))) bad.push(d.name + ' ' + b.min.y.toFixed(2) + '..' + b.max.y.toFixed(2) + ' snaps ' + span(d, 1));
        if (t === 'beam' && !near(e[0], span(d, 0))) bad.push(d.name + ' ' + e[0].toFixed(2));
        if (t === 'stairs' && !(near(e[2], span(d, 2)) && near(b.max.z, 0))) bad.push(d.name + ' run ' + e[2].toFixed(2) + ' snaps ' + span(d, 2)); }
      return !bad.length || bad.length + ': ' + bad.slice(0, 6).join(' | ');`);
    await t.step('roofs, gables and their caps reach past their module only outward (eaves, edges), never short of it', `${BOX} const bad = [], tol = 0.02;
      for (const d of normal) { const b = drawn(d), t = d.pack.tpl;
        if ((t === 'gable' || t === 'tri') && !(b.min.x <= d.snaps[0][0] + tol && b.max.x >= d.snaps[1][0] - tol && b.min.y > -0.2 && b.min.y <= 0.05)) bad.push(d.name + ' ' + [b.min.x, b.max.x, b.min.y].map((v) => v.toFixed(2)) + ' for ' + (d.snaps[1][0] - d.snaps[0][0]));
        if (t === 'roof') { const run = -d.snaps[3][2], rise = d.snaps[3][1]; if (!(b.min.x <= d.snaps[0][0] + tol && b.max.x >= d.snaps[1][0] - tol && b.min.z <= -run + tol && b.max.z >= 0.3 && b.max.y >= rise - 0.1)) bad.push(d.name + ' ' + [b.min.x, b.max.x, b.min.y, b.max.y, b.min.z, b.max.z].map((v) => v.toFixed(2))); } }
      return !bad.length || bad.length + ': ' + bad.slice(0, 6).join(' | ');`);
    await t.step("a roof's thatch rests on the wall it stands on: its underside where it crosses the wall's line is at the wall's top (beside a dormer's arch)", `${BOX} const bad = [], rc = new T.Raycaster(), seen = [];
      for (const d of normal) { if (d.pack.tpl !== 'roof' || d.pack.half) continue; const geo = d.meshes.map((m) => m.geo), mesh = new T.Group(); for (const g0 of geo) mesh.add(new T.Mesh(g0, new T.MeshBasicMaterial({ side: T.DoubleSide }))); mesh.updateMatrixWorld(true);
        const b = drawn(d), ys = []; for (let i = 1; i <= 5; i++) { rc.set(new T.Vector3(b.min.x + ((b.max.x - b.min.x) * i) / 6, -5, -0.05), new T.Vector3(0, 1, 0)); const h = rc.intersectObject(mesh, true)[0]; if (h) ys.push(h.point.y); }
        ys.sort((p, q) => p - q); const y = ys[0]; seen.push(y); if (!(y > -0.2 && y < 0.35)) bad.push(d.name + ' ' + (y?.toFixed(2) ?? 'nothing over the wall')); }
      return (!bad.length && seen.length > 30) || bad.length + '/' + seen.length + ': ' + bad.slice(0, 6).join(' | ');`);
    await t.step('their names tell their true size: walls and floors width × height or depth, stockades width × height, fences, posts, ladders and stairs in metres', `${BOX} const bad = [], num = (s) => s.endsWith('½') ? (+s.slice(0, -1) || 0) + 0.5 : +s, near = (a, b) => Math.abs(a - b) < 0.051;
      for (const d of normal) { const t = d.pack.tpl, two = d.name.match(/ (\\d+(?:\\.\\d)?½?|½)×(\\d+(?:\\.\\d)?½?|½)/), one = d.name.match(/ (\\d+(?:\\.\\d)?½?) m\\b/), sp = (k) => { const v = d.snaps.map((s) => s[k]); return Math.max(...v) - Math.min(...v); };
        if ((t === 'wall' || t === 'floor') && two && !(near(num(two[1]), sp(0)) && near(num(two[2]), t === 'wall' ? sp(1) : sp(2)))) bad.push(d.name + ' snaps ' + sp(0) + '×' + (t === 'wall' ? sp(1) : sp(2)));
        if (t === 'fence' && /^Stockade/.test(d.name) && two && !(near(num(two[1]), sp(0)) && near(num(two[2]), sp(1)))) bad.push(d.name + ' snaps ' + sp(0) + '×' + sp(1));
        if (t === 'fence' && /^Fence/.test(d.name) && one && !near(num(one[1]), sp(0))) bad.push(d.name + ' snaps ' + sp(0));
        if ((t === 'post' || t === 'ladder') && /^(Post|Corner Post|Wall Post|Ladder|Tower Ladder|Stone Corner Post)/.test(d.name) && one && !near(num(one[1]), sp(1))) bad.push(d.name + ' snaps ' + sp(1));
        if (t === 'stairs' && one && !near(num(one[1]), sp(1))) bad.push(d.name + ' snaps ' + sp(1)); }
      return !bad.length || bad.length + ': ' + bad.slice(0, 6).join(' | ');`);
    await t.step("our pieces drawn with RPGPP's models are drawn exactly as RPGPP's piece of that model", `${BOX}
      const pairs = { wall: ['ag.wall-01-3x3-a'], wallHalf: ['ag.wall-01-3x1-a'], wallNarrow: ['ag.wall-01-1-5x3-a'], wallWindow: ['ag.wall-01-3x3-window-a'], wallTri: ['ag.roof-end-01-6x3-wall-half-a'], doorframe: ['ag.door-frame-05'], floor: ['ag.floor-01b-3x3'], beamV: ['ag.support-beam-int-01a-3m'], stockade: ['ag.stockade-01d-4x4'], stockadeGate: ['ag.stockade-01d-4x4'],
        roof63: ['ag.roof-02b-6x3x3-half'], roof65: ['ag.roof-02b-6x5x3-half'], roof94: ['ag.roof-02b-9x4x3-half'], end63: ['ag.roof-end-01-6x3-wall-a', 'ag.roof-02-6x3x3-end-01'], end65: ['ag.roof-end-01-6x5-wall-a', 'ag.roof-02-6x5x3-end-01'], end94: ['ag.roof-end-01-9x4-wall-a', 'ag.roof-02-9x4x3-end-01'] };
      const bad = []; for (const [ours, them] of Object.entries(pairs)) { const a = drawn(PIECE[ours]), b = new T.Box3(); for (const id of them) { await loadPackLook(PIECE[id]); b.union(drawn(PIECE[id])); }
        const d = Math.max(...['x', 'y', 'z'].flatMap((k) => [Math.abs(a.min[k] - b.min[k]), Math.abs(a.max[k] - b.max[k])])); if (!(d < 0.02)) bad.push(ours + ' off ' + d.toFixed(3) + ' ' + [a.min.x, a.max.x, a.min.y, a.max.y, a.min.z, a.max.z].map((v) => v.toFixed(2)) + ' vs ' + [b.min.x, b.max.x, b.min.y, b.max.y, b.min.z, b.max.z].map((v) => v.toFixed(2))); }
      return !bad.length || bad.join(' | ');`);

    // ---- built side by side where a player aims, from the two sets: their drawn models meet edge to edge, as tall
    // and as thick as each other
    const SIDE = `${LIB} ${FLAT} clearAround(window._H.x, window._H.z, 30); const T = AG.THREE;
      const box = async (p) => { await until(() => p.def.meshes, 20000); B.dress(p); p.obj.updateMatrixWorld(true); const b = new T.Box3(); p.inner.traverse((m) => { if (m.isMesh && m.visible && m.userData.piece === p) b.expandByObject(m); }); const lo = local(b.min), hi = local(b.max); return [Math.min(lo[0], hi[0]), Math.max(lo[0], hi[0]), lo[1], hi[1], Math.min(lo[2], hi[2]), Math.max(lo[2], hi[2])]; };
      const I = (await import('/src/input.js')).input, click = () => { const before = new Set(B.placed); I.clicks.push(0); B.update(0.016); I.clicks.length = 0; B.sel = null; if (B.ghost) AG.scene.remove(B.ghost); B.ghost = null; return B.placed.find((q) => !before.has(q)); };
      const f = (v) => v.map((x) => x.toFixed(2)).join(',');`;
    const ROWS = [
      ['our Wooden Wall 3×3 and RPGPP Log Wall 3×3 I, side by side on a floor', 'wall', 'ag.wall-01-3x3-a', `floors(); put('wall', -1.5, 0, -3); return [[1.5, 0, -3], [2, 3, -9], [1.5, 0, -2.6]];`, 'x'],
      ['RPGPP Cobble Wall 3×3 beside our wall, the other way', 'wall', 'ag.wall-04-3x3-a', `floors(); put('wall', 1.5, 0, -3); return [[-1.5, 0, -3], [-1, 3, -9], [-1.5, 0, -2.6]];`, '-x'],
      ['RPGPP Plank Floor 3×3 beside our floor', 'floor', 'ag.floor-01a-3x3', `put('floor', -1.5, 0, -1.5); return [[1.5, 0, -1.5], [1.5, 2.4, -9], [1.5, -0.1, -1.4]];`, 'x'],
      ['RPGPP Stockade 4×4 beside our stockade', 'stockade', 'ag.stockade-01d-4x4', `put('stockade', -2, 0, -3); return [[2, 0, -3], [2.5, 2.5, -11], [2, 0.3, -3]];`, 'x'],
      ['RPGPP Log Wall 3×3 I on top of our wall', 'wall', 'ag.wall-01-3x3-a', `floors(); put('wall', -1.5, 0, -3); return [[-1.5, 3, -3], [-1.2, 5, -9], [-1.3, 3.05, -3]];`, 'y'],
      ['RPGPP Thatch Roof 6×3 II beside our Thatch Roof 6×3 on a wall', 'roof63', 'ag.roof-02b-6x3x3-half', `floors(); walls(); put('roof63', -1.5, 3, -3, Math.PI); return [[1.5, 3, -3], [2, 3.6, -12], [1.5, 3, -3.05]];`, 'x', Math.PI],
    ];
    for (const [name, ours, theirs, setup, axis, rot = 0] of ROWS) {
      await t.step(name + ': snapped where you aim, meeting edge to edge, one size', `${SIDE} const want = (() => { ${setup} })(), a = B.placed.filter((q) => q.id === '${ours}').at(-1);
        const r = aim('${theirs}', ${rot}, want[1], want[2]); if (!r || r.why || Math.hypot(r.at[0] - want[0][0], r.at[2] - want[0][2]) > 0.05 || Math.abs(r.at[1] - want[0][1]) > 0.12) return 'aimed to ' + JSON.stringify(r);
        const b = click(); if (!b) return 'nothing placed'; const A = await box(a), Bb = await box(b), pa = local(a.pos), pb = local(b.pos);
        // (the gap between them along the row; each as wide and as tall as the other from its own foot, on one line: a
        // fence follows the ground, and a cobble wall is thinner than a log one, as it should be)
        const k = '${axis}', gap = k === 'x' ? Bb[0] - A[1] : k === '-x' ? A[0] - Bb[1] : Bb[2] - A[3];
        const size = (X, q) => k === 'y' ? [X[1] - X[0], X[0] - q[0], X[1] - q[0]] : [X[3] - X[2], X[3] - q[1], X[1] - X[0]], line = (X) => (X[4] + X[5]) / 2;
        const sa = size(A, pa), sb = size(Bb, pb), ok = Math.abs(gap) < 0.03 && sa.every((v, i) => Math.abs(v - sb[i]) < 0.02) && Math.abs(line(A) - line(Bb)) < 0.03;
        return ok || 'gap ' + gap.toFixed(3) + ' ours ' + f(A) + ' theirs ' + f(Bb);`);
    }
    await t.step("an RPGPP door hangs in our door frame's doorway, and in RPGPP's own, and stands", `${SIDE} floors(); const fr = put('doorframe', -1.5, 0, -3), fr2 = put('ag.door-frame-05', 1.5, 0, -3);
      const o2 = B.piece('ag.door-frame-05').frame; let r = aim('ag.door-03a', 0, [-1.5, 2.2, -9], [-1.5, 1.2, -3]); const d1 = r && !r.why && click(); r = aim('ag.door-03a', 0, [1.5, 2.2, -9], [1.5 + o2.ox, 1.2, -3]); const d2 = r && !r.why && click();
      B.recompute(); if (!d1 || !d2) return 'not placed ' + JSON.stringify(r); const s1 = await box(d1), s2 = await box(d2), g1 = await box(fr), g2 = await box(fr2);
      return (d1.support >= 0.1 && d2.support >= 0.1 && Math.abs((s2[1] - s2[0]) - o2.ow) < 0.05 && Math.abs((s1[1] - s1[0]) - 1.4) < 0.05 && Math.abs(g1[3] - g2[3]) < 0.02) || JSON.stringify({ s1: f(s1), s2: f(s2), o2 });`);
    await t.eval(`for (const q of [...B.placed]) B.remove(q, false); B.recompute(); return true;`);
  },
};
