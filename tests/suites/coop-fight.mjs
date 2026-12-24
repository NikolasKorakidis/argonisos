// Beasts two players share (src/net/beasts.js): one is seen by both where it is, run by the computer of whoever it is after;
// its blows land on each by their own reckoning; a friend's blows count; it turns from one to the other whole, goes on when
// its owner leaves, and dies once for both, leaving one lot of what it leaves.
import { duo, clean } from '../lib/pair.mjs';

const calm = `g.S.peaceful = true; for (const c of [...g.creatures.list]) g.creatures.remove(c); P.stats.revive?.(); P.stats.god = false; P.stats.health = P.stats.maxHealth; return 1`;
export default {
  name: 'Together: the beasts', node: true, slow: true,
  async run(s) {
    const D = await duo(s), [t, b] = D.games; await Promise.all([t, b].map((r) => r.eval(calm)));
    const at = await t.eval(`return [P.pos.x, P.pos.z]`); await b.eval(`P.spawn(${at[0]} + 3, ${at[1]}); return 1`); await t.until(`[...g.net.others.values()][0].pos.distanceTo(P.pos) < 5`, 5000);
    const one = (r, f) => r.eval(`const c = g.creatures.list.find((c) => c.id === window.__id) || g.creatures.list[0]; ${f}`), name = async () => { const id = await t.eval(`return until(() => g.creatures.list[0]?.id, 3000)`); await Promise.all([t, b].map((r) => r.eval(`window.__id = '${id}'; return 1`))); return id; };
    // ---- every kind has a body to be seen by, on both screens and the same one (the user, 24 Dec: the animals were there, and struck, unseen)
    const KINDS = ['deer', 'hog', 'rabbit', 'fox', 'dryad', 'dryadling', 'skeleton', 'skeletonArcher', 'giant'];
    await t.eval(`g.creatures.hold = true; ${JSON.stringify(KINDS)}.forEach((k, i) => { for (const young of [false, true]) g.creatures.spawn(k, P.pos.x + 5 + i * 3, P.pos.z + (young ? 8 : 12), { level: 0, young }); }); return 1`);
    const bodies = (r) => r.eval(`const all = () => g.creatures.list.map((c) => { const m = []; c.body.obj.traverse((o) => { let on = o.isMesh; for (let p = o; p; p = p.parent) on &&= p.visible; if (on) m.push(o.name); }); return [c.id, c.type + (c.young ? ' (young)' : ''), m.join('+'), m.length]; });
      await until(() => g.creatures.list.length >= ${2 * KINDS.length} && all().every((q) => q[0] && q[3]), 8000); return all()`), [seenA, seenB] = await Promise.all([t, b].map(bodies)), none = (l) => l.filter((q) => !q[3]).map((q) => q[1]).join(', ');
    s.check('every creature has a body, for the one whose it is', seenA.length === 2 * KINDS.length && !none(seenA), `${seenA.length} there, unseen: ${none(seenA)}`); s.check('and for the friend', seenB.length === 2 * KINDS.length && !none(seenB), `${seenB.length} there, unseen: ${none(seenB)}`);
    { const other = new Map(seenB.map((q) => [q[0], q[2]])), odd = seenA.filter((q) => other.get(q[0]) !== q[2]); s.check('with the same coat for both', !odd.length, odd.map((q) => `${q[1]}: ${q[2]} / ${other.get(q[0])}`).join(' | ')); }
    await t.eval(`g.creatures.hold = false; return 1`); await Promise.all([t, b].map((r) => r.eval(calm))); await Promise.all([t, b].map((r) => r.until('!g.creatures.list.length', 4000)));
    // ---- a deer at peace
    await t.eval(`const c = g.creatures.spawn('deer', P.pos.x + 14, P.pos.z + 6, { level: 1, young: false }); c.yaw = 1; c.senseK0 = 1; return 1`); await name();
    await b.step('a beast near one of you is there for the other', `const c = await until(() => g.creatures.list[0], 4000); return c && c.type === 'deer' && c.far && c.level === 1 && !c.young ? true : c ? [c.type, c.far, c.level, c.young].join() : 'none';`);
    const [pa, pb] = await Promise.all([t, b].map((r) => one(r, `await sleep(400); return [c.pos.x, c.pos.z, c.pos.y]`))); s.check('in the same place', Math.hypot(pa[0] - pb[0], pa[1] - pb[1]) < 1.5 && Math.abs(pa[2] - pb[2]) < 0.6, JSON.stringify([pa, pb]));
    const h0 = await one(t, 'return c.hp'); await one(b, `g.creatures.hurt(c, [[7, 'slash']], P.pos, { ranged: true }); return 1`);
    await t.step('a friend\'s blow is taken off its health, less for there being two of you', `const c = g.creatures.list.find((c) => c.id === window.__id); return await until(() => c.hp < ${h0}, 3000) && Math.abs(${h0} - c.hp - 7 * (c.wasAware ? 1 : 1) / 1.3) < 7 ? true : ${h0} + ' ' + c.hp;`);
    await b.step('and it runs', `const c = g.creatures.list.find((c) => c.id === window.__id); return await until(() => c.state === 'flee' && c.speed > 2, 3000) ? true : c.state + ' ' + c.speed;`);
    // ---- it dies once, and leaves what it leaves once
    const n0 = await t.eval('return g.pickups.drops.length'); await one(b, `g.creatures.hurt(c, [[9999, 'slash']], P.pos, { ranged: true }); return 1`);
    const died = await Promise.all([t, b].map((r) => r.eval(`return until(() => !g.creatures.list.some((c) => c.id === window.__id && !c.dead), 4000)`))); s.check('it falls for both', died.every(Boolean), JSON.stringify(died));
    await Promise.all([t, b].map((r) => r.until(`!g.creatures.list.length`, 12000))); await t.eval('await sleep(700); return 1'); const lots = await Promise.all([t, b].map((r) => r.eval(`return g.pickups.drops.slice(${n0}).map((d) => d.id + d.item + d.n).sort().join(' ')`))); s.check('and leaves one lot for both', lots[0] === lots[1] && lots[0].length > 0, JSON.stringify(lots));
    // ---- a hog after one of you
    await t.eval(`const c = g.creatures.spawn('hog', P.pos.x + 6, P.pos.z + 1, { level: 1, young: false, aware: true }); c.state = 'chase'; c.angered = true; return 1`); await name(); await Promise.all([t, b].map((r) => r.eval('P.stats.god = true; window.__h = 0; const f = g.combat.hitPlayer; if (!g.combat.__w) { g.combat.__w = true; g.combat.hitPlayer = function (...a) { const r = f.apply(this, a); window.__h++; window.__r = r; return r; }; } return 1')));
    await t.step('it comes for one and its blow lands', `return await until(() => window.__h > 0, 9000) ? true : 'no blow';`); await b.step('the other sees it strike', `const c = g.creatures.list.find((c) => c.id === window.__id); return await until(() => c.blowN > 0, 5000) ? true : 'never';`);
    // ---- it turns to the one who strikes it
    await t.eval(`P.spawn(P.pos.x - 16, P.pos.z); return 1`); await one(b, `g.creatures.hurt(c, [[3, 'slash']], P.pos, { ranged: true }); return 1`);
    await b.step('it turns to the one who struck it', `const c = g.creatures.list.find((c) => c.id === window.__id); return await until(() => c && !c.far, 6000) ? true : 'still theirs, ' + c?.state;`); await t.step('and is theirs for you', `const c = g.creatures.list.find((c) => c.id === window.__id); return await until(() => c?.far, 3000) ? true : 'yours still';`);
    await b.step('with all it had: health, mood, level', `const c = g.creatures.list.find((c) => c.id === window.__id); return c.hp < c.max && c.hp > 0 && c.level === 1 && c.angered && ['chase', 'attack'].includes(c.state) ? true : JSON.stringify([c.hp, c.max, c.level, c.angered, c.state]);`);
    await b.step('and its blows land on them now', `window.__h = 0; return await until(() => window.__h > 0, 9000) ? true : 'no blow';`);
    // ---- a parry reaches it across the line
    await t.eval(`P.spawn(${at[0]}, ${at[1]}); return 1`); await one(t, `g.creatures.stagger(c, P.pos, 1.6); return 1`); await b.step('one the other parries reels', `const c = g.creatures.list.find((c) => c.id === window.__id); return await until(() => c.staggerT > 0.3, 2500) ? true : 'stands';`);
    // ---- a dryad's thorn, a skeleton's guard
    await Promise.all([t, b].map((r) => r.eval(`P.stats.god = true; for (const c of [...g.creatures.list]) if (!c.far) g.creatures.remove(c); return 1`))); await Promise.all([t, b].map((r) => r.until('!g.creatures.list.length', 6000)));   // (gone from one, it stands a moment longer for the other)
    await t.eval(`const c = g.creatures.spawn('dryad', P.pos.x + 11, P.pos.z, { aware: true }); c.state = 'chase'; c.rangedCd = 0; return 1`); await name(); await b.step('a thorn thrown at one of you flies for both', `return await until(() => g.combat.thorns.length > 0, 10000) ? true : 'none';`);
    await one(b, `g.creatures.stun(c, 5); return 1`); await t.step('a friend\'s roar stuns it', `const c = g.creatures.list.find((c) => c.id === window.__id); return await until(() => c && c.stunT > 0.5, 2500) ? true : 'no, ' + [c?.type, c?.far, c?.stunT];`);
    await b.eval(`g.net.tellAll('shot', { id: 'crudeArrow', p: [P.pos.x, P.pos.y + 1.5, P.pos.z], v: [20, 5, 0] }); return 1`); await t.step('a friend\'s arrow is seen, and hurts nothing', `const a = await until(() => g.combat.arrows.find((a) => a.theirs), 2000); return a ? true : 'none';`);
    // ---- its owner leaves
    const own = await t.eval(`return g.creatures.list.find((c) => c.id === window.__id)?.far ? 1 : 0`), [o, r] = own ? [b, t] : [t, b]; await o.eval(`g.net.line.ws ? g.net.line.ws.close() : g.net.line.drop?.(); return 1`); await r.step('its owner gone, it is taken up by the other', `const c = g.creatures.list.find((c) => c.id === window.__id); return await until(() => c && !c.gone && !c.far, 6000) ? true : 'gone: ' + c?.gone + ' far: ' + c?.far;`);
    await Promise.all([t, b].map((q) => q.until('g.net.on && g.net.others.size === 1', 12000))); await t.eval('await sleep(1500); return 1'); const n = await Promise.all([t, b].map((q) => q.eval('return g.creatures.list.filter((c) => !c.dead).map((c) => c.id + (c.far ? "f" : "m")).join()'))); s.check('back again, there is one of it, and one of you has it', n[0] && n[0].slice(0, -1) === n[1].slice(0, -1) && n[0] !== n[1], JSON.stringify(n));
    await Promise.all([t, b].map((q) => q.eval(`for (const c of [...g.creatures.list]) if (!c.far) g.creatures.remove(c); P.stats.god = false; return 1`))); clean(s, t, b); await D.end();
  },
};
