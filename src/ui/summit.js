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
import { ATMO } from '../render/atmosphere.js';
import { heightAt } from '../world/gen.js';
import { setWeather, snapWeather } from '../world/weather.js';
import { CLOUDS } from '../world/clouds.js';
import { smooth } from '../util/math.js';

// time: the hour held (sky.js: 0 is six in the morning, 0.75 nine at night); clouds: the mountain's (clouds.js MTN: its
// collars, the halo under the top, no cap on it, a little valley mist); mist: the player's mist's ceiling, metres over
// the sea, down on the meadows. orbit: a round in turn seconds, r metres out (breathing rk either way) and h over the
// hero's head (hk), the lens's fov, the hero side of the middle of the picture (the menu takes the left), and how long
// the turning takes to get going
export const SUMMIT = {
  on: false, time: 0.7, clouds: { k: 0.72, cap: 0.8, capK: 0, mistK: 0.3 }, mist: 150,
  orbit: { turn: 150, r: 9, rk: 1.2, h: 2.2, hk: 0.7, fov: 50, side: 0.3, ease: 6 },
};
const N = 96;   // (bearings round the hero at which how high the camera must keep is worked out)

export function summitScene(g) {
  const P = g.player, H = P.hero, S = g.S, O = SUMMIT.orbit;
  let home = null, seat = null, need = null, t = 0, phi = 0, focus0 = 0, save0 = null, sitting = false;
  const noSave = () => false, C = new THREE.Vector3(), tgt = new THREE.Vector3(), right = new THREE.Vector3();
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
  // the camera, in place of the player's own (player.js calls it each frame, as the character creator's does)
  const orbit = (dt) => {
    if (!sitting) sit();
    t += dt; phi += dt * (Math.PI * 2 / O.turn) * smooth(0, O.ease, t);
    const r = O.r + Math.sin(t * 0.083) * O.rk, base = C.y + O.h + Math.sin(t * 0.061 + 1.3) * O.hk, d = needAt(phi) - base;
    camera.position.set(C.x + Math.sin(phi) * r, base + 0.5 * (d + Math.sqrt(d * d + 0.6)), C.z + Math.cos(phi) * r);   // (a soft max: lifted over what's in the way without a kink)
    right.set(Math.cos(phi), 0, -Math.sin(phi));   // (the camera's right, looking in at the hero)
    tgt.copy(C).addScaledVector(right, -O.side * r); tgt.y -= 0.35;
    if (Math.abs(camera.fov - O.fov) > 0.01) { camera.fov = O.fov; camera.updateProjectionMatrix(); }
    camera.lookAt(tgt);
  };
  const sit = () => { if (g.acts.perch(seat.x, seat.z, seat.yaw)) { sitting = true; P.pos.y = seat.y; } };
  const scene = {
    get on() { return SUMMIT.on; },
    // (where round him the camera is, radians from straight behind his back… for the tests and the shots: set it to hold one)
    get phase() { return phi - seat.yaw - Math.PI; }, set phase(a) { phi = seat.yaw + Math.PI + a; },
    // up to the summit: where the game is kept, the hero set on the ledge, the light, the weather and the air held
    begin() {
      seat = g.structures.ledge; if (!seat || SUMMIT.on) return false;
      home = { x: P.pos.x, y: P.pos.y, z: P.pos.z, yaw: P.yaw, cam: P.camYaw, pitch: P.camPitch, dist: P.camDist, time: S.time, scale: S.timeScale };
      SUMMIT.on = true; S.time = SUMMIT.time; S.timeScale = 0; setWeather('clear'); snapWeather(); CLOUDS.MTN.hold = SUMMIT.clouds;
      focus0 = ATMO.focus.value; ATMO.focus.value = 0;
      save0 = g.save; g.save = noSave;   // (the hero is up here only for the picture: nothing of it saved; the game's own saving comes back with end)
      C.set(seat.x, seat.y + 0.95, seat.z); lay(); t = 0; phi = seat.yaw + Math.PI + 0.55;   // (starting over his shoulder, the island beyond him)
      this.down(); return true;
    },
    // the hero on his ledge, the camera turning round him (again, after the character creator has had them)
    down() { P.spawn(seat.x, seat.z); P.pos.y = seat.y; P.yaw = seat.yaw; P.root.rotation.y = seat.yaw; sitting = false; P.updateCamera = orbit; },
    // on his feet on the top behind the ledge (off its rock), facing out, for the character creator (which turns him to the light)
    stand() { g.acts.endPose(0); H.stopActions(0); sitting = false; delete P.updateCamera; P.spawn(seat.x - Math.sin(seat.yaw) * 4.4, seat.z - Math.cos(seat.yaw) * 4.4); P.yaw = seat.yaw; },
    // seated and in his pose: what the title waits for before its menu shows
    get ready() { return !SUMMIT.on || (sitting && H.model && g.acts.pose?.h?.playing); },
    // back to the game: the hero set down where it was kept, as it was, and the light, the weather and the air let go
    end() {
      if (!SUMMIT.on) return; SUMMIT.on = false;
      g.acts.endPose(0); H.stopActions(0); sitting = false; delete P.updateCamera;
      P.spawn(home.x, home.z); P.pos.y = home.y; P.yaw = home.yaw; P.root.rotation.y = home.yaw; P.camYaw = home.cam; P.camPitch = home.pitch; P.camDist = home.dist;
      S.time = home.time; S.timeScale = home.scale; CLOUDS.MTN.hold = null; setWeather(null); snapWeather(); ATMO.focus.value = focus0;
      if (g.save === noSave) g.save = save0;   // (unless something has taken saving away meanwhile: a new trial begun over the old)
    },
  };
  return scene;
}
