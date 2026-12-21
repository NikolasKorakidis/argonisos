// Olympos from afar (index.html?olympos, src/dev/olympos.js; world/farmap.js): it opens straight at a lookout, the far
// patches get their pictures, and B turns the far texels on and off in the same view (pictured both ways from two
// lookouts, tests/reports/shots/olympos-from-afar-*.png, for the eye).
export default {
  name: 'Olympos from afar',
  viewport: { w: 1280, h: 720, query: 'olympos', setup: false },
  async run(t) {
    const page = t.page;
    await page.waitForFunction(() => window.AG?.player.hero.model && AG.terrain.pending === 0 && AG.olympos, null, { timeout: 120000 });
    for (const view of [0, 1]) {
      await t.eval(`AG.olympos.L.view = ${view}; AG.olympos.go(); AG.olympos.apply(); await frames(10); await until(() => AG.terrain.pending === 0, 30000); await until(() => AG.pool.busy === 0, 60000); await frames(60); return true;`);
      await t.step(`lookout ${view}: the far patches have their pictures`, `const { FARMAP } = await import('/src/world/farmap.js'); const far = AG.terrain.visible.filter((n) => n.mesh && n.d > 120); const got = far.filter((n) => n.farSlot !== undefined).length; return (got > far.length * 0.8) || JSON.stringify({ got, far: far.length, made: FARMAP.made, evicted: FARMAP.evicted });`);
      for (const on of [0, 1]) { await t.eval(`AG.olympos.FARMAP.on.value = ${on}; AG.olympos.apply(); await frames(6); return true;`); await t.shot(`view${view}-${on ? 'after' : 'before'}`, { hud: false }); }
    }
  },
};
