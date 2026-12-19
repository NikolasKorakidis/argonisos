// Light under a roof too big for the shadow maps: the Labyrinth's (world/labyrinth.js). Every lit material asks here, for
// each point it shades inside the maze, three things the sun's two maps and the fire's one cube can't tell it:
//   - whether a wall, a pier or a column stands between it and each fire (labLight): only one light of the pool casts a
//     real shadow, so the others, and on Medium all of them, shone straight through three metres of stone: patches of
//     firelight on walls with no fire in sight. And as the light of a flame wanders with it (render/flame.js), so do the
//     edges of these shadows: the shade of a column or a door's jamb shivers on the wall behind it, on every preset;
//   - whether the sun or the moon reaches it through a hole in the roof, the dome's eye or the gate (labSun): past the
//     maps' reach everything was sunlit, and by night, when the far map is empty, the moon shone in through the roof;
//   - how much of the open sky it sees (the map's green): none but near a hole, under the dome and by the gate, where
//     before a thirtieth of it lit every corridor from nowhere, a pale ring that went wherever you looked.
// All three come from one small picture of the maze's plan, laid once as the site is built (layIndoor), its walls known
// exactly: r how far the nearest wall is (its faces a hand's breadth in, as they are rough), g how open to the sky, b the
// holes in the roof, a how far the nearest statue is. The walls stand up to the roof, so a plan is enough. Off (uLabP[0])
// once the Minotaur has brought it all down: the walls that are left, its blocks and columns cast in the maps as any site.
//   Also the air: inside it there is no mist, no haze and no fog of the sky's colour (render/atmosphere.js and the fog
// below ask labInside too).
import * as THREE from 'three';
import { LAB, LAB_R, DOME, roofH, wallH } from '../world/maze.js';

const N = 512, HALF = LAB_R + 7, REACH = 7, STATUE = 7.6;   // (texels; half its width in metres; how far from a wall it still tells; how tall a statue stands)
const DOME_Y = wallH(0) + DOME.ridge, CROWN_Y = DOME_Y + DOME.courses * DOME.course, RIN = LAB.arena - LAB.wall / 2, GATE_H = LAB.h - 2;
const tex = new THREE.DataTexture(new Uint16Array(N * N * 4), N, N, THREE.RGBAFormat, THREE.HalfFloatType);
tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
// p: 0 whether it stands · 1-3 its middle, and its floor's height · 4, 5 how far the sun's light goes sideways for each
// metre it falls · 6, 7 the way the gate looks · 8 the faint light there is everywhere (a share of the sky's) · 9-11 the
// light the sun's pool under the dome throws back up, 12, 13 where the pool lies · 14 how far in under the roof the camera
// is (labyrinth.js updateLabDark) · 15 whether the camera is near enough to it for any of this to be asked
export const INDOOR = { tex, p: new Float32Array(16), dist: null, on: false };
const f1 = (x) => x.toFixed(3);

// (where a point is in the Labyrinth's own plan, and how far in under its roof: 1 inside, 0 outside or on top of it,
// eased through the gate's passage)
export const LAB_IN = `
  uniform float uLabP[16];
  float labRing(float r) { return clamp(floor((r - ${f1(LAB.arena)}) / ${f1(LAB.ring)}), 0.0, ${f1(LAB.rings - 1)}); }
  float labRoof(float r) { return ${f1(roofH(0))} - ${f1(LAB.step)} * labRing(r) - 0.6; }
  float labInside(vec3 p) {
    float r = length(p.xz); if (r > ${f1(LAB_R + 1)} || p.y > ${f1(CROWN_Y)}) return 0.0;
    if (r > ${f1(LAB.arena)}) { if (p.y > labRoof(r)) return 0.0; }
    else if (p.y > ${f1(DOME_Y)}) { float k = floor((p.y - ${f1(DOME_Y)}) / ${f1(DOME.course)}); if (r > ${f1(DOME.oculus)} + ${f1(RIN - DOME.oculus)} * cos(min(k / ${f1(DOME.courses - 1)}, 1.0) * 1.5708) + 1.3) return 0.0; }
    return smoothstep(${f1(LAB_R + 1)}, ${f1(LAB_R + 0.5)}, r);   // (the outer wall's core with it: lit as the day is, it showed as bright hairlines where two lengths of the wall meet)
  }
  vec3 labPlace(vec3 w) { return w - vec3(uLabP[1], uLabP[3], uLabP[2]); }
`;
const LAB_MARCH = `
  uniform sampler2D uLab[1];
  vec4 labAt(vec2 q) { return textureLod(uLab[0], q / ${f1(HALF * 2)} + 0.5, 0.0); }   // (its level named: asked for plainly, Direct3D wants to know how the place changes from pixel to pixel, so it can't skip any of this, and walked every ray of it for every pixel in the world)
  // how much of a light as wide as s (metres) at b a point at a sees past the walls: a walk along the line between them by
  // the plan's distances, each step as far as the nearest wall, the narrowest gap weighed against how wide the light's
  // cone is there. (ya, yb: their heights, for the statues, which are not as tall as the walls; ya over 100: none)
  float labClear(vec2 a, vec2 b, float s, float ya, float yb) {
    vec2 d = b - a; float T = length(d); if (T < 0.7) return 1.0; d /= T;
    float t = 0.3, v = 1.0, free = 0.0, step0 = max(0.85, T / 18.0);
    for (int i = 0; i < 18; i++) {
      if (t > T - 0.3) break; vec4 m = labAt(a + d * t); float w = s * t / T + 0.03, h = m.r; v = min(v, h / w); if (v < -1.0) return 0.0;
      if (ya < 100.0) { float q = max(m.a, mix(ya, yb, t / T) - ${f1(STATUE)}); if (q > 0.25) free = 1.0; if (free > 0.5) v = min(v, q / (w + 0.06)); h = min(h, max(q, 0.3)); }
      t += clamp(h, step0 * (h < 1.0 ? 0.5 : 1.0), 6.0);
    }
    return smoothstep(-1.0, 1.0, v);
  }
  // The sun (or the moon) reaches p through a hole in the roof, the dome's eye, or low in at the gate: each way a ray to
  // walk, { where to, its share } (a share of 0: not that way), and what is known without walking in s
  void labSunWays(vec3 p, out vec3 w0, out vec3 w1, out vec3 w2, out float s) {
    vec2 u = vec2(uLabP[4], uLabP[5]); float r = length(p.xz); s = 0.0; w0 = w1 = w2 = vec3(0.0);
    { vec2 q = p.xz + u * (${f1(CROWN_Y - DOME.course * 0.5)} - p.y); float o = 1.0 - smoothstep(${f1(DOME.oculus + 1.6)}, ${f1(DOME.oculus + 3)}, length(q)); if (r < ${f1(LAB.arena - 1)}) s = o; else w0 = vec3(p.xz * ${f1((LAB.arena - 4) / LAB.arena)}, o); }
    if (r > ${f1(LAB.arena - 1)}) {
      vec2 q = p.xz + u * (${f1(roofH(3))} - p.y); q = p.xz + u * (labRoof(length(q)) - p.y); q = p.xz + u * (labRoof(length(q)) - p.y);
      float b = labAt(q).b; if (b > 0.01 && length(q) < ${f1(LAB_R)}) w1 = vec3(q, b);
      vec2 g = vec2(uLabP[6], uLabP[7]); float l = length(u), c = dot(u, g) / max(l, 1e-4);
      if (c > 0.05) { float t = (${f1(LAB_R)} - dot(p.xz, g)) / c; vec2 e = p.xz + u / l * t; if (t < 0.0) s = 1.0; else if (p.y + t / l < ${f1(GATE_H + 1)} && abs(e.x * g.y - e.y * g.x) < ${f1(LAB.gate / 2 + 0.6)}) w2 = vec3(e, 1.0); }
    }
  }
  float labSun(vec3 p) {
    vec3 w[3]; float s; labSunWays(p, w[0], w[1], w[2], s);
    for (int i = 0; i < 3; i++) if (w[i].z > s) s = max(s, w[i].z * labClear(p.xz, w[i].xy, 0.1, 999.0, 0.0));
    return s;
  }
`;
const LAB_GLSL = `
  #if !defined( SUN_SHADOW_CHEAP ) && !defined( LAB_NONE )
    #define LAB_LIT
    ${LAB_IN} ${LAB_MARCH}
    vec3 labPlaceV(vec3 v) { return labPlace((vec4(v - viewMatrix[3].xyz, 0.0) * viewMatrix).xyz); }
    // Every ray a point needs, walked in one loop: to each light of the pool, the sun's three ways in and the pool of sun
    // under the dome. (Each was a walk written out on its own, ten of them in every lit material on Ultra: the Mac went
    // round them, but on Windows they made each shader slow to build, 41 seconds of them behind the intro film, and
    // each pixel slow to draw: the user's RTX 5080 at 32 frames a second, 19 Dec.)
    #define LAB_RAYS ( NUM_POINT_LIGHTS + 4 )
  #endif
`;
// the chunks every lit material is made of, patched (render/core.js calls it once its own are in place)
export function patchIndoor() {
  const C = THREE.ShaderChunk, put = (k, a, b) => { if (!C[k].includes(a)) throw new Error(k + ' has changed: the light indoors needs patching anew'); C[k] = C[k].replace(a, b); };
  C.lights_pars_begin = LAB_GLSL + C.lights_pars_begin;
  C.lights_fragment_begin = `
  #ifdef LAB_LIT
    vec3 labP = vec3(0.0); float labIn = 0.0, labK[LAB_RAYS]; bool labOn = uLabP[15] > 0.5;
    if (labOn) { labP = labPlaceV(-vViewPosition); labIn = labInside(labP); if (length(labP.xz) > ${f1(LAB_R + 22)}) labOn = false; }
    if (labOn) {
      vec3 to[LAB_RAYS], how[LAB_RAYS];   // (to: where, and its share; how: how wide the light is, and the heights of both ends, labClear)
      for (int i = 0; i < LAB_RAYS; i++) { labK[i] = 0.0; to[i] = vec3(0.0); how[i] = vec3(0.1, 999.0, 0.0); }
      #if NUM_POINT_LIGHTS > 0
        for (int i = 0; i < NUM_POINT_LIGHTS; i++) {
          vec3 d = pointLights[i].position + vViewPosition; if (pointLights[i].distance > 0.0 && dot(d, d) > pointLights[i].distance * pointLights[i].distance) continue;
          if (labIn > 0.5 && dot(normal, d) <= 0.0) continue;
          vec3 l = labPlaceV(pointLights[i].position); float in2 = labInside(l);
          if (labIn + in2 < 0.01) { labK[i] = 1.0; continue; }
          if ((labIn < 0.01 && labP.y > 20.0) || (in2 < 0.01 && l.y > ${f1(GATE_H)})) continue;
          bool drawn = false;   // (whether it draws a real shadow of the statues)
          #if defined( USE_SHADOWMAP )
            drawn = i < NUM_POINT_LIGHT_SHADOWS;
          #endif
          to[i] = vec3(l.xz, 1.0); how[i] = vec3(0.16, drawn ? 999.0 : labP.y, l.y);
        }
      #endif
      if (labIn > 0.0) {
        labSunWays(labP, to[NUM_POINT_LIGHTS], to[NUM_POINT_LIGHTS + 1], to[NUM_POINT_LIGHTS + 2], labK[NUM_POINT_LIGHTS]);
        float r = length(labP.xz); if (uLabP[9] > 0.001 && r < ${f1(LAB.arena + 16)}) { if (r < ${f1(LAB.arena - 2)}) labK[NUM_POINT_LIGHTS + 3] = 1.0; else { to[NUM_POINT_LIGHTS + 3] = vec3(vec2(uLabP[12], uLabP[13]) * 0.5, 1.0); how[NUM_POINT_LIGHTS + 3].x = 6.0; } }
      }
      for (int i = 0; i < LAB_RAYS; i++) if (to[i].z > labK[i]) labK[i] = to[i].z * labClear(labP.xz, to[i].xy, how[i].x, how[i].y, how[i].z);
    }
  #endif
  ` + C.lights_fragment_begin;
  put('lights_fragment_begin', 'getPointLightInfo( pointLight, geometryPosition, directLight );', `getPointLightInfo( pointLight, geometryPosition, directLight );
    #ifdef LAB_LIT
      if (labOn) directLight.color *= labK[ i ];
    #endif`);
  put('lights_fragment_begin', '#elif NUM_DIR_LIGHT_SHADOWS > 1', `
      #ifdef LAB_LIT
        if (labIn > 0.0) { float labS = mix(1.0, max(labK[NUM_POINT_LIGHTS], max(labK[NUM_POINT_LIGHTS + 1], labK[NUM_POINT_LIGHTS + 2])), labIn); sunLitK *= labS; directLight.color *= labS; }
      #endif
    #elif NUM_DIR_LIGHT_SHADOWS > 1`);
  // (the sky's light: as open as the place is, and the sun's pool under the dome throwing some of it back up)
  put('lights_fragment_end', 'float skyK = 1.0 - directionalLights[ 1 ].color.r * ( 1.0 - sunLitK );', `float skyK = 1.0 - directionalLights[ 1 ].color.r * ( 1.0 - sunLitK );
      #ifdef LAB_LIT
        if (labIn > 0.0) { skyK = mix(skyK, uLabP[8] + (1.0 - uLabP[8]) * labAt(labP.xz).g, labIn); irradiance *= mix(vec3(1.0), vec3(1.0, 0.94, 1.0), labIn);   // (a little of the meadow's green out of it: it is stone all round)
          #if defined( RE_IndirectDiffuse )
            float labR = length(labP.xz); if (uLabP[9] > 0.001 && labR < ${f1(LAB.arena + 16)}) { vec3 L = vec3(uLabP[12], 0.2, uLabP[13]) - labP; float d2 = dot(L, L); L *= inversesqrt(d2);
              float ndl = 0.35 + 0.65 * dot(geometryNormal, (viewMatrix * vec4(L, 0.0)).xyz), seen = labK[NUM_POINT_LIGHTS + 3];
              irradiance += vec3(uLabP[9], uLabP[10], uLabP[11]) * max(ndl, 0.0) * max(-L.y, 0.12) * ${f1(Math.PI * DOME.oculus ** 2)} / (3.1416 * d2 + ${f1(Math.PI * DOME.oculus ** 2)}) * seen / max(skyK, 1e-3); }
          #endif
        }
      #endif`);
  // (no fog of the sky's colour inside; on what isn't lit, flames and points of mist, none while you are inside yourself)
  put('fog_fragment', 'gl_FragColor.rgb = mix(', `
    #ifdef LAB_LIT
      fogFactor *= 1.0 - labIn;
    #endif
    gl_FragColor.rgb = mix(`);
}
// Their uniforms: on three's own sets, which every built-in material copies (an array by what is in it, and these numbers
// as they are: one array for all)
export const LAB_U = { uLab: { value: [tex] }, uLabP: { value: INDOOR.p } };
for (const k of ['standard', 'physical', 'lambert', 'phong', 'toon']) Object.assign(THREE.ShaderLib[k].uniforms, LAB_U);
export const LAB_SUN_GLSL = LAB_IN + LAB_MARCH;   // (for what the sun's shafts and the mist draw of their own: labyrinth.js)

// ---- laying the plan. boxes: { x, z, tx, tz, hx, hz } (its middle, the way it runs, half its length and its depth);
// rounds and statues: { x, z, r }; holes: { x, z, a (its angle round), hw (half its width, rad), r0, r1 }; gate: its angle
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
let D = null;
export function layIndoor({ c, boxes, rounds, statues, holes, gate }) {
  const px = (2 * HALF) / N, R = new Float32Array(N * N).fill(REACH), A = new Float32Array(N * N).fill(REACH), G = new Float32Array(N * N), B = new Float32Array(N * N), at = (i) => (i + 0.5) * px - HALF, ix = (x) => Math.round((x + HALF) / px - 0.5);
  const each = (x, z, r, fn) => { const i0 = Math.max(0, ix(x - r)), i1 = Math.min(N - 1, ix(x + r)), j0 = Math.max(0, ix(z - r)), j1 = Math.min(N - 1, ix(z + r)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(j * N + i, at(i), at(j)); };
  for (const b of boxes) { const ex = Math.abs(b.tx) * b.hx + Math.abs(b.tz) * b.hz, ez = Math.abs(b.tz) * b.hx + Math.abs(b.tx) * b.hz;
    each(b.x, b.z, Math.max(ex, ez) + REACH, (k, x, z) => { const dx = x - b.x, dz = z - b.z, u = Math.abs(dx * b.tx + dz * b.tz) - b.hx, v = Math.abs(dz * b.tx - dx * b.tz) - b.hz, d = (u > 0 || v > 0 ? Math.hypot(Math.max(u, 0), Math.max(v, 0)) : Math.max(u, v)); if (d < R[k]) R[k] = d; }); }
  for (const [list, F] of [[rounds, R], [statues, A]]) for (const q of list) each(q.x, q.z, q.r + REACH, (k, x, z) => { const d = Math.hypot(x - q.x, z - q.z) - q.r; if (d < F[k]) F[k] = d; });
  D = R; INDOOR.dist = R;
  // the holes in the roof, a little wider than they are (their edges are the shadow map's to draw)
  for (const h of holes) each(h.x, h.z, 14, (k, x, z) => { const r = Math.hypot(x, z), a = Math.atan2(z, x) - h.a, side = h.hw * r - Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * r; B[k] = Math.max(B[k], smooth(-0.9, -0.3, Math.min(side, r - h.r0, h.r1 - r))); });
  // how open to the sky: round each hole, in from the gate, and in the arena and what is seen of it through its door
  const gx = Math.cos(gate), gz = Math.sin(gate), ap = LAB.gate * GATE_H;
  for (const h of holes) each(h.x, h.z, 24, (k, x, z) => { const d = Math.hypot(x - h.x, z - h.z), f = OPEN.hole / Math.pow(1 + (d / OPEN.holeR) ** 2, 1.5); if (f < 0.004 || R[k] < -0.1) return; G[k] += f * clear(x, z, h.x, h.z, 2); });
  each(gx * LAB_R, gz * LAB_R, 48, (k, x, z) => { const r = Math.hypot(x, z); if (r > LAB_R + 0.5 || R[k] < -0.1) { if (r > LAB_R + 0.5 && Math.abs(x * gz - z * gx) < LAB.gate / 2) G[k] = 1; return; }   // (only before the gate itself: spread into the wall beside it, it lit the wall's core through the cracks)
    let f = 0;
    for (const l of [-3.6, 0, 3.6]) { const qx = gx * (LAB_R + 0.6) - gz * l, qz = gz * (LAB_R + 0.6) + gx * l, dx = qx - x, dz = qz - z, d = Math.hypot(dx, dz), cs = (dx * gx + dz * gz) / (d || 1); if (cs <= 0) continue; f += (ap * cs) / (Math.PI * d * d + ap) / 3 * clear(x, z, qx, qz, 5); }
    G[k] = Math.min(1, G[k] + f); });
  each(0, 0, LAB.arena + 26, (k, x, z) => { const r = Math.hypot(x, z); if (R[k] < -0.1) return; if (r < LAB.arena) G[k] += OPEN.dome * (1 - 0.35 * (r / LAB.arena) ** 2); else { const f = OPEN.dome * 0.6 / (1 + ((r - LAB.arena) / 6) ** 2); if (f > 0.004) G[k] += f * clear(x, z, (x / r) * (LAB.arena - 8), (z / r) * (LAB.arena - 8), 2); } });
  // (spread a texel or three into the walls, so that a face's own texels aren't half the dark inside the stone)
  for (let n = 0; n < 3; n++) { const S = G.slice(); for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i; if (R[k] > 0.45) continue; let m = S[k]; for (const o of [-1, 1, -N, N]) if (S[k + o] > m) m = S[k + o]; G[k] = m; } }
  const out = tex.image.data, hf = THREE.DataUtils.toHalfFloat; for (let k = 0; k < N * N; k++) { out[k * 4] = hf(R[k]); out[k * 4 + 1] = hf(Math.min(1, G[k])); out[k * 4 + 2] = hf(B[k]); out[k * 4 + 3] = hf(A[k]); }
  tex.needsUpdate = true; INDOOR.open = G; INDOOR.p.set([1, c.x, c.z, c.y, 0, 0, gx, gz]); INDOOR.on = true;
}
// (how open each is: a hole's middle and how far out it is half gone; the arena under the dome's eye)
const OPEN = { hole: 0.34, holeR: 6, dome: 0.15 };
const look = (F, x, z) => { const u = Math.min(N - 1.001, Math.max(0, ((x + HALF) / (2 * HALF)) * N - 0.5)), v = Math.min(N - 1.001, Math.max(0, ((z + HALF) / (2 * HALF)) * N - 0.5)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * N + i; return (F[k] * (1 - a) + F[k + 1] * a) * (1 - b) + (F[k + N] * (1 - a) + F[k + N + 1] * a) * b; };
// the shader's walk (labClear) for the CPU, in the Labyrinth's plan: how much of a light s wide at b is seen from a
export function clear(ax, az, bx, bz, s = 0.16) {
  let dx = bx - ax, dz = bz - az; const T = Math.hypot(dx, dz); if (!D || T < 0.7) return 1; dx /= T; dz /= T; let t = 0.3, v = 1;
  for (let i = 0; i < 40 && t < T - 0.3; i++) { const h = look(D, ax + dx * t, az + dz * t); v = Math.min(v, h / ((s * t) / T + 0.03)); if (v < -1) return 0; t += Math.min(6, Math.max(h, 0.45)); }
  return smooth(-1, 1, v);
}
// (how open to the sky a place in the plan is, 0 to 1: labyrinth.js, for the mist, and the tests)
export const openAt = (x, z) => (INDOOR.open ? Math.min(1, look(INDOOR.open, x, z)) : 1);
