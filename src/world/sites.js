// Where the places of the trial stand. Found from the seed with the same pure functions in every thread (the terrain
// workers import this too), so the ground under each site is flattened identically everywhere and trees keep off it.
//   temple:   the Ancient Temple of Zeus, on a hill of its own out in the meadows: pray for his blessing, offer the bosses' heads
//   house:    an abandoned farmhouse in the meadows, worth searching
//   olives:   five ancient olive trees in Pedias with marks carved in their bark (three pieced together → the Labyrinth)
//   labyrinth: the Minotaur's great maze round his arena (maze.js), in the Dead Lands beyond the eastern hills (dead-form.js)
//   caves:    four Giant caves in the Yleos hills, one carving in each (three together → the Chimera's lair)
//   chimera:  the Chimera's lair, on a burnt shoulder of mountain at the very south of the island (lair-form.js)
//   peak:     Olympos, one great snowy mountain in the far hills, kept clear of all the places above
//   town:     an abandoned little town on level meadow, its streets, square and houses from the team's packs
//   spots:    small scenes about the island (a roadside shrine, a lost cart, a shepherd's camp, a well...)
//   mtn:      places to stop on the way up Olympos (a ledge with a bench and a shrine, a spring, votive columns, a nest)
// and, once they are all laid out, the river (river.js)
import { heightAt, biomeWeights, addPad, removePad, removeCave, hash2, WORLD, setPeak, routeAt, landness, setDetail, addCave, caveWorld, caveLocal, caveCut, CAVE_FORM, PEAK } from './gen.js';
import { layRiver, riverWet, RIVER } from './river.js';
import { LAB } from './maze.js';
import { DEAD, ROAD, layDeadLands, deadWorld } from './dead-form.js';
import { LAIR, WAY, layLair, lairWorld } from './lair-form.js';

const slopeAt = (x, z) => Math.hypot(heightAt(x + 2, z) - heightAt(x - 2, z), heightAt(x, z + 2) - heightAt(x, z - 2)) / 4;
const _w = { p: 0, y: 0, v: 0, r: 0 };
// Best spot on a ring segment by a score; deterministic (fixed sample pattern)
function find({ r0, r1, a0 = 0, a1 = Math.PI * 2, n = 260, score, salt = 0 }) {
  let best = null, bs = -Infinity;
  for (let i = 0; i < n; i++) {
    const a = a0 + (a1 - a0) * hash2(i * 1.37 + salt, 3.1 + salt), r = r0 + (r1 - r0) * hash2(i * 2.11 - salt, 7.7 + salt);
    const x = Math.cos(a) * r, z = Math.sin(a) * r, h = heightAt(x, z); if (h < 2) continue;
    const s = score(x, z, h, biomeWeights(x, z, _w), slopeAt(x, z)); if (s > bs) { bs = s; best = { x, z, y: h }; }
  }
  return best;
}
const far = (list, x, z, d) => list.every((s) => Math.hypot(s.x - x, s.z - z) > d);
// (the same, the Labyrinth's flat ground counted on top: it is far broader than any other place, LAB.pad, and only the
// places laid out after it ask, so where they stood before it grew they stand still)
const clearLab = (x, z, d) => Math.hypot(OLD_LAB.x - x, OLD_LAB.z - z) > d + OLD_LAB.r;
// Where the Labyrinth stood until the 19th of December (layout 11 and before), in the meadow across the river: too near
// the start, and seen from it. Every place laid out after it kept off it and was measured over its levelled ground, so it
// is still laid there while they are placed, and taken away again once they all stand, and the field is meadow.
export const OLD_LAB = { x: -330, z: -620, r: LAB.pad[1], y: 0 };

// And where the Chimera's shrine and the southern Giants' cave stood until the 20th of December (layout 12 and before):
// the shrine in the eastern forest, the cave (the second of the four) where the Chimera's country now is. Both are laid
// there still while everything else is placed, and taken to where they now stand at the very end, for the same reason.
export const OLD_SHRINE = { x: 0, z: 0, y: 0, r: 36 }, OLD_CAVE = { x: 0, z: 0, y: 0, r: 13, rot: 0, form: null };
// Where that cave is now: at the island's northern end, under Olympos's north-western foot (clear of the massif, its cliffs
// and its path), in the last woods above the beach
const NORTH = { x: -234, z: -1212 };

export const SITES = { temple: null, house: null, olives: [], labyrinth: null, caves: [], chimera: null, peak: null, town: null, spots: [], mtn: [] };
const clears = [];   // [x, z, r]: no trees or rocks inside
// The temple's hill (below): how far its middle stands in front of the temple's (along the way it faces), the radius of
// its flat top and of its foot, how much higher its top is than the temple's old pad, and how wide a strip the sacred
// way down its front keeps clear (structures.js paves the top and the way by these)
export const HILL = { z: 5, r0: 54, r1: 98, rise: 6, way: 5 };
function pad(s, r0, r1, kind, y = s.y) { s.y = y; s.r = r1; s.kind = kind; s.pad = addPad(s.x, s.z, r0, r1, y); clears.push([s.x, s.z, r1 * 0.95]); return s; }
// A Giant's cave dug in the hillside its site (c, the i-th) stands on: the way the land falls there, the hill over it, the den
function digCave(c, i) {
  let gx = 0, gz = 0; for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, h = heightAt(c.x + Math.cos(a) * 24, c.z + Math.sin(a) * 24); gx -= Math.cos(a) * h; gz -= Math.sin(a) * h; }
  c.rot = Math.atan2(gx, gz); c.form = addCave(c.x, c.z, c.y, c.rot, 11 + i * 37.1, i); const at = (u, v) => caveWorld(c.form, u, v), F = CAVE_FORM;
  const [dx, dz] = at(0, F.VC + 2.5); c.den = { x: dx, z: dz };
  clears.push([...at(0, F.VC), 14], [...at(0, F.MZ + 6), 13]); for (let v = F.MZ + 8; v < F.MZ + 30; v += 4) clears.push([...at(0, v), 2.8]);
}

{
  // the Ancient Temple: a gentle rise 230-320 m from where you wake, in Pedias, to be found by exploring
  const t = find({ r0: 230, r1: 320, score: (x, z, h, w, sl) => (w.p > 0.9 ? 0 : -99) + h * 0.15 - sl * 30 });
  SITES.temple = pad(t, 18, 30, 'temple', t.y + 0.3);
  // an abandoned farmhouse, 160-260 m out, on flat meadow
  const hs = find({ r0: 160, r1: 260, salt: 2, score: (x, z, h, w, sl) => (w.p > 0.9 ? 0 : -99) - sl * 40 + (far([SITES.temple], x, z, 120) ? 0 : -99) });
  SITES.house = pad(hs, 12, 22, 'house');
  // the Labyrinth's old field (OLD_LAB, above): levelled at its own mean height (measured within 101 m), as it was
  { const { x, z } = OLD_LAB; let h = 0, n = 0; for (let r = 0; r <= 101; r += 10) for (let a = 0; a < 6.283; a += r ? 10 / r : 7) { h += heightAt(x + Math.cos(a) * r, z + Math.sin(a) * r); n++; }
    OLD_LAB.y = h / n; OLD_LAB.pad = addPad(x, z, LAB.pad[0], LAB.pad[1], OLD_LAB.y); }
  // five marked olive trees across Pedias
  for (let k = 0; k < 5; k++) {
    const o = find({ r0: 110, r1: 420, a0: k * 1.2566, a1: (k + 1) * 1.2566, salt: 10 + k, n: 120, score: (x, z, h, w, sl) => (w.p > 0.85 ? 0 : -99) - sl * 25 + (far([SITES.temple, SITES.house], x, z, 60) && clearLab(x, z, 60) ? 0 : -99) });
    if (o) SITES.olives.push(pad(o, 4, 9, 'olive'));
  }
  // four Giant caves in the Yleos hills, spread around the ring, on hillsides
  for (let k = 0; k < 4; k++) {
    const c = find({ r0: 600, r1: 1150, a0: k * 1.5708 - 0.6, a1: k * 1.5708 + 0.6, salt: 20 + k, n: 200, score: (x, z, h, w, sl) => (w.y > 0.85 ? 0 : -99) + Math.min(sl, 0.5) * 10 + h * 0.03 });
    if (c) SITES.caves.push(pad(c, 7, 13, 'cave'));
  }
  // the Chimera's shrine: deep in the forest, on fairly level ground
  const C = find({ r0: 750, r1: 1150, salt: 30, score: (x, z, h, w, sl) => (w.y > 0.92 ? 0 : -99) - sl * 30 + (far(SITES.caves, x, z, 200) ? 0 : -99) });
  SITES.chimera = pad(C, 22, 36, 'chimera');
  // Olympos: deep in the hills, inland, as far as it can stand from every other site; switched on only now, so the
  // ground under the sites above was measured without it and nothing moved. ROOM is the room kept round it, its radius
  // when it was first laid out: the massif has grown since (PEAK.r), but measuring by ROOM keeps it, the town and the
  // small scenes where they were, and the nearest of them still stands clear of its foot.
  const ROOM = 420; let pk = null, best = -1;
  for (let i = 0; i < 2400; i++) {
    const a = (Math.floor(i / 6) / 400) * Math.PI * 2, r = [1150, 1080, 1010, 950, 900, 850][i % 6], x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (biomeWeights(x, z, _w).y < 0.85 || landness(x, z) < 2.2) continue;
    const d = Math.min(...[SITES.temple, SITES.house, SITES.chimera, ...SITES.olives, ...SITES.caves].filter(Boolean).map((s) => Math.hypot(s.x - x, s.z - z)));   // (not the Labyrinth's old field: it came later, 2 Dec, and Olympos stays where it stood)
    if (d > ROOM + 60 && d > best) { best = d; pk = { x, z }; }
  }
  // the abandoned town and the small scenes: placed now, by the land as it is before the mountain rises (and kept off
  // its slopes), so the places above and Olympos itself stay just where they were
  const trial = [SITES.temple, SITES.house, OLD_LAB, SITES.chimera, ...SITES.olives, ...SITES.caves].filter(Boolean);
  const clearOf = (x, z, d) => far(trial, x, z, d) && clearLab(x, z, d - 40) && (!pk || Math.hypot(pk.x - x, pk.z - z) > ROOM + 80);
  // (how uneven the ground is round a spot: the most it rises or falls within r)
  const rough = (x, z, r) => { const h = heightAt(x, z); let m = 0; for (let i = 0; i < 8; i++) m = Math.max(m, Math.abs(heightAt(x + Math.cos(i * 0.785) * r, z + Math.sin(i * 0.785) * r) - h)); return m; };
  const T = find({ r0: 380, r1: 760, salt: 40, n: 320, score: (x, z, h, w, sl) => (w.p > 0.8 ? 0 : -99) - rough(x, z, 30) * 3 - sl * 20 + (clearOf(x, z, 160) ? 0 : -99) });
  if (T && T.y > 3) SITES.town = pad(T, 38, 52, 'town');
  for (let k = 0; k < 12; k++) {
    const placed = [...trial, SITES.town, ...SITES.spots].filter(Boolean);
    const o = find({ r0: 120, r1: 1050, a0: k * 0.5236, a1: (k + 1) * 0.5236, salt: 50 + k, n: 90, score: (x, z, h, w, sl) => -rough(x, z, 7) * 4 - sl * 20 + (clearOf(x, z, 70) && far(placed, x, z, 90) ? 0 : -99) });
    if (o && o.y > 2.5) SITES.spots.push(Object.assign(pad(o, 5, 11, 'spot'), { v: k % 8 }));
  }
  // The temple's hill: its pad raised HILL.rise metres into a broad hill, flat on top for the temple and its marble
  // precinct (structures.js lays both out on it), sloping gently down all round. Raised only now, when every place above
  // has been chosen (none of them by this height: the nearest, the farmhouse, stands well beyond its foot), so nothing
  // moves; nothing grows on its top or on the sacred way down its front, and the woods keep back to its foot (its
  // radius sets its glade, flora.js), so the hill stands clear in the meadow.
  { const T = SITES.temple, sn = Math.sin(Math.atan2(-T.x, -T.z)), cs = Math.cos(Math.atan2(-T.x, -T.z)), at = (z) => [T.x + z * sn, T.z + z * cs];
    T.y += HILL.rise; T.r = HILL.r1; const [hx, hz] = at(HILL.z); addPad(hx, hz, HILL.r0, HILL.r1, T.y); clears.push([hx, hz, HILL.r0 + 2]);
    for (let z = HILL.z + HILL.r0; z < HILL.z + HILL.r1 + 8; z += 5) clears.push([...at(z), HILL.way]); }
  // The Giants' caves: each in a hill of its own (gen.js addCave), its mouth looking down the hillside the cave was found
  // on (the way the land falls, measured on a ring round it) and the hill rising behind. Raised only now, like the
  // temple's, so nothing above moves (the nearest place to any of them stands well beyond its hill). Nothing grows in the
  // cave, in front of its mouth or on the path worn down from it; the hill's slopes keep the forest.
  SITES.caves.forEach(digCave);
  // (a small flat top for the altar and its ring of stones, the middle of the summit's floor levelled; setPeak lays the ways
  // up too, the first ending there: gen.js layWays)
  if (pk) { setPeak(pk.x, pk.z); const y = heightAt(pk.x, pk.z) - 1.2; addPad(pk.x, pk.z, 8.5, 13, y); SITES.peak = { x: pk.x, z: pk.z, y, kind: 'peak', r: 12 }; clears.push([pk.x, pk.z, 22]); }
  // (Patch 24) places to stop on the way up Olympos (structures.js mtnSpot), laid by the path's line, each a site of its
  // own: a ledge at the hairpin nearest halfway up, levelled, with a bench and a little shrine looking out over the
  // island; a spring in the cut of the path's uphill bank where it is deepest, a third of the way up; broken votive
  // columns and prayer stones on a levelled stand in the saddle where the way to Skolio leaves; an eagle's nest on the
  // Throne's highest tooth, where nobody climbs; and at the ends of the other ways (24 Dec) a fallen shrine on Skolio, the
  // nine Muses in a half ring on their plateau, and the altar of the Sun on Profitis Ilias. rot turns each so its +z looks out from the mountain (or, for the spring, from the bank onto the path).
  if (pk) {
    const R = PEAK.route, base = R[0].y, span = SITES.peak.y - base, side = (i) => { const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(b.z - a.z) / l, -(b.x - a.x) / l]; };
    const up = (i) => { const [nx, nz] = side(i), p = R[i]; return heightAt(p.x + nx * 9, p.z + nz * 9) > heightAt(p.x - nx * 9, p.z - nz * 9) ? 1 : -1; };   // (which side of the line the land rises on)
    const spot = (x, z, y, v, rot) => ({ x, z, y, r: 6, kind: 'mtn', v, rot });
    const t = PEAK.turns.filter((i) => i > 12 && i < PEAK.crest - 12).reduce((b, i) => (Math.abs(R[i].y - base - span * 0.45) < Math.abs(R[b].y - base - span * 0.45) ? i : b), PEAK.turns[1] ?? 20);
    { const a = R[t - 8], b = R[t + 8], cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2, l = Math.hypot(R[t].x - cx, R[t].z - cz) || 1, ox = (R[t].x - cx) / l, oz = (R[t].z - cz) / l;
      const s = spot(R[t].x + ox * 8.5, R[t].z + oz * 8.5, R[t].y, 0, Math.atan2(ox, oz)); SITES.mtn.push(pad(s, 4.5, 8, 'mtn', R[t].y)); }
    { let best = -1, bi = 0; for (let i = Math.floor(R.length * 0.25); i < R.length * 0.42; i++) { if (PEAK.turns.some((q) => Math.abs(q - i) < 10)) continue; const [nx, nz] = side(i), u = up(i), cut = heightAt(R[i].x + nx * u * 8, R[i].z + nz * u * 8) - R[i].y; if (cut > best) { best = cut; bi = i; } }
      const [nx, nz] = side(bi), u = up(bi), s = spot(R[bi].x + nx * u * 3.4, R[bi].z + nz * u * 3.4, R[bi].y, 1, Math.atan2(-nx * u, -nz * u)); s.r = 3; SITES.mtn.push(s); clears.push([s.x, s.z, 3.5]); }
    { const j = PEAK.ways[1].pts[0], i = R.reduce((b, p, k) => (Math.hypot(p.x - j.x, p.z - j.z) < Math.hypot(R[b].x - j.x, R[b].z - j.z) ? k : b), 0) - 5, [nx, nz] = side(i), u = -up(i), s = spot(R[i].x + nx * u * 8, R[i].z + nz * u * 8, R[i].y, 2, Math.atan2(nx * u, nz * u)); SITES.mtn.push(pad(s, 3.5, 7, 'mtn', R[i].y)); }
    { const T = PEAK.towers[0]; if (T) { const s = spot(T.x, T.z, heightAt(T.x, T.z) - 0.4, 3, Math.atan2(SITES.peak.x - T.x, SITES.peak.z - T.z)); s.r = 3; SITES.mtn.push(s); } }
    const top = (w, v) => { const p = PEAK.ways[w].pts, e = p.at(-1), b = p.at(-6), s = spot(e.x, e.z, e.y, v, Math.atan2(b.x - e.x, b.z - e.z)); SITES.mtn.push(pad(s, 5, 8, 'mtn', e.y)); clears.push([e.x, e.z, 8]); };   // (+z back the way the path comes up)
    top(1, 4);
    { const x = PEAK.x - 104 * 0.711 - 57 * 0.704, z = PEAK.z - 104 * 0.704 + 57 * 0.711, s = spot(x, z, 392, 5, Math.atan2(-0.704, 0.711)); s.r = 9; SITES.mtn.push(pad(s, 8, 13, 'mtn', heightAt(x, z))); clears.push([x, z, 12]); }
    top(2, 6);
  }
  setDetail(true);   // the ground's small bumps, now that nothing will be placed by its height (see detail() in gen.js)
  layRiver([SITES.temple, SITES.house, SITES.chimera, ...SITES.olives, ...SITES.caves, SITES.town, ...SITES.spots, ...SITES.mtn].filter(Boolean).map((s) => [s.x, s.z, s.r * 1.6]).concat([[OLD_LAB.x, OLD_LAB.z, OLD_LAB.r]]));   // (Patch 24) the river, last of all, from the land as it now is: nothing above moves (river.js)
  { const b = RIVER.bridge; if (b) for (let o = -b.len / 2 - 2; o <= b.len / 2 + 2; o += 2) clears.push([b.x + Math.sin(b.rot) * o, b.z + Math.cos(b.rot) * o, 2.6]); }   // (nothing grows on its footbridge's way)
  // The Labyrinth where it stands now (the user, 19 Dec: "put it far away, and also behind a hill or something, so it's not
  // visible when we are spawning"): in the Dead Lands, the last of all, so nothing above moves. Its old field goes back to
  // being meadow; the road to it and the avenue before its gate keep clear, and gate is the way its gate looks.
  removePad(OLD_LAB.pad); layDeadLands(heightAt);
  SITES.labyrinth = { x: DEAD.x, z: DEAD.z, y: DEAD.y, r: LAB.pad[1], kind: 'labyrinth', gate: DEAD.gate }; clears.push([DEAD.x, DEAD.z, LAB.pad[1] * 0.95]);
  for (const p of ROAD.pts) clears.push([p[0], p[1], 7.5]); for (let v = 130; v < 180; v += 8) clears.push([...deadWorld(0, v), 19]);
  // The Chimera's lair and the southern Giants' cave where they stand now (the user, 20 Dec: "the Chimera has to be on the
  // very south … the south Giants' Cave close to Olympus on the north side of the island, far north"), after everything
  // else again. First both old places are given back to the forest: the levelled ground, the cave's hill, and what was kept
  // clear round them. The cave goes with all that is in it: it keeps its place among the four, by which its giants, its
  // carving and the saves know it.
  { const c = SITES.caves[1], s = SITES.chimera, near = (o, r) => { for (let i = clears.length; i--;) if (Math.hypot(clears[i][0] - o.x, clears[i][1] - o.z) < r) clears.splice(i, 1); };
    Object.assign(OLD_CAVE, { x: c.x, z: c.z, y: c.y, r: c.r, rot: c.rot, form: c.form }); Object.assign(OLD_SHRINE, { x: s.x, z: s.z, y: s.y, r: s.r });
    removePad(c.pad); removeCave(c.form); near(c, 50); removePad(s.pad); near(s, 50);
    c.x = NORTH.x; c.z = NORTH.z; digCave(pad(c, 7, 13, 'cave', heightAt(c.x, c.z)), 1);
    layLair(heightAt); Object.assign(s, { x: LAIR.x, z: LAIR.z, y: LAIR.y, r: 57.5, gate: LAIR.gate }); delete s.pad; clears.push([s.x, s.z, 60]); for (let v = 56; v < 124; v += 8) clears.push([...lairWorld(0, v), 17]);
    for (const p of WAY.pts) clears.push([p[0], p[1], 4.2]); }
}
// Where a new trial wakes you (main.js; the bed's place once you have one): the reviewer, 30 Nov, "the first spawn should be
// closer to the river". On the open grass of the meadow 34 m from the river's bank, in sight and sound of it, with its
// footbridge straight ahead (yaw, the camera's) past the plane trees on its bank, some 15 m off, for the first branches:
// dry, level ground (a grade of 5%), out of the woods, on the side of the water the abandoned house and the temple are
// (some 340 and 390 m off). The river is fixed, so the place is (tests/suites/river.mjs checks it stays dry and by it).
export const START = { x: -286, z: -380, yaw: -0.18 };
// Nothing grows here (flora and ground pickups ask): the sites, and the path up Olympos (no boulder blocks it)
export function siteClear(x, z, river = true) {
  if (routeAt(x, z).k > 0 || (river && riverWet(x, z))) return true;   // (nor in the river, nor on its wet margin: river.js; its own plants ask without it)
  for (const [cx, cz, r] of clears) if ((x - cx) * (x - cx) + (z - cz) * (z - cz) < r * r) return true;
  for (const c of SITES.caves) { if (!c.form || Math.abs(x - c.x) > 32 || Math.abs(z - c.z) > 32) continue; const [u, v] = caveLocal(c.form, x, z); if (caveCut(c.form, u, v) < CAVE_FORM.RAMP + 1) return true; }   // (wherever a cave's ground is cut down: the rock's over it)
  return false;
}
export const ALL_SITES = () => [SITES.temple, SITES.house, SITES.labyrinth, SITES.chimera, ...SITES.olives, ...SITES.caves].filter(Boolean);
void WORLD;
