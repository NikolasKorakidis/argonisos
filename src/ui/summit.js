// The title's scene (the player, 1 Dec: "a nice place on the top of the Olympus… your character there… and the camera
// goes around"; and then: "make it being standing on the rock and looking down on the world"). While the title is up the
// hero stands at the edge of a crag at the top of Olympos (structures.js summitLedge), looking down over a sea of cloud
// into the setting sun, and the camera sways slowly behind him, as Valheim's menu lingers on its fire. The light and the
// air are held for the picture: the sun low and gold, clear weather, the cloud sea under the top, the air melting into
// the sky where you look, a warm grade, no focus blur; two eagles wheel far off over the clouds and motes drift in the
// light. Where the game was (the save's place, or the new trial's by the river) is kept and given back as it was when
// the game starts (end); meanwhile nothing saves, the clock stands and nothing of the game runs (main.js: the world isn't
// started), so up here the hero is only a picture.
import * as THREE from 'three';
import { camera } from '../render/core.js';
import { ATMO, GRADE, BLUR } from '../render/atmosphere.js';
import { heightAt } from '../world/gen.js';
import { setWeather, snapWeather } from '../world/weather.js';
import { CLOUDS } from '../world/clouds.js';
import { smooth } from '../util/math.js';
import { TITLE_HOUR } from '../world/sky.js';
import { SMAT } from '../world/structures.js';

// time: the hour held (sky.js TITLE_HOUR, which the ledge was laid out to face); clouds: the clouds held (clouds.js HOLD):
// the mountain's own (its collars and the halo under the top, no cap on it), a sea of cloud well under the top, broken so
// the island's ridges and the sea show through (the deck, from above), and none of the fair-weather cumulus, whose bases
// stand about the height of the top and hung round the camera; mist: the player's mist's ceiling, metres over the sea, down
// on the meadows. view: the camera sways slowly to and fro behind the hero, swing radians either side of centre, a swing in turn
// seconds, r metres off him (breathing rk) and h over his feet (hk), looking out past him at the view: the hero aside
// of the middle (side, radians: the menu takes the left), the view tilted down tilt radians. gaze: how far his spine, neck
// and head bow (radians) to look down on the world, and turn it: gaze, how far the spine straightens and lifts the chest
// (each of its three parts), the shoulders draw back, the neck and the head bow, and the head turns aside. birds: the eagles' wheel (how far out ahead of him, how
// low under the top, how wide, how long a round takes in seconds, their size); motes: how many motes drift in the light
// (main.js: the ambient pollen); rays: the sun's shafts, how strong
export const SUMMIT = {
  on: false, time: TITLE_HOUR, mist: 150, fog: [1200, 4600], grade: { tint: [1.06, 1.0, 0.93], sat: 1.12, shadow: [-0.01, 0.0, 0.03], contrast: 0.4 },
  clouds: { mtn: { k: 0.55, cap: 0.75, capK: 0, mistK: 0 }, deck: { k: 0.6, base: 215, amp: 150, haze: [1100, 4300] }, cumulus: 0 },
  view: { swing: 0.3, centre: 0.6, turn: 150, r: 6.8, rk: 0.5, h: 1.35, hk: 0.25, fov: 46, side: 0.25, tilt: 0.02, ease: 6 },
  gaze: { chest: 0.06, shoulders: 0.14, neck: 0.2, head: 0.24, turn: 0.15 },
  birds: { out: 200, down: 14, r: 40, round: 44, size: 2.4 }, motes: 0.8, rays: 1.6,
  blur: { near: 30, far: 520, amt: 1.5 }, creatorBlur: { near: 4, far: 24, amt: 1.6 },   // (creatorBlur: behind the hero in the character creator, the ruin soft from a few metres)   // (the player, 1 Dec: the deep views, the sea and all down there, slightly blurred; the hero and his crag sharp)
};
// standing tall and looking down on the world: over the breathing idle (which hunches a little) the back straightened and
// the chest lifted, each part of the spine turned back about the body's left-right axis, the shoulders drawn back, and
// only the neck and the head bowed (some 20° in all) to look out over the cloud sea, the head turned a little aside
// (an action's pose: hero.js)
const _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _r = new THREE.Quaternion(), _b = new THREE.Quaternion(), _x = new THREE.Vector3(), _y = new THREE.Vector3();
function bend(bone, axis, a, w) { if (!bone) return; _q.setFromAxisAngle(axis, a * w); bone.parent.getWorldQuaternion(_p); bone.getWorldQuaternion(_r); bone.quaternion.copy(_p.invert().multiply(_r.premultiply(_q))); bone.updateMatrixWorld(true); }
function gazeAt(H, w) {
  const B = H.bones, G = SUMMIT.gaze; H.root.updateMatrixWorld(true); H.root.getWorldQuaternion(_b);
  _x.set(1, 0, 0).applyQuaternion(_b); _y.set(0, 1, 0);
  for (const n of ['Spine', 'Spine1', 'Spine2']) bend(B['mixamorig' + n], _x, -G.chest, w);
  bend(B.mixamorigLeftShoulder, _y, G.shoulders, w); bend(B.mixamorigRightShoulder, _y, -G.shoulders, w);
  bend(B.mixamorigNeck, _x, G.neck, w); bend(B.mixamorigHead, _x, G.head, w); bend(B.mixamorigHead, _y, G.turn, w);
}
// a bird far off: its two wings, a little swept back and raised in a shallow V, span metres across, flying along +z
function birdGeo(span) {
  const h = span / 2, A = [0, 0, 0.25], W = [h, 0.18 * h, -0.2 * h], T = [0, 0, -0.3], V = [-h, 0.18 * h, -0.2 * h], g = new THREE.BufferGeometry();
  const p = [A, W, T, A, T, V, A, T, W, A, V, T].flat();   // (each wing both ways round: seen from under or over)
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(24), 2)); g.computeVertexNormals(); return g;
}
const N = 96;   // (bearings round the hero at which how high the camera must keep is worked out)

export function summitScene(g) {
  const P = g.player, H = P.hero, S = g.S, O = SUMMIT.view;
  let home = null, seat = null, need = null, t = 0, phi = 0, hold = 0, focus0 = 0, save0 = null, standing = null, birds = null;
  const noSave = () => false, C = new THREE.Vector3();
  // How high the camera must keep at each bearing round the hero: over the ground where it stands, and its line to him
  // clear of the ground between (the summit's dome behind him), smoothed round the circle so it rises and falls gently
  const lay = () => {
    need = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, sx = Math.sin(a), sz = Math.cos(a); let y = -Infinity;
      for (const r of [O.r - O.rk, O.r, O.r + O.rk]) {
        y = Math.max(y, heightAt(C.x + sx * r, C.z + sz * r) + 1.4);
        for (let f = 0.15; f < 0.9; f += 0.15) y = Math.max(y, (heightAt(C.x + sx * r * (1 - f), C.z + sz * r * (1 - f)) + 0.5 - C.y * f) / (1 - f));
      }
      need[i] = y;
    }
    for (let n = 0; n < 6; n++) { const c = need.slice(); for (let i = 0; i < N; i++) need[i] = Math.max(c[i], (c[(i + N - 1) % N] + c[i] * 2 + c[(i + 1) % N]) / 4); }
  };
  const needAt = (a) => { const u = ((a / (Math.PI * 2)) % 1 + 1) % 1 * N, i = Math.floor(u) % N, f = u - Math.floor(u); return need[i] * (1 - f) + need[(i + 1) % N] * f; };
  // the camera, in place of the player's own (player.js calls it each frame, as the character creator's does): swaying to
  // and fro behind him and a little up and down, eased at either end, never round over the bare top
  const look = new THREE.Vector3();
  const view = (dt) => {
    if (!standing || standing.done) stand(); flyBirds();
    t += dt; const k = smooth(0, O.ease, t);
    phi = seat.yaw + Math.PI + O.centre + O.swing * Math.sin(t * Math.PI * 2 / O.turn) * k + hold;
    const r = O.r + Math.sin(t * 0.083) * O.rk, base = C.y + O.h + Math.sin(t * 0.061 + 1.3) * O.hk, d = needAt(phi) - base;
    camera.position.set(C.x + Math.sin(phi) * r, base + 0.5 * (d + Math.sqrt(d * d + 0.6)), C.z + Math.cos(phi) * r);   // (a soft max: lifted over what's in the way without a kink)
    // (looking the way from the camera to him, turned aside so he stands right of the middle, and a little down from level,
    // so the horizon lies high in the picture with the sea of cloud under it and the hero below)
    const dx = C.x - camera.position.x, dz = C.z - camera.position.z, yaw = Math.atan2(dx, dz) + O.side, down = O.tilt;
    look.set(Math.sin(yaw) * Math.cos(down), -Math.sin(down), Math.cos(yaw) * Math.cos(down)).add(camera.position);
    if (Math.abs(camera.fov - O.fov) > 0.01) { camera.fov = O.fov; camera.updateProjectionMatrix(); }
    camera.lookAt(look);
  };
  // empty-handed up here: what he holds (a tool, a weapon, a bow, a shield on the arm) out of sight, what he wears and
  // carries slung on his back as it is; all of it back as it was when the game starts
  const hands = (on) => { for (const k of ['handR', 'handL', 'armL']) if (H[k]) H[k].visible = on; };
  // standing at the crag's edge in the breathing idle, held there (a seat with no seat: player.js updateSeat keeps him on
  // the rock's floor and his feet set on it), bowed to look down on the world (gazeAt)
  const stand = () => { P.seat = { x: seat.x, z: seat.z, yaw: seat.yaw, ease: 60 }; standing = H.action('breathe', { loop: true, upper: false, quiet: true, blend: 0.01, fade: 0.2, pose: gazeAt }); };
  // two eagles wheeling far off ahead of him, over the cloud sea, a little apart, banked into the turn: at that distance
  // a soaring bird is its wings' shallow V, dark against the clouds, slowly beating now and then (drawn in a stone already
  // compiled for the summit: no program of its own)
  const flyBirds = () => {
    const B = SUMMIT.birds; if (!birds) { birds = new THREE.Group(); for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(birdGeo(B.size), SMAT.dark); m.rotation.order = 'YZX'; birds.add(m); } g.scene.add(birds); }
    const fx = Math.sin(seat.yaw), fz = Math.cos(seat.yaw), cx = seat.x + fx * B.out, cz = seat.z + fz * B.out, y = seat.y - B.down;
    birds.children.forEach((m, i) => { const a = (t / B.round) * Math.PI * 2 + i * 2.4, r = B.r * (1 - 0.3 * i); m.position.set(cx + Math.cos(a) * r + i * 30, y + Math.sin(t * 0.3 + i) * 3 - i * 12, cz + Math.sin(a) * r); m.rotation.set(0, -a, 0.4); m.scale.y = 1 + 0.9 * Math.max(0, Math.sin(t * 7 + i * 3)) * (Math.sin(t * 0.4 + i * 2) > 0.7 ? 1 : 0); });
  };
  const scene = {
    get on() { return SUMMIT.on; },
    // (where round him the camera is, radians from straight behind his back; for the tests and the shots, a turn added to
    // the sway: set the view's turn very long, and this holds it there)
    get phase() { return phi - seat.yaw - Math.PI - O.centre; }, set phase(a) { hold = a; },
    // up to the summit: where the game is kept, the hero set on the ledge, the light, the weather and the air held
    begin() {
      seat = g.structures.ledge; if (!seat || SUMMIT.on) return false;
      home = { x: P.pos.x, y: P.pos.y, z: P.pos.z, yaw: P.yaw, cam: P.camYaw, pitch: P.camPitch, dist: P.camDist, time: S.time, scale: S.timeScale };
      SUMMIT.on = true; S.time = SUMMIT.time; S.timeScale = 0; setWeather('clear'); snapWeather(); Object.assign(CLOUDS.HOLD, SUMMIT.clouds);
      focus0 = ATMO.focus.value; ATMO.focus.value = 0; GRADE.hold = SUMMIT.grade; BLUR.hold = SUMMIT.blur;
      save0 = g.save; g.save = noSave;   // (the hero is up here only for the picture: nothing of it saved; the game's own saving comes back with end)
      C.set(seat.x, seat.y + 1.0, seat.z); lay(); t = 0; hold = 0;
      this.down(); return true;
    },
    // the hero on his crag, the camera swaying behind him (again, after the character creator has had them)
    down() { BLUR.hold = SUMMIT.blur; P.spawn(seat.x, seat.z); P.pos.y = seat.y; P.yaw = seat.yaw; P.root.rotation.y = seat.yaw; standing = null; H.calm = true; if (birds) birds.visible = true; hands(false); P.updateCamera = view; },
    // before the ruin on the top, for the character creator (which turns him to the light, so the ruin and the ridge stand
    // behind him), what's behind him a little soft (creatorBlur)
    stand() { H.stopActions(0); standing = null; H.calm = false; if (birds) birds.visible = false; hands(true); delete P.updateCamera; const v = g.structures.ruinView; if (v) P.spawn(v.x, v.z); else P.spawn(seat.x - Math.sin(seat.yaw) * 4.4, seat.z - Math.cos(seat.yaw) * 4.4); P.yaw = seat.yaw; BLUR.hold = SUMMIT.creatorBlur; },
    // standing in his pose: what the title waits for before its menu shows
    get ready() { return !SUMMIT.on || (H.model && standing?.playing); },
    // back to the game: the hero set down where it was kept, as it was, and the light, the weather and the air let go
    end() {
      if (!SUMMIT.on) return; SUMMIT.on = false;
      H.stopActions(0); standing = null; H.calm = false; delete P.updateCamera; if (birds) { g.scene.remove(birds); birds = null; } hands(true);
      P.spawn(home.x, home.z); P.pos.y = home.y; P.yaw = home.yaw; P.root.rotation.y = home.yaw; P.camYaw = home.cam; P.camPitch = home.pitch; P.camDist = home.dist;
      S.time = home.time; S.timeScale = home.scale; Object.assign(CLOUDS.HOLD, { mtn: null, deck: null, cumulus: null }); setWeather(null); snapWeather(); ATMO.focus.value = focus0; GRADE.hold = null; BLUR.hold = null;
      if (g.save === noSave) g.save = save0;   // (unless something has taken saving away meanwhile: a new trial begun over the old)
    },
  };
  return scene;
}
