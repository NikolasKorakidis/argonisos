// What makes a house a home, Valheim's way: comfort and rest, the smoke of a fire with no way out, and the weather wearing
// down wood left out in the rain. One per game (build.home), run from the end of build.js update.
// - Comfort: where you rest, 1, one more under a roof, and the best piece of each kind within REST.R (a fire, a bed, a
//   seat, a table, a rug, a banner: pieces.js comfort), a piece of no kind counting once for itself.
// - Resting: under a roof by a burning fire, out of the smoke, for REST.wait seconds, and you are Rested for 8 minutes and
//   a minute more for each level of comfort, topped up for as long as you stay; a night in bed rests you as long as the
//   comfort round the bed allows. The HUD shows the comfort under the Resting icon and in Rested's (stats.js).
// - Smoke: a fire's smoke rises to the ceiling over it (a roof, a floor above) and goes along under it, up or level, never
//   down under a lower one nor through a wall; where it comes to open sky it is out (a gap along the roof's top, the high
//   side of a lean-to, a chimney hole). Where it finds no way out the room fills from the ceiling down, a minute and a
//   half to the floor: in it you lose health and can't rest. Seen as puffs under the ceiling (emit.js, the GPU pool).
// - Weathering: wood (not stone, not roofing, which is made for it) out in the rain, with nothing built over it, slowly
//   loses hit points, down to half; the hit points are saved with the piece, and the hammer's Repair mends them.
import * as THREE from 'three';
import { spawn, rr } from '../render/emit.js';

export const REST = { wait: 20, base: 480, per: 60, R: 10, fire: 6 };
export const restedFor = (level) => REST.base + REST.per * level;
// (cell: the smoke's grid, m; R: how far it spreads before the room counts as big enough to take it; fill and clear:
// seconds to fill a closed room and to clear one opened; hurt: health a second in it; layer: how far under the ceiling
// it travels, for meeting walls)
export const SMOKE = { cell: 1, R: 12, fill: 90, clear: 15, hurt: 1, layer: 0.4, puffs: 14 };
// (min: the share of its hit points the weather leaves a piece; per: seconds of rain to wear it down that far)
export const WEAR = { min: 0.5, per: 600, step: 1 };
const NO_WEAR = new Set(['roof', 'ridge', 'rafter', 'canopy']);
// Wood the rain wears: made of wood (or logs, fibre) and no stone, and not a roof (thatch and shingle are made to be
// rained on: Valheim's roof pieces don't wear either)
export const weathers = (d) => !!(d.mats?.wood || d.mats?.log || d.mats?.fiber) && !d.mats.stone && d.pack?.m !== 's' && !d.roofPitch && !d.ridge && !d.patch && !NO_WEAR.has(d.pack?.tpl);

// The comfort at pos (sheltered: under a roof there)
export function comfortAt(B, pos, sheltered) {
  let level = 1 + (sheltered ? 1 : 0); const best = new Map();
  for (const p of B.near(pos.x, pos.z, REST.R)) {
    const c = p.def.comfort; if (!c || p.gone || p.pos.distanceTo(pos) > REST.R || (p.def.fire && !p.state.lit)) continue;
    const k = c[0] || p.id; if ((best.get(k) || 0) < c[1]) best.set(k, c[1]);
  }
  for (const v of best.values()) level += v;
  return level;
}
const local = (p, x, z) => { const dx = x - p.pos.x, dz = z - p.pos.z, c = Math.cos(p.rot), s = Math.sin(p.rot); return [dx * c - dz * s, dx * s + dz * c]; };
// (does the segment a → b, in the xz plane, cross the box [x0, x1] × [z0, z1]: the slab test)
function crosses(ax, az, bx, bz, x0, x1, z0, z1) {
  let t0 = 0, t1 = 1; const d = [bx - ax, bz - az], o = [ax, az], lo = [x0, z0], hi = [x1, z1];
  for (let k = 0; k < 2; k++) {
    if (Math.abs(d[k]) < 1e-9) { if (o[k] < lo[k] || o[k] > hi[k]) return false; continue; }
    let u = (lo[k] - o[k]) / d[k], v = (hi[k] - o[k]) / d[k]; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return false;
  }
  return true;
}
const _p = new THREE.Vector3(), _v = new THREE.Vector3();

export class Home {
  constructor(g, B) { this.g = g; this.B = B; this.restT = 0; this.comfortT = 0; this.wearT = 0; this.wearI = 0; this.smokeT = 0; }
  // ---- rest
  // a fire that warms you where you stand: one of yours burning (not a torch), or an old one of the island's
  warm(pos) { const f = this.B.nearFire(pos, REST.fire); return (!!f && !!f.def.fire) || !!this.g.structures?.nearSacredFire?.(pos); }
  // How long a rest at pos leaves you Rested (and the comfort there kept for the HUD): a night in bed (build.js sleep)
  restedAt(pos) { const S = this.g.player.stats; S.comfort = comfortAt(this.B, pos, true); return restedFor(S.comfort); }
  rest(dt) {
    const g = this.g, P = g.player, S = P.stats;
    if (P.dead || P.swimming || !S.has('underRoof') || S.has('smoked') || !this.warm(P.pos)) { if (S.has('resting')) S.remove('resting'); this.restT = 0; return; }
    if ((this.comfortT -= dt) <= 0 || !S.has('resting')) { this.comfortT = 1; S.comfort = comfortAt(this.B, P.pos, true); }
    S.set('resting', true); this.restT += dt; if (this.restT < REST.wait) return;
    const t = restedFor(S.comfort);
    if (!S.has('rested')) g.hud.toast(`You feel <b>rested</b>: comfort ${S.comfort}, ${Math.round(t / 60)} minutes`);
    S.cond.rested = Math.max(S.cond.rested || 0, t);   // (topped up while you stay, and lengthened as the place grows more comfortable)
  }
  // ---- smoke
  // The lowest built cover over (x, z) more than half a metre over y (a roof's slope, a floor above): where rising smoke
  // meets it. A piece with a chimney hole lets it through
  ceiling(x, z, y) {
    let best = Infinity;
    for (const p of this.B.near(x, z, 6)) {
      if (!p.def.roof || !p.def.tops || p.def.vent) continue; const [lx, lz] = local(p, x, z);
      for (const t of p.def.tops) { const ty = this.B.topY(p, t, lx, lz); if (ty !== null && ty > y + 0.5 && ty < best) best = ty; }
    }
    return best;
  }
  // whether a wall (or a gable end, the whole of its triangle: veil) stands across the way from (ax, az) to (bx, bz) at
  // height y
  walled(ax, az, bx, bz, y) {
    for (const p of this.B.near((ax + bx) / 2, (az + bz) / 2, 3)) {
      const list = p.def.veil || p.def.solids; if (!list?.length || p.def.door) continue;
      const [a0, a1] = local(p, ax, az), [b0, b1] = local(p, bx, bz), ly = y - p.pos.y;
      for (const [cx, cy, cz, w, h, d] of list) if (Math.abs(ly - cy) <= h / 2 && crosses(a0, a1, b0, b1, cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2)) return true;
    }
    return false;
  }
  // Where a fire's smoke goes: { open } if it finds open sky (or room enough), else { cells: [x, z, ceiling]…, top } the
  // room it fills: every spot under cover joined to the fire's below the walls' tops (through an open doorway too, as far
  // as the cover goes), filled from top, the highest it rose to, down. Worked out again only when what's built changes
  // (build.version)
  room(f) {
    if (f.room?.v === this.B.version) return f.room;
    const C = SMOKE.cell, x0 = f.pos.x, z0 = f.pos.z, y0 = f.pos.y, c0 = this.ceiling(x0, z0, y0);
    let out = { open: true };
    if (c0 < Infinity) {
      const seen = new Set(['0,0']), cells = [[x0, z0, c0]], q = [[0, 0, c0]];
      out = null;
      for (let n = 0; n < q.length && !out; n++) {
        const [i, k, h] = q[n], ax = x0 + i * C, az = z0 + k * C;
        for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ni = i + di, nk = k + dk, key = ni + ',' + nk; if (seen.has(key)) continue; seen.add(key);
          const x = x0 + ni * C, z = z0 + nk * C;
          if (this.walled(ax, az, x, z, h - SMOKE.layer)) continue;
          const hn = this.ceiling(x, z, y0);
          if (hn === Infinity || Math.hypot(ni, nk) * C > SMOKE.R) { out = { open: true, at: [x, z] }; break; }   // (out under the sky, or a hall big enough)
          if (hn < h - 0.35) continue;   // (smoke doesn't go down under a lower ceiling: the eaves hold it in)
          cells.push([x, z, hn]); q.push([ni, nk, hn]);
        }
      }
      if (!out) out = { cells: this.fill(f), top: Math.max(...cells.map((c) => c[2])) };
    }
    out.v = this.B.version; f.room = out; return out;
  }
  fill(f) {
    const C = SMOKE.cell, x0 = f.pos.x, z0 = f.pos.z, y0 = f.pos.y, seen = new Set(['0,0']), q = [[0, 0]], cells = [[x0, z0, this.ceiling(x0, z0, y0)]];
    for (let n = 0; n < q.length && q.length < 900; n++) {
      const [i, k] = q[n];
      for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + di, nk = k + dk, key = ni + ',' + nk; if (seen.has(key)) continue; seen.add(key);
        const x = x0 + ni * C, z = z0 + nk * C, h = this.ceiling(x, z, y0);
        if (h === Infinity || this.walled(x0 + i * C, z0 + k * C, x, z, y0 + 1.5)) continue;
        cells.push([x, z, h]); q.push([ni, nk]);
      }
    }
    return cells;
  }
  smoke(dt) {
    const g = this.g, P = g.player, S = P.stats; let inSmoke = false;
    const tick = (this.smokeT -= dt) <= 0; if (tick) this.smokeT = 0.5;
    for (const f of this.B.placed) {
      if (!f.def.fire) continue;
      if (tick) {
        const r = f.state.lit ? this.room(f) : null, closed = !!r && !r.open;
        f.state.smoke = Math.max(0, Math.min(1, (f.state.smoke || 0) + (closed ? 0.5 / SMOKE.fill : -0.5 / SMOKE.clear)));
      }
      const k = f.state.smoke || 0, r = f.room; if (k <= 0.02 || !r?.cells) continue;
      const low = r.top - k * (r.top - f.pos.y + 0.3);   // (filled from its top down, a level layer: the floor reached at k 1)
      // (you are in it where your head is in the layer, in the room's cells)
      const C = SMOKE.cell, i = Math.round((P.pos.x - f.pos.x) / C), kz = Math.round((P.pos.z - f.pos.z) / C), cell = r.cells.find((c) => Math.abs(c[0] - (f.pos.x + i * C)) < 0.01 && Math.abs(c[1] - (f.pos.z + kz * C)) < 0.01);
      if (cell && P.up(1.75) > low && P.pos.y < cell[2]) inSmoke = true;
      // (the smoke seen: puffs under the ceiling, as many as it is thick, for a fire near enough to see)
      if (f.pos.distanceTo(P.pos) < 40) for (let n = SMOKE.puffs * k * dt; n > 0; n--) {
        if (n < 1 && Math.random() > n) break; const c = r.cells[Math.floor(Math.random() * r.cells.length)]; if (c[2] - 0.35 < low) continue;   // (not yet down to that ceiling)
        _p.set(c[0] + rr(-0.5, 0.5), rr(low, c[2] - 0.35), c[1] + rr(-0.5, 0.5));
        spawn(_p, _v.set(rr(-0.15, 0.15), rr(-0.03, 0.05), rr(-0.15, 0.15)), { life: rr(5, 8), size: rr(1.6, 2.6), col: 0x6a6560, cover: 0.6, soft: 1, grow: 0.4, drag: 0.3, turb: 0.08, fade: 0.3, near: true });
      }
    }
    if (inSmoke) S.damage(SMOKE.hurt * dt);
    this.msgT = (this.msgT || 0) - dt;
    if (inSmoke !== S.has('smoked')) { S.set('smoked', inSmoke); if (inSmoke && this.msgT <= 0) { this.msgT = 60; g.hud.toast('The smoke has nowhere to go: <b>open the roof</b> to let it out'); } }
  }
  // ---- weathering
  // whether a piece stands out under the open sky: no roof over its top (tried at its middle and either side of it, so a
  // wall under the eave of a panel resting on it counts as covered)
  exposed(p) {
    if (p.exposedV === this.B.version) return p.exposed;
    let top = -Infinity; for (const b of p.boxes) top = Math.max(top, b.max.y); if (top === -Infinity) top = p.pos.y + 1;
    const c = Math.cos(p.rot), s = Math.sin(p.rot); let open = true;
    for (const o of [0, 0.3, -0.3]) if (this.B.sheltered(_p.set(p.mid.x + o * s, top - 0.1, p.mid.z + o * c), 0.2)) { open = false; break; }
    p.exposedV = this.B.version; p.exposed = open; return open;
  }
  // (after every change to what's built each piece's cover is asked after anew: all at once, a thousand pieces took a frame of
  // 30 ms, in the rain only. So a few a frame, and a piece not yet asked again goes by what was true of it before)
  wear(dt) {
    const wet = (this.g.weatherRain?.() ?? 0) > 0.3, B = this.B, n = B.placed.length; let asks = 24;
    if (wet) for (let i = 0; i < 8 && i < n; i++) { const p = B.placed[this.wearI = (this.wearI + 1) % n]; if (weathers(p.def)) this.exposed(p); }
    if ((this.wearT -= dt) > 0) return; this.wearT = WEAR.step;
    if (!wet || this.g.net?.lead === false) return;   // (in company one computer's rain does the wearing)
    for (const p of B.placed) {
      const d = p.def; if (!weathers(d) || p.hp <= d.hp * WEAR.min || !(p.exposedV !== B.version && asks-- > 0 ? this.exposed(p) : p.exposed)) continue;
      p.hp = Math.max(d.hp * WEAR.min, p.hp - (d.hp * (1 - WEAR.min) * WEAR.step) / WEAR.per);
    }
  }
  update(dt) { this.smoke(dt); this.rest(dt); this.wear(dt); }
}
