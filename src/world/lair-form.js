// The Chimera's lair (the user, 20 Dec: "the Chimera has to be on the very south … a nice fighting ground … some research
// about the Chimera history … build something close to that"). A burnt shoulder of mountain over the island's southern sea
// cliffs where flames stand out of the naked rock and never go out, as on Mount Chimaera in Lycia; a ruined sanctuary of
// the smith god on the terrace below it; one way up, through a cleft. What it is made from: docs/plans/chimera-lair.md.
// This is the part the workers share (no three.js): the land's form, how burnt each place is (burntAt), its colour, the
// way up, and where the flames and the great stones stand. What is built there is lair.js. Laid by sites.js last of all,
// once everything else is placed, so nothing moves.
import { fbm, noise, ridged, setLairHook } from './gen.js';
import { smooth, lerp, clamp, angDiff } from '../util/math.js';
import { roadLine, layLine, nearLine } from './roadline.js';

// The middle of the fighting ground, the height of its floor, and the way its cleft looks: a little west of north, down
// the valley that comes up from the meadows
const DX = -0.19996, DZ = -0.9798;
export const LAIR = { on: false, x: 325, z: 1125, y: 57, gate: Math.atan2(DZ, DX), r: 190, floor: 34.6, foot: 36.4, crest: 68, drop: 8, terrace: [74, 106, 21] };   // (drop: how far the terrace lies under the floor; terrace: from v to v, half its width)
// A place by the lair's own axes: v metres out through the cleft from the middle, u to the left of that line coming in
// (so to the east); and round it, by degrees from the cleft (+: east) and metres out
export const lairWorld = (u, v) => [LAIR.x + DX * v - DZ * u, LAIR.z + DZ * v + DX * u];
export const lairLocal = (x, z) => { const dx = x - LAIR.x, dz = z - LAIR.z; return [-DZ * dx + DX * dz, DX * dx + DZ * dz]; };
const DEG = Math.PI / 180, round = (a, r) => [Math.sin(a * DEG) * r, Math.cos(a * DEG) * r];

// The stones a man can stand behind out of the fire ([u, v, radius, height, which: lair.js]), and the flames: inside the
// ground (VENTS: never underfoot where the beast comes down, nor in the mouth of the way in), and about the slopes
// ([u, v, how big]); MOTHER, the tall one in the chasm at the back, that shows from far off by night
export const COVER = [[...round(44, 24), 2.3, 4.4, 0], [...round(88, 27), 2.5, 4.9, 1], [...round(134, 22.5), 2.2, 4.2, 2], [...round(-136, 26), 2.5, 5, 3], [...round(-92, 21.5), 2.2, 4.1, 4], [...round(-47, 26.5), 2.4, 4.6, 5]];
export const VENTS = [[...round(17, 27), 0.9], [...round(66, 17), 1.1], [...round(110, 30.5), 1.25], [...round(112, 14.5), 0.8], [...round(160, 29), 1.3], [...round(-160, 20), 1], [...round(-112, 30.5), 1.2], [...round(-66, 15.5), 0.95], [...round(-20, 19), 0.85]];
export const SLOPES = [[...round(24, 44.5), 0.8], [...round(38, 49), 1.1], [...round(63, 45), 1], [...round(78, 61), 1.5], [...round(104, 46), 1.2], [...round(128, 56), 1.4], [...round(150, 47), 1.1], [...round(163, 62), 1.6], [...round(-158, 60), 1.5], [...round(-146, 46), 1], [...round(-121, 57), 1.2], [...round(-98, 45.5), 0.9], [...round(-74, 52), 1.1], [...round(-40, 47), 1], [...round(-23, 45), 0.8], [9.5, 60, 0.7], [-10.5, 66, 0.6], [17, 79, 0.75], [-18.5, 88, 0.7], [-9.5, 112, 0.5]];
export const MOTHER = [0, -50, 5.2];

// ---- The land's form. Round the level floor a scarp, its foot all but sheer, a ledge, and a second face to the crest. The crest
// is drawn after the beast itself ("lion before, serpent behind, goat in the midst"): going round from the cleft to the
// east the blunt headland of the lion, at the back the two peaks of the goat, and down the west the long tail, sinking in
// coils till the sunset and the storm wall show over it.
const CREST = [[-180, 34], [-168, 40], [-156, 30], [-128, 20], [-100, 15], [-70, 12.5], [-36, 11], [0, 11], [32, 14], [52, 23], [76, 27], [98, 20], [124, 19], [150, 27], [168, 39], [180, 34]];
function crestAt(a) { let i = 0; while (i < CREST.length - 2 && a > CREST[i + 1][0]) i++; const p = CREST[i], q = CREST[i + 1]; return lerp(p[1], q[1], smooth(p[0], q[0], a)) + (a < -30 && a > -135 ? 1.8 * Math.sin(a * 0.22) : 0); }
// half the width of the way in at v: the cleft, then the stair's fan, then the terrace
const wayW = (v) => (v < 48 ? 7.6 : lerp(7.6, LAIR.terrace[2], smooth(48, LAIR.terrace[0] + 2, v)));
export const footAt = (a) => LAIR.foot + (noise(Math.cos(a * DEG) * 5 + 40, Math.sin(a * DEG) * 5 - 11) - 0.5) * 3;   // (where the scarp's foot runs, a degrees round)
function form(x, z, h) {
  const dx = x - LAIR.x, dz = z - LAIR.z, r = Math.hypot(dx, dz); if (r > LAIR.r) return h;
  if (r < LAIR.floor) return LAIR.y;
  const [u, v] = lairLocal(x, z), a = angDiff(Math.atan2(dz, dx), LAIR.gate) / DEG, A = Math.abs(a), rf = footAt(a) + (noise(x * 0.21, z * 0.21) - 0.5) * 1.2, rc = LAIR.crest + (noise(x * 0.04 + 7, z * 0.04) - 0.5) * 10;
  // the scarp, the ledge, the upper face, and the back of it all, sheer to the sea on the south, going down into the hills elsewhere
  const C = crestAt(a) + (ridged(x * 0.045 + 3, z * 0.045 - 5, 3) - 0.5) * 7 * smooth(rf + 6, rc, r), e1 = Math.max(8.2, C * 0.4), gully = (noise(a * 0.14 + 2, r * 0.03) - 0.5) * 9;
  let up = e1 * smooth(0, 6, r - rf) + (C - e1) * smooth(rf + 12 + gully, rc + gully * 0.3, r);
  // (the chasm in the back wall, where the great flame stands: the beast's fire, Palaephatus says, was a chasm in a mountain)
  if (v < 0) up *= 1 - 0.72 * smooth(5.5, 2.4, Math.abs(u + (noise(v * 0.13, 3) - 0.5) * 4)) * smooth(rf + 1, rf + 6, r) * smooth(66, 56, r);
  const back = smooth(115, 160, A), cone = LAIR.y + up - Math.max(0, r - rc) * lerp(0.55, 1.15, back), k = Math.max(9 - Math.abs(cone - h), 0) / 9, land = r < rc ? cone : lerp(h, Math.max(cone, h) + k * k * 2.2, smooth(LAIR.r - 8, 135, r));
  // the way in: level through the cleft, down the ramp to the terrace, and off the terrace's front into the valley
  if (v < 30) return land;
  const [t0, t1] = LAIR.terrace, w = wayW(v), T = LAIR.y - LAIR.drop * smooth(0, 1, clamp((v - 40) / (t0 - 41), 0, 1) * 0.94 + 0.03), bank = lerp(3.4, 8, smooth(46, 74, v));
  return lerp(land, lerp(T, h, smooth(t1, t1 + 13, v)), smooth(w + bank, w, Math.abs(u)) * smooth(t1 + 15, t1 + 6, v));
}

// ---- The way up, from the meadows' edge along the valley's floor to the terrace
const GRADE = 0.2, W = 2.1;
export const WAY_W = W;
export const WAY = roadLine();
const VIA = [[262, 806], [268, 836], [266, 866], [276, 896], [288, 924], [284, 952], [290, 978], [300, 1002]];
const _rd = { d: 0, y: 0, s: 0, side: 0 };
export const wayAt = (x, z) => nearLine(WAY, x, z, _rd);
let bare = false;
function height(x, z, h) {
  if (bare) return h;
  const q = wayAt(x, z), dx = x - LAIR.x, dz = z - LAIR.z; if (!q && dx * dx + dz * dz > LAIR.r * LAIR.r) return h;
  const y = form(x, z, h); if (!q) return y;
  const bank = Math.min(12, 3 + Math.abs(y - q.y) * 1.9), k = smooth(W + bank, W, q.d) * smooth(0, 14, q.s) * smooth(0, 8, WAY.len - q.s);
  return k > 0 ? lerp(y, q.y, k) : y;
}
// The land's height at (x, z) without any of this: for what older saves left there (game/resettle.js)
export function lairWas(x, z, land) { bare = true; const h = land(x, z); bare = false; return h; }

// ---- How burnt the land is at (x, z): 1 bare rock, where nothing grows; 0 the green hills. Its edge is sharp and ragged, the pines
// standing right up to it: the fire in the rock burns nothing round it (Seneca: "a pleasant country, grassy, the flames
// scorching nothing"). It reaches about to the crest, and over the terrace.
export function burntAt(x, z) {
  const dx = x - LAIR.x, dz = z - LAIR.z, r2 = dx * dx + dz * dz; if (!LAIR.on || r2 > 130 * 130) return 0;
  const r = Math.sqrt(r2), [u, v] = lairLocal(x, z), rag = (fbm(x * 0.035 + 11, z * 0.035 - 5, 3) - 0.5) * 34 + (noise(x * 0.19, z * 0.19) - 0.5) * 7;
  return Math.max(smooth(79, 70, r + rag), v > 30 ? smooth(25, 18, Math.abs(u) + rag * 0.35) * smooth(114, 106, v + rag * 0.3) : 0);
}
// (and how much of its air hangs round a place, an even ease: the forest's green fog has no place up there)
export const lairAir = (x, z) => (LAIR.on ? smooth(150, 70, Math.hypot(x - LAIR.x, z - LAIR.z)) : 0);

// ---- The ground's colour: serpentine, the green-black rock the flames of Lycia come out of, weathered rust-red along its seams,
// sooty; round every flame a pale crust the gas has left; the way up trodden earth
const C = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
const PAL = { serp: C(0x394741), green: C(0x4c6355), black: C(0x1d2122), slate: C(0x50565a), rust: C(0x6e3f26), rust2: C(0x8a5a34), crust: C(0xb8ab8a), sulph: C(0xa39558), soot: C(0x121212), track: C(0x7a6b54), track2: C(0x5f533f) };
const mix3 = (o, a, t) => { o[0] += (a[0] - o[0]) * t; o[1] += (a[1] - o[1]) * t; o[2] += (a[2] - o[2]) * t; return o; };
const FLAMES = [...VENTS, ...SLOPES, MOTHER];
function colour(x, z, h, out) {
  const k = burntAt(x, z), q = wayAt(x, z);
  if (k > 0) {
    const n = fbm(x * 0.05 + 2, z * 0.05 - 7, 3), n2 = fbm(x * 0.16 - 3, z * 0.16 + 9, 2), seam = 1 - Math.abs(fbm(x * 0.045 - 20, z * 0.045 + 31, 3) * 2 - 1), c = PAL.serp.slice();
    mix3(c, PAL.green, smooth(0.5, 0.66, n) * 0.8); mix3(c, PAL.slate, smooth(0.5, 0.7, n2) * 0.5); mix3(c, PAL.black, smooth(0.5, 0.34, n) * 0.85);
    mix3(c, PAL.rust, smooth(0.86, 0.97, seam) * 0.8); mix3(c, PAL.rust2, smooth(0.95, 1, seam) * smooth(0.45, 0.6, n2) * 0.7);
    const [u, v] = lairLocal(x, z); for (const [fu, fv, s] of FLAMES) { const d = Math.hypot(u - fu, v - fv) / (1 + s * 0.8), e = d + (n2 - 0.5) * 1.6; if (d > 3.4) continue; mix3(c, PAL.sulph, smooth(2.9, 1.9, e) * 0.5); mix3(c, PAL.crust, smooth(2.1, 1.3, e) * 0.85); mix3(c, PAL.soot, smooth(0.95, 0.35, e) * 0.9); }
    mix3(out, c, k); out[3] = Math.max(out[3], k * (0.35 + 0.6 * smooth(0.4, 0.58, n)));
  }
  if (q && q.d < W + 2.2) { const t = wayK(x, z); if (t > 0) { const c = PAL.track2.slice(); mix3(c, PAL.track, smooth(0.35, 0.62, fbm(x * 0.3 + 4, z * 0.3, 2))); mix3(out, c, t * 0.9 * (1 - k * 0.6)); out[3] *= 1 - t * 0.8; } }
}
// how much of the way's trodden earth lies at (x, z), coming in over its first metres
export function wayK(x, z) { const q = wayAt(x, z); return q && q.d < W + 2 ? smooth(W + 0.9, W - 0.9, q.d + (noise(x * 0.5, z * 0.5) - 0.5) * 1.6) * smooth(0, 30, q.s) : 0; }

// Laid by sites.js when every other place is fixed. land: the height as it is now, for the way's own line.
export function layLair(land) { LAIR.on = true; layLine(WAY, [...VIA, lairWorld(0, 112), lairWorld(0, 100)], (x, z) => form(x, z, land(x, z)), GRADE); setLairHook(height, colour); }
