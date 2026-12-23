// Sleeping and waking (the player, 2 Dec). Waking in bed puts the hero beside it, on its floor, inside the room, never
// in or through a wall or the furniture ("I slept in my bed and then the next morning… I just went through the wall"):
// beds against either wall, in corners, in an alcove too narrow to get out at the side, boxed in by a chest; and the
// same after a fall, waking at the bed. The night itself: the camera out over the house, the clock run on to morning in
// some nine seconds, the weather as it was, a saying of the Greeks in the middle of the screen, no shader compiled on
// the way; a pause holds it, a blow breaks it off. And a new trial's first waking: lying in the grass, getting up slowly,
// and only then yours to move.
import { LIB } from '../lib/building.mjs';

const FLAT = `const flat = (x0, z0) => { for (let r = 0; r < 400; r += 7) for (let a = 0; a < 6.28; a += 0.5) { const x = x0 + r * Math.cos(a), z = z0 + r * Math.sin(a), h = AG.heightAt(x, z); let ok = h > 2; for (const [u, v] of [[-10, -10], [10, -10], [-10, 10], [10, 10], [0, 0]]) if (Math.abs(AG.heightAt(x + u, z + v) - h) > 0.5) ok = false; if (ok) return { x, z, y: h }; } return null; };
  const clearAround = (x, z, r) => { for (const q of [...g.colliders.near(x, z, r)]) if (q.ref?.cx !== undefined) { AG.veg.remove(q.ref.cx, q.ref.cz, q.ref.i); g.colliders.removeOne(q); } };`;
// a house of your own: walls round a 6 m room, a floor over it at 3 m for its roof; extra: more put there, then the bed
const HOUSE = (extra, bed) => `${LIB} floors(); walls(); for (const [a, b] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) put('floor', a, 3, b); ${extra}
  const bed = put('bed', ${bed}); window._bed = bed; B.sel = null; if (B.ghost) AG.scene.remove(B.ghost); B.ghost = null; const st = W(0, 0, 1.2); P.spawn(st.x, st.z); P.pos.y = H.y; await frames(5);`;
// where he stands now, against the bed and the room: in the room, on its floor, clear of every collider (walls, the bed,
// the chest), within a couple of metres of the bed and with no wall between
const WHERE = `const bd = window._bed, L = local(P.pos); let room = 9; for (const o of g.colliders.near(P.pos.x, P.pos.z, 2)) { if (o.h !== undefined && (P.pos.y > (o.y ?? -1e9) + o.h - 0.3 || P.pos.y + 1.7 < (o.y ?? -1e9))) continue; room = Math.min(room, Math.hypot(P.pos.x - o.x, P.pos.z - o.z) - o.r - 0.38); }
  const d = Math.hypot(P.pos.x - bd.pos.x, P.pos.z - bd.pos.z), wall = B.rayBlock(new V(bd.pos.x, H.y + 1.2, bd.pos.z), new V(P.pos.x, H.y + 1.2, P.pos.z));
  const where = { at: [+L[0].toFixed(2), +L[2].toFixed(2)], y: +(P.pos.y - H.y).toFixed(2), room: +room.toFixed(2), bed: +d.toFixed(2), wall }, beside = Math.abs(L[0]) < 2.85 && Math.abs(L[2]) < 2.85 && Math.abs(P.pos.y - H.y) < 0.2 && room > -0.02 && d < 2.6 && wall === null;`;
// waking at the bed as after a fall (acts.wakeAtBed: lying in it a moment, then up), to the end; true or why not
const WAKE = `AG.S.bed = { x: 0, z: 0, bx: bed.pos.x, bz: bed.pos.z }; if (!g.acts.wakeAtBed(AG.S.bed)) return 'no waking at the bed';
  const lie = g.acts.pose?.lie?.sleep; if (!(await until(() => !g.acts.pose && !P.seat, 30000))) return 'still ' + g.acts.pose?.kind; await frames(20); ${WHERE}
  return beside || JSON.stringify({ ...where, lie });`;

export default {
  name: 'Sleep and waking',
  viewport: { w: 1280, h: 720 },
  async run(t) {
    await t.step('flat open ground, the sleeping and getting-up clips (and their mirrors) in', `${FLAT} for (const c of [...g.creatures.list]) g.creatures.remove(c); const f = flat(30, 20); if (!f) return 'no flat ground'; clearAround(f.x, f.z, 12); P.spawn(f.x - 8, f.z - 8);
      window._H = { x: f.x, z: f.z, y: f.y + 0.05, R: 0.4 }; for (const n of ['sleep', 'getUp', 'sleepM', 'getUpM']) P.hero.has(n); return (await until(() => ['sleep', 'getUp', 'sleepM', 'getUpM'].every((n) => P.hero.has(n)), 15000)) || 'clips missing';`);
    // ---- waking in tight rooms (bed: house x, y, z, turn; the pillow at the bed's -z)
    const rooms = [
      ['its left side against a wall', '', '-2.3, 0, 0'],
      ['its right side against a wall', '', '2.3, 0, 0'],
      ['in a corner, the head to the wall', '', '-2.3, 0, -1.85'],
      ['in the opposite corner, turned round', '', '2.3, 0, 1.85, Math.PI'],
      ['in an alcove too narrow to get out at the side', "put('wall', -1.05, 0, -1.5, Math.PI / 2);", '-2.03, 0, -1.85'],
      ['a chest against its open side', "put('chest', -1.3, 0, 0.1, Math.PI / 2);", '-2.3, 0, 0'],
    ];
    for (const [name, extra, bed] of rooms) await t.step(`waking at a bed with ${name}: beside it, inside, clear of everything`, `${HOUSE(extra, bed)} ${WAKE}`);
    await t.shot('woken-in-the-alcove');
    // ---- the night: lying down on the bed against the left wall, at night, in the rain
    // (three pictures of it on the way, taken from here while the night runs on in the page)
    const pictures = (async () => { for (let i = 0; i < 3; i++) { if (!(await t.page.waitForFunction(() => window._shoot, null, { timeout: 90000 }).catch(() => null))) return; await t.shot(`night-${i}`); await t.page.evaluate(() => { window._shoot = false; }); } })();
    const night = t.step('a night in bed: the camera out over the house, the clock run on to morning in some nine seconds, swinging round the house, the rain on, a saying shown', `${HOUSE('', '-2.3, 0, 0')}
      const WE = AG.WEATHER; AG.setWeather(null); WE.type = 'lightRain'; AG.snapWeather(); WE.timer = 30; await frames(3);
      const { MORNING } = await import('/src/game/night.js'); AG.S.time = 0.8; AG.S.timeScale = 1; const day = AG.S.day; P.stats.remove('rested'); P.stats.remove('wet'); await frames(30);   // (dry to begin with: a shower may have caught him before the house stood; under its roof he stays so)
     
      const progs = AG.renderer.info.programs.length; window._shots = []; WE.type = 'lightRain'; WE.timer = 1; B.sleep(bed); const N = g.acts.cine, u0 = AG.S.time; if (!N?.W) return 'no night: ' + g.acts.pose?.kind + ' · ' + [...document.querySelectorAll('.toast')].map((e) => e.textContent).slice(-2).join(' | ');   // (left to itself, a new sky would be rolled a second from now)
      let far = 0, out = false, said = 0, bare = false, ran = null, morn = null;
      // (measured every frame, the pictures taken meanwhile or not)
      const look = () => { const c = AG.camera.position, L = local(c); far = Math.max(far, c.distanceTo(bed.pos)); if (Math.abs(L[0]) > 3.2 || Math.abs(L[2]) > 3.2 || L[1] > 3.3) out = true;
        said = Math.max(said, +document.getElementById('saying').style.opacity); bare ||= document.body.classList.contains('bare');
        if (ran === null && AG.S.time > u0 + 0.002) ran = N.t; if (morn === null && AG.S.day === day + 1 && AG.S.time >= MORNING - 1e-6) morn = N.t; if (!N.done) requestAnimationFrame(look); };
      requestAnimationFrame(look);
      while (!N.done) { await frames(1); if (window._shots.length < 3 && N.t > [3.5, 6.5, 9.5][window._shots.length]) { window._shots.push(N.t); window._shoot = true; await until(() => !window._shoot, 20000); } }
      const el = document.getElementById('saying'), gr = el.querySelector('.gr').textContent, en = el.querySelector('.en').textContent, { SAYINGS } = await import('/src/game/sayings.js'), { carved } = await import('/src/game/night.js');
      const known = SAYINGS.some((s) => carved(s.gr) === gr && s.en === en), secs = morn - ran;
      window._night = { far: +far.toFixed(1), out, said, bare, secs: +secs.toFixed(2), day: AG.S.day - day, time: +AG.S.time.toFixed(3), weather: WE.type, rain: +WE.k.rain.toFixed(2), forced: WE.forced, progs: AG.renderer.info.programs.length - progs, known, gr };
      return (far > 10 && out && said > 0.99 && bare && secs >= 8 && secs <= 9.5 && known && /^[Α-Ω ,.·’;]+$/.test(gr)) || JSON.stringify(window._night);`);
    await Promise.all([night, pictures]);
    await t.step('…the morning came: a day on, the hour just after sunrise, and he slept rested', `const n = window._night, { MORNING } = await import('/src/game/night.js'); return (n.day === 1 && Math.abs(n.time - MORNING) < 0.004 && P.stats.has('rested') && AG.S.timeScale === 1) || JSON.stringify({ ...n, rested: P.stats.has('rested'), scale: AG.S.timeScale });`);
    await t.step('…the weather as it was: the rain fell on and no new sky was rolled', `const n = window._night; return (n.weather === 'lightRain' && n.rain > 0.3) || JSON.stringify(n);`);
    await t.step('…no shader was compiled on the way', `const n = window._night; return n.progs === 0 || n.progs + ' programs linked during the night';`);
    await t.step('…and he got up beside the bed, inside, the camera back with him and the HUD back', `const H = window._H, R = H.R, local = (p) => { const dx = p.x - H.x, dz = p.z - H.z; return [dx * Math.cos(R) - dz * Math.sin(R), p.y - H.y, dx * Math.sin(R) + dz * Math.cos(R)]; }; await until(() => !g.acts.pose && !P.seat, 20000); await frames(20); ${WHERE}
      return (beside && !Object.hasOwn(P, 'updateCamera') && !document.body.classList.contains('bare') && AG.camera.position.distanceTo(P.pos) < 8) || JSON.stringify({ ...where, cam: Object.hasOwn(P, 'updateCamera'), bare: document.body.classList.contains('bare') });`);
    // ---- a pause holds the night; a blow breaks it off
    await t.step('paused mid-night, the clock, the camera and the saying hold; let go, the night goes on to morning', `${HOUSE('', '2.3, 0, 0')} AG.setWeather('clear'); AG.S.time = 0.75; const day = AG.S.day; B.sleep(bed); const N = g.acts.cine;
      if (!(await until(() => N.t > 3, 20000))) return 'the night did not run'; g.pause(true); await frames(2); const a = { t: N.t, time: AG.S.time, cam: AG.camera.position.clone(), op: document.getElementById('saying').style.opacity };
      await sleep(1500); const held = N.t === a.t && AG.S.time === a.time && AG.camera.position.distanceTo(a.cam) < 1e-6 && document.getElementById('saying').style.opacity === a.op && !document.getElementById('pause').classList.contains('hidden');
      g.pause(false); const done = await until(() => N.done && !g.acts.pose, 30000); await frames(10); ${WHERE}
      return (held && done && AG.S.day === day + 1 && beside) || JSON.stringify({ held, done, day: AG.S.day - day, ...where });`);
    await t.step('a blow on the sleeper wakes him: the clock stops where it got to, no rest from it, up beside the bed', `${HOUSE('', '-2.3, 0, -1.85')} AG.S.time = 0.8; const day = AG.S.day; P.stats.remove('rested'); B.sleep(bed); const N = g.acts.cine;
      if (!(await until(() => N.t > 3.5, 20000))) return 'the night did not run'; g.acts.hurt(4); const at = AG.S.time; await frames(5); const held = Math.abs(AG.S.time - at) < 0.002;
      const done = await until(() => N.done && !g.acts.pose, 15000); await frames(10); ${WHERE}
      return (held && done && !P.stats.has('rested') && (AG.S.day === day || AG.S.time < 0.03) && N.t < 7.5 && beside) || JSON.stringify({ held, done, rested: P.stats.has('rested'), time: AG.S.time, nt: N.t, ...where });`);
    // ---- after a fall: waking at the bed whose spawn point was set
    await t.step('fallen, he wakes at his bed: in it, then up beside it on its clear side, slowly', `${HOUSE('', '-2.3, 0, 0')} AG.S.time = 0.3; B.sleep(bed); const sp = AG.S.bed; if (!(sp?.bx !== undefined)) return 'no spawn point set: ' + JSON.stringify(sp);
      P.spawn(P.pos.x + 20, P.pos.z); await frames(5); P.stats.damage(9999); if (!(await until(() => !P.dead && g.acts.pose, 15000))) return 'not woken at the bed: ' + JSON.stringify({ dead: P.dead, pose: g.acts.pose?.kind });
      const lying = g.acts.pose.kind === 'sleep' && Math.hypot(P.pos.x - bed.pos.x, P.pos.z - bed.pos.z) < 1.2; await until(() => !g.acts.pose && !P.seat, 20000); await frames(20); ${WHERE}
      return (lying && beside) || JSON.stringify({ lying, ...where });`);
    // ---- a new trial's first waking (as ui/title.js starts it), in the grass where the trial begins
    await t.step('a new trial: he lies asleep in the grass, a move waits, he gets up slowly and only then is he yours', `for (const q of [...B.placed]) B.remove(q, false); const { START } = await import('/src/world/sites.js'), I = (await import('/src/input.js')).input;
      P.spawn(START.x, START.z); P.camYaw = START.yaw; P.yaw = P.camYaw + Math.PI; AG.S.time = 0.06; await until(() => AG.terrain.pending === 0, 30000); await frames(20); const p0 = P.pos.clone();
      const ready = g.acts.rouse(); await until(() => ready() >= 1, 9000); const p = g.acts.pose, R = g.acts.cine; if (p?.kind !== 'sleep') return 'not lying: ' + p?.kind;
      await until(() => R.t > 0.5, 10000); const low = AG.camera.position.y - P.pos.y < 1.3 && AG.camera.position.distanceTo(P.pos) < 3.5; I.keys.KeyW = true;
      let stood = null, maxMove = 0; while (g.acts.pose === p || P.seat) { await frames(1); if (P.seat) maxMove = Math.max(maxMove, P.pos.distanceTo(p0)); if (R.t > 20) break; } stood = R.t; await frames(90); const moved = P.pos.distanceTo(p0); I.keys.KeyW = false;
      return (low && stood > 4.5 && stood < 8 && maxMove < 1.2 && moved > maxMove + 0.5 && R.done) || JSON.stringify({ low, stood, maxMove, moved, done: R.done });`);
  },
};
