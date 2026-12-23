// The soft shadows bodies throw by every fire but the one with a shadow map (the user, 23 Dec: "you can have multiple
// shadows… a softer shadow from one light, a bigger shadow from our light"). One light of the pool draws a real shadow
// (render/lights.js: the torch in your hand under the Labyrinth's roof, the nearest fire elsewhere), and a second map
// would want a texture that some materials have no room for. So for the others a body is taken as what it is from a few
// metres off: twelve rounded limbs, laid along its own bones as they are this frame, and every lit point asks how much of a
// fire as wide as SOFT it sees past them. The wider the gap between the body and what its shadow falls on, the softer the
// edge, as by a real fire; by three fires you throw three shadows, each as strong as the light it stands in.
//   The limbs are found from the model once (limbsOf): for each bone, the skin that hangs on it, as long as it is along the
// bone's longest way and as thick as half of it lies from there; the twelve biggest. So any creature has its own.
//   A shader with this in it takes twice as long to build, and there are two hundred of them: only what such a shadow can be
// seen on has it, by the word BODY_SHADE in its code (SHADES): the land, stone, worked wood, plaster and marble. Not leaves,
// grass or bark, nor the bodies themselves.
//   Nothing is asked of a pixel unless a light other than the map's is lit near a body (uBodyAt[0].w), and then a ball round
// each body is tried first.
import * as THREE from 'three';

const BODIES = 4, LIMBS = 12, SOFT = 0.22, REACH = 26;   // (how many bodies, how many limbs each, how wide a fire is and how far off a body still counts, metres)
const at = new Float32Array(BODIES * 4), limb = new Float32Array(BODIES * LIMBS * 8);
export const BODY_U = { uBodyAt: { value: at }, uBodyLimb: { value: limb } };
export const BODYSHADE = { on: true, n: 0, at, limb, BODIES, LIMBS };   // (n: the bodies in it now, for the tests)
for (const k of ['standard', 'physical', 'lambert', 'phong', 'toon']) Object.assign(THREE.ShaderLib[k].uniforms, BODY_U);
export const SHADES = '#define BODY_SHADE\n';   // (put before a fragment shader's own code)
const f1 = (x) => x.toFixed(3);
const WANTED = 'NUM_POINT_LIGHTS > 0 && defined( BODY_SHADE ) && !defined( USE_SKINNING ) && !defined( USE_ALPHATEST )';
const GLSL = `
  #if ${WANTED}
  uniform vec4 uBodyAt[${BODIES}]; uniform vec4 uBodyLimb[${BODIES * LIMBS * 2}];
  vec3 bodyWorld(vec3 v) { return (vec4(v - viewMatrix[3].xyz, 0.0) * viewMatrix).xyz; }
  // how near a and b come: the line from p along d, as far as T, and the limb from a to b. x how far apart, y how far along the line, z how far p itself lies from the limb
  vec3 bodyGap(vec3 p, vec3 d, float T, vec3 a, vec3 b) {
    vec3 v = b - a, w = p - a; float vv = max(dot(v, v), 1e-6), dv = dot(d, v), dw = dot(d, w), vw = dot(v, w), D = max(vv - dv * dv, 1e-5);
    float t = clamp((dv * vw - vv * dw) / D, 0.0, T), s = clamp((vw + t * dv) / vv, 0.0, 1.0); t = clamp(s * dv - dw, 0.0, T);
    return vec3(length(w + d * t - v * s), t, length(w - v * clamp(vw / vv, 0.0, 1.0)));
  }
  float bodyClear(vec3 p, vec3 l) {
    vec3 d = l - p; float T = length(d), all = 1.0; d /= max(T, 1e-3);
    for (int b = 0; b < ${BODIES}; b++) {
      vec4 s = uBodyAt[b]; if (s.w <= 0.0) break;
      vec3 m = s.xyz - p; float t = clamp(dot(m, d), 0.0, T); if (length(m - d * t) > s.w + ${f1(SOFT)} * t / T) continue;
      float v = 1.0;
      for (int i = 0; i < ${LIMBS}; i++) {
        vec4 A = uBodyLimb[(b * ${LIMBS} + i) * 2], B = uBodyLimb[(b * ${LIMBS} + i) * 2 + 1]; if (A.w <= 0.0) break;
        vec3 g = bodyGap(p, d, T, A.xyz, B.xyz); float w = ${f1(SOFT)} * g.y / T + 0.015;
        // (not on the limb's own skin, which its light side and dark side shade; nor by the arm that holds the flame)
        float own = smoothstep(0.03, 0.12, g.z - A.w) * smoothstep(0.1, 0.35, length(l - mix(A.xyz, B.xyz, clamp(dot(l - A.xyz, B.xyz - A.xyz) / max(dot(B.xyz - A.xyz, B.xyz - A.xyz), 1e-6), 0.0, 1.0))) - A.w);
        v = min(v, 1.0 - own * (1.0 - smoothstep(-w, w, g.x - A.w)));
      }
      all *= v;
    }
    return all;
  }
  #endif
`;
// (core.js, once its own patches and the Labyrinth's are in)
export function patchBodies() {
  const C = THREE.ShaderChunk, line = 'getPointLightInfo( pointLight, geometryPosition, directLight );'; if (!C.lights_fragment_begin.includes(line)) throw new Error('lights_fragment_begin has changed: the bodies\' soft shadows need patching anew');
  C.lights_pars_begin = C.lights_pars_begin + GLSL;
  // (worked out for all the lights in one loop, before three writes its own out light by light: one copy of it in the shader)
  C.lights_fragment_begin = `
  #if ${WANTED}
    float bodyK[ NUM_POINT_LIGHTS ]; for (int i = 0; i < NUM_POINT_LIGHTS; i++) bodyK[i] = 1.0;
    if (uBodyAt[0].w > 0.0) { vec3 bodyP = bodyWorld(-vViewPosition);
      for (int i = 0; i < NUM_POINT_LIGHTS; i++) {
        #if defined( USE_SHADOWMAP )
          if (i < NUM_POINT_LIGHT_SHADOWS) continue;
        #endif
        vec3 d = pointLights[i].position + vViewPosition; float R = pointLights[i].distance; if (pointLights[i].color == vec3(0.0) || (R > 0.0 && dot(d, d) > R * R)) continue;
        bodyK[i] = bodyClear(bodyP, bodyWorld(pointLights[i].position)); } }
  #endif
  ` + C.lights_fragment_begin.replace(line, `${line}\n    #if ${WANTED}\n    directLight.color *= bodyK[ i ];\n    #endif`);
}

// ---- a body's limbs, from its model: for each bone, in the bone's own space, { bone, a, b, r }. Of every skinned part it
// shows (the hero in greaves has his legs in them, not in his body), so once more when it shows others
const KNOWN = new WeakMap(), PARTS = [], _v = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Matrix4();
const parts = (o) => { if (!o.visible) return 0; let n = 0; if (o.isSkinnedMesh && o.skeleton) { PARTS.push(o); n = o.id; } for (const c of o.children) n = (n * 31 + parts(c)) | 0; return n; };
export function limbsOf(root) {
  PARTS.length = 0; const key = parts(root), had = KNOWN.get(root); if (had?.key === key) return had.out;
  const by = new Map(), out = [];
  for (const mesh of PARTS) {
    const { geometry: g, skeleton: sk } = mesh, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight; if (!si) continue; const step = Math.max(1, Math.floor(pos.count / 4000));
    for (let i = 0; i < pos.count; i += step) { let k = 0, w = 0; for (let j = 0; j < 4; j++) { const q = sw.getComponent(i, j); if (q > w) { w = q; k = si.getComponent(i, j); } } if (w < 0.5) continue;
      const bone = sk.bones[k]; if (!by.has(bone)) by.set(bone, []); by.get(bone).push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.bindMatrix).applyMatrix4(sk.boneInverses[k])); }
  }
  for (const [bone, pts] of by) {
    if (pts.length < 8) continue; const lo = new THREE.Vector3(1e9, 1e9, 1e9), hi = lo.clone().negate(); for (const p of pts) { lo.min(p); hi.max(p); }
    const L = hi.clone().sub(lo), ax = L.x >= L.y && L.x >= L.z ? 'x' : L.y >= L.z ? 'y' : 'z', mid = lo.clone().add(hi).multiplyScalar(0.5), [u, v] = ['x', 'y', 'z'].filter((q) => q !== ax);
    const off = pts.map((p) => Math.hypot(p[u] - mid[u], p[v] - mid[v])).sort((a, b) => a - b), r = Math.min(off[Math.floor(off.length * 0.6)], L[ax] * 0.5), a = mid.clone(), b = mid.clone(); a[ax] = lo[ax] + r; b[ax] = hi[ax] - r;
    out.push({ bone, a, b, r, big: (L[ax] + r) * r * r * _v.setFromMatrixScale(bone.matrixWorld).x ** 3 });
  }
  out.sort((p, q) => q.big - p.big); out.length = Math.min(LIMBS, out.length); KNOWN.set(root, { key, out }); return out;
}

// Each frame, once the bodies and the lights are in their places: roots, the models there may be ({ root, pos }), the
// nearest of them to the camera first; lights, those of the pool that draw no map
const list = [];
export function stepBodies(roots, lights, eye) {
  at.fill(0); BODYSHADE.n = 0; if (!BODYSHADE.on || !lights.length) return; list.length = 0;
  for (const q of roots) { const d = q.pos.distanceTo(eye); if (d < REACH && lights.some((l) => q.pos.distanceTo(l.position) < l.distance + 2)) list.push([d, q]); }
  list.sort((a, b) => a[0] - b[0]); limb.fill(0); let n = 0;
  for (const [, q] of list) {
    if (n === BODIES) break; if (!q.root?.visible) continue; const L = limbsOf(q.root); if (!L.length) continue;
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9, k = n * LIMBS * 8;
    for (const { bone, a, b, r } of L) {
      const e = bone.matrixWorld.elements, R = r * Math.hypot(e[0], e[1], e[2]); _v.copy(a).applyMatrix4(bone.matrixWorld); _b.copy(b).applyMatrix4(bone.matrixWorld);
      limb[k] = _v.x; limb[k + 1] = _v.y; limb[k + 2] = _v.z; limb[k + 3] = R; limb[k + 4] = _b.x; limb[k + 5] = _b.y; limb[k + 6] = _b.z; limb[k + 7] = R; k += 8;
      x0 = Math.min(x0, _v.x - R, _b.x - R); y0 = Math.min(y0, _v.y - R, _b.y - R); z0 = Math.min(z0, _v.z - R, _b.z - R); x1 = Math.max(x1, _v.x + R, _b.x + R); y1 = Math.max(y1, _v.y + R, _b.y + R); z1 = Math.max(z1, _v.z + R, _b.z + R);
    }
    at[n * 4] = (x0 + x1) / 2; at[n * 4 + 1] = (y0 + y1) / 2; at[n * 4 + 2] = (z0 + z1) / 2; at[n * 4 + 3] = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2; n++;
  }
  BODYSHADE.n = n;
}
