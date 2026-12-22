// What is about to be seen, sent to the graphics card before it is, a little a frame (the tester, 22 Dec: "constant frame
// drops, to a freeze"). A mesh's shapes and pictures go to the card, and its shader is made, only at its first draw: coming
// within sight of the Labyrinth sent 74 MB in one frame, and the first dryad, skeleton or town met had its shader made as it
// came into view, which on Windows takes long enough to see. sendAhead(obj) puts something in the queue; each frame stepAhead
// asks for its shaders (the browser makes them on its other threads; looked at only once they are ready), then sends one
// picture, or shapes up to about BUDGET bytes. sent(obj) says when nothing of it is left to send. What is drawn before its turn
// comes is simply sent then, as before.
import * as THREE from 'three';
import { renderer, scene, camera, sceneTarget } from './core.js';

const BUDGET = 1.5e6, queue = [], SENT = new WeakSet(), DONE = new WeakSet(), LINKED = new WeakSet();   // (bytes of shapes a frame; and what of geometries and textures, objects and programs is there)
export const AHEAD = { bytes: 0, objects: 0, shaders: 0, most: 0, waiting: () => queue.length };   // (counted for the tests and the overlay)
// (a scene and target of their own to send shapes by: drawing nothing of them, a draw range of none, sends all of them)
const stage = new THREE.Scene(), stub = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false })), dot = new THREE.WebGLRenderTarget(1, 1), eye = new THREE.Camera(); stub.frustumCulled = false; stage.add(stub);

// first: before all that wait already. then: called when it is all there
export function sendAhead(obj, { first = false, then = null } = {}) { if (DONE.has(obj)) { then?.(); return; } const j = { obj, then, state: 0, geos: [], tex: [], progs: [], tries: 0 }; if (first) queue.unshift(j); else queue.push(j); }
export const sent = (obj) => DONE.has(obj);

function gather(j) {
  const seen = new Set();
  j.obj.traverse((o) => {
    const g = o.geometry; if (g && !SENT.has(g)) { SENT.add(g); for (const k in g.attributes) j.geos.push([g.attributes[k], false]); if (g.index) j.geos.push([g.index, true]); }
    for (const m of [].concat(o.material || [])) if (!seen.has(m)) { seen.add(m); for (const k in m) { const t = m[k]; if (t?.isTexture && !t.isRenderTargetTexture && !SENT.has(t)) { SENT.add(t); j.tex.push(t); } } }
  });
}
// its shaders asked for, as the scene draws them: into its buffer, with its lights
function shaders(j) {
  const rt = renderer.getRenderTarget(), had = new Set(renderer.info.programs);
  try { renderer.setRenderTarget(sceneTarget()); renderer.compile(j.obj, camera, scene); } catch { /* made at its first draw, as before */ }
  renderer.setRenderTarget(rt); j.progs = renderer.info.programs.filter((p) => !had.has(p)); AHEAD.shaders += j.progs.length;
}
// one array of a shape sent by itself, in a geometry made for it: a big site's merged shapes are 24 MB in one mesh
const size = (a) => (a.array || a.data?.array)?.byteLength || 0, tiny = new THREE.BufferAttribute(new Float32Array(3), 3);
function sendArray(a, index) {
  const n = size(a); if (!n) return 0; const g = new THREE.BufferGeometry(), rt = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate;
  g.setAttribute('position', tiny); if (index) g.setIndex(a); else g.setAttribute('sent', a); g.setDrawRange(0, 0);
  stub.geometry = g; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(dot);
  try { renderer.render(stage, eye); } catch { /* at its first draw, as before */ } finally { renderer.setRenderTarget(rt); renderer.shadowMap.autoUpdate = auto; }
  g.deleteAttribute('sent'); g.setIndex(null); g.dispose(); AHEAD.bytes += n; AHEAD.most = Math.max(AHEAD.most, n); return n;   // (let go of first: disposing would take the array off the card again)
}
export function stepAhead() {
  for (let i = 0; i < queue.length; i++) {
    const j = queue[i];
    if (j.state === 0) { gather(j); shaders(j); j.state = 1; return; }
    if (j.tex.length) { const t = j.tex[0], img = t.image;
      if (img && img.complete !== false && (img.width ?? img.data?.length ?? 0) > 0) { j.tex.shift(); try { renderer.initTexture(t); } catch { /* at its first draw */ } return; }
      if (++j.tries > 900) j.tex.shift(); else if (j.tex.length > 1) j.tex.push(j.tex.shift()); }   // (its picture is still loading: the others first)
    if (j.geos.length) { let left = BUDGET; while (j.geos.length && left > 0) { const [a, index] = j.geos.pop(); left -= sendArray(a, index); } return; }
    if (j.progs.length) { const p = j.progs[0]; if (LINKED.has(p) || p.isReady()) { if (!LINKED.has(p)) { LINKED.add(p); p.getUniforms(); } j.progs.shift(); return; } continue; }   // (not made yet: the next in the queue meanwhile)
    if (j.tex.length) continue;
    queue.splice(i, 1); DONE.add(j.obj); AHEAD.objects++; j.then?.(); return;
  }
}
