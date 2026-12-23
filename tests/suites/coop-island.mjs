// The island two players share (src/net/island.js): whatever one does to it is done for the other. Trees, logs, stones, what
// lies about, what is built, the hour and the sky, what is found; and that a line dropped and picked up again loses nothing.
import { duo, clean } from '../lib/pair.mjs';

export default {
  name: 'Together: the island', node: true, slow: true,
  async run(s) {
    const D = await duo(s), [t, b] = D.games;
    // ---- the island
    const tree = await t.eval(`const c = await until(() => { for (const c of g.colliders.near(P.pos.x, P.pos.z, 60)) if (c.ref?.cx !== undefined && !g.veg.gone([c.ref.cx, c.ref.cz, c.ref.i].join()) && c.trunk) return c; for (const [k, L] of g.colliders.groups) if (k[0] === 'v') for (const c of L) if (c.h && c.ref?.cx !== undefined) return c; }, 8000); if (!c) return null; const { SPECIES } = await import('/src/world/flora.js'); window.__t = c.ref; g.harvest.fell(c, SPECIES[c.ref.sp], { x: 1, z: 0 }); return [c.ref.cx, c.ref.cz, c.ref.i].join();`);
    await b.step('a tree you fell falls for them', `const id = '${tree}'; if (id === 'null') return 'no tree near'; return await until(() => g.veg.removed.has(id), 4000) ? true : 'still stands';`);
    await b.step('and leaves its stump and its log', `return await until(() => g.harvest.stumps.length === 1 && g.harvest.logs.length >= 1, 15000) ? true : g.harvest.stumps.length + ' stumps, ' + g.harvest.logs.length + ' logs';`);
    await t.until('g.harvest.logs.every((l) => l.asleep) && !g.harvest.falling.length', 25000); const logs = await t.eval(`return g.harvest.logs.map((l) => [l.id, ...l.P[0].toArray().map((v) => +v.toFixed(1))].join()).sort().join(' ')`);
    await b.step('the log lies in one place for both', `const want = ${JSON.stringify(logs)}; const f = () => g.harvest.logs.map((l) => [l.id, ...l.P[0].toArray().map((v) => +v.toFixed(1))].join()).sort().join(' '); return await until(() => f() === want, 6000) ? true : f() + ' not ' + want;`);
    const it = await b.eval(`const v = await until(() => g.pickups.visible.find((v) => v.kind !== 'drop'), 6000); g.pickups.take(v); return v.id`); await t.step('a stone they pick up is gone for you', `return await until(() => g.pickups.taken.has('${it}'), 3000) ? true : 'still lies there';`);
    await t.eval(`window.__d = g.pickups.drop('sword' in g.ITEMS ? 'sword' : 'wood', 3, P.pos.x + 6, P.pos.z, undefined, P.pos.y); return 1`); await b.step('what you drop lies there for them', `return await until(() => g.pickups.drops.length === 1, 3000) ? true : g.pickups.drops.length;`);
    const both = await Promise.all([t, b].map((r) => r.eval(`const d = g.pickups.drops[0]; if (!d) return 'none'; return await new Promise((ok) => g.net.claim(d, ok));`))); t.check('of two who reach for it, one has it', both.filter((x) => x === true).length === 1, JSON.stringify(both));
    // ---- what is built
    await t.eval(`g.S.freeBuild = true; const y = (x, z) => P.groundHere(x, z); const x = P.pos.x + 4, z = P.pos.z + 4; window.__p = B.place('chest', new V(x, y(x, z), z), 0); window.__f = B.place('campfire', new V(x + 3, y(x + 3, z), z), 0); return 1`);
    await b.step('what you build stands for them', `return await until(() => B.placed.length === 2, 3000) ? true : B.placed.length;`);
    await t.eval(`__p.inv.slots[0] = { id: 'wood', n: 7 }; return 1`); await b.step('what you put in a chest is in it for them', `return await until(() => B.placed.find((p) => p.inv)?.inv.slots[0]?.n === 7, 3000) ? true : JSON.stringify(B.placed.find((p) => p.inv)?.inv.slots[0]);`);
    await b.eval(`B.openChest(B.placed.find((p) => p.inv)); return 1`); await t.step('a chest a friend looks in is not yours to open', `return await until(() => g.net.chestOf(__p), 3000) ? true : 'free';`); await b.eval(`B.closeChest(); g.hud.toggle(false); return 1`);
    await b.eval(`const p = B.placed.find((p) => p.def.fire); p.state.lit = false; p.state.doused = true; p.flame.visible = false; return 1`); await t.step('a fire they put out is out', `return await until(() => !__f.state.lit, 3000) ? true : 'burns';`);
    await b.eval(`const p = B.placed.find((p) => p.def.fire); B.remove(p, true); B.recompute(); return 1`); await t.step('what they take down is gone, and dropped once', `return await until(() => B.placed.length === 1, 3000) && !g.pickups.drops.length ? true : B.placed.length + ' stand, ' + g.pickups.drops.length + ' dropped';`);
    await t.eval(`const x = P.pos.x - 6, z = P.pos.z - 6, y = P.groundHere(x, z); window.__w = B.place('wall', new V(x, y, z), 0); window.__w2 = B.place('wall', new V(x, y + __w.def.size?.[1] || y + 2.5, z), 0); return B.placed.length`);
    await b.until('B.placed.length >= 2', 3000); const n0 = await t.eval(`return B.placed.length`); await t.eval(`B.breakPiece(__w); await sleep(900); return 1`);
    const [na, nb] = await Promise.all([t, b].map((r) => r.eval(`await sleep(700); return [B.placed.length, g.pickups.drops.reduce((a, d) => a + d.n, 0)].join()`))); t.check(`a wall that falls leaves the same for both (${n0} stood)`, na === nb, `${na} against ${nb} (stand, dropped)`);
    // ---- the hour, the sky, the trial
    await t.eval(`g.S.time = 0.5; return 1`); await b.step('the hour is yours', `return await until(() => Math.abs(g.S.time - 0.5) < 0.02, 4000) ? true : g.S.time.toFixed(3);`);
    await t.eval(`AG.setWeather('heavyRain'); return 1`); await b.eval(`AG.setWeather(null); return 1`); await b.step('and the weather', `const { WEATHER } = await import('/src/world/weather.js'); return await until(() => WEATHER.type === 'heavyRain', 4000) ? true : WEATHER.type;`); await t.eval(`AG.setWeather('clear'); return 1`);
    await b.eval(`g.trial.st.scraps.push('olive1'); g.trial.st.looted.push('x/1'); g.trial.st.revealed.labyrinth = true; return 1`); await t.step('what they find is found', `const st = g.trial.st; return await until(() => st.scraps.includes('olive1') && st.looted.includes('x/1') && st.revealed.labyrinth, 3000) ? true : JSON.stringify([st.scraps, st.looted, st.revealed]);`);
    // ---- a line that drops
    await b.eval(`g.net.line.ws.close(); return 1`); await b.step('a dropped line is picked up again', `return await until(() => !g.net.on, 3000) && await until(() => g.net.on && g.net.others.size === 1, 9000) ? true : 'not back';`);
    await b.eval(`g.net.line.ws.close(); await until(() => !g.net.on, 2000); g.trial.st.looted.push('x/2'); return 1`); await t.eval(`g.trial.st.looted.push('x/3'); return 1`); await b.step('what was done meanwhile, on either side, is kept', `return await until(() => g.net.on && g.trial.st.looted.includes('x/3'), 9000) ? true : g.trial.st.looted.join();`); await t.step('(here too)', `return await until(() => g.trial.st.looted.includes('x/2'), 4000) ? true : g.trial.st.looted.join();`);
    clean(s, t, b); await D.end();
  },
};
