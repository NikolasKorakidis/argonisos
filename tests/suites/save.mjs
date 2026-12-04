// Saving, without a browser or a GPU (review, Dec): what a thing carries of its own (its wear) survives every way it can
// leave the pack and come back (dropped and picked up, into a chest and out, into the grave and back), the grave puts
// back on what you fell in, and a save loads back as it was written. A save whose parts can't all be read loses only those
// parts; the previous good save is kept and can be gone back to; the explored map's picture is made again only when the
// map has changed; and a save on the death screen wakes you by the bed, or where the trial began with the bed gone.
// The pack, the grave and the save run here as they do in the game; the rest of the game is stood in for by small stubs.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../lib/server.mjs';

// (the browser's storage, and the image the map's fog is drawn from, for Node)
const store = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear(), keys: () => [...m.keys()] }; };
globalThis.localStorage = store(); globalThis.sessionStorage = store();
globalThis.Image ??= class { set src(v) { this._src = v; } };

export default {
  name: 'Saves and durability',
  node: true,
  async run(t) {
    const mod = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
    const { Inventory, extraOf, graveOf, regain } = await mod('src/game/inventory.js');
    const { Stats } = await mod('src/player/stats.js');
    const SV = await mod('src/game/save.js');
    const KEY = 'argonisos.world.v1';

    // ---- durability: a broken axe (dur 0) stays broken through a drop, a chest and the grave; a worn one keeps its wear
    {
      const inv = new Inventory(); inv.add('crudeAxe', 1); inv.add('crudeDagger', 1); const axe = inv.slots.find((s) => s?.id === 'crudeAxe'); axe.dur = 0; inv.slots.find((s) => s?.id === 'crudeDagger').dur = 33;
      // dropped (game.js hud.onDrop → pickups.drop → the pickup's extra → g.give), the pickup's extra kept as a save keeps it
      const d = inv.drop(inv.slots.indexOf(axe)), onGround = JSON.parse(JSON.stringify({ item: d.id, n: d.n, extra: extraOf(d) }));
      const back = new Inventory(); back.add(onGround.item, onGround.n, extraOf(onGround.extra));
      t.check('a broken axe dropped and picked up again is still broken', back.slots.find((s) => s?.id === 'crudeAxe')?.dur === 0, JSON.stringify(back.slots.filter(Boolean)));
      // into a chest and out (build.js: the chest's own pack, both ways)
      const chest = new Inventory(); const dag = inv.slots.find((s) => s?.id === 'crudeDagger'); chest.add(dag.id, dag.n, extraOf(dag)); chest.add('crudeAxe', 1, extraOf({ dur: 0 }));
      const out = new Inventory(); for (const s of chest.slots.filter(Boolean)) out.add(s.id, s.n, extraOf(s));
      t.check('…through a chest and back, the broken axe stays broken and the dagger keeps its wear', out.slots.find((s) => s?.id === 'crudeAxe')?.dur === 0 && out.slots.find((s) => s?.id === 'crudeDagger')?.dur === 33, JSON.stringify(out.slots.filter(Boolean)));
      t.check('…and something without wear gets none', extraOf({ id: 'stone', n: 3 }) === undefined && (() => { const i = new Inventory(); i.add('stone', 3, extraOf({ id: 'stone', n: 3 })); return !('dur' in i.slots.find(Boolean)); })());
    }
    // ---- the grave: everything with its slot and whether it was worn; taken back, into the old slots and worn again
    {
      const inv = new Inventory(); inv.add('crudeAxe', 1); inv.add('crudeShield', 1); inv.add('throwerArmor', 1); inv.add('throwerHelmet', 1); inv.add('wood', 12);
      const S = (id) => inv.slots.find((s) => s?.id === id); S('crudeAxe').worn = 'hand'; S('crudeAxe').dur = 0; S('crudeShield').worn = 'left'; S('throwerArmor').worn = 'body'; S('throwerHelmet').worn = 'head'; S('throwerHelmet').dur = 0;
      const at = Object.fromEntries(['crudeAxe', 'crudeShield', 'throwerArmor', 'wood'].map((id) => [id, inv.slots.indexOf(S(id))]));
      const grave = JSON.parse(JSON.stringify(graveOf(inv.slots)));   // (as a save keeps it)
      const after = new Inventory(); after.slots[at.throwerArmor] = { id: 'stone', n: 1 };   // (picked up on the way back, into the armour's old slot)
      const left = regain(after, grave), G = (id) => after.slots.find((s) => s?.id === id);
      t.check('the grave gives back everything, each thing to the slot it was in where that\'s free', left.length === 0 && ['crudeAxe', 'crudeShield', 'wood'].every((id) => after.slots[at[id]]?.id === id) && after.count('wood') === 12 && after.count('throwerArmor') === 1, JSON.stringify(after.slots.map((s) => s && s.id)));
      t.check('…the gear you fell in worn again: the shield, and the armour though its slot was taken', G('crudeShield').worn === 'left' && G('throwerArmor').worn === 'body', JSON.stringify(after.slots.filter(Boolean)));
      t.check('…but not what is broken, which keeps its wear (the axe and the helmet at 0)', !G('crudeAxe').worn && G('crudeAxe').dur === 0 && !G('throwerHelmet').worn && G('throwerHelmet').dur === 0, JSON.stringify([G('crudeAxe'), G('throwerHelmet')]));
      const full = new Inventory(); for (let i = 0; i < full.slots.length; i++) full.slots[i] = { id: 'stone', n: 50 };
      const spill = regain(full, JSON.parse(JSON.stringify(graveOf([{ id: 'crudeAxe', n: 1, dur: 0 }]))));
      t.check('…and with the pack full, what won\'t fit comes back to lie on the ground, its wear kept', spill.length === 1 && spill[0].dur === 0 && extraOf(spill[0])?.dur === 0, JSON.stringify(spill));
    }

    // ---- a save and its load: a game stood in for by stubs that keep what they're given
    const game = (o = {}) => {
      const inv = new Inventory(), st = new Stats(), log = [], calls = { fog: 0 };
      const P = { pos: { x: 10, y: 5, z: 20 }, yaw: 1, camYaw: 2, dead: false, stats: st, hero: { look: { body: 'woman' }, setLook(l) { this.look = l; } }, spawn(x, z) { this.pos.x = x; this.pos.z = z; this.pos.y = 0; } };
      const keep = (name, extra = {}) => ({ st: {}, data: null, toJSON() { return this.data; }, load(d) { if (o.broken === name) throw new Error('damaged'); this.data = d; }, ...extra });
      const g = { player: P, inv, S: { time: 0.3, day: 4, tier: 1, bed: null }, spawnAt: { x: -286, z: -380 }, calls, log,
        build: keep('build', { data: [{ id: 'wall', x: 1 }] }), pickups: keep('pickups', { data: { taken: ['a'], drops: [] } }),
        harvest: { hp: new Map(), picked: new Map(), bare: new Map(), stumps: [], toJSON() { return { removed: ['1,2,3'], hp: [], picked: [['4,5,6', 3.5]], bare: [], stumps: [], logs: [] }; }, addStump() {}, loadLogs() {} },
        veg: { removed: new Set() }, map: { st: {}, fogV: 1, fog: { width: 4, height: 4, toDataURL() { calls.fog++; return 'data:image/png;base64,AAAA'; } }, fctx: { clearRect() {}, drawImage() {} } },
        trial: { st: { offered: {}, scraps: [], carvings: [], looted: [] }, mountHead() {}, drawPower() {} }, owl: { st: {} }, guide: { st: {} },
        structures: { uses: [], ruin() {} }, crafting: { discover() {} }, hud: { toast: (m) => log.push(m) },
        graves: { list: [], toJSON() { return this.list; }, load(l) { this.list = l; } }, acts: { restSpot: null, bedNear: () => o.bed || null, wakeSpot: (b) => ({ x: b.pos.x + 1.1, z: b.pos.z }) } };
      return g;
    };
    localStorage.clear();
    const a = game(); a.inv.add('crudeAxe', 1); a.inv.add('throwerArmor', 1); a.inv.add('wood', 9); const ax = a.inv.slots.find((s) => s?.id === 'crudeAxe'); ax.dur = 0; a.inv.slots.find((s) => s?.id === 'throwerArmor').worn = 'body';
    a.lastHeld = ['crudeAxe']; a.player.stats.skills.axe = { level: 7, xp: 2000, seen: true }; a.player.stats.add('corpseRun', 30); a.graves.list = [{ x: 1, y: 2, z: 3, slots: graveOf([{ id: 'stone', n: 2, worn: undefined }]) }];
    const ok = SV.save(a), b = game(), loaded = SV.load(b);
    const pack = (g) => JSON.stringify(g.inv.slots.filter(Boolean));
    t.check('a save loads back whole: the pack (wear and worn gear), the day and hour, the skills, the conditions, what R takes up, the grave, the world\'s changes',
      ok && loaded === true && b.loadedWhole && !b.saveDamaged && pack(b) === pack(a) && b.S.day === 4 && b.S.time === 0.3 && b.player.stats.skills.axe.level === 7 && b.player.stats.cond.corpseRun === 30
        && b.lastHeld.join() === 'crudeAxe' && b.graves.list.length === 1 && b.veg.removed.has('1,2,3') && b.harvest.picked.get('4,5,6') === 3.5 && b.build.data?.[0]?.id === 'wall' && b.player.pos.x === 10 && b.player.pos.y === 5 && b.player.hero.look.body === 'woman',
      JSON.stringify({ ok, loaded, damaged: b.saveDamaged, pack: pack(b), day: b.S.day, axe: b.player.stats.skills.axe, cond: b.player.stats.cond, held: b.lastHeld, pos: b.player.pos }));

    // ---- the map's picture: made once, and again only when more of the map has been uncovered
    { const c = game(); c.calls.fog = 0; SV.save(c); SV.save(c); const same = c.calls.fog; c.map.fogV = 2; SV.save(c, { auto: true }); const auto = c.calls.fog; SV.save(c); t.check('the explored map\'s picture is made again only once the map has changed (and the minute\'s save never makes it itself)', same <= 1 && auto === same && c.calls.fog === same + 1, JSON.stringify({ same, auto, after: c.calls.fog })); }

    // ---- one damaged part loses only itself
    {
      SV.save(a); const c = game({ broken: 'build' }); const r = SV.load(c);
      t.check('a save with one damaged part loads the rest, names the part, and keeps a copy', r === true && c.saveDamaged?.join() === 'what you built' && pack(c) === pack(a) && c.S.day === 4 && !c.loadedWhole && localStorage.getItem(KEY + '.bak') === localStorage.getItem(KEY), JSON.stringify({ r, damaged: c.saveDamaged, pack: pack(c) }));
      t.check('…and the message says what was lost and that the rest is kept', /what you built/.test(SV.savePart(c.saveDamaged)) && /Everything else/.test(SV.savePart(c.saveDamaged)));
      localStorage.setItem(KEY, '{"v":1,"S":'); const lost = SV.load(game());
      t.check('a save that can\'t be read at all is still set aside and a new trial starts (as before)', lost === 'lost' && localStorage.getItem(KEY + '.bak') === '{"v":1,"S":' && !localStorage.getItem(KEY));
    }
    // ---- the previous good save: kept once a save loaded whole is saved over, offered, and gone back to
    {
      localStorage.clear(); SV.save(a); const first = localStorage.getItem(KEY);
      const c = game(); SV.load(c); c.loaded = true; c.S.day = 9; SV.save(c);
      const prev = SV.prevSave();
      t.check('saving over a save that loaded whole keeps it as the previous save', localStorage.getItem(KEY + '.prev') === first && prev?.day === 4 && JSON.parse(localStorage.getItem(KEY)).S.day === 9, JSON.stringify(prev));
      c.S.day = 10; SV.save(c);
      t.check('…not again within a quarter of an hour', JSON.parse(localStorage.getItem(KEY + '.prev')).S.day === 4);
      const fresh = game(); fresh.wrote = true; localStorage.setItem(KEY + '.prev.at', '1'); SV.save(fresh);
      t.check('…and a new trial doesn\'t write over an old world\'s previous save', JSON.parse(localStorage.getItem(KEY + '.prev')).S.day === 4);
      const was = localStorage.getItem(KEY), done = SV.restorePrev();
      t.check('going back to it puts it in the save\'s place, the save as it was kept beside it', done && JSON.parse(localStorage.getItem(KEY)).S.day === 4 && localStorage.getItem(KEY + '.bak') === was);
      SV.clearSave(); t.check('…and a new trial clears both', !localStorage.getItem(KEY) && !SV.prevSave());
    }
    // ---- a save on the death screen: by the bed while it stands, where the trial began once it's gone
    {
      const bed = { pos: { x: 50, y: 3.2, z: 60 } }, c = game({ bed }); c.S.bed = { x: 50, z: 61, bx: 50, bz: 60 }; c.player.dead = true; c.player.stats.dead = true; SV.save(c); const d = JSON.parse(localStorage.getItem(KEY));
      t.check('dying saves you by your bed, at the bed\'s height (never under its floor), with Zeus\'s Favour and No Skill Drain on you', Math.abs(d.player.x - 51.1) < 1e-6 && d.player.y === 3.2 && d.player.z === 60 && d.player.stats.cond.zeusBuff > 0 && d.player.stats.cond.noSkillDrain > 0 && d.S.bed?.bx === 50, JSON.stringify(d.player));
      const e = game(); e.S.bed = { x: 50, z: 61 }; e.player.dead = e.player.stats.dead = true; SV.save(e); const f = JSON.parse(localStorage.getItem(KEY));
      t.check('…and with the bed gone, where the trial began, on the ground, the bed forgotten', f.player.x === -286 && f.player.z === -380 && f.player.y === undefined && f.S.bed === null, JSON.stringify({ p: f.player, bed: f.S.bed }));
    }
    // ---- death's toll: none while No Skill Drain lasts
    {
      const st = new Stats(); st.skills.axe = { level: 10, xp: 5000, seen: true }; st.revive(); const spared = st.deathPenalty(); st.remove('noSkillDrain'); const taken = st.deathPenalty();
      t.check('after a death, No Skill Drain spares the next fall\'s toll; without it, the toll is taken', st.cond.zeusBuff > 0 && spared.length === 0 && taken.length === 1 && st.skills.axe.xp < 5000, JSON.stringify({ spared, taken }));
    }
    // ---- health comes back in ticks, from food only
    {
      const st = new Stats(); st.health = 10; for (let i = 0; i < 600; i++) st.update(1 / 60);
      const fed = new Stats(); fed.eat('cookedMeat', { health: 40, stamina: 30, regen: 2, duration: 1200 }); fed.eat('olive', { health: 7, stamina: 20, regen: 1, duration: 600 }); fed.health = 10;
      const h0 = fed.health; for (let i = 0; i < 590; i++) fed.update(1 / 60); const before = fed.health; for (let i = 0; i < 20; i++) fed.update(1 / 60);
      t.check('no food, no health back; fed, it comes every 10 s, the foods\' regen summed (2 + 1)', st.health === 10 && before === h0 && Math.abs(fed.health - h0 - 3) < 1e-6, JSON.stringify({ unfed: st.health, h0, before, after: fed.health }));
    }
  },
};
