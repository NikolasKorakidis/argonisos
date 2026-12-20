// The fight arena (index.html?arena, src/dev/arena.js): it opens straight into the world, the hero in the best armour with
// every weapon, tool, shield and arrow in the pack, on full food, without the title, the creator or the owl; it never
// reads or writes the player's save, only wears the look made in it; its panel opens and closes on its key and frees
// the mouse only while it's open, what's typed in it never reaching the game; every creature can be called up and
// struck down with the sword; both bosses come through the trial's own summons, break their arenas, fall, and are
// reset with their arenas stood up again, twice over; the notes are kept with what was being fought and copied out.
const KEY = 'argonisos.world.v1';
// a save made elsewhere, as the player's would be: a woman's look, and a marker the arena must leave exactly as it is
const SAVE = JSON.stringify({ v: 1, world: 7, at: 1, marker: 'the player\'s own', S: { time: 0.3, day: 4 }, player: { x: 1, z: 2, look: { body: 'woman', hair: 'bun', hairColour: 'black' } }, inv: { slots: [] } });
// in the page: kill c with the sword, held in front of you and still (the arena's peaceful AI), a swing at a time
const SWORD = `const swordDown = async (c) => { let n = 0; while (!c.dead && n < 80) { c.pos.set(P.pos.x + Math.sin(P.yaw) * (1.1 + c.T.r), c.pos.y, P.pos.z + Math.cos(P.yaw) * (1.1 + c.T.r)); g.combat.strike(g.ITEMS.lightstoneSword); n++; await frames(1); } return n; };`;
// in the page: the boss called (the arena's own button), waited for until it has landed and its arena has broken
const SUMMON = (boss, site) => `const A = g.arena, T = g.trial; if (!A.fight('${boss}')) return 'not called'; const came = await until(() => T.boss && !T.arrival && T.boss.type === '${boss}', 20000); if (!came) return 'it never came: ' + JSON.stringify({ calling: T.calling, arrival: !!T.arrival });
  const R = g.structures.ruins['${site}']; return (R.broken && T.st.broken?.['${site}'] && g.colliders.groups.has('rubble:${site}') && !g.colliders.groups.has('ruin:${site}') && AG.WEATHER.forced === 'thunder') || JSON.stringify({ broken: R.broken, st: T.st.broken, weather: AG.WEATHER.forced });`;
// ...struck down (as the player's blows: they count in the readouts; sure: straight through the Minotaur's turning to stone, which has a suite of its own, minotaur.mjs), its death and Zeus's bolt then seen through (wait)
const KILL = (boss, wait) => `const c = g.trial.boss; if (!c) return 'no boss'; let n = 0; while (!c.dead && n < 60) { g.creatures.hurt(c, [[500, 'pierce']], P.pos, { sure: true }); n++; await frames(2); }
  if (!c.dead || !g.trial.st.down['${boss}']) return 'not down: ' + c.hp; if (g.arena.R.kill?.name !== c.T.name) return 'no kill read: ' + JSON.stringify(g.arena.R.kill);
  ${wait ? 'const gone = await until(() => !g.trial.dying, 60000); if (!gone) return \'Zeus never took the body\';' : ''} return true;`;
// ...and the fight reset: nothing of it left, the arena standing as built, its walls' colliders back, ready to be called again
const RESET = (boss, site) => `g.arena.reset(); await frames(5); const T = g.trial, R = g.structures.ruins['${site}'], u = g.structures.uses.find((v) => v.kind === 'summon' && v.boss === '${boss}');
  const left = g.creatures.list.filter((c) => c.boss || c.summoned).length, ok = !T.boss && !T.dying && !T.calling && !T.st.down['${boss}'] && !T.st.paid?.['${boss}'] && !R.broken && !T.st.broken?.['${site}'] && R.wholeMeshes.length > 0 && R.wholeMeshes.every((m) => m.parent) && !R.debrisG.visible && !R.fallenG.visible
    && g.colliders.groups.has('ruin:${site}') && !g.colliders.groups.has('rubble:${site}') && !left && T.bar.classList.contains('hidden') && /Lay the tribute|altar asks/.test(T.interactable(u.at.clone()).label);
  return ok || JSON.stringify({ boss: !!T.boss, dying: !!T.dying, down: T.st.down, broken: R.broken, meshes: R.wholeMeshes.length, debris: R.debrisG.visible, ruin: g.colliders.groups.has('ruin:${site}'), left, label: T.interactable(u.at.clone())?.label });`;

// in the page: each of the boss's blows that hurts (trial.js runMove) made in turn, with creatures set in its way and one
// just out of it (the user, 2 Dec: "if any of the bosses' attacks hit the skeletons or any other enemies or living animals
// around, they kill them"). The AI held (the arena's peaceful AI) and the beast turned to its most open way, each blow is
// forced and run a frame at a time (a charge and a pounce carried along as they would carry it); then those in it are
// struck down by it (creatures.js caught), each for at least what it would deal you, a giant (which keeps its feet) for
// just that; the one out of it is untouched, and so is the beast. you: where you stand; in, out: [kind, metres ahead, to
// the side]
const CAUGHT = (boss) => `const A = g.arena, T = g.trial, c = T.boss, Cs = g.creatures, { MOVE } = await import('/src/game/trial.js'); if (!c) return 'no boss';
  const was = { god: A.A.god, freeze: A.A.freeze }; A.set('god', true); A.set('freeze', true); await until(() => !(c.intro > 0) && c.fall === undefined, 10000); T.calm(); await frames(3);
  let yaw = c.yaw, open = -1; for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, d = Cs.clearTo(c, a, 30); if (d > open + 0.5) { open = d; yaw = a; } }
  const o0 = c.pos.clone(), f = new V(Math.sin(yaw), 0, Math.cos(yaw)), sd = new V(f.z, 0, -f.x), at = (a, s) => [o0.x + f.x * a + sd.x * s, o0.z + f.z * a + sd.z * s];
  const DMG = { slam: MOVE.slam.dmg, sweep: c.T.dmg, throw: [24, 34], charge: MOVE.charge.dmg }, CF = c.T.think ? await import('/src/game/chimera-fight.js') : null; if (CF) for (const k in CF.FIGHT) DMG[k] = CF.FIGHT[k].dmg;   // (the Chimera's own: game/chimera-fight.js)
  const BL = ${JSON.stringify(boss === 'minotaur' ? [
    { k: 'slam', w: 0.95, you: [-22, 0], in: [['skeleton', 6.5, 0], ['deer', 6.5, 2.2], ['hog', 8, -2], ['giant', 5, -5]], out: [['fox', 30, 0]] },
    { k: 'sweep', w: 1, you: [-16, 8], in: [['skeleton', 5, 0], ['deer', 6, 2.5], ['hog', 7, -2.5]], out: [['fox', -6, 0]] },
    { k: 'throw', w: 0.65, you: [26, 0], in: [['skeleton', 23, 0], ['deer', 22, 0.6], ['hog', 23.5, -0.5]], out: [['fox', 22, 8]] },
    { k: 'charge', w: 1.3, you: [45, 0], in: [['skeleton', 7, 0], ['deer', 11, 0.8], ['hog', 15, -0.8]], out: [['fox', 11, 7]] }]
  : [
    { k: 'bite', you: [-30, 10], in: [['skeleton', 8, 0], ['deer', 8.4, 1], ['hog', 7.6, -1]], out: [['fox', 8, 7]] },
    { k: 'claws', you: [-30, 10], in: [['skeleton', 6, 0], ['deer', 6, 3], ['hog', 7, -2], ['dryad', 5, 1]], out: [['fox', 3, 11]] },
    { k: 'sting', you: [-11.5, 2], in: [['skeleton', -12, 2.8], ['deer', -11, 1], ['hog', -12.3, 1.5]], out: [['fox', -12, 9]] },
    { k: 'sweep', you: [-30, 10], in: [['skeleton', -9, -4], ['deer', -12, 0], ['hog', -8, 6]], out: [['fox', 10, 0]] },
    { k: 'breath', you: [-30, 10], in: [['skeleton', 12, 0], ['deer', 16, 1], ['hog', 20, -1], ['dryad', 14, -1]], out: [['fox', 31, 0]] },
    { k: 'pounce', you: [18, 0], in: [['skeleton', 17, 1.5], ['deer', 18, -2], ['hog', 19, 2], ['dryad', 16, -1]], out: [['fox', 18, 13]] }])};
  const bad = [], seen = {}, h0 = Cs.hurt;
  for (const b of BL) {
    for (const q of [...Cs.list]) if (!q.boss) Cs.remove(q);
    c.pos.copy(o0); c.move = null; c.state = 'chase'; c.hitT = 0; c.tired = 0; c.yaw = yaw; c.body.obj.rotation.y = yaw; c.body.obj.updateMatrixWorld(true);
    const [yx, yz] = at(...b.you); P.spawn(yx, yz); P.hv.set(0, 0, 0); await frames(3);
    const spawn = ([kind, x, z]) => { const v = Cs.spawn(kind, x, z, { level: 0, summoned: kind === 'skeleton' }); v.state = 'idle'; return v; };
    let ins, outs;
    ins = b.in.map(([kind, a, s]) => [kind, ...at(a, s)]); outs = b.out.map(([kind, a, s]) => [kind, ...at(a, s)]);
    const vs = ins.map(spawn), os = outs.map(spawn), hp0 = os.map((v) => v.hp), bh = c.hp, log = new Map();
    Cs.hurt = function (v, list, from, o = {}) { if (o.by) log.set(v, { n: list[0][0], by: o.by === c }); return h0.call(this, v, list, from, o); };
    const m = { k: b.k, ph: 0, ...(b.k === 'charge' ? { ph: 1, v: 2, run: 0, from: c.pos.clone(), dir: yaw } : {}), ...(CF ? {} : T.timed(c, b.k, b.w)) }; if (CF) CF.chimeraMove(T, c, b.k); else c.move = m; const M = c.move;
    for (let i = 0; i < 900 && c.move === M; i++) { await frames(1); const dt = 1 / 60;
      if (m.k === 'charge' && m.ph === 1) c.pos.addScaledVector(new V(Math.sin(m.dir), 0, Math.cos(m.dir)), m.v * dt);
      (CF ? CF.chimeraThink.bind(null, T) : T.runMove.bind(T))(...(CF ? [c] : [c, m]), dt, c.pos.distanceTo(P.pos), Math.atan2(P.pos.x - c.pos.x, P.pos.z - c.pos.z));
      if (c.ctl?.at) { c.pos.x = c.ctl.at.x; c.pos.z = c.ctl.at.z; }
      c.pos.y = Cs.groundAt(c.pos.x, c.pos.z, c.pos.y + 2); }
    c.move = null; await until(() => !g.combat.thorns.length, 5000); await until(() => vs.every((v) => v.dead || v.T.heavy), 2000); Cs.hurt = h0;
    for (const v of vs) { const e = log.get(v); let k = 1;
      if (b.k === 'slam') { const S = MOVE.slam, dd = Math.max(0, Math.hypot(v.pos.x - m.at.x, v.pos.z - m.at.z) - v.T.r); k = dd < S.core ? 1 : 1 - 0.75 * (dd - S.core) / (S.r - S.core); }
      const lo = DMG[b.k][0] * k * c.dmgK - 1e-6, hi = DMG[b.k][1] * k * c.dmgK + 1e-6;
      if (!e || !e.by) bad.push(b.k + ': the ' + v.type + ' in it was not struck');
      else if (v.T.heavy ? v.dead || e.n < lo || e.n > hi : !v.dead || e.n < lo) bad.push(b.k + ': the ' + v.type + ' struck for ' + e.n.toFixed(1) + ' (' + lo.toFixed(1) + '-' + hi.toFixed(1) + ' to you), ' + (v.dead ? 'dead' : 'standing')); }
    os.forEach((v, i) => { if (v.dead || v.hp !== hp0[i] || log.has(v)) bad.push(b.k + ': the ' + v.type + ' out of it was struck'); });
    if (c.hp !== bh || c.dead) bad.push(b.k + ': the beast struck itself');
    seen[b.k] = vs.map((v) => v.type + ' ' + (log.get(v)?.n.toFixed(0) ?? '-') + (v.dead ? ' †' : '')).join(', ');
  }
  for (const q of [...Cs.list]) if (!q.boss) Cs.remove(q); c.pos.copy(o0); c.move = null; A.set('freeze', was.freeze); A.set('god', was.god); await frames(3);
  return { bad, seen };`;

// in the page: an arrow of yours loosed from o along v (m/s), as the bow's own are (combat.js shoot), and waited for until
// it has stuck or struck
const ARROW = `const loose = async (o, v) => { const m = new AG.THREE.Group(); m.position.copy(o); g.scene.add(m); const a = { id: 'crudeArrow', m, v: v.clone(), life: 0, dmg: [[40, 'pierce']], k: 1, backstab: 1, knock: 0, stuck: false };
  g.combat.arrows.push(a); await until(() => a.stuck || !g.combat.arrows.includes(a), 3000); return { stuck: a.stuck, at: a.m.position.clone(), hit: !g.combat.arrows.includes(a) }; };`;
// The fight's rules (the audit, 4 Dec), against the Minotaur: Zeus's bolt can't be blocked; a rock in his hand goes when
// his move is broken off (carried past his leash, he walks home by his path, healing nothing, and comes on again); his
// dead come no more than three at once (TYPES help), a wave due at the cap let go by, each risen where a body fits
const RULES = [
  ['Zeus\'s bolt goes through a raised guard (nothing but getting out of its way holds lightning)', `const T = g.trial, c = T.boss, A = g.arena, { input } = await import('/src/input.js'); if (!c) return 'no boss';
    A.set('freeze', true); const st0 = T.storm; T.storm = () => {}; T.calm(); const x = c.pos.x + 30, z = c.pos.z; P.spawn(x, z); const pin = setInterval(() => { P.pos.x = x; P.pos.z = z; P.hv.set(0, 0, 0); }, 50);
    input.rmb = true; await until(() => P.blocking, 2000); const real = g.combat.hitPlayer; let r = null;
    g.combat.hitPlayer = function (cc, d, o) { const face = Math.abs(Math.atan2(Math.sin(Math.atan2(cc.pos.x - P.pos.x, cc.pos.z - P.pos.z) - P.yaw), Math.cos(Math.atan2(cc.pos.x - P.pos.x, cc.pos.z - P.pos.z) - P.yaw))) < 1.2, out = real.call(this, cc, d, o); if (!cc.T?.name) r = { out, blocking: P.blocking, face }; return out; };
    T.bolt(new V(P.pos.x + Math.sin(P.yaw), 0, P.pos.z + Math.cos(P.yaw)), { warn: 0.4 }); await until(() => r, 4000);
    g.combat.hitPlayer = real; input.rmb = false; clearInterval(pin); T.storm = st0; P.stats.health = P.stats.maxHealth;
    return (r && r.blocking && r.face && typeof r.out === 'number' && r.out > 0) || JSON.stringify(r);`],
  ['…a rock in his hand goes with the throw broken off; carried past his leash he walks home by his way, healing nothing, then comes on again', `const T = g.trial, c = T.boss, A = g.arena, Cs = g.creatures, a = c?.arena; if (!c) return 'no boss'; const R = a.fleeR ?? 105;   // (how far the fight reaches: the Labyrinth's is its own, trial.js)
    let u = null; for (let i = 0; i < 16 && !u; i++) { const q = (i / 16) * 6.283, ok = [20, 45, 85, 96, R, R + 10, R + 17].every((r) => AG.heightAt(a.x + Math.sin(q) * r, a.z + Math.cos(q) * r) > 1); if (ok) u = new V(Math.sin(q), 0, Math.cos(q)); } if (!u) return 'no dry ground out past his leash';
    const at = (r) => new V(a.x + u.x * r, 0, a.z + u.z * r), put = (r) => { const q = at(r); c.pos.set(q.x, Cs.groundAt(q.x, q.z, c.pos.y + 3), q.z); };
    A.set('freeze', true); const st0 = T.storm; T.storm = () => {}; T.calm(); put(20); let px = at(45).x, pz = at(45).z; P.spawn(px, pz); const pin = setInterval(() => { P.pos.x = px; P.pos.z = pz; P.hv.set(0, 0, 0); P.stats.health = P.stats.maxHealth; }, 50);
    c.state = 'chase'; c.rest = 0; c.hitT = 0; c.move = { k: 'throw', ph: 0, ...T.timed(c, 'throw', 0.65) }; A.set('freeze', false);
    const got = await until(() => c.move?.k === 'throw' && c.move.rock?.parent && !c.move.hit0, 3000), rock = c.move?.rock;
    put(R + 17); px = at(96).x; pz = at(96).z; await frames(4);
    const r = { got, rockGone: !!rock && !rock.parent, move: c.move?.k ?? null, homing: !!c.homing }; const h0 = c.hp, d0 = Math.hypot(c.pos.x - a.x, c.pos.z - a.z);
    r.back = await until(() => !c.homing, 45000); r.d0 = +d0.toFixed(1); r.d = +Math.hypot(c.pos.x - a.x, c.pos.z - a.z).toFixed(1); r.healed = +(c.hp - h0).toFixed(2); r.state = c.state;
    clearInterval(pin); T.storm = st0; A.set('freeze', true);
    return (r.got && r.rockGone && !r.move && r.homing && r.back && r.d < R - 19 && r.healed <= 0 && r.state === 'chase') || JSON.stringify(r);`],
  ['…his dead come no more than three at once: a wave due at the cap is let go by, and each rises where a body fits', `const T = g.trial, c = T.boss, A = g.arena, Cs = g.creatures, G = Cs.nav.man; if (!c) return 'no boss';
    A.set('freeze', false); for (const k of [...Cs.list]) if (k.summoned) Cs.remove(k); const six = []; for (let i = 0; i < 3; i++) six.push(Cs.spawn(c.T.helpers, c.arena.x + 20 + i * 2, c.arena.z, { summoned: true }));
    const s0 = T.skipped || 0, w0 = T.waves, up = () => Cs.list.filter((k) => k.summoned && !k.dead).length; T.help(c); const capped = up();
    for (const k of six.slice(1)) Cs.remove(k); T.help(c); const fresh = Cs.list.filter((k) => k.summoned && !k.dead && !six.includes(k));
    const onFree = fresh.every((k) => { const q = G.cell(k.pos.x, k.pos.z); return q >= 0 && G.block[q] < 2; }), r = { capped, skipped: (T.skipped || 0) - s0, waves: T.waves - w0, fresh: fresh.length, ok: G.ok, onFree };
    for (const k of [...Cs.list]) if (k.summoned) Cs.remove(k); A.set('freeze', true);
    return (r.capped === 3 && r.skipped === 1 && r.waves === 1 && r.fresh === 1 && r.ok && r.onFree) || JSON.stringify(r);`],
];
// ...and against the Chimera: an arrow into its tail strikes it (its long body is hit along its whole length: gap)
const TAIL = `${ARROW} const c = g.trial.boss, A = g.arena; if (!c) return 'no boss'; A.set('freeze', true); await frames(3);
  const f = new V(Math.sin(c.yaw), 0, Math.cos(c.yaw)), sd = new V(f.z, 0, -f.x), tail = c.body.point('tail8');
  let o = null; for (const s of [1, -1]) { const q = tail.clone().addScaledVector(sd, 14 * s); if (!g.combat.sweep(q, tail)) { o = q; break; } } if (!o) return 'no clear line to its tail';
  P.spawn(o.x, o.z); const h0 = c.hp, r = await loose(o, tail.clone().sub(o).normalize().multiplyScalar(70)); return (r.hit && c.hp < h0) || JSON.stringify({ ...r, hp: c.hp, h0 });`;

export default {
  name: 'Fight arena',
  viewport: { w: 1280, h: 720, query: 'arena', setup: false },
  async run(t, { base }) {
    const page = t.page, ready = () => page.waitForFunction(() => window.AG?.player.hero.model && AG.terrain.pending === 0 && AG.game.arena, null, { timeout: 120000 });
    await ready();
    // the player's save in place, then the arena opened over it again
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, SAVE]);
    await page.goto(`${base}/?arena`); await ready();
    const saveIs = () => page.evaluate((k) => localStorage.getItem(k), KEY);

    await t.step('the arena opens straight into the world: no title, no creator, no owl, no guided steps, natural spawns off', `return (g.started && !document.getElementById('title') && !g.creator?.open && !g.owl.open && !g.owl.st.queue.length && !g.guide.on && AG.S.peaceful && AG.S.arena) || JSON.stringify({ started: g.started, title: !!document.getElementById('title'), owl: g.owl.open, queue: g.owl.st.queue, guide: g.guide.on });`);
    await t.step('…the hero wears the look from the player\'s save', `return P.hero.look.body === 'woman' || JSON.stringify(P.hero.look);`);
    await t.step('…in the best armour, every weapon, tool, shield and arrow in the pack and the best on the hotbar, on full food', `const I = g.ITEMS, want = Object.values(I).filter((d) => ['weapon', 'tool', 'shield', 'ammo'].includes(d.type)).map((d) => d.id), missing = want.filter((id) => !inv.count(id));
      const worn = inv.slots.filter((s) => s?.worn && I[s.id].type === 'armor').map((s) => s.id).sort(), hot = inv.slots.slice(0, 10).map((s) => s?.id);
      const ok = !missing.length && worn.join() === 'corinthianArmor,corinthianHelmet,corinthianLegs,cretanCape' && ['lightstoneSword', 'peltaShield', 'lightstoneArrow', 'cretanBow'].every((id) => hot.includes(id)) && g.held()?.id === 'lightstoneSword' && P.stats.food.length === 3 && P.stats.maxHealth > 120 && Math.abs(P.stats.health - P.stats.maxHealth) < 1;
      return ok || JSON.stringify({ missing, worn, hot, held: g.held()?.id, food: P.stats.food.length, hp: P.stats.health, max: P.stats.maxHealth });`);
    await t.step('…its skills at the level the panel sets, and back to it after a death', `const A = g.arena; A.set('skill', 40); A.skills(40); const lv = Object.values(P.stats.skills).map((s) => s.level); const ok1 = lv.every((l) => l === 40) && Math.abs(P.stats.damageK('sword') - 2.17) < 0.01;
      P.stats.skills.sword.level = 12; P.revive(P.pos.x, P.pos.z); const ok2 = P.stats.skills.sword.level === 40 && !P.stats.has('zeusBuff') && P.stats.food.length === 3; A.set('skill', 20); A.skills(20); return (ok1 && ok2) || JSON.stringify({ lv, k: P.stats.damageK('sword'), after: P.stats.skills.sword.level, buff: P.stats.has('zeusBuff') });`);
    await page.keyboard.press('Backquote');
    const opened = await t.eval(`const { input } = await import('/src/input.js'); return { shown: !document.getElementById('arenaPanel').classList.contains('hidden'), ui: input.uiOpen, paused: g.paused };`);
    await page.keyboard.type('wwww the charge turns too late');
    const typed = await t.eval(`const { input } = await import('/src/input.js'); return { w: !!input.keys.KeyW, text: document.getElementById('arNote').value };`);
    await t.shot('panel');
    await page.keyboard.press('Shift+Enter'); await page.keyboard.type('and he never tires');   // (a second line in the same note)
    await page.keyboard.press('Enter');   // (kept, and back to the fight)
    const kept = await t.eval(`return g.arena.notes.all().map((n) => n.text);`);
    await page.keyboard.press('Backquote'); await page.keyboard.press('Escape');
    const closed = await t.eval(`const { input } = await import('/src/input.js'); return { shown: !document.getElementById('arenaPanel').classList.contains('hidden'), ui: input.uiOpen, paused: g.paused };`);
    t.check('…open: shown, the mouse free, the world held; typing moves no one; the note box takes the keys; Enter keeps the note and closes it, Esc closes it, the mouse given back', opened.shown && opened.ui && opened.paused && !typed.w && typed.text === 'wwww the charge turns too late' && kept.includes('wwww the charge turns too late\nand he never tires') && !closed.shown && !closed.ui && !closed.paused,
      JSON.stringify({ opened, typed, kept, closed }));

    // every creature, each age of the animals that have them
    await t.step('every creature can be called up in front of you (each age of the animals) and struck down with the sword', `${SWORD} const A = g.arena, out = {}, bad = []; A.set('freeze', true);
      const { TYPES } = await import('/src/creatures/creatures.js'); for (const kind of Object.keys(TYPES).filter((k) => !TYPES[k].boss)) {
        for (const age of ['deer', 'hog', 'fox', 'rabbit'].includes(kind) ? [0, 1, 2] : [-1]) {
          Object.assign(A.A, { kind, age, look: age === 2 ? 1 : -1, n: 1, dist: 5, level: 1, aware: false }); const [c] = A.spawn(); await frames(2);
          if (age >= 0 && c.young !== (age === 0)) bad.push(kind + ' age ' + age + ' young ' + c.young);
          const blows = await swordDown(c); if (!c.dead) bad.push(kind + ' still alive'); else if (!A.R.kill?.name.startsWith(c.T.name)) bad.push(kind + ' kill not read');
          out[kind + (age >= 0 ? age : '')] = blows; }
      }
      A.set('freeze', false); window._kills = out; return (!bad.length && Object.keys(out).length >= 16) || JSON.stringify({ bad, out });`);
    t.metric('sword blows to kill each (skills 20, level ★)', await t.eval('return window._kills;'));
    await t.step('a fight with a hog: it comes for you, its blows read on the panel\'s log', `const A = g.arena; for (const c of [...g.creatures.list]) g.creatures.remove(c); A.set('god', true); Object.assign(A.A, { kind: 'hog', age: 1, look: -1, n: 1, dist: 4, level: 0, aware: true }); const [c] = A.spawn(); P.camYaw = P.yaw + Math.PI; P.camPitch = -0.3;
      const hit = await until(() => A.R.log.some((l) => l.cls === 'in'), 15000); return (hit && P.stats.health > 0) || JSON.stringify({ state: c.state, d: c.pos.distanceTo(P.pos), log: A.R.log });`);
    await t.shot('hog');
    await t.step('an arrow stops at a wall between you and a deer (its whole flight tested, not only where it ends), and strikes the deer once the wall is gone', `${ARROW} const A = g.arena; for (const c of [...g.creatures.list]) g.creatures.remove(c); A.set('freeze', true); A.set('god', false);
      const f = new V(Math.sin(P.yaw), 0, Math.cos(P.yaw)), d = g.creatures.spawn('deer', P.pos.x + f.x * 9, P.pos.z + f.z * 9, { level: 0, young: false }); d.state = 'idle'; await frames(5);
      const o = new V(P.pos.x, d.pos.y + 0.8, P.pos.z).addScaledVector(f, 0.5), v = f.clone().multiplyScalar(70); g.colliders.addGroup('test:wall', [{ x: P.pos.x + f.x * 5, z: P.pos.z + f.z * 5, r: 0.5, ref: { site: true } }]);
      const hp0 = d.hp, a = await loose(o, v); const r = { stuck: a.stuck, at: +a.at.distanceTo(o).toFixed(2), hp0, hp: d.hp }; g.colliders.removeGroup('test:wall');
      const b = await loose(o, v); r.after = d.hp; r.hit = b.hit; g.creatures.remove(d); A.set('freeze', false);
      return (r.stuck && r.hp === r.hp0 && r.at < 5 && r.hit && r.after < r.hp0) || JSON.stringify(r);`);

    // the bosses, each twice: the second time reset as soon as it falls, Zeus's bolt and the ashes still to come
    for (const [boss, site] of [['minotaur', 'labyrinth'], ['chimera', 'chimera']]) {
      for (const round of [1, 2]) {
        await t.step(`${boss} ${round}: called at its altar, it comes down, breaks its arena and brings the storm`, SUMMON(boss, site));
        if (round === 1) { await t.wait(4000); await t.shot(`${boss}-fight`);
          const r = await t.eval(CAUGHT(boss)); if (typeof r === 'string') t.check(`${boss}: its blows fall on the creatures caught in them`, false, r);
          else { t.metric(`${boss}: what its blows dealt the creatures caught in them (†: killed)`, r.seen); t.check(`${boss}: its blows strike down the creatures caught in them (a giant takes what you would), the one out of each untouched, the beast unhurt`, !r.bad.length, r.bad.join('; ')); }
          if (boss === 'minotaur') for (const [name, snip] of RULES) await t.step(`${boss}: ${name}`, snip);
          else await t.step(`${boss}: an arrow into its tail strikes it`, TAIL); }
        await t.step(`${boss} ${round}: struck down, the kill read${round === 1 ? ', and Zeus takes the body' : ''}`, KILL(boss, round === 1));
        await t.step(`${boss} ${round}: the fight reset, its arena standing again, the altar ready to call it`, RESET(boss, site));
      }
    }
    await t.shot('reset');

    await t.step('notes are kept with what was fought and in what, and copy out as text', `const A = g.arena, n = A.note('the sweep is hard to read'); const raw = JSON.parse(localStorage.getItem(A.notes.KEY) || '[]');
      const ok = raw.some((x) => x.text === 'the sweep is hard to read' && x.gear === 'Lightstone Sword + Pelta Shield' && x.armour === 'Corinthian') && A.notes.text().includes('the sweep is hard to read') && A.notes.text().includes('and he never tires');
      return ok || JSON.stringify({ n, raw });`);
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
    const copied = await t.eval(`const ok = await g.arena.copyNotes(); return ok && await navigator.clipboard.readText();`);
    t.check('…"Copy all notes" puts them on the clipboard', typeof copied === 'string' && copied.includes('Argonisos arena notes') && copied.includes('the sweep is hard to read'), String(copied).slice(0, 200));

    await t.step('saving does nothing in the arena', `return g.save() === false || 'it saved';`);
    t.check('the player\'s save is just as it was', (await saveIs()) === SAVE, 'changed');
    await page.goto(`${base}/?arena`); await ready();   // (the page going: a game would save as it goes, game.js)
    t.check('…and still so after the arena page has gone and come back', (await saveIs()) === SAVE, 'changed');
  },
};
