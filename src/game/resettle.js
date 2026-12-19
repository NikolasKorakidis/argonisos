// A save from before the Labyrinth went to the Dead Lands (layout 11 and older, save.js) loaded onto the land as it is
// now. Two places' ground has changed under whatever was left there: the Labyrinth's old field, level then and rolling
// meadow now, and the far eastern hills, where the bowl, the crags and the road are. Anything there goes to where it can
// be found again: what lies loose is set on the ground, whoever stood there too (by the road's foot if it was in what is
// now crags or the maze), and a building whose ground went from under it is taken down whole, what it was made of and
// what its chests held kept in a grave of its own, by the road's foot or where it stood. The save's data is changed in
// place, before any of it is loaded; nothing else in it is touched.
import { heightAt } from '../world/gen.js';
import { OLD_LAB } from '../world/sites.js';
import { DEAD, ROAD, landWas } from '../world/dead-form.js';
import { LAB, LAB_R } from '../world/maze.js';
import { smooth, lerp } from '../util/math.js';

const R0 = LAB.pad[0], R1 = LAB.pad[1];
const atOld = (x, z) => Math.hypot(x - OLD_LAB.x, z - OLD_LAB.z) < R1, atNew = (x, z) => Math.hypot(x - DEAD.x, z - DEAD.z) < DEAD.r;
const inLab = (x, z) => Math.hypot(x - DEAD.x, z - DEAD.z) < LAB_R + 12;
// the ground's height then (levelled: from a save in which the Labyrinth stood in its old field)
const was = (x, z, levelled) => { const h = landWas(x, z, heightAt); return levelled && atOld(x, z) ? lerp(OLD_LAB.y, h, smooth(R0, R1, Math.hypot(x - OLD_LAB.x, z - OLD_LAB.z))) : h; };
// piece: a building piece's definition by its id (build.js). Returns what the player should be told of, or null: { built: how many pieces came down }
export function resettle(d, piece) {
  const levelled = (d.world || 1) >= 10, foot = ROAD.pts[5], changed = (x, z) => (atOld(x, z) || atNew(x, z)) && (Math.abs(heightAt(x, z) - was(x, z, levelled)) > 0.3 || inLab(x, z));
  const p = d.player; if (p && changed(p.x, p.z)) { if (atNew(p.x, p.z)) { p.x = foot[0]; p.z = foot[1]; } delete p.y; }
  for (const q of [...(d.graves || []), ...(d.pickups?.drops || [])]) if (q && changed(q.x, q.z)) { if (inLab(q.x, q.z)) { q.x = foot[0] + 2; q.z = foot[1]; } q.y = heightAt(q.x, q.z); }
  // the map: the Labyrinth's mark, if the olives had shown it, is where it now stands
  const key = (s) => s.x.toFixed(0) + ',' + s.z.toFixed(0), known = d.S?.map?.known;
  if (Array.isArray(known)) { d.S.map.known = known.filter((k) => k !== key(OLD_LAB)); if (d.S.trial?.revealed?.labyrinth) d.S.map.known.push(key(DEAD)); }
  // buildings: each piece on changed ground, and all that stood together with it
  const all = Array.isArray(d.build) ? d.build : []; let front = all.filter((o) => changed(o.x, o.z)); if (!front.length) return null;
  const gone = new Set(front); while (front.length) { const next = all.filter((o) => !gone.has(o) && front.some((q) => Math.abs(q.x - o.x) < 5 && Math.abs(q.z - o.z) < 5)); for (const o of next) gone.add(o); front = next; }
  const slots = new Map(), keep = []; for (const o of gone) { for (const [id, n] of Object.entries(piece(o.id)?.mats || {})) slots.set(id, (slots.get(id) || 0) + n); for (const s of o.state?.slots || []) if (s) { const { worn, at, ...t } = s; void worn; void at; keep.push(t); } }
  const o = [...gone][0], at = atNew(o.x, o.z) ? { x: foot[0] + 3, z: foot[1] + 2 } : { x: o.x, z: o.z };
  d.build = all.filter((q) => !gone.has(q)); (d.graves ||= []).push({ ...at, y: heightAt(at.x, at.z), slots: [...keep, ...[...slots].map(([id, n]) => ({ id, n }))] });
  const bed = d.S?.bed; if (bed && [...gone].some((q) => piece(q.id)?.bed && Math.hypot(q.x - (bed.bx ?? bed.x), q.z - (bed.bz ?? bed.z)) < 2.5)) d.S.bed = null;
  return { built: gone.size };
}
