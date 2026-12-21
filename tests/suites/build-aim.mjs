// Building where you look (the user, Dec): the workbench's ghost shows the ring of its reach before it is put down; the
// ghost snaps where the crosshair is, also with the camera pulled in against a wall (the hero big in the picture), never
// to a spot beside the camera or just in front of the hero while the aim lands further off; a roof panel aimed into a gap
// between roof panels (one or two wide, beside a gable, along a row, at a corner, ours and RPGPP's mixed) snaps into it;
// and free placement on Q: no snapping, the piece where the aim lands, turned finely by the wheel or by the mouse with R
// held, the rules of support and overlap as ever, and Q kicking only while no piece is up. And a roof over a house of any
// width (the user, Dec: three walls make a gable 9 m across, and the 6×3 panels up each side left a gap along the top
// that no roof top piece would close): panels, short panels and stacked courses up each side, then the roof top or the
// ridge into what's left, all by aiming, at every pitch, closed against the sky from inside.
import { LIB } from '../lib/building.mjs';

// open, level ground, its trees taken away once they have streamed in round the hero; the house's frame (building.mjs)
// squared to the world
const SPOT = `const flat = (x0, z0) => { for (let r = 0; r < 400; r += 7) for (let a = 0; a < 6.28; a += 0.5) { const x = x0 + r * Math.cos(a), z = z0 + r * Math.sin(a), h = AG.heightAt(x, z); let ok = h > 2; for (const [u, v] of [[-14, -14], [14, -14], [-14, 14], [14, 14], [0, 0], [14, 0], [-14, 0]]) if (Math.abs(AG.heightAt(x + u, z + v) - h) > 0.8) ok = false; if (ok) return { x, z, y: h }; } return null; };
  const f = flat(40, -60); if (!f) return 'no level ground'; P.spawn(f.x, f.z); await frames(60); await until(() => AG.terrain.pending === 0, 30000); await frames(30);
  for (const q of [...g.colliders.near(f.x, f.z, 34)]) if (q.ref?.cx !== undefined) { AG.veg.remove(q.ref.cx, q.ref.cz, q.ref.i); g.colliders.removeOne(q); }
  window._H = { x: f.x, z: f.z, y: f.y + 0.05, R: 0 }; return true;`;
// the hero at house-space x, z, the camera's yaw, pitch and distance as the player sets them, settled (its pull-in too)
const STAND = `const I = (await import('/src/input.js')).input, cam = AG.camera;
  const settle = () => { P.updateCamera(1); P.updateCamera(1); cam.updateMatrixWorld(); AG.scene.updateMatrixWorld(true); };
  // (settled at once, as aiming many ways in one frame needs; the hero isn't stepped up onto a floor meanwhile, and a few
  // frames of play do that where it matters)
  const standAt = (x, z, yaw, pitch, dist = 5.5) => { const w = W(x, 0, z); P.spawn(w.x, w.z); P.camYaw = yaw; P.camPitch = pitch; P.camDist = dist; settle(); };
  const drop = () => { B.sel = null; if (B.ghost) AG.scene.remove(B.ghost); B.ghost = null; B.free = false; };`;
// a long house: floors and walls 12 m along x (-6..6), 6 deep (z -3..3)
const HOUSE = `const house = () => { for (const x of [-4.5, -1.5, 1.5, 4.5]) for (const z of [-1.5, 1.5]) put('floor', x, 0, z); for (const x of [-4.5, -1.5, 1.5, 4.5]) { put('wall', x, 0, -3); put('wall', x, 0, 3); } for (const z of [-1.5, 1.5]) { put('wall', -6, 0, z, Math.PI / 2); put('wall', 6, 0, z, Math.PI / 2); } };`;

// roof panels into the gaps the user found wouldn't take one: each aimed many ways at the middle of where it belongs
const ROOFS = [
  ['a thatch panel goes into a gap between two panels (from outside, high and low, and from inside)', `house(); put('roof63', -4.5, 3, -3, Math.PI); put('roof63', -1.5, 3, -3, Math.PI); put('roof63', 4.5, 3, -3, Math.PI); const g1 = grid(1.5, 4.5, -1.5, 1.4, 1, 1);
    const a = check('roof63', Math.PI, [1.5, 3, -3], Math.PI, g1.map((t) => [[t[0] + 0.5, 6, -10], t])); if (a !== true) return 'high: ' + a; const b = check('roof63', Math.PI, [1.5, 3, -3], Math.PI, g1.map((t) => [[t[0] - 1, 1.8, -9], t])); if (b !== true) return 'low: ' + b;
    return check('roof63', Math.PI, [1.5, 3, -3], Math.PI, g1.map((t) => [[t[0] - 0.5, 1.7, 2], t, [t[0] - 0.5, 0, 1.5]]));`],
  ['…turned the other way round, it still fills the gap', `house(); put('roof63', -4.5, 3, -3, Math.PI); put('roof63', -1.5, 3, -3, Math.PI); put('roof63', 4.5, 3, -3, Math.PI); return check('roof63', 0, [1.5, 3, -3], Math.PI, grid(1.5, 4.5, -1.5, 1.4, 1, 1).map((t) => [[t[0] + 0.5, 6, -10], t]));`],
  ['a panel goes into a gap two panels wide, from outside and from inside', `house(); put('roof63', -4.5, 3, -3, Math.PI); put('roof63', 4.5, 3, -3, Math.PI); const g2 = grid(-1.5, 4.5, -1.5, 1.2, 1, 1);
    const a = check('roof63', Math.PI, [-1.5, 3, -3], Math.PI, g2.map((t) => [[t[0] + 0.5, 5, -10], t])); if (a !== true) return 'outside: ' + a; return check('roof63', Math.PI, [-1.5, 3, -3], Math.PI, g2.map((t) => [[t[0], 1.7, 2], t, [t[0], 0, 1.5]]));`],
  ['the next panel along a row goes where you aim past the last', `house(); put('roof63', -4.5, 3, -3, Math.PI); put('roof63', -1.5, 3, -3, Math.PI); return check('roof63', Math.PI, [1.5, 3, -3], Math.PI, grid(1.5, 4.5, -1.5, 1.2, 1, 1).map((t) => [[t[0] + 2, 5, -10], t]));`],
  ['a panel goes against a gable, with or without one beside it', `house(); put('end63', -6, 3, 0, Math.PI / 2); put('end63', 6, 3, 0, Math.PI / 2); const a = check('roof63', Math.PI, [-4.5, 3, -3], Math.PI, grid(-4.5, 4.5, -1.5, 1.2, 1, 1).map((t) => [[t[0] + 1, 5, -10], t])); if (a !== true) return 'alone: ' + a;
    put('roof63', -1.5, 3, -3, Math.PI); return check('roof63', Math.PI, [4.5, 3, -3], Math.PI, grid(4.5, 4.5, -1.5, 1.2, 1, 1).map((t) => [[t[0] - 1, 5, -10], t]));`],
  ['roofs meeting at a corner: a side panel goes in beside the front ones', `floors(); walls(); put('roof63', -1.5, 3, -3, Math.PI); put('roof63', 1.5, 3, -3, Math.PI); return check('roof63', Math.PI / 2, [3, 3, 1.5], Math.PI / 2, grid(1.5, 4.5, 1.5, 0.6, 1, 1.2).map((t) => [[12, 7, t[2] + 1], t]));`],
  ['a ridge goes on two slopes built separately, and into a gap between two ridges', `house(); for (const x of [-4.5, -1.5, 1.5, 4.5]) { put('roof63', x, 3, -3, Math.PI); put('roof63', x, 3, 3, 0); } const a = check('ridge63', 0, [1.5, 6, 0], 0, grid(1.5, 6, 0, 1.2, 0.3, 0.6).map((t) => [[t[0] + 1, 7, -10], t])); if (a !== true) return 'on the slopes: ' + a;
    put('ridge63', -1.5, 6, 0); put('ridge63', 4.5, 6, 0); return check('ridge63', 0, [1.5, 6, 0], 0, grid(1.5, 6, 0, 1.2, 0.3, 0.6).map((t) => [[t[0] + 1, 7, -10], t]));`],
  ["ours and RPGPP's mixed: our thatch beside a shingle panel, and a shingle panel between two of ours", `house(); put('ag.roof-01a-6x3x3-half', -4.5, 3, -3, Math.PI); put('roof63', -1.5, 3, -3, Math.PI); put('roof63', 4.5, 3, -3, Math.PI); const g1 = grid(1.5, 4.5, -1.5, 1.4, 1, 1);
    const a = check('roof63', Math.PI, [1.5, 3, -3], Math.PI, g1.map((t) => [[t[0] + 0.5, 6, -10], t])); if (a !== true) return 'thatch: ' + a; for (const q of [...B.placed]) B.remove(q, false);
    house(); put('roof63', -4.5, 3, -3, Math.PI); put('roof63', -1.5, 3, -3, Math.PI); put('roof63', 4.5, 3, -3, Math.PI); return check('ag.roof-01a-6x3x3-half', Math.PI, [1.5, 3, -3], Math.PI, g1.map((t) => [[t[0] + 0.5, 6, -10], t]));`],
];
// (STAND's I) A house S across x (walls along z at x ±S/2, two a side, 6 m deep; its gables of 3 m and 1.5 m walls) and its roof of
// the set k put up by aiming, as a player builds it in normal play, with a workbench by it: whole panels up each side
// while one fits, stacked course on course, short ones while more than 3 m is left, then into the opening along the top
// the roof top, which takes the opening's width, or the ridge where the slopes meet (one: a single course a side, the top
// closing whatever's left). Each piece is aimed at its middle (the
// slopes from outside, or from inside: inside; the top from beyond each gable, or from inside; turned a quarter from how
// it goes: turn) and clicked down; a piece that won't go where it belongs says where it went instead. Then rays straight
// up from inside, everywhere under the roof, each meeting the roof (open: how many didn't)
const ROOF = `const click = () => { const before = new Set(B.placed); I.clicks.push(0); B.update(0.016); I.clicks.length = 0; return B.placed.find((q) => !before.has(q)); };
  const house = (S) => { put('workbench', 0, 0, -9); for (const z of [-1.5, 1.5]) { put('wall', -S / 2, 0, z, Math.PI / 2); put('wall', S / 2, 0, z, Math.PI / 2); } let x = -S / 2; while (x < S / 2 - 0.01) { const w = S / 2 - x >= 3 ? 3 : 1.5; for (const z of [-3, 3]) put(w === 3 ? 'wall' : 'wallNarrow', x + w / 2, 0, z); x += w; } };
  const build = (id, rot, want, aims) => { const out = []; for (const [cam, target, stand] of aims) { const r = aim(id, rot, cam, target, stand); if (r && !r.why && Math.hypot(r.at[0] - want[0], r.at[1] - want[1], r.at[2] - want[2]) < 0.05) return click() || id + ' aimed but not placed';
      out.push('aimed at ' + target.map((v) => v.toFixed(1)) + ' from ' + cam.map((v) => v.toFixed(1)) + ' → ' + (r ? r.at.map((v) => v.toFixed(2)) + (r.why ? ' (' + r.why + ')' : '') : 'no ghost')); }
    return id + ' for ' + want.map((v) => v.toFixed(2)) + ': ' + out.join(' | '); };
  const roofUp = (k, S, opts = {}) => { const pid = opts.panel || 'roof' + k, panel = B.piece(pid), run0 = -panel.snaps[3][2], tan = panel.snaps[3][1] / run0, log = [], plan = [];
    let left = S / 2, y = 3, x = S / 2;
    if (opts.one) { plan.push([pid, run0]); left -= run0; } else if (left < run0 - 0.01) { plan.push(['short' + k, 1.5]); left -= 1.5; while (left * 2 > 3.01) { plan.push(['short' + k, 1.5]); left -= 1.5; } } else { while (left >= run0 - 0.01) { plan.push([pid, run0]); left -= run0; }
      while (left * 2 > 3.01) { plan.push(['short' + k, 1.5]); left -= 1.5; } }
    for (const [id, run] of plan) { for (const sd of [-1, 1]) for (const z of [-1.5, 1.5]) { const mid = [sd * (x - run / 2), y + (run * tan) / 2, z];
        const p = build(id, sd * Math.PI / 2, [sd * x, y, z], opts.inside ? [[[-sd * Math.min(2, S / 2 - 0.5), 1.3, -z * 1.6], mid], [[-sd * 0.5, 1.6, z - 1.2], mid]] : [[[sd * (S / 2 + 8), mid[1] + 3, z + 1], mid], [[sd * (S / 2 + 6), mid[1] + 1.5, z - 1.5], mid]]);
        if (typeof p === 'string') return p; log.push(p); }
      x -= run; y += run * tan; }
    if (opts.open) return { log, y };
    const gap = 2 * left, last = gap < 0.01 ? 'ridge' + k : 'top' + k, h = (gap / 2) * tan;
    for (const z of [-1.5, 1.5]) { const mid = [0, y + h / 2, z], aims = opts.inside ? [[[0.6, 1.3, -z * 1.6], mid], [[-0.8, 1.6, z - 1.2], mid]] : [[[1, mid[1] + 2, Math.sign(z) * 11], mid, [1, 0, Math.sign(z) * 7]], [[S / 2 + 7, mid[1] + 3, z + 1], mid]];
      const p = build(last, (opts.turn ?? 0) + Math.PI / 2, [0, y, z], aims); if (typeof p === 'string') return p; if (gap > 0.01 && Math.abs(p.def.peak - gap) > 0.01) return 'the top for ' + gap + ' m came out ' + p.def.peak + ' m'; log.push(p); }
    return { log, last, y: y + h };
  };
  const open = (S) => { const T = AG.THREE, rc = new T.Raycaster(), meshes = []; rc.layers.enableAll();   // (a piece's own meshes, drawn by its batch, are on a layer no camera draws: build/batch.js)
    for (const p of B.placed) if (p.def.cat === 'Roofs') p.inner.traverse((m) => { if (m.isMesh && m.visible) meshes.push(m); }); AG.scene.updateMatrixWorld(true);
    let miss = 0; for (let x = -S / 2 + 0.2; x <= S / 2 - 0.2; x += 0.25) for (let z = -2.83; z <= 2.8; z += 0.37) { rc.set(W(x, 2, z), new V(0, 1, 0)); if (!rc.intersectObjects(meshes, false).length) miss++; } return miss; };
  // (every span and pitch in the list: k, S, opts; what went wrong in each, or the roof's pieces)
  const roofs = (list) => { const bad = []; let n = 0;
    for (const [k, S, opts] of list) { for (const q of [...B.placed]) B.remove(q, false); g.give('wood', 300); g.give('rope', 300); house(S); const r = roofUp(k, S, opts), tag = k + ' over ' + S + ' m' + (opts?.inside ? ' from inside' : '') + (opts?.turn ? ' turned' : '') + (opts?.panel ? ' on ' + opts.panel : '') + ': ';
      if (typeof r === 'string') { bad.push(tag + r); continue; } B.recompute(); const o = open(S), weak = r.log.filter((p) => !B.placed.includes(p) || p.support < 0.3);
      if (o || weak.length) bad.push(tag + o + ' rays up to the sky, ' + weak.length + ' not held up'); else n++; }
    return bad.length ? bad.length + '/' + list.length + ': ' + bad.slice(0, 3).join(' || ') : true; };`;
// The player's own camera (the user, Dec: aimed as a player aims, the ghost went down onto the walls): the hero standing at
// stand (house space x, z), the mouse turned until the crosshair is on target, as near as the camera lets it (how near:
// look's answer); and the user's house, 9 m along x and 3 m deep, three walls along each long side, one at each end, a
// Thatch Roof 6×3 up from each end wall, leaving 3 m open along the top
const LOOK = `const { PITCH } = await import('/src/player/player.js'); const look = (stand, target, dist = 5.5) => { const s = W(stand[0], 0, stand[1]), T = W(...target), f = new V(), yawOf = (v) => Math.atan2(-v.x, -v.z), settle = () => { P.updateCamera(1); P.updateCamera(1); AG.camera.updateMatrixWorld(); };
    P.spawn(s.x, s.z); P.camDist = dist; P.camYaw = yawOf(T.clone().sub(P.pos)); P.camPitch = 0.3;
    for (let i = 0; i < 40; i++) { settle(); AG.camera.getWorldDirection(f); const d = T.clone().sub(AG.camera.position).normalize(); P.camYaw += Math.atan2(Math.sin(yawOf(d) - yawOf(f)), Math.cos(yawOf(d) - yawOf(f))); P.camPitch = Math.max(PITCH[0], Math.min(PITCH[1], P.camPitch + Math.asin(d.y) - Math.asin(f.y))); }
    settle(); AG.scene.updateMatrixWorld(true); AG.camera.getWorldDirection(f); return T.clone().sub(AG.camera.position).cross(f).length(); };
  const ghostAt = (id, stand, target) => { B.select(id); B.rot = R + Math.PI / 2; B.lastSnap = null; B.freeShown = false; const miss = look(stand, target), r = B.placeGhost(); return r && { id: r.def?.id || id, at: local(r.pos), why: r.why, miss, offered: r.offered, shown: B.ghost.visible }; };
  const user = () => { put('workbench', 0, 0, -9); for (const x of [-3, 0, 3]) { put('wall', x, 0, -1.5); put('wall', x, 0, 1.5); } put('wall', -4.5, 0, 0, Math.PI / 2); put('wall', 4.5, 0, 0, Math.PI / 2); };`;

export default {
  name: 'Building where you look',
  viewport: { w: 1100, h: 620 },
  async run(t) {
    const shot = async (name) => { await t.eval(`document.getElementById('toasts').replaceChildren(); return true;`); return t.shot(name); };   // (without the piece names the steps called up)
    await t.step('open level ground, the hammer in hand', SPOT);
    // ---- 1. the workbench's reach round its ghost
    await t.step("the workbench's ghost shows its reach: the ring of markers 20 m round it, on the ground, following it as you aim", `${LIB} ${STAND} AG.S.freeBuild = false; g.give('wood', 100); const { BENCH_R } = await import('/src/build/pieces.js'), { groundAt } = await import('/src/world/groundcut.js');
      standAt(0, 0, 0.3, -0.75, 11); B.select('workbench'); B.rot = 0; await frames(20); const m = B.ghostRing; if (!m?.visible) return 'no ring round the ghost';
      const ring = () => { const A = m.geometry.attributes.position.array; let r0 = Infinity, r1 = 0, dy = 0; for (let i = 0; i < A.length; i += 3) { const r = Math.hypot(A[i], A[i + 2]); r0 = Math.min(r0, r); r1 = Math.max(r1, r); } for (let i = 0; i < A.length; i += 3 * 24 * 5) { const x = m.position.x + A[i], z = m.position.z + A[i + 2]; dy = Math.max(dy, Math.abs(A[i + 1] - groundAt(x, z) - 0.45)); } return { at: Math.hypot(m.position.x - B.ghost.position.x, m.position.z - B.ghost.position.z), x: m.position.x, z: m.position.z, r0, r1, dy }; };
      const a = ring(); P.camYaw += 0.6; await frames(15); const b = ring(), moved = Math.hypot(b.x - a.x, b.z - a.z);
      return (a.at < 0.05 && b.at < 0.05 && moved > 0.5 && a.r0 > BENCH_R - 0.3 && a.r1 < BENCH_R + 0.3 && a.dy < 0.25 && b.dy < 0.25) || JSON.stringify({ a, b, moved });`);
    await shot('ghost-ring');
    await t.step("…drawn with the program the rings already use, so nothing compiles as it first comes up; gone with another piece", `${LIB} ${STAND} AG.S.freeBuild = false; const before = AG.renderer.info.programs.length; drop(); B.select('workbench'); await frames(10); const after = AG.renderer.info.programs.length, shown = B.ghostRing.visible;
      B.select('campfire'); await frames(3); const gone = !B.ghostRing.visible; drop(); return (shown && gone && after === before) || JSON.stringify({ before, after, shown, gone });`);
    await t.step('(its markers next to the built benches\' rings)', `${LIB} ${STAND} AG.S.freeBuild = false; drop(); const wb = B.place('workbench', W(0, 0, 0), 0); B.recompute(); standAt(10, 2, 0.2, -0.6, 11); B.select('workbench'); await frames(30); return B.ghostRing.visible && B.rings.size === 1 || 'rings: ' + B.rings.size;`);
    await shot('ghost-ring-and-bench');
    await t.eval(`${LIB} ${STAND} drop(); return true;`);

    // ---- 2. where the crosshair is, the camera pulled in
    await t.step('backed against a wall inside a house (the camera pulled in to the hero), a roof panel aimed at the far wall\'s top goes on it', `${LIB} ${STAND} AG.S.freeBuild = true; floors(); walls(); B.select('roof63'); B.rot = Math.PI; const bad = [];
      for (const [x, yaw, pitch] of [[0, 0, 0.2], [-1, 0.05, 0.17], [1, -0.08, 0.22], [0.5, 0, 0.12]]) { standAt(x, 2.65, yaw, pitch); await frames(30); B.lastSnap = null; const a = B.aim(), r = B.placeGhost(); if (P.camD > 1.5) { bad.push('camera not pulled in: ' + P.camD.toFixed(2)); continue; }
        if (!a || !r || r.why || Math.abs(r.pos.y - H.y - 3) > 0.05 || Math.abs(local(r.pos)[2] + 3) > 0.05 || Math.abs(local(r.pos)[0] - local(a.p)[0]) > 1.6) bad.push(JSON.stringify({ x, cross: a && local(a.p).map((v) => +v.toFixed(2)), ghost: r && local(r.pos).map((v) => +v.toFixed(2)), why: r?.why })); }
      drop(); return bad.length === 0 || bad.join(' | ');`);
    await t.step('…and with the camera pulled in, no piece snaps beside the camera or just in front of the hero while the aim lands further off (500 aims, every kind of piece)', `${LIB} ${STAND} for (const q of [...B.placed]) B.remove(q, false); floors(); walls(); put('roof63', -1.5, 3, -3, Math.PI); put('roof63', 1.5, 3, 3, 0);
      let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646, ids = ['wall', 'floor', 'roof63', 'beamV', 'beamH', 'wallHalf', 'end63', 'ridge63', 'stairs', 'fence'], bad = []; let n = 0, pulled = 0;
      for (let k = 0; k < 500; k++) {
        const id = ids[Math.floor(rnd() * ids.length)]; B.select(id); B.rot = Math.floor(rnd() * 4) * Math.PI / 2; B.lastSnap = null; const side = Math.floor(rnd() * 4), u = (rnd() - 0.5) * 5, [sx, sz] = [[u, 2.6], [u, -2.6], [2.6, u], [-2.6, u]][side];
        standAt(sx, sz, Math.atan2(sx, sz) + (rnd() - 0.5) * 1.6, (rnd() - 0.6) * 1.2); if (P.camD > 2.5) continue; pulled++; const a = B.aim(); if (!a) continue; const r = B.placeGhost(); if (!r || r.why) continue; n++;
        const o = cam.position, dir = cam.getWorldDirection(new V()), ref = r.pos, ang = ref.clone().sub(o).angleTo(dir), near = ref.distanceTo(o), dh = Math.hypot(ref.x - P.pos.x, ref.z - P.pos.z), far = Math.hypot(a.p.x - P.pos.x, a.p.z - P.pos.z);
        if (ang > 1.2 || near < 1.2 || (dh < 1.6 && far > 3.5 && ref.distanceTo(a.p) > 2.5)) bad.push(id + ' cross ' + local(a.p).map((v) => v.toFixed(1)) + ' → ' + local(ref).map((v) => v.toFixed(1)) + ' (' + ang.toFixed(2) + ' rad off, ' + near.toFixed(1) + ' m from the camera)'); }
      drop(); return (bad.length === 0 && pulled > 300 && n > 250) || JSON.stringify({ pulled, n, bad: bad.slice(0, 4) });`);
    await t.step('(the roof panel, from inside with the camera pulled in)', `${LIB} ${STAND} for (const q of [...B.placed]) B.remove(q, false); floors(); walls(); B.select('roof63'); B.rot = Math.PI; standAt(-0.5, 2.65, 0.1, 0.3); P._cam = P.updateCamera; P.updateCamera = () => {}; await frames(20); return B.ghost.visible || 'no ghost';`);
    await shot('pulled-in-roof');
    await t.eval(`${LIB} ${STAND} P.updateCamera = P._cam; drop(); return true;`);

    // ---- 3. roofs into gaps
    for (const [name, code] of ROOFS) await t.step(name, `${LIB} ${STAND} ${HOUSE} AG.S.freeBuild = true; ${code}`);
    await t.step('(a gap two panels wide, aimed into by a player)', `${LIB} ${STAND} ${HOUSE} house(); put('roof63', -4.5, 3, -3, Math.PI); put('roof63', 4.5, 3, -3, Math.PI); B.select('roof63'); B.rot = Math.PI; standAt(-1.5, -9, Math.PI + 0.1, 0.32, 6); P._cam = P.updateCamera; P.updateCamera = () => {}; await frames(20);
      const r = B.placeGhost(); return (r && !r.why && Math.hypot(...local(r.pos).map((v, i) => v - [-1.5, 3, -3][i])) < 0.05) || JSON.stringify(r && { at: local(r.pos), why: r.why });`);
    await shot('roof-gap');
    await t.eval(`${LIB} ${STAND} P.updateCamera = P._cam; drop(); return true;`);

    // ---- 4. roofs over any width
    await t.step('a house 9 m across (three walls along each gable), roofed by aiming at every pitch: a panel up each side, then the roof top into the 3 m gap along the top (or, at 9×4, the ridge), from outside and from inside, the top turned either way; nothing open to the sky, all held up', `${LIB} ${STAND} ${ROOF} drop(); AG.S.freeBuild = false;
      return roofs(['63', '65', '94', '615'].flatMap((k) => [[k, 9, {}], [k, 9, { inside: true }], [k, 9, { turn: Math.PI / 2 }]]));`);
    await t.step('…and every other width on the 1.5 m grid, 3 to 12 m, at 45°, 42° and the low pitch: short panels, panels stacked course on course, the 1.5 m top, the ridge', `${LIB} ${STAND} ${ROOF} drop(); AG.S.freeBuild = false;
      return roofs(['63', '94', '615'].flatMap((k) => [3, 4.5, 6, 7.5, 10.5, 12].flatMap((S) => [[k, S, {}], [k, S, { inside: true }]])));`);
    await t.step('openings of every width a roof top closes, 1.5 to 9 m, left by one course of whole panels a side: the one top takes the width of each', `${LIB} ${STAND} ${ROOF} drop(); AG.S.freeBuild = false;
      return roofs([...[7.5, 9, 10.5, 12, 13.5, 15].map((S) => ['63', S, { one: true }]), ...[10.5, 12, 13.5, 15, 16.5].map((S) => ['94', S, { one: true }]), ...[9, 12, 15].map((S) => ['615', S, { one: true }])]);`);
    await t.step("the user's house (9 by 3 m, a Thatch Roof 6×3 up from each end wall), as the user built it, aiming with the player's own camera: from the ground outside 6 to 10 m off and from inside, the Thatch Roof Top 6×3 hovers in the gap where the crosshair is, at its 3 m width (and so does the old 1.5 m top's id); a Thatch Roof 6×3 or a ridge held there offers the top, saying so; one click closes it", `${LIB} ${STAND} ${ROOF} ${LOOK} drop(); AG.S.freeBuild = false; g.give('wood', 300); g.give('rope', 300); user();
      const bad = [], panels = [[-1, -4.5, -7], [1, 4.5, -7]];
      for (const [sd, x, z] of panels) { const tg = [sd * 3, 4.5, 0]; B.select('roof63'); B.rot = R + sd * Math.PI / 2; B.lastSnap = null; look([x + sd * 4, z], tg); const r = B.placeGhost(); if (!r || r.why || Math.hypot(...local(r.pos).map((v, i) => v - [x, 3, 0][i])) > 0.05) return 'the panel on the end wall: ' + JSON.stringify(r && { at: local(r.pos), why: r.why }); click(); }
      const stands = [[0, -7], [0, -10], [2, -6], [-8, -6], [-3, 0.5], [0, -0.5]], targets = [[0, 6.3, 0], [0.7, 6.3, 0.5], [-0.8, 6.6, -0.6]];
      for (const id of ['top63', 'topS63', 'roof63', 'ridge63']) for (const st of stands) for (const tg of targets) { const r = ghostAt(id, st, tg);
        if (!r || r.why || r.id !== 'top63' || !r.shown || Math.hypot(r.at[0], r.at[1] - 6, r.at[2]) > 0.05 || (id !== 'top63' && id !== 'topS63' && !r.offered)) bad.push(id + ' from ' + st + ' at ' + tg + ' → ' + JSON.stringify(r && { ...r, at: r.at.map((v) => +v.toFixed(2)), miss: +r.miss.toFixed(2) })); }
      ghostAt('roof63', [0, -7], [0, 6.3, 0]); B.update(0.016); const said = document.getElementById('prompt').textContent;
      if (!/Place Thatch Roof Top 6×3: it closes the gap/.test(said)) bad.push('the prompt said ' + said);
      ghostAt('top63', [0, -7], [0, 6.3, 0]); const before = inv.count('wood'), p = click(); B.recompute();
      const rays = (() => { AG.scene.updateMatrixWorld(true); const T = AG.THREE, rc = new T.Raycaster(), ms = []; rc.layers.enableAll(); for (const q of B.placed) if (q.def.cat === 'Roofs') q.inner.traverse((m) => { if (m.isMesh && m.visible) ms.push(m); }); let miss = 0; for (let x = -4.3; x <= 4.3; x += 0.25) for (let z = -1.3; z <= 1.3; z += 0.37) { rc.set(W(x, 2, z), new V(0, 1, 0)); if (!rc.intersectObjects(ms, false).length) miss++; } return miss; })();
      if (!p || p.id !== 'top63' || p.support < 0.3 || before - inv.count('wood') !== 3 || rays) bad.push('clicked: ' + JSON.stringify({ id: p?.id, at: p && local(p.pos), rot: p && norm(p.rot - R), sup: p?.support, wood: before - inv.count('wood'), rays, roofs: B.placed.filter((q) => q.def.cat === 'Roofs').map((q) => q.id + '@' + local(q.pos).map((v) => v.toFixed(1))) }));
      drop(); return bad.length === 0 || bad.length + ': ' + bad.slice(0, 4).join(' || ');`);
    await t.step("the same house, before: the panels up and the gap open, seen from the ground", `${LIB} ${STAND} ${ROOF} ${LOOK} drop(); AG.S.freeBuild = true; user(); put('roof63', -4.5, 3, 0, -Math.PI / 2); put('roof63', 4.5, 3, 0, Math.PI / 2);
      const i = inv.slots.findIndex((q) => q?.id === 'hammer'); if (i >= 0 && inv.slots[i].worn) g.useSlot(i); AG.setWeather('clear'); AG.snapWeather(); look([1.5, -8], [0, 5.5, 0]); P._cam = P.updateCamera; P.updateCamera = () => {}; await frames(150); return true;`);
    await shot('user-house-open');
    await t.step("…the Thatch Roof Top 6×3 held, aimed into the gap from there: its ghost in the gap", `${LIB.replace(/for \(const q of \[\.\.\.B\.placed\]\) B\.remove\(q, false\);/, '')} ${STAND} ${ROOF} ${LOOK} P.updateCamera = P._cam; g.give('hammer'); if (!g.equippedTool('build')) g.useSlot(inv.slots.findIndex((q) => q?.id === 'hammer')); await frames(30);
      const r = ghostAt('top63', [1.5, -8], [0, 6.3, 0]); P.updateCamera = () => {}; await frames(20); return (r && !r.why && B.ghost.visible) || JSON.stringify(r);`);
    await shot('user-house-top-ghost');
    await t.step("…clicked: closed", `${LIB.replace(/for \(const q of \[\.\.\.B\.placed\]\) B\.remove\(q, false\);/, '')} ${STAND} ${ROOF} ${LOOK} const p = click(); drop(); const i = inv.slots.findIndex((q) => q?.id === 'hammer'); if (i >= 0 && inv.slots[i].worn) g.useSlot(i); await frames(150); return (p?.id === 'top63') || 'placed ' + p?.id;`);
    await shot('user-house-closed');
    await t.eval(`P.updateCamera = P._cam; return true;`);
    await t.step('an opening too wide for one top (12 m, panels 3 m up each side of an 18 m house) shows the top there in red, saying why; a panel held there stacks a course as before', `${LIB} ${STAND} ${ROOF} ${LOOK} drop(); AG.S.freeBuild = true; house(18); for (const z of [-1.5, 1.5]) { put('roof63', -9, 3, z, -Math.PI / 2); put('roof63', 9, 3, z, Math.PI / 2); }
      const r = aim('top63', Math.PI / 2, [1, 8, -11], [0, 7, -1.5], [1, 0, -7]), shown = B.ghost.visible, p = aim('roof63', Math.PI / 2, [12, 7.5, -0.5], [4.5, 7.5, -1.5]); drop();
      return (r && (r.why || '').startsWith('Too wide for one roof top (12.0 m)') && shown && Math.abs(r.at[1] - 6) < 0.01 && p && !p.why && Math.hypot(p.at[0] - 6, p.at[1] - 6, p.at[2] + 1.5) < 0.05) || JSON.stringify({ r, p });`);
    await t.step('free placement (Q) aimed through the gap between the slopes puts the piece in the gap, between them, not on the ground beyond nor on either slope; and it goes up there', `${LIB} ${STAND} ${ROOF} ${LOOK} drop(); AG.S.freeBuild = true; user(); put('roof63', -4.5, 3, 0, -Math.PI / 2); put('roof63', 4.5, 3, 0, Math.PI / 2); const bad = [];
      for (const [st, tg] of [[[0, -7], [0, 6.3, 0]], [[2, -6], [0.7, 6.3, 0.5]], [[-3, 0.5], [0, 6.3, 0]], [[-8, -6], [0, 6.3, 0]]]) { B.select('top63'); B.rot = R + Math.PI / 2; B.free = true; B.freeShown = false; look(st, tg); const r = B.placeGhost();
        if (!r || r.why || Math.hypot(local(r.pos)[0], local(r.pos)[1] - 6) > 0.05) bad.push(st + ' → ' + JSON.stringify(r && { at: local(r.pos).map((v) => +v.toFixed(2)), why: r.why })); }
      const p = click(); drop(); return (bad.length === 0 && p?.id === 'top63') || JSON.stringify({ bad, placed: p?.id });`);
    await t.step("the camera looks up as far as the mouse asks (it comes in towards the shoulder rather than riding up over the ground): pitched up all the way, the crosshair points some 55° up", `${LIB} ${STAND} drop(); standAt(0, -12, 0, 1); const f = AG.camera.getWorldDirection(new V()), up = Math.asin(f.y), over = AG.camera.position.y - AG.heightAt(AG.camera.position.x, AG.camera.position.z);
      return (up > 0.9 && over > 0.4) || JSON.stringify({ up, over });`);
    await t.step("the 6 m house closes as before, two panels and the ridge; and on RPGPP's thatch and shingle panels too (the ridge was refused there as already built), and the roof top between them", `${LIB} ${STAND} ${ROOF} drop(); AG.S.freeBuild = false;
      return roofs([['63', 6, {}], ['63', 6, { inside: true }], ['63', 6, { panel: 'ag.roof-02b-6x3x3-half' }], ['63', 6, { panel: 'ag.roof-01a-6x3x3-half' }], ['63', 9, { panel: 'ag.roof-02b-6x3x3-half' }], ['65', 6, { panel: 'ag.roof-02b-6x5x3-half' }]]);`);
    await t.step('the panels as they stood before: a gap 3 m across along the top of a 9 m house, the sky through it (what the user saw)', `${LIB} ${STAND} ${ROOF} drop(); AG.S.freeBuild = true; house(9); const r = roofUp('63', 9, { open: true }); if (typeof r === 'string') return r; const o = open(9);
      return (o > 100 && Math.abs(r.y - 6) < 0.01) || JSON.stringify({ open: o, y: r.y });`);
    await t.step('a roof top never lies on a panel; a stacked course or a top lies a little proud of the panel under it, so their thatch overlaps without flickering; the first course and the ridge as they were', `${LIB} ${STAND} ${ROOF} drop(); AG.S.freeBuild = true; house(12); const r = roofUp('63', 12); if (typeof r === 'string') return r;
      const lift = (p) => +p.inner.position.y.toFixed(3), first = B.placed.filter((p) => p.id === 'roof63' && Math.abs(Math.abs(local(p.pos)[0]) - 6) < 0.01), up = B.placed.filter((p) => p.id === 'roof63' && Math.abs(Math.abs(local(p.pos)[0]) - 3) < 0.01), ridge = B.placed.filter((p) => p.id === 'ridge63');
      for (const q of ridge) B.remove(q, false); const why = B.invalid(B.piece('top63'), W(3, 3, -1.5), R + Math.PI / 2, true, {}), whyS = B.invalid(B.piece('topS63'), W(2.25, 6, -1.5), R + Math.PI / 2, true, {});
      for (const q of [...B.placed]) B.remove(q, false); house(9); const r9 = roofUp('63', 9); if (typeof r9 === 'string') return r9; const top = B.placed.filter((p) => p.id === 'top63');
      return (first.length === 4 && first.every((p) => lift(p) === 0) && up.length === 4 && up.every((p) => lift(p) > 0.05 && lift(p) < 0.1) && ridge.every((p) => lift(p) === 0) && top.length === 2 && top.every((p) => lift(p) > 0.05) && /Already built/.test(why || '') && /Already built/.test(whyS || ''))
        || JSON.stringify({ first: first.map(lift), up: up.map(lift), ridge: ridge.map(lift), top: top.map(lift), why, whyS });`);
    await t.step("in the hammer's Roofs tab each pitch's pieces come together, in the order they go up: panel, short panel, ridge, one roof top (its widths not in the menu; the old 1.5 and 3 m tops' ids still load), the gable ends", `const { PIECES } = await import('/src/build/pieces.js'); const roofs = PIECES.filter((p) => p.cat === 'Roofs' && !p.pack).map((p) => p.id);
      const menu = B.pieces.filter((p) => p.cat === 'Roofs' && !p.pack).map((p) => p.id), want = ['63', '65', '94', '615'].flatMap((k) => ['roof', 'short', 'ridge', 'top', ...(k === '615' ? [] : ['topSh']), 'end'].map((s) => s + k).concat(k === '94' ? ['end94x6', 'end94x12'] : ['end' + k + 'w', 'end' + k + 'x12']));   // (and the shingle top after the thatch one, and the gable ends for the other widths, Dec)
      const names = ['short63', 'top63', 'end63w'].map((id) => PIECES.find((p) => p.id === id).name), widths = PIECES.find((p) => p.id === 'top63').peaks.map((id) => PIECES.find((p) => p.id === id).peak), old = ['topS63', 'top63', 'topS615', 'top94'].every((id) => PIECES.some((p) => p.id === id));
      return (JSON.stringify(menu.slice(0, want.length)) === JSON.stringify(want) && JSON.stringify(names) === JSON.stringify(['Short Thatch Roof 6×3', 'Thatch Roof Top 6×3', 'Wooden Roof End 9×4.5']) && JSON.stringify(widths) === '[1.5,3,4.5,6,7.5,9]' && old) || JSON.stringify({ menu, names, widths, old });`);
    // (the 9 m house closed, its gable ends 9 m across: outside, and looking up into the top from inside)
    await t.step('(the 9 m house, closed)', `${LIB} ${STAND} ${ROOF} drop(); AG.S.freeBuild = true; house(9); const r = roofUp('63', 9); if (typeof r === 'string') return r; put('end63w', 0, 3, -3); put('end63w', 0, 3, 3); drop();
      const i = inv.slots.findIndex((q) => q?.id === 'hammer'); if (i >= 0 && inv.slots[i].worn) g.useSlot(i); AG.setWeather('clear'); AG.snapWeather(); P._cam = P.updateCamera; P.updateCamera = () => {}; const sp = W(-2, 0, -12); P.spawn(sp.x, sp.z);
      for (let k = 0; k < 150; k++) { AG.camera.position.copy(W(7, 8.5, -15)); AG.camera.lookAt(W(0, 4.5, 0)); await frames(1); } return true;`);
    await shot('roof-top-9m');
    await t.eval(`const H = window._H, W = (x, y, z) => new V(H.x + x, H.y + y, H.z + z); const s = W(-2, 0, 2); P.spawn(s.x, s.z); for (let k = 0; k < 30; k++) { AG.camera.position.copy(W(0.4, 1.6, -2.4)); AG.camera.lookAt(W(0, 6.5, 0.5)); await frames(1); } return true;`);
    await shot('roof-top-9m-inside');
    await t.eval(`P.updateCamera = P._cam; g.give('hammer'); if (!g.equippedTool('build')) g.useSlot(inv.slots.findIndex((s) => s?.id === 'hammer')); for (const q of [...B.placed]) B.remove(q, false); return true;`);

    // ---- 5. free placement on Q
    await t.step('Q with a piece up turns free placement on (and does not kick), shown on screen', `${LIB} ${STAND} AG.S.freeBuild = true; floors(); let kicked = 0; const k0 = g.acts.kick; g.acts.kick = () => { kicked++; };
      B.select('wall'); B.rot = 0; standAt(0, 7, 0, -0.35); await frames(5); I.pressed.add('KeyQ'); await frames(3); g.acts.kick = k0; const hint = document.getElementById('buildMode');
      return (B.free && !kicked && !hint.classList.contains('hidden') && /Free placement/.test(hint.textContent) && /Q to snap again/.test(hint.textContent)) || JSON.stringify({ free: B.free, kicked, hint: hint.className });`);
    await t.step('…the piece goes where the aim lands, not snapped, and follows it smoothly', `${LIB} ${STAND} const out = []; for (const yaw of [0.12, 0.2, 0.28, 0.36]) { P.camYaw = yaw; await frames(12); const a = B.aim(), r = B.placeGhost(); out.push({ d: Math.hypot(r.pos.x - a.p.x, r.pos.z - a.p.z), lag: B.ghost.position.distanceTo(r.pos), snapped: r.snapped, x: local(r.pos)[0] }); }
      const steps = out.slice(1).map((o, i) => Math.abs(o.x - out[i].x)); return (out.every((o) => o.d < 0.05 && !o.snapped && o.lag < 0.1) && steps.every((s) => s > 0.2)) || JSON.stringify(out);`);
    await t.step('…turned finely: the wheel by 5° a notch (less on a trackpad), R held with the mouse as it moves (the camera held still), a tap of R an eighth', `${LIB} ${STAND} const r0 = B.rot; I.wheelPx = 100; await frames(2); const r1 = B.rot; I.wheelPx = 12; await frames(2); const r2 = B.rot;
      const yaw = P.camYaw; I.keys.KeyR = true; await frames(1); I.dx = 40; await frames(2); const r3 = B.rot, yaw2 = P.camYaw; I.keys.KeyR = false; await frames(2); const r4 = B.rot; I.keys.KeyR = true; await frames(2); I.keys.KeyR = false; await frames(2); const r5 = B.rot;
      const d = (a, b) => +(b - a).toFixed(4); return (Math.abs(d(r0, r1) - Math.PI / 36) < 1e-3 && Math.abs(d(r1, r2) - Math.PI / 36 * 0.12) < 1e-3 && Math.abs(d(r2, r3) + 40 * 0.006) < 1e-3 && yaw2 === yaw && r4 === r3 && Math.abs(d(r4, r5) - Math.PI / 8) < 1e-3) || JSON.stringify({ wheel: d(r0, r1), glide: d(r1, r2), drag: d(r2, r3), yaw: [yaw, yaw2], release: d(r3, r4), tap: d(r4, r5) });`);
    await shot('free-wall');
    await t.step('…the rules still hold: a free wall clicked down on the floor stands, held up; one through it is refused; a floor out in the air is refused', `${LIB} ${STAND} B.rot = 0.3; P.camYaw = 0; P.camPitch = -0.35; await frames(12); const r = B.placeGhost(); if (!r || r.why) return 'the wall: ' + (r?.why || 'no ghost');
      const before = new Set(B.placed); I.clicks.push(0); B.update(0.016); I.clicks.length = 0; const w = B.placed.find((q) => !before.has(q)); if (!w) return 'nothing placed'; B.recompute();
      B.lastSnap = null; const again = B.placeGhost(), clash = B.invalid(B.piece('wall'), w.pos.clone().add(new V(0.3, 0, 0.1)), w.rot + 0.2, false, { p: w.pos, piece: w });
      const air = B.invalid(B.piece('floor'), W(0, 4, 9), 0.4, false, { p: W(0, 4, 9) });
      return (w.support > 0.5 && Math.abs(w.rot - B.rot) < 1e-9 && !!clash && /Attach|Nothing holds/.test(air || '')) || JSON.stringify({ sup: w.support, clash, air, again: again?.why });`);
    await t.step('Q again snaps again; and with no piece up Q kicks, as ever', `${LIB} ${STAND} let kicked = 0; const k0 = g.acts.kick; g.acts.kick = () => { kicked++; }; I.pressed.add('KeyQ'); await frames(3); const off = !B.free, hidden = document.getElementById('buildMode').classList.contains('hidden');
      drop(); I.pressed.add('KeyQ'); await frames(3); g.acts.kick = k0; for (const q of [...B.placed]) B.remove(q, false); B.recompute(); return (off && hidden && kicked === 1) || JSON.stringify({ off, hidden, kicked });`);
  },
};
