// Olympos from afar (index.html?olympos, the dev page's Olympos tab; only where the game is served from this computer or
// the local network: main.js). Straight into the world at a lookout on Olympos, no title, film or owl, saving off, to
// judge the far ground (world/farmap.js) without starting a game each time: B the far texels on and off (before and
// after, in the same view), L the light's steps, H the hour, V the lookout (nearer or further). It starts flying over the
// lookout, above its trees: F9 lands.
import { TOPICS } from '../game/owl.js';
import { SITES } from '../world/sites.js';
import { heightAt, biomeWeights } from '../world/gen.js';
import { treeDensity } from '../world/flora.js';
import { setWeather, snapWeather } from '../world/weather.js';
import { DAY_FRACTION } from '../world/sky.js';
import { FARMAP } from '../world/farmap.js';
import { teleportTo } from '../ui/devmenu.js';

const STEPS = [[4, '4 steps'], [3, '3 steps'], [2, '2 steps'], [0, 'smooth']], HOURS = [[16.5, '16:30'], [8, '08:00'], [12, 'noon'], [19.3, 'dusk']], VIEWS = [650, 1100, 400];
const hourT = (h) => ((h - 6) / 15) * DAY_FRACTION;   // (06:00 to 21:00 the day: main.js clockText)

export function olympos(g) {
  const P = g.player, L = { steps: 0, hour: 0, view: 0 }, spots = [];
  // a lookout d metres from the peak: high, open ground with the least wood between it and the mountain
  function lookout(d) {
    const s = SITES.peak; let best = null;
    for (let a = 0; a < 6.28; a += 0.05) for (let r = d - 120; r <= d + 120; r += 20) {
      const x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r, h = heightAt(x, z); if (h < 4) continue;
      let wood = 0; for (let q = 10; q <= 90; q += 10) { const px = x + ((s.x - x) / r) * q, pz = z + ((s.z - z) / r) * q; wood += treeDensity(px, pz, heightAt(px, pz), biomeWeights(px, pz)); }
      const sc = h - wood * 4000; if (!best || sc > best.sc) best = { x, z, sc };
    }
    return best;
  }
  function go() {
    const s = SITES.peak, p = spots[L.view] ||= lookout(VIEWS[L.view]); teleportTo(g, p.x, p.z); g.S.bed = { x: p.x, z: p.z };
    P.camYaw = Math.atan2(p.x - s.x, p.z - s.z); P.yaw = P.camYaw + Math.PI;
    // (flying, 35 m up, over the trees round the lookout: F9 lands, WASD and the mouse look about)
    g.setFly(true); g.fly.pos.set(p.x, heightAt(p.x, p.z) + 35, p.z); g.fly.yaw = P.camYaw; g.fly.pitch = 0.02;
  }
  function apply() {
    FARMAP.steps.value = STEPS[L.steps][0]; g.S.timeScale = 0; g.S.time = hourT(HOURS[L.hour][0]); setWeather('clear'); snapWeather();
    label.innerHTML = `<b>Far texels ${FARMAP.on.value ? 'ON' : 'OFF'}</b> · light ${STEPS[L.steps][1]} · ${HOURS[L.hour][1]} · ${VIEWS[L.view]} m off<br><span>B before / after · L light · H hour · V lookout</span>`;
  }
  const label = document.createElement('div');
  label.style.cssText = 'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:50;padding:6px 14px;font:600 14px/1.45 "Alegreya Sans",sans-serif;color:#f3ead6;background:rgba(14,12,10,.78);border:1px solid rgba(255,255,255,.18);border-radius:7px;text-align:center;pointer-events:none';
  document.body.append(label);
  // (heard before the game's own keys)
  addEventListener('keydown', (e) => {
    const k = { KeyB: 'b', KeyL: 'l', KeyH: 'h', KeyV: 'v' }[e.code]; if (!k || e.repeat || document.activeElement?.tagName === 'INPUT') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (k === 'b') FARMAP.on.value = 1 - FARMAP.on.value; else if (k === 'l') L.steps = (L.steps + 1) % STEPS.length; else if (k === 'h') L.hour = (L.hour + 1) % HOURS.length; else { L.view = (L.view + 1) % VIEWS.length; go(); }
    apply();
  }, true);
  // the start: a fresh trial, the owl's say all heard (she never comes), no guided steps, nothing to fight
  g.owl.st.done = Object.keys(TOPICS); g.owl.st.queue = []; g.owl.st.met = true; g.owl.want = () => {}; g.owl.hint = () => {};
  g.guide?.set(false); g.S.peaceful = true; g.weatherRain = () => 0;
  go(); apply();
  if (window.AG) window.AG.olympos = { go, apply, L, FARMAP };   // (for the tests)
}
