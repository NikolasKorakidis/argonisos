// The title's scene (the player, 1 Dec: "a nice place on the top of the Olympus… your character there, sitting on the
// edge of the mountain, and the camera goes around"). While the title is up the hero sits on the ledge at the summit's
// edge (structures.js summitLedge), legs over the drop, and the camera turns slowly round him, the island far below,
// as Valheim's menu lingers on its fire. The light and the air are held for the picture: late afternoon, the sun low and
// gold, clear weather, the mountain's clouds lying round its shoulders under the top, the player's mist let down onto the
// meadows (from up here it would veil the whole island) and no focus blur. Where the game was (the save's place, or the
// new trial's by the river) is kept and given back as it was when the game starts (end); meanwhile nothing saves, the
// clock stands and nothing of the game runs (main.js: the world isn't started), so up here the hero is only a picture.
import * as THREE from 'three';
import { camera } from '../render/core.js';
import { ATMO, GRADE } from '../render/atmosphere.js';
import { heightAt } from '../world/gen.js';
import { setWeather, snapWeather } from '../world/weather.js';
import { CLOUDS } from '../world/clouds.js';
import { smooth } from '../util/math.js';
import { TITLE_HOUR } from '../world/sky.js';

// time: the hour held (sky.js TITLE_HOUR, which the ledge was laid out to face); clouds: the clouds held (clouds.js HOLD):
// the mountain's own (its collars and the halo under the top, no cap on it), a sea of cloud well under the top, broken so
// the island's ridges and the sea show through (the deck, from above), and none of the fair-weather cumulus, whose bases
// stand about the height of the top and hung round the camera; mist: the player's mist's ceiling, metres over the sea, down
// on the meadows. view: the camera sways slowly to and fro behind the hero, swing radians either side of centre, a swing in turn
// seconds, r metres off him (breathing rk) and h over his seat (hk), looking out past him at the view: the hero aside
// of the middle (side, radians: the menu takes the left), the view tilted down tilt radians
export const SUMMIT = {
  on: false, time: TITLE_HOUR, mist: 150, fog: [1200, 4600], grade: { tint: [1.06, 1.0, 0.93], sat: 1.12, shadow: [-0.01, 0.0, 0.03], contrast: 0.4 },
  clouds: { mtn: { k: 0.55, cap: 0.75, capK: 0, mistK: 0 }, deck: { k: 0.64, base: 235, amp: 110, haze: [1100, 4300] }, cumulus: 0 },
  view: { swing: 0.38, centre: 0.36, turn: 150, r: 11, rk: 0.8, h: 1.6, hk: 0.35, fov: 46, side: 0.22, tilt: 0.07, ease: 6 },
};
const N = 96;   // (bearings round the hero at which how high the camera must keep is worked out)

export function summitScene(g) {
  const P = g.player, H = P.hero, S = g.S, O = SUMMIT.view;
  let home = null, seat = null, need = null, t = 0, phi = 0, hold = 0, focus0 = 0, save0 = null, sitting = false;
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
    if (!sitting) sit();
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
  const sit = () => { if (g.acts.perch(seat.x, seat.z, seat.yaw)) { sitting = true; P.pos.y = seat.y; } };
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
      focus0 = ATMO.focus.value; ATMO.focus.value = 0; GRADE.hold = SUMMIT.grade;
      save0 = g.save; g.save = noSave;   // (the hero is up here only for the picture: nothing of it saved; the game's own saving comes back with end)
      C.set(seat.x, seat.y + 0.95, seat.z); lay(); t = 0; hold = 0;
      this.down(); return true;
    },
    // the hero on his ledge, the camera turning round him (again, after the character creator has had them)
    down() { P.spawn(seat.x, seat.z); P.pos.y = seat.y; P.yaw = seat.yaw; P.root.rotation.y = seat.yaw; sitting = false; P.updateCamera = view; },
    // on his feet on the top behind the ledge (off its rock), facing out, for the character creator (which turns him to the light)
    stand() { g.acts.endPose(0); H.stopActions(0); sitting = false; delete P.updateCamera; P.spawn(seat.x - Math.sin(seat.yaw) * 4.4, seat.z - Math.cos(seat.yaw) * 4.4); P.yaw = seat.yaw; },
    // seated and in his pose: what the title waits for before its menu shows
    get ready() { return !SUMMIT.on || (sitting && H.model && g.acts.pose?.h?.playing); },
    // back to the game: the hero set down where it was kept, as it was, and the light, the weather and the air let go
    end() {
      if (!SUMMIT.on) return; SUMMIT.on = false;
      g.acts.endPose(0); H.stopActions(0); sitting = false; delete P.updateCamera;
      P.spawn(home.x, home.z); P.pos.y = home.y; P.yaw = home.yaw; P.root.rotation.y = home.yaw; P.camYaw = home.cam; P.camPitch = home.pitch; P.camDist = home.dist;
      S.time = home.time; S.timeScale = home.scale; Object.assign(CLOUDS.HOLD, { mtn: null, deck: null, cumulus: null }); setWeather(null); snapWeather(); ATMO.focus.value = focus0; GRADE.hold = null;
      if (g.save === noSave) g.save = save0;   // (unless something has taken saving away meanwhile: a new trial begun over the old)
    },
  };
  return scene;
}
