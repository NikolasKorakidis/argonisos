// The hero's shadow by the torch in his own hand (lights.js). It is his own: his body, his hair, what he wears and what
// hangs on his back, each drawn into the fire's shadow map a second time on a second set of bones, seen by nobody (the user,
// 23 Dec, of the row of rounded limbs that stood in for him before: "looks like bubbles… a proper shadowing system"). What
// is kept of that one is that it doesn't leap (the user, 21 Dec: "I just wanted to make it a little bit more stable"): so
// near the flame a swinging hand goes over the whole wall, so the second bones follow his own a moment late (EASE), which
// takes the edge off what swings and follows all that lasts. The arm with the torch is all but in the flame, and would lie
// across half the floor: in the shadow it hangs as the other does.
//   He receives it as well as throws it, and a body a moment behind his own put dark flecks on his lit side: so it is
// written into the map BACK metres further from the flame than it is, which lets off what is lit and moves no edge of it (less at
// the feet, FOOT, or the shadow would begin a step behind the heels).
import * as THREE from 'three';

const EASE = { arm: 0.24, leg: 0.11, body: 0.16 }, TURN = 0.14, BACK = 0.16, FOOT = 0.03;   // (seconds; metres)
export const FIGURE = new THREE.Group(); FIGURE.name = 'heroFigure'; FIGURE.matrixWorldAutoUpdate = false;
const MAT = new THREE.MeshBasicMaterial(), DIST = {}, FLOOR = { value: 0 }, ROOT = new THREE.Object3D(), S = { on: false, yaw: 0, y: 0, model: null };
const bones = new Map(), stands = new Map(), loose = new Map(), rigs = new Map(); let order = [];
const _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
// (a material for each kind of mesh, so that none is looked up again as the next kind is drawn: core.js)
const distOf = (m) => DIST[(m.isSkinnedMesh ? 's' : 'p') + (m.geometry.morphAttributes.position ? 'm' : '')] ||= Object.assign(new THREE.MeshDistanceMaterial(), {
  onBeforeCompile: (s) => { s.uniforms.uFloor = FLOOR; s.fragmentShader = 'uniform float uFloor;\n' + s.fragmentShader.replace('length( vWorldPosition - referencePosition )', `length( vWorldPosition - referencePosition ) + mix( ${FOOT.toFixed(3)}, ${BACK.toFixed(3)}, smoothstep( 0.1, 0.8, vWorldPosition.y - uFloor ) )`); }, customProgramCacheKey: () => 'heroFigure' });
const kindOf = (n) => (/Arm|Hand|Shoulder/.test(n) ? 'arm' : /Leg|Foot|Toe/.test(n) ? 'leg' : 'body');

// the second set of bones: one for each of his from the hips down, in the same tree
function rig(B) {
  for (const sk of rigs.values()) sk.dispose(); bones.clear(); stands.clear(); loose.clear(); rigs.clear(); order = []; FIGURE.clear(); ROOT.clear(); ROOT.matrixAutoUpdate = false;
  const copy = (b, into) => { const t = new THREE.Bone(); t.name = b.name; t.position.copy(b.position); t.quaternion.copy(b.quaternion); t.scale.copy(b.scale); into.add(t); bones.set(b, t); order.push([b, t, EASE[kindOf(b.name)]]); for (const c of b.children) if (c.isBone) copy(c, t); };
  copy(B.mixamorigHips, ROOT);
}
// (the bone a thing hangs from, or null: something of his that hangs from none)
const hung = (o) => { for (let p = o; p; p = p.parent) if (bones.has(p)) return p; return null; };
const inHand = (o, hand) => { for (let p = o; p; p = p.parent) if (p === hand) return true; return false; };
const shown = (o, top) => { for (let p = o; p && p !== top; p = p.parent) if (!p.visible) return false; return true; };
// one more of what he is made of: the same shape, on the second bones
function stand(o) {
  let m; if (o.isSkinnedMesh) { m = new THREE.SkinnedMesh(o.geometry, MAT); m.bindMode = 'detached'; m.bindMatrix.copy(o.bindMatrix); m.bindMatrixInverse.identity(); m.matrixWorld.identity();
    let sk = rigs.get(o.skeleton); if (!sk) { sk = new THREE.Skeleton(o.skeleton.bones.map((b) => { let t = bones.get(b); if (!t && !(t = loose.get(b))) { t = new THREE.Bone(); t.matrixWorldAutoUpdate = false; loose.set(b, t); } return t; }), o.skeleton.boneInverses); rigs.set(o.skeleton, sk); }
    m.skeleton = sk; if (o.morphTargetInfluences) m.morphTargetInfluences = o.morphTargetInfluences;
  } else m = new THREE.Mesh(o.geometry, MAT);
  m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.frustumCulled = false; m.castShadow = true; m.layers.mask = -1; m.customDistanceMaterial = distOf(m); FIGURE.add(m); stands.set(o, m); return m;
}
// One frame on (dt since the last): the player's hero as he stands now. False when there is no body to follow yet
export function stepFigure(P, dt) {
  const H = P.hero, B = H?.bones; if (!B?.mixamorigHips || !B.mixamorigHead || !H.model) return false;
  const fresh = !S.on || S.model !== H.model || S.at.distanceToSquared(P.pos) > 9; if (S.model !== H.model) { S.model = H.model; rig(B); } S.on = true; (S.at ||= new THREE.Vector3()).copy(P.pos);
  S.yaw = fresh ? P.yaw : S.yaw + Math.atan2(Math.sin(P.yaw - S.yaw), Math.cos(P.yaw - S.yaw)) * (1 - Math.exp(-dt / TURN)); S.y = fresh ? P.pos.y : S.y + (P.pos.y - S.y) * (1 - Math.exp(-dt / 0.12));
  // where he stands, eased: his model as it lies about his feet, turned and set down where the shadow's is
  _p.copy(P.pos).setY(S.y); FLOOR.value = S.y;
  const there = _n.compose(_p, _q.setFromAxisAngle(UP, S.yaw), ONE).multiply(_m.compose(P.pos, _q.setFromAxisAngle(UP, P.yaw), ONE).invert());
  ROOT.matrixWorld.multiplyMatrices(there, B.mixamorigHips.parent.matrixWorld);
  const left = !!H.handL?.children.length || !!H.armL?.children.length;
  for (const [b, t, e] of order) { const k = fresh ? 1 : 1 - Math.exp(-dt / e), of = !left && b.name.startsWith('mixamorigRight') && kindOf(b.name) === 'arm' ? B[b.name.replace('Right', 'Left')] : null;
    if (of) _q.set(of.quaternion.x, -of.quaternion.y, -of.quaternion.z, of.quaternion.w); else _q.copy(b.quaternion);
    t.quaternion.slerp(_q, k); t.position.lerp(b.position, k); t.scale.copy(b.scale); t.matrix.compose(t.position, t.quaternion, t.scale); t.matrixWorld.multiplyMatrices(t.parent.matrixWorld, t.matrix); }
  // (a bone that isn't in that tree, the cape's: as it lies from the one it hangs from)
  const like = (o, out) => { const h = hung(o); return h ? out.multiplyMatrices(bones.get(h).matrixWorld, _m.copy(h.matrixWorld).invert()).multiply(o.matrixWorld) : out.multiplyMatrices(there, o.matrixWorld); };
  for (const [b, t] of loose) like(b, t.matrixWorld);
  for (const m of stands.values()) m.visible = false;
  H.root.traverse((o) => { if (!o.isMesh || !o.castShadow || !o.geometry || !shown(o, H.root) || inHand(o, B.mixamorigRightHand)) return; const m = stands.get(o) || stand(o); m.visible = true; if (!o.isSkinnedMesh) like(o, m.matrixWorld); });
  if (stands.size > 40) for (const [o, m] of stands) if (!m.visible) { FIGURE.remove(m); stands.delete(o); }   // (what he has put away is let go)
  for (const sk of rigs.values()) { sk.update(); if (!sk.boneTexture) sk.computeBoneTexture(); }
  return true;
}
export const dropFigure = () => { S.on = false; };
export const figureJoint = (n) => { const b = [...bones.values()].find((t) => t.name === 'mixamorig' + n); return b ? new THREE.Vector3().setFromMatrixPosition(b.matrixWorld) : null; };   // (where one of its joints is, for the tests)
