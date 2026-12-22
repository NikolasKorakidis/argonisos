// Lightning, for the weather's thunderstorms, Zeus's storm wall and the boss fights alike (weather.js, stormwall.js,
// trial.js). How a real flash goes and how games draw one: docs/plans/lightning.md. A strike:
//   - flickers in the cloud first (the build-up), lighting it from within;
//   - then the stepped leader works its way down, faint, branching, its tips brighter, the branches growing with it, and
//     near the ground streamers rise to meet it;
//   - then the return strokes, two to four (a boss's bolt more): the first blazes up the whole channel and lights the
//     branches that had grown, the later ones only the main channel, each a sharp flash and a quick fall, some with a
//     dimmer glow lingering (continuing current); the channel a thin white-hot core in a blue-violet glow and a wide halo;
//   - and once it is over, the channel lingers violet on the eye for a few tenths of a second (the afterimage).
//   Each is drawn as one continuous ribbon per line (main channel, branches, streamers), written when it strikes into a
//   buffer made once (a slot per bolt), in the storm wall's bolt pass (after the atmosphere, before the bloom, hidden
//   behind what stands in front of it). Far off it is thinner, hazier and dimmer, and its foot fades into the player's
//   mist. A flash may also stay in the cloud, now and then with a faint channel crawling along the cloud base.
//   The world lights up with each stroke: a cold blue-white over the sky's light and the sun's (or moon's), so wet stone,
//   roofs and leaves catch it; the cloud round it lights from within; the sky and the clouds towards it flare; close by
//   the ground round its foot is lit (a point light following the strokes) and a strike all but blinds you. By night it
//   shows the land for a split second and plunges it back into the dark. Where it lands close by, the ground is blasted
//   and left scorched (LIGHTNING.impact: bossblows.js boltFx).
//   Thunder follows the return stroke at the speed of sound (sound.js `stormThunder`: a crack then a long roll close by,
//   a low, soft rumble from far off), panned to where it struck.
//   Reduce flashing (the settings): fewer, slower strokes, the flashes and the scene's light far softer, nothing blinds,
//   a shorter afterimage; the bolt itself stays plain to see.
import * as THREE from 'three';
import { camera, sun, hemi, renderer, scene } from '../render/core.js';
import { askLight } from '../render/lights.js';
import { skyDome, clouds, stormClouds, LIGHT } from './sky.js';
import { heightAt } from './gen.js';
import { sound } from '../audio/sound.js';
import { addShake } from '../render/shake.js';
import { PIXFX_U, PX_BLOCK_GLSL } from '../render/pixfx.js';

// (impact: what blasts the ground where a bolt lands, set by bossblows.js, which draws the bosses' blows too; it is
// handed the place and how big a bolt)
export const LIGHTNING = { soft: false, strikes: 0, last: null, glow: 0, impact: null };
const rr = (a, b) => a + Math.random() * (b - a), ri = (a, b) => Math.floor(rr(a, b + 1));
// How each kind of strike goes: its core's half-width and its glow's (metres), how many return strokes and how far apart
// (s), how long the leader takes to come down and the cloud flickers first (s), how many branches and how likely each is
// to fork again, how bright, how long the afterimage holds and how much continuing current its strokes carry.
//   storm: the weather's and the wall's; boss: the bolts of a boss fight (heavier: the user, 25 Nov); zeus: his bolt on
//   a slain boss, the heaviest; crawl: a channel crawling along the cloud base in an in-cloud flash, faint.
const KINDS = {
  storm: { px: 1, core: 0.4, glow: 3, strokes: [2, 4], gap: [0.045, 0.13], lead: [0.07, 0.1], pre: [0.12, 0.4], br: [4, 8], sub: 0.45, bright: 1, after: 0.45, cc: 0.5, tau: 0.045 },
  boss: { px: 1.3, core: 0.36, glow: 2.2, strokes: [3, 5], gap: [0.05, 0.11], lead: [0.06, 0.08], pre: [0.25, 0.25], br: [7, 11], sub: 0.6, bright: 1.5, after: 0.6, cc: 0.9, tau: 0.055 },
  zeus: { px: 1.7, core: 0.55, glow: 2.6, strokes: [5, 5], gap: [0.05, 0.1], lead: [0.07, 0.07], pre: [0.25, 0.25], br: [10, 13], sub: 0.7, bright: 1.7, after: 0.8, cc: 1.2, tau: 0.06 },
  crawl: { px: 0.8, core: 0.3, glow: 2.6, strokes: [1, 3], gap: [0.06, 0.16], lead: [0.1, 0.16], pre: [0, 0.15], br: [5, 9], sub: 0.5, bright: 0.32, after: 0.15, cc: 0.4, tau: 0.06 },
};

// ---- A strike's timeline (strike() makes it; the flash and its bolt both read it): the time from the strike to the
// first return stroke (hit), the leader's time coming down (lead), the cloud's flickers first (pre: [t, k, len]), the
// strokes ([t after hit, k, tau, continuing current]), how bright, how long the afterimage
function timeline(K, hit) {
  const soft = LIGHTNING.soft, T = { hit, lead: Math.min(rr(...K.lead), Math.max(0.03, hit)), pre: [], strokes: [], after: K.after * (soft ? 0.5 : 1) };
  for (let t = rr(0, 0.05), n = 0; t < hit - T.lead - 0.04 && n < 4; t += rr(0.06, 0.16), n++) T.pre.push([t, rr(0.15, 0.45), rr(0.03, 0.08)]);
  const n = soft ? Math.min(2, K.strokes[1]) : ri(...K.strokes);
  for (let i = 0, t = 0; i < n; i++) { T.strokes.push([t, i ? rr(0.55, 0.95) : 1, K.tau * rr(0.8, 1.25) * (soft ? 1.6 : 1), Math.random() < 0.5 || !i ? K.cc : 0]); t += rr(...K.gap) * (soft ? 1.8 : 1); }
  T.end = T.strokes.at(-1)[0];
  return T;
}
// the main channel's light at an age (since the strike), the branches' (the first stroke lights them, the later ones
// barely: they go down the main channel only), the cloud's flicker before it, and the afterimage
function strokeAt(T, age) {
  let k = 0; for (const [t0, a, tau, cc] of T.strokes) { const d = age - T.hit - t0; if (d >= 0) k += a * (0.8 * Math.exp(-d / tau) + 0.25 * cc * Math.exp(-d / (tau * 2.5))); }
  return k;
}
function branchAt(T, age) {
  let k = 0; T.strokes.forEach(([t0, a, tau], i) => { const d = age - T.hit - t0; if (d >= 0) k += a * (i ? 0.07 : 0.85) * Math.exp(-d / (tau * (i ? 1 : 0.8))); });
  return k;
}
// (the very first instant of each stroke: what blinds you close by)
const blindAt = (T, age) => { let k = 0; for (const [t0, a] of T.strokes) { const d = age - T.hit - t0; if (d >= 0) k += a * Math.exp(-d / 0.02); } return k; };
const preAt = (T, age) => { let k = 0; for (const [t0, a, len] of T.pre) { const d = age - t0; if (d >= 0) k = Math.max(k, a * (d < 0.012 ? d / 0.012 : Math.exp(-(d - 0.012) / len))); } return k; };
const afterAt = (T, age) => { const d = age - T.hit - T.end; return d <= 0 ? 0 : T.after * Math.min(1, d / 0.05) * Math.exp(-d / 0.32); };

// ---- The flashes: each lights the cloud round it (clouds.js, the storm wall's shaders read flashP and flashI) and the
// world; four at once
const FLASH = Array.from({ length: 4 }, () => ({ p: new THREE.Vector3(), r: 200, k: 0, age: 9, T: null, light: 1, close: 0 }));
export const flashP = FLASH.map(() => new THREE.Vector4()), flashI = new Float32Array(4);

// ---- The bolts: BOLTS slots, each up to SEGS segments of ribbon (its main channel, branches, streamers and the flare
// at its foot), six vertices to a segment. Each vertex: the point it stands at, the line's direction there, which side
// of the ribbon it is on and how bright the channel is there (aSide), and its slot, how heavy the line is there (width
// and light: 1 the main channel, less out along a branch), when the leader reaches it, and what it is (aInfo: 0 the
// main channel, 1 a branch, 2 a streamer, 4 the flare)
const BOLTS = 6, SEGS = 640, VS = SEGS * 6;
const vP = new Float32Array(BOLTS * VS * 3), vT = new Float32Array(BOLTS * VS * 3), vS = new Float32Array(BOLTS * VS * 2), vI = new Float32Array(BOLTS * VS * 4);
for (let i = 0; i < BOLTS * VS; i++) vI[i * 4] = -1;
export const boltGeo = new THREE.BufferGeometry();
const ATTR = [['position', vP, 3], ['aTan', vT, 3], ['aSide', vS, 2], ['aInfo', vI, 4]].map(([k, a, w]) => { const at = new THREE.BufferAttribute(a, w); boltGeo.setAttribute(k, at); return at; });
// per bolt, every frame: A (the leader's time, the main channel's light, the branches', the afterimage), B (the core's
// half-width and the glow's in metres, how many pixels they may grow to close by, the leader's light)
export const BOLT_U = {
  boltA: { value: Array.from({ length: BOLTS }, () => new THREE.Vector4()) }, boltB: { value: Array.from({ length: BOLTS }, () => new THREE.Vector4()) },
  boltCore: { value: new THREE.Color(1.0, 0.96, 1.0).multiplyScalar(18) }, boltGlow: { value: new THREE.Color(0.4, 0.46, 1.0).multiplyScalar(1.15) }, boltAfter: { value: new THREE.Color(0.55, 0.38, 1.0) },
  uPxB: PIXFX_U.uPxB,   // (drawn in blocks of the screen, as the effects' texels: render/pixfx.js)
};
const SLOT = Array.from({ length: BOLTS }, () => ({ on: false, age: 0, T: null, K: null, used: 0, ground: null, lightP: new THREE.Vector3(), hitDone: true, impact: false, big: 1, bright: 1 }));
let slotNext = 0;
export const boltsLit = () => SLOT.some((s) => s.on);

// A jagged line from a to b (flat [x, y, z, …] arrays): halved again and again, each middle pushed square to its segment
// by a share of its length (coarse meanders first, then finer kinks, so it zigzags at every scale); flat: how much of
// the push may be up or down (a crawler along the cloud base stays level)
function jag(a, b, levels, rough, flat = 1) {
  let p = [a[0], a[1], a[2], b[0], b[1], b[2]];
  for (let l = 0; l < levels; l++) {
    const out = [p[0], p[1], p[2]], k = rough * (l === 0 ? 0.55 : l === 1 ? 0.75 : 1);
    for (let i = 3; i < p.length; i += 3) {
      const dx = p[i] - p[i - 3], dy = p[i + 1] - p[i - 2], dz = p[i + 2] - p[i - 1], L2 = dx * dx + dy * dy + dz * dz || 1e-6, len = Math.sqrt(L2);
      let rx = Math.random() - 0.5, ry = (Math.random() - 0.5) * flat, rz = Math.random() - 0.5; const d = (rx * dx + ry * dy + rz * dz) / L2; rx -= dx * d; ry -= dy * d; rz -= dz * d;
      out.push((p[i] + p[i - 3]) / 2 + rx * len * k, (p[i + 1] + p[i - 2]) / 2 + ry * len * k, (p[i + 2] + p[i - 1]) / 2 + rz * len * k, p[i], p[i + 1], p[i + 2]);
    }
    p = out;
  }
  return p;
}
const lenOf = (p) => { let s = 0; for (let i = 3; i < p.length; i += 3) s += Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2], p[i + 2] - p[i - 1]); return s; };
const levelsFor = (len, seg) => Math.max(3, Math.min(8, Math.round(Math.log2(Math.max(2, len / seg)))));
// close to the eye, each segment halved again (and jagged) until it is no more than some 20 pixels long, so a bolt that
// lands beside you is as finely broken as one far off
function refine(p, cam) {
  for (let pass = 0; pass < 4; pass++) {
    let any = false; const out = [p[0], p[1], p[2]];
    for (let i = 3; i < p.length; i += 3) {
      const ax = p[i - 3], ay = p[i - 2], az = p[i - 1], bx = p[i], by = p[i + 1], bz = p[i + 2], dx = bx - ax, dy = by - ay, dz = bz - az, L2 = dx * dx + dy * dy + dz * dz, len = Math.sqrt(L2);
      const mx = (ax + bx) / 2, my = (ay + by) / 2, mz = (az + bz) / 2;
      if (len > 0.3 && len > Math.hypot(mx - cam.x, my - cam.y, mz - cam.z) * 0.035) {
        let rx = Math.random() - 0.5, ry = Math.random() - 0.5, rz = Math.random() - 0.5; const d = (rx * dx + ry * dy + rz * dz) / L2; rx -= dx * d; ry -= dy * d; rz -= dz * d;
        out.push(mx + rx * len * 0.3, my + ry * len * 0.3, mz + rz * len * 0.3); any = true;
      }
      out.push(bx, by, bz);
    }
    p = out; if (!any) break;
  }
  return p;
}
// the last of a bolt's way down, held nearer the straight line from its top to its foot: left to itself one in five ran
// ten metres or more sideways a few metres over the ground, and beside you that looks like a bolt thrown along the floor
function plumb(p, top, ground) {
  const H = top[1] - ground[1]; if (H < 1) return p;
  for (let i = 0; i < p.length; i += 3) { const h = p[i + 1] - ground[1], k = Math.min(1, 0.3 + 0.7 * Math.max(0, h) / 45), u = Math.max(0, Math.min(1, h / H)); for (const a of [0, 2]) { const on = ground[a] + (top[a] - ground[a]) * u; p[i + a] = on + (p[i + a] - on) * k; } }
  return p;
}
// a direction turned off d by between a0 and a1 radians, any way round it, then leant down (lean: how far at least)
function fork(d, a0, a1, lean) {
  const q = [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5], k = q[0] * d[0] + q[1] * d[1] + q[2] * d[2];
  for (let i = 0; i < 3; i++) q[i] -= d[i] * k;
  const ql = Math.hypot(...q) || 1, a = rr(a0, a1), o = [0, 1, 2].map((i) => d[i] * Math.cos(a) + (q[i] / ql) * Math.sin(a));
  if (lean !== null && o[1] > -lean) o[1] = -lean - Math.random() * 0.3;
  const l = Math.hypot(...o); return o.map((v) => v / l);
}
const dirAt = (p, i) => { const j = Math.min(i + 3, p.length - 3), h = Math.max(i - 3, 0), d = [p[j] - p[h], p[j + 1] - p[h + 1], p[j + 2] - p[h + 2]], l = Math.hypot(...d) || 1; return d.map((v) => v / l); };

// The bolt's lines, laid out: the main channel from top to ground (or, crawling, along the cloud base), its branches and
// theirs, and the streamers rising from the ground round its foot. Each line: its points, and at each how heavy (w), how
// bright (f) and when the leader reaches it (t). dist: how far off it is seen (fewer, coarser points far off).
function layout(K, top, ground, dist, lead, crawl) {
  const seg = Math.max(1.6, dist * 0.006), lines = [], cam = camera.position;
  // (the leader's pace: down the main channel in lead seconds, in jerks, a seventh of the way each)
  let main, S, spm;
  const steps = (s) => Math.ceil(s / (S / 7)) * (S / 7) * spm;
  const addLine = (p, kind, w0, w1, t0, pace, gen) => {
    p = refine(p, cam); const n = p.length / 3, w = new Float32Array(n), f = new Float32Array(n), t = new Float32Array(n), knots = Array.from({ length: Math.ceil(n / 6) + 2 }, () => rr(0.7, 1.2));
    let s = 0; const L = lenOf(p) || 1;
    for (let i = 0; i < n; i++) {
      if (i) s += Math.hypot(p[i * 3] - p[i * 3 - 3], p[i * 3 + 1] - p[i * 3 - 2], p[i * 3 + 2] - p[i * 3 - 1]);
      const u = s / L, kn = i / 6, k0 = Math.floor(kn), noise = knots[k0] + (knots[k0 + 1] - knots[k0]) * (kn - k0);
      w[i] = w0 + (w1 - w0) * u; t[i] = t0 + (kind === 0 ? steps(s) : s * spm * pace);
      // (the main channel melts into the cloud at its top and is brightest low down; each line brighter and dimmer along it)
      f[i] = noise * (kind === 0 && !crawl ? Math.min(1, u / 0.07) * (0.75 + 0.35 * u) : 1);
    }
    lines.push({ p, w, f, t, kind, gen, L });
    return lines.at(-1);
  };
  if (!crawl) {
    const H = top[1] - ground[1]; main = refine(plumb(jag(top, ground, levelsFor(Math.hypot(H, top[0] - ground[0], top[2] - ground[2]) * 1.2, seg), 0.42), top, ground), cam); S = lenOf(main); spm = lead / S;
    const m = addLine(main, 0, 0.8, 1, 0, 1, 0);
    // (the last stretch is closed from below: a streamer rising off the ground meets the leader as it comes)
    for (let i = 0, s = 0, n = main.length / 3; i < n; i++) { if (i) s += Math.hypot(main[i * 3] - main[i * 3 - 3], main[i * 3 + 1] - main[i * 3 - 2], main[i * 3 + 2] - main[i * 3 - 1]); if (s > S * 0.93) m.t[i] = lead * (0.8 + 0.2 * (S - s) / (S * 0.07)); }
  } else {
    // (a channel crawling out along the cloud base both ways from the flash, level, branching sideways)
    const a = Math.random() * 6.283, len = rr(300, 800) * Math.min(1.4, Math.max(0.6, dist / 1500)), b = [top[0] + Math.cos(a) * len, top[1] + rr(-20, 20), top[2] + Math.sin(a) * len];
    const c = [top[0] - Math.cos(a) * len * 0.6, top[1] + rr(-20, 20), top[2] - Math.sin(a) * len * 0.6];
    main = jag(top, b, levelsFor(len * 1.2, seg), 0.36, 0.25); S = lenOf(main); spm = lead / S;
    addLine(main, 0, 0.7, 0.45, 0, 1, 0); addLine(jag(top, c, levelsFor(len * 0.7, seg), 0.36, 0.25), 0, 0.7, 0.45, 0, 1, 0);
  }
  // branches off the main channel's upper part and theirs (two generations), down and away, tapering to their tips;
  // growing a little slower than the leader, so some had not got far when it touched down (and stay that short)
  const far = Math.min(1, 900 / Math.max(dist, 1)), nb = Math.max(2, Math.round(ri(...K.br) * (0.5 + 0.5 * far)));
  const grow = (parent, n, gen) => {
    const np = parent.p.length / 3;
    for (let b = 0; b < n; b++) {
      const i = Math.floor(np * rr(gen ? 0.1 : 0.05, gen ? 0.7 : 0.72)), s0 = [parent.p[i * 3], parent.p[i * 3 + 1], parent.p[i * 3 + 2]], d = fork(dirAt(parent.p, i * 3), 0.35, 1.0, crawl ? null : 0.15);
      if (crawl) d[1] *= 0.15;
      // (ending well clear of the ground: only the main channel reaches it)
      const left = parent.L * (1 - i / np); let len = left * (gen ? rr(0.25, 0.55) : rr(0.2, 0.5));
      if (!crawl && d[1] < 0) len = Math.min(len, (s0[1] - ground[1] - rr(6, 20)) / -d[1]);
      if (len < 3) continue;
      const end = s0.map((v, k) => v + d[k] * len);
      const w0 = parent.w[i] * (gen ? 0.6 : 0.55), line = addLine(jag(s0, end, levelsFor(len * 1.2, seg), 0.45), 1, w0, w0 * 0.15, parent.t[i], 1.25, gen + 1);
      if (gen < 1 && Math.random() < K.sub) grow(line, ri(1, 2), gen + 1);
    }
  };
  grow(lines[0], nb, 0);
  // streamers: short, faint, rising off the ground round its foot, and fading as the stroke takes the leader's
  if (!crawl && dist < 600) for (let k = 0, n = ri(1, 3); k < n; k++) {
    const a = Math.random() * 6.283, r = rr(5, 22), x = ground[0] + Math.cos(a) * r, z = ground[2] + Math.sin(a) * r, y = Math.max(heightAt(x, z), -1), h = rr(3, 12);
    addLine(jag([x, y, z], [x + rr(-2, 2), y + h, z + rr(-2, 2)], 3, 0.4), 2, 0.45, 0.1, lead * 0.72, 3, 1);
  }
  return lines;
}

// write a bolt's lines into its slot (only that range sent to the card); the flare at its foot last
const QUAD = [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]];
function writeBolt(slot, lines, ground) {
  const S = SLOT[slot], v0 = slot * VS; let v = v0;
  const put = (x, y, z, tx, ty, tz, side, f, w, t, kind) => { vP[v * 3] = x; vP[v * 3 + 1] = y; vP[v * 3 + 2] = z; vT[v * 3] = tx; vT[v * 3 + 1] = ty; vT[v * 3 + 2] = tz; vS[v * 2] = side; vS[v * 2 + 1] = f; vI[v * 4] = slot; vI[v * 4 + 1] = w; vI[v * 4 + 2] = t; vI[v * 4 + 3] = kind; v++; };
  const end = v0 + VS - (ground ? 6 : 0);
  for (const L of lines) {
    const p = L.p, n = p.length / 3;
    for (let i = 0; i + 1 < n && v + 6 <= end; i++) for (const [side, e] of QUAD) { const j = i + e, d = dirAt(p, j * 3); put(p[j * 3], p[j * 3 + 1], p[j * 3 + 2], d[0], d[1], d[2], side, L.f[j], L.w[j], L.t[j], L.kind); }
  }
  if (ground) for (const [sx, e] of QUAD) put(ground.x, ground.y + 0.4, ground.z, 0, 0, 0, sx, e * 2 - 1, 1, 0, 4);
  const used = v - v0; for (; v < v0 + Math.max(S.used, used); v++) vI[v * 4] = -1;
  S.used = used;
  for (const at of ATTR) { at.addUpdateRange(v0 * at.itemSize, Math.max(used, v - v0) * at.itemSize); at.needsUpdate = true; }
}

// A strike: `at` where the flash is (in the cloud, or the bolt's top), r how far its light reaches in the cloud; `ground`
// where a bolt strikes (none: a flash in the cloud only); light how much it lights the world (1 a strike in view a few
// hundred metres off); hear how loud its thunder may be (stormwall.js turns its own down far from the wall); kind: how
// heavy a strike (KINDS); hit: how long until its first return stroke (the build-up and the leader fit into it: a boss
// fight's bolt lands exactly when its blow does); impact: whether it blasts the ground where it lands (a boss fight's
// bolts do their own); crawl: for a flash in the cloud, the cloud base's height, to send a channel crawling along it.
// Thunder follows from wherever it is nearest you.
export function strike({ at, r = 200, ground = null, light = 1, big = 1, hear = 1, kind = 'storm', hit = null, impact = true, crawl = null }) {
  const K = KINDS[kind] || KINDS.storm, L = FLASH.find((f) => f.k <= 0.01 && f.age > (f.T ? f.T.hit + f.T.end + 0.3 : 0)) || FLASH.reduce((a, b) => (a.age > b.age ? a : b));
  const T = timeline(K, hit ?? (ground ? rr(...K.pre) + rr(...K.lead) : rr(0, 0.12)));
  L.p.copy(at); L.r = r; L.age = 0; L.T = T; L.k = 0;
  // (how near you the light is, from the nearest point of the bolt: a strike a few hundred metres off fills the sky)
  const cam = camera.position, near = ground ? _q.copy(ground).lerp(at, 0.3) : at, dist = Math.max(30, near.distanceTo(cam));
  L.light = light * Math.min(1.6, (600 / (dist + 150)) ** 2); L.close = Math.max(0, 1 - dist / 450) * (ground ? 1 : 0.3);   // (falling off fast: a far one only glimmers)
  const crawling = !ground && crawl !== null && dist < 2600;
  if (ground || crawling) {
    const slot = slotNext, S = SLOT[slot]; slotNext = (slotNext + 1) % BOLTS;
    const K2 = crawling ? KINDS.crawl : K, top = crawling ? [at.x, crawl, at.z] : [at.x, at.y, at.z];
    writeBolt(slot, layout(K2, top, ground && [ground.x, ground.y, ground.z], at.distanceTo(cam), T.lead, crawling), ground);
    Object.assign(S, { on: true, age: 0, T, K: K2, ground: ground?.clone() || null, hitDone: false, impact: !!ground && impact, big, bright: K2.bright });
    if (ground) S.lightP.copy(ground).setY(ground.y + 6);
    BOLT_U.boltB.value[slot].set(K2.core, K2.glow, K2.px, 0);
  }
  LIGHTNING.strikes++; LIGHTNING.last = { at: at.clone(), ground: ground?.clone() || null, dist, time: performance.now(), hit: T.hit, delay: T.hit + dist / 343, strokes: T.strokes.length };
  // the thunder: how far (sound at 343 m/s, from the return stroke), from which side, and how big
  _r.subVectors(near, cam).normalize(); camera.getWorldDirection(_s); const pan = Math.max(-1, Math.min(1, _r.x * -_s.z + _r.z * _s.x));
  if (hear > 0.005) sound('stormThunder', { dist, pan, big: (ground ? big : big * 0.7) * hear, lead: T.hit });   // (hear: how loud it may be where you are, 0 for none)
  if (ground && dist < 350) setTimeout(() => addShake(0.3 * (1 - dist / 350)), (T.hit + dist / 343) * 1000);   // (the crack shakes the air)
  return L;
}
const _q = new THREE.Vector3(), _r = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

// A thunderstorm's strike somewhere round you (weather.js): mostly where you're looking; a few close and blinding, most
// far off, some only flashing inside the clouds (now and then crawling along their base). The cloud base is that of the
// storm's low clouds (sky.js).
export function skyStrike(night = 0, far = false) {
  const cam = camera.position; camera.getWorldDirection(_s); _s.y = 0; _s.normalize();
  const roll = far ? 1 : Math.random(), dist = roll < 0.14 ? 120 + Math.random() * 330 : roll < 0.65 ? 450 + Math.random() * 1400 : 1800 + Math.random() * 2400;
  const a = Math.atan2(_s.z, _s.x) + (Math.random() < 0.75 ? (Math.random() - 0.5) * 1.3 : Math.random() * Math.PI * 2);
  const x = cam.x + Math.cos(a) * dist, z = cam.z + Math.sin(a) * dist, g = Math.max(heightAt(x, z), -1);
  const base = Math.max(g + 110, 210 + Math.random() * 60), bolt = dist < 1800 ? Math.random() < 0.8 : Math.random() < 0.3;
  const at = new THREE.Vector3(x + (Math.random() - 0.5) * 120, bolt ? base : base + 40 + Math.random() * 120, z + (Math.random() - 0.5) * 120);
  return strike({ at, r: 300, ground: bolt ? new THREE.Vector3(x, g, z) : null, light: (bolt ? 1 : 0.6) * (0.8 + night * 0.4), crawl: !bolt && Math.random() < 0.4 ? Math.max(g + 50, 108 + Math.random() * 14) : null });
}

// Per frame, after the sky (it is the sky's light that flashes): the strikes' flickers, the bolts, and the world lit by
// them. still: the screenshot tests (nothing flashes).
const COLD = new THREE.Color(0.78, 0.84, 1.0), _d = new THREE.Vector3();
export function updateLightning(dt, still) {
  if (still) { flashI.fill(0); FLASH.forEach((f) => (f.k = 0)); SLOT.forEach((s, i) => { s.on = false; BOLT_U.boltA.value[i].set(-1, 0, 0, 0); }); LIGHTNING.glow = 0; return; }
  const soft = LIGHTNING.soft; let lit = 0, close = 0; _d.set(0, 0, 0);
  FLASH.forEach((f, i) => {
    f.age += dt; const T = f.T;
    if (!T || f.age > T.hit + T.end + 1.5) f.k = 0;
    else { const st = strokeAt(T, f.age), pre = preAt(T, f.age); f.k = Math.min(1.3, st + pre) * (soft ? 0.5 : 1); const l = (st + pre * 0.12) * f.light; if (l > 0.002) { lit += l; close = Math.max(close, blindAt(T, f.age) * f.close); _d.addScaledVector(_r.subVectors(f.p, camera.position).normalize(), l); } }
    flashP[i].set(f.p.x, f.p.y, f.p.z, f.r); flashI[i] = f.k * 1.1;
  });
  // the bolts: each one's leader, strokes and afterimage for its shader; its blast on the ground as the first stroke
  // lands; and close by, the ground round its foot lit by each stroke
  SLOT.forEach((S, i) => {
    const A = BOLT_U.boltA.value[i], B = BOLT_U.boltB.value[i]; if (!S.on) { A.set(-1, 0, 0, 0); return; }
    S.age += dt; const T = S.T; if (S.age > T.hit + T.end + 1.6) { S.on = false; A.set(-1, 0, 0, 0); return; }
    const vis = soft ? 0.7 : 1, st = strokeAt(T, S.age);
    A.set(Math.min(S.age - (T.hit - T.lead), T.lead + 1e-3), st * S.bright * vis, branchAt(T, S.age) * S.bright * vis, afterAt(T, S.age) * Math.min(1, S.bright * 2));
    B.w = S.age < T.hit ? 0.025 * S.bright : 0;   // (the leader: faint)
    if (!S.hitDone && S.age >= T.hit) { S.hitDone = true; if (S.impact && S.ground.y > 0.3 && S.ground.distanceTo(camera.position) < 450) LIGHTNING.impact?.(S.ground, S.big); }
    if (S.ground && st > 0.02 && S.lightP.distanceToSquared(camera.position) < 120 * 120) askLight(S.lightP, 70 * st * S.bright * (soft ? 0.35 : 1), 50, 0xc8d8ff, 1.5, false);
  });
  // (it rises at once and lingers a moment as it fades, as the eye holds it)
  // (by day it lifts a land already lit, by night one in the dark)
  lit = Math.min(lit, 1.3) * (soft ? 0.4 : 1) * (1 - 0.45 * LIGHT.day); LIGHTNING.glow = lit = Math.max(lit, LIGHTNING.glow * Math.exp(-dt / 0.07));
  if (lit < 0.003) return;
  // the land: the sky's light and the sun's (or moon's) cold and bright for a moment, so the wet world glints with it
  hemi.intensity += lit * 1.3; hemi.color.lerp(COLD, Math.min(1, lit)); hemi.groundColor.lerp(_c.setRGB(0.25, 0.28, 0.35), Math.min(1, lit) * 0.5);
  sun.intensity += lit * 1.6; sun.color.lerp(COLD, Math.min(1, lit)); scene.environmentIntensity += lit * 0.8;
  // the sky and the air flare, most towards the strike; the clouds that way light up
  const U = skyDome.material.uniforms, k = Math.min(1, lit * 0.6); _c.copy(COLD).multiplyScalar(0.55);
  U.top.value.lerp(_c, k * 0.7); U.hor.value.lerp(_c, k); scene.fog.color.lerp(_c, k * 0.6);
  const dl = _d.length(); if (dl > 1e-4) _d.multiplyScalar(1 / dl);
  for (const c of [...clouds, ...stormClouds]) { if (!c.visible) continue; const f = Math.max(0, _r.subVectors(c.position, camera.position).normalize().dot(_d)); c.material.color.lerp(_c.setRGB(1.6, 1.7, 2.0), Math.min(1, lit * (0.25 + 0.75 * f ** 3))); }
  // the eye: by night the land leaps out of the dark for a moment; a strike close by all but blinds you
  renderer.toneMappingExposure *= 1 + lit * (0.2 + LIGHT.night * 0.7) + (soft ? 0 : close * 1.1);
}

// ---- The bolts' shaders (the storm wall's bolt pass, stormwall.js, gives them its uniforms: the camera, the depth kept
// for them, the resolution, the haze and the player's mist). Each line a ribbon turned to face the camera, as wide as
// its glow reaches; the core never thinner than about a pixel (and dimmer for it), the glow never under a few; far off
// hazier and wider, its light thinned by the air between.
export const BOLT_VERT = `
  attribute vec3 aTan; attribute vec2 aSide; attribute vec4 aInfo; uniform vec3 camPos; uniform vec2 fullRes; uniform float fogV, uPxB;
  uniform vec4 boltA[${BOLTS}], boltB[${BOLTS}];
  varying vec2 vQ; varying vec4 vK; varying vec3 vW; varying float vCore, vGlow, vFlare;
  void main() {
    gl_Position = vec4(0.0, 0.0, -2.0, 1.0); vK = vec4(0.0); vQ = vec2(0.0); vCore = vGlow = 1.0; vFlare = 0.0; vW = position;
    if (aInfo.x < 0.0) return;
    int s = int(aInfo.x + 0.5); vec4 A = boltA[s], B = boltB[s];
    float w = aInfo.y, at = aInfo.z, kind = aInfo.w;
    if (at > A.x) return;   // (the leader hasn't reached it: or, after the stroke, it never did)
    float lit = kind < 0.5 ? A.y : kind < 1.5 ? A.z * w : kind < 2.5 ? A.z * w * 0.4 : A.y;
    float lead = B.w * (0.3 + 0.7 * w) * (1.0 + 3.0 * exp(-(A.x - at) / 0.012)) * (kind > 3.5 ? 0.0 : 1.0);   // (its tips brighter)
    float after = kind > 3.5 ? 0.0 : A.w * (kind < 0.5 ? 1.0 : 0.3 * w);
    float f = kind > 3.5 ? 1.0 : aSide.y; lit *= f; lead *= f; after *= f;
    if (lit + lead + after < 1e-3) return;
    vec3 p = position; float d = length(p - camPos), px = 2.0 * d / (projectionMatrix[1][1] * fullRes.y), hz = 1.0 - exp(-d / max(fogV * 1.6, 1.0));
    float thin = kind < 0.5 ? 1.0 : 0.3 + 0.7 * w, core = B.x * thin, glow = B.y * (0.35 + 0.65 * thin);
    // (close by, held to a few pixels: an eye or a lens sees a near channel's glow as a few degrees, not metres)
    float cpx = clamp(core * (1.0 - 0.6 * hz), px * 0.8, px * 3.0 * B.z * thin), gpx = clamp(glow * (1.0 + 2.5 * hz), px * 3.5 * (1.0 + 1.5 * hz), px * 13.0 * B.z * (0.35 + 0.65 * thin));
    float air = exp(-d / max(fogV * 2.4, 1.0)) * (1.0 - 0.45 * hz);   // (its light thinned by the air between)
    vK = vec4(lit * air, lead * air, after * air, sqrt(min(1.0, core / cpx)));
    vCore = max(cpx, px * 0.7 * uPxB); vGlow = max(gpx, px * 2.0 * uPxB);   // (never thinner than its blocks, or it would fall between them; as bright as it was)
    if (kind > 3.5) {   // the flare where it meets the ground: a disc facing the camera (half of it hidden by the ground)
      float R = clamp(gpx * 3.0, px * 18.0, px * 45.0 * B.z); vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      p += (rt * aSide.x + up * aSide.y) * R; vQ = aSide; vFlare = 1.0; vGlow = R;
    } else {
      vec3 v = normalize(p - camPos), sd = cross(aTan, v); float l = length(sd); sd = l > 1e-4 ? sd / l : normalize(cross(vec3(0.0, 1.0, 0.0), v) + 1e-5);
      vK.xyz *= smoothstep(0.06, 0.3, l);   // (a stretch seen end on twists its ribbon into a sheet: let it go)
      float H = vGlow * 6.0 + vCore; p += sd * aSide.x * H; vQ = vec2(aSide.x * H, H);
    }
    vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;
// (two draws of the same ribbons: the core and the glow round it blended by the brighter of bolt and scene, so where a
// jagged channel's ribbons overlap, or two bolts cross, they never pile up into a white blaze; then (HALO) the wide faint
// halo added, so it lifts even a bright day's sky, faint enough that the overlaps don't tell)
export const BOLT_FRAG = `
  uniform sampler2D tLin; uniform vec2 fullRes, camNF; uniform vec3 camPos, boltCore, boltGlow, boltAfter; uniform float mzR1, mzAmt, mzTop, mzSoft;
  varying vec2 vQ; varying vec4 vK; varying vec3 vW; varying float vCore, vGlow, vFlare; ${PX_BLOCK_GLSL}
  float lin(float d) { return camNF.x * camNF.y / (camNF.y - d * (camNF.y - camNF.x)); }
  void main() {
    vec2 Q = pxBlock(vQ);   // (the channel's own shape taken at the middle of each block of pixels: a jagged line of squares; the light it throws round it, vQ, is smooth)
    if (vK.x + vK.y + vK.z <= 0.0) discard;
    if (texture2D(tLin, gl_FragCoord.xy / fullRes).r < lin(gl_FragCoord.z) - 2.0) discard;
    float core, glow, wide;
    if (vFlare > 0.5) { float r = length(vQ); if (r > 1.0) discard; core = exp(-r * r * 140.0); glow = exp(-r * 9.0) * 0.8; wide = exp(-r * 3.0) * 0.3 * (1.0 - r); }
    else { float x = abs(Q.x), e = 1.0 - smoothstep(0.55, 1.0, x / vQ.y); core = exp(-(x * x) / (vCore * vCore) * 2.2); x = abs(vQ.x); e = 1.0 - smoothstep(0.55, 1.0, x / vQ.y); glow = exp(-x / vGlow) * e; wide = exp(-x / (vGlow * 2.6)) * 0.2 * e; }
    if (vFlare < 0.5) core = core > 0.2 ? 1.0 : 0.0;   // (a solid white core of blocks)
    // (the foot of a far one fades into the player's mist)
    float mk = mzAmt * smoothstep(60.0, mzR1, length(vW.xz - camPos.xz)); float mu = clamp((mzTop + 4.0 - vW.y) / mzSoft, 0.0, 1.0); mk *= mu * mu * (3.0 - 2.0 * mu);
    float g = vK.x + vK.y * 0.25; g = 1.2 * g / (1.0 + 0.6 * g);   // (the glow saturating: a heavier bolt's is wider, hardly brighter)
  #ifdef HALO
    vec3 c = boltGlow * (glow * 0.12 + wide) * g * 0.7 + boltAfter * glow * vK.z * 0.15;
  #else
    vec3 c = boltCore * core * (vK.x * vK.w + vK.y * 0.35) + boltGlow * glow * g + boltAfter * (core * 0.5 + glow * 0.3) * vK.z;
  #endif
    gl_FragColor = vec4(c * (1.0 - 0.75 * mk), 1.0);
  }`;
