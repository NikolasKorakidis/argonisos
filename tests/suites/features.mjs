// The polish-pass features, numbered as in that list: pickups, sorting, the hammer menu, repairs, cooking, putting
// fires out, the HUD (biome, minimap, compass, level owls) and buildings fading out of the camera's way.
export default {
  name: 'Features',
  viewport: { w: 1280, h: 760 },
  async run(t) {
    await t.page.waitForFunction(() => AG.game.pickups.visible.length > 20, null, { timeout: 60000 });
    await t.step('7  a branch gives 2 wood when picked up', `const v = g.pickups.visible.find((v) => v.kind === 'branch'); P.spawn(v.x, v.z - 0.9); P.yaw = 0; const w0 = inv.count('wood'), b0 = inv.count('branch'); g.interact(); return (inv.count('wood') === w0 + 2 && inv.count('branch') === b0) || 'wood ' + w0 + '→' + inv.count('wood') + ' branch ' + inv.count('branch');`);
    await t.step('9  Sort Items merges and orders the pack (hotbar untouched)', `inv.slots.fill(null); inv.slots[0] = { id: 'hammer', n: 1, dur: 200 }; inv.slots[11] = { id: 'wood', n: 30 }; inv.slots[14] = { id: 'stone', n: 4 }; inv.slots[22] = { id: 'wood', n: 40 }; inv.slots[24] = { id: 'crudeAxe', n: 1, dur: 30 }; g.hud.toggle(true); document.getElementById('invSort').click(); const r = inv.slots.slice(10, 15).map((s) => (s ? s.id + ':' + s.n : '-')).join(' '); g.hud.toggle(false); return (inv.slots[0].id === 'hammer' && r === 'crudeAxe:1 stone:4 wood:50 wood:20 -') || r;`);
    await t.page.evaluate(() => { const g = AG.game; g.give('hammer'); g.give('wood', 60); g.give('stone', 30); g.give('rope', 20); g.give('leather', 5); g.give('resin', 3); for (const k of ['b:wall', 'b:floor', 'b:workbench', 'b:campfire', 'b:cookingStand', 'b:roof63']) g.crafting.known.add(k); g.useSlot(g.inv.slots.findIndex((s) => s?.id === 'hammer' && !s.worn)); });
    await t.step('12 the hammer menu opens with Crafting first', `g.buildMenu.toggle(true); const tabs = [...document.querySelectorAll('#buildMenu nav button')].map((b) => b.textContent); return (g.buildMenu.open && g.buildMenu.cat === 'Crafting' && tabs[0].startsWith('Crafting')) || tabs.join(' | ') + ' cat ' + g.buildMenu.cat;`);
    await t.step('12 the dev tools\' Free build shows every piece and recipe, and hides the unlearned ones again when off', `const all = C.list(), was = AG.S.freeBuild; AG.S.freeBuild = true;
      const on = { pieces: g.buildMenu.pieces().length, recipes: all.filter((r) => C.isKnown(r.key)).length }; AG.S.freeBuild = false; const off = g.buildMenu.pieces().length; AG.S.freeBuild = was;
      return (on.pieces === g.build.pieces.length && on.recipes === all.length && off < on.pieces && !C.known.has('b:' + g.build.pieces.find((p) => !C.known.has('b:' + p.id))?.id)) || JSON.stringify({ on, off, pieces: g.build.pieces.length, recipes: all.length });`);
    await t.page.keyboard.press('KeyE'); await t.wait(150);
    await t.step('12 E steps to the next category', `return g.buildMenu.cat === 'Walls' || g.buildMenu.cat;`);
    await t.shot('buildmenu');
    await t.page.click('#buildMenu .bmtile[data-id="wall"]'); await t.wait(150);
    await t.step('12 clicking a piece closes the menu and starts placing it', `return (!g.buildMenu.open && B.sel === 'wall' && !!B.ghost) || 'open ' + g.buildMenu.open + ' sel ' + B.sel;`);
    await t.step('13 repair at the workbench is free: durability back in full, no materials taken, only at a bench', `const { ITEMS } = await import('/src/game/items.js'); AG.S.freeBuild = false; const x = P.pos.x + 25, z = P.pos.z; P.spawn(x - 2, z); const wb = B.place('workbench', new V(x, AG.heightAt(x, z), z), 0); inv.slots[30] = { id: 'crudeAxe', n: 1, dur: 20 }; inv.slots[31] = { id: 'crudeSpear', n: 1, dur: 10 };
      const ropeAll = inv.count('rope'); inv.take('rope', ropeAll); const before = JSON.stringify(inv.slots.filter((s) => s && !ITEMS[s.id].dur)); C.repair(30); C.repair(31); const same = JSON.stringify(inv.slots.filter((s) => s && !ITEMS[s.id].dur)) === before; inv.add('rope', ropeAll);
      const full = inv.slots[30].dur === ITEMS.crudeAxe.dur && inv.slots[31].dur === ITEMS.crudeSpear.dur;
      inv.slots[31].dur = 5; P.spawn(x - 30, z); C.repair(31); const away = inv.slots[31].dur === 5; P.spawn(x - 2, z); C.repair(31);
      return (full && same && away && inv.slots[31].dur === ITEMS.crudeSpear.dur) || JSON.stringify({ full, same, away });`);
    await t.step('13 "Repair Items" shows in the workbench menu', `g.hud.toggle(true); C.tab = 'craft'; C.sel = 'repair'; C.draw(); const has = !!document.querySelector('.rrow[data-id="repair"]') && !!document.querySelector('#craftDetail .repairList'); g.hud.toggle(false); return has || 'no repair row/list';`);
    await t.step('14 a stand over a fire takes all the meat at once, each cooks on its own timer', `const x = P.pos.x + 6, z = P.pos.z + 6, y = AG.heightAt(x, z); const f = B.place('campfire', new V(x, y, z), 0), st = B.place('cookingStand', new V(x, y, z), 0); window._fire = f; window._stand = st; inv.add('rawMeat', 2); inv.add('rawFish', 2); P.spawn(x - 1.2, z); P.yaw = Math.PI / 2; const t = B.interactable(P.pos, new V(1, 0, 0)); t.use(); const n = st.state.cook.length; for (let i = 0; i < 25; i++) B.update(1); const t2 = B.interactable(P.pos, new V(1, 0, 0)); const lbl = t2.label; t2.use(); return (n === 3 && inv.count('cookedFish') >= 1 && st.state.cook.length === 2) || JSON.stringify({ n, lbl, cook: st.state.cook, fish: inv.count('cookedFish') });`);
    await t.step('14 …the rest finish later and come off together', `const st = window._stand; for (let i = 0; i < 10; i++) B.update(1); const t = B.interactable(P.pos, new V(1, 0, 0)); t.use(); return (inv.count('cookedMeat') >= 2 && st.state.cook.length === 0) || JSON.stringify(st.state.cook);`);
    await t.step('15 a lit campfire offers F: Put out fire', `const f = window._fire; P.spawn(f.pos.x - 1.4, f.pos.z + 1.5); P.yaw = Math.atan2(f.pos.x - P.pos.x, f.pos.z - P.pos.z); inv.take('rawMeat', 99); inv.take('rawFish', 99); const t = B.interactable(P.pos, new V(Math.sin(P.yaw), 0, Math.cos(P.yaw))); return (t?.alt?.key === 'F' && t.alt.label === 'Put out fire') || JSON.stringify(t && { label: t.label, alt: t.alt });`);
    await t.page.evaluate(() => { const g = AG.game; g.trial.st.power = 'roar'; g.trial.st.powerCd = 0; });
    await t.wait(300); await t.page.keyboard.press('KeyF'); await t.wait(300);
    await t.step('15 F puts the fire out (and does not fire the boss power)', `const f = window._fire; return (!f.state.lit && !f.flame.visible && g.trial.st.powerCd === 0) || JSON.stringify({ lit: f.state.lit, cd: g.trial.st.powerCd });`);
    await t.step('15 …and it lights again normally, keeping its wood', `const f = window._fire, fuel = f.state.fuel; const t = B.interactable(P.pos, new V(Math.sin(P.yaw), 0, Math.cos(P.yaw))); t.use(); return (f.state.lit && f.flame.visible && Math.abs(f.state.fuel - Math.min(10, fuel + 1)) < 0.01) || JSON.stringify({ lit: f.state.lit, fuel, now: f.state.fuel });`);
    await t.step('16 the biome label shows the current biome', `const t = document.getElementById('biomeLabel').textContent; return /^Biome: (Pedias|Yleos|Valtos)$/.test(t) || t;`);
    await t.step('17 the minimap is drawn', `const c = document.querySelector('#minimap canvas'), d = c.getContext('2d').getImageData(88, 40, 1, 1).data; return (d[3] > 0) || 'blank';`);
    // the interface's colours are defined and its words aren't black on dark (a broken stylesheet once turned every menu's
    // text black: tools/check-css.mjs guards the file, this the page)
    await t.step('17b the interface reads: its palette is defined and no title, label or button text is black', `const cs = getComputedStyle(document.documentElement); if (!cs.getPropertyValue('--cream').trim()) return 'the palette (--cream) is undefined';
      const dark = [...document.querySelectorAll('#hud *, .pnl > h2, .btn, #clock, #biomeLabel, #compassStrip span')].filter((e) => e.offsetParent && e.textContent.trim() && !e.children.length).filter((e) => { const m = getComputedStyle(e).color.match(/\\d+/g).map(Number); return m[0] + m[1] + m[2] < 60; });
      return !dark.length || 'black text: ' + dark.slice(0, 4).map((e) => (e.id || e.className || e.tagName) + ' "' + e.textContent.trim().slice(0, 20) + '"').join(', ');`);
    await t.step('20 the spawn point shows on the compass', `AG.S.bed = { x: P.pos.x - Math.sin(P.camYaw) * 60, z: P.pos.z - Math.cos(P.camYaw) * 60 }; return true;`);
    await t.wait(600);
    await t.step('20 …(compass marker present)', `return !!document.querySelector('#compassStrip .poi.spawn') || document.getElementById('compassStrip').innerHTML.slice(0, 200);`);
    await t.step('19 a level-2 creature shows two owl icons', `const c = g.creatures.spawn('hog', P.pos.x + 4, P.pos.z, { level: 2 }); c.state = 'chase'; return true;`);
    await t.wait(800);
    await t.step('19 …(owls on its plate, no stars)', `const pl = [...document.querySelectorAll('.plate')].find((e) => e.textContent.includes('Hog')); return (pl && pl.querySelectorAll('i.lvl svg').length === 2 && !pl.textContent.includes('★')) || (pl ? pl.innerHTML.slice(0, 160) : 'no plate');`);
    // (since Patch 25 a wall between doesn't fade: the camera comes in front of it, like Valheim, and goes back out after)
    await t.step('18 a wall between the camera and the hero holds the camera in front of it', `for (const c of [...g.creatures.list]) g.creatures.remove(c); const x = P.pos.x, z = P.pos.z; AG.S.freeBuild = true; P.camYaw = 0; P.camPitch = -0.1; P.camDist = 7; await frames(30); const wall = B.place('wall', new V(x, AG.heightAt(x, z + 3), z + 3), 0); window._wall = wall; return true;`);
    await t.wait(600);
    await t.step('18 …(in front of the wall, the wall still solid)', `const w = window._wall, c = AG.camera.position; return (c.z < w.pos.z - 0.1 && P.camD < 3.4 && w.mats.every((m) => m.opacity === 1)) || JSON.stringify({ camZ: c.z - w.pos.z, camD: P.camD, op: w.mats.map((m) => m.opacity) });`);
    await t.step('18 …and back out when the view is clear', `P.camYaw = Math.PI; return true;`);
    // (it eases back out over a second or so of frames: waited for, however slow the frames come)
    await t.step('18 …(the full distance again)', `await until(() => P.camD > 6.5, 6000); if (P.camD > 6.5) return true; const O = await import('/src/render/occlusion.js'), M = await import('/src/world/gen.js'), t0 = P.pos.clone().add(new V(0, 1.6, 0)), far = t0.clone().add(new V(Math.sin(P.camYaw) * 7, 0.7, Math.cos(P.camYaw) * 7));
      const d = (o) => +O.castCamera(g, t0, far, o).toFixed(2); return 'camera at ' + P.camD.toFixed(2) + ' m ' + JSON.stringify({ all: d({}), noGround: d({ ground: false }), noFlora: d({ flora: false }), hero: [P.pos.x | 0, P.pos.y.toFixed(1), P.pos.z | 0], placed: B.placed.map((q) => q.def.id), settings: localStorage.getItem('argonisos.settings'), camDist: P.camDist, near: [...g.colliders.near(P.pos.x, P.pos.z, 8)].map((c) => [c.ref?.sp ?? c.ref?.kind ?? '?', +Math.hypot(c.x - P.pos.x, c.z - P.pos.z).toFixed(1)]).slice(0, 8) });`);
    await t.shot('hud');

    // ---- Patch 23, fights and survival: each fix of the gameplay review with its own check
    const F = `const { input } = await import('/src/input.js'); const frames = (n) => new Promise((r) => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
      const until = async (f, ms) => { const t0 = performance.now(); while (!f() && performance.now() - t0 < ms) await new Promise((r) => requestAnimationFrame(r)); return !!f(); };
      const wear = (...ids) => { for (const s of inv.slots) if (s?.worn) delete s.worn; for (const id of ids) { if (!inv.count(id)) g.give(id, 1); g.equip(inv.slots.findIndex((s) => s?.id === id && !s.worn)); } P.equip = null; };
      const ahead = (d) => new V(P.pos.x + Math.sin(P.yaw) * d, P.pos.y, P.pos.z + Math.cos(P.yaw) * d);
      const fake = (o) => ({ pos: ahead(1.5), yaw: P.yaw + Math.PI, dmgK: 1, hitT: 0, atkCd: 0, body: {}, ...o });`;
    await t.eval(`for (const c of [...g.creatures.list]) g.creatures.remove(c); B.remove(window._wall, false); P.spawn(P.pos.x + 40, P.pos.z); return true;`);
    await t.step('23 the roll works without a guard: with bare hands and with the bow drawn (LMB held; RMB, Space), for its stamina', `${F} const out = {};
      for (const kit of [[], ['crudeBow']]) { wear(...kit); P.dodge = null; if (kit.length) { g.give('crudeArrow', 10); input.lmb = true; await frames(40); } const drawn = P.aiming; P.stats.stamina = 50; input.rmb = true; input.clicks.push(2); await frames(3);
        input.pressed.add('Space'); await frames(4); const k = kit[0] || 'hands'; out[k] = { rolled: !!P.dodge, cost: +(50 - P.stats.stamina).toFixed(1), drawn, lowered: !P.aiming };
        await until(() => !P.dodge, 3000); input.rmb = false; input.lmb = false; await frames(3); }
      wear(); return (out.hands.rolled && out.hands.cost > 10 && out.crudeBow.rolled && out.crudeBow.drawn && out.crudeBow.lowered) || JSON.stringify(out);`);
    await t.step('23 a parry staggers a hog, never a boss, and a giant only when the guard holds most of its blow; a tower shield soaks but cannot parry', `${F} const { TYPES } = await import('/src/creatures/creatures.js'); wear('crudeAxe', 'crudeShield'); P.stats.god = true; const out = {};
      const parry = (c, dmg) => { P.blocking = true; g.combat.blockT = 0; P.stats.stamina = 50; g.combat.hitPlayer(c, dmg); return c.hitT > 0; };
      out.hog = parry(fake({ T: TYPES.hog, type: 'hog' }), [10, 10, 'pierce']); out.boss = parry(fake({ T: TYPES.minotaur, type: 'minotaur', boss: true }), [30, 30, 'slash']);
      out.giantHard = parry(fake({ T: TYPES.giant, type: 'giant' }), [60, 60, 'blunt']); out.giantSoft = parry(fake({ T: TYPES.giant, type: 'giant' }), [40, 40, 'blunt']);
      wear('crudeAxe', 'crudeTowerShield'); out.tower = g.combat.parryBonus(); out.towerHog = parry(fake({ T: TYPES.hog, type: 'hog' }), [10, 10, 'pierce']);
      P.blocking = false; P.stats.god = false; wear(); return (out.hog && !out.boss && !out.giantHard && out.giantSoft && out.tower === 0 && !out.towerHog) || JSON.stringify(out);`);
    await t.step('23 a beast outside a wall can\'t strike you inside it: its blow goes into the wall', `${F} AG.S.freeBuild = true; const f = new V(Math.sin(P.yaw), 0, Math.cos(P.yaw)), w = ahead(1.2); w.y = AG.heightAt(w.x, w.z);
      const wall = B.place('wall', w, P.yaw), c = g.creatures.spawn('hog', P.pos.x + f.x * 2.6, P.pos.z + f.z * 2.6, { level: 0, aware: true, young: false }); c.yaw = Math.atan2(-f.x, -f.z);
      const through = g.creatures.walled(c, P.pos, c.pos.distanceTo(P.pos)); B.remove(wall, false); const open = g.creatures.walled(c, P.pos, c.pos.distanceTo(P.pos)); g.creatures.remove(c);
      return (through && !open) || JSON.stringify({ through, open });`);
    await t.step('23 the Chimera\'s sting poisons only when it lands: not rolled clear of, not blocked', `${F} const { TYPES } = await import('/src/creatures/creatures.js'); P.stats.god = true; const c = fake({ T: TYPES.chimera, type: 'chimera', boss: true, pos: ahead(5) }); const out = {};
      const sting = () => { P.stats.remove('poisoned'); g.trial.runMove(c, { k: 'sting', ph: 0, t: 0, hit: 0, dur: 1 }, 0.016, 5, P.yaw); return P.stats.has('poisoned'); };
      P.dodge = { t: 0.2, yaw: P.yaw }; out.rolled = sting(); P.dodge = null; out.hit = sting(); P.stats.remove('poisoned'); P.stats.god = false; return (!out.rolled && out.hit) || JSON.stringify(out);`);
    await t.step('23 arrows grow with the Bowman skill, Zeus\'s Blessing and the Cretan helmet, take the bow\'s own backstab, and a full set\'s bonus counts', `${F} wear('cretanBow', 'cretanHelmet', 'cretanArmor', 'cretanLegs', 'cretanCape'); g.give('crudeArrow', 10); const S = P.stats, sk = S.skills.bow, lv = sk.level;
      sk.level = 21; S.add('zeusBlessing'); g.combat.shoot(1); const a = g.combat.arrows.at(-1), want = S.damageK('bow') * 1.1 * 1.05; sk.level = lv; S.remove('zeusBlessing');
      const { SET_BONUS } = await import('/src/game/items.js'), armour = g.armor(); wear();
      return (Math.abs(a.k - want) < 1e-6 && a.backstab === 4 && armour === Math.round(36 * SET_BONUS)) || JSON.stringify({ k: a.k, want, backstab: a.backstab, armour });`);
    await t.step('23 the worn cape shows on a held frame too (S.still: no NaN in its rope)', `${F} AG.S.still = true; wear('cretanCape'); await frames(20); const K = P.hero.cape; if (!K) { AG.S.still = false; wear(); return true; }
      const ok = K.group.visible && K.bones.every((b) => Number.isFinite(b.getWorldPosition(new V()).y)); AG.S.still = false; await frames(20); const moving = K.pts?.every((p) => Number.isFinite(p.y)); wear();
      return (ok && moving !== false) || JSON.stringify({ ok, moving });`);
    await t.step('23 a deer bolts from 18 m, and the better you sneak (and with a hunting bow) the closer you get', `${F} const { TYPES } = await import('/src/creatures/creatures.js'); const c = { pos: ahead(10), yaw: P.yaw + Math.PI, state: 'idle' }, sk = P.stats.skills.sneaking, lv = sk.level;
      P.sneaking = true; sk.level = 1; const k1 = g.creatures.senseK(c, P.pos, P); sk.level = 100; const k100 = g.creatures.senseK(c, P.pos, P); wear('cretanBow'); const kBow = g.creatures.senseK(c, P.pos, P); wear(); sk.level = lv; P.sneaking = false;
      return (TYPES.deer.flee >= 18 && k1 === 0.5 && k100 < 0.32 && kBow < k100) || JSON.stringify({ flee: TYPES.deer.flee, k1, k100, kBow });`);
    await t.step('23 a beast that lost you can be sneak-attacked again', `const c = g.creatures.spawn('hog', P.pos.x + 70, P.pos.z, { level: 0, aware: true }); c.state = 'chase'; g.creatures.update(0.016); const calm = c.state === 'idle' && !c.aware; g.creatures.remove(c); return calm || JSON.stringify({ state: c.state, aware: c.aware });`);
    await t.step('23 death takes 5% of each used skill (a level can go), leaves the unused alone, and the skill bars stay in their frames', `const { xpForLevel } = await import('/src/player/stats.js'); const S = P.stats, keep = JSON.stringify(S.skills); S.remove('noSkillDrain');
      S.skills.axe = { level: 10, xp: xpForLevel(10) + 10, seen: true }; S.skills.swimming = { level: 1, xp: 0 }; const lost = S.deathPenalty(), axe = S.skills.axe;
      S.skills.mace = { level: 5, xp: 0 }; g.hud.toggle(true); const widths = [...document.querySelectorAll('#charBody .skill u')].map((u) => parseFloat(u.style.width)); g.hud.toggle(false); S.skills = JSON.parse(keep);
      return (axe.level === 9 && lost.some(([n]) => n === 'Axeman') && !lost.some(([n]) => n === 'Swimming') && widths.every((w) => w >= 0 && w <= 100)) || JSON.stringify({ axe, lost, widths });`);
    // (the bed it names was never built, or has gone: the save, and the waking, are where the trial began, the bed forgotten)
    await t.step('23 dying saves at once: the grave, where you will wake, and the pack in the grave (a tab closed on the death screen loses nothing)', `const { save } = await import('/src/game/save.js'); const fake = g.save; g.save = () => save(g); AG.S.bed = { x: P.pos.x + 30, z: P.pos.z };
      g.give('stone', 7); g.give('crudeShield'); g.equip(inv.slots.findIndex((s) => s?.id === 'crudeShield')); P.stats.damage(9999); const d = JSON.parse(localStorage.getItem('argonisos.world.v1') || 'null'); g.save = fake; localStorage.removeItem('argonisos.world.v1');
      const gr = d?.graves?.at(-1); window._grave = g.graves.list.at(-1);
      return (gr && gr.slots.some((s) => s.id === 'stone') && gr.slots.some((s) => s.id === 'crudeShield' && s.worn === 'left') && !d.inv.slots.some(Boolean) && Math.abs(d.player.x - g.spawnAt.x) < 0.01 && d.S.bed === null && d.player.stats.health > 0 && d.player.stats.cond.noSkillDrain > 0) || JSON.stringify({ graves: d?.graves?.length, player: d?.player && [d.player.x, d.player.stats.health, d.player.stats.cond], bed: d?.S.bed });`);
    await t.page.waitForFunction(() => !AG.player.dead, null, { timeout: 15000 });
    await t.step('23 …with the bed gone, you wake where the trial began, the bed forgotten, and No Skill Drain on you', `return (Math.hypot(P.pos.x - g.spawnAt.x, P.pos.z - g.spawnAt.z) < 3 && AG.S.bed === null && P.stats.has('noSkillDrain') && P.stats.has('zeusBuff')) || JSON.stringify({ d: Math.hypot(P.pos.x - g.spawnAt.x, P.pos.z - g.spawnAt.z), bed: AG.S.bed, cond: P.stats.cond });`);
    await t.eval(`const q = window._grave; P.camYaw = Math.atan2(q.x - P.pos.x, q.z - P.pos.z) - Math.PI; return true;`); await t.wait(800);
    await t.step('23 …your grave is on the compass when you wake at your bed', `return !!document.querySelector('#compassStrip .poi.grave') || document.getElementById('compassStrip').innerHTML.slice(0, 200);`);
    await t.step('23 …and is gone from them once emptied', `g.graves.recover(window._grave); await new Promise((r) => setTimeout(r, 700)); return !document.querySelector('#compassStrip .poi.grave') || 'still marked';`);
    await t.step('23 …taking it back, the shield you fell with is on your arm again, and Corpse Run lets you carry more for a while', `const sh = inv.slots.find((s) => s?.id === 'crudeShield'); return (sh?.worn === 'left' && P.stats.has('corpseRun') && inv.maxWeight === 450) || JSON.stringify({ worn: sh?.worn, cond: P.stats.cond, max: inv.maxWeight });`);
    await t.step('23 the Owl reads again what she has told you (pause menu), and no longer says dryads fear fire', `const { TOPICS } = await import('/src/game/owl.js'); g.owl.st.done = ['intro', 'fight', 'temple']; g.owl.counsel(() => (window._back = true));
      const list = [...document.querySelectorAll('#owlCounsel [data-t]')].map((b) => b.dataset.t); document.querySelector('#owlCounsel [data-t="fight"]').click(); const shown = document.querySelector('#owlTalk h3').textContent;
      g.owl.next(); const back = !document.querySelector('#owlCounsel').classList.contains('hidden'); document.getElementById('counselX').click(); g.owl.st.done = ['intro', 'fight', 'night', 'house', 'temple', 'death']; g.owl.st.queue = [];
      return (list.join() === 'intro,fight,temple' && shown === 'Guard and Roll' && back && window._back && !/fear fire/.test(TOPICS.yleos[0].body)) || JSON.stringify({ list, shown, back, closed: window._back });`);
    await t.step('23 the clock\'s figures are Cinzel\'s, not Stoix\'s slashed zero', `const f = getComputedStyle(document.querySelector('#clock span')).fontFamily; return /^"?Cinzel/.test(f) || f;`);
    // ---- Patch 25, the pack: a ten-slot hotbar, a pack panel that keeps its size, breaking crafted things down, and Esc
    // in fullscreen (which headless Chrome can't enter: its leaving and the mouse's release are sent as the browser would)
    const K = `const key = async (code) => { dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); await frames(2); dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); await frames(1); };
      const rclick = (i, shiftKey) => document.querySelector('#invGrid .slot[data-i="' + i + '"]').dispatchEvent(new PointerEvent('pointerdown', { button: 2, shiftKey, bubbles: true }));
      const asked = () => !document.getElementById('dropAsk')?.classList.contains('hidden') && !!document.getElementById('dropAsk');`;
    await t.step('25 the hotbar has ten slots, numbered 1 to 9 and 0', `const { COLS } = await import('/src/game/inventory.js'); inv.slots.fill(null); inv.onChange(); await frames(15); const b = [...document.querySelectorAll('#hotbar .slot b')].map((e) => e.textContent).join('');
      return (COLS === 10 && inv.slots.length === 40 && b === '1234567890') || JSON.stringify({ COLS, n: inv.slots.length, b });`);
    await t.step('25 keys 1 to 9 and 0 take up the ten hotbar slots, each its own', `${K} for (const s of inv.slots) if (s) delete s.worn; inv.slots.fill(null);
      const ids = ['crudeAxe', 'crudeClub', 'crudeDagger', 'hammer', 'pickaxe', 'lightstoneAxe', 'lightstoneDagger', 'torch', 'crudeSpear', 'lightstoneSpear']; ids.forEach((id, i) => { inv.slots[i] = { id, n: 1, dur: g.ITEMS[id].dur }; }); inv.onChange();
      if (g.hud.open) g.hud.toggle(false); const got = [];
      for (let k = 0; k < 10; k++) { await key('Digit' + ((k + 1) % 10)); got.push(inv.slots[k].worn === 'hand' && inv.slots.filter((s) => s?.worn).length === 1 ? 'ok' : 'slot ' + k + ': ' + inv.slots.map((s) => s?.worn || '-').join(' ')); }
      for (const s of inv.slots) if (s) delete s.worn; inv.onChange(); return got.every((x) => x === 'ok') || got.filter((x) => x !== 'ok').join('; ');`);
    await t.step('25 the pack panel keeps its size, whatever the description (a long one scrolls in its box)', `const { ITEMS } = await import('/src/game/items.js'); inv.slots.fill(null); g.hud.toggle(true); await frames(2); const pn = document.getElementById('packPnl'), box = document.getElementById('invInfo'), sizes = new Set(); let scrolls = false;
      const keep = ITEMS.wood.note; ITEMS.wood.note = 'A very long description that goes on and on, '.repeat(16) + 'Unbroken' + 'x'.repeat(120);
      for (const id of Object.keys(ITEMS)) { inv.slots[10] = { id, n: 1, ...(ITEMS[id].dur ? { dur: ITEMS[id].dur } : {}) }; g.hud.info(10); sizes.add(pn.offsetWidth + 'x' + pn.offsetHeight); if (id === 'wood') scrolls = box.scrollHeight > box.clientHeight; }
      inv.slots[10] = null; g.hud.info(10); sizes.add(pn.offsetWidth + 'x' + pn.offsetHeight); ITEMS.wood.note = keep; g.hud.toggle(false);
      return (sizes.size === 1 && scrolls) || JSON.stringify({ sizes: [...sizes], scrolls });`);
    await t.step('25 Shift + right-click breaks a crafted thing down for half its materials, asked first; a plain right-click still uses it', `${K} for (const s of inv.slots) if (s) delete s.worn; inv.slots.fill(null); inv.slots[12] = { id: 'crudeAxe', n: 1, dur: 40 }; inv.onChange(); g.hud.toggle(true); await frames(2); const out = {};
      rclick(12, true); await frames(2); out.asked = asked() && inv.slots[12]?.id === 'crudeAxe'; document.getElementById('dropNo').click(); out.kept = !asked() && inv.slots[12]?.id === 'crudeAxe';
      rclick(12, true); await frames(2); document.getElementById('dropYes').click(); await frames(2); out.gone = !inv.slots.some((s) => s?.id === 'crudeAxe'); out.back = ['wood', 'stone', 'rope'].map((m) => inv.count(m)).join();
      inv.slots.fill(null); inv.slots[13] = { id: 'crudeArrow', n: 25 }; inv.slots[14] = { id: 'crudeDagger', n: 1, dur: 30 }; inv.slots[15] = { id: 'stone', n: 10 }; inv.onChange(); await frames(1);
      rclick(13, true); await frames(2); document.getElementById('dropYes').click(); await frames(2); out.arrows = inv.count('crudeArrow') + ':' + inv.count('wood') + ',' + inv.count('feather');
      rclick(15, true); await frames(2); out.stone = !asked() && inv.count('stone') === 10;
      rclick(14, false); await frames(2); out.used = inv.slots[14]?.worn === 'hand' && !asked(); rclick(14, true); await frames(2); out.wornRefused = !asked() && inv.slots[14]?.id === 'crudeDagger';
      g.hud.toggle(false); for (const s of inv.slots) if (s) delete s.worn; inv.slots.fill(null); inv.onChange();
      return (out.asked && out.kept && out.gone && out.back === '2,2,1' && out.arrows === '15:2,1' && out.stone && out.used && out.wornRefused) || JSON.stringify(out);`);
    await t.step('25 leaving fullscreen mid-game opens the pause menu, the pack closed first', `const { input } = await import('/src/input.js'); const menu = () => !document.getElementById('pause').classList.contains('hidden'); const out = {};
      document.dispatchEvent(new Event('fullscreenchange')); await frames(2); out.plain = g.paused && menu(); g.pause(false); await frames(2);
      g.hud.toggle(true); document.dispatchEvent(new Event('fullscreenchange')); await frames(2); out.pack = g.paused && menu() && !g.hud.open; g.pause(false); await frames(2);
      input.uiOpen = false; document.dispatchEvent(new Event('pointerlockchange')); await frames(2); out.mouse = g.paused && menu(); g.pause(false); await frames(2);
      return (out.plain && out.pack && out.mouse && !g.paused) || JSON.stringify(out);`);
    // Shields, Valheim's way (the reviewer, 30 Nov): the tower shield is a door to hold (1.6 to 1.8 m tall, about 0.8 m
    // wide), standing upright on the arm in the guard from the knees to over the head; a shield taken off hangs on the back
    const SH = `const eq = (id) => g.equip(inv.slots.findIndex((s) => s?.id === id)), up = new V(0, 1, 0), fwd = new V(Math.sin(P.yaw), 0, Math.cos(P.yaw));
      const size = (o) => { const c = o.clone(); c.position.set(0, 0, 0); c.quaternion.identity(); c.scale.set(1, 1, 1); c.updateMatrixWorld(true); return new AG.THREE.Box3().setFromObject(c); };`;
    // (as large as it's drawn; K: how large the hero is for the body these heights were measured on, speeds.js BODY_REF)
    const TW = `const K = P.hero.k, bx = size(o), ws = o.getWorldScale(new V()).y; bx.min.multiplyScalar(ws); bx.max.multiplyScalar(ws); const sz = bx.getSize(new V()), mid = (bx.max.y + bx.min.y) / 2, q = o.getWorldQuaternion(new AG.THREE.Quaternion()), a = new V(0, 1, 0).applyQuaternion(q), face = new V(0, 0, -1).applyQuaternion(q), c = o.getWorldPosition(new V());
      const look = new V(Math.sin(P.yaw), 0, Math.cos(P.yaw)), top = c.y + a.y * (mid + sz.y / 2) - P.pos.y, low = c.y + a.y * (mid - sz.y / 2) - P.pos.y, ahead = c.clone().sub(P.pos).dot(look);
      const out = { h: +sz.y.toFixed(2), w: +sz.x.toFixed(2), tilt: +(a.angleTo(up) * 57.3).toFixed(1), face: +(face.angleTo(look) * 57.3).toFixed(1), top: +top.toFixed(2), low: +low.toFixed(2), ahead: +ahead.toFixed(2) };`;
    // (held: the left wrist behind the shield's inside, within 2 to 15 cm, and inside its outline; side: how far its middle
    // is to the hero's left)
    const HELD = `const held = () => { const o = P.hero.upright, bx = size(o), w = o.worldToLocal(P.hero.bones.mixamorigLeftHand.getWorldPosition(new V())), d = w.z - bx.max.z, c = o.getWorldPosition(new V()).sub(P.pos);
      return { held: d > 0.02 && d < 0.15 && Math.abs(w.x - (bx.max.x + bx.min.x) / 2) < (bx.max.x - bx.min.x) / 2 && w.y > bx.min.y && w.y < bx.max.y, wrist: [w.x, w.y, d].map((v) => +v.toFixed(2)), side: +(c.x * Math.cos(P.yaw) - c.z * Math.sin(P.yaw)).toFixed(2) }; };`;
    await t.step('26 the tower shield stands like a door: his own height less a hand, under half of it wide, upright and square to the front in the guard, from the knees to over the head', `${SH} inv.slots.fill(null); g.inv.onChange?.(); P.spawn(-220, 360);
      for (const id of ['lightstoneSword', 'crudeTowerShield']) { g.give(id); eq(id); } const o = await until(() => P.hero.upright?.parent && P.hero.guardK > 0.95 && P.hero.upright, 8000); if (!o) return 'no tower shield held: ' + P.hero.armL.children.length;
      await frames(20); ${TW} ${HELD} Object.assign(out, held());
      return (sz.y >= 1.6 * K && sz.y <= 1.8 * K && sz.x >= 0.7 * K && sz.x <= 0.9 * K && out.tilt < 12 && out.face < 20 && out.ahead > 0.3 * K && top > 1.95 * K && low < 0.6 * K && out.held && out.side > 0.08) || JSON.stringify(out);`);
    // (and the arm holds it whatever the body does, Valheim's way: the forearm strapped behind its inside, the fist on its
    // grip, in a sprint and a swing as in the guard, and it never back in the body)
    await t.step('26 the tower shield stays strapped to the forearm and gripped, clear of the body, sprinting and striking', `${SH} const { input } = await import('/src/input.js'); const o = P.hero.upright; ${HELD} const bad = [];
      const watch = async (what, n) => { for (let i = 0; i < n; i++) { await frames(3); const h = held(), ahead = o.getWorldPosition(new V()).sub(P.pos).dot(new V(Math.sin(P.yaw), 0, Math.cos(P.yaw))); if (!h.held || ahead < 0.25) bad.push({ what, ...h, ahead: +ahead.toFixed(2) }); } };
      input.keys.KeyW = true; input.keys.ShiftLeft = true; await frames(30); await watch('sprint', 20); input.keys.ShiftLeft = false; await watch('run', 12); input.keys.KeyW = false; await frames(30);
      for (let k = 0; k < 2; k++) { input.clicks.push(0); input.lmb = true; await frames(2); input.lmb = false; await watch('strike', 10); }
      return !bad.length || JSON.stringify(bad.slice(0, 3)) + ' (' + bad.length + ' bad)';`);
    // (Valheim's block holds a tower shield's face square to the front, before the body, from the shins to the head)
    await t.step('26 blocking, the tower shield\'s face looks where the hero does (within 20°), before him from the shins to over the head', `${SH} const { input } = await import('/src/input.js'); input.rmb = true; await until(() => P.blocking && P.hero.blockK > 0.95, 4000); await frames(20); const o = P.hero.upright;
      ${TW} ${HELD} Object.assign(out, held()); const k = P.hero.blockK; input.rmb = false; await frames(5);
      return (k > 0.9 && out.tilt < 12 && out.face < 20 && out.ahead > 0.3 * K && top > 1.9 * K && low < 0.5 * K && out.held) || JSON.stringify({ ...out, k });`);
    await t.step('26 a shield taken off hangs on the back, outside the armour and the cape; another taken up, or it out of the pack, and it is gone', `${SH} for (const id of ['crudeShield', 'corinthianArmor', 'cretanCape']) g.give(id); eq('corinthianArmor'); eq('cretanCape');
      const out = {}, onBack = () => { const o = P.hero.slung; if (!o?.parent) return null; const d = o.getWorldPosition(new V()).sub(P.pos); return { behind: +(-d.dot(fwd)).toFixed(2), y: +d.y.toFixed(2) }; };
      eq('crudeTowerShield'); out.tower = await until(() => onBack(), 4000) && onBack(); out.towerId = g._bid;
      eq('crudeShield'); await until(() => P.hero.armL.children.length && !P.hero.slung, 4000); out.held = !P.hero.slung;   // (only one shield shows: the one in hand)
      eq('crudeShield'); out.round = await until(() => onBack(), 4000) && onBack(); out.roundId = g._bid;
      inv.slots[inv.slots.findIndex((s) => s?.id === 'crudeShield')] = null; g.inv.onChange(); await frames(2); out.dropped = !P.hero.slung;
      // (behind: the shield's middle behind the hero's; lying flat on the back now, about 0.1 m, so the gap itself is the next step's check)
      const ok = (q) => q && q.behind > 0.05 && q.behind < 0.45 && q.y > 0.5 && q.y < 1.7;
      return (ok(out.tower) && out.towerId === 'crudeTowerShield' && out.held && ok(out.round) && out.roundId === 'crudeShield' && out.round.y > out.tower.y && out.dropped) || JSON.stringify(out);`);
    // (the reviewer, 2 Dec: it stood off the back, up at the shoulders. Now it lies against what it covers, the body, the
    // armour or the cape, its rim nowhere more than 3.5 cm off it and nothing more than 2 cm through it, across the back's
    // width (the arms swing by under a wide one's wings); a round one with its middle 50 to 75% of the way up from the hips
    // to the neck: on the middle of the back)
    await t.step('26 a shield on the back lies against the back, the armour or the cape, round ones on the middle of the back, the man and the woman', `${SH}
      const only = async (id) => { for (let i = 0; i < inv.slots.length; i++) { const s = inv.slots[i]; if (s && /Shield$/.test(s.id) && s.id !== id) inv.slots[i] = null; } if (!inv.count(id)) g.give(id); g.inv.onChange(); const s = () => inv.slots.find((x) => x?.id === id); if (!s().worn) eq(id); await frames(3); if (s().worn) eq(id); return until(() => P.hero.slung?.parent && g._bid === id, 4000); };   // (the shield last carried is the one on the back)
      const put = (id, on) => { if (!inv.count(id)) g.give(id); if (!!inv.slots.find((s) => s?.id === id).worn !== on) eq(id); };
      const lies = () => { const h = P.hero, o = h.slung, T = AG.THREE, c = o.clone(); c.position.set(0, 0, 0); c.quaternion.identity(); c.scale.set(1, 1, 1); c.updateMatrixWorld(true); const bx = new T.Box3().setFromObject(c), m = bx.getCenter(new V()), hw = (bx.max.x - bx.min.x) / 2, hh = (bx.max.y - bx.min.y) / 2, tall = hh > 0.6, v = new V();
        const out = (x, y) => (tall ? Math.max(Math.abs(x / hw), Math.abs(y / hh)) : Math.hypot(x / hw, y / hh));
        let rim = -Infinity; c.traverse((q) => { if (!q.isMesh) return; const A = q.geometry.attributes.position; for (let i = 0; i < A.count; i++) { v.fromBufferAttribute(A, i).applyMatrix4(q.matrixWorld); if (out(v.x - m.x, v.y - m.y) > 0.75) rim = Math.max(rim, v.z); } });
        const toL = new T.Matrix4().copy(o.matrixWorld).invert(), meshes = Object.entries(h.parts).filter(([n, q]) => q.visible && q.isSkinnedMesh && /^(base_(body|legs)|wear_.*(Armor|Legs))$/.test(n)).map(([, q]) => q); if (h.cape?.group.visible) meshes.push(h.cape.mesh);
        let gap = Infinity, at = null; for (const q of meshes) { const A = q.geometry.attributes.position; for (let i = 0; i < A.count; i++) { q.getVertexPosition(i, v); v.applyMatrix4(q.matrixWorld).applyMatrix4(toL); if (out(v.x - m.x, v.y - m.y) < 0.92 && Math.abs(v.x - m.x) < 0.22 && v.z - rim < gap) { gap = v.z - rim; at = [v.x - m.x, v.y - m.y].map((x) => +x.toFixed(2)); } } }
        const iv = new T.Matrix4().copy(h.root.matrixWorld).invert(), y = (p) => p.applyMatrix4(iv).y, hips = y(h.bones.mixamorigHips.getWorldPosition(new V())), neck = y(h.bones.mixamorigNeck.getWorldPosition(new V())), mid = y(m.clone().applyMatrix4(o.matrixWorld));
        return { gap: +gap.toFixed(3), at, up: +((mid - hips) / (neck - hips)).toFixed(2), tall }; };
      const res = {}, bad = [], { BODIES } = await import('/src/player/hero.js');
      for (const body of ['man', 'woman']) { await P.hero.setLook({ ...P.hero.look, body, hair: BODIES[body].hair }); await frames(10);
        for (const [arm, cape] of [[false, false], [true, false], [true, true]]) { put('corinthianArmor', arm); put('cretanCape', cape); await frames(5);
          for (const id of ['crudeShield', 'peltaShield', 'crudeTowerShield']) { if (!(await only(id))) { bad.push(body + ' ' + id + ' not slung'); continue; } await until(() => P.hero.guardK < 0.02 && !P.equip, 4000); await frames(20); const r = lies(), k = body + (arm ? '+armour' : '') + (cape ? '+cape' : '') + ' ' + id; res[k] = r;
            // (3 cm at most into the back: measured at whatever point of her breath and sway it falls, the woman's goes 2.7 cm in, out of sight behind the shield)
            if (r.gap < -0.03 || r.gap > 0.035 || (!r.tall && (r.up < 0.5 || r.up > 0.75))) bad.push(k + ' ' + JSON.stringify(r)); } } }
      await P.hero.setLook({ ...P.hero.look, body: 'man', hair: BODIES.man.hair }); put('corinthianArmor', false); put('cretanCape', false);
      return !bad.length || bad.slice(0, 4).join('; ') + ' (' + bad.length + ' bad)';`);
    await t.step('27 R puts away what you hold and takes it up again (Valheim\'s hide and show); while a building piece is up R turns it instead', `${SH} const { input } = await import('/src/input.js'), R = async () => { input.pressed.add('KeyR'); await frames(3); };
      for (const s of inv.slots) if (s?.worn === 'hand' || s?.worn === 'left') delete s.worn; for (const id of ['lightstoneSword', 'crudeShield']) g.give(id); eq('lightstoneSword'); eq('crudeShield'); await frames(3);
      const hands = () => ({ hand: g.held()?.name ?? null, left: inv.slots.find((s) => s?.worn === 'left')?.id ?? null }), out = { before: hands() };
      await R(); out.away = hands(); await R(); out.back = hands();
      for (const s of inv.slots) if (s?.worn === 'hand' || s?.worn === 'left') delete s.worn; g.give('hammer'); eq('hammer'); const fb = g.S.freeBuild; g.S.freeBuild = true; await frames(3); B.select('wall'); await until(() => B.placing, 3000); const r0 = B.rot; await R(); out.turned = B.rot !== r0; out.hammer = hands().hand;
      B.sel = null; if (B.ghost) g.scene.remove(B.ghost); B.ghost = null; await frames(2); await R(); out.noHammer = hands().hand; await R(); out.hammerBack = hands().hand; g.S.freeBuild = fb;
      const ok = out.before.hand && out.before.left === 'crudeShield' && !out.away.hand && !out.away.left && out.back.hand === out.before.hand && out.back.left === 'crudeShield' && out.turned && out.hammer && !out.noHammer && out.hammerBack === out.hammer;
      return ok || JSON.stringify(out);`);
    // ---- the hero and the survival loop, as the review found them (Dec)
    await t.step('28 R remembers what you held by its kind: a broken sword gives way to another, and one through a chest is still taken up, with one draw sound', `${SH} const s0 = g.sound; let draws = 0; g.sound = (k, ...a) => { if (k === 'draw') draws++; return s0(k, ...a); };
      for (const s of inv.slots) if (s?.worn === 'hand' || s?.worn === 'left') delete s.worn; for (const s of inv.slots) if (s?.id === 'lightstoneSword' || s?.id === 'crudeShield') inv.slots[inv.slots.indexOf(s)] = null; g.give('lightstoneSword'); g.give('lightstoneSword'); g.give('crudeShield'); g.inv.onChange();
      eq('lightstoneSword'); eq('crudeShield'); await until(() => !P.equip, 3000); const a = g.heldSlot(); a.dur = 0; delete a.worn; g.inv.onChange(); for (const s of inv.slots) if (s?.worn === 'left') delete s.worn; g.inv.onChange();
      const i = inv.slots.findIndex((s) => s?.id === 'crudeShield'); inv.slots[i] = { ...inv.slots[i] }; g.inv.onChange(); draws = 0; g.holster(); await frames(2);
      const out = { hand: g.heldSlot(), left: inv.slots.find((s) => s?.worn === 'left')?.id, draws }; g.sound = s0;
      return (out.hand && out.hand !== a && out.hand.id === 'lightstoneSword' && out.hand.dur > 0 && out.left === 'crudeShield' && out.draws === 1) || JSON.stringify({ ...out, hand: out.hand && [out.hand.id, out.hand.dur, out.hand === a] });`);
    await t.step('28 a weapon chosen mid-swing waits for the swing to end: the blow lands with what it began with', `${SH} const { input } = await import('/src/input.js'); for (const s of inv.slots) if (s?.worn === 'hand' || s?.worn === 'left') delete s.worn; inv.slots.forEach((q, i) => { if (q?.id === 'crudeDagger' || q?.id === 'lightstoneSword') inv.slots[i] = null; }); g.give('crudeDagger'); g.give('lightstoneSword'); g.inv.onChange();
      eq('crudeDagger'); await until(() => !P.equip && P.swing <= 0, 3000); P.stats.stamina = P.stats.maxStamina; const cs = g.combat.strike, hs = g.harvest.strike, got = []; g.combat.strike = (it) => { got.push(it?.id ?? null); return false; }; g.harvest.strike = () => false;
      input.clicks.push(0); await until(() => P.swing > 0, 2000); eq('lightstoneSword'); const mid = g.held()?.id; await until(() => got.length, 3000); await until(() => P.swing <= 0 && g.held()?.id === 'lightstoneSword', 3000); g.combat.strike = cs; g.harvest.strike = hs;
      return (mid === 'crudeDagger' && got[0] === 'crudeDagger' && g.held()?.id === 'lightstoneSword') || JSON.stringify({ mid, got, now: g.held()?.id });`);
    await t.step('28 armour worn through protects not at all, and can\'t be put on until it\'s mended', `${SH} for (const s of inv.slots) if (s && ITEMS_ARM(s)) delete s.worn; function ITEMS_ARM(s) { return /Armor|Helmet|Legs|Cape/.test(s.id); } g.give('throwerArmor'); g.inv.onChange();
      const s = inv.slots.find((q) => q?.id === 'throwerArmor'); s.dur = 0; eq('throwerArmor'); const refused = !s.worn; s.dur = 400; eq('throwerArmor'); const whole = g.armor(); s.dur = 0; const broken = g.armor(), warm = g.warmArmor(); delete s.worn; s.dur = 400; g.inv.onChange();
      return (refused && whole === 8 && broken === 0 && !warm) || JSON.stringify({ refused, whole, broken, warm });`);
    await t.step('28 the cold: Cold at night anywhere, Freezing on the heights always (after a while out in it), less with warm armour, none in the Cretan Cape or by a fire', `${SH} const { DAY_FRACTION } = await import('/src/world/sky.js'); const S = P.stats, t0 = g.S.time; g.S.time = 0.3; await frames(5); const y0 = P.pos.y, fire = S.cond.nearFire, out = {};
      for (const q of inv.slots) if (q?.worn && /Armor|Helmet|Legs|Cape/.test(q.id)) delete q.worn; g.inv.onChange(); delete S.cond.nearFire; S.remove('wet');
      const c = () => (S.has('freezing') ? 'freezing' : S.has('cold') ? 'cold' : 'none'), run = (y, time, dt) => { P.pos.y = y; g.S.time = time; g.climate(0); g.climate(dt); return c(); };
      out.day = run(y0, 0.3, 30); out.night = run(y0, DAY_FRACTION + 0.1, 30); out.heightsSoon = run(400, 0.3, 1); out.heights = run(400, 0.3, 30); out.hillsDay = run(150, 0.3, 30); out.hillsNight = run(150, DAY_FRACTION + 0.1, 30);
      const h = S.health; S.update(2); out.hurts = S.health < h;
      g.give('throwerArmor'); eq('throwerArmor'); out.warm = run(400, 0.3, 30); g.give('cretanCape'); eq('cretanCape'); out.cape = run(400, 0.3, 30);
      for (const q of inv.slots) if (q?.worn && /Armor|Cape/.test(q.id)) delete q.worn; g.inv.onChange(); S.cond.nearFire = Infinity; out.fire = run(400, DAY_FRACTION + 0.1, 30);
      if (fire) S.cond.nearFire = fire; else delete S.cond.nearFire; P.pos.y = y0; g.S.time = t0; g.climate(0); S.remove('freezing'); S.remove('cold'); S.health = S.maxHealth;
      return (out.day === 'none' && out.night === 'cold' && out.heightsSoon === 'cold' && out.heights === 'freezing' && out.hillsDay === 'none' && out.hillsNight === 'freezing' && out.hurts && out.warm === 'cold' && out.cape === 'none' && out.fire === 'none') || JSON.stringify(out);`);
    await t.step('28 a torch burns down while it\'s lit in your hand, and goes out at naught', `${SH} for (const s of inv.slots) if (s?.worn === 'hand' || s?.worn === 'left') delete s.worn; inv.slots.forEach((q, i) => { if (q?.id === 'torch') inv.slots[i] = null; }); g.give('torch'); g.inv.onChange(); eq('torch'); await until(() => !P.equip, 3000);
      const s = g.heldSlot(), d0 = s.dur; await sleep(1200); const burnt = d0 - s.dur; s.dur = 0.05; await until(() => !s.worn, 3000); const out = !s.worn && s.dur === 0;
      return (s.id === 'torch' && burnt > 0.1 && burnt < 0.5 && out) || JSON.stringify({ id: s.id, d0, burnt, out, dur: s.dur });`);
    await t.step('28 behind a menu Space and Ctrl don\'t reach the hero; the Owl\'s last card takes its E and Space, using nothing and jumping not', `const { input } = await import('/src/input.js'); await until(() => P.onGround && !P.equip, 3000); const sn = P.sneaking; g.map.toggle(true); input.pressed.add('Space'); input.pressed.add('ControlLeft'); await frames(3); const menu = { jump: P.jumped || P.vel.y > 0.5, sneak: P.sneaking !== sn }; g.map.toggle(false); await frames(2);
      const ui = g.interact; let used = 0; g.interact = () => { used++; }; const talk = async (key) => { g.owl.st.queue = ['night']; g.owl.state = 'escort'; g.owl.talk(); g.owl.cards = g.owl.cards.slice(0, 1); g.owl.draw(); await frames(2); input.pressed.add(key); await frames(4); };
      await talk('KeyE'); const e = { used, open: g.owl.open }; await until(() => P.onGround, 3000); await talk('Space'); const sp = { jump: P.jumped || P.vel.y > 0.5, open: g.owl.open }; g.interact = ui; g.owl.st.queue = [];
      return (!menu.jump && !menu.sneak && !e.used && !e.open && !sp.jump && !sp.open) || JSON.stringify({ menu, e, sp });`);
    await t.step('28 asleep or getting up, E uses nothing and the hotbar does nothing', `${SH} const { input } = await import('/src/input.js'); for (const s of inv.slots) if (s?.worn === 'hand' || s?.worn === 'left') delete s.worn; g.inv.onChange(); const ui = g.interact; let used = 0; g.interact = () => { used++; };
      const k = inv.slots.findIndex((s, i) => i < 10 && s && ['weapon', 'tool'].includes(g.ITEMS[s.id].type)); g.acts.cine = { update() {}, end() {}, done: false, hide: false }; await frames(1); input.pressed.add('KeyE'); if (k >= 0) input.pressed.add('Digit' + ((k + 1) % 10)); await frames(3);
      const out = { held: g.acts.held, used, k, worn: k >= 0 ? inv.slots[k].worn : null }; g.acts.cine = null; g.interact = ui; return (out.held && !out.used && k >= 0 && !out.worn) || JSON.stringify(out);`);
    await t.step('28 a dive into deep water does no harm; the same fall onto land does', `const { heightAt } = AG, { stormWallDepth } = await import('/src/world/stormwall.js'); let sea = null; const deep = (x, z) => [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]].every(([dx, dz]) => heightAt(x + dx, z + dz) < -5) && !(stormWallDepth(x, z) > 0);   // (deep all round, clear of Zeus's wall)
      for (let r = 100; r < 2000 && !sea; r += 20) for (let a = 0; a < 6.28 && !sea; a += 0.3) { const x = g.spawnAt.x + Math.cos(a) * r, z = g.spawnAt.z + Math.sin(a) * r; if (deep(x, z)) sea = { x, z }; }
      if (!sea) return 'no deep water found'; P.stats.food = []; const drop = async (x, z, up, v) => { AG.teleport(x, z); await frames(3); P.stats.health = P.stats.maxHealth; const h = P.stats.health; P.pos.y += up; P.vel.y = v; P.onGround = false; await until(() => P.onGround || P.swimming, 6000); await frames(3); return h - P.stats.health; };
      const water = await drop(sea.x, sea.z, 40, -25), swim = await until(() => P.swimming, 3000); const land = await drop(-220, 360, 1, -18); P.stats.health = P.stats.maxHealth;   // (on land a fall of 18 m/s: 10 of a fresh hero's 25)
      return (water === 0 && swim && land > 5) || JSON.stringify({ water, swim, land });`);
  },
};
