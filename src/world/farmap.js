// The far ground in texels (the user, 21 Dec: "when we see elements from far away, how can we make them pixelated?…
// I look at the mountain… a static copy-paste image that is looking very boring"; docs/plans/pixel-surfaces.md). Far off,
// the ground's colour came from its patches' corners, 15 to 30 m apart a kilometre out, blended between them: Olympos's
// zones, beds, scree and snow (gen.js groundColor) melted into smooth slopes. Now each patch past the near ground has a
// picture of its own, FAR_T texels a side, baked by the workers (terrain-worker.js farTexture) once it has been seen, and
// the terrain shader draws the far ground from it, a flat colour a texel:
//   the texels grow with distance by themselves, since the far patches do (terrain.js: a patch is drawn about its own
//     size or more away), so each stays some 4 to 7 pixels on the screen near or far, and never shimmers;
//   each texel is lit as one: the land's facing (farlight.js FAR_N) read at its middle, and the far land's shadow there,
//     the sun's share in a few hard steps, the shade a little cooler and the light warmer (FARMAP.steps, .hue);
//   from the near ground to the far one texel by texel, each at its own distance in the mist's first stretch.
// The pictures share one atlas texture (ATLAS square, SLOTS of them), the patch's slot in a vertex attribute of its own
// (far: slot, x0, z0, size), so drawing needs no uniform changed between patches; a slot unseen longest is given up when
// all are taken, and baked again if its patch comes back into view. Only with the Pixel texture setting on (uTexel).
import * as THREE from 'three';
import { renderer } from '../render/core.js';
import { PRIORITY } from './pool.js';
import { ULTRA } from '../render/quality.js';

export const FAR_T = 128, ATLAS = 2048, PER = ATLAS / FAR_T, SLOTS = PER * PER;
const FAR_NEAR = 70, INFLIGHT = 4;   // (no picture for a patch nearer than this: the near ground's own shader covers it)
const FN0 = ULTRA ? 160 : 100, FN1 = ULTRA ? 280 : 180;   // (where the texels take over, as farlight.js's facing does)
export const FARMAP = { on: { value: 1 }, steps: { value: 4 }, hue: { value: 0.6 }, made: 0, evicted: 0 };
const tex = new THREE.DataTexture(new Uint8Array(ATLAS * ATLAS * 4), ATLAS, ATLAS);
tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true; tex.name = 'farAtlas';
const owner = new Array(SLOTS).fill(null);
let inited = false, inflight = 0;

// The terrain's side (terrain.js update): every frame the patches drawn, the nearest without a picture asked for first
export function farStream(terrain, pool) {
  const want = [];
  terrain.farMap = {
    shown(list) {
      want.length = 0;
      for (const nd of list) if (nd.mesh && !nd.empty) { nd.farSeen = terrain.frame; if (nd.farSlot === undefined && !nd.farPending && nd.d > FAR_NEAR - nd.size * 0.5 && (nd.farRetry || 0) <= terrain.frame) want.push(nd); }
      if (!want.length || inflight >= INFLIGHT) return;
      want.sort((a, b) => a.d - b.d);
      for (let i = 0; i < want.length && inflight < INFLIGHT; i++) {
        const nd = want[i]; nd.farPending = true; inflight++;
        pool.post({ type: 'farTex', id: 'far:' + nd.key, x0: nd.x0, z0: nd.z0, size: nd.size, N: FAR_T }, PRIORITY.normal, () => !nd.mesh || terrain.frame - nd.lastUsed > 30)
          .then((r) => { inflight--; nd.farPending = false; if (nd.mesh) put(nd, r.data, terrain.frame); }, () => { inflight--; nd.farPending = false; nd.farRetry = terrain.frame + 120; });
      }
    },
    drop(nd) { if (nd.farSlot !== undefined) { owner[nd.farSlot] = null; nd.farSlot = undefined; } },
  };
}
// a picture into a slot (a free one, or the one unseen longest that isn't on screen now), and the patch told which
function put(nd, data, frame) {
  let s = owner.indexOf(null);
  if (s < 0) { let old = Infinity; for (let i = 0; i < SLOTS; i++) { const o = owner[i]; if (o.farSeen < old && o.farSeen < frame - 2) { old = o.farSeen; s = i; } } if (s < 0) return; setSlot(owner[s], -1); owner[s].farSlot = undefined; FARMAP.evicted++; }
  owner[s] = nd; nd.farSlot = s; FARMAP.made++;
  if (!inited) { renderer.initTexture(tex); tex.image.data = null; inited = true; }   // (the atlas lives on the card only: its 16 MB not kept here too)
  const gl = renderer.getContext(), p = renderer.properties.get(tex);
  renderer.state.bindTexture(gl.TEXTURE_2D, p.__webglTexture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, (s % PER) * FAR_T, Math.floor(s / PER) * FAR_T, FAR_T, FAR_T, gl.RGBA, gl.UNSIGNED_BYTE, data);
  renderer.state.unbindTexture();
  setSlot(nd, s);
}
function setSlot(nd, s) { const a = nd.mesh?.geometry.attributes.far; if (!a) return; for (let i = 0; i < a.count; i++) a.array[i * 4] = s; a.needsUpdate = true; }
// (each patch's attribute, made with it: no slot yet)
export function farAttribute(count, x0, z0, size) { const a = new Float32Array(count * 4); for (let i = 0; i < count; i++) a.set([-1, x0, z0, size], i * 4); return new THREE.BufferAttribute(a, 4); }

// The terrain's material (main.js, after rockGround, cutTerrain and wettable, before farGround, which reads tP, the
// texel's middle, for the far woods' crowns, the fields' broad variation and the land's facing)
export function farMapGround(mat) {
  const base = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    base?.call(mat, sh, r);
    Object.assign(sh.uniforms, { uFarAtlas: { value: tex }, uFarOn: FARMAP.on, uFarSteps: FARMAP.steps, uFarHue: FARMAP.hue });
    sh.vertexShader = 'attribute vec4 far; varying vec4 vFar;\n' + sh.vertexShader.replace('#include <project_vertex>', 'vFar = far;\n#include <project_vertex>');
    sh.fragmentShader = 'uniform sampler2D uFarAtlas; uniform float uFarOn, uFarSteps, uFarHue; varying vec4 vFar; vec3 tP = vec3(0.0); float fxK = 0.0; vec2 fxD = vec2(0.0);\n' + sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', `
      tP = vRockP;
      {
        // (the texel this fragment lies in, and the way to its middle on the screen, worked out for every fragment: the
        // derivatives need the whole quad. On gentle ground the picture's own texels, square from above; on a steep face
        // texels as big, square on the face itself (across it and up it), or the picture's would hang down a cliff in long
        // streaks; each reads the picture at its own middle, found from the derivatives, so it is one colour)
        float ts = max(vFar.w, 1.0) / ${FAR_T}.0; vec3 fn = abs(normalize(cross(dFdx(vRockP), dFdy(vRockP))));
        vec2 q = fn.y > 0.6 ? (vRockP.xz - vFar.yz) / ts : (fn.x > fn.z ? vRockP.zy : vRockP.xy) / ts;
        vec2 qx = dFdx(q), qy = dFdy(q), cell = floor(q), off = cell + 0.5 - q; float det = qx.x * qy.y - qy.x * qx.y;
        vec2 d = abs(det) > 1e-9 ? clamp(vec2(qy.y * off.x - qy.x * off.y, qx.x * off.y - qx.y * off.x) / det, vec2(-64.0), vec2(64.0)) : vec2(0.0);
        vec3 mid = vRockP + dFdx(vRockP) * d.x + dFdy(vRockP) * d.y;
        if (vFar.x >= 0.0 && uFarOn > 0.5 && uTexel > 0.0) {
          float h1 = fract(sin(dot(cell + vFar.yz * 0.37, vec2(12.9898, 78.233))) * 43758.5453), h2 = fract(h1 * 157.31 + 0.37);
          fxK = h1 < smoothstep(${FN0}.0, ${FN1}.0, length(vViewPosition)) ? 1.0 : 0.0;   // (each texel takes over at its own distance; never at none: this dice is so coarse that one in 256 throws a nought, and those lay about at your feet as pale squares)
          if (fxK > 0.5) {
            vec2 mc = clamp(floor((mid.xz - vFar.yz) / ts), 0.0, ${FAR_T - 1}.0);   // (the picture's texel under the middle)
            vec4 fc = textureLod(uFarAtlas, (vec2(mod(vFar.x, ${PER}.0), floor(vFar.x / ${PER}.0)) * ${FAR_T}.0 + mc + 0.5) / ${ATLAS}.0, 0.0);
            // (each texel its own tone, as painted ones, bare rock more so; and bare rock as dark as the near rock's surface
            // makes it, terrain.js, which the picture's colour hasn't been through)
            diffuseColor.rgb = fc.rgb * (1.0 + (h2 - 0.5) * (0.08 + 0.16 * fc.a)) * mix(1.0, 0.76, fc.a);
            tP = mid; fxD = d; pxaK = 0.0;   // (the light goes to this texel's middle here, not to the near ground's: render/pixel.js)
          }
        }
      }
      #include <roughnessmap_fragment>`)
      // (the light worked out at the texel's middle: the far land's shadow there, terrSun in core.js, reads the position)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('vec3 geometryNormal = normal;', 'vec3 geometryNormal = normal;\n  geometryPosition += (dFdx(geometryPosition) * fxD.x + dFdy(geometryPosition) * fxD.y) * fxK;'))
      // (the sun's share in steps, each its own shade: cooler in the shade, warmer in the light)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      if (fxK > 0.5 && uFarSteps > 0.5 && uPxA[0] < 0.5) {   // (in pixel art core.js steps every light)
        vec3 alb = max(material.diffuseColor, vec3(0.02)) * RECIPROCAL_PI; const vec3 LUM = vec3(0.2126, 0.7152, 0.0722);
        float f = dot(reflectedLight.directDiffuse / alb, LUM) / max(dot(directionalLights[0].color, LUM), 1e-4), fq = floor(f * uFarSteps + 0.5) / uFarSteps;
        reflectedLight.directDiffuse = f > 1e-3 ? reflectedLight.directDiffuse * (fq / f) : vec3(0.0); reflectedLight.directSpecular *= f > 1e-3 ? fq / f : 0.0;
        vec3 hue = mix(vec3(1.0), mix(vec3(0.86, 0.92, 1.12), vec3(1.05, 1.0, 0.9), clamp(fq, 0.0, 1.0)), uFarHue);
        reflectedLight.directDiffuse *= hue; reflectedLight.indirectDiffuse *= hue;
      }
      #endif`);
  };
  mat.customProgramCacheKey = ((k) => () => k + '|farmap')(mat.customProgramCacheKey());
}
