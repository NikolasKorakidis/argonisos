// Round colliders (tree trunks, rocks, posts, creatures' bodies) in an 8 m spatial hash. Sources add and remove whole
// groups by key, so a vegetation cell or a building can come and go in one call.
const G = 8;
// (how high one stands at (x, z): its h over its base, or where its top slopes, as a fallen door's does, its own rule)
export const topOf = (c, x, z) => (c.top ? c.top(x, z) : (c.y ?? -1e9) + (c.h ?? 1e12));
export class Colliders {
  constructor() { this.grid = new Map(); this.groups = new Map(); this.v = 0; }   // (v: counts the changes, for what keeps a map of them: creatures/nav.js)
  addGroup(key, list) {        // list: [{ x, z, r, h?, y?, top?, px?, pz?, ref? }] (h: height above y, the base; default tall; top: topOf; px, pz: the round's own middle, where a leaning tree's isn't where it was planted)
    this.removeGroup(key);
    for (const c of list) { const k = Math.floor(c.x / G) + ',' + Math.floor(c.z / G); (this.grid.get(k) || this.grid.set(k, []).get(k)).push(c); c.key = key; }
    this.groups.set(key, list); this.v++;
  }
  removeGroup(key) {
    const list = this.groups.get(key); if (!list) return;
    for (const c of list) { const k = Math.floor(c.x / G) + ',' + Math.floor(c.z / G), a = this.grid.get(k); if (!a) continue; const i = a.indexOf(c); if (i >= 0) a.splice(i, 1); if (!a.length) this.grid.delete(k); }
    this.groups.delete(key); this.v++;
  }
  addOne(c) { const k = Math.floor(c.x / G) + ',' + Math.floor(c.z / G); (this.grid.get(k) || this.grid.set(k, []).get(k)).push(c); const g = this.groups.get(c.key); if (g && !g.includes(c)) g.push(c); this.v++; }   // (one taken out by removeOne put back: the Chimera's lair, lair.js mend)
  removeOne(c) { const k = Math.floor(c.x / G) + ',' + Math.floor(c.z / G), a = this.grid.get(k); if (a) { const i = a.indexOf(c); if (i >= 0) a.splice(i, 1); } const g = this.groups.get(c.key); if (g) { const i = g.indexOf(c); if (i >= 0) g.splice(i, 1); } this.v++; }
  *near(x, z, r) {
    const x0 = Math.floor((x - r - 4) / G), x1 = Math.floor((x + r + 4) / G), z0 = Math.floor((z - r - 4) / G), z1 = Math.floor((z + r + 4) / G);
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const a = this.grid.get(i + ',' + j); if (a) yield* a; }
  }
  // Push a circle (radius r, feet at y) out of everything it overlaps (that filter, if given, lets count). Returns true
  // if it hit something
  resolve(p, r, y = p.y, filter) {
    let hit = false;
    for (const c of this.near(p.x, p.z, r)) {
      if (filter && !filter(c)) continue;
      if (c.h !== undefined && (y > topOf(c, p.x, p.z) - 0.3 || y + 1.7 < (c.y ?? -1e9))) continue;     // stepped over it, or under it
      const cx = c.px ?? c.x, cz = c.pz ?? c.z, dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz), m = r + c.r;
      if (d < m && d > 1e-4) { p.x = cx + (dx / d) * m; p.z = cz + (dz / d) * m; hit = true; }
    }
    return hit;
  }
  // How deep a circle (radius r, feet at y) still lies in what it overlaps, at the worst (0: clear of everything)
  depth(p, r, y = p.y) {
    let d = 0; for (const c of this.near(p.x, p.z, r)) { if (c.h !== undefined && (y > topOf(c, p.x, p.z) - 0.3 || y + 1.7 < (c.y ?? -1e9))) continue; d = Math.max(d, r + c.r - Math.hypot(p.x - (c.px ?? c.x), p.z - (c.pz ?? c.z))); }
    return d;
  }
  // The nearest place to p clear of everything, within reach metres: where to put someone caught between things that each
  // push him into the other (the player, 19 Dec: fallen into the Labyrinth's door, "and then I got stuck"). ground(x, z):
  // where he would stand there; no higher than climb over his feet. Null if there is none
  clearSpot(p, r, ground, reach = 8, climb = 1.5) {
    for (let q = 0.4; q <= reach; q += 0.4) { const n = Math.max(8, Math.round(q * 8)); let best = null, bd = 1e9;
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, t = { x: p.x + Math.cos(a) * q, z: p.z + Math.sin(a) * q }; t.y = ground(t.x, t.z); if (t.y > p.y + climb || this.depth(t, r) > 0.01) continue; const d = Math.abs(t.y - p.y); if (d < bd) { bd = d; best = t; } }
      if (best) return best; }
    return null;
  }
  // The nearest collider whose circle a ray from (x,z) in direction (dx,dz) passes within reach of
  pick(x, z, dx, dz, reach, filter) {
    let best = null, bt = reach;
    for (const c of this.near(x + dx * reach * 0.5, z + dz * reach * 0.5, reach)) {
      if (filter && !filter(c)) continue;
      const ox = c.x - x, oz = c.z - z, t = ox * dx + oz * dz; if (t < -c.r) continue;
      const px = ox - dx * t, pz = oz - dz * t, d2 = px * px + pz * pz, rr = (c.r + 0.35) ** 2; if (d2 > rr) continue;
      const tt = Math.max(0, t - Math.sqrt(rr - d2)); if (tt < bt) { bt = tt; best = c; }
    }
    return best;
  }
}
export const colliders = new Colliders();
