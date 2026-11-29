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
// ...struck down (as the player's blows: they count in the readouts), its death and Zeus's bolt then seen through (wait)
const KILL = (boss, wait) => `const c = g.trial.boss; if (!c) return 'no boss'; let n = 0; while (!c.dead && n < 60) { g.creatures.hurt(c, [[500, 'pierce']], P.pos, {}); n++; await frames(2); }
  if (!c.dead || !g.trial.st.down['${boss}']) return 'not down: ' + c.hp; if (g.arena.R.kill?.name !== c.T.name) return 'no kill read: ' + JSON.stringify(g.arena.R.kill);
  ${wait ? 'const gone = await until(() => !g.trial.dying, 25000); if (!gone) return \'Zeus never took the body\';' : ''} return true;`;
// ...and the fight reset: nothing of it left, the arena standing as built, its walls' colliders back, ready to be called again
const RESET = (boss, site) => `g.arena.reset(); await frames(5); const T = g.trial, R = g.structures.ruins['${site}'], u = g.structures.uses.find((v) => v.kind === 'summon' && v.boss === '${boss}');
  const left = g.creatures.list.filter((c) => c.boss || c.summoned).length, ok = !T.boss && !T.dying && !T.calling && !T.st.down['${boss}'] && !T.st.paid?.['${boss}'] && !R.broken && !T.st.broken?.['${site}'] && R.wholeMeshes.length > 0 && R.wholeMeshes.every((m) => m.parent) && !R.debrisG.visible && !R.fallenG.visible
    && g.colliders.groups.has('ruin:${site}') && !g.colliders.groups.has('rubble:${site}') && !left && T.bar.classList.contains('hidden') && /Lay the tribute|altar asks/.test(T.interactable(u.at.clone()).label);
  return ok || JSON.stringify({ boss: !!T.boss, dying: !!T.dying, down: T.st.down, broken: R.broken, meshes: R.wholeMeshes.length, debris: R.debrisG.visible, ruin: g.colliders.groups.has('ruin:${site}'), left, label: T.interactable(u.at.clone())?.label });`;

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

    // the bosses, each twice: the second time reset as soon as it falls, Zeus's bolt and the ashes still to come
    for (const [boss, site] of [['minotaur', 'labyrinth'], ['chimera', 'chimera']]) {
      for (const round of [1, 2]) {
        await t.step(`${boss} ${round}: called at its altar, it comes down, breaks its arena and brings the storm`, SUMMON(boss, site));
        if (round === 1) { await t.wait(4000); await t.shot(`${boss}-fight`); }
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
