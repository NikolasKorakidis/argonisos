// Things lying on the ground to pick up with E: stones, fallen branches, fiber bushes, lightstone, flowers, feathers, bone piles, and
// anything the player drops. Natural ones are laid out per 64 m cell from the seed (stable ids "cx,cz,i") and grow back
// a few days after they are taken. Each look of each kind is one instanced mesh holding every visible copy near the player.
import * as THREE from 'three';
import { heightAt } from './gen.js';
import { clearGrass } from './grass.js';
import { shapeGround, onCutsChanged } from './groundcut.js';
import { CELL, layoutPickups, rnd } from './pickup-layout.js';
import { PRIORITY } from './pool.js';
import { seeded } from '../util/math.js';
import { loadPack, bake } from '../assets.js';
import { windUniform, LIGHT_U } from './trees.js';
import { stony, rockEdges } from './rock.js';
import { pixelate } from '../render/pixel.js';
export { layoutPickups };

const RANGE = 110, REGROW_DAYS = 3;

// ---- models (small, merged, origin on the ground)
const merge = (list) => {     // [[geo, colorHex]] → one geometry with vertex colours
  const out = [], col = [], nor = []; for (const [g0, c] of list) { const g = g0.index ? g0.toNonIndexed() : g0; g.computeVertexNormals(); const cl = new THREE.Color(c);
    out.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) col.push(cl.r, cl.g, cl.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
};
const vc = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true, ...o });
// show: how much bigger than life they're drawn (so they read in the grass), patch: radius of the bare ground around them
const SHOW = { stone: [1.7, 0.85], branch: [1.3, 1.15], lightstone: [1.5, 0.8], dandelion: [1.3, 0.55], moonflower: [1.3, 0.6], feather: [2.6, 0.75], bones: [1.4, 0.9], bush: [1.7, 1.25], drop: [1, 0.7] };
export const KINDS = {
  stone: { item: 'stone', n: [1, 1], model: () => ({ geo: merge([[new THREE.DodecahedronGeometry(0.2, 0).scale(1.2, 0.7, 1).translate(0, 0.1, 0), 0x6e675d], [new THREE.DodecahedronGeometry(0.12, 0).translate(0.22, 0.06, 0.1), 0x5f584f]]), mat: vc() }) },
  branch: { item: 'wood', n: [2, 2], label: 'Branch', model: () => ({ geo: merge([[new THREE.CylinderGeometry(0.035, 0.055, 1.4, 5).rotateZ(Math.PI / 2).translate(0, 0.06, 0), 0x6e5238], [new THREE.CylinderGeometry(0.02, 0.03, 0.5, 4).rotateZ(Math.PI / 2 - 0.7).translate(0.25, 0.12, 0.08), 0x6e5238], [new THREE.CylinderGeometry(0.018, 0.025, 0.4, 4).rotateZ(Math.PI / 2 + 0.6).rotateY(0.8).translate(-0.3, 0.1, -0.05), 0x6e5238], [new THREE.IcosahedronGeometry(0.09, 0).translate(0.45, 0.16, 0.1), 0x5d7a34]]), mat: vc() }) },
  lightstone: { item: 'lightstone', n: [1, 2], model: () => ({ geo: merge([[new THREE.OctahedronGeometry(0.22, 0).scale(1, 1.3, 0.9).translate(0, 0.16, 0), 0xe8e2d0], [new THREE.OctahedronGeometry(0.13, 0).translate(0.2, 0.08, -0.12), 0xd9d2bc]]), mat: vc({ emissive: 0x6a6450, emissiveIntensity: 0.35, roughness: 0.5 }) }) },
  dandelion: { item: 'dandelion', n: [1, 2], model: () => ({ geo: merge([[new THREE.CylinderGeometry(0.012, 0.015, 0.35, 4).translate(0, 0.17, 0), 0x5d8a34], [new THREE.SphereGeometry(0.07, 6, 4).scale(1, 0.6, 1).translate(0, 0.36, 0), 0xf2d040], [new THREE.ConeGeometry(0.1, 0.06, 5).rotateX(Math.PI).translate(0, 0.03, 0), 0x4a7a2a]]), mat: vc() }) },
  moonflower: { item: 'moonflower', n: [1, 1], model: () => ({ geo: merge([[new THREE.CylinderGeometry(0.012, 0.015, 0.45, 4).translate(0, 0.22, 0), 0x4a6a4a], [new THREE.ConeGeometry(0.11, 0.14, 6, 1, true).rotateX(Math.PI).translate(0, 0.48, 0), 0xcfe0ff]]), mat: vc({ emissive: 0x6080c0, emissiveIntensity: 0.6, side: THREE.DoubleSide }) }) },
  feather: { item: 'feather', n: [1, 2], model: () => ({ geo: merge([[new THREE.PlaneGeometry(0.08, 0.32).rotateX(-Math.PI / 2 + 0.15).translate(0, 0.03, 0), 0xf0ece0], [new THREE.PlaneGeometry(0.05, 0.2).rotateX(-Math.PI / 2 + 0.2).rotateY(0.5).translate(0.1, 0.03, 0.05), 0x8a6a4a]]), mat: vc({ side: THREE.DoubleSide }) }) },
  bones: { item: 'sharpBone', n: [2, 3], model: () => { const P = []; for (let i = 0; i < 6; i++) P.push([new THREE.CylinderGeometry(0.03, 0.025, 0.45, 5).rotateZ(Math.PI / 2).rotateY(i * 1.1).translate(Math.cos(i) * 0.15, 0.04 + (i % 3) * 0.03, Math.sin(i * 2) * 0.12), 0xe6dcc4]); P.push([new THREE.SphereGeometry(0.11, 7, 5).scale(1, 0.9, 1.2).translate(0.05, 0.12, 0), 0xefe6d0]); return { geo: merge(P), mat: vc() }; } },
  // a low clump of leaves with pale fibrous stalks: gathered whole for fiber
  bush: { item: 'fiber', n: [3, 3], label: 'Fiber Bush', verb: 'Gather', model: () => { const P = [];
    for (let i = 0; i < 5; i++) { const a = i * 1.26, r = i ? 0.2 : 0; P.push([new THREE.IcosahedronGeometry(0.2 + (i % 2) * 0.05, 0).scale(1, 0.75, 1).translate(Math.cos(a) * r, 0.17 + (i ? 0 : 0.08), Math.sin(a) * r), i % 2 ? 0x8aa63e : 0x739233]); }
    for (let i = 0; i < 11; i++) { const a = i * 0.57 + 0.3; P.push([new THREE.CylinderGeometry(0.01, 0.018, 0.75, 3).translate(0, 0.37, 0).rotateZ(0.35).rotateY(a).translate(Math.cos(a) * 0.12, 0.05, Math.sin(a) * 0.12), 0xe6d9a2]); }
    return { geo: merge(P), mat: vc() }; } },
  drop: { item: null, model: () => ({ geo: merge([[new THREE.BoxGeometry(0.34, 0.24, 0.3).translate(0, 0.12, 0), 0xa9824e], [new THREE.BoxGeometry(0.36, 0.04, 0.32).translate(0, 0.25, 0), 0x6e5238]]), mat: vc() }) },   // a little bundle for dropped items
};
// Models from the team's packs (tools/assets: most converted from the catalogue's export, "plant", their colours in the
// vertices and any see-through leaf cards keeping their texture; the alpine bushes and the grass tuft with their own leaf
// texture, drawn cut out the same way), several looks for most kinds: [models, [across, tall] in metres, look]. Each look
// is brought to about the same size (the sum of its width and height made W + H, so a tall bush and a wide one come out
// alike) and lies on its own instanced mesh; which one a pickup gets comes from a hash of where it lies, so the layout
// itself (and the world's fingerprint) never changes. The carved ones above stand in until they load, or for good
// without the pack. (look: bright, the vertex colours taken up that much, tinted color: the lightstone's grey stone made
// pale; glow, an emissive colour shown in proportion to the vertex colours, so the petals glow and the stalks hardly at
// all; petals, a colour given to every part that isn't green; lift, one end raised that much and double, seen from both
// sides: the feather is a single sheet that would lie flat in the earth, so it's propped up on its quill, its tip in the
// air; shade, its colours taken up or down; glowK, how much of glow shows)
// A branch comes from a tree's crown standing as it grew there: flat, it's turned (about x, then z, in twelfths of a half
// turn) to the way it lies lowest, so it lies on the ground instead of standing up out of it
function layFlat(geo) {
  const p = geo.attributes.position, v = new THREE.Vector3(), e = new THREE.Euler(), q = new THREE.Quaternion(), step = Math.max(1, Math.floor(p.count / 1500)); let best = [Infinity, 0, 0];
  for (let a = 0; a < 12; a++) for (let c = 0; c < 12; c++) {
    q.setFromEuler(e.set(a * Math.PI / 12, 0, c * Math.PI / 12)); let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < p.count; i += step) { const y = v.fromBufferAttribute(p, i).applyQuaternion(q).y; lo = Math.min(lo, y); hi = Math.max(hi, y); }
    if (hi - lo < best[0]) best = [hi - lo, a, c];
  }
  geo.applyQuaternion(q.setFromEuler(e.set(best[1] * Math.PI / 12, 0, best[2] * Math.PI / 12)));
}
const PACKED = {
  stone: [['pStone'], [0.42, 0.2], { stone: true }],
  branch: [['pBranch', 'pBranch1', 'pBranch2', 'pBranch3', 'pBranch4'], [1.3, 0.25], { flat: true }],
  lightstone: [['pLight0', 'pLight1'], [0.34, 0.24], { bright: 4, color: 0xe8e2d0, emissive: 0x5a5a48, emissiveIntensity: 0.3, roughness: 0.5, stone: true }],
  dandelion: [['pDandelion0', 'pDandelion1'], [0.42, 0.36]],
  moonflower: [['pMoon0', 'pMoon1'], [0.5, 0.6], { petals: 0xcfe0ff, glow: 0x6080c0 }],
  feather: [['pFeather'], [0.36, 0.02], { lift: 0.12, double: true, shade: 1.15, glow: 0xfff4dc, glowK: 0.35 }],
  bones: [['pBones', 'pBones1', 'pBones2'], [0.8, 0.15]],
  bush: [['pBush', 'pBush1', 'pBush2', 'pBush3', 'pBush4', 'pBush5', 'pBush6'], [0.85, 0.55]],
  drop: [['pSack'], [0.42, 0.34]],
};
const isCard = (m) => m.material.name.startsWith('tex:') || !!m.material.map;   // (a shared atlas named on it, or a leaf texture of its own)
function packedLook(gl, [W, H], o = {}) {
  let card = null; gl.scene.traverse((m) => { if (m.isMesh && isCard(m)) card ||= m.material; });
  const solid = bake(gl.scene, true, (m) => !isCard(m)), cards = card ? bake(gl.scene, false, (m) => m.material === card) : null;
  const n0 = solid.attributes.position.count, n1 = cards ? cards.attributes.position.count : 0, geo = new THREE.BufferGeometry();
  for (const [k, size] of [['position', 3], ['normal', 3]]) { const a = new Float32Array((n0 + n1) * size); a.set(solid.attributes[k].array); if (cards) a.set(cards.attributes[k].array, n0 * size); geo.setAttribute(k, new THREE.BufferAttribute(a, size)); }
  const col = new Float32Array((n0 + n1) * 3).fill(1), uv = new Float32Array((n0 + n1) * 2), green = new THREE.Color(), pet = o.petals !== undefined && new THREE.Color(o.petals);
  col.set(solid.attributes.color.array); if (cards) uv.set(cards.attributes.uv.array, n0 * 2);
  for (let i = 0; i < n0; i++) { const j = i * 3; green.fromArray(col, j);   // (a touch darker: the packs' palettes come out pale in our light)
    if (pet && !(green.g > green.r * 1.05 && green.g > green.b)) { const l = 0.45 + (green.r + green.g + green.b) / 3; green.copy(pet).multiplyScalar(Math.min(l, 1.1)); }
    green.multiplyScalar(0.82 * (o.bright ?? o.shade ?? 1)).toArray(col, j); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (n1) { if (n0) geo.addGroup(0, n0, 0); geo.addGroup(n0, n1, 1); }
  if (o.flat) layFlat(geo);
  // about the same size whatever the model's own, standing on the ground and centred
  geo.computeBoundingBox(); let b = geo.boundingBox; const s = (W + H) / (Math.max(b.max.x - b.min.x, b.max.z - b.min.z) + b.max.y - b.min.y); geo.scale(s, s, s);
  geo.computeBoundingBox(); b = geo.boundingBox; geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  if (o.lift) { const sx = b.max.x - b.min.x, sz = b.max.z - b.min.z; if (sx > sz) geo.rotateZ(Math.atan2(o.lift, sx)); else geo.rotateX(-Math.atan2(o.lift, sz)); geo.computeBoundingBox(); geo.translate(0, 0.01 - geo.boundingBox.min.y, 0); }
  geo.computeBoundingSphere();
  const base = o.bright ? vc({ color: o.color, emissive: o.emissive, emissiveIntensity: o.emissiveIntensity, roughness: o.roughness }) : vc({ flatShading: false, roughness: 0.9 });
  if (o.double) base.side = THREE.DoubleSide;
  if (o.stone) { base.flatShading = false; stony(base, { edges: true }); rockEdges(geo); }   // (in the island's stone, rock.js: its faces' edges marked)
  if (o.glow !== undefined) {   // (the moonflower: its pale petals light up, plainest at night; the feather a little, so it shows in shade)
    base.emissive.setHex(o.glow); base.emissiveIntensity = o.glowK ?? 0.9;
    base.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor.rgb;'); };
  }
  if (!n1) return { geo, mat: base };
  const cm = new THREE.MeshStandardMaterial({ map: card.map, vertexColors: true, color: 0xa3ad92, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85, alphaToCoverage: true });
  return { geo, mat: [base, cm] };
}
function dressPacked(pk) {
  for (const [k, [files, fit, o]] of Object.entries(PACKED)) Promise.all(files.map((f) => loadPack(f).then((gl) => packedLook(gl, fit, o)))).then((looks) => {
    for (const m of pk.meshes[k]) { pk.scene.remove(m); m.geometry.dispose(); }
    pk.meshes[k] = looks.map(({ geo, mat }) => pk.instanced(geo, mat)); pk.dirty = true;
  }).catch(() => {});
}
// ---- glints: what's small and worth finding catches the light, so it shows from afar. All of them are one set of points,
// rebuilt with the instances: per kind, sparkles (a soft gleam that swells and goes now and then, each at its own moment), whether it
// has a halo (a soft light that slowly breathes), motes (small lights rising out of it in a slow turn, as fireflies do: the
// user, 22 Dec, "work a little bit the light of the feathers… a very old texture"), how strong, and whether it's cold (bluish) rather than warm. The feather
// gets the most; lightstone a faint sparkle, the moonflower a faint halo.
const GLINT = { feather: { n: 1, halo: true, motes: 7, k: 1 }, lightstone: { n: 1, k: 0.5 }, moonflower: { n: 0, halo: true, motes: 3, k: 0.45, cold: true } }, GLINT_MAX = 2048;
function glintLayer() {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(GLINT_MAX * 3), 3)); geo.setAttribute('aDat', new THREE.BufferAttribute(new Float32Array(GLINT_MAX * 4), 4));   // seed, halo, strength, cold
  geo.setDrawRange(0, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: windUniform, uSunCol: LIGHT_U.uSunCol, uPx: { value: 600 } },   // (the time held still in screenshot tests, as the wind is)
    vertexShader: `uniform float uTime, uPx; uniform vec3 uSunCol; attribute vec4 aDat; varying float vA, vHalo; varying vec3 vCol;
      void main() {
        // (halo 2: a mote, turning slowly about it as it rises, and gone at the top; each its own pace, height and side)
        vec3 P = position; float mote = step(1.5, aDat.y), rise = fract(uTime * (0.1 + 0.07 * fract(aDat.x * 7.3)) + aDat.x * 5.7);
        if (mote > 0.5) { float a = aDat.x * 40.0 + rise * 3.4, r = (0.1 + 0.26 * fract(aDat.x * 11.7)) * (0.6 + 0.7 * rise); P += vec3(cos(a) * r, rise * (0.6 + 0.7 * fract(aDat.x * 3.1)), sin(a) * r); }
        vec4 mv = modelViewMatrix * vec4(P, 1.0); float d = -mv.z, halo = aDat.y, seed = aDat.x;
        if (d < 1.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; return; }   // (behind the camera or at its lens: none)
        // a sparkle flashes briefly, at its own pace; a halo breathes
        float tw = mote > 0.5 ? sin(3.1416 * rise) * (0.75 + 0.25 * sin(uTime * 3.0 + seed * 50.0)) : halo > 0.5 ? 0.65 + 0.35 * sin(uTime * 1.7 + seed * 6.283) : 0.25 + 0.75 * pow(max(0.0, sin(uTime * (1.3 + seed) + seed * 37.0)), 6.0);
        // never under a few pixels, so they show 25 m off; gone by the mist; a halo softer close by; stronger in daylight,
        // where they have the bright grass to stand out against, than at night
        gl_PointSize = mote > 0.5 ? clamp(0.17 * uPx / d, 3.0, 40.0) : clamp((halo > 0.5 ? 1.5 : 0.8) * uPx / d, halo > 0.5 ? 12.0 : 8.0, halo > 0.5 ? 170.0 : 80.0);
        vA = tw * aDat.z * mix(0.7, 1.8, clamp(max(uSunCol.r, uSunCol.g), 0.0, 1.0)) * (1.0 - smoothstep(38.0, 58.0, d)) * (halo > 0.5 ? 0.3 + 0.7 * smoothstep(2.0, 10.0, d) : 1.0);
        vHalo = halo; vCol = aDat.w > 0.5 ? vec3(0.7, 0.82, 1.0) : vec3(1.0, 0.93, 0.74);
        mv.xyz *= (d - clamp(d * 0.12, 0.4, 2.2)) / d;   // (drawn a little nearer, so the grass just in front doesn't hide it)
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying float vA, vHalo; varying vec3 vCol;
      void main() {
        vec2 c = gl_PointCoord * 2.0 - 1.0; float r2 = dot(c, c);
        float e = max(0.0, 1.0 - sqrt(r2)), a;
        if (vHalo > 1.5) a = 1.6 * exp(-r2 * 16.0) + 0.3 * e * e;   // (a mote: a bright heart in a soft glow)
        else if (vHalo > 0.5) a = exp(-r2 * 9.0) * 0.32 + 0.16 * e * e * e;   // (the halo: a warm heart, then a wide faint glow that ends nowhere)
        else { vec2 q = abs(c); a = 1.3 * exp(-r2 * 40.0) + (exp(-q.y * 34.0 - q.x * 4.5) + 0.7 * exp(-q.x * 34.0 - q.y * 4.5)) * 0.8 * e; }   // (bright enough at the core for a touch of bloom in daylight)
        a *= vA; if (a < 0.004) discard;
        gl_FragColor = vec4(vCol, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat), v = new THREE.Vector2(); pts.frustumCulled = false; pts.renderOrder = 2;
  // the size in pixels of a metre at a metre's distance, for whatever resolution the frame is drawn at
  pts.onBeforeRender = (r, sc, cam) => { mat.uniforms.uPx.value = r.getDrawingBufferSize(v).y * 0.5 * cam.projectionMatrix.elements[5]; };
  return pts;
}
export class Pickups {
  constructor(scene, pool) {
    this.scene = scene; this.pool = pool; this.cells = new Map(); this.taken = new Map();   // id → day taken
    this.drops = [];                                                     // { id, item, n, x, y, z, extra }
    this.meshes = {}; this.dirty = true; this.day = 1; this.seq = 0;
    for (const [k, K] of Object.entries(KINDS)) { const { geo, mat } = K.model(); this.meshes[k] = [this.instanced(geo, mat)]; }   // (kind → one mesh per look)
    dressPacked(this);
    this.glint = glintLayer(); scene.add(this.glint);
    this.visible = []; onCutsChanged.add(() => { this.dirty = true; });
    // a patch of bare earth and pebbles under each one, tilted to the slope
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(112,92,64,0.95)'); gr.addColorStop(0.55, 'rgba(104,86,58,0.75)'); gr.addColorStop(1, 'rgba(96,80,54,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    const r = seeded(5);
    for (let i = 0; i < 70; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 44, v = 120 + r() * 70; x.fillStyle = `rgba(${v},${v * 0.95},${v * 0.85},${0.5 + r() * 0.4})`; x.beginPath(); x.ellipse(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 1 + r() * 2.5, 1 + r() * 2, r() * 3, 0, 7); x.fill(); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    this.patch = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 2048);
    this.patch.count = 0; this.patch.receiveShadow = true; this.patch.frustumCulled = false; this.patch.renderOrder = -1; scene.add(this.patch);
  }
  instanced(geo, mat) { for (const mt of [].concat(mat)) pixelate(mt, 'plant');   // (in texels as the trunks are, render/pixel.js; the stones have their own, rock.js)
    const m = new THREE.InstancedMesh(geo, mat, 1024); m.count = 0; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.userData.nearShadow = true; this.scene.add(m); return m; }   // (their shadows are too small to see in the far shadow map)
  isTaken(id) { const d = this.taken.get(id); return d !== undefined && this.day - d < REGROW_DAYS; }
  update(pos, day) {
    if (day !== this.day) { this.day = day; this.dirty = true; }
    const r = Math.ceil(RANGE / CELL), pcx = Math.floor(pos.x / CELL), pcz = Math.floor(pos.z / CELL), want = new Set();
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const cx = pcx + i, cz = pcz + j, key = cx + ',' + cz; want.add(key);
      if (this.cells.has(key)) continue;
      // laid out by a worker (it needs the cell's trees, too slow for a frame), shown once it arrives
      if (!this.pool) { this.cells.set(key, layoutPickups(cx, cz)); this.dirty = true; continue; }
      const cell = []; this.cells.set(key, cell);
      // (dropped unsent if the cell is out of reach by its turn, as after a teleport; one whose layout failed is forgotten a
      // couple of seconds later and asked for again: pool.js)
      this.pool.post({ type: 'pickups', cx, cz }, PRIORITY.near, () => this.cells.get(key) !== cell).then((m) => { if (this.cells.get(key) === cell) { this.cells.set(key, m.items); this.dirty = true; } },
        (err) => { if (!err?.stale) setTimeout(() => { if (this.cells.get(key) === cell) this.cells.delete(key); }, 2000); });
    }
    for (const key of this.cells.keys()) if (!want.has(key)) { this.cells.delete(key); this.dirty = true; }
    if (!this.dirty) return; this.dirty = false;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), n = {};
    for (const k in this.meshes) n[k] = this.meshes[k].map(() => 0);
    this.visible = [];
    let np = 0, ng = 0; const up = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3(), qq = new THREE.Quaternion(), ss = new THREE.Vector3();
    const put = (kind, p) => {
      // (its look: from where it lies, the same each time)
      const looks = this.meshes[kind], l = looks.length > 1 ? Math.floor(rnd(p.x * 3.7 + 17.3, p.z * 2.9 - 5.1) * looks.length) % looks.length : 0;
      if (n[kind][l] >= 1024) return; const [k, rad] = SHOW[kind];
      e.set(0, p.rot, 0); q.setFromEuler(e); v.set(p.x, p.y, p.z); looks[l].setMatrixAt(n[kind][l]++, m4.compose(v, q, ss.setScalar(k))); this.visible.push(p);
      if (np < 2048) { nrm.set(heightAt(p.x - 0.5, p.z) - heightAt(p.x + 0.5, p.z), 1, heightAt(p.x, p.z - 0.5) - heightAt(p.x, p.z + 0.5)).normalize(); qq.setFromUnitVectors(up, nrm).multiply(q);
        v.set(p.x, p.y + 0.03, p.z); this.patch.setMatrixAt(np++, m4.compose(v, qq, ss.setScalar(rad))); }
      const G = GLINT[kind]; if (G && ng + G.n + (G.motes || 0) + 1 <= GLINT_MAX) {   // (its glints: about it, at heights and moments of their own)
        const gp = this.glint.geometry.attributes.position, gd = this.glint.geometry.attributes.aDat;
        if (G.halo) { gp.setXYZ(ng, p.x, p.y + 0.4, p.z); gd.setXYZW(ng++, rnd(p.x, p.z), 1, G.k, G.cold ? 1 : 0); }
        for (let i = 0; i < (G.motes || 0); i++) { gp.setXYZ(ng, p.x, p.y + 0.05, p.z); gd.setXYZW(ng++, (rnd(p.x * 2.1 - i * 1.9, p.z + i * 4.7) + i) / G.motes, 2, G.k, G.cold ? 1 : 0); }
        for (let i = 0; i < G.n; i++) { const a = rnd(p.z + i * 7.1, p.x) * 6.283, r = 0.1 + 0.3 * rnd(p.x - i * 3.3, p.z + 1.7);
          gp.setXYZ(ng, p.x + Math.cos(a) * r, p.y + 0.25 + 0.5 * rnd(p.x + i, p.z - i * 5.3), p.z + Math.sin(a) * r); gd.setXYZW(ng++, rnd(p.x * 1.3 + i, p.z * 0.7 - i), 0, G.k, G.cold ? 1 : 0); }
      }
    };
    // (natural ones where a building has reshaped the ground stay hidden: pressed down under the boards, or buried; and any
    // under something built, under: build.js covers)
    for (const list of this.cells.values()) for (const p of list) if (!this.isTaken(p.id) && Math.abs(shapeGround(p.y, p.x, p.z) - p.y) < 0.05 && !this.under?.(p.x, p.z, p.y)) put(p.kind, p);
    for (const d of this.drops) put('drop', d);
    // keep the grass short round everything lying about, so it can be found
    const keep = new Set(this.visible.map((p) => 'pk' + p.id));
    for (const k of this.cleared || []) if (!keep.has(k)) clearGrass(k, null);
    for (const p of this.visible) if (!this.cleared?.has('pk' + p.id)) clearGrass('pk' + p.id, { x: p.x, z: p.z, r: SHOW[p.kind][1] * 1.05 });
    this.cleared = keep;
    // (only what is used is sent to the card: the buffers have room for a thousand or two each)
    const send = (a, k) => { if (!k) return; a.clearUpdateRanges(); a.addUpdateRange(0, k * a.itemSize); a.needsUpdate = true; };
    for (const k in this.meshes) this.meshes[k].forEach((m, l) => { m.count = n[k][l]; send(m.instanceMatrix, n[k][l]); });
    this.patch.count = np; send(this.patch.instanceMatrix, np);
    const gg = this.glint.geometry; gg.setDrawRange(0, ng); send(gg.attributes.position, ng); send(gg.attributes.aDat, ng);
  }
  // The nearest thing to pick up within reach of a point
  nearest(p, reach = 2.4) {
    let best = null, bd = reach;
    for (const v of this.visible) { const d = Math.hypot(v.x - p.x, v.z - p.z); if (d < bd && Math.abs(v.y - p.y) < 2.5) { bd = d; best = v; } }
    return best;
  }
  // Take it: returns [itemId, count]
  take(v) {
    this.dirty = true;
    if (v.kind === 'drop') { this.drops.splice(this.drops.indexOf(v), 1); return [v.item, v.n, v.extra]; }
    this.taken.set(v.id, this.day); const K = KINDS[v.kind]; return [K.item, K.n[0] + Math.floor(rnd(v.x, v.z) * (K.n[1] - K.n[0] + 1))];
  }
  // fromY: the height it falls from (the player, a creature, a chest), so it lands on a floor rather than the ground below it
  drop(item, n, x, z, extra, fromY) { const y = this.landAt ? this.landAt(x, z, fromY) : Math.max(heightAt(x, z), -1.2); const d = { id: 'd' + this.seq++, kind: 'drop', item, n, x, y, z, rot: Math.random() * 6.28, extra }; this.drops.push(d); this.dirty = true; return d; }
  // (what was taken more than REGROW_DAYS ago has grown back: not kept, or a save held every stone ever picked up)
  toJSON() { return { taken: [...this.taken].filter(([, d]) => this.day - d < REGROW_DAYS), drops: this.drops }; }
  load(o) { this.taken = new Map(o.taken); this.drops = o.drops || []; this.dirty = true; }
}
