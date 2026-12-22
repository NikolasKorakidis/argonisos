// The Chimera's fight (Patch 37: game/chimera-fight.js, creatures/chimera*.js), fought in the arena: its three heads are
// there; each of its moves can be seen coming for as long as it should be, lands when its body does, and can be walked,
// jumped or rolled clear of by the controls a third of a second after it starts to show; a rock stops the fire, the
// charge and the pounce, and a charge into one stuns it; its paws don't slide; an arrow in the goat's throat chokes it, the
// serpent struck while it is stuck hangs limp, the lion's head brings it down; nothing links a shader in the middle of it;
// its three phases (Patch 38): the lion beaten, it burns behind waves of fire a rock shelters you from, the goat wakes, its
// fire breaks the rocks it may, it falls silent, and the serpent rises over its body and is killed by its own fangs; and
// its end leaves its spoils and nothing burning.
import { begin, noLinks, TOOLS } from '../lib/chimera.mjs';
// each move: where you stand for it (ahead, to its left), the least warning it must give (seconds), how long to watch it, and
// which part of it must be near where it strikes as it does
const MOVES_T = [['bite', 8, 0, 0.9, 2.6], ['claws', 6, 0, 0.8, 2.7], ['crush', 4.5, 3.4, 1.2, 3], ['pounce', 18, 0, 1.6, 3.4], ['charge', 20, 0, 1.5, 4.8], ['sting', -11, 3, 1, 3.1], ['sweep', -10, 2, 0.9, 2.6], ['breath', 14, 0, 2.4, 6], ['rain', 15, 0, 1.2, 3.9], ['gobs', 16, 0, 1, 4.2]];
export default {
  name: 'The Chimera: its moves',
  slow: true,
  viewport: { w: 1280, h: 720, query: 'arena', setup: false },
  async run(t) {
    await begin(t);
    for (const [k, f, s, warn, secs] of MOVES_T) {
      await t.step(`${k}: seen coming ${warn} s or more before it lands, and it catches one who stands there`, `${TOOLS} const c = await K.stage('${k}', ${f}, ${s}); const at = P.pos.clone(), e0 = performance.now(); let seen = null; const on = () => { P.hv.set(0, 0, 0); if (!K.hits.length) { P.pos.x = at.x; P.pos.z = at.z; } if (seen === null && threats(T).some((q) => !['pool', 'vent'].includes(q.k) && q.in(P.pos.x, P.pos.z))) seen = K.m.e; };
        let first = null; await until(() => { on(); if (first === null && K.hits.length) first = (performance.now() - e0) / 1000; return first !== null || (performance.now() - e0) / 1000 > ${secs} + 1.5; }, 12000); const h = K.hurt()[0]; return (first >= ${warn} && !!h) || JSON.stringify({ first, hits: K.hits.slice(0, 4), seen });`);
      await t.step(`…and can be got clear of by the controls, begun a third of a second in`, `${TOOLS} const res = []; for (let n = 0; n < 2; n++) { const c = await K.stage('${k}', ${f}, ${s}); const t0 = performance.now(); let jumped = 0, rolled = 0, way = null; const ang = (a) => Math.atan2(Math.sin(a), Math.cos(a));
          await until(() => { const e = (performance.now() - t0) / 1000; if (c.move !== K.m && !c.ch.lobs.length) return true; if (e < 0.35) return false; const all = threats(T).map((q) => (q.k === 'charge' ? { ...q, in: (x, z) => [0, 1.4, -1.4].some((o) => q.in(x + Math.cos(c.yaw) * o, z - Math.sin(c.yaw) * o)) } : q)), L = all.filter((q) => q.in(P.pos.x, P.pos.z)); K.keys(); if (!L.length || P.dodge) return e > ${secs} + 1.2; L.sort((a, b) => a.tti - b.tti);
            let best = null; for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; for (let r = 1; r <= 14; r++) { const x = P.pos.x + Math.sin(a) * r, z = P.pos.z + Math.cos(a) * r; if (g.creatures.gap(c, x, z).d < c.T.r * 0.9) break; if (all.every((q) => !q.in(x, z))) { const cost = r + (way === null ? 0 : Math.abs(ang(a - way)) * 2.5); if (!best || cost < best.cost) best = { a, r, cost }; break; } } }
            if (best) way = best.a; const need = best ? best.r / 6.2 : 9; if (L[0].jump && need > L[0].tti) { if (L[0].tti < 0.16 && P.onGround) { input.pressed.add('Space'); jumped++; } return false; }
            if (best) { const i = Math.round(ang(best.a - P.camYaw - Math.PI) / (Math.PI / 4)); K.keys({ KeyW: [0, 1, -1].includes(i), KeyS: Math.abs(i) >= 3, KeyA: i >= 1 && i <= 3, KeyD: i <= -1 && i >= -3, ShiftLeft: true }); }
            if (L[0].tti < 0.14 && need > L[0].tti + 0.1 && P.onGround && !rolled) { input.rmb = true; input.pressed.add('Space'); rolled++; } return e > ${secs} + 1.2; }, 14000); K.keys(); res.push({ hurt: K.hurt().map((h) => h.k + ' ' + h.r.toFixed(0)), jumped, rolled }); }
        return res.some((r) => !r.hurt.length) && res.every((r) => r.hurt.length < 2) || JSON.stringify(res);`);
    }
    await noLinks(t);
  },
};
