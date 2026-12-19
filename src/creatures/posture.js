// The Minotaur brought to his knees (trial.js: turned to stone at half his health, game/stone.js, and his end). He has no
// clip of it, so the pose is made here, laid over whatever his clip is doing after the feet have put every bone back to
// it (models.js feet): his hips come down over his knee, that thigh and shin folded under him, the other foot planted in
// front (or folded too), his back and his head bowed; and from his knees he may topple, the whole of him turning about
// them until he lies on his face, his arms thrown out before him.
//   k: how far into it he is (0 standing as his clip has him, 1 down); both: the planted foot folded under him too (0..1)
//   bow, head: how far his back and his head are bent forward (radians); topple: how far he has fallen about his knees
//   arms: how far his arms are raised before him; knee: 1, the knee that goes down on his left
// Distances are his own (metres at his bones' lengths), so it fits whatever size he is drawn at.
import * as THREE from 'three';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const _q = Q(), _pq = Q(), _bq = Q(), _oq = Q(), _cur = V(), _dir = V(), _a = V(), _b = V(), _h = V(), _m = V(), _side = V(), UNIT = new THREE.Quaternion();
export const newPosture = () => ({ k: 0, both: 0, bow: 0, head: 0, topple: 0, arms: 0, sway: 0, on: false });
// turn a bone by a rotation in the world (premultiplied), k of the way
function turn(bone, q, k = 1) {
  if (k < 1) q.slerpQuaternions(UNIT, q.clone(), k); bone.parent.getWorldQuaternion(_pq); bone.getWorldQuaternion(_bq);
  bone.quaternion.copy(_pq.invert().multiply(q.multiply(_bq))); bone.updateMatrixWorld(true);
}
const about = (bone, ang, k) => { if (bone && ang) turn(bone, _q.setFromAxisAngle(_side, ang), k); };
// point a bone (its child's place from its own) along a direction in the world, k of the way
function aim(bone, child, dir, k) { bone.getWorldPosition(_a); child.getWorldPosition(_b); turn(bone, _q.setFromUnitVectors(_cur.subVectors(_b, _a).normalize(), dir), k); }

export function applyPosture(body, P) {
  const B = body.bones, root = body.obj.children[0]; if (!B?.Hips || !root) return;
  if (P.k < 0.002 && P.topple < 0.002) { if (P.on) { P.on = false; root.position.set(0, root.position.y, 0); root.rotation.set(0, 0, 0); body.obj.updateMatrixWorld(true); } return; }
  P.on = true; const k = P.k, th = P.topple + P.sway; body.obj.getWorldQuaternion(_oq); _side.set(1, 0, 0).applyQuaternion(_oq);
  root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); body.obj.updateMatrixWorld(true);
  const local = (b, out) => body.obj.worldToLocal(b.getWorldPosition(out)), legs = ['Left', 'Right'].map((s) => ({ up: B[s + 'UpLeg'], knee: B[s + 'Leg'], foot: B[s + 'Foot'], q: Q() }));
  for (const L of legs) L.foot.getWorldQuaternion(L.q);
  local(legs[0].up, _h); const hl = _h.clone(); local(legs[1].up, _h); const hr = _h.clone(), mid = hl.clone().add(hr).multiplyScalar(0.5);
  const a = legs[0].up.getWorldPosition(_a).distanceTo(legs[0].knee.getWorldPosition(_b)), b = legs[0].knee.getWorldPosition(_a).distanceTo(legs[0].foot.getWorldPosition(_b)), kr = 0.2 * b;   // (thigh, shin, and how thick the knee is under its joint)
  // his hips over the knee that's down, and turned about it as he topples: the root put where that brings them
  const t0 = -0.1 * (1 - P.both) - 0.28 * P.both, t = t0 + th, kz = mid.z + a * 0.12;   // (on both knees he sits back a little towards his heels)
  root.rotation.x = th * k; _m.copy(mid).applyAxisAngle(_dir.set(1, 0, 0), th * k);
  root.position.set(0, THREE.MathUtils.lerp(0, kr + a * Math.cos(t) - _m.y, k), THREE.MathUtils.lerp(0, kz + a * Math.sin(t) - _m.z, k)); body.obj.updateMatrixWorld(true);
  const world = (v) => v.normalize().applyQuaternion(_oq);
  legs.forEach((L, i) => {
    const thigh = V().set(i ? -0.1 : 0.1, -Math.cos(t), -Math.sin(t)), shin = V().set(0, -(kr * 0.55) / b, -1).normalize();   // (folded under him)
    let down = 1;
    if (i === 0 && P.both < 1) {   // the other foot planted before him, its knee up
      down = P.both; const H = local(L.up, V()), F = V().set(H.x * 1.35, 0.3 * b, kz + a * 0.62), u = F.clone().sub(H), d = Math.min(u.length(), (a + b) * 0.995); u.normalize();
      const A = (a * a - b * b + d * d) / (2 * d), hi = Math.sqrt(Math.max(0, a * a - A * A)), pole = V().set(0.12, 0.2, 1); pole.addScaledVector(u, -pole.dot(u)).normalize();
      const K = H.clone().addScaledVector(u, A).addScaledVector(pole, hi); thigh.lerp(K.clone().sub(H).normalize(), 1 - down); shin.lerp(F.sub(K).normalize(), 1 - down);
    }
    aim(L.up, L.knee, world(thigh), k); aim(L.knee, L.foot, world(shin), k);
    // (the planted foot flat as it stood, the other's hoof turned under behind him)
    L.foot.getWorldQuaternion(_bq); const want = _q.setFromAxisAngle(_side, 1.75 * down).multiply(L.q.clone()); turn(L.foot, want.multiply(_bq.invert()), k);
  });
  about(B.Spine, P.bow * 0.3, k); about(B.Spine1, P.bow * 0.35, k); about(B.Spine2, P.bow * 0.35, k); about(B.Neck, P.head * 0.5, k); about(B.Head, P.head * 0.5, k);
  if (P.arms) for (const n of ['LeftArm', 'RightArm']) about(B[n], -P.arms, 1);
}
