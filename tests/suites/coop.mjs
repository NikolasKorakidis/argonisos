// Playing together: a world opened and a friend come into it by the link, the two seeing each other as they are, and the friend
// going and coming back. What they do to the island: coop-island.mjs; the room by itself: rooms.mjs.
import { friend, clean } from '../lib/pair.mjs';
import { openGame, Run } from '../lib/harness.mjs';

export default {
  name: 'Together', slow: true, viewport: { w: 640, h: 360 },
  async run(t, { base }) {
    await t.eval(`g.S.freeBuild = true; B.place('chest', new V(P.pos.x + 4, P.groundHere(P.pos.x + 4, P.pos.z), P.pos.z), 0); g.trial.st.looted.push('x/0'); return 1`);
    const b = await friend(t, base, 'Ariadne');
    // ---- each other
    await t.step('the friend stands beside you', `const o = await until(() => [...g.net.others.values()][0]?.here && [...g.net.others.values()][0], 8000); if (!o) return 'never seen'; const d = o.pos.distanceTo(P.pos); return d < 6 || 'stands ' + d.toFixed(1) + ' m off';`);
    await t.step('by name', `return await until(() => [...g.net.others.values()][0].name === 'Ariadne', 3000) || [...g.net.others.values()][0].name;`);
    await t.step('as a hero of their own', `const o = [...g.net.others.values()][0]; return await until(() => o.hero.model, 15000) ? true : 'no body';`);
    await b.eval(`P.spawn(P.pos.x + 8, P.pos.z + 5); return 1`); const at = await b.eval(`await sleep(600); return P.pos.toArray()`);
    await t.step('and is where they are', `const o = [...g.net.others.values()][0], q = ${JSON.stringify(at)}; return await until(() => Math.hypot(o.pos.x - q[0], o.pos.z - q[2]) < 0.2 && Math.abs(o.pos.y - q[1]) < 0.3, 4000) || 'at ' + o.pos.toArray().map((v) => v.toFixed(1)) + ' not ' + q.map((v) => v.toFixed(1));`);
    await b.eval(`const { input } = await import('/src/input.js'); input.keys.KeyW = true; return 1`); await t.step('they walk, and are seen to walk', `const o = [...g.net.others.values()][0], p = o.pos.clone(); let most = 0, jump = 0, q = p.clone(); for (let i = 0; i < 70; i++) { await frames(1); most = Math.max(most, o.speed); jump = Math.max(jump, o.pos.distanceTo(q)); q.copy(o.pos); } return (most > 1.5 && o.pos.distanceTo(p) > 1.5 && jump < 1) || [most.toFixed(2), o.pos.distanceTo(p).toFixed(2), jump.toFixed(2)].join(' ');`); await b.eval(`const { input } = await import('/src/input.js'); input.keys.KeyW = false; return 1`);
    await b.eval(`g.give('crudeAxe', 1); g.equip(inv.slots.findIndex((s) => s?.id === 'crudeAxe')); return 1`);
    await t.step('what they take in hand is in their hand', `const o = [...g.net.others.values()][0]; return await until(() => o.gear.hand === 'crudeAxe' && o.hero.handR.children.length, 5000) ? true : JSON.stringify(o.gear);`);
    { const seen = t.step('they strike', `const o = [...g.net.others.values()][0]; return await until(() => o.swing > 0 && o.kind === 'axe', 6000) ? true : 'no swing';`); await t.wait?.(300); await b.eval(`P.strike('axe', 1); return 1`); await seen; }   // (watched for from before it: on a busy machine the blow was over before anyone looked)
    await b.eval(`g.acts.sit(); return 1`); await t.step('they sit down', `const o = [...g.net.others.values()][0]; return await until(() => o.held.has('sit'), 5000) ? true : [...o.held.keys()].join() || 'nothing';`);
    await b.eval(`g.acts.stand(); return 1`); await t.step('and get up again', `const o = [...g.net.others.values()][0]; return await until(() => !o.held.has('sit'), 5000) ? true : 'still sitting';`);
    // ---- in company the world goes on
    await t.step('a menu stops nothing', `g.pause(true); const a = g.S.time; await sleep(700); const went = g.S.time - a; g.pause(false); return went > 0 || 'the clock stood';`);
    // ---- going, and coming back to it
    const before = await t.eval(`return [B.placed.length, g.trial.st.looted.length].join()`); clean(t, b); await b.ctx.close(); await t.step('one who goes is gone', `return await until(() => g.net.others.size === 0, 5000) ? true : 'still there';`);
    const g = await openGame(t.page.context().browser(), base, { w: 640, h: 360, query: `play&room=${b.code}` }), c = new Run('again', g.page, g.errors);
    const after = await c.eval(`await until(() => g.net.on, 15000); return [B.placed.length, g.trial.st.looted.length].join()`); t.check('who comes later finds it all as it was left', before === after, `${after} not ${before}`); await g.ctx.close();
  },
};
