// The hero's shadow by the torch in his own hand (lights.js). His body itself can't throw it: so near the flame, an arm or
// a leg swinging as he runs threw a shadow as big as the wall, leaping at every step, and so he threw none at all (the user,
// 21 Dec: "I didn't want you to remove completely this shadow. I just wanted to make it a little bit more stable"). In his
// place stands a figure of him that no one sees, a little slimmer than he is (so it never shades his own lit side): head,
// body, legs and the free arm, each joint following his own eased over EASE seconds, in the frame he moves in. What swings
// quickly is evened out to a slow sway and what lasts (a crouch, a turn, sitting down) is followed, so the shadow on the
// wall walks with him and keeps still when he does. The arm with the torch is left out: it is all but in the flame.
import * as THREE from 'three';

const EASE = 0.28, TURN = 0.25;   // (seconds)
// each part: from one joint to another, how thick (m, across and deep), and how far past the joints it goes (m)
const PARTS = [['Hips', 'Neck', 0.15, 0.1, 0.06], ['LeftArm', 'RightArm', 0.07, 0.07, 0.03], ['Neck', 'Top', 0.085, 0.095, 0.02], ['LeftUpLeg', 'LeftLeg', 0.075, 0.075, 0.03], ['LeftLeg', 'LeftFoot', 0.055, 0.055, 0.02], ['RightUpLeg', 'RightLeg', 0.075, 0.075, 0.03], ['RightLeg', 'RightFoot', 0.055, 0.055, 0.02],
  ['LeftArm', 'LeftForeArm', 0.045, 0.045, 0.02], ['LeftForeArm', 'LeftHand', 0.038, 0.038, 0.08]];
const JOINTS = [...new Set(PARTS.flatMap((p) => p.slice(0, 2)))], J = Object.fromEntries(JOINTS.map((n) => [n, new THREE.Vector3()]));
export const FIGURE = new THREE.InstancedMesh(new THREE.CapsuleGeometry(1, 1, 3, 8).scale(1, 1 / 3, 1), new THREE.MeshBasicMaterial(), PARTS.length);   // (a capsule a unit tall and two across, made as long and as thick as each part)
FIGURE.frustumCulled = false; FIGURE.castShadow = true; FIGURE.name = 'heroFigure';
const S = { on: false, yaw: 0, y: 0, last: 0 }, _p = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
// one frame on (dt since the last): the player's hero as he stands now. False when there is no body to follow yet
export function stepFigure(P, dt) {
  const B = P.hero?.bones; if (!B?.mixamorigHips || !B.mixamorigHead) return false;
  const fresh = !S.on || S.at?.distanceToSquared(P.pos) > 9; S.on = true; (S.at ||= new THREE.Vector3()).copy(P.pos);
  S.yaw = fresh ? P.yaw : S.yaw + Math.atan2(Math.sin(P.yaw - S.yaw), Math.cos(P.yaw - S.yaw)) * (1 - Math.exp(-dt / TURN)); S.y = fresh ? P.pos.y : S.y + (P.pos.y - S.y) * (1 - Math.exp(-dt / 0.12));
  const c = Math.cos(P.yaw), s = Math.sin(P.yaw), k = fresh ? 1 : 1 - Math.exp(-dt / EASE);
  for (const n of JOINTS) {
    if (n === 'Top') { B.mixamorigHead.getWorldPosition(_p); B.mixamorigNeck.getWorldPosition(_a); _p.addScaledVector(_p.clone().sub(_a).normalize(), 0.17 * P.hero.k); } else B['mixamorig' + n].getWorldPosition(_p);
    _p.sub(P.pos); J[n].lerp(_a.set(_p.x * c - _p.z * s, _p.y, _p.x * s + _p.z * c), k);
  }
  const c2 = Math.cos(S.yaw), s2 = Math.sin(S.yaw), at = (v, out) => out.set(P.pos.x + v.x * c2 + v.z * s2, S.y + v.y, P.pos.z - v.x * s2 + v.z * c2);
  _r.setFromAxisAngle(UP, S.yaw);
  PARTS.forEach(([a, b, w, d, more], i) => { at(J[a], _a); at(J[b], _b); _d.subVectors(_b, _a); const l = _d.length() || 1e-3; _q.setFromUnitVectors(UP, _d.divideScalar(l)).multiply(_r); FIGURE.setMatrixAt(i, _m.compose(_a.add(_b).multiplyScalar(0.5), _q, _s.set(w * P.hero.k, l + more * 2, d * P.hero.k))); });
  FIGURE.instanceMatrix.needsUpdate = true; return true;
}
export const dropFigure = () => { S.on = false; };
export const figureJoint = (n) => J[n];   // (for the tests)
