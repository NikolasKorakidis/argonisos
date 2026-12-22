// The shake of the view, in a file of its own: the lightning shakes it and the effects flash with the lightning, so
// neither can take it from the other without going round in a circle. (fx.js hands all of it on to everyone else.)
import * as THREE from 'three';

// ---- The camera's shake (tester, 14 Nov: "like Valheim"; the player, 29 Nov: "a lot more shaking", Patch 29). Two kinds,
// both moving the camera a little after it has been placed (player.js), so nothing carries over into the next frame's
// follow and the view never drifts or wobbles:
// - punch(k, dir): an impact, a blow landing or taken. A quick kick that peaks within PUNCH_T0 and is gone by about a
//   quarter of a second, nodding the view along the blow (dir, across the ground) and jolting the camera that way, with a
//   short rattle over it. k from 0 to 1 for the everyday ones, more for a giant's (to 1.5). The ladder (combat.js,
//   harvest.js): a twig 0.15; your weapon in a beast 0.3 to 0.6 by its heft and the damage; an axe in a trunk 0.35 to
//   0.55; a beast's blow taken 0.45 to 0.9 by how much it hurt (a guard that held it 0.3 to 0.45, a parry 0.65); a pickaxe
//   on rock 0.75 to 0.85, the hardest of them (Valheim's pick on stone); a tree crashing down beside you 0.6, a boss's
//   blow 1 and over.
// - addShake(k): a rumble that dies away over a second or so (a boss's slam, thunder, the storm wall's buffeting).
// SHAKE.k is the setting (On 1, Reduced 0.35, Off 0: settings.js); every shake goes through it. CAP is the most the view
// may turn on any axis however many come at once (radians: 11°), CAP_P the furthest the camera may be jolted (m), so a
// slam, a roar and a blow landing together never throw the view about. The shake runs on real time (timeK's raw), so it
// plays out whole through a hit-stop or a boss's slow motion.
export const SHAKE = { k: 1 };
export const shake = { k: 0, kicks: [], n: 0, last: 0, log: [], turn: 0, peak: 0, jolt: 0 };   // (n, last, log: how many punches so far, the last one's strength and the last few's; turn, jolt: this frame's; peak: the largest turn since the tests last set it to 0)
const PUNCH_T0 = 0.03, PUNCH_END = 0.3, PUNCH_A = 0.1, PUNCH_P = 0.09, RUMBLE_A = 0.03, RUMBLE_P = 0.04, CAP = 0.19, CAP_P = 0.2;   // (seconds; radians at full strength: 5.7° and 1.7°; metres)
export function addShake(k) { shake.k = Math.min(1, shake.k + k); }
// a rumble held at k for as long as it's asked for each frame (the ground shaking as a boss comes)
export function rumble(k) { shake.k = Math.max(shake.k, Math.min(1, k)); }
export function punch(k, dir) {
  k = Math.min(1.5, k); if (!(k > 0)) return; shake.n++; shake.last = k; shake.log.push(k); if (shake.log.length > 8) shake.log.shift();
  if (shake.kicks.length > 6) shake.kicks.shift();
  const l = dir ? Math.hypot(dir.x, dir.z) : 0;
  shake.kicks.push({ k, t: 0, dx: l ? dir.x / l : 0, dz: l ? dir.z / l : 0, side: Math.random() < 0.5 ? -1 : 1, ph: Math.random() * 6.283 });
}
const _f = new THREE.Vector3(), _j = new THREE.Vector3();
function applyShake(dt, camera) {
  let pitch = 0, yaw = 0, roll = 0; _j.set(0, 0, 0);
  if (shake.kicks.length) camera.getWorldDirection(_f);
  const fx = _f.x, fz = _f.z, fl = Math.hypot(fx, fz) || 1;
  for (let i = shake.kicks.length - 1; i >= 0; i--) {
    const q = shake.kicks[i]; q.t += dt; if (q.t > PUNCH_END) { shake.kicks.splice(i, 1); continue; }
    const u = q.t / PUNCH_T0, env = u * Math.exp(1 - u), rattle = Math.sin(q.t * 65 + q.ph) * Math.exp(-q.t * 18), A = q.k * PUNCH_A, J = q.k * PUNCH_P;
    // (a blow going away from the camera nods the view down, one coming at it throws it up, one across it turns it; always
    // a little roll; and the camera itself jolted the way the blow goes, bouncing on the rattle)
    const aim = q.dx || q.dz, along = aim ? (q.dx * fx + q.dz * fz) / fl : 1, across = aim ? (q.dx * -fz + q.dz * fx) / fl : 0;
    pitch -= A * (0.6 * along * env + 0.35 * rattle); yaw -= A * (0.5 * across * env + 0.2 * q.side * rattle); roll += A * q.side * (0.3 * env + 0.25 * rattle);
    _j.x += J * (aim ? q.dx : fx / fl) * env * 0.7; _j.z += J * (aim ? q.dz : fz / fl) * env * 0.7; _j.y -= J * (0.3 * env + 0.4 * rattle);
  }
  if (shake.k > 0.001) {
    const t = performance.now() / 1000, k2 = shake.k * shake.k, a = k2 * RUMBLE_A, p = k2 * RUMBLE_P;
    pitch += a * (Math.sin(t * 37) * 0.6 + Math.sin(t * 61 + 1.3) * 0.4); yaw += a * (Math.sin(t * 43 + 2.1) * 0.6 + Math.sin(t * 71 + 0.4) * 0.4); roll += a * 0.5 * Math.sin(t * 29 + 4);
    _j.x += p * Math.sin(t * 53 + 0.7); _j.y += p * Math.sin(t * 47 + 2.6); _j.z += p * Math.sin(t * 59 + 5.1);
    shake.k = Math.max(0, shake.k - dt * 2.5);
  }
  const k = SHAKE.k, cap = (a) => Math.max(-CAP, Math.min(CAP, a * k)); shake.turn = shake.jolt = 0; if (!k || !(pitch || yaw || roll)) return;
  shake.turn = Math.max(Math.abs(cap(yaw)), Math.abs(cap(pitch)), Math.abs(cap(roll))); shake.peak = Math.max(shake.peak, shake.turn);   // (the largest turn this frame, for the tests)
  const jl = _j.length() * k; if (jl > 1e-5) { camera.position.addScaledVector(_j, Math.min(k, CAP_P / (jl / k))); shake.jolt = Math.min(jl, CAP_P); }
  camera.rotateY(cap(yaw)); camera.rotateX(cap(pitch)); camera.rotateZ(cap(roll));
}
export const shakeStep = applyShake;   // (for the tests: a shake stepped by hand, on a camera of their own)
