// Zeus's storm wall: Valtos stays sealed this milestone. A supercell some 900 m high, its dome half as high again, stands
// on the marsh border (a contour of the biome field, so it follows the same wiggles as the land), turning slowly round the
// marsh and boiling upward, lit from inside by lightning, and anything that walks into it is pushed back out by the wind.
//   The cloud is a volume (storm-shader.js), marched just before the atmosphere pass at a sixteenth of its pixels and
//   worked into a half-sized picture kept from frame to frame, which that pass lays over the scene, behind what is nearer.
//   It does its own aerial perspective (darkened and blued with distance, but never lost in the player's mist), so it
//   looms on the horizon from anywhere on the island. Its shape comes from a 2D field of how far each place lies inside
//   the border, baked once. Why it is as it is, and what it costs: docs/plans/storm-wall.md.
//   Lightning (lightning.js, shared with the weather's thunderstorms): flashes in the cloud every second or so, some
//   striking down out of it as bolts; thunder follows at the speed of sound.
//   Near the wall the wind turns and blows into it, rain falls, the light darkens and dust is swept in.
//   On Low graphics (no post passes) a plain curtain stands in for it.
import { lod0 } from '../render/lod0.js';
import * as THREE from 'three';
import { Pass, FullScreenQuad } from '../../vendor/three/jsm/postprocessing/Pass.js';
import { biomeWeights, heightAt, fbm } from './gen.js';
import { scene, camera, composer, atmosphere, renderer, GFX, hemi, CONTEXT } from '../render/core.js';
import { ATMO } from '../render/atmosphere.js';
import { WIND } from './wind.js';
import { WEATHER } from './weather.js';
import { LIGHTNING, strike, flashP, flashI, boltGeo, BOLT_U, boltsLit, BOLT_VERT, BOLT_FRAG } from './lightning.js';
import { addShake } from '../render/fx.js';
import { stormAmbience } from '../audio/sound.js';
import { NOISE_FRAG, GRID, GRID_FRAG, MARCH_FRAG, RESOLVE_FRAG, KEEP_FRAG, DUST_VERT, DUST_FRAG } from './storm-shader.js';
import { ULTRA } from '../render/quality.js';
import { MOOD } from '../render/mood.js';
import { CAPS } from '../render/caps.js';
import { lerp } from '../util/math.js';
// (how far it is gone behind the Chimera's fight's own sky, 0 to 1: under that red and then green sky it stood as a grey block)
const away = () => { const w = Math.max(MOOD.w.ember, MOOD.w.venom); return w * w * (3 - 2 * w); };

const WALL_V = 0.3, TOP = 860;   // (where the anvil spreads: the dome over the middle climbs some 300 m higher)
// The picture kept from frame to frame is this many times smaller than the frame each way (the march itself twice that:
// storm-shader.js), and by the preset how many strides a ray may take, how long they are, and whether the smallest heads
// are looked up
const SCALE = ULTRA ? 1 : 2, QUALITY = { medium: [64, 1.6, false], high: [84, 1, true], ultra: [110, 1, true] };
const E = 2600, FS = 20, FN = Math.round((2 * E) / FS) + 1;   // (the border field: ±E metres, a texel every FS)
const CENTRE = new THREE.Vector2(-950, 950);                   // (the marsh's middle, which the storm turns round)
const _w = { p: 0, y: 0, v: 0, r: 0 };
const vAt = (x, z) => biomeWeights(x, z, _w).v;

export const STORM_WALL = { open: false, quiet: false, mesh: null, near: 0, away: 9999, flashes: 0 };   // (quiet: no lightning in the wall, for tests that weigh one frame against the next)
// How far inside the wall a point is (0 outside, rising to 1 a few metres in): the player controller pushes back by this
export function stormWallDepth(x, z) { if (STORM_WALL.open) return 0; return Math.min(1, Math.max(0, (vAt(x, z) - WALL_V) / 0.08)); }
// Direction out of the storm (towards lower Valtos weight), for the push-back
export function stormWallOut(x, z, out = new THREE.Vector2()) {
  const e = 3, gx = vAt(x + e, z) - vAt(x - e, z), gz = vAt(x, z + e) - vAt(x, z - e), l = Math.hypot(gx, gz) || 1;
  return out.set(-gx / l, -gz / l);
}

// ---- The border field: the signed distance to the border (inside Valtos positive) from the biome field's crossings
// spread outward (a two-pass chamfer), and the ground under it, smoothed, for the cloud's heights. Also the border's
// points and which way is in, where the lightning strikes.
const HOLDS = [62, 100, 250, 500, 800, 880, 1000, 1250]; let FIELD = null;
function buildField() {
  const N = FN, f = new Float32Array(N * N), d = new Float32Array(N * N).fill(1e9), pts = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) f[j * N + i] = vAt(-E + i * FS, -E + j * FS) - WALL_V;
  const cross = (a, b, xa, za, dx, dz) => {   // a crossing between two texels: each gets its distance to it
    const t = f[a] / (f[a] - f[b]); d[a] = Math.min(d[a], t * FS); d[b] = Math.min(d[b], (1 - t) * FS);
    const x = xa + dx * t * FS, z = za + dz * t * FS, s = f[b] > 0 ? 1 : -1; pts.push({ x, z, nx: dx * s, nz: dz * s });
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = -E + i * FS, z = -E + j * FS;
    if (i + 1 < N && (f[k] > 0) !== (f[k + 1] > 0)) cross(k, k + 1, x, z, 1, 0);
    if (j + 1 < N && (f[k] > 0) !== (f[k + N] > 0)) cross(k, k + N, x, z, 0, 1);
  }
  const D = FS * Math.SQRT2, pass = (k, n, w) => { if (d[n] + w < d[k]) d[k] = d[n] + w; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; if (i > 0) pass(k, k - 1, FS); if (j > 0) { pass(k, k - N, FS); if (i > 0) pass(k, k - N - 1, D); if (i + 1 < N) pass(k, k - N + 1, D); } }
  for (let j = N - 1; j >= 0; j--) for (let i = N - 1; i >= 0; i--) { const k = j * N + i; if (i + 1 < N) pass(k, k + 1, FS); if (j + 1 < N) { pass(k, k + N, FS); if (i + 1 < N) pass(k, k + N + 1, D); if (i > 0) pass(k, k + N - 1, D); } }
  // the ground near the border (sea level elsewhere), smoothed over some 100 m: the cloud's heights are measured from it
  const g = new Float32Array(N * N), g2 = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; if (d[k] < 700) g[k] = Math.max(0, heightAt(-E + i * FS, -E + j * FS)); }
  for (let r = 0; r < 2; r++) for (const [src, dst, step] of [[g, g2, 1], [g2, g, N]]) for (let k = 0; k < N * N; k++) {
    let s = 0, n = 0; for (let o = -3; o <= 3; o++) { const m = k + o * step; if (m >= 0 && m < N * N && (step === N || Math.floor(m / N) === Math.floor(k / N))) { s += src[m]; n++; } } dst[k] = s / n;
  }
  // whether any of the storm can be over a place, its billows pushed all the way out: its shelf and what hangs under it, its body or its anvil
  const holds = (k, i, j) => { const sd = (f[k] > 0 ? 1 : -1) * d[k]; if (sd < -720) return false; const x = -E + i * FS, z = -E + j * FS, q = Math.hypot(x - CENTRE.x, z - CENTRE.y), R = Math.hypot(x, z); return HOLDS.some((h) => macro(sd, h, q, R) > -140); };
  const data = new Uint16Array(N * N * 2); let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, sd = (f[k] > 0 ? 1 : -1) * Math.min(d[k], 3000);
    data[k * 2] = THREE.DataUtils.toHalfFloat(sd); data[k * 2 + 1] = THREE.DataUtils.toHalfFloat(g[k]);
    if (holds(k, i, j)) { const x = -E + i * FS, z = -E + j * FS; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }   // (the box the march stays in)
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGFormat, THREE.HalfFloatType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  // the tiles (400 m) that hold any cloud, each a box from below the ground to over the anvil: what the view is tested
  // against each frame to tell whether the wall can be seen at all
  const T = 20, tiles = [];
  for (let tj = 0; tj < N; tj += T) for (let ti = 0; ti < N; ti += T) {
    let any = false; for (let j = tj; j < Math.min(N, tj + T + 1) && !any; j++) for (let i = ti; i < Math.min(N, ti + T + 1); i++) if (holds(j * N + i, i, j)) { any = true; break; }
    if (any) tiles.push(new THREE.Box3(new THREE.Vector3(-E + ti * FS - 20, -40, -E + tj * FS - 20), new THREE.Vector3(-E + (ti + T) * FS + 20, TOP + 420, -E + (tj + T) * FS + 20)));
  }
  return { tex, pts, tiles, bounds: new THREE.Vector4(x0, z0, x1, z1) };
}
// the signed distance and smoothed ground at a place, read back from the field (bilinear, as the shader reads it)
function fieldAt(x, z) {
  const u = (x + E) / FS, v = (z + E) / FS, i = Math.max(0, Math.min(FN - 2, Math.floor(u))), j = Math.max(0, Math.min(FN - 2, Math.floor(v))), fu = Math.min(1, Math.max(0, u - i)), fv = Math.min(1, Math.max(0, v - j));
  const at = (a, b, c) => THREE.DataUtils.fromHalfFloat(FIELD.tex.image.data[((j + b) * FN + i + a) * 2 + c]);
  const lerp2 = (c) => (at(0, 0, c) * (1 - fu) + at(1, 0, c) * fu) * (1 - fv) + (at(0, 1, c) * (1 - fu) + at(1, 1, c) * fu) * fv;
  return [lerp2(0), lerp2(1)];
}
// how much of the wall stands between two points (0 none, 1 hidden): a few looks along the line between them at how deep
// each lies past the cloud's edge (for what is drawn over the air and the storm: render/over.js, beacon.js)
export function behindWall(a, b) {
  if (!FIELD || !STORM_WALL.mesh) return 0; const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.min(12, Math.ceil(L / 40)); let most = -1e9;
  for (let i = 1; i <= n; i++) { const k = (i - 0.5) / n; most = Math.max(most, fieldAt(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k)[0]); }
  return sm(-10, 40, most);
}
const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
// the storm's great shape as the shader has it (storm-shader.js macro: keep the two the same): how far inside it a point
// lies, from the field there (sd), its height over the ground, how far it is from the storm's middle and the island's
function macro(sd, h, q, r) {
  const shelf = 150 * sm(44, 60, h) * (1 - sm(64, 250, h)), wall = -6 + 84 * sm(120, 640, h) + 14 * sm(0, 60, h), top = (TOP + 520 * Math.exp(-q * q / 420000)) * (1 - 0.74 * sm(1150, 1900, q));
  const body = -smax(-(sd + Math.max(shelf, wall)), h - top, 140), a = Math.min(560 + sd, 1560 - q), t = sm(0, 480, a), anvil = Math.min(a * 0.6, 14 + 92 * t - Math.abs(h - (TOP + 34 - 50 * t)));
  return smax(body, anvil, 60) - 700 * sm(2150, 2600, r);
}
// how far out over the land from the border the cloud reaches at a height (for placing the bolts)
function reach(x, z, nx, nz, h) { let out = -40; for (let o = -40; o < 420; o += 12) { const X = x - nx * o, Z = z - nz * o; if (macro(fieldAt(X, Z)[0], h, Math.hypot(X - CENTRE.x, Z - CENTRE.y), Math.hypot(X, Z)) > 0) out = o; } return out; }

// ---- The bands of cloud wheeling round the storm (the player's requests, 14 Nov: "circles clouds around the massive
// storm… they spin around slowly to look more epic… very, very circular, like good circles… only 3 rings: one small on
// the bottom, one medium in the middle, and then one big on the top… a little bit thinner"): part of the storm's own cloud
// since Patch 45 (they were lumps of low-poly cloud drawn over it, and looked it), so they are lit, shaded, hazed and
// hidden as it is. Each: its height, half its thickness, how fast it turns (radians a second, the sign its way) and how
// clear of the storm it stands. Each is as tight as can be: just outside the nearest the storm comes to its middle at its
// height; the storm isn't round, so elsewhere a band runs into it and is lost in the cloud there.
const BANDS = [{ h: 215, th: 30, spin: 0.0125, gap: 90 }, { h: 440, th: 34, spin: -0.0105, gap: 110 }, { h: 690, th: 42, spin: 0.009, gap: 170 }];
function layBands() {
  let last = 0; return BANDS.map((b) => { let near = Infinity;
    for (let i = 0; i < 120; i++) { const a = (i / 120) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a); let out = 0;
      for (let q = 20; q < 2400; q += 12) { const x = CENTRE.x + dx * q, z = CENTRE.y + dz * q, [sd, g] = fieldAt(x, z); if (macro(sd, b.h - g, q, Math.hypot(x, z)) > 0) out = q; } if (out > 0) near = Math.min(near, out); }
    last = Math.max(near + b.gap, last * 1.14); return new THREE.Vector3(b.h, b.th, last); });
}

// ---- Lightning (lightning.js): a flash somewhere along the wall every second or so, mostly within sight of the camera,
// now and then anywhere; a third of them strike down out of the cloud onto the land in front of it
let nextFlash = 2, CAVES = [];
function flash(cam, forced, near) {
  const pts = FIELD.pts; let best = null, bd = Infinity;
  for (let i = 0; i < 6; i++) { const c = pts[Math.floor(Math.random() * pts.length)], dd = Math.hypot(c.x - cam.x, c.z - cam.z) * (0.6 + Math.random()); if (dd < bd) { bd = dd; best = c; } }
  if (!forced && Math.random() < 0.25) best = pts[Math.floor(Math.random() * pts.length)];
  if (near) { bd = Infinity; for (const c of pts) { const dd = Math.hypot(c.x - near.x, c.z - near.z); if (dd < bd) { bd = dd; best = c; } } }
  const bolt = forced === 'bolt' || (forced !== 'cloud' && Math.random() < 0.35);
  const [, g] = fieldAt(best.x, best.z), h = bolt ? 120 + Math.random() * 300 : 90 + Math.random() * 700, inward = bolt ? -reach(best.x, best.z, best.nx, best.nz, h) + 10 : 20 + Math.random() * 200;
  const at = new THREE.Vector3(best.x + best.nx * inward, g + h, best.z + best.nz * inward);
  let ground = null;
  if (bolt) { const out = 30 + Math.random() * 110, gx = best.x - best.nx * out + (Math.random() - 0.5) * 80, gz = best.z - best.nz * out + (Math.random() - 0.5) * 80; ground = new THREE.Vector3(gx, Math.max(heightAt(gx, gz), -1), gz); }
  // (never down into a Giant's cave: the land's height over one is its floor, under the rock)
  if (ground && CAVES.some((c) => Math.hypot(c.x - ground.x, c.z - ground.z) < 50)) ground = null;
  // (it lights the land round you only when you're near the wall: from across the island it flickers in the cloud alone)
  STORM_WALL.flashes++; const far = sm(350, 800, at.distanceTo(cam));
  // (and you hear it only near the wall: a faint rumble now and then from the temple, nothing at all from Olympos, the
  // whole storm within a couple of hundred metres; measured from where you stand to the border)
  const hear = STORM_WALL.away > 600 && Math.random() > 0.35 ? 0 : (1 - sm(150, 1500, STORM_WALL.away)) ** 2.5;   // (from far off only now and then)
  return strike({ at, r: bolt ? 180 : 90 + Math.random() * 260, ground, light: (bolt ? 0.6 : 0.25) * (1 - far), big: bolt ? 1 : 0.8, hear });
}

// ---- The passes. Before the atmosphere pass, while the scene's depth is still whole (the composer's buffers share
// their depth, and the atmosphere's pass writes over it): a few layers of the light's grid, the cloud marched, and the
// result worked into the picture kept from the frames before, for the atmosphere pass to lay over the frame (atmosphere.js:
// in the same pass, so it costs no resolve of its own). After it, only while a bolt is lit: the bolts, over the cloud,
// against the depth kept for them. Each pass is switched off altogether when it has nothing to do (updateStormWall).
const U = {
  tDepth: { value: null }, tLin: { value: null }, tField: { value: null }, tNoise: { value: null }, tLight: { value: null }, tNew: { value: null }, tNewFar: { value: null }, tOld: { value: null }, tOldFar: { value: null },
  projInv: { value: new THREE.Matrix4() }, camWorld: { value: new THREE.Matrix4() }, prevVP: { value: new THREE.Matrix4() }, camPos: { value: new THREE.Vector3() }, fullRes: { value: new THREE.Vector2(1, 1) }, halfRes: { value: new THREE.Vector2(1, 1) }, quartRes: { value: new THREE.Vector2(1, 1) }, off: { value: new THREE.Vector2() }, camNF: { value: new THREE.Vector2(0.15, 6000) },
  histOK: { value: 0 }, fresh: { value: 0.25 }, hot: { value: 0 }, spin: { value: 0 }, jitK: { value: 0 }, pxA: { value: 0.002 }, uLayer: { value: 0 },
  bounds: { value: new THREE.Vector4() }, field: { value: new THREE.Vector3(E, FS, FN) }, centre: { value: CENTRE }, uTop: { value: TOP },
  turnA: { value: new THREE.Vector2(1, 0) }, turnB: { value: new THREE.Vector2(1, 0) }, turnC: { value: new THREE.Vector2(1, 0) }, turnS: { value: new THREE.Vector2(1, 0) }, rise: { value: new THREE.Vector3() }, uFall: { value: 0 }, bands: { value: BANDS.map(() => new THREE.Vector3(0, 0, 1e5)) }, bandsAt: { value: BANDS.map(() => new THREE.Vector4()) },
  sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, ambCol: { value: new THREE.Color() }, gndCol: { value: new THREE.Color() }, dustCol: { value: new THREE.Color(1.05, 0.8, 0.56) }, fogCol: { value: new THREE.Color() },
  flashCol: { value: new THREE.Color(0.62, 0.7, 1.0).multiplyScalar(1.5) }, flashOn: { value: 0 }, fogV: { value: 2400 }, fogMax: { value: 0.62 }, hiK: { value: 0 },
  flashP: { value: flashP }, flashI: { value: [0, 0, 0, 0] }, ...BOLT_U,
  caves: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) },   // (x, floor, z, radius of the Giants' caves near the wall: no cloud in them)
  mzR0: ATMO.mzR0, mzR1: ATMO.mzR1, mzAmt: ATMO.mzAmt, mzTop: ATMO.mzTop, mzSoft: ATMO.mzSoft, mzCol: ATMO.mzCol, mzColUp: ATMO.mzColUp, mzSun: ATMO.mzSun, mzSunDir: ATMO.sunDir,   // (the player's mist, over the wall's foot as over the land)
};
const quad = (fragmentShader, defines = {}) => new FullScreenQuad(new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, defines, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `layout(location = 0) out highp vec4 pc_fragColor;\n#define gl_FragColor pc_fragColor\n${lod0(fragmentShader)}` }));
const HAZE = { day: 1 };   // (how fair a day it is for the wall's light and haze: updateStormWall)
// How dear a frame of the wall is, for the tests: strides a ray may take, the march's pixels, grid layers drawn (stormCost)
export const STORM_COST = { steps: 0, march: 0, kept: 0, layers: 0, drawn: 0 };
const TURN = [0.0022, 0.0042, 0.0068], RISE = [0.8, 2.6, 5];   // (how fast the lobes, billows and heads go round, radians a second: some 2, 4 and 6 m/s at the wall; and how fast they roll upward, m/s)
const OFFS = [[0, 0], [1, 1], [1, 0], [0, 1]];   // (which pixel of each four is marched, in turn)
const _frustum = new THREE.Frustum(), _m = new THREE.Matrix4(), _cc = new THREE.Color(), _lastP = new THREE.Vector3(), _gridSun = new THREE.Vector3(9, 9, 9);
class StormPass extends Pass {
  constructor() {
    super(); this.needsSwap = false; this.wall = false; this.still = false; this.frame = 0; this.good = 0; this.layer = 0; this.seenAt = -9; this.tick = 0;
    const type = CAPS.floatTarget ? THREE.HalfFloatType : THREE.UnsignedByteType, two = () => { const t = new THREE.WebGLMultipleRenderTargets(2, 2, 2, { type, depthBuffer: false }); for (const x of t.texture) { x.generateMipmaps = false; x.magFilter = x.minFilter = THREE.LinearFilter; } return t; };
    this.rt = two(); this.hist = [two(), two()]; this.lin = new THREE.WebGLRenderTarget(2, 2, { type, depthBuffer: false, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
    this.grid = new THREE.WebGL3DRenderTarget(...GRID, { depthBuffer: false }); const g = this.grid.texture; g.magFilter = g.minFilter = THREE.LinearFilter; g.wrapS = g.wrapT = g.wrapR = THREE.ClampToEdgeWrapping; g.generateMipmaps = false;
    this.marches = {}; this.resolve = quad(RESOLVE_FRAG); this.gridQ = quad(GRID_FRAG); this.keep = quad(KEEP_FRAG);
  }
  get march() { const k = ULTRA ? 'ultra' : GFX.level === 'high' ? 'high' : 'medium', [steps, long, fine] = QUALITY[k], D = { STEPS: steps, LONG: long.toFixed(2) }; STORM_COST.steps = steps; return (this.marches[k] ??= quad(MARCH_FRAG, fine ? { ...D, FINE: 1 } : D)); }
  setSize(w, h) {
    const hw = Math.max(1, Math.ceil(w / SCALE)), hh = Math.max(1, Math.ceil(h / SCALE)), qw = Math.ceil(hw / 2), qh = Math.ceil(hh / 2); this.rt.setSize(qw, qh); for (const t of this.hist) t.setSize(hw, hh); this.lin.setSize(w, h); this.good = 0;
    U.fullRes.value.set(w, h); U.halfRes.value.set(hw, hh); U.quartRes.value.set(qw, qh); STORM_COST.march = qw * qh; STORM_COST.kept = hw * hh;
  }
  // the light's grid: a couple of its layers a frame (the storm turns slowly, the sun slower); all of it at once when it is
  // new, when the light has moved on a couple of degrees since (an hour put forward), or when the wall comes back into view
  light(renderer) {
    const all = _gridSun.distanceToSquared(U.sunDir.value) > 0.0012 || this.tick - this.seenAt > 240, n = all ? GRID[2] : 2; if (all) { _gridSun.copy(U.sunDir.value); this.layer = 0; }
    for (let i = 0; i < n; i++) { U.uLayer.value = (this.layer + 0.5) / GRID[2]; renderer.setRenderTarget(this.grid, this.layer); this.gridQ.render(renderer); this.layer = (this.layer + 1) % GRID[2]; }
    U.tLight.value = this.grid.texture; STORM_COST.layers += n;
  }
  render(renderer, writeBuffer, readBuffer) {
    ATMO.stormOn.value = 0; if (!U.tNoise.value) bakeNoise(renderer);
    U.fogCol.value.copy(scene.fog.color).multiplyScalar(0.8); U.fogV.value = Math.max(scene.fog.far * 2.2, 170);   // (the fog as it is drawn: high up it has opened out)
    // (by a clear day its own aerial perspective, thicker than the land's: it stands slate-blue across the island and
    // deepens towards its foot, never black against a bright sky; by night and in bad weather the fog's)
    U.fogV.value = lerp(U.fogV.value, Math.min(U.fogV.value, 1500), HAZE.day); U.fogMax.value = 0.62 - 0.06 * HAZE.day;
    // (how high the eye stands, as the fog clears with it in main.js: up there the wall takes the sky's haze, storm-shader.js)
    U.hiK.value = Math.min(1, Math.max(0, (camera.position.y - 90) / 140));
    const veil = Math.min(1, Math.max(0, (60 - scene.fog.far) / 40)); U.fogV.value += (scene.fog.far * 0.5 - U.fogV.value) * veil; U.fogMax.value += (1 - U.fogMax.value) * veil; U.fogCol.value.multiplyScalar(1 + 0.25 * veil);   // (a thick fog veils the wall as it does the land, in the fog's own colour)
    U.tDepth.value = readBuffer.depthTexture; U.projInv.value.copy(camera.projectionMatrixInverse); U.camWorld.value.copy(camera.matrixWorld); U.camPos.value.copy(camera.position); U.camNF.value.set(camera.near, camera.far);
    U.pxA.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / U.halfRes.value.y;   // (how wide one of the kept picture's pixels is, a metre off)
    const ac = renderer.autoClear; renderer.autoClear = false; this.tick++;
    if (this.wall) {
      this.light(renderer); this.seenAt = this.tick; STORM_COST.drawn++;
      // (what was kept is let go when the eye jumps, and after a while out of view)
      if (_lastP.distanceToSquared(camera.position) > 900) this.good = 0; _lastP.copy(camera.position);
      const o = OFFS[this.frame & 3]; U.off.value.set(o[0], o[1]); U.jitK.value = this.still ? 0 : ((this.frame >> 2) * 0.61803) % 1; U.fresh.value = this.still ? 1 : 0.25; U.histOK.value = this.good > 0 ? 1 : 0;
      renderer.setRenderTarget(this.rt); this.march.render(renderer);
      const from = this.hist[this.frame & 1], to = this.hist[(this.frame + 1) & 1]; [U.tNew.value, U.tNewFar.value] = this.rt.texture; [U.tOld.value, U.tOldFar.value] = from.texture;
      renderer.setRenderTarget(to); this.resolve.render(renderer); [ATMO.tStorm.value, ATMO.tStormFar.value] = to.texture; ATMO.stormOn.value = 1 - away();
      U.prevVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this.frame++; this.good++;
    } else this.good = 0;
    if (BOLTS_LIT()) { renderer.setRenderTarget(this.lin); this.keep.render(renderer); U.tLin.value = this.lin.texture; }
    renderer.autoClear = ac;
  }
}
class BoltPass extends Pass {
  constructor() {
    super(); this.needsSwap = false;
    // (the core and its glow blended by the brighter of bolt and scene, then the faint halo added: lightning.js BOLT_FRAG)
    const mat = (halo) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: BOLT_VERT, fragmentShader: BOLT_FRAG, defines: halo ? { HALO: 1 } : {}, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      blending: halo ? THREE.AdditiveBlending : THREE.CustomBlending, blendEquation: halo ? THREE.AddEquation : THREE.MaxEquation });
    this.bolts = new THREE.Mesh(boltGeo, mat(false)); this.halo = new THREE.Mesh(boltGeo, mat(true)); this.halo.renderOrder = 1;
    this.scene = new THREE.Scene(); for (const m of [this.bolts, this.halo]) { m.frustumCulled = false; this.scene.add(m); }
  }
  render(renderer, writeBuffer, readBuffer) {   // (the bolts of the wall and of the weather's storms)
    const ac = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(this.renderToScreen ? null : readBuffer); renderer.render(this.scene, camera); renderer.autoClear = ac;
  }
}
// (the cloud, the bolts' pass and the depth kept for it are drawn on the first two frames whatever, under the loading screen, so
// their programs are made and linked then and not at the first strike; again after a lost context)
let warmBolts = 2; CONTEXT.restored.push(() => { warmBolts = 2; });
const BOLTS_LIT = () => warmBolts > 0 || boltsLit();
// Whether any of the wall can be seen: the field's tiles that hold cloud, each a box, against the view (within the
// distance it shows at); none from deep in a cave. Held on for a moment once seen, so it never flickers at the edge.
let PASS = null, BOLT_PASS = null, seenT = 0;
function wallInView(dt, inside) {
  camera.updateMatrixWorld(); _frustum.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const p = camera.position, far = Math.min(camera.far, 5000);
  const seen = !inside && FIELD.tiles.some((b) => b.distanceToPoint(p) < far && _frustum.intersectsBox(b));
  seenT = seen ? 0.5 : seenT - dt; return seenT > 0;
}
// the cloud noise, baked once on the GPU into a 128³ texture, a layer at a time (and again after a lost context), with its
// smaller copies, for what is far off
CONTEXT.restored.push(() => { U.tNoise.value = null; _gridSun.set(9, 9, 9); if (PASS) PASS.good = 0; });
function bakeNoise(r) {
  const S = 128, rt = new THREE.WebGL3DRenderTarget(S, S, S, { depthBuffer: false }), t = rt.texture;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapNearestFilter; t.generateMipmaps = false;
  const mat = new THREE.ShaderMaterial({ uniforms: { uZ: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: NOISE_FRAG, depthTest: false, depthWrite: false });
  const q = new FullScreenQuad(mat), prev = r.getRenderTarget(), gl = r.getContext();
  for (let z = 0; z < S; z++) { mat.uniforms.uZ.value = (z + 0.5) / S; r.setRenderTarget(rt, z); q.render(r); }
  r.setRenderTarget(prev); r.state.bindTexture(gl.TEXTURE_3D, r.properties.get(t).__webglTexture); gl.generateMipmap(gl.TEXTURE_3D); r.state.unbindTexture();   // (once, for the whole of it: three would make them again after every layer)
  q.dispose(); mat.dispose(); U.tNoise.value = t;
}

// ---- Dust and leaves swept into the wall round the camera when you're near it
const DUST_N = 500, dustGeo = new THREE.BufferGeometry(), seeds = new Float32Array(DUST_N * 4);
for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
dustGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DUST_N * 3), 3)); dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
const DU = { camPos: U.camPos, inward: { value: new THREE.Vector2(1, 0) }, uT: { value: 0 }, amount: { value: 0 }, speed: { value: 9 }, pxScale: { value: 400 }, dustCol: { value: new THREE.Color(0.16, 0.14, 0.11) } };
const dust = new THREE.Points(dustGeo, new THREE.ShaderMaterial({ uniforms: DU, vertexShader: DUST_VERT, fragmentShader: DUST_FRAG, transparent: true, depthWrite: false }));
dust.frustumCulled = false; dust.visible = false;

// ---- On Low graphics (no passes after the scene): the same great shape as a surface, drawn as any other thing is. Round the
// storm's middle, how far out the cloud reaches at each height (macro), lumped by a noise and lit by the sun and the sky,
// its small heads and their turning done by a noise in the pixels. Made only when it is first wanted.
const ROWS = [-8, 14, 32, 44, 52, 60, 74, 94, 120, 150, 190, 240, 300, 370, 440, 520, 600, 680, 740, 790, 820, 845, 865, 885, 905, 930, 970, 1030, 1110, 1200, 1290, 1360], AROUND = 300;
function shellGeo() {
  const pos = [], idx = [], n = ROWS.length, out = (dx, dz, h) => { const inside = (q) => { const x = CENTRE.x + dx * q, z = CENTRE.y + dz * q; return macro(fieldAt(x, z)[0], h, q, Math.hypot(x, z)) > 0; };
    for (let q = 2640; q > 0; q -= 40) if (inside(q)) { let a = q, b = q + 40; for (let k = 0; k < 4; k++) { const m = (a + b) / 2; if (inside(m)) a = m; else b = m; } return a; } return 0; };
  for (let i = 0; i < AROUND; i++) { const t = (i / AROUND) * Math.PI * 2, dx = Math.cos(t), dz = Math.sin(t);
    for (const h of ROWS) { let q = out(dx, dz, h); const x = CENTRE.x + dx * q, z = CENTRE.y + dz * q, tower = sm(70, 300, h) * (1 - 0.6 * sm(TOP - 120, TOP - 20, h));
      if (q > 0) q += (fbm(dx * 9 + 40, h / 170 + dz * 9, 3) - 0.5) * 210 * tower + (fbm(dx * 30 + 7, h / 60 + dz * 30, 2) - 0.5) * 60 * (0.3 + tower);
      const [, g] = fieldAt(x, z); pos.push(CENTRE.x + dx * Math.max(q, 0), Math.max(g, 0) * (1 - sm(200, 900, h)) + h, CENTRE.y + dz * Math.max(q, 0)); } }
  for (let i = 0; i < AROUND; i++) for (let k = 0; k < n - 1; k++) { const a = i * n + k, b = ((i + 1) % AROUND) * n + k; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return geo;
}
function buildCurtain(scene) {
  const mat = new THREE.ShaderMaterial({ transparent: true, uniforms: { turnB: U.turnB, turnC: U.turnC, rise: U.rise, centre: U.centre, sunDir: U.sunDir, sunCol: U.sunCol, ambCol: U.ambCol, gndCol: U.gndCol, fogCol: { value: scene.fog.color }, fogV: { value: 1500 } },
    vertexShader: 'varying vec3 vW, vN; void main() { vW = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec2 turnB, turnC, centre; uniform vec3 rise, sunDir, sunCol, ambCol, gndCol, fogCol; uniform float fogV; varying vec3 vW, vN;
      float h1(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h1(i), h1(i + vec3(1, 0, 0)), f.x), mix(h1(i + vec3(0, 1, 0)), h1(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h1(i + vec3(0, 0, 1)), h1(i + vec3(1, 0, 1)), f.x), mix(h1(i + vec3(0, 1, 1)), h1(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      vec2 rot(vec2 a, vec2 v) { return vec2(a.x * v.x - a.y * v.y, a.y * v.x + a.x * v.y); }
      void main() {
        vec2 c = vW.xz - centre; float t = length(cameraPosition - vW), h = vW.y;
        vec3 p = vec3(rot(turnB, c), h * 1.25 - rise.y).xzy / 95.0, q = vec3(rot(turnC, c), h * 1.2 - rise.z).xzy / 34.0;
        float a = sqrt(abs(vn(p) * 2.0 - 1.0)), b = sqrt(abs(vn(q) * 2.0 - 1.0)), n = mix(a, b, 0.4 * (1.0 - smoothstep(1400.0, 3000.0, t))), tier = smoothstep(40.0, 62.0, h) * (1.0 - smoothstep(120.0, 260.0, h));
        n = mix(n, n * 0.5 + 0.5 * abs(sin((h + a * 16.0) * 0.105)), tier);
        float up = normalize(vN).y, lam = clamp(dot(normalize(vN), sunDir) * 0.75 + 0.25 + (n - 0.6) * 0.5, 0.0, 1.0);
        float under = 1.0 - smoothstep(20.0, 120.0, h) * 0.6;
        vec3 col = sunCol * lam * lam * (0.35 + 0.65 * n) * 0.5 * (1.0 - 0.6 * under) + mix(vec3(dot(ambCol, vec3(0.3, 0.5, 0.2))), ambCol, 0.12) * (0.06 + 0.44 * n * n) * (0.6 + 0.4 * up) * mix(vec3(0.6, 0.63, 0.66), vec3(0.9), smoothstep(100.0, 800.0, h)) + gndCol * under * 0.4 * n;
        col = mix(col, fogCol, 0.6 * (1.0 - exp(-t / fogV)) + 0.12 * (1.0 - smoothstep(0.0, 120.0, h)) * smoothstep(100.0, 500.0, t));
        gl_FragColor = vec4(col, smoothstep(-6.0, 12.0, h) * smoothstep(2.0, 26.0, t));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.name = 'stormWall'; mesh.visible = false; scene.add(mesh); return mesh;
}

export function buildStormWall(scene) {
  FIELD = buildField(); U.tField.value = FIELD.tex; U.bounds.value.copy(FIELD.bounds);
  // the caves within reach of the cloud (it reaches some 450 m out past the border at its widest). (sites.js is already
  // loaded by now: taken this way so as not to change the order the modules are first run in, which the heights rely on)
  import('./sites.js').then(({ SITES }) => { CAVES = SITES.caves.filter((c) => fieldAt(c.x, c.z)[0] > -720).slice(0, 4); CAVES.forEach((c, i) => U.caves.value[i].set(c.x, c.y ?? heightAt(c.x, c.z), c.z, 42)); });
  STORM_WALL.mesh = buildCurtain(scene); scene.add(dust);
  PASS = new StormPass(); BOLT_PASS = new BoltPass(); PASS.enabled = BOLT_PASS.enabled = false;
  composer.insertPass(PASS, composer.passes.indexOf(atmosphere)); composer.insertPass(BOLT_PASS, composer.passes.indexOf(atmosphere) + 1);
  U.bands.value = layBands();
  return STORM_WALL.mesh;
}

// Per frame, straight after the weather: the cloud's light, the lightning and thunder, and what being near the wall
// does to the wind, rain, light and sound. (still: the screenshot tests: the churn held, no lightning.)
const _c = new THREE.Color(), _o = new THREE.Vector2(); let lastFl = 0;
export function updateStormWall(time, dt, { light, focus, still, atmo, sun, sunDir, fogCol, inside = false }) {
  const open = STORM_WALL.open, m = STORM_WALL.mesh; if (!m || !FIELD) return;
  m.visible = !open && !GFX.post; if (m.visible && !m.geometry.index) { m.geometry.dispose(); m.geometry = shellGeo(); }
  // the pass only while some of the wall can be seen, or a bolt is lit (it draws the weather's too)
  if (PASS) { PASS.wall = !open && away() < 1 && (wallInView(dt, inside) || warmBolts > 0); PASS.still = still; BOLT_PASS.enabled = BOLTS_LIT(); if (warmBolts > 0) warmBolts--; PASS.enabled = PASS.wall || BOLT_PASS.enabled; if (!PASS.enabled) { ATMO.stormOn.value = 0; PASS.good = 0; } }
  // the storm turned on: each size of its billows as one body at its own pace, and rolling upward; its bands their own ways
  const turned = (u, w) => u.value.set(Math.cos(time * w), Math.sin(time * w)); turned(U.turnA, TURN[0]); turned(U.turnB, TURN[1]); turned(U.turnC, TURN[2]); turned(U.turnS, 0.012); U.spin.value = still ? 0 : TURN[1] * dt;
  U.rise.value.set(...RISE).multiplyScalar(time); U.uFall.value = time * 26; BANDS.forEach((b, i) => { const a = time * b.spin * 2 + i * 2.1, c = time * b.spin * 5 + i * 4.4; U.bandsAt.value[i].set(Math.cos(a), Math.sin(a), Math.cos(c), Math.sin(c)); });
  // the cloud's light: the sun (or moon) and the sky's light round it, from the hemisphere light's sky colour; its
  // distance haze from the fog, but thinner (it must read from across the island) and never quite closing in
  U.sunDir.value.copy(sunDir).normalize(); U.sunCol.value.copy(sun.color).multiplyScalar(Math.min(1.6, sun.intensity) * 0.55);
  U.ambCol.value.copy(hemi.color).multiplyScalar(hemi.intensity * (0.95 - 0.4 * light.night)).lerp(fogCol, 0.3);
  // what the land throws back up at its underside (the ground's own light, dim); and by a fair day the storm keeps some of
  // its dark: a cloud this deep lets little light through
  U.gndCol.value.copy(hemi.groundColor).multiplyScalar(hemi.intensity * 0.22);
  HAZE.day = Math.min(1, light.day + light.dusk * 0.4) * (1 - atmo.overcast) * (1 - WEATHER.storm);
  // (lightning in it: told apart from the frames without, as its light must not lag behind in the picture kept)
  // (the flashes as the cloud takes them: at once, or with "reduce flashing" on, coming up over a fifth of a second or so)
  const ease = LIGHTNING.soft ? 1 - Math.exp(-dt / 0.13) : 1, I = U.flashI.value; let fl = 0; for (let k = 0; k < 4; k++) { I[k] += (flashI[k] - I[k]) * ease; if (I[k] < 0.002) I[k] = 0; fl += I[k]; }
  U.flashOn.value = fl > 0.002 ? 1 : 0; U.hot.value = still ? 0 : Math.min(1, Math.abs(fl - lastFl) * 6 + (fl > 0.05 ? 0.35 : 0)); lastFl = fl;
  // how near the wall the player is: 1 at the border, nothing 350 m out
  const [D] = fieldAt(focus.x, focus.z), near = open ? 0 : Math.max(0, Math.min(1, 1 + D / 350)); STORM_WALL.near = near; STORM_WALL.away = open ? 9999 : Math.max(0, -D);
  // near it: the wind turns to blow in, harder; rain; the light darkens; dust and leaves are swept in
  if (near > 0.01) {
    stormWallOut(focus.x, focus.z, _o); const k = near * near;
    WIND.dir.lerp(_o.negate(), k * 0.85).normalize(); WIND.speed = Math.max(WIND.speed, 3 + k * 12); WIND.gust = Math.max(WIND.gust, k * 0.6);
    DU.inward.value.copy(WIND.dir);
    atmo.overcast = Math.max(atmo.overcast, k * 0.95); atmo.dark = Math.max(atmo.dark, k * 0.5);
  }
  WEATHER.stormRain = near * near;
  dust.visible = near > 0.05 && !still; DU.amount.value = Math.min(1, near * 1.4); DU.uT.value = time; DU.pxScale.value = renderer.domElement.height * 0.5;
  _c.copy(fogCol).multiplyScalar(0.4); DU.dustCol.value.setRGB(0.12, 0.1, 0.08).lerp(_c, 0.5);
  stormAmbience(open ? 0 : 1 - sm(60, 550, STORM_WALL.away));   // (its roar and gale: in full within a couple of hundred metres, gone by 550)
  if (near > 0.5 && !still) addShake(dt * (near - 0.5) * 0.5);   // (the wind buffets you at its foot)
  // lightning: a flash every second or so somewhere along the wall, more often in a storm
  if (still || open || STORM_WALL.quiet) return;
  nextFlash -= dt; if (nextFlash <= 0) { nextFlash = (0.4 + Math.random() * 2.2) / (1 + WEATHER.storm); flash(camera.position); }
}
// For tests and a look in the dev tools: set off a flash now ('bolt' or 'cloud')
export function stormFlash(kind = 'bolt', near) { if (FIELD) return flash(camera.position, kind, near); }
