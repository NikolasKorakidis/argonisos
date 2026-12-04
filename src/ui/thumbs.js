// The hammer's menu's pictures, Valheim's way: each piece's own model as it's built, lit, seen from three quarters above,
// on the parchment of its tile. Drawn in the page by a small renderer of their own, with a context of its own, so nothing
// it compiles or uploads, and no light of its little scene, touches the game's renderer (which never sees this scene):
// plain lit materials take each part's texture or colours (a handful of programs, made once, while the menu is open).
// A few a frame while the menu is open (pump), as tiles come into view (ask), RPGPP's models fetched then if they haven't
// been; each picture kept as an image for the rest of the game. Without the pack files (build.packOn) nothing is drawn:
// the tiles keep their icons (ui/icons.js). The renderer, its context and the copies it made of the atlases are let go
// once the menu has been shut a while (pump not asked for IDLE ms: release) and made again when next wanted, so a
// second context doesn't sit in the GPU's memory for the rest of the game.
import * as THREE from 'three';

const IDLE = 2000, SIZE = 160, YAW = (35 * Math.PI) / 180, PITCH = (28 * Math.PI) / 180, FILL = 0.86;
const done = new Map(), asked = new Set(), want = [], mats = new Map(), _v = new THREE.Vector3(), _b = new THREE.Box3();
let R = null, scene = null, cam = null, broken = false, idle = 0;
function setup() {
  try {
    const c = document.createElement('canvas'); c.width = c.height = SIZE;
    R = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
    R.setPixelRatio(1); R.setSize(SIZE, SIZE, false); R.outputColorSpace = THREE.SRGBColorSpace; R.setClearColor(0x000000, 0);
    scene = new THREE.Scene(); scene.add(new THREE.HemisphereLight(0xfff0d8, 0x6a5848, 2.6));
    const sun = new THREE.DirectionalLight(0xfff8ec, 2.6); sun.position.set(-2, 5, 4); scene.add(sun);
    cam = new THREE.PerspectiveCamera(24, 1, 0.05, 400);
  } catch { broken = true; }   // (no second context to be had: the icons stay)
}
// Let go of the renderer and everything it holds: its materials (their programs), then the context itself, which takes
// its copies of the textures and models with it (the textures themselves are the game's, and stay)
function release() {
  idle = 0; if (!R) return;
  for (const m of mats.values()) m.dispose(); mats.clear();
  R.dispose(); R.forceContextLoss(); R = scene = cam = null;
}
// (each of the game's materials as a plain lit one with its texture or vertex colours, kept)
function matOf(m) {
  let t = mats.get(m);
  if (!t) { t = new THREE.MeshLambertMaterial({ map: m.map || null, color: m.color ? m.color.clone() : 0xffffff, vertexColors: !!m.vertexColors, side: THREE.DoubleSide }); mats.set(m, t); }
  return t;
}
const loaded = (map) => { const i = map?.image; return !map || (!!i && (i.complete === undefined || (i.complete && i.naturalWidth > 0))); };
export const thumbOf = (def) => done.get(def.id) || null;
export function ask(def) { if (!def?.build || broken || done.has(def.id) || asked.has(def.id)) return; asked.add(def.id); want.push(def); }
// Draws up to n of the pictures asked for whose models are here (fetching a pack piece's the first time); gives the
// pieces drawn. build: the Build, for its models (look) and whether the packs are here at all
export function pump(build, n = 2) {
  clearTimeout(idle); idle = R ? setTimeout(release, IDLE) : 0;   // (the menu shut, pump stops being asked: let it all go)
  const out = []; if (broken || !build.packOn || !want.length) return out;
  const t0 = performance.now();
  for (let i = 0; i < want.length && out.length < n && performance.now() - t0 < 8; ) {
    const def = want[i];
    if (def.pack && !def.meshes) {   // (its model on its way; one that can't be had keeps its icon)
      if (!def.looked) { build.look(def); def.looking?.then(() => { if (!def.meshes) def.noLook = true; }); }
      if (def.noLook) want.splice(i, 1); else i++; continue;
    }
    const parts = def.build(); if (!parts.every((q) => loaded(q.mat.map))) { i++; continue; }
    want.splice(i, 1); if (!R) { setup(); clearTimeout(idle); idle = setTimeout(release, IDLE); } if (broken) return out;
    done.set(def.id, draw(parts)); out.push(def);
  }
  return out;
}
function draw(parts) {
  const grp = new THREE.Group(), box = new THREE.Box3().makeEmpty(), geos = [];
  for (const { geo, mat } of parts) {
    // (a geometry of its own over the same attributes: let go after, it frees only this renderer's copy of them)
    const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'color']) if (geo.attributes[k]) g.setAttribute(k, geo.attributes[k]); if (geo.index) g.setIndex(geo.index);
    g.computeBoundingBox(); box.union(g.boundingBox); geos.push(g); grp.add(new THREE.Mesh(g, matOf(mat)));
  }
  scene.add(grp);
  const c = box.getCenter(new THREE.Vector3()), r = Math.max(0.2, box.getSize(_v).length() / 2), d = r / Math.sin((cam.fov * Math.PI) / 360);
  cam.position.set(c.x + Math.sin(YAW) * Math.cos(PITCH) * d, c.y + Math.sin(PITCH) * d, c.z + Math.cos(YAW) * Math.cos(PITCH) * d); cam.near = d / 20; cam.far = d * 3;
  cam.zoom = 1; cam.clearViewOffset(); cam.lookAt(c); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  // (filled to the frame by its corners as the camera sees them, and centred on them)
  _b.makeEmpty(); for (let k = 0; k < 8; k++) { _v.set(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z).project(cam); _b.expandByPoint(_v.setZ(0)); }
  const e = Math.max(_b.max.x - _b.min.x, _b.max.y - _b.min.y) / 2, z = FILL / Math.max(e, 0.05), cx = (_b.max.x + _b.min.x) / 2, cy = (_b.max.y + _b.min.y) / 2;
  cam.zoom = z; cam.setViewOffset(SIZE, SIZE, (cx * z * SIZE) / 2, (-cy * z * SIZE) / 2, SIZE, SIZE); cam.updateProjectionMatrix();
  R.render(scene, cam); const url = R.domElement.toDataURL('image/webp', 0.9);
  scene.remove(grp); for (const g of geos) g.dispose();
  return url;
}
