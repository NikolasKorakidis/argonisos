// A light that says "here" (the offering stand while its boss's head is carried, and what a boss leaves on the ground: the
// player, 19 Dec, "the same effect we have on the altars, so that people can understand that they need to loot it"): a soft
// column of gold, high enough to stand over a temple's roof from across the meadow (a strip turned to face the camera), a
// ring pulsing out over the ground round its foot, and sparks drifting up. Drawn over the air (render/over.js), and gone
// where the storm wall stands between it and the eye.
import * as THREE from 'three';
import { over } from './core.js';
import { airy } from './over.js';
import { behindWall } from '../world/stormwall.js';

const beamTex = (() => { const W = 32, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const up = 1 - y / H, a = Math.exp(-((x / (W - 1) - 0.5) ** 2) / 0.045) * (up < 0.14 ? 0.35 + 0.65 * (up / 0.14) : Math.pow((1 - up) / 0.86, 1.3)) * Math.min(1, up / 0.02), i = (y * W + x) * 4; im.data.set([255, 236, 170, Math.round(a * 255)], i); }   // (gentler at its foot, brightest a few metres up)
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const glow = (o) => ({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true, fog: false, ...o });   // (one pass: added light needs no order)
const SPARKS = 40;
// made at p, its foot in the world, turned rot; unseen until its visible is set. lift: how far up its sparks start (over a
// stand's tray, or from the ground)
export function beacon(p, rot = 0, { lift = 1.8, foot = 1.6 } = {}) {
  const b = new THREE.Group(); b.position.copy(p); b.rotation.y = rot; b.visible = false; over.add(b);
  const col = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 34, 1, 8).translate(0, 17 + foot, 0), airy(new THREE.MeshBasicMaterial(glow({ map: beamTex, color: 0xfff0b8 }))));
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(10, 34, 1, 8).translate(0, 17 + foot, -0.05), airy(new THREE.MeshBasicMaterial(glow({ map: beamTex, color: 0xffd860 })))); col.add(halo);   // (and a wide, faint halo)
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.88, 1.0, 48).rotateX(-Math.PI / 2).translate(0, 0.06, 0), airy(new THREE.MeshBasicMaterial(glow({ color: 0xffc860 }))));
  const sp = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3)), airy(new THREE.PointsMaterial(glow({ color: 0xffe9a0, size: 0.16, side: THREE.FrontSide }))));
  for (const o of [col, halo, ring, sp]) { o.frustumCulled = false; o.renderOrder = 5; } b.add(col, ring, sp);
  b.userData = { col, halo, ring, sp, lift, k: 1, clear: 1 }; return b;
}
// per frame while it shows: t its clock (seconds), cam the camera's position; b.userData.k how strong it is (0..1)
export function moveBeacon(b, t, cam) {
  const U = b.userData, { col, halo, ring, sp } = U, k = (t * 0.55) % 1; if (cam) U.clear = 1 - behindWall(cam, b.position); const K = U.k * U.clear;
  ring.scale.setScalar(1 + k * 1.8); ring.material.opacity = (1 - k) * 0.85 * K;
  if (cam) col.rotation.y = Math.atan2(cam.x - b.position.x, cam.z - b.position.z) - b.rotation.y; col.material.opacity = (0.75 + 0.2 * Math.sin(t * 2.4)) * K; halo.material.opacity = 0.22 * K; sp.material.opacity = K;
  const p = sp.geometry.attributes.position; for (let i = 0; i < SPARKS; i++) { const f = (t * 0.22 + i / SPARKS) % 1, a = i * 2.4 + t * (0.6 + (i % 3) * 0.2), r = 0.25 + 0.45 * Math.sin(i * 1.7 + f * 3); p.setXYZ(i, Math.cos(a) * r, U.lift + f * 6, Math.sin(a) * r); }
  p.needsUpdate = true;
}
