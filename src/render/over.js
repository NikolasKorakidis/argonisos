// The light over the air (the player, 19 Dec: "you see the storm and the light goes behind the storm"). What glows or
// drifts without writing any depth (embers, sparks, smoke, a beam of light, flames) was drawn with the rest of the scene,
// so the passes after it, which go by the depth, took it for whatever stood behind it: the storm wall, marched on its own
// and laid over the frame by depth, covered every ember in front of it, and the mist and the low fog of the far land lay
// over a light a few metres off. So all of it is drawn after the air instead, in a scene of its own (over, core.js), into
// the finished frame, with the scene's own depth buffer lent to it: hidden behind what is nearer, in front of everything
// that isn't, the storm included, as any other thing is.
// - in: over.add(thing) for whatever lives there all its life; lift(mesh) for one that hangs in something else (a flame on
//   its brazier): the thing stays where it is, unseen, and a copy of it is drawn here in its place.
// - its air: having missed the passes, each takes the mist's and the low fog's share from its own light where it is
//   (air(), AIR_GLSL for a shader, airy() for one of three's materials), so a light far off is still a light in the mist.
// - on Low there are no passes, and it is drawn straight after the scene (core.js render).
import * as THREE from 'three';
import { Pass } from '../../vendor/three/jsm/postprocessing/Pass.js';
import { scene, over, camera, composer, bloom, sceneTarget } from './core.js';
import { ATMO } from './atmosphere.js';

export const OVER = { lent: 0, lifted: 0, on: true };   // (for the tests: the frames it was drawn with the scene's depth, how many lifted things were drawn in the last; on: false draws it without, to compare)
export const AIR_U = Object.fromEntries(['mzC', 'mzR0', 'mzR1', 'mzAmt', 'mzTop', 'mzSoft', 'lowAmt', 'lowDen', 'lowH', 'tWoods', 'woodsExt'].map((k) => [k, ATMO[k]]));
// how much of a light at w reaches the eye through the player's mist and the low fog (as atmosphere.js lays them)
export const AIR_GLSL = `uniform vec2 mzC; uniform float mzR0, mzR1, mzAmt, mzTop, mzSoft, lowAmt, lowDen, lowH, woodsExt; uniform sampler2D tWoods;
  float air(vec3 w) {
    vec3 d = w - cameraPosition; float L = max(length(d), 1e-3), mh = length(w.xz - mzC), edge = cameraPosition.y + d.y * mzR1 / max(length(d.xz), 1e-3);
    float k = clamp((mzTop + 4.0 - mix(w.y, edge, smoothstep(mzR1 * 0.9, mzR1 * 1.1, mh))) / mzSoft, 0.0, 1.0), a = 1.0 - mzAmt * smoothstep(mzR0, mzR1, mh) * k * k * (3.0 - 2.0 * k);
    if (lowAmt > 0.001) { float gy = texture2D(tWoods, w.xz / woodsExt + 0.5).g, l0 = max(cameraPosition.y - gy, 0.0), l1 = max(w.y - gy, 0.0), dl = l1 - l0;
      float la = abs(dl) < 0.05 ? exp(-l0 / lowH) : lowH * (exp(-l0 / lowH) - exp(-l1 / lowH)) / dl; a *= 1.0 - clamp((1.0 - exp(-lowDen * la * L)) * lowAmt, 0.0, 0.97); }
    return a; }`;
// one of three's own unlit materials given that air (call it on a clone too: a clone loses it); one program for all of a kind
export function airy(mat) {
  mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, AIR_U);
    s.vertexShader = s.vertexShader.replace('void main() {', `${AIR_GLSL}\n varying float vAir;\n void main() {`).replace('#include <project_vertex>', '#include <project_vertex>\n vAir = air((modelMatrix * vec4(transformed, 1.0)).xyz);');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vAir;\n void main() {').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a *= vAir;'); };
  mat.customProgramCacheKey = () => 'airy'; return mat;
}

// ---- what hangs in something else. It keeps its place there (so its group moves it, hides it and counts it as before),
// on a layer no camera draws, and each frame its copy here takes its place in the world, if everything it hangs in is shown.
export const LIFT_LAYER = 29;
const LIFTS = new Set();
export function lift(o) {
  const c = o.isSprite ? new THREE.Sprite(o.material) : new THREE.Mesh(o.geometry, o.material); c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false; c.frustumCulled = o.frustumCulled; c.renderOrder = o.renderOrder; c.visible = false;
  if (o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) c.onBeforeRender = () => { o.onBeforeRender(); c.matrixWorld.copy(o.matrixWorld); };   // (a puff of smoke places itself as it is drawn)
  if (o.isSprite) c.center = o.center;
  o.layers.set(LIFT_LAYER); o.userData.lifted = true; LIFTS.add({ o, c }); over.add(c); return o;   // (lifted: a light, never cover from the rain, world/wetness.js)
}
const shown = (o) => { let top = o; for (let p = o; p; p = p.parent) { if (!p.visible) return 0; top = p; } return top === scene ? 1 : -1; };   // (1 shown, 0 hidden, -1 not in the world: taken away)
function follow() {
  let n = 0;
  for (const L of LIFTS) { const s = shown(L.o); L.c.visible = s > 0; if (s > 0) { L.c.matrixWorld.copy(L.o.matrixWorld); n++; L.gone = 0; } else if (s < 0 && (L.gone = (L.gone || 0) + 1) > 600) { over.remove(L.c); LIFTS.delete(L); } }   // (gone from the scene some ten seconds, a campfire taken down: let go. A thing put by for a moment keeps its copy)
  OVER.lifted = n;
}
over.onBeforeRender = follow;

// ---- the pass: after the air, the wall's bolts and the rings of cloud, before the bloom (which is to catch all of it)
class OverPass extends Pass {
  constructor() { super(); this.needsSwap = false; }
  render(r, _w, frame) {
    const gl = r.getContext(), rt = this.renderToScreen ? null : frame, dt = sceneTarget()?.depthTexture, tex = dt && r.properties.get(dt).__webglTexture, ac = r.autoClear;
    // (the frame's buffer has no depth of its own: the scene's is hung on it for this one draw, and taken off again so the
    // passes after may read both. Nothing drawn here reads that texture.)
    r.autoClear = false; r.setRenderTarget(rt); const lend = rt && tex && OVER.on;
    if (lend) { gl.framebufferTexture2D(gl.FRAMEBUFFER, dt.format === THREE.DepthStencilFormat ? gl.DEPTH_STENCIL_ATTACHMENT : gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); OVER.lent++; }
    r.render(over, camera);
    if (lend) { r.setRenderTarget(rt); gl.framebufferTexture2D(gl.FRAMEBUFFER, dt.format === THREE.DepthStencilFormat ? gl.DEPTH_STENCIL_ATTACHMENT : gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, null, 0); }
    r.autoClear = ac;
  }
}
composer.insertPass(OVER.pass = new OverPass(), composer.passes.indexOf(bloom));

