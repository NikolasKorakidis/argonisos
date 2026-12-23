// The pieces you build, drawn in batches (review, Dec: each piece was some three draws and its shadows, so a base of 216
// pieces took the scene from 622 draws to 1220). Every part of every piece that stands still is an instance in the batch
// of its cell (CELL m square), its model and its material (one batch for each depth priority the piece's kind and turn
// give it, build.js depthRank); its support tint, and the red flash of what would fall, are a colour of its own added to
// its glow (aTint), so the tint changes nothing but a few numbers. The piece keeps its own meshes for aiming at it, drawn by
// no camera (PIECE_LAYER) and out of the world's walk (build.js dress).
import * as THREE from 'three';
import { wetLike } from '../world/wetness.js';
import { pixelLike } from '../render/pixel.js';

// (the layer a batched piece's own meshes are on: no camera's; a raycast at them must take it, as aiming does)
export const PIECE_LAYER = 30;
const FLAT = {}, _v = new THREE.Vector3(), _s = new THREE.Sphere();   // (FLAT: the plain materials of the merged casters, by side)
const CELL = 32, START = 8, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
const mats = new Map();   // source material uuid | depth priority → the batches' material
// The batches' copy of a piece's material: wet and in texels as the piece's own copy was (wetLike, pixelLike), its depth
// priority, no glow of its own, and the instance's tint added to it (a program of its own for each kind, shared by all)
function batchMat(src, depth, n) {
  const k = src.uuid + '|' + n; let m = mats.get(k); if (m) return m;
  m = pixelLike(wetLike(src.clone(), src), src); Object.assign(m, depth); if (m.emissive) { m.emissive.setHex(0); m.emissiveIntensity = 1; }
  const base = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    base?.call(m, sh, r);
    sh.vertexShader = 'attribute vec3 aTint;\nvarying vec3 vTint;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vTint = aTint;');
    sh.fragmentShader = 'varying vec3 vTint;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vTint;');
  };
  m.customProgramCacheKey = () => key.call(m) + '|pieceTint';
  mats.set(k, m); return m;
}
// One batch: an InstancedMesh over the model's own buffers, with the tints, grown as it fills
class Batch {
  constructor(scene, geo, mat) { this.scene = scene; this.geo = geo; this.mat = mat; this.items = []; this.mesh = null; this.grow(START); }
  grow(cap) {
    const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(this.geo.attributes)) g.setAttribute(k, a); if (this.geo.index) g.setIndex(this.geo.index);
    g.boundingBox = this.geo.boundingBox; g.boundingSphere = this.geo.boundingSphere; if (!g.boundingSphere) g.computeBoundingSphere();
    const tint = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); tint.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aTint', tint);
    const m = new THREE.InstancedMesh(g, this.mat, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = m.receiveShadow = true; m.userData.built = true; m.count = this.items.length;
    const old = this.mesh; if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); tint.array.set(old.geometry.attributes.aTint.array); this.scene.remove(old); old.geometry.dispose(); old.dispose(); }
    this.mesh = m; this.cap = cap; this.scene.add(m);
  }
  add(slot, matrix) { if (this.items.length === this.cap) this.grow(this.cap * 2); slot.i = this.items.length; this.items.push(slot); this.mesh.count = this.items.length; this.mesh.setMatrixAt(slot.i, matrix); this.changed(true); }
  // (the last instance moved into the one let go)
  remove(slot) {
    const i = slot.i, last = this.items.pop(), m = this.mesh, t = m.geometry.attributes.aTint.array;
    if (last !== slot) { this.items[i] = last; last.i = i; m.getMatrixAt(this.items.length, _m); m.setMatrixAt(i, _m); t.copyWithin(i * 3, this.items.length * 3, this.items.length * 3 + 3); }
    m.count = this.items.length; this.changed(true);
  }
  tint(slot, r, g, b) { const t = this.mesh.geometry.attributes.aTint; t.array[slot.i * 3] = r; t.array[slot.i * 3 + 1] = g; t.array[slot.i * 3 + 2] = b; t.needsUpdate = true; }
  changed(moved) { const m = this.mesh; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aTint.needsUpdate = true; if (moved) m.computeBoundingSphere(); }
}
export class Batches {
  constructor(scene) { this.scene = scene; this.map = new Map(); this.v = 0; }   // (v: counts every change of what stands, for the shelter maps: wetness.js)
  // a piece's parts into their batches ({ geo, mat } each, as def.build() gives them), at its place (its inner frame:
  // matrix); depth, n: its depth priority (build.js depthRank)
  add(p, parts, depth, n, matrix) {
    this.remove(p); this.v++; const cell = Math.floor(p.pos.x / CELL) + ',' + Math.floor(p.pos.z / CELL); p.slots = [];
    for (const { geo, mat } of parts) {
      const k = cell + '|' + geo.uuid + '|' + mat.uuid + '|' + n; let b = this.map.get(k);
      if (!b) { b = new Batch(this.scene, geo, batchMat(mat, depth, n)); this.map.set(k, b); }
      const slot = { b, i: -1, p }; b.add(slot, matrix); p.slots.push(slot);
    }
  }
  remove(p) { if (p.slots) this.v++; for (const s of p.slots || []) { s.b.remove(s); if (!s.b.items.length) { this.scene.remove(s.b.mesh); s.b.mesh.geometry.dispose(); s.b.mesh.dispose(); for (const [k, v] of this.map) if (v === s.b) this.map.delete(k); } } p.slots = null; }
  // its place again (a roof panel lifted proud of the one under it: build.js lift)
  move(p, matrix) { if (p.slots) this.v++; for (const s of p.slots || []) { s.b.mesh.setMatrixAt(s.i, matrix); s.b.changed(true); } }
  // its glow: a colour (hex, as a material's emissive takes it) at a strength
  tint(p, hex, k) { _c.setHex(hex).multiplyScalar(k); for (const s of p.slots || []) s.b.tint(s, _c.r, _c.g, _c.b); }
  get meshes() { return [...this.map.values()].map((b) => b.mesh); }
  // What stands still within R metres of a fire, as one mesh for each side its materials draw (and the batches of cut-out
  // ones, which need their pictures, as they are): the fire's shadow has six faces, each drew every batch its light could
  // reach, and by a fire in a big base that was some twelve hundred draws every other frame. Made again only when the
  // fire is another or something was built, moved or taken down (render/lights.js listCasters asks)
  casters(at, R) {
    const F = this.fire ||= { v: -1, at: new THREE.Vector3(1e9, 0, 0), R: 0, list: [] };
    if (F.v === this.v && F.R === R && F.at.distanceToSquared(at) < 0.01) return F.list;
    F.v = this.v; F.R = R; F.at.copy(at); for (const m of F.list) if (m.userData.merged) m.geometry.dispose(); F.list = [];
    const sides = new Map();
    for (const b of this.map.values()) {
      const a = b.mesh.instanceMatrix.array, geo = b.geo, r = b.mesh.geometry.boundingSphere, look = b.mat.side + '|' + b.mat.shadowSide; let own = false;
      for (let i = 0; i < b.items.length; i++) {
        _m.fromArray(a, i * 16); if (_s.copy(r).applyMatrix4(_m).center.distanceTo(at) > R + _s.radius) continue;
        if (b.mat.alphaTest > 0) { own = true; break; }
        let l = sides.get(look); if (!l) { sides.set(look, l = { v: 0, i: 0, of: [] }); FLAT[look] ||= new THREE.MeshBasicMaterial({ side: b.mat.side, shadowSide: b.mat.shadowSide }); } l.of.push(geo, _m.clone()); l.v += geo.attributes.position.count; l.i += geo.index ? geo.index.count : geo.attributes.position.count;
      }
      if (own) F.list.push(b.mesh);
    }
    for (const [look, l] of sides) {
      const pos = new Float32Array(l.v * 3), idx = new Uint32Array(l.i); let v = 0, n = 0;
      for (let k = 0; k < l.of.length; k += 2) { const P = l.of[k].attributes.position, I = l.of[k].index, m = l.of[k + 1], count = I ? I.count : P.count;
        for (let i = 0; i < count; i++) idx[n++] = v + (I ? I.getX(i) : i);
        for (let i = 0; i < P.count; i++, v++) _v.fromBufferAttribute(P, i).applyMatrix4(m).toArray(pos, v * 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.boundingSphere = new THREE.Sphere(at.clone(), R * 4);
      const q = new THREE.Mesh(g, FLAT[look]); q.castShadow = true; q.layers.enableAll(); q.userData.merged = true; F.list.push(q);
    }
    return F.list;
  }
}
// The matrix of a piece's inner frame (where its parts are drawn): its place and turn, and its inner group's lift and
// stretch
const _n = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1), NONE = new THREE.Quaternion();
export const pieceMatrix = (p, out = new THREE.Matrix4()) => out.compose(p.pos, _q.setFromAxisAngle(UP, p.rot), ONE).multiply(_n.compose(p.inner.position, NONE, p.inner.scale));
// The batches of these pieces made out of sight, for their shaders to be ready before the first is built (main.js warmLater)
export function pieceStandIns(defs) {
  const o = new THREE.Group(), b = new Batches(o); let y = 0;
  for (const def of defs) b.add({ pos: new THREE.Vector3(0, y++, 0) }, def.build(), {}, 0, new THREE.Matrix4()); return o;
}
