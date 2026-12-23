// The Chimera fought by two players (src/net/beasts.js, chimera-fight.js chimeraTold, chimeraLaid): it comes for both, what it
// throws and what burns on the ground lies in the same places, each head's end is the same moment for both (the burn, the
// fall and its silence, the serpent), a parry by either throws the serpent down, and its end is both's, with its power.
import { duo, clean } from '../lib/pair.mjs';

export default {
  name: 'Together: the Chimera', node: true, slow: true,
  async run(s) {
    const D = await duo(s), [t, b] = D.games, both = (f) => Promise.all([t, b].map((r) => r.eval(f))), all = (f, ms) => Promise.all([t, b].map((r) => r.until(f, ms)));
    const own = async () => ((await t.eval('return !g.trial.boss?.far')) ? [t, b] : [b, t]), told = async (n, f, ms, why = 'return JSON.stringify([g.trial.boss?.hp / g.trial.boss?.max, g.trial.boss?.ch?.phase, g.trial.boss?.move?.k, !!g.trial.boss?.far])') => { const r = await all(f, ms); s.check(n, r.every(Boolean), r.every(Boolean) ? '' : JSON.stringify([r, await both(why)])); };
    await both(`g.S.peaceful = true; P.stats.revive?.(); P.stats.god = true; for (const c of [...g.creatures.list]) if (!c.far) g.creatures.remove(c); const u = g.structures.uses.find((q) => q.kind === 'summon' && q.boss === 'chimera'); P.spawn(u.center.x + (g.net.lead ? 10 : -10), u.center.z + 12); return 1`);
    await told('both stand in its lair', '[...g.net.others.values()][0]?.pos.distanceTo(P.pos) < 40', 8000, 'return P.pos.toArray()');
    await t.eval(`(g.trial.st.paid ||= {}).chimera = true; g.trial.summon(g.structures.uses.find((q) => q.kind === 'summon' && q.boss === 'chimera')); return 1`);
    await told('it comes for both', 'g.trial.boss?.type === "chimera" && !g.trial.arrival && !(g.trial.boss.intro > 0)', 22000);
    const who = await both('const c = g.trial.boss; return [c?.id, !!c?.far]'); s.check('one Chimera, run by one of the two', who[0][0] === who[1][0] && who[0][1] !== who[1][1], JSON.stringify(who));
    // ---- what it throws falls in the same places
    const move = async (k) => { const [o] = await own(); await o.eval(`const { chimeraMove } = await import('/src/game/chimera-fight.js'); const c = g.trial.boss; await until(() => !c.move, 9000); g.trial.cancelMove(c); chimeraMove(g.trial, c, '${k}'); return 1`); return own(); };
    // ---- the lion's end: the burn (a blow takes a 1.3th off it, for two of you: beasts.js burden)
    await b.eval(`const c = g.trial.boss; g.creatures.hurt(c, [[(c.hp - c.max * 0.68) * 1.3, 'force']], P.pos, { armed: true }); return 1`);
    await told('at the end of the lion it burns, for both', 'g.trial.boss?.move?.k === "burn"', 16000); await told('the waves of fire roll for both', 'g.trial.boss?.ch?.rings.length > 0', 12000);
    const ward = await b.eval(`const c = g.trial.boss, h = c.hp; g.creatures.hurt(c, [[300, 'slash']], P.pos, { armed: true }); await sleep(300); return [h - c.hp, !!c.ward]`); s.check('and nothing hurts it meanwhile', Math.abs(ward[0]) < 1 && ward[1], JSON.stringify(ward));
    await told('then it is the goat\'s fight on both', 'g.trial.boss?.ch?.phase === 2 && g.trial.boss.move?.k !== "burn"', 30000);
    const rocks = await both('return (g.structures.lair?.cover || []).map((c) => c.broken ? 1 : 0).join("")');
    s.check('the same rocks are broken for both', rocks[0] === rocks[1], JSON.stringify(rocks));
    await move('gobs'); await told('its fire is in the air, or burning on the ground, for both', 'g.trial.boss?.ch && g.trial.boss.ch.lobs.length + g.trial.boss.ch.pools.length > 0', 7000);
    await all('g.trial.boss?.ch?.lobs.length === 0 && g.trial.boss.ch.pools.length > 0', 6000); const pools = await both('return g.trial.boss.ch.pools.map((p) => [p.p.x, p.p.z])');
    s.check('and burns in the same places', pools[0].length > 0 && pools[1].length > 0 && pools[1].filter((p) => pools[0].some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1)).length >= Math.min(pools[0].length, pools[1].length) - 1, JSON.stringify(pools));
    // ---- the goat's end: the fall, the silence, the serpent
    let [, f] = await own(); await f.eval(`const c = g.trial.boss; g.creatures.hurt(c, [[(c.hp - c.max * 0.33) * 1.3, 'force']], P.pos, { armed: true }); return 1`);
    await told('at the end of the goat it falls, for both', 'g.trial.boss?.ch?.slain', 16000); await told('and the music with it', '(g.trial.boss?.ch?.hush || 0) > 0 || g.trial.boss?.ch?.phase === 3', 6000);
    await told('then the serpent rises, for both', 'g.trial.boss?.ch?.phase === 3 && g.trial.boss.move?.k !== "fall" && !g.trial.boss.ward', 40000);
    // ---- a parry by the one it isn't after
    [, f] = await own(); const down = await f.eval(`return until(() => g.trial.reel(g.trial.boss, 2.5), 9000)`); s.check('a parry by either throws it down', down === 'down', String(down)); await told('and both see it on the ground', 'g.trial.boss?.move?.k === "floored"', 4000);
    // ---- its end
    await both('g.trial.st.power = null; window.__n = g.pickups.drops.length; return 1'); [, f] = await own(); await f.eval(`g.creatures.hurt(g.trial.boss, [[99999, 'force']], P.pos, { sure: true }); return 1`);
    await told('it dies for both', '!g.trial.boss && g.trial.st.down.chimera', 12000); const pow = await both('return [g.trial.st.power, !!g.trial.st.paid?.chimera]'); s.check('and each is given its power', pow[0][0] && pow[0][0] === pow[1][0] && !pow[0][1] && !pow[1][1], JSON.stringify(pow));
    await told('its end runs out on both', '!g.trial.dying', 45000, 'return JSON.stringify(g.trial.dying?.t)'); await t.eval('await sleep(1200); return 1');
    const lots = await both(`return g.pickups.drops.slice(window.__n).map((d) => d.id + d.item + d.n).filter((x) => /chimera/i.test(x)).sort()`); s.check('leaving one lot between them', lots[0].length > 0 && lots[0].join() === lots[1].join() && lots[0].filter((x) => /chimeraHead/.test(x)).length === 1, JSON.stringify(lots));
    await both('P.stats.god = false; return 1'); clean(s, t, b); await D.end();
  },
};
