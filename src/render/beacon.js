// A light that says "here" (the offering stand while its boss's head is carried, and what a boss leaves on the ground: the
// player, 19 Dec, "the same effect we have on the altars, so that people can understand that they need to loot it"): a shaft
// of gold with veils of light rising in it (shaft.js), high enough to stand over a temple's roof from across the meadow; where
// it stands a pool of light on the ground itself, slow rays turning in it (groundlight.js, in place of a thin circle that kept
// widening: the user, 22 Dec, "super cheap"); and motes drawn in along the ground and up. Drawn over the air (render/over.js),
// and gone where the storm wall stands between it and the eye.
import * as THREE from 'three';
import { over } from './core.js';
import { shaft } from './shaft.js';
import { groundLight } from './groundlight.js';
import { rr, spawn } from './emit.js';
import { behindWall } from '../world/stormwall.js';

const WIDE = 1.5, HIGH = 46, POOL = 4.6, MOTES = 16, _p = new THREE.Vector3(), _v = new THREE.Vector3();   // (POOL: how wide the light on the ground is, m; MOTES a second)
// made at p, its foot in the world, turned rot; unseen until its visible is set. lift: how far up its motes start (over a
// stand's tray, or from the ground); foot: where the shaft starts
export function beacon(p, rot = 0, { lift = 1.8, foot = 1.6 } = {}) {
  const b = new THREE.Group(); b.position.copy(p); b.rotation.y = rot; b.visible = false; over.add(b);
  const col = shaft({ wide: WIDE, high: HIGH, soft: 1.4, col: [1, 0.66, 0.2], hot: [1, 0.94, 0.76] }), pool = groundLight('pool', 0xffc258).show('pool', p, POOL); pool.when = () => b.visible;
  b.add(col); col.position.y = foot;
  b.userData = { col, pool, lift, k: 1, clear: 1, last: 0 }; return b;
}
// per frame while it shows: t its clock (seconds), cam the camera's position; b.userData.k how strong it is (0..1)
export function moveBeacon(b, t, cam) {
  const U = b.userData, { col, pool } = U, dt = Math.min(0.1, Math.max(0, t - U.last)), at = b.position; U.last = t; if (cam) U.clear = 1 - behindWall(cam, at); const K = U.k * U.clear;
  col.visible = K > 0.01; if (cam) { col.rotation.y = Math.atan2(cam.x - at.x, cam.z - at.z) - b.rotation.y; col.scale.x = Math.min(3, Math.max(1, Math.hypot(cam.x - at.x, cam.z - at.z) / 45)); } col.U.uT.value = t; col.U.uK.value = K * 0.6;   // (wider from afar, so it reads across the meadows)
  pool.move(at, POOL); pool.set(POOL, 0, K);
  if (cam && K > 0.05 && cam.distanceToSquared(at) < 90 * 90 && Math.random() < dt * MOTES) {   // (the motes: in along the ground from round it, or up the shaft)
    const a = Math.random() * 6.283, low = Math.random() < 0.45, r = low ? rr(1.6, 3.6) : rr(0.15, 0.6), s = low ? r / 2.4 : 0.1;
    spawn(_p.set(at.x + Math.cos(a) * r, at.y + (low ? rr(0.1, 0.35) : U.lift + rr(0, 0.8)), at.z + Math.sin(a) * r), _v.set(-Math.cos(a) * s - Math.sin(a) * s * 0.7, low ? 0.25 : rr(1, 2.4), -Math.sin(a) * s + Math.cos(a) * s * 0.7), { life: rr(1.8, 3.2), size: rr(0.04, 0.09), col: Math.random() < 0.7 ? 0xffca66 : 0xfff2cc, k: 2.6 * K, glow: true, flick: 0.4, turb: 0.2, near: true, fade: 0.2 }); }
}
