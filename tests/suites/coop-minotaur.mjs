// The Minotaur fought by two players (src/net/beasts.js, trial.js follow): one lays the tribute and he comes for both; the
// same move at the same moment on both screens; a parry by either makes him reel; stone for both until his dead are beaten,
// though one of them never sees him wake; handed from one to the other between his moves; and killed once for both, each
// given his power, with one lot of what he leaves.
import { duo, clean } from '../lib/pair.mjs';

export default {
  name: 'Together: the Minotaur', node: true, slow: true,
  async run(s) {
    const D = await duo(s), [t, b] = D.games, both = (f) => Promise.all([t, b].map((r) => r.eval(f))), all = (f, ms) => Promise.all([t, b].map((r) => r.until(f, ms)));
    await both(`g.S.peaceful = true; P.stats.revive?.(); P.stats.god = true; for (const c of [...g.creatures.list]) if (!c.far) g.creatures.remove(c); const u = g.structures.uses.find((q) => q.kind === 'summon' && q.boss === 'minotaur'); P.spawn(u.center.x + (g.net.lead ? 12 : -12), u.center.z + 9); return 1`);
    const near = await all('[...g.net.others.values()][0]?.pos.distanceTo(P.pos) < 40', 8000); s.check('both stand in the arena', near.every(Boolean), JSON.stringify(near));
    // ---- he comes for both
    await t.eval(`(g.trial.st.paid ||= {}).minotaur = true; g.trial.summon(g.structures.uses.find((q) => q.kind === 'summon' && q.boss === 'minotaur')); return 1`);
    await b.step('the tribute laid by one, he is on his way for the other too', `return await until(() => g.trial.arrival, 3000) ? true : 'nothing comes';`);
    const here = await all('g.trial.boss && !g.trial.arrival && !(g.trial.boss.intro > 0)', 20000); s.check('he stands before both', here.every(Boolean), JSON.stringify(here));
    const who = await both('const c = g.trial.boss; return [c.id, !!c.far, Math.round(c.max), !g.trial.bar.classList.contains("hidden"), !!g.trial.st.broken?.labyrinth]');
    s.check('one Minotaur, run by one of the two', who[0][0] === who[1][0] && who[0][1] !== who[1][1], JSON.stringify(who)); s.check('his bar and his broken arena on both', who.every((w) => w[3] && w[4]), JSON.stringify(who));
    const took = await b.eval(`const c = g.trial.boss; await until(() => !(c.tired > 0) && !(c.intro > 0), 9000); const h = g.trial.boss.hp; g.creatures.hurt(g.trial.boss, [[130, 'force']], P.pos, { armed: true }); await sleep(700); return h - g.trial.boss.hp`); s.check('a blow takes less off him for there being two of you', took > 85 && took < 115, String(took));
    // ---- his moves, on both
    const own = async () => (await t.eval('return !g.trial.boss?.far')) ? [t, b] : [b, t]; let [o, f] = await own();
    const hark = `const L = [], t0 = performance.now(); let was = null; await until(() => { const m = g.trial.boss?.move, k = m && (m.n ?? m); if (k && k !== was) L.push(m.k); was = k || was; return performance.now() - t0 > 22000; }, 24000); return L`;   // (both listen as long, whoever of them has him: he may go over in the middle of it)
    const [S, M] = await Promise.all([f.eval(hark), o.eval(hark)]), [few, all_] = S.length < M.length ? [S, M] : [M, S], n = few.filter(((j) => (k) => { const at = all_.indexOf(k, j); if (at < 0) return false; j = at + 1; return true; })(0)).length; s.check('the moves one is dealt the other sees', few.length >= 2 && n >= few.length - 1 && all_.length - few.length <= 2, JSON.stringify([S, M]));   // (one more or less at either end: the two don't begin and end at the same instant)
    [, f] = await own(); const p = await both('const c = g.trial.boss; return [c.pos.x, c.pos.z]'); s.check('and he stands in the same place', Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) < 4, JSON.stringify(p));
    // ---- a parry by the one he isn't after
    // (parried again if it met him in the middle of a roar on the other computer, where nothing stops him)
    await f.eval(`const down = () => ['tired', 'reel'].includes(g.trial.boss?.move?.k); for (let i = 0; i < 8 && !down(); i++) { await until(() => down() || g.trial.reel(g.trial.boss, 2.5), 6000); await until(down, 1500); } return 1`); const reels = await all('["tired", "reel"].includes(g.trial.boss?.move?.k) || g.trial.boss?.tired > 0', 5000); s.check('a parry by either makes him reel, seen by both', reels.every(Boolean), JSON.stringify(reels));
    // ---- handed over between his moves
    [o, f] = await own(); const to = await f.eval('return g.net.id'); await o.eval(`const c = g.trial.boss; await until(() => c.far || (!c.move && !(c.intro > 0)), 15000); if (!c.far) g.net.beasts.give(c, g.net.others.get(${JSON.stringify(to)})); return 1`);   // (or he has turned by himself meanwhile)
    await f.step('he turns to the other, whole', `const c = await until(() => g.trial.boss && !g.trial.boss.far && g.trial.boss, 4000); return c && c.hp > c.max * 0.5 && c.state === 'chase' && c.arena ? true : c ? [c.hp, c.max, c.state, !!c.arena].join() : 'still theirs';`);
    await o.step('and is theirs for the one who had him', `return await until(() => g.trial.boss?.far, 4000) ? true : 'no';`);
    // ---- stone
    await b.eval(`g.creatures.hurt(g.trial.boss, [[99999, 'force']], P.pos, { armed: true }); return 1`); const stone = await all('g.trial.boss?.stone?.set', 14000); s.check('at half his health he is stone for both', stone.every(Boolean), JSON.stringify(stone));
    const half = await both('const c = g.trial.boss; return c.hp / c.max'); s.check('and at half, however hard the blow', half.every((h) => Math.abs(h - 0.5) < 0.02), JSON.stringify(half));
    const none = await b.eval(`const c = g.trial.boss, h = c.hp; g.creatures.hurt(c, [[500, 'slash']], P.pos, { armed: true }); g.creatures.hurt(c, [[500, 'slash']], P.pos, { armed: true }); await sleep(400); return h - g.trial.boss.hp`); s.check('no blow of either hurts the stone', Math.abs(none) < 1, String(none));
    // (his dead beaten as they rise, by the one who doesn't run him: a friend's blows count on them as well)
    [, f] = await own();
    const up = await f.eval('return until(() => g.trial.boss?.stone?.left > 0, 15000)'); s.check('his dead are counted for the friend', !!up, 'none counted');
    await f.eval(`window.__k = 0; window.__iv = setInterval(() => { for (const k of [...g.creatures.list]) if (k.summoned && !k.dead) { g.creatures.hurt(k, [[9999, 'slash']], P.pos, { armed: true }); window.__k++; } }, 150); return 1`);
    const out = await all('g.trial.boss && !g.trial.boss.stone', 40000); await f.eval('clearInterval(window.__iv); return 1'); s.check('his dead beaten, he breaks out of it for both', out.every(Boolean), JSON.stringify(await both('const c = g.trial.boss; return [c?.stone?.ph, c?.stone?.wave, c?.stone?.left, window.__k]')));
    await t.eval('await sleep(600); return 1'); [, f] = await own(); await f.eval(`g.trial.boss.stone = { ph: 'waves', t: 5, did: {}, wave: 1, foes: [], due: 0, next: 0, set: true }; return 1`); await f.step('one who never saw him wake sees him free all the same', `return await until(() => g.trial.boss && !g.trial.boss.stone, 3000) ? true : 'stone for ever';`);
    // ---- his end, and what each has of it
    await both(`g.trial.st.power = null; window.__had = new Set(g.pickups.drops.map((d) => d.id)); return 1`); [, f] = await own(); await f.eval(`await until(() => g.trial.boss && !(g.trial.boss.intro > 0), 5000); g.creatures.hurt(g.trial.boss, [[99999, 'force']], P.pos, { sure: true }); return 1`);
    const end = await all('!g.trial.boss && g.trial.st.down.minotaur', 6000); s.check('struck down by the one he wasn\'t after, he falls for both', end.every(Boolean), JSON.stringify(await both('return [!!g.trial.boss, g.trial.boss?.hp, g.trial.st.down.minotaur]')));
    const pow = await both('return [g.trial.st.power, !!g.trial.dying, !!g.trial.st.paid?.minotaur]'); s.check('and each is given his power', pow.every((x) => x[0] && x[1] && !x[2]) && pow[0][0] === pow[1][0], JSON.stringify(pow));
    const done = await all('!g.trial.dying', 45000); s.check('his end runs out on both', done.every(Boolean), JSON.stringify(done)); await t.eval('await sleep(1200); return 1');
    const lots = await both(`return g.pickups.drops.filter((d) => !window.__had.has(d.id) && ['minotaurHead', 'minotaurHide', 'sharpBone'].includes(d.item)).map((d) => d.id + d.item + d.n).sort()`); s.check('leaving one lot between them', lots[0].length > 0 && lots[0].join() === lots[1].join() && lots[0].filter((x) => x.includes('minotaurHead')).length === 1, JSON.stringify(lots));
    await both('P.stats.god = false; return 1'); clean(s, t, b); await D.end();
  },
};
