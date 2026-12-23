// An older save loaded onto the land as it is now, when places have moved since (WORLD_LAYOUT in save.js): the Labyrinth, gone
// to the Dead Lands (layout 12), and the Chimera's shrine and the southern Giants' cave (layout 13), the shrine now the
// lair on the island's southern end, the cave in the far north; and Olympos, carved anew (layout 16). The ground has changed under whatever was left at each of
// them, where it stood and where it now stands. Anything there goes to where it can be found again: what lies loose is
// set on the ground, whoever stood there too (by the way in, if it was in what is now crags, a maze or a den), and a
// building whose ground went from under it is taken down whole, what it was made of and what its chests held kept in a
// grave of its own, by the way in or where it stood. The save's data is changed in place, before any of it is loaded;
// nothing else in it is touched.
import { heightAt, caveGround, caveWorld, caveLocal, CAVE_FORM, PEAK } from '../world/gen.js';
import { SITES, OLD_LAB, OLD_SHRINE, OLD_CAVE } from '../world/sites.js';
import { DEAD, ROAD, landWas } from '../world/dead-form.js';
import { LAIR, WAY, lairWas, wayAt } from '../world/lair-form.js';
import { LAB, LAB_R } from '../world/maze.js';
import { smooth, lerp } from '../util/math.js';

const near = (o, r) => (x, z) => Math.hypot(x - o.x, z - o.z) < r, pad = (o, r0, r1, x, z, h) => lerp(o.y, h, smooth(r0, r1, Math.hypot(x - o.x, z - o.z)));
// Each stretch of changed ground, by the layout that changed it (since): where it is (at), how high the ground was there
// before (was, or null where all of it has changed), what's now solid or under a roof in it (inside), and the open place
// where what can't stay is put (to; none where it can stay where it was, the ground open land now).
const inHill = (f) => (x, z) => { const [u, v] = caveLocal(f, x, z); return u * u + (v - CAVE_FORM.HZ) ** 2 < f.reach ** 2; };
function places(w) {
  const all = [];
  if (w < 12) {
    if (w >= 10) all.push({ at: near(OLD_LAB, LAB.pad[1]), was: (x, z) => pad(OLD_LAB, LAB.pad[0], LAB.pad[1], x, z, landWas(x, z, heightAt)) });   // (from a save in which the Labyrinth stood in its old field, level)
    all.push({ at: near(DEAD, DEAD.r), was: (x, z) => landWas(x, z, heightAt), inside: near(DEAD, LAB_R + 12), to: ROAD.pts[5] });
  }
  if (w < 13) {
    const land = (x, z) => lairWas(x, z, heightAt), c = SITES.caves[1], mouth = caveWorld(c.form, 0, CAVE_FORM.MZ + 14);
    all.push({ at: near(OLD_SHRINE, 36), was: (x, z) => pad(OLD_SHRINE, 22, 36, x, z, heightAt(x, z)) });
    all.push({ at: inHill(OLD_CAVE.form), was: (x, z) => caveGround(OLD_CAVE.form, x, z, pad(OLD_CAVE, 7, 13, x, z, land(x, z))) });
    all.push({ at: inHill(c.form), was: null, to: mouth });
    all.push({ at: (x, z) => near(LAIR, LAIR.r)(x, z) || !!wayAt(x, z), was: land, inside: near(LAIR, 125), to: WAY.pts[5] });
  }
  if (w === 13) all.push({ at: near(LAIR, 124), was: null, to: WAY.pts[5] });   // (layout 14: the Chimera's ring and its terrace grown wider, whatever stood on them)
  if (w < 16) all.push({ at: near(PEAK, 515), was: null, to: [PEAK.route[0].x - 6, PEAK.route[0].z + 10] });   // (Olympos: the whole massif another shape, its paths elsewhere; what was on it waits at the foot of the way up)
  return all;
}
// piece: a building piece's definition by its id (build.js). Returns what the player should be told of, or null: { built: how many pieces came down }
export function resettle(d, piece) {
  const w = d.world || 1, P = places(w), find = (x, z) => P.find((q) => q.at(x, z) && (!q.was || q.inside?.(x, z) || Math.abs(heightAt(x, z) - q.was(x, z)) > 0.3));
  const p = d.player, pq = p && find(p.x, p.z); if (pq) { if (pq.to) { p.x = pq.to[0]; p.z = pq.to[1]; } delete p.y; }
  for (const q of [...(d.graves || []), ...(d.pickups?.drops || []), d.S?.trial?.spoils]) { const c = q && find(q.x, q.z); if (!c) continue; if (c.to && (!c.was || c.inside?.(q.x, q.z))) { q.x = c.to[0] + 2; q.z = c.to[1]; } q.y = heightAt(q.x, q.z); }
  // the map: a mark the player had, at a place that has since moved, is where that place now stands
  const key = (s) => s.x.toFixed(0) + ',' + s.z.toFixed(0), known = d.S?.map?.known;
  if (Array.isArray(known)) {
    const move = (from, to, has = known.includes(key(from))) => { d.S.map.known = d.S.map.known.filter((k) => k !== key(from)); if (has) d.S.map.known.push(key(to)); };
    if (w < 12) move(OLD_LAB, DEAD, !!d.S.trial?.revealed?.labyrinth);
    if (w < 13) { move(OLD_SHRINE, LAIR, known.includes(key(OLD_SHRINE)) || !!d.S.trial?.revealed?.chimera); move(OLD_CAVE, SITES.caves[1]); }
  }
  // buildings: each piece on changed ground, and all that stood together with it
  const all = Array.isArray(d.build) ? d.build : []; let front = all.filter((o) => find(o.x, o.z)); if (!front.length) return null;
  const gone = new Set(front); while (front.length) { const next = all.filter((o) => !gone.has(o) && front.some((q) => Math.abs(q.x - o.x) < 5 && Math.abs(q.z - o.z) < 5)); for (const o of next) gone.add(o); front = next; }
  const slots = new Map(), keep = []; for (const o of gone) { for (const [id, n] of Object.entries(piece(o.id)?.mats || {})) slots.set(id, (slots.get(id) || 0) + n); for (const s of o.state?.slots || []) if (s) { const { worn, at, ...t } = s; void worn; void at; keep.push(t); } }
  const o = [...gone][0], to = find(o.x, o.z)?.to, at = to ? { x: to[0] + 3, z: to[1] + 2 } : { x: o.x, z: o.z };
  d.build = all.filter((q) => !gone.has(q)); (d.graves ||= []).push({ ...at, y: heightAt(at.x, at.z), slots: [...keep, ...[...slots].map(([id, n]) => ({ id, n }))] });
  const bed = d.S?.bed; if (bed && [...gone].some((q) => piece(q.id)?.bed && Math.hypot(q.x - (bed.bx ?? bed.x), q.z - (bed.bz ?? bed.z)) < 2.5)) d.S.bed = null;
  return { built: gone.size };
}
