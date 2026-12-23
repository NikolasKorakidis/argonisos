// Terrain worker: builds terrain patches (positions, normals, colours, uvs, bare rock) off the main thread so streaming
// the world never stutters. Also bakes the world height texture used by the water shader.
import { heightAt, biomeWeights, groundColor, fbm, slopeGrade, isRock, meadowPath, trailOff, TRAIL, routeAt, CAVE, CAVES } from './gen.js';
import { caveRock } from './cave.js';
import { layoutCell, CELL, shadeAround, bakeShade, solidsAround, SPECIES, STRIDE, treeDensity, mtnK, flowerPatch, flowerKinds, FLOWER_CARPET } from './flora.js';
// how wide a space to keep round the things that stand about but aren't solid (metres at scale 1)
const CLEAR_R = { lavender: 0.5, broom: 0.7, myrtle: 0.8, fern: 0.6, redbush: 0.7, colfall: 1.4, colstand: 0.6, herm: 0.4, amphorae: 0.7, wallruin: 1.6, stump: 0.6, log: 1.6, driftwood: 1.2 };
import './sites.js';   // registers the flattened ground under the trial's sites
import { smooth, hash21 } from '../util/math.js';
import { layoutPickups } from './pickup-layout.js';
import { waterAt } from './river.js';
import { deadAt, roadAt, roadK, ROAD_W } from './dead-form.js';
import { burntAt, wayAt, WAY_W } from './lair-form.js';

function patch({ id, x0, z0, size, res }) {
  const n = res + 1, step = size / res, NV = n * n + 4 * res;
  const pos = new Float32Array(NV * 3), nor = new Float32Array(NV * 3), col = new Float32Array(NV * 3), uv = new Float32Array(NV * 2), rock = new Float32Array(NV), bio = new Float32Array(NV * 3);   // (bio: how much forest, marsh and dead land (dead-form.js), for each one's ground texture: terrain.js floorGround)
  // heights with a one-sample border so normals match across patch edges
  const m = n + 2, H = new Float32Array(m * m);
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) H[j * m + i] = heightAt(x0 + (i - 1) * step, z0 + (j - 1) * step);
  let minH = 1e9, maxH = -1e9; const c = [0, 0, 0, 0], w = { p: 0, y: 0, v: 0, r: 0 };
  // baked shade (near patches): pools of shade under the trees and at the foot of rocks, computed once here
  const occ = new Float32Array(n * n); if (size <= 128) bakeShade(shadeAround(x0, z0, x0 + size, z0 + size), x0, z0, step, n, n, occ);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, x = x0 + i * step, z = z0 + j * step, h = H[(j + 1) * m + i + 1];
    const hl = H[(j + 1) * m + i], hr = H[(j + 1) * m + i + 2], hd = H[j * m + i + 1], hu = H[(j + 2) * m + i + 1];
    let nx = hl - hr, ny = 2 * step, nz = hd - hu; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z; nor[k * 3] = nx; nor[k * 3 + 1] = ny; nor[k * 3 + 2] = nz;
    const slope = Math.sqrt(Math.max(0, 1 - ny * ny)) / Math.max(ny, 0.05);   // rise over run
    biomeWeights(x, z, w); groundColor(x, z, h, slope, w, c);
    const cav = Math.max(-0.05, Math.min(0.1, ((hl + hr + hd + hu) / 4 - h) * 0.25 / Math.max(step, 1)));   // hollows a touch darker, ridges a touch lighter
    const ao = (1 - Math.min(0.45, occ[k])) * (1 - cav);
    col[k * 3] = c[0] * ao; col[k * 3 + 1] = c[1] * ao; col[k * 3 + 2] = c[2] * ao;
    uv[k * 2] = x / 3; uv[k * 2 + 1] = z / 3; rock[k] = c[3]; const dk = deadAt(x, z); bio[k * 3] = w.y * (1 - dk) * (1 - burntAt(x, z)); bio[k * 3 + 1] = w.v; bio[k * 3 + 2] = dk * (1 - 0.85 * roadK(x, z));
    if (h < minH) minH = h; if (h > maxH) maxH = h;
  }
  // skirt: copy of the outer ring, pushed down (deeper for coarse patches whose neighbours may differ more)
  const drop = Math.max(1.5, step * 1.2); let s = n * n;
  const ring = [];
  for (let i = 0; i < res; i++) ring.push(i);                          // top edge, left → right
  for (let j = 0; j < res; j++) ring.push(j * n + res);                // right edge
  for (let i = res; i > 0; i--) ring.push(res * n + i);                // bottom edge, right → left
  for (let j = res; j > 0; j--) ring.push(j * n);                      // left edge
  const RL = ring.length;
  ring.forEach((k, r) => {   // (and as deep as the edge climbs over the next few corners, for a neighbour two or three times coarser cuts straight across them: on Olympos's cliffs the sky showed through at the seams)
    const y = pos[k * 3 + 1]; let climb = 0; for (let j = 1; j <= 4; j++) climb = Math.max(climb, Math.abs(y - pos[ring[(r + j) % RL] * 3 + 1]), Math.abs(y - pos[ring[(r + RL - j) % RL] * 3 + 1]));
    pos[s * 3] = pos[k * 3]; pos[s * 3 + 1] = y - Math.max(drop, Math.min(90, climb * 1.1)); pos[s * 3 + 2] = pos[k * 3 + 2];
    nor.set(nor.subarray(k * 3, k * 3 + 3), s * 3); col.set(col.subarray(k * 3, k * 3 + 3), s * 3); uv.set(uv.subarray(k * 2, k * 2 + 2), s * 2); bio.set(bio.subarray(k * 3, k * 3 + 3), s * 3); rock[s] = rock[k]; s++;
  });
  return { id, pos, nor, col, uv, rock, bio, minH, maxH };
}

// A far patch's own picture of the ground (world/farmap.js): N×N texels, each the ground's colour at its middle as the
// patch's corners have it (groundColor, with the same darker hollows and lighter ridges), so a far mountain shows its
// zones, beds, scree and snow texel by texel instead of blended between corners 15 to 30 m apart. sRGB bytes; A how
// much bare rock (for the texel's own tone in the shader).
const srgb = (c) => Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(Math.max(0, c), 1 / 2.4) - 0.055));
function farTexture({ id, x0, z0, size, N }) {
  const s = size / N, m = N + 2, H = new Float32Array(m * m), data = new Uint8Array(N * N * 4), c = [0, 0, 0, 0], w = { p: 0, y: 0, v: 0, r: 0 };
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) H[j * m + i] = heightAt(x0 + (i - 0.5) * s, z0 + (j - 0.5) * s);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = x0 + (i + 0.5) * s, z = z0 + (j + 0.5) * s, h = H[(j + 1) * m + i + 1];
    const hl = H[(j + 1) * m + i], hr = H[(j + 1) * m + i + 2], hd = H[j * m + i + 1], hu = H[(j + 2) * m + i + 1];
    const slope = Math.hypot(hr - hl, hu - hd) / (2 * s);   // (rise over run, as the patch's)
    biomeWeights(x, z, w); groundColor(x, z, h, slope, w, c);
    const cav = Math.max(-0.05, Math.min(0.1, ((hl + hr + hd + hu) / 4 - h) * 0.25 / Math.max(s, 1))), k = (j * N + i) * 4;
    data[k] = srgb(c[0] * (1 - cav)); data[k + 1] = srgb(c[1] * (1 - cav)); data[k + 2] = srgb(c[2] * (1 - cav)); data[k + 3] = Math.round(c[3] * 255);
  }
  return { id, data };
}

// World height texture for the water: depth below the surface everywhere (shoreline foam, colour by depth)
function heightTexture({ id, N, extent }) {
  const data = new Float32Array(N * N * 2), w = { p: 0, y: 0, v: 0, r: 0 };   // R: ground height, G: swamp weight (murky water)
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = ((i + 0.5) / N - 0.5) * extent, z = ((j + 0.5) / N - 0.5) * extent, k = (j * N + i) * 2;
    data[k] = heightAt(x, z); data[k + 1] = biomeWeights(x, z, w).v;
  }
  return { id, data, N, extent };
}

// World woods texture for the air (atmosphere.js): how wooded each place is (R: 0 open meadow … 1 a full wood, from the
// same density the trees are laid out by, so it is smooth and fixed in the world) and the ground's height there (G), so
// the woods' haze can lie low over the ground anywhere along a line of sight, not just round the player; and how dead the
// land is (B: dead-form.js deadAt), for the ashen mist over it
function woodsTexture({ id, N, extent }) {
  const data = new Float32Array(N * N * 4), w = { p: 0, y: 0, v: 0, r: 0 };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = ((i + 0.5) / N - 0.5) * extent, z = ((j + 0.5) / N - 0.5) * extent, k = (j * N + i) * 4, h = heightAt(x, z), dk = deadAt(x, z);
    // (none on Olympos's cliffs, where from afar the woods are painted on by this: only its benches and gentler slopes are green)
    const cliff = h > 45 && mtnK(x, z) > 0 ? smooth(0.75, 1.3, slopeGrade(x, z)) * mtnK(x, z) : 0;
    data[k] = Math.min(1, treeDensity(x, z, h, biomeWeights(x, z, w)) * 36) * (1 - cliff) * (1 - dk) * (1 - burntAt(x, z)); data[k + 1] = h; data[k + 2] = dk; data[k + 3] = 1;
  }
  return { id, data, N, extent };
}

// Every job answers, whatever happens: one that throws answers with the error (pool.js tries it again, then gives up on it),
// where before it never answered and its worker was taken up by it for good
self.onmessage = (e) => {
  const msg = e.data;
  try { run(msg); } catch (err) { CAVE.cut = true; self.postMessage({ type: msg?.type, id: msg?.id, error: String(err?.stack || err) }); }   // (and the cave's cut put back, which the grass's texture turns off while it works)
};
function run(msg) {
  if (msg.type === 'patch') { const r = patch(msg); self.postMessage({ type: 'patch', ...r }, [r.pos.buffer, r.nor.buffer, r.col.buffer, r.uv.buffer, r.rock.buffer, r.bio.buffer]); }
  else if (msg.type === 'farTex') { const r = farTexture(msg); self.postMessage({ type: 'farTex', ...r }, [r.data.buffer]); }
  else if (msg.type === 'heightTex') { const r = heightTexture(msg); self.postMessage({ type: 'heightTex', ...r }, [r.data.buffer]); }
  else if (msg.type === 'woodsTex') { const r = woodsTexture(msg); self.postMessage({ type: 'woodsTex', ...r }, [r.data.buffer]); }
  else if (msg.type === 'grassTex') {      // local ground texture for the grass carpet: R height, G grass amount (+ 2 × tallness 0-7), B tint variation, A flowers (+ 2 × their kinds, below)
    // (on the hill over a Giant's cave, not on its floor: where the ground is cut down for the cave, the grass grows on the
    // rock's top, which is the hill as it would be without the cave: gen.js CAVE)
    CAVE.cut = false;
    const { N, x0, z0, size } = msg, data = new Float32Array(N * N * 4), meadow = new Uint8Array(N * N), w = { p: 0, y: 0, v: 0, r: 0 };   // (meadow: how much of Pedias each texel is, where the grass grows as the pack's clumps: grass.js)
    const occ = new Float32Array(N * N), kk = size / N; bakeShade(shadeAround(x0, z0, x0 + size, z0 + size), x0 + kk / 2, z0 + kk / 2, kk, N, N, occ);   // the grass shaded under trees too
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = x0 + (i + 0.5) / N * size, z = z0 + (j + 0.5) / N * size, h = heightAt(x, z), k = (j * N + i) * 4;
      biomeWeights(x, z, w); meadow[j * N + i] = Math.round(w.p * 255);
      const sl = Math.hypot(heightAt(x + 1, z) - h, heightAt(x, z + 1) - h);
      let g = Math.min(1, Math.max(0, (h - 1.4) / 0.8)) * Math.min(1, Math.max(0, (1.15 - sl) / 0.45));
      g *= w.p * 1 + w.y * 0.45 + w.v * (h > 0.4 ? 0.55 : 0);
      g *= Math.min(1, Math.max(0, (fbm(x * 0.05 + 3, z * 0.05, 2) - 0.22) / 0.1));
      g *= Math.min(1, Math.max(0, ((190 + 150 * mtnK(x, z)) - h) / (40 + 60 * mtnK(x, z)))) * (1 - 0.45 * mtnK(x, z) * smooth(170, 260, h));   // none on the bare rock and snow of the peak (on Olympos's shoulders a thin turf up to some 300 m: flora.js mtnK)
      g *= 1 - meadowPath(x, z, w) * 0.85;   // (thin on the meadows' worn paths: gen.js)
      if (w.y > 0.4) g *= smooth(TRAIL.w * 0.8, TRAIL.w + 1.3, trailOff(x, z, w) + (hash21(x, z) - 0.5) * 0.5);   // (none on the forest's trails, tufts along their edges)
      const onPath = smooth(0.25, 0.75, routeAt(x, z).k); g *= 1 - onPath;   // (and none on the path up Olympos: its bed is trodden bare)
      const dead = deadAt(x, z), rd = roadAt(x, z); if (dead > 0) g *= smooth(0.55, 0.12, dead + (hash21(x, z) - 0.5) * 0.3); if (rd && rd.d < ROAD_W + 1.5) g *= smooth(ROAD_W - 0.6, ROAD_W + 1.5, rd.d);   // (nor in the Dead Lands, thinning out tuft by tuft at their edge, nor on the road there)
      const burnt = burntAt(x, z), wy = wayAt(x, z); if (burnt > 0) g *= smooth(0.6, 0.3, burnt + (hash21(x, z) - 0.5) * 0.3); if (wy && wy.d < WAY_W + 1.5) g *= smooth(WAY_W - 0.8, WAY_W + 1.2, wy.d);   // (nor on the Chimera's burnt rock, nor the way up to it)
      data[k] = h; data[k + 1] = g; data[k + 2] = Math.min(0.99, Math.max(0, fbm(x * 0.03 + 9, z * 0.03 - 4, 2))) + Math.round(Math.min(1, w.y + w.v * 0.6 + occ[j * N + i] * 1.3) * 15) * 2;   // tint, plus the forest shade packed above it
      // the little flowers only in the flower patches (flora.js flowerPatch, grown a little so they fringe the big flowers
      // there: the reviewer, 30 Nov, a third of them and those gathered "like the trees"), thick in them, and the patch's
      // two kinds packed above the amount: 5 × the kind most of it is + the one among it, in the carpet's own order (grass.js
      // reads them at the texel's middle, where they aren't blended with the next texel's)
      const fl = w.p + w.y * 0.2 > 0.01 && dead < 0.05 && burnt < 0.05 ? flowerPatch(x, z, 0.04) * Math.min(1, w.p + w.y * 0.2) * (1 - onPath) : 0, fk = fl > 0 ? flowerKinds(x, z) : null;
      data[k + 3] = fk ? Math.min(0.999, fl) + 2 * (FLOWER_CARPET[fk[0]] * 5 + FLOWER_CARPET[fk[1]]) : 0;
      // taller grass: patches here and there, 20-40 m across, where it all grows to about 0.7x the hero's height (a crisp
      // edge, the same height throughout); mostly in the meadows, some in the marsh, fewer in the forest (packed into the
      // whole part of G)
      const thr = 0.66 + (1 - Math.min(1, w.p + w.v * 0.8 + w.y * 0.45)) * 0.07, tall = smooth(thr - 0.0015, thr + 0.0015, fbm(x * 0.032 + 50, z * 0.032 - 30, 3));   // (fewer outside the meadows)
      if (data[k + 1] > 0) data[k + 1] = Math.min(0.999, data[k + 1]) + 2 * Math.round(Math.min(1, tall) * 7);
      if (isRock(x, z)) { data[k + 1] = -1; data[k + 3] = 0; }   // bare rock: no grass, no flowers (-1, so blades stop halfway to the next texel)
      else if (waterAt(x, z) > h - 0.25) { data[k + 1] = -1; data[k + 3] = 0; }   // (nor in the river and the lake, nor on the wet line at their edge: river.js)
    }
    // nothing grows in or over a rock, a boulder, a tree's trunk, a shrub or a ruin: a clear space round each (fading back
    // in just outside it), for the short grass and the tall alike, as round the things lying on the ground
    const kk2 = size / N;
    for (let cz = Math.floor(z0 / CELL) - 1; cz <= Math.floor((z0 + size) / CELL) + 1; cz += 3) for (let cx = Math.floor(x0 / CELL) - 1; cx <= Math.floor((x0 + size) / CELL) + 1; cx += 3) {
      const so = solidsAround(cx + 1, cz + 1).slice();   // (a 3×3 block of cells)
      // and round the shrubs, ferns and ruins standing about (not solid, but tall grass mustn't poke up through them)
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const it = layoutCell(cx + i, cz + j); for (let o = 0; o < it.length; o += STRIDE) { const r = CLEAR_R[SPECIES[it[o]].name]; if (r && it[o + 6] > 0) so.push(it[o + 2], it[o + 4], r * it[o + 6]); } }
      for (let s = 0; s < so.length; s += 3) {
        const sx = so[s], sz = so[s + 1], r = so[s + 2] + 0.15, R = r + 0.5;
        const i0 = Math.max(0, Math.floor((sx - R - x0) / kk2)), i1 = Math.min(N - 1, Math.ceil((sx + R - x0) / kk2)), j0 = Math.max(0, Math.floor((sz - R - z0) / kk2)), j1 = Math.min(N - 1, Math.ceil((sz + R - z0) / kk2));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const d = Math.hypot(x0 + (i + 0.5) * kk2 - sx, z0 + (j + 0.5) * kk2 - sz), f = Math.min(1, Math.max(0, (d - r) / 0.5)), k = (j * N + i) * 4;
          if (f >= 1 || data[k + 1] <= 0) continue; const tl = Math.floor(data[k + 1] / 2) * 2, fk = Math.floor(data[k + 3] / 2) * 2; data[k + 1] = tl + (data[k + 1] - tl) * f; data[k + 3] = fk + (data[k + 3] - fk) * f;   // (keeping the kinds packed in with the flowers)
        }
      }
    }
    CAVE.cut = true;
    const base = data.slice();   // (a copy to stamp the clearings over again and again: made here, off the main thread)
    // and the least and most of Pedias within each carpet's reach round the middle (msg.reach, metres): its blades or its
    // clumps aren't drawn at all where there are none of them to draw
    const span = (msg.reach || []).flatMap((r) => { let lo = 255, hi = 0; const c = N / 2, q = r / (size / N);
      for (let j = Math.max(0, Math.floor(c - q)); j < Math.min(N, Math.ceil(c + q)); j++) for (let i = Math.max(0, Math.floor(c - q)); i < Math.min(N, Math.ceil(c + q)); i++) if ((i + 0.5 - c) ** 2 + (j + 0.5 - c) ** 2 <= q * q) { const v = meadow[j * N + i]; if (v < lo) lo = v; if (v > hi) hi = v; }
      return [lo, hi]; });
    // (and whether any grass grows within that reach, anywhere on the map, and any little flowers: in the Dead Lands, the
    // Labyrinth among them, on the snow or out at sea there is none, and their carpets needn't be drawn: grass.js)
    const grows = [0, 0, 0], nr = (msg.reach?.[0] ?? size) / kk2, c0 = N / 2;
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k += 4) { if (data[k + 1] > 0) { grows[1] = 1; if (!grows[0] && Math.hypot(i + 0.5 - c0, j + 0.5 - c0) < nr) grows[0] = 1; } if (data[k + 3] > 0) grows[2] = 1; }
    self.postMessage({ type: 'grassTex', id: msg.id, data, base, meadow, span, grows, N, x0, z0, size }, [data.buffer, base.buffer, meadow.buffer]);
  }
  else if (msg.type === 'mapImage') {     // the world map: painted like an old chart, hill-shaded
    const { N, extent } = msg, data = new Uint8ClampedArray(N * N * 4), w = { p: 0, y: 0, v: 0, r: 0 }, k = extent / N, H = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = heightAt(-extent / 2 + (i + 0.5) * k, -extent / 2 + (j + 0.5) * k);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = -extent / 2 + (i + 0.5) * k, z = -extent / 2 + (j + 0.5) * k, h = H[j * N + i], o = (j * N + i) * 4;
      biomeWeights(x, z, w);
      let r, g, b;
      if (h < 0) { const d = Math.min(1, -h / 25); r = 96 - d * 40; g = 146 - d * 50; b = 168 - d * 30; }
      else if (h < 1.2) { r = 214; g = 196; b = 150; }
      else { r = 150 * w.p + 62 * w.y + 104 * w.v; g = 168 * w.p + 96 * w.y + 104 * w.v; b = 92 * w.p + 56 * w.y + 78 * w.v; const dk = deadAt(x, z); r += (122 - r) * dk; g += (112 - g) * dk; b += (98 - b) * dk; const bk = burntAt(x, z); r += (74 - r) * bk; g += (70 - g) * bk; b += (66 - b) * bk; }
      const hx = H[j * N + Math.min(N - 1, i + 1)] - H[j * N + Math.max(0, i - 1)], hz = H[Math.min(N - 1, j + 1) * N + i] - H[Math.max(0, j - 1) * N + i];
      const wv = waterAt(x, z), river = wv > 0.05 && wv > h + 0.05;   // (the river and the lake, in the sea's ink: river.js)
      if (river) { const d = Math.min(1, (wv - h) / 6); r = 84 - d * 30; g = 138 - d * 40; b = 172 - d * 26; }
      const shade = h < 0 || river ? 1 : Math.max(0.55, Math.min(1.25, 1 + (-hx + -hz) * 0.035));
      const paper = 0.82 + 0.18 * fbm(x * 0.02, z * 0.02, 2);
      data[o] = r * shade * paper; data[o + 1] = g * shade * paper; data[o + 2] = b * shade * paper; data[o + 3] = 255;
      if (h > 0 && h < 30 && Math.abs((h % 10) - 5) < 0.18) { data[o] *= 0.8; data[o + 1] *= 0.8; data[o + 2] *= 0.8; }   // contour lines
    }
    self.postMessage({ type: 'mapImage', id: msg.id, data, N, extent }, [data.buffer]);
  }
  else if (msg.type === 'caveRock') {     // the rock of a Giant's cave and its hollow (cave.js)
    const r = caveRock(CAVES[msg.i], msg.o), R = r.R; delete R.c;
    self.postMessage({ type: 'caveRock', id: msg.id, ...r }, [r.pos, r.nor, r.col, r.rock, r.index, R.f, R.TOP, R.HS, R.FL, R.CD, R.RHO, R.CL].map((a) => a.buffer));
  }
  else if (msg.type === 'pickups') self.postMessage({ type: 'pickups', id: msg.id, items: layoutPickups(msg.cx, msg.cz) });   // what lies about in a cell
  else if (msg.type === 'flora') {         // lay out an n×n block of flora cells
    const parts = []; let len = 0;
    for (let j = 0; j < msg.n; j++) for (let i = 0; i < msg.n; i++) { const a = layoutCell(msg.cx + i, msg.cz + j); parts.push(a); len += a.length; }
    const items = new Float32Array(len); let o = 0; for (const a of parts) { items.set(a, o); o += a.length; }
    // (and how steep the land is under each, which says how deep a tree stands in it: vegetation.js matrixOf. Three looks at the
    // land's height for each, thousands to a block, took the page 25-40 ms at a time as you walked)
    const slope = new Float32Array(items.length / STRIDE); for (let i = 0, o = 0; i < slope.length; i++, o += STRIDE) { const x = items[o + 2], z = items[o + 4], h = heightAt(x, z); slope[i] = Math.hypot(heightAt(x + 1, z) - h, heightAt(x, z + 1) - h); }
    self.postMessage({ type: 'flora', id: msg.id, items, slope, cell: CELL }, [items.buffer, slope.buffer]);
  }
  else throw new Error(`no such job: ${msg.type}`);
}
