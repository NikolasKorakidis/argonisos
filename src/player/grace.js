// The woman's way of moving. The clips were all made on men's bodies (the packs have no women's), so on her they walk
// with a man's broad, square gait; this lays hers over them (hero.js update, the woman only), worked out from the
// step the legs are at, with no clips of its own. In motion the hips sway over the foot that bears the weight, tip and
// turn with the stride, the shoulders turning against them and the head kept level; the feet come down nearer one line;
// the arms hang closer, the elbows and wrists softer. Standing, the weight rests on one hip, the other knee easy, and
// is shifted to the other side now and then. It goes with the gait, most of it in a walk, least in a sprint, and gives
// way to whatever the body is doing (a blow, the bow, the guard, a jump, an action), so those land as their clips have them.
// The ankles stay where the pose put them, but for the narrower stance: whatever the hips do the planted feet hold, and the
// feet's own IK (footik.js) sets them on the ground after, as ever.
import * as THREE from 'three';
import { legTo } from './footik.js';
import { clamp, lerp, smooth } from '../util/math.js';

const deg = Math.PI / 180;
// Each gait's share of it (metres, on her own body; degrees). sway: the hips to the side over the planted foot, tip: that
// hip up, turn: the hip of the leading leg forward, counter: the shoulders against that, tall: the back
// straighter than the clip's slouch, narrow: how much of each foot's
// distance from the middle line goes, arms: the upper arms drawn in, elbow and wrist: bent that much more, lift: the
// swinging foot higher, at: how far into the step (the left foot down at 0) the weight is fully over the left foot
export const GAITS = {
  walk: { sway: 0.03, tip: 5.5, turn: 5, counter: 4.5, tall: 6, narrow: 0.42, arms: 8, elbow: 3, wrist: 10, lift: 0.012, at: 0.27 },
  run: { sway: 0.02, tip: 5, turn: 4.5, counter: 4, tall: 7, narrow: 0.4, arms: 9, elbow: 9, wrist: 8, lift: 0.015, at: 0.18 },
  sprint: { sway: 0.007, tip: 2, turn: 1.5, counter: 1.5, tall: 3, narrow: 0.25, arms: 6, elbow: 6, wrist: 5, lift: 0, at: 0.16 },
};
// Standing: the hips this far over the leg that bears the weight and tipped up on it, the chest leant back over the
// other way (lean) and turned a little (turn), the head with it (head), how much of each foot's distance from the middle
// goes (narrow), the elbows let straighter than the clip has them (elbow less than none), the easy foot a little ahead (ahead; lifted step over the ground as it goes there and back), the hips
// risen over the clip's bent knees (rise: the leg that bears her near straight, the other easy), the arms as above; the weight changes over about every hold
// seconds, taking shift seconds to
export const STAND = { sway: 0.038, tip: 7, turn: 6, lean: 5, head: 3, narrow: 0.42, ahead: 0.05, step: 0.02, rise: 0.02, tall: 5, arms: 8, elbow: -7, wrist: 4, hold: 11, shift: 1.6 };
// how near upright the upper arm is let hang when it's drawn in (radians: clear of the hips and what's worn there)
const ARM_MIN = 0.1;

const _x = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0), _z = new THREE.Vector3(), _o = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _n = new THREE.Vector3();
const _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _c = new THREE.Quaternion(), _chest = new THREE.Quaternion(), _b = new THREE.Quaternion(), _at = [new THREE.Vector3(), new THREE.Vector3()], _fq = [new THREE.Quaternion(), new THREE.Quaternion()];
// Down a chain of bones: W the parent's rotation in the world, turned into the bone's own as it stands (step), or as it is
// turned by q, a rotation in the world (turn). No matrices on the way: they're worked out once, at the end
const step = (bone, W) => W.multiply(bone.quaternion);
const turn = (bone, W, q) => { _b.copy(W).multiply(bone.quaternion).premultiply(q); bone.quaternion.copy(W.invert().multiply(_b)); return W.copy(_b); };
// a rotation in the hero's own frame (degrees): roll about the way he faces (the left side up), yaw about the upright (to
// the left), pitch about his left side (forward)
const tilt = (roll, yaw, pitch) => _q.setFromAxisAngle(_z, roll * deg).premultiply(_r.setFromAxisAngle(_y, yaw * deg)).premultiply(_r.setFromAxisAngle(_x, pitch * deg));

export class Grace {
  constructor(hero) { this.h = hero; this.k = 0; this.arm = [0, 0]; }
  // W: the base layer's weights (hero.base), on: how much of it the body leaves room for (0..1), hands: the same for each
  // arm (left, right), air: how much of the pose is the jump's. After the pose, before the feet find the ground
  update(dt, W, ph, on, hands, air) {
    const H = this.h, B = H.bones; this.k = lerp(this.k, on, Math.min(1, dt * 9)); for (const i of [0, 1]) this.arm[i] = lerp(this.arm[i], hands[i], Math.min(1, dt * 9));
    const k = this.k * (1 - air), still = (W.breathe || 0) * k; let sway = 0, tip = 0, yaw = 0, counter = 0, lean = 0, nod = 0, narrow = 0, arms = 0, elbow = 0, wrist = 0, ahead = 0, rise = 0, tall = 0; const lift = [0, 0];
    const c = ph * Math.PI * 2;
    for (const n in GAITS) {
      const w = (W[n] || 0) * k, G = GAITS[n]; if (w < 0.005) continue; const over = Math.cos(c - G.at * Math.PI * 2) * w, lead = Math.cos(c) * w;   // (over: 1 the weight over the left foot, -1 over the right; lead: 1 the left foot ahead)
      sway += G.sway * over; tip += G.tip * over; yaw -= G.turn * lead; counter += G.counter * lead; lean -= G.tip * 0.5 * over; tall += G.tall * w; narrow += G.narrow * w; arms += G.arms * w; elbow += G.elbow * w; wrist += G.wrist * w;
      lift[0] += G.lift * Math.max(0, -over); lift[1] += G.lift * Math.max(0, over);
    }
    if (still > 0.005) {
      // (side: 1 on the left leg, -1 on the right; even turns on one, odd on the other, eased over)
      const T = STAND, u = H.t / T.hold, i = Math.floor(u), s = (i % 2 ? 1 : -1) * (1 - 2 * smooth(1 - T.shift / T.hold, 1, u - i)), w = still;
      sway += T.sway * s * w; tip += T.tip * s * w; yaw += T.turn * s * w; counter -= T.turn * 0.6 * s * w; lean -= T.lean * s * w; nod += T.head * s * w; narrow += T.narrow * w; arms += T.arms * w; elbow += T.elbow * w; wrist += T.wrist * w; rise += T.rise * w; tall += T.tall * w; ahead = T.ahead * w * s;
    }
    if (narrow < 0.004 && arms < 0.05) return;
    const hips = B.mixamorigHips, inv = 1 / H.s; H.root.updateMatrixWorld(true); H.root.getWorldQuaternion(_r); _x.set(1, 0, 0).applyQuaternion(_r); _z.set(0, 0, 1).applyQuaternion(_r); H.root.getWorldPosition(_o);
    // where the ankles are, and go: drawn in towards the middle line; the feet's own turn kept
    const legs = (this.legs ||= ['Left', 'Right'].map((s) => ({ up: B[`mixamorig${s}UpLeg`], knee: B[`mixamorig${s}Leg`], foot: B[`mixamorig${s}Foot`] })));
    legs.forEach((L, i) => { const a = L.foot.getWorldPosition(_at[i]); L.foot.getWorldQuaternion(_fq[i]); a.addScaledVector(_x, -_v.subVectors(a, _o).dot(_x) * narrow); a.y += lift[i]; const e = i ? ahead : -ahead; if (e > 0) { const x = Math.min(1, e / STAND.ahead); a.addScaledVector(_z, e); a.y += STAND.step * 4 * x * (1 - x); } });
    // the hips, and the back and the head over them
    hips.position.x += sway * inv; hips.position.y += rise * inv;
    const Q = hips.parent.getWorldQuaternion(_c); turn(hips, Q, tilt(tip, yaw, 0));
    // (the small of the back takes the hips' tip and turn off again, the chest goes the other way, the neck brings the head level)
    turn(B.mixamorigSpine, Q, tilt((lean - tip) * 0.6, (counter - yaw) * 0.4, -tall * 0.4)); turn(B.mixamorigSpine1, Q, tilt((lean - tip) * 0.4, (counter - yaw) * 0.3, -tall * 0.3)); turn(B.mixamorigSpine2, Q, tilt(0, (counter - yaw) * 0.3, -tall * 0.3)); _chest.copy(Q);
    turn(B.mixamorigNeck, Q, tilt(-lean * 0.6 + nod * 0.5, -counter * 0.5, tall * 0.3)); turn(B.mixamorigHead, Q, tilt(-lean * 0.4 + nod * 0.5, -counter * 0.5, tall * 0.4));
    // the arms: in, as far as they stand out, the elbows bent on the way they are (or let straighter), the hands let hang
    for (const [i, s, d] of [[0, 'Left', 1], [1, 'Right', -1]]) {
      const ak = this.arm[i], up = B[`mixamorig${s}Arm`], fore = B[`mixamorig${s}ForeArm`], hand = B[`mixamorig${s}Hand`]; if (ak < 0.02) continue;
      Q.copy(_chest); step(up.parent, Q); _v.copy(fore.position).applyQuaternion(_r.copy(Q).multiply(up.quaternion)).normalize();   // (the way the upper arm points)
      const out = Math.atan2(_v.dot(_x) * d, Math.max(0.05, -_v.y)), a = clamp(out - ARM_MIN, 0, arms * deg) * ak; _q.setFromAxisAngle(_z, -d * a); turn(up, Q, _q); _v.applyQuaternion(_q);
      _w.copy(hand.position).applyQuaternion(_r.copy(Q).multiply(fore.quaternion)).normalize(); _n.crossVectors(_v, _w); const bent = _n.length(); if (bent < 0.08) continue;
      _n.divideScalar(bent); turn(fore, Q, _q.setFromAxisAngle(_n, Math.max(elbow * deg, 0.1 - Math.asin(Math.min(1, bent))) * ak)); turn(hand, Q, _q.setFromAxisAngle(_n, -wrist * deg * ak));
    }
    // the legs after the hips, the ankles where they were to go
    hips.updateMatrixWorld(true);
    legs.forEach((L, i) => { if (!legTo(L, _at[i])) return; L.foot.parent.getWorldQuaternion(_r); L.foot.quaternion.copy(_r.invert().multiply(_fq[i])); L.foot.updateMatrixWorld(true); });
  }
}
