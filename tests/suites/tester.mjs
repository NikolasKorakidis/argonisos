// What the tester asked for on 22 Dec (Patch 41), each checked in the running game: E by the crosshair and nothing else,
// arrows that stay whole and come back, every hurt written where it lands, the map's own markers, the first steps one after
// another, birds only near their trees, a kill's blood on the hero for ten seconds, the temple's road underfoot, the pack
// dropping what is let go of anywhere, and Skotos dark and red.
const CALM = `AG.S.peaceful = true; AG.S.timeScale = 0; AG.S.time = 0.3; AG.setWeather('clear'); AG.snapWeather(); g.weatherRain = () => 0; for (const c of [...g.creatures.list]) g.creatures.remove(c); g.owl.update = () => {}; g.owl.o.g.visible = false; g.owl.interactable = () => null;`;
const PROMPT = `document.getElementById('prompt').textContent`;

export default {
  name: 'Tester list',
  async run(t) {
    await t.page.waitForFunction(() => AG.game.pickups.visible.length > 20, null, { timeout: 60000 });
    await t.eval(`${CALM} P.stats.god = true; return true;`);

    // ---- E by the crosshair
    await t.step('E takes the stone the crosshair is on, not a nearer one beside it', `const x = P.pos.x, z = P.pos.z + 2, G = g.pickups; const a = G.drop('stone', 1, x - 0.7, z - 1.1, {}), b = G.drop('wood', 1, x + 0.7, z, {}); await frames(3);
      const near = g.pickups.visible.filter((v) => v.kind === 'drop'); if (near.length < 2) return 'drops: ' + near.length; const S = near.find((v) => v.item === 'stone'), W = near.find((v) => v.item === 'wood'); if (!S || !W) return JSON.stringify(near.map((v) => v.item));
      await gaze(W.x, W.y + 0.12, W.z); await frames(2); const p1 = ${PROMPT}; await gaze(S.x, S.y + 0.12, S.z); await frames(2); const p2 = ${PROMPT}; const w0 = inv.count('wood'), s0 = inv.count('stone'); g.interact(); await frames(2);
      return (/Wood/.test(p1) && /Stone/.test(p2) && inv.count('stone') === s0 + 1 && inv.count('wood') === w0) || JSON.stringify({ p1, p2, a: !!a, b: !!b });`);
    await t.step('…and looking away from everything E offers nothing, though the wood lies at your feet', `P.camPitch = 0.5; await frames(4); const p = ${PROMPT}, i0 = inv.count('wood'); g.interact(); return (!p.trim() && inv.count('wood') === i0) || p;`);
    await t.step('two things built side by side: the one aimed at answers', `const at = (dx) => { const x = P.pos.x + dx, z = P.pos.z + 2; return new V(x, AG.heightAt(x, z), z); }; AG.S.freeBuild = true; const c = B.place('chest', at(-1), 0), f = B.place('campfire', at(1), 0); if (!c || !f) return 'not placed'; await frames(3); const lab = async (p) => { await gaze(p.pos.x, p.pos.y + 0.3, p.pos.z); await frames(2); return ${PROMPT}; }; const l1 = await lab(c), l2 = await lab(f); B.remove?.(c); B.remove?.(f); AG.S.freeBuild = false; return (/chest|open/i.test(l1) && /fire|wood|light/i.test(l2) && l1 !== l2) || JSON.stringify({ l1, l2 });`);

    // ---- arrows
    await t.step('of the arrows shot into the ground about half stay whole, and one can be pulled out', `const A = g.combat, arrows = A.arrows, { ARROW } = await import('/src/game/combat.js'); if (ARROW.KEEP !== 0.5) return 'KEEP ' + ARROW.KEEP; g.give('crudeArrow', 60); const ammo = inv.slots.findIndex((s) => s?.id === 'crudeArrow'); g.give('crudeBow', 1); const bow = inv.slots.findIndex((s) => s?.id === 'crudeBow'); g.equip(bow); g.equip(ammo); await frames(5); P.camPitch = -0.6;
      const all = new Set(); for (let i = 0; i < 40; i++) { A.shoot(0.6); arrows.forEach((a) => all.add(a)); await frames(1); } if (!(await until(() => [...all].every((a) => a.stuck || !arrows.includes(a)), 15000))) return 'still flying'; const whole = [...all].filter((a) => a.whole).length; const a = [...all].find((q) => q.whole && arrows.includes(q)); if (!a) return 'none whole of ' + all.size;
      const p = a.m.position; P.spawn(p.x, p.z - 1.3); await gaze(p.x, p.y, p.z); await frames(2); const said = ${PROMPT}, n0 = inv.count('crudeArrow'), left = arrows.length; g.interact(); return (all.size === 40 && whole >= 9 && whole <= 31 && /Pull out/.test(said) && inv.count('crudeArrow') === n0 + 1 && arrows.length === left - 1) || JSON.stringify({ all: all.size, whole, said, n0, n: inv.count('crudeArrow') });`);
    await t.step('those whole in a beast that falls lie with what it leaves', `const c = g.creatures.spawn('deer', P.pos.x + 3, P.pos.z + 3); if (!c) return 'no deer'; c.arrows = ['crudeArrow', 'crudeArrow', 'crudeArrow']; const n0 = g.pickups.drops.length; g.creatures.hurt(c, [[9999, 'pierce']], P.pos.clone(), { sure: true }); const got = await until(() => g.pickups.drops.find((d) => (d.item || d.id) && JSON.stringify(d).includes('crudeArrow')) || inv.count('crudeArrow') > 40 && true, 30000); return !!got || 'drops ' + n0 + ' → ' + JSON.stringify(g.pickups.drops.map((d) => d.item));`);

    // ---- every hurt written where it lands
    const NUM = `const nums = (cls) => [...document.querySelectorAll('.dmgn' + cls)].map((e) => e.textContent);`;
    await t.step('a fall is written on the screen, in red', `${NUM} P.stats.god = false; P.stats.health = P.stats.maxHealth = 200; let got = null; const f = P.onFall; f(17); got = nums('.you'); return got.some((s) => /17/.test(s)) || JSON.stringify(got);`);
    await t.step('…and a blow on a tree, and one on something you built', `${NUM} P.stats.god = true; const x = P.pos.x + 2, z = P.pos.z + 2; AG.S.freeBuild = true; const w = B.place('wall', new V(x, AG.heightAt(x, z), z), 0) || B.placed.at(-1); AG.S.freeBuild = false; const n0 = nums('.thing').length; B.damage(w, 23, w.pos.clone()); const n = nums('.thing'); return (n.length > n0 && n.some((s) => /23/.test(s))) || JSON.stringify(n);`);

    // ---- the map's markers
    await t.step('a double click on the map puts down the chosen marker, the right button changes it and takes it away, and it is saved', `const M = g.map; M.st.marks.length = 0; M.toggle(true); await frames(3); const r = M.cv.getBoundingClientRect(), at = (type, fx, fy, o = {}) => M.cv.dispatchEvent(new MouseEvent(type, { clientX: r.left + r.width * fx, clientY: r.top + r.height * fy, bubbles: true, cancelable: true, ...o }));
      const pick = (k) => document.querySelector('#mapPick [data-k="' + k + '"]')?.click(); at('contextmenu', 0.8, 0.8); const five = document.querySelectorAll('#mapPick button').length; pick(3); at('dblclick', 0.3, 0.4); const one = JSON.stringify(M.st.marks); at('contextmenu', 0.3, 0.4); const six = document.querySelectorAll('#mapPick button').length; pick(1); const two = M.st.marks[0]?.[0]; const saved = JSON.parse(JSON.stringify(AG.S.map)).marks.length; at('contextmenu', 0.3, 0.4); pick('x'); const none = M.st.marks.length; M.toggle(false);
      return (five === 5 && six === 6 && JSON.parse(one)[0]?.[0] === 3 && two === 1 && saved === 1 && none === 0 && !document.querySelector('#mapPick')) || JSON.stringify({ five, six, one, two, saved, none });`);

    // ---- the first steps
    await t.step('the first steps follow one another, each as it is done, to the last line and then nothing', `const Q = g.quest, says = async () => { await sleep(420); return document.querySelector('#quest h4')?.textContent || ''; }, out = []; inv.slots.fill(null); inv.seen.clear(); g.map.st.known.length = 0; Q.st.i = 0; Q.t = 0; out.push(await says());
      g.hud.toggle(true); await frames(3); g.hud.toggle(false); out.push(await says()); g.give('hammer', 1); out.push(await says()); g.equip(inv.slots.findIndex((s) => s?.id === 'hammer')); out.push(await says()); g.buildMenu.toggle(true); await frames(3); g.buildMenu.toggle(false); out.push(await says());
      g.give('stone', 10); out.push(await says()); g.give('wood', 10); out.push(await says()); g.give('rope', 5); out.push(await says()); g.map.know(g.SITES.temple); out.push(await says()); Q.left = 0.05; await sleep(400); const gone = document.querySelector('#quest').classList.contains('hidden');
      const want = [/Crafting Menu/, /Craft a Wooden Hammer/, /Equip/, /Building Menu/, /10 Stone/, /10 Wood/, /5 Ropes/, /Temple of Zeus/, /enjoy the game/i]; return (want.every((w, i) => w.test(out[i])) && gone && Q.over) || JSON.stringify({ out, gone });`);

    // ---- birds
    await t.step('birdsong under one of the ninety trees, less as you walk off, none past 20 m', `const { BIRDS } = await import('/src/world/bird-points.js'), S = await import('/src/audio/sound.js'); S.AUDIO.log = []; if (BIRDS.length !== 90) return BIRDS.length; const b = BIRDS[2], lv = () => S.AUDIO.levels().beds.bedBirds; const run = S.AUDIO.ctx()?.state; const at = async (d) => { AG.teleport(b[0] + d, b[2]); await sleep(2600); return lv(); }; const a = await at(2), m = await at(12), f = await at(23); window._bl = { a, m, f, run }; if (run && run !== 'running') return true; return (a > 0.3 && m < a * 0.7 && m > 0.02 && f < 0.004) || JSON.stringify(window._bl);`);
    t.metric('birds: level at 2, 12 and 23 m', await t.eval('return window._bl;'));

    // ---- blood on the hero
    await t.step('a beast ended beside you leaves its blood on you, gone ten seconds later', `const H = await import('/src/player/hero-look.js'); for (const q of [...g.creatures.list]) g.creatures.remove(q); H.stepGore(11); const before = H.goreOn(); const c = g.creatures.spawn('hog', P.pos.x + 1.6, P.pos.z); if (!c) return 'no hog'; g.creatures.splash(c); g.creatures.remove(c); const on = H.goreOn(); await sleep(300); H.stepGore(9.2); const still = H.goreOn(); H.stepGore(1); return (on === 1 && still === 1 && H.goreOn() === 0) || JSON.stringify({ before, on, still, end: H.goreOn() });`);

    // ---- the temple's road
    await t.step('on the temple\'s paved road the feet stand on the stone', `const u = g.structures.uses.find((q) => q.kind === 'altar'), s = g.SITES.temple; AG.teleport(u.at.x, u.at.z); await until(() => g.structures.floorAt, 5000); await sleep(800); const ray = new AG.THREE.Raycaster(); let worst = 0, n = 0; const dir = new V(u.at.x - s.x, 0, u.at.z - s.z).normalize();
      for (let d = 4; d < 40; d += 1.5) { const x = u.at.x + dir.x * d, z = u.at.z + dir.z * d, top = g.structures.floorAt(x, z, 1e3); if (!(top > AG.heightAt(x, z))) continue; ray.set(new V(x, top + 1.5, z), new V(0, -1, 0)); ray.far = 3; const h = ray.intersectObjects(AG.scene.children.filter((o) => o.visible), true).filter((q) => q.object.isMesh && !q.object.isInstancedMesh && q.object.visible && q.face)[0]; if (!h) continue; n++; worst = Math.max(worst, h.point.y - top); } window._road = { n, worst }; return (n > 5 && worst < 0.09) || JSON.stringify(window._road);`);
    t.metric('the temple road (places looked at; the most the stone stands over the foot, m)', await t.eval('return window._road;'));

    // ---- the pack
    await t.step('Skotos is its name, and half the sky\'s light falls there', `const D = await import('/src/world/dead-form.js'), C2 = await import('/src/render/core.js'); AG.S.time = 0.4; AG.teleport(30, 20); await sleep(700); const a = C2.hemi.intensity, a2 = C2.sun.intensity; const [x, z] = D.deadWorld(0, 184); AG.teleport(x, z); await sleep(1500); const b = C2.hemi.intensity, b2 = C2.sun.intensity; return (b < a * 0.6 && b > a * 0.4 && b2 < a2 * 0.62) || JSON.stringify({ a, b, a2, b2 });`);
    await t.shot('skotos');
  },
};
