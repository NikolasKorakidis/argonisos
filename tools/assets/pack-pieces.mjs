// Every building piece of the three building packs (RPGPP_AG, Synty Vikings, Synty Ancient Empire) as a piece the hammer
// can place, for the reviewer to try and choose from (Free build only: build/pieces.js). node tools/assets/pack-pieces.mjs
// From the pack catalogue (everything.mjs: pack/all/catalogue.json, every model on its own) it picks the building pieces
// (leaving out whole buildings and props), names each one's role by its pack and name (a wall, a floor, a roof panel, a
// gable, stairs, a door...: TEMPLATES below), measures each model in a page as the game will load it (its bounds, which way
// a slope rises, a doorway's opening, a roof's underside) and fits it to our build grid by one rule (piece, below; the
// standard in docs/plans/pack-pieces.md): RPGPP_AG is on our 3 m grid at 1:1; Ancient Empire's 2.5 m grid is stretched
// to 3 m across (its storeys stay 3 m high); Vikings' houses are stretched across by 1.2 as well and rounded to the 1.5 m
// grid. Heights are kept as the packs made them (their people are our hero's size, so their doors, fences and steps are
// already his), but for a door shorter than ours (DOOR_H), raised to it.
// Writes src/build/pack-pieces.js (the pieces, read by build/pieces.js) and docs/plans/pack-pieces.md (the reviewer's
// list, with each piece's picture: icons.mjs p_<id>).
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { serve, ROOT } from '../../tests/lib/server.mjs';
import { launch } from '../../tests/lib/harness.mjs';

const CAT = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/models/pack/all/catalogue.json'), 'utf8'));
// per pack: its label in the menu, the short prefix of its ids, scale across and up, and the grid its sizes round to
const PACKS = {
  'rpgpp-ag': { label: 'RPGPP', pre: 'ag', s: [1, 1], q: 0.5, strip: /^rpgpp_ag_/ },
  // (Vikings were scaled by 1.2 up as well until batch 9: their door came out 2.85 m tall to our 2.3, their stick fence,
  // which is our own fence's model, 1.41 m to its 1.2, their houses' walls 2.86 m; the reviewer: "a door, a wall, a floor
  // tile, a step should be the same size whichever pack it comes from")
  polygonvikings: { label: 'Vikings', pre: 'vk', s: [1.2, 1], q: 0.5, qBig: 1.5, strip: /^SM_(Bld_|Prop_)?/ },
  polygonancientempire: { label: 'Empire', pre: 'ae', s: [1.2, 1], q: 0.3, strip: /^SM_(Bld_|Prop_|Env_)?/ },
};
// The kinds of piece (the menu's tabs per pack, in this order) and the templates: how each is placed, held up and walked on
// (build/pieces.js packDef). wall: a wall on the floor's edge (a doorway in it, from its measured opening) · tri: a
// half gable, high at +x · gable: a gable end (a doorway in it too) · trim: what caps a gable's sloping edges · roof: one
// slope, its eave along x, rising to -z · ridge: both slopes, the ridge along x · rafter: a roof panel's or a ridge's frame
// (no shelter) · floor · deck: a floor with its rails above it · stairs · post · beam · ladder · fence · door: into a
// doorway of its size · block: a solid lump with a top to stand on (a Viking house's base, a tower) · canopy: a roof or a
// deck on posts · deco: trims, windows, shutters, ornaments, handrails: on any face of what's built, where you aim
// (our door's height, build/pieces.js; Ancient Empire's small doors are 1.97 m, the hero 1.9: raised to it, and fitted back
// down into the pack's own small doorways as they hang, build.js dress)
const DOOR_H = 2.3;
export const KINDS = ['Walls', 'Floors', 'Roofs', 'Gables', 'Rafters', 'Doors', 'Windows', 'Stairs', 'Beams', 'Fences', 'Trims', 'Big'];

// ---- the role of each model, by pack and name (lower case, words joined by _); null leaves it out
function classify(pack, raw) {
  const n = raw.toLowerCase(), has = (re) => re.test(n);
  if (pack === 'rpgpp-ag') {
    const nm = n.replace(/^rpgpp_ag_/, ''), dims = (nm.match(/_(\d+(?:\.\d)?)x(\d+(?:\.\d)?)(?:x(\d+(?:\.\d)?))?(?=_|$)/) || []).slice(1).map(Number);
    const stone = /^(wall_0[345]|basement_01|floor_0[34]|ceiling_0[34]|chimney|door_frame_0[78]|window_0[67]|wall_connector_corner_03)/.test(nm) || /^roof_end_01_\dx\d_wall_(c|d|e)(_|$)|_wall_(door|window)_0[345]/.test(nm);
    const m = stone ? 's' : 'w';
    if (/^(building_exterior|shed_wood)/.test(nm)) return null;
    if (/^ladder/.test(nm)) return { kind: 'Stairs', tpl: 'ladder', m };
    if (/^balcony_01_\dm_[ab]$/.test(nm)) return { kind: 'Floors', tpl: 'deck', m };
    if (/^balcony_01_\dm_[ab]_roof/.test(nm)) return { kind: 'Roofs', tpl: 'deco', m: 't' };
    if (/^balcony_01_support_a/.test(nm)) return { kind: 'Beams', tpl: 'deco', m };
    if (/^balcony_01_support_b/.test(nm)) return { kind: 'Beams', tpl: 'beam', m };
    if (/^basement_.*corner/.test(nm)) return { kind: 'Walls', tpl: 'post', m };
    if (/^basement/.test(nm)) return { kind: 'Walls', tpl: 'wall', m };
    if (/^(ceiling|floor)_/.test(nm)) return { kind: 'Floors', tpl: 'floor', m };
    if (/^chimney/.test(nm)) return { kind: 'Roofs', tpl: 'block', m: 's' };
    if (/^door_gate_closed/.test(nm)) return { kind: 'Doors', tpl: 'beam', m };
    if (/^door_frame/.test(nm)) return { kind: 'Doors', tpl: 'wall', open: true, m };
    if (/^(door_|door_gate_)/.test(nm)) return { kind: 'Doors', tpl: 'door', m };
    if (/^window/.test(nm)) return { kind: 'Windows', tpl: 'deco', m };
    if (/^fence_.*corner/.test(nm)) return { kind: 'Fences', tpl: 'deco', m };
    if (/^fence/.test(nm)) return { kind: 'Fences', tpl: 'fence', m };
    if (/^gate_small/.test(nm)) return { kind: 'Fences', tpl: 'wall', open: true, m };
    if (/^stockade.*corner/.test(nm)) return { kind: 'Fences', tpl: 'post', m };
    if (/^stockade/.test(nm)) return { kind: 'Fences', tpl: 'fence', m };
    if (/^stockpile_01_stairs/.test(nm)) return { kind: 'Stairs', tpl: 'stairs', m };
    if (/(^|_)handrail/.test(nm)) return { kind: 'Trims', tpl: 'deco', m };
    if (/_roof_support/.test(nm)) return { kind: 'Rafters', tpl: 'deco', m };
    if (/^(gate_balcony|tower_01|stockpile)_.*roof/.test(nm)) return { kind: 'Roofs', tpl: 'deco', m: 't' };
    if (/^(gate_balcony|tower_01|stockpile_02).*platform|^gate_balcony_0[12][ab]$|^stockpile_01$/.test(nm)) return { kind: 'Floors', tpl: 'deck', m };
    if (/^(gate_balcony|tower_01|wall_platform).*support/.test(nm)) return { kind: 'Beams', tpl: 'canopy', walk: false, m };
    if (/^wall_platform_stairs/.test(nm)) return { kind: 'Stairs', tpl: 'stairs', rise: +nm.match(/_(\d)m/)[1], m };
    if (/^wall_platform/.test(nm)) return { kind: 'Floors', tpl: 'floor', m };
    if (/^ladder_tower/.test(nm)) return { kind: 'Stairs', tpl: 'ladder', m };
    if (/^roof_end_01_\dx\d_beam/.test(nm)) return { kind: 'Gables', tpl: /half/.test(nm) ? 'tri' : 'gable', nominal: dims, frame: true, m };
    if (/^roof_end_01_\dx\d_wall_beam/.test(nm)) return { kind: 'Gables', tpl: 'deco', m };
    if (/^roof_end_01_\dx\d_wall_half/.test(nm)) return { kind: 'Gables', tpl: 'tri', nominal: dims, m };
    if (/^roof_end_01_\dx\d_wall/.test(nm)) return { kind: 'Gables', tpl: 'gable', nominal: dims, open: /_door_/.test(nm), m };
    if (/^roof_0\d[a-e]?_(half_)?window|^roof_02_end_0\d_window/.test(nm)) return { kind: 'Windows', tpl: 'deco', m: 't' };
    if (/^roof_support_.*(corner|end)/.test(nm)) return { kind: 'Rafters', tpl: 'deco', m };
    if (/^roof_support_.*half/.test(nm)) return { kind: 'Rafters', tpl: 'rafter', nominal: dims, m };
    if (/^roof_support_.*roof_01b$/.test(nm) || /^roof_support_01_\dx\dx\d(_chimney_01)?$/.test(nm)) return { kind: 'Rafters', tpl: 'ridge', nominal: dims, frame: true, m };
    if (/^roof_support/.test(nm)) return { kind: 'Rafters', tpl: 'deco', m };
    if (/^roof_.*corner/.test(nm)) return { kind: 'Roofs', tpl: 'deco', m: 't' };
    if (/^roof_.*_end_01[ab]?_half/.test(nm)) return { kind: 'Roofs', tpl: 'trim', half: true, nominal: dims, m: 't' };
    if (/^roof_.*_end_01[ab]?$/.test(nm)) return { kind: 'Roofs', tpl: 'trim', nominal: dims, m: 't' };
    if (/^roof_.*_end_0[23]/.test(nm)) return { kind: 'Roofs', tpl: 'deco', m: 't' };
    if (/^roof_.*half/.test(nm)) return { kind: 'Roofs', tpl: 'roof', nominal: dims, m: 't' };
    if (/^roof_/.test(nm)) return { kind: 'Roofs', tpl: 'ridge', nominal: dims, m: 't' };
    if (/^stairs_.*handrail/.test(nm)) return { kind: 'Stairs', tpl: 'deco', m };
    if (/^stairs_interior/.test(nm)) return { kind: 'Stairs', tpl: 'stairs', rise: +nm.match(/_(\d)m/)[1], m };
    if (/^stairs/.test(nm)) return { kind: 'Stairs', tpl: 'stairs', m };
    if (/^support_beam/.test(nm)) return { kind: 'Beams', tpl: 'post', m };
    if (/^wall_connector_(between|corner)/.test(nm)) return { kind: 'Beams', tpl: 'post', m };
    if (/^wall_connector_bottom_corner/.test(nm)) return { kind: 'Beams', tpl: 'deco', m };
    if (/^wall_connector_bottom/.test(nm)) return { kind: 'Beams', tpl: 'beam', m };
    if (/^wall_.*corner/.test(nm)) return { kind: 'Walls', tpl: 'post', m };
    if (/^wall_/.test(nm)) return { kind: 'Walls', tpl: 'wall', open: /_door_/.test(nm) && !/_door_d/.test(nm), m };
    if (/^awning_standing/.test(nm)) return { kind: 'Roofs', tpl: 'canopy', walk: false, roof: true, m: 't' };
    if (/^awning/.test(nm)) return { kind: 'Roofs', tpl: 'deco', m: 't' };
    return { kind: 'Trims', tpl: 'deco', m };
  }
  if (pack === 'polygonvikings') {
    if (has(/boathouse|wharf|crate_base/)) return null;
    if (has(/bld_base/)) return { kind: 'Big', tpl: 'block', big: true, m: 'w' };
    if (has(/guard_tower|bld_tower/)) return { kind: 'Big', tpl: 'block', m: 'w' };
    if (has(/roof_window/)) return { kind: 'Windows', tpl: 'deco', m: 't' };
    if (has(/bld_roof/)) return { kind: 'Roofs', tpl: 'ridge', big: true, m: 't' };
    if (has(/stall_cover/)) return { kind: 'Roofs', tpl: 'canopy', walk: false, roof: true, m: 't' };
    if (has(/bld_door/)) return { kind: 'Doors', tpl: 'door', m: 'w' };
    if (has(/bld_window/)) return { kind: 'Windows', tpl: 'deco', m: 'w' };
    if (has(/archway/)) return { kind: 'Doors', tpl: 'wall', open: true, m: 'w' };
    if (has(/dock_0[12]|fence_platform/)) return { kind: 'Floors', tpl: 'canopy', walk: true, m: 'w' };
    if (has(/dock_03/)) return { kind: 'Floors', tpl: 'floor', m: 'w' };
    if (has(/pole/)) return { kind: 'Beams', tpl: 'post', m: 'w' };
    if (has(/fence/)) return { kind: 'Fences', tpl: 'fence', m: 'w' };
    if (has(/ladder/)) return { kind: 'Stairs', tpl: 'ladder', m: 'w' };
    return { kind: 'Trims', tpl: 'deco', m: 'w' };
  }
  // Ancient Empire
  if (has(/amphitheatre|temp_building|pergola/)) return null;
  const wood = has(/door|fence|trellis|ladder|(^|_)beam_01|ceiling_02|balcony_0[1-3]$|balcony_stairs|balcony_pillar_01|banner/) && !has(/(^|_)wall_/);
  const m = wood ? 'w' : 's';
  if (has(/banner_roof|roof_detail|roof_topper|roof_edge|roof_end_|corner_cap|peak_large_01_trim|thin_large_01_trim/)) return { kind: 'Trims', tpl: 'deco', m: 't' };
  if (has(/ornament|(^|_)trim_|floor_trim|beam_detail|wall_large_cap|pillar_cap|stairs_wall_cap|stairs_wall_0|balcony_stairs/)) return { kind: 'Trims', tpl: 'deco', m };
  if (has(/stairs_wall_edge/)) return { kind: 'Trims', tpl: 'beam', m };
  if (has(/door_monument/)) return { kind: 'Big', tpl: 'block', m };
  if (has(/wall_.*door|glass_door/)) return { kind: 'Walls', tpl: 'wall', open: true, m };
  if (has(/wall_circle/)) return { kind: 'Walls', tpl: 'wall', open: true, m };
  if (has(/(^|_)door/)) return { kind: 'Doors', tpl: 'door', m: 'w' };
  if (has(/pillar_base|pillar_top|pillar_trim|monument_trim|seat_bench_04_pillar/)) return { kind: 'Beams', tpl: 'block', m };
  if (has(/pillar|wall_end|tiny_end|bath_corner/)) return { kind: 'Beams', tpl: 'post', m };
  if (has(/step_0\d_(corner|insert)/)) return { kind: 'Stairs', tpl: 'deco', m };
  if (has(/stair|staris|step_0/)) return { kind: 'Stairs', tpl: 'stairs', m };
  if (has(/side/)) return { kind: 'Gables', tpl: 'tri', m: 's' };
  if (has(/roof_base_corner/)) return { kind: 'Roofs', tpl: 'deco', m: 't' };
  if (has(/roof_base_flat|trellis_roof_0|trellis_roof_large/)) return { kind: has(/trellis/) ? 'Roofs' : 'Roofs', tpl: 'floor', roof: true, m: has(/trellis/) ? 'w' : 't' };
  if (has(/peak/)) return { kind: 'Roofs', tpl: 'ridge', m: 't' };
  if (has(/roof/)) return { kind: 'Roofs', tpl: 'roof', m: 't' };
  if (has(/(^|_)balcony_01$/)) return { kind: 'Floors', tpl: 'deck', m };
  if (has(/ceiling|floor/)) return { kind: 'Floors', tpl: 'floor', m };
  if (has(/beam/)) return { kind: 'Beams', tpl: 'beam', m };
  if (has(/fence/)) return { kind: 'Fences', tpl: 'fence', m: 'w' };
  if (has(/wall|trellis_0|bath_edge/)) return { kind: 'Walls', tpl: 'wall', m };
  return { kind: 'Trims', tpl: 'deco', m };
}

// the sizes RPGPP's names give (its models are named by their size on its grid, as our pieces are): dims "3x3", a length "3m"
function sizes(pack, raw) {
  if (pack !== 'rpgpp-ag') return {};
  const n = raw.toLowerCase(), d = n.match(/_(\d+(?:\.\d)?)x(\d+(?:\.\d)?)(?:x(\d+(?:\.\d)?))?(?=_|$)/), l = n.match(/_(\d+(?:\.\d)?)m(?=_|$)/);
  return { ...(d && { dims: d.slice(1).filter(Boolean).map(Number) }), ...(l && { len: +l[1] }) };
}

// ---- the page: each model measured as the game loads it (assets.js loadPack): its turned bounds, and for a doorway the
// opening, found by rays through the wall's plane on a 5 cm grid
async function page() {
  const THREE = await import('three'), { loadPack } = await import('../../src/assets.js');   // (relative to the page, which is served from this folder)
  const rc = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3(0, 0, 1);
  window.measure = async (job) => {
    const gl = await loadPack(job.f); gl.scene.updateMatrixWorld(true);
    const pos = []; gl.scene.traverse((m) => { if (!m.isMesh) return; const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld), p = g.attributes.position; for (let i = 0; i < p.count; i++) pos.push([p.getX(i), p.getY(i), p.getZ(i)]); });
    const box = (P) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (const p of P) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } return [lo, hi]; };
    const turnP = (P, q) => P.map(([x, y, z]) => { for (let k = 0; k < q; k++) [x, z] = [z, -x]; return [x, y, z]; });   // (a quarter turn about y, as rotateY(π/2) does)
    let [lo, hi] = box(pos), turn = 0;
    const S = () => [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]], mid = () => [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
    const mean = (P, f) => { let s = 0, n = 0; for (const p of P) if (f(p)) { s += p[1]; n++; } return n ? s / n : 0; };
    const t = job.tpl;
    // a slope's or a span's axis: the one along which the height changes most (a slope: from end to end; a ridge: from the
    // middle out). Laid along z, a slope rising towards -z
    const corr = (P, k, abs) => { const c = mid(); let sxy = 0, sxx = 0, syy = 0, my = 0, mx = 0; for (const p of P) { mx += abs ? Math.abs(p[k] - c[k]) : p[k] - c[k]; my += p[1]; } mx /= P.length; my /= P.length; for (const p of P) { const x = (abs ? Math.abs(p[k] - c[k]) : p[k] - c[k]) - mx, y = p[1] - my; sxy += x * y; sxx += x * x; syy += y * y; } return sxy / Math.sqrt(sxx * syy || 1); };
    let P = pos;
    if (['roof', 'rafter', 'stairs'].includes(t)) { if (Math.abs(corr(P, 0)) > Math.abs(corr(P, 2))) turn = 1; P = turnP(pos, turn); [lo, hi] = box(P); const c = mid(); if (mean(P, (p) => p[2] < c[2]) < mean(P, (p) => p[2] > c[2])) { turn += 2; P = turnP(pos, turn); [lo, hi] = box(P); } }
    else if (t === 'ridge') { if (corr(P, 0, true) < corr(P, 2, true)) turn = 1; P = turnP(pos, turn); [lo, hi] = box(P); }
    else if (['wall', 'tri', 'gable', 'trim', 'fence', 'door', 'beam'].includes(t)) { const s = S(); if (s[2] > s[0] * 1.05) { turn = 1; P = turnP(pos, turn); [lo, hi] = box(P); } }
    // (a half gable stands high at +x; a door hangs from x 0, its handle side away from it, which can't be told: as it comes)
    let apex = null;
    if (t === 'tri' || t === 'gable' || t === 'trim') { const c = mid(); let top = -Infinity, ax = 0; for (const p of P) if (p[1] > top - 1e-3) { if (p[1] > top + 1e-3) { top = p[1]; ax = p[0]; } else ax = (ax + p[0]) / 2; } apex = (ax - c[0]) / (S()[0] / 2); if ((t === 'tri' || job.half) && apex < 0) { turn += 2; P = turnP(pos, turn); [lo, hi] = box(P); apex = -apex; } }
    // a doorway: rays along z through the wall's plane, which of them pass; the opening is the clear rectangle round the
    // middle of the wall's foot
    let open = null;
    if (job.open) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3));
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); mesh.updateMatrixWorld(true);
      const step = 0.05, s = S(), nx = Math.round(s[0] / step), ny = Math.round(s[1] / step), clear = (i, j) => { o.set(lo[0] + (i + 0.5) * step, lo[1] + (j + 0.5) * step, lo[2] - 1); rc.set(o, d); rc.far = s[2] + 2; return rc.intersectObject(mesh, false).length === 0; };
      const grid = []; for (let i = 0; i < nx; i++) { grid.push([]); for (let j = 0; j < ny; j++) grid[i].push(clear(i, j)); }
      const j0 = Math.min(ny - 1, Math.round(0.8 / step)); let best = null;
      // (the widest clear column run round any clear foot column, then how high it stays clear)
      for (let i = 0; i < nx; i++) {
        if (!grid[i][j0]) continue; let a = i, b = i; while (a > 0 && grid[a - 1][j0]) a--; while (b < nx - 1 && grid[b + 1][j0]) b++;
        const w = (b - a + 1) * step; if (best && best.w >= w) continue;
        let h = j0; while (h < ny - 1 && grid[Math.floor((a + b) / 2)][h + 1]) h++;
        best = { ox: lo[0] + ((a + b + 1) / 2) * step - mid()[0], w, h: (h + 1) * step };
      }
      if (best && best.w > 0.4 && best.h > 1.2) open = best;
    }
    // a slope's underside: every 0.1 m along z (across x for a gable's cap), how high the first face is from below, the
    // second lowest of five rays spread along the other way (not a dormer's arch over the middle), so the thatch's
    // underside can be found where it crosses the wall (piece below): [z, y] pairs, none where nothing is overhead
    let under = null;
    if (['roof', 'ridge', 'rafter', 'trim'].includes(t)) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3));
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), up = new THREE.Vector3(0, 1, 0), k = t === 'trim' ? 0 : 2, j = 2 - k; mesh.updateMatrixWorld(true); under = [];
      for (let a = Math.ceil(lo[k] * 10) / 10; a <= hi[k]; a += 0.1) {
        const ys = []; for (let i = 1; i <= 5; i++) { o.set(0, lo[1] - 1, 0); o.setComponent(k, a); o.setComponent(j, lo[j] + ((hi[j] - lo[j]) * i) / 6); rc.set(o, up); rc.far = hi[1] - lo[1] + 2; const h = rc.intersectObject(mesh, false)[0]; if (h) ys.push(h.point.y); }
        if (ys.length >= 3) { ys.sort((p, q) => p - q); under.push([+a.toFixed(2), +ys[1].toFixed(3)]); }
      }
    }
    return { size: S(), lo: [...lo], hi: [...hi], turn: turn % 4, apex, open, under, mats: [...new Set((() => { const a = []; gl.scene.traverse((m) => { if (m.isMesh) for (const mt of [].concat(m.material)) a.push(mt.name); }); return a; })())] };
  };
  window.ready = true;
}

// ---- the pieces
const r2 = (v) => Math.round(v * 100) / 100;
const pretty = (pack, name) => {
  const s = name.replace(PACKS[pack].strip, '').replace(/_optimized$/i, ' (light)').replace(/_snow$/i, ' (snow)').replace(/(\d)\.5/g, '$1½').replace(/(\d)x(?=\d)/g, '$1×').replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
};
// A piece from a measured model: [id, file, kind, name, template, quarter turns, box, params, material, extra]. The rule
// (docs/plans/pack-pieces.md, "One size for all"): a model keeps its pack's own scale (P.s: RPGPP 1:1, the others 1.2
// across), and each piece has a module, its size on our grid, which is what snaps and what its name says. Along an axis
// the module frames the model's whole extent (a wall's width and height, a floor, a post's height, a fence's length,
// stairs' rise and run) the model fills it, stretched or squeezed by at most LIM (an RPGPP post of 2.9 m to its 3 m
// storey), else the module is the model's own size to the decimetre; along an axis where the pack's model reaches past
// its module by design (a roof's eaves and its ridge, a gable's edges, a stockade's points, a corner post's arms, log
// ends and rails) it is laid out from the model's own pivot, which the packs put on a grid point (a roof's ridge end, a
// gable's foot), and nothing is squeezed in; across the rest (a wall's thickness, a door's) it is as the pack made it,
// its pivot at the piece's own. The packs' roofs leave room under the thatch for rafters (half a metre where it crosses
// the wall's line), which our walls don't need: roofs, their caps and rafters are set down by it (drop), so the thatch
// rests on the wall as ours always has.
const LIM = 0.1;
const roofing = (name) => (/roof_01/i.test(name) ? 's' : /roof_02/i.test(name) ? 't' : '');   // (RPGPP's roofs 01 shingle, 02 thatch)
function piece(it, c, me, drops = {}) {
  const P = PACKS[c.pack], [sh, sv] = P.s, q = c.big && P.qBig ? P.qBig : P.q, S3 = [sh, sv, sh];
  const L = me.lo.map((v, k) => v * S3[k]), H = me.hi.map((v, k) => v * S3[k]), ext = (k) => H[k] - L[k], [x, y, z] = [0, 1, 2].map(ext);
  const nm = c.nominal || [], o = me.open, t = c.tpl === 'tri' && !nm.length && me.apex !== null && Math.abs(me.apex) < 0.3 ? 'gable' : c.tpl;
  // a module for a size: the one wanted (the pack's name) if the model is within LIM of it, else the grid's (q; a height
  // of a metre or more on half metres, under it on decimetres), else the model's own to the decimetre
  const mod = (s, want, g = q) => { if (want && Math.abs(want / s - 1) <= LIM) return want; const n = Math.max(g, Math.round(s / g) * g); return Math.abs(n / s - 1) <= LIM ? n : Math.max(0.1, Math.round(s * 10) / 10); };
  const modH = (s, want) => mod(s, want, s >= 1 ? 0.5 : 0.1);
  // per axis, how the model's (scaled) coordinate becomes the piece's: v * k + off
  const A = [null, null, null];
  const fill = (k, N, from) => { A[k] = { k: N / ext(k), off: from - L[k] * (N / ext(k)) }; return N; };   // (its extent made [from, from + N])
  const frame = (k, N, from, a) => {   // (its module [a, a + N], from the pivot, laid at [from, from + N]; a: where the pivot is in it, else the best fit)
    if (a === undefined) a = [-N, -N / 2, 0].map((c0) => [c0, Math.abs(L[k] - c0) + Math.abs(H[k] - c0 - N)]).sort((u, v) => u[1] - v[1])[0][0];
    A[k] = { k: 1, off: from - a }; return a;
  };
  const native = (k, at = 0) => { A[k] = { k: 1, off: L[k] <= 1e-3 && H[k] >= -1e-3 ? at : at - (L[k] + H[k]) / 2 }; };   // (its pivot at the piece's, else its middle)
  const base = (k, at = 0) => { A[k] = { k: 1, off: at - L[k] }; };   // (its lowest point at)
  const centre = (k) => { A[k] = { k: 1, off: -(L[k] + H[k]) / 2 }; };
  let p, extra = {}, drop = 0;
  // the thatch's underside where it crosses the wall line at model z (or x) w: how far the pack's roof stands off it
  const under = (w) => { const u = me.under || []; let best = null; for (const [a, yy] of u) if (Math.abs(a - w) <= 0.16 && (best === null || Math.abs(a - w) < Math.abs(best[0] - w))) best = [a, yy]; return best ? Math.max(0, best[1] * sv) : null; };
  // (a height its name gives: filled if the model is within LIM of it, else from the pivot, the rest standing over it)
  const rise = (want) => { if (Math.abs(want / y - 1) <= LIM) return fill(1, want, 0); frame(1, want, 0, 0); return want; };
  const pitch = nm.length ? `${nm[0]}x${nm[1]}` : '';
  switch (t) {
    case 'wall': { const W = mod(x, c.dims?.[0]); fill(0, W, -W / 2); const h = fill(1, modH(y, c.dims?.[1]), 0); centre(2); p = [W, h]; break; }
    case 'tri': {
      if (nm.length) { const w = nm[0] / 2; frame(0, w, -w / 2); p = [w, rise(nm[1])]; }
      else { const w = mod(x); fill(0, w, -w / 2); p = [w, fill(1, modH(y), 0)]; }
      centre(2); break;
    }
    case 'gable': {
      if (nm.length) { frame(0, nm[0], -nm[0] / 2); p = [nm[0], rise(nm[1])]; }
      else { const w = mod(x); fill(0, w, -w / 2); p = [w, fill(1, modH(y), 0)]; }
      centre(2); if (c.frame) extra.frame = 1; break;
    }
    case 'trim': { const [span, rise] = nm, run = span / 2, w = c.half ? run : span; frame(0, w, -w / 2); frame(1, rise, 0, 0); drop = drops[pitch + roofing(it.name)] ?? drops[pitch] ?? 0; centre(2); p = [w, rise]; if (c.half) extra.half = 1; break; }
    case 'roof': case 'rafter': {
      if (nm.length) { const [span, rise, len] = nm, run = span / 2; frame(0, len, -len / 2); const a = frame(2, run, -run); frame(1, rise, 0, 0); drop = drops[pitch + roofing(it.name)] ?? (t === 'roof' ? under(a + run) : null) ?? drops[pitch] ?? 0; p = [len, run, rise]; }
      else { const w = mod(x), run = mod(z); fill(0, w, -w / 2); fill(2, run, -run); base(1); p = [w, run, r2(y)]; }
      break;
    }
    case 'ridge': {
      if (nm.length) { const [span, rise, len] = nm; frame(0, len, -len / 2); const a = frame(2, span, -span); frame(1, rise, 0, 0); const u = [under(a), under(a + span)].filter((v) => v !== null); drop = drops[pitch + roofing(it.name)] ?? (!c.frame && u.length ? u.reduce((s0, v) => s0 + v, 0) / u.length : null) ?? drops[pitch] ?? 0; p = [len, span, rise]; }
      else { const w = mod(x), span = mod(z); fill(0, w, -w / 2); fill(2, span, -span); base(1); p = [w, span, r2(y)]; }
      if (c.frame) extra.frame = 1; break;
    }
    case 'floor': { const w = mod(x, c.dims?.[0]), d = mod(z, c.dims?.[1]); fill(0, w, -w / 2); fill(2, d, -d / 2); A[1] = { k: 1, off: -H[1] }; p = [w, d]; break; }   // (its top at the piece's 0)
    case 'deck': { const w = mod(x, c.len), d = mod(z); fill(0, w, -w / 2); fill(2, d, -d / 2); if (L[1] <= 0 && H[1] >= 0) native(1); else base(1, -0.12); p = [w, d, 0]; break; }   // (its boards' top at 0: the pivot, else 12 cm under the lowest)
    case 'stairs': { centre(0); const up = c.rise ? rise(c.rise) : fill(1, modH(y), 0), run = mod(z); fill(2, run, -run); p = [r2(x), run, up]; break; }
    case 'post': case 'ladder': { const want = c.len ?? c.dims?.[1], h = want ? rise(want) : fill(1, modH(y), 0); native(0); native(2); p = [h, r2(x), r2(z)]; break; }
    case 'beam': { const len = mod(x, c.len); fill(0, len, -len / 2); centre(1); native(2); p = [len, r2(y), r2(z)]; break; }
    // (a fence's length fills its module; its height is as the pack made it, but a stockade's points stand over its
    // module, the height its name gives)
    case 'fence': { const w = mod(x, c.len); fill(0, w, -w / 2); base(1); native(2); p = [w, r2(c.dims?.[1] && y > c.dims[1] && y < c.dims[1] * 1.3 ? c.dims[1] : y)]; break; }
    // (a whole door's height raised to ours, not RPGPP's stable doors' halves: Ancient Empire's small doors)
    case 'door': { base(0); const h = y > 1.6 && y < DOOR_H * 0.92 ? DOOR_H : y; if (h !== y) fill(1, h, 0); else base(1); centre(2); p = [r2(x), r2(h)]; break; }
    case 'block': case 'canopy': { const w = mod(x), d = mod(z); fill(0, w, -w / 2); fill(2, d, -d / 2); base(1); p = [w, r2(y), d]; if (t === 'canopy') { extra.walk = c.walk ? 1 : 0; extra.roof = c.roof ? 1 : 0; } break; }
    default: { centre(0); base(1); centre(2); p = [r2(x), r2(y), r2(z)]; }
  }
  if (t === 'deck') p[2] = r2(H[1] * A[1].k + A[1].off);   // (its rails' top)
  if (drop) A[1].off -= drop;
  const box = [0, 1, 2].flatMap((k) => [L[k] * A[k].k + A[k].off, H[k] * A[k].k + A[k].off]);
  // a doorway, measured from the middle of the model's extent: where it is in the piece
  if (o && (t === 'wall' || t === 'gable')) { const mx = (L[0] + H[0]) / 2; extra.open = [(mx + o.ox * sh) * A[0].k + A[0].off, o.w * sh * A[0].k, (L[1] + o.h * sv) * A[1].k + A[1].off].map(r2); }
  if (drop) extra.drop = r2(drop);
  const id = `${P.pre}.${it.id.split('/')[1].replace(/^(rpgpp-ag-|sm-bld-|sm-prop-|sm-env-|sm-)/, '')}`;
  return [id, 'all/' + it.id, `${P.label} · ${c.kind}`, pretty(c.pack, it.name), t, me.turn, box.map(r2), p.map(r2), c.m, Object.keys(extra).length ? extra : 0];
}

// ---- Names for players (RPGPP's pieces are built in normal play: build/pieces.js packDef). From each model's own name,
// by rule: what it's made of (each RPGPP set is one material: its walls 01 logs, 02 upright logs, 03 stone, 04 cobbles,
// 05 plaster; its roofs 01 shingle, 02 thatch; its floors 01-02 planks, 03-04 stone), what it is, and its size as the
// pack names it (span × rise for a gable or a roof, width × height for a wall). Pieces that come out with the same name
// are told apart by a mark, I, II, III… in the pack's own order; its light versions take their twin's name, "(light)".
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
const WALLS = { '01': 'Log', '02': 'Upright Log', '03': 'Stone', '04': 'Cobble', '05': 'Plaster' }, GABLES = { a: 'Log', b: 'Upright Log', c: 'Stone', d: 'Cobble', e: 'Plaster' };
const half = (v) => v.replace(/-5$/, '½');
function agName(slug, tpl, m, p) {
  const s = slug.replace(/-optimized$/, ''), has = (re) => re.test(s);
  const dm = s.match(/(?:^|-)(\d+(?:-5)?)x(\d+(?:-5)?)(?:x(\d+(?:-5)?))?(?=m?(?:-|$))/), dims = dm ? dm.slice(1).filter(Boolean).map(half) : [];
  const len = s.match(/-(\d+(?:-5)?)m(?:-|$)/)?.[1], m2 = (k) => `${half(k)} m`;
  // (its size: the module it snaps by, piece above, where the pack's name gives another: a fence named 2 m is 3 m from
  // end to end, a stockade 4×6 stands 6 m to its points' feet; a roof, a gable or rafters keep their pitch, span × rise)
  const sz = (v) => { const k = Math.round(v * 10) / 10; return Number.isInteger(k) ? String(k) : Math.abs((k % 1) - 0.5) < 1e-6 ? `${Math.floor(k)}-5` : String(k); }, two = (a, b) => `${half(sz(a))}×${half(sz(b))}`, one = (a) => m2(sz(a));
  let area = dims.length >= 2 ? `${dims[0]}×${dims[1]}` : len ? m2(len) : '';
  if (tpl === 'wall' && !has(/corner/)) area = has(/^basement/) ? one(p[0]) : two(p[0], p[1]);
  else if (tpl === 'floor') area = two(p[0], p[1]);
  else if (tpl === 'fence') area = has(/^stockade/) ? two(p[0], p[1]) : one(p[0]);
  else if ((tpl === 'post' || tpl === 'ladder') && has(/^(support-beam|wall-connector|ladder)/)) area = one(p[0]);
  else if (tpl === 'stairs' && area) area = one(p[2]);
  else if (tpl === 'deck' && has(/^balcony/)) area = one(p[0]);
  const side = has(/-(left|l)(-|$)/) ? 'left' : has(/-(right|r)(-|$)/) ? 'right' : '';
  const and = (...q) => { const [m, ...r] = q.filter(Boolean); return r.length ? `${m}§${r.join(', ')}` : m; }, wood = m === 's' ? 'Stone' : 'Wooden';
  const roofMat = has(/^roof-01|roof-01[a-e]?-/) ? 'Shingle' : 'Thatch', roofLen = dims[2] && dims[2] !== '3' ? `${dims[2]} m long` : '';
  let r;
  if (has(/^basement-0(\d)/)) r = and(`${{ 1: 'Stone', 2: 'Log', 3: 'Upright Log' }[s[10]]} Foundation ${area}`, has(/corner/) && 'corner');
  else if (has(/^wall-0[1-5]-/)) { const M = WALLS[s.slice(5, 7)]; r = has(/corner/) ? `${M} Wall Corner ${area}` : `${M} ${has(/door/) ? 'Door Wall' : has(/window/) ? 'Window Wall' : 'Wall'} ${area}`; }
  else if (has(/^(floor|ceiling)-0\d/)) { const M = +s.match(/-0(\d)/)[1] <= 2 ? 'Plank' : 'Stone', ext = s.match(/ext-\d+-(\w+)/)?.[1]; r = and(`${M} ${has(/^ceiling/) ? 'Ceiling' : 'Floor'} ${area}`, ext && `edge (${ext})`); }
  else if (has(/^chimney/)) r = `Stone Chimney ${Math.round(p[1])} m`;
  else if (has(/^roof-0\d[a-e]?-half-window|^roof-0\d-end-0\d-window|^roof-0\d[a-e]?-half-window/)) r = has(/shutter/) ? 'Roof Window Shutter' : `${roofMat} Roof Window`;
  else if (has(/^roof-0\d-\d+x/)) r = has(/corner/) ? and(`${roofMat} Roof Corner ${area}`, has(/chimney/) && 'chimney hole') : has(/end-01/) ? and(`${roofMat} Roof Edge ${area}`, has(/half/) && 'one side') : has(/end-0\d/) ? `${roofMat} Hip End ${area}` : and(`${roofMat} ${has(/half/) ? 'Roof' : 'Ridge Roof'} ${area}`, has(/chimney/) && 'chimney hole');
  else if (has(/^roof-0\d[a-e]-/)) r = and(`${roofMat} ${has(/half/) ? 'Roof' : 'Ridge Roof'} ${area}`, roofLen, has(/cut/) && 'cut', has(/chimney/) && 'chimney hole');
  else if (has(/^roof-end-01/)) {
    const k = s.match(/-(door|window)-0(\d)[a-e]/), M = k ? WALLS['0' + k[2]] : GABLES[s.slice(-1)] || 'Log';
    r = has(/wall-beam/) ? `Gable Timbers ${area}` : has(/beam/) ? `${has(/half/) ? 'Half ' : ''}Gable Frame ${area}` : has(/half/) ? `${M} Half Gable ${area}` : and(`${M} Gable ${area}`, k && (k[1] === 'door' ? 'door' : 'window'));
  } else if (has(/^roof-support-01/)) r = and(`${has(/half/) ? 'Rafters' : 'Roof Frame'} ${area}`, has(/corner/) && 'corner', has(/end/) && 'end', has(/chimney/) && 'chimney hole');
  else if (has(/^door-frame/)) r = `${wood} Door Frame`;
  else if (has(/^door-gate-closed/)) r = 'Closed Gate';
  else if (has(/^door-gate-small/)) r = and('Small Gate', side);
  else if (has(/^door-gate/)) r = and('Gate', side);
  else if (has(/^door-/)) r = and(has(/-05-/) ? 'Double Door' : 'Door', has(/top/) && 'upper half', has(/bottom/) && 'lower half', side);
  else if (has(/^window/)) r = has(/shutter/) ? and('Shutter', side) : `${wood} Window`;
  else if (has(/^ladder-tower/)) r = `Tower Ladder ${area}`;
  else if (has(/^ladder/)) r = `Ladder ${area || m2(String(Math.round(p[0])))}`;
  else if (has(/handrail/)) r = and(`${has(/^wall-platform-stairs/) ? 'Rampart Stair' : has(/^stairs/) ? 'Stair' : 'Rampart'} Rail${len ? ' ' + m2(len) : ''}`, has(/corner/) && 'corner');
  else if (has(/^stairs-entrance/)) r = 'Entrance Steps';
  else if (has(/^stairs-interior/)) r = `${has(/^stairs-interior-01|^stairs-interior-02[b-e]/) ? 'Turning Stairs' : 'Stairs'} ${area}`;
  else if (has(/^stockpile-01-stairs/)) r = 'Platform Stairs';
  else if (has(/^wall-platform-stairs/)) r = `Rampart Stairs ${area}`;
  else if (has(/^wall-platform.*support/)) r = `Rampart Trestle ${area}`;
  else if (has(/^wall-platform/)) r = and(`Rampart Walk${area ? ' ' + area : ''}`, has(/corner/) && 'corner');
  else if (has(/^balcony-01-support-a/)) r = 'Balcony Bracket';
  else if (has(/^balcony-01-support/)) r = 'Balcony Beam';
  else if (has(/^balcony.*roof/)) r = `Balcony Roof ${area}`;
  else if (has(/^balcony/)) r = `Balcony ${area}`;
  else if (has(/^(gate-balcony|tower-01|stockpile)/)) { const W = has(/^gate/) ? 'Gatehouse' : has(/^tower/) ? 'Tower' : 'Stockpile'; r = has(/roof-support/) ? `${W} Roof Frame` : has(/roof/) ? `${W} Roof` : has(/support/) ? `${W} Trestle` : `${W} Platform`; }
  else if (has(/^awning-standing/)) r = 'Standing Awning';
  else if (has(/^awning/)) r = 'Awning';
  else if (has(/^support-beam/)) r = `Post ${area}`;
  else if (has(/^wall-connector-between/)) r = `Wall Post ${area}`;
  else if (has(/^wall-connector-bottom-corner/)) r = 'Sill Corner';
  else if (has(/^wall-connector-bottom/)) r = 'Sill Beam';
  else if (has(/^wall-connector-corner/)) r = `${m === 's' ? 'Stone ' : ''}Corner Post ${area}`;
  else if (has(/^fence/)) r = has(/corner/) ? 'Fence Corner' : `Fence ${area}`;
  else if (has(/^gate-small/)) r = 'Fence Gate';
  else if (has(/^stockade/)) r = and(`Stockade${area ? ' ' + area : ''}`, has(/corner/) && 'corner', has(/end/) && 'end');
  else r = s.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
  return r.replace(/\s+/g, ' ').trim();   // (§: where the size ends and what's added after a comma begins, for the mark: "Rafters 6×5 II, chimney hole")
}
// Names every RPGPP row (r[3]) in place; returns the ids of the models it has twice (the same mesh in the same box: the
// second of each, which build/pieces.js keeps with Free build only), each named as its first with "(same model)"
function nameAll(rows) {
  const ag = rows.filter((r) => r[0].startsWith('ag.')), slug = (r) => r[0].slice(3);
  const twin = new Map(), seen = new Map();   // (twins: by the model's binary data and its box and template)
  for (const r of ag) { const f = path.join(ROOT, 'assets/models/pack', r[1] + '.glb'); if (/-optimized$/.test(slug(r)) || !fs.existsSync(f)) continue; const b = fs.readFileSync(f), key = createHash('md5').update(b.subarray(20 + b.readUInt32LE(12))).update(JSON.stringify([r[4], r[6], r[7]])).digest('hex'); if (seen.has(key)) twin.set(r, seen.get(key)); else seen.set(key, r); }
  const base = new Map(ag.map((r) => [r, agName(slug(r), r[4], r[8], r[7])])), main = ag.filter((r) => !/-optimized$/.test(slug(r)) && !twin.has(r)), by = new Map();
  for (const r of main) (by.get(base.get(r)) || by.set(base.get(r), []).get(base.get(r))).push(r);
  for (const [nm, list] of by) list.sort((a, b) => slug(a).localeCompare(slug(b), 'en', { numeric: true })).forEach((r, i) => { const [a, b] = nm.split('§'); r[3] = `${a}${list.length > 1 ? ' ' + (ROMAN[i] ?? i + 1) : ''}${b ? ', ' + b : ''}`; r.mark = list.length > 1 ? i + 1 : 0; r.base = nm.replace('§', ', '); });
  const of = new Map(main.map((r) => [slug(r), r]));
  for (const r of ag) if (/-optimized$/.test(slug(r))) { const t = of.get(slug(r).replace(/-optimized$/, '')); r[3] = `${t ? t[3] : base.get(r).replace('§', ', ')} (light)`; r.base = r[3]; r.mark = 0; }
  for (const [r, t] of twin) { r[3] = `${t[3]} (same model)`; r.base = r[3]; r.mark = 0; }
  return [...twin.keys()].map((r) => r[0]);
}

// ---- run (--names: only names the pieces again, from the pieces as they are, without measuring them)
const NAMES = process.argv.includes('--names');
let out = [], left = [], failed = [];
if (NAMES) out = (await import('../../src/build/pack-pieces.js')).PACK_PIECES.map((r) => [...r]);
else {
  const want = CAT.items.filter((it) => PACKS[it.id.split('/')[0]] && it.kind === 'Buildings').map((it) => ({ it, c: { pack: it.id.split('/')[0], ...sizes(it.id.split('/')[0], it.name), ...(classify(it.id.split('/')[0], it.name) || { skip: true }) } }));
  left = want.filter((w) => w.c.skip); const take = want.filter((w) => !w.c.skip);
  const server = await serve(), browser = await launch(), tab = await browser.newPage();
  tab.on('pageerror', (e) => console.error('page:', e.message));
  const html = `<!doctype html><meta charset="utf-8"><script type="importmap">{ "imports": { "three": "/vendor/three/three.module.js" } }</script><script type="module">(${page})()</script>`;
  await tab.route('**/tools/assets/__pieces.html', (rt) => rt.fulfill({ contentType: 'text/html', body: html }));
  await tab.goto(server.url + '/tools/assets/__pieces.html'); await tab.waitForFunction(() => window.ready, null, { timeout: 60000 });
  const got = [];
  for (const { it, c } of take) {
    try { const me = await tab.evaluate((j) => window.measure(j), { f: 'all/' + it.id, tpl: c.tpl, open: !!c.open, half: !!c.half }); if (c.open && !me.open) c.open = false; got.push([it, c, me]); }
    catch (e) { failed.push(`${it.id}: ${e.message.split('\n')[0]}`); }
  }
  await browser.close(); server.close();
  // how far each pitch's roofs stand off the wall, the middle of its panels' and ridges' own: all of one pitch and
  // roofing (shingle, thatch) set down alike, so a row of its kinds lines up, and its caps and rafters with them
  const by = {}; for (const [it, c, me] of got) if ((c.tpl === 'roof' || (c.tpl === 'ridge' && !c.frame)) && c.nominal?.length) { const d = piece(it, c, me)[9]?.drop, k = `${c.nominal[0]}x${c.nominal[1]}`; if (d) for (const key of [k, k + roofing(it.name)]) (by[key] ||= []).push(d); }
  const drops = Object.fromEntries(Object.entries(by).map(([k, v]) => [k, v.sort((a, b) => a - b)[Math.floor(v.length / 2)]]));
  for (const [it, c, me] of got) out.push(piece(it, c, me, drops));
}
const twice = nameAll(out);
// in the menu's order: pack, then kind, then name
const PO = Object.values(PACKS).map((p) => p.label), ko = (k) => { const [a, b] = k.split(' · '); return PO.indexOf(a) * 100 + KINDS.indexOf(b); };
out.sort((a, b) => ko(a[2]) - ko(b[2]) || (a.base ?? a[3]).localeCompare(b.base ?? b[3], 'en', { numeric: true }) || (a.mark || 0) - (b.mark || 0));   // (I, II… in order, not as letters)
const js = `// The building pieces of the three building packs (RPGPP_AG, Synty Vikings, Synty Ancient Empire), for the reviewer to try
// with Free build on (build/pieces.js packDef). Made by tools/assets/pack-pieces.mjs from the pack catalogue: don't edit by
// hand, run it again. Each: [id, model, menu category, name, template, quarter turns, box [x0, x1, y0, y1, z0, z1] the model
// is fitted into, the template's sizes, material (w wood, s stone, t roofing), extra (open: a doorway [middle, width,
// height]; frame: a frame without a body; walk, roof: a canopy's top to stand on or shelter under; half)]
export const PACK_PIECES = [
${out.map((r) => '  ' + JSON.stringify(r).replace(/"/g, "'") + ',').join('\n')}
];
// RPGPP's models it has twice under two names (the second of each: Free build only)
export const TWICE = ${JSON.stringify(twice).replace(/"/g, "'")};
`;
fs.writeFileSync(path.join(ROOT, 'src/build/pack-pieces.js'), js);
// the reviewer's list (measured only: --names leaves it as it is)
if (!NAMES) {
const byPack = {}; for (const r of out) (byPack[r[2].split(' · ')[0]] ||= []).push(r);
const fmt = (b) => `${r2(b[1] - b[0])} × ${r2(b[3] - b[2])} × ${r2(b[5] - b[4])}`;
const TPL = { wall: 'wall', tri: 'half gable', gable: 'gable end', trim: 'gable cap', roof: 'roof panel', ridge: 'ridge (both slopes)', rafter: 'rafters', floor: 'floor', deck: 'deck', stairs: 'stairs', post: 'post', beam: 'beam', ladder: 'ladder (no climbing)', fence: 'fence', door: 'door', block: 'block', canopy: 'on posts', deco: 'trim (on any face)' };
let md = `# Pack building pieces: the reviewer's list

Status: **RPGPP chosen** (batch 8): every RPGPP piece is now built in normal play, learned once you have a workbench
and placed within 20 m of one like our own pieces, in our own tabs by kind (Walls, Stone, Floors, Roofs, Gables, Beams,
Fences, Decor), named for players by rule (\`agName\` in \`tools/assets/pack-pieces.mjs\`),
each with a cost and hit points by its kind and size (\`packCost\` in \`src/build/pieces.js\`); its light
versions and the few models it has twice stay with Free build. Vikings and Ancient Empire are still on trial as below
(26 Nov). Every building piece of RPGPP_AG, Synty Vikings and Synty Ancient Empire is in the game
as a piece the hammer can place, **only with the dev tools' Free build on** (Esc → Dev tools → Free crafting and building), each pack in tabs
of its own in the hammer's menu ("RPGPP · Walls", "Vikings · Roofs", "Empire · Stairs"…). Tick the ones that stay
(\`[x]\`); the rest go. Their textures become stylised texels afterwards.

## One size for all (Dec)

The user (Dec): "when one piece is 3 m × 2 and the other piece is also 3 m × 2 from the other pack, when I put them
side by side, they're not equal size". Yesterday's pass (caf797d) read the sizes off the models' bounds; measured in
the game, the drawn models and the names didn't agree with them or with each other:

| What | Before | Now |
|---|---|---|
| Our walls (Wooden Wall 3×3, 3×1, 1.5×3, window wall) | RPGPP's own log wall drawn 3.3 m wide, 0.3 thick, 4 cm into the floor | 3 × 3 × 0.46, as RPGPP's Log Wall 3×3 I |
| Our Wooden Wall 1.5×3 | drawn 1.8 m wide | 1.5 m |
| Our stockade (and its gate) | 4.1 m tall | 4.72 to its points, as RPGPP's Stockade 4×4 (4 m to the points' feet, where both snap) |
| Our vertical beam | 0.26 m thick | 0.44, as RPGPP's Post 3 m I |
| Our door frame | squeezed to 0.3 m thick (0.58) | as RPGPP's Wooden Door Frame V |
| Roofs, ours and RPGPP's | squeezed into one box per pitch: 84 to 90 % of their height and 71 to 86 % of their depth (the long-eaved ones 58 %), the eaves cut short | as the pack made them, their eaves out over the wall, set down 0.46 to 0.72 m (by pitch and roofing) so the thatch rests on the wall |
| Gables (RPGPP's and ours) | squeezed 6.8 → 6 m across (88 %), their edges no longer under the eaves | 6.8 m, 0.4 m reaching out under the eaves each side |
| Roof edges (caps) | 65 to 91 % across | as the pack made them |
| RPGPP Fence 2 m I, II | 3 m between snaps | named Fence 3 m |
| RPGPP Fence 2 m III to VI | 4.5 m between snaps | named Fence 4½ m |
| RPGPP floors and ceilings named 1½×3 | three are 1.5 × 1.5, two 3 × 1.5 | named so |
| RPGPP Door Wall 3×4 IV (each set) | the 1 m over a doorway | named Door Wall 3×1 |
| RPGPP Balcony 4 m | 5 m between snaps | named 5 m |
| RPGPP Stockade 4×6, 2×6, 4×4 | snapped at the points' tips (6.92, 4.72) | at the name's height, the points over it |
| RPGPP corner posts, wall corners, braced posts | centred on their snap point (an L-shaped corner 0.65 m off the corner) | their foot on it, as the pack put it |
| RPGPP Stairs 3 m, Rampart Stairs 2 m II | stretched 12 % up to fill a rise they already had (to the newel's top) | their own rise |
| RPGPP Entrance Steps II to IV | squeezed to 1 m up (II, III) | 1.2 and 1.4 m up, as they are |

**The standard.** The hero is 1.99 m to the top of his hair (the man; the woman a little less). The grid is 3 m, half
metres for the narrow pieces (RPGPP's is the same grid: its walls are exactly 3.00 × 3.00 m, so it is our scale, 1:1).
A storey is 3 m: a wall 3 m high on a floor whose top is the wall's foot. A doorway is at least 1.4 × 2.3 m (ours 1.4 ×
2.3, RPGPP's frames 1.55 × 2.4 and 1.75 to 2.35 wide in its door walls), so the hero passes with a hand's breadth to
spare over his head. A fence is 1.2 to 1.5 m high (his hip to his chest), a field gate 1.4; a stockade 4 or 6 m to its
points' feet. A step rises 17 to 20 cm and runs 23 to 28 cm. Roofs come in four pitches, span × rise over a 3 m wide
panel: 6×1.5 (27°), 6×3 (45°), 9×4 (42°) and 6×5 (59°). Posts and beams are a storey (3 m) or 4 m.

**The rule** (\`piece\` in \`tools/assets/pack-pieces.mjs\`, for every pack; our own pieces drawn with RPGPP's models
take its twin's box, \`twin\` in \`src/build/kit.js\`):
- A model keeps its pack's scale: RPGPP 1:1; Ancient Empire 1.2 across (its 2.5 m grid to our 3 m, its 3 m storeys
  kept), Vikings likewise (not modular: house bases and the roofs to fit them, rounded to 1.5 m).
- Each piece has a **module**, its size on the grid: what it snaps by and what its name says. It comes from the
  pack's name where the model agrees with it (RPGPP names its models by size: wall 3x3, roof 6x3x3, stockade 4x6, post
  3m), else from the model rounded to the grid.
- Along an axis where the module is the model's whole extent (a wall's width and height, a floor, a post's height, a
  fence's length, stairs' rise and run) the model fills it, stretched or squeezed by **at most 10 %** (RPGPP's 2.9 m
  post to its 3 m storey, a fence's rails to 3 m); more than that and the module is the model's own size to the
  decimetre, and the name says so.
- Along an axis where the model reaches past its module by design (a roof's eaves and ridge, a gable's edges, a
  stockade's points, a corner post's arms, a fence's knots, rails, log ends) it is laid out from its own pivot, which
  the packs put on a grid point (a roof's ridge end, a gable's foot, a corner), and nothing is squeezed in.
- Across the rest (a wall's or a door's thickness) it is as the pack made it.
- RPGPP's roofs leave room under the thatch for its rafters (0.46 to 0.72 m where it crosses the wall's line); our walls
  carry the thatch themselves, so every roof, ridge, roof edge and set of rafters of one pitch and roofing is set down
  by the same measured amount and the thatch rests on the wall, as ours always has.
- Kept as they were: our two stairs (1.5 m up over 2 and 3 m up over 4, 2 m wide: RPGPP's Entrance Steps and Stairs
  3 m are 2.5 and 2.24 wide and run 2.6 and 5 m), our 6×1.5 roof and gable (RPGPP has no such pitch: the 6×3 laid
  lower), our fence (2 m, the Vikings' 3 m stick fence drawn along it) and horizontal beam (RPGPP's is 2.15 m); and
  Ancient Empire's small doors, 1.97 m, raised to our 2.3 m.

Saved bases: pieces are saved by place, turn and kind, and none of ours moved a snap point; of RPGPP's only the
stockades' tops (now at the 4 and 6 m their names give, not the points' tips), the Entrance Steps II to IV's tops
(their own 1.2 and 1.4 m), the stone foundation corners' and two ladders' tops and the balconies' and platforms' rail
tops did, so a base loads as it stood, only drawn true.

What each kind does in the game (the "As" column): walls, floors, roofs, gables, stairs, beams and fences snap and hold
each other up as our own pieces do; a door goes into a doorway of about its size and is stretched to fill it; a **trim**
(windows, shutters, ornaments, handrails, roof details) goes on any face of what's built, where you aim; a **block** is
solid with a top to stand on (the Viking house bases have their doors drawn on: you can't go in); ladders can't be
climbed (the game has no climbing, nor has Valheim). Left out: whole buildings (RPGPP's houses and sheds, Vikings' boat
houses and wharf, Ancient Empire's town blocks, amphitheatre and pergola) and the Vikings' crate.

What doesn't fit, and how it's placed instead:
- **RPGPP's L- and U-shaped stairs** (stairs interior 01, 02b–e, wall platform stairs 01b/c, 02b/c) walk as one straight ramp
  across their box; only the straight flights (02a, entrance, wall platform 01a/02a) match their steps.
- **Roof corners and hip ends** (RPGPP roof corner/end 02–03, Ancient Empire roof base corner) and the **towers' and
  balconies' roofs** have no template of their own: they go as trims (where you aim) and give no shelter.
- **Ancient Empire's plain walls, steps and roof sides** show the whole texture atlas across each face in the pack (the
  pack means them to take a plaster material): they get its white plaster instead.
- **Snow** (Vikings) and **light** (RPGPP's optimised, a few triangles) versions are in as their own pieces.
- **Gates** (RPGPP's door gates, Ancient Empire's fence gate) hang as doors only in a doorway about their width (the
  RPGPP gate frames, Ancient Empire's double doorways); the fence gate stands as a fence.

Pictures: \`assets/ui/pack/icons/p_<id>.webp\` (pack art, so not in the public repo: \`node tools/assets/icons.mjs\` makes them).

`;
for (const [pk, rows] of Object.entries(byPack)) {
  md += `## ${pk} (${rows.length})\n\n`;
  const kinds = {}; for (const r of rows) (kinds[r[2].split(' · ')[1]] ||= []).push(r);
  for (const [k, list] of Object.entries(kinds)) {
    md += `### ${pk} · ${k} (${list.length})\n\n| Keep | Piece | As | Size in game (m) | Model | Picture |\n|---|---|---|---|---|---|\n`;
    for (const r of list) md += `| [ ] | ${r[3]} | ${TPL[r[4]]}${r[9]?.open ? ' (doorway)' : ''} | ${fmt(r[6])} | \`${r[1].replace(/^all\//, '')}\` | ![](../../assets/ui/pack/icons/p_${r[0]}.webp) |\n`;
    md += '\n';
  }
}
md += `## Left out (${left.length})\n\n${left.map((w) => `- \`${w.it.id}\` (${w.it.sub})`).join('\n')}\n`;
if (failed.length) md += `\n## Couldn't be measured (${failed.length})\n\n${failed.map((f) => `- ${f}`).join('\n')}\n`;
fs.writeFileSync(path.join(ROOT, 'docs/plans/pack-pieces.md'), md);
}
const counts = {}; for (const r of out) counts[r[2]] = (counts[r[2]] || 0) + 1;
console.log(`${out.length} pieces (${left.length} left out, ${failed.length} failed) → src/build/pack-pieces.js, docs/plans/pack-pieces.md`);
for (const [k, n] of Object.entries(counts)) console.log(`  ${k}: ${n}`);
