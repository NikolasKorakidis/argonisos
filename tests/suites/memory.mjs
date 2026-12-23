// Nothing left behind (the audit of 22 Dec 2026, docs/reviews/2026-12-audit.md): the same round of play again and again, a kind at
// a time, and what is still there after each once the garbage is collected: the page's heap, its elements and listeners,
// and three's geometries, textures, programs and objects. Pools fill over the first rounds and then stand still, so it is
// the last rounds that are compared: a leak goes on growing, a pool doesn't.
const PARTS = {
  // (every kind of end there is: beast, tree-folk, bones, giant)
  kills: { n: 6, code: `for (const k of ['deer', 'hog', 'dryad', 'skeleton', 'giant']) { const c = g.creatures.spawn(k, P.pos.x + 6, P.pos.z + 6, { level: 0 }); if (!c) continue; await sleep(250); g.creatures.hurt(c, [[9999, 'force']], P.pos.clone()); await until(() => c.gone, 9000); } await sleep(1200);` },
  building: { n: 12, code: `AG.S.freeBuild = true; const kinds = ['floor', 'wall', 'campfire', 'workbench', 'chest', 'bed'], x = P.pos.x + 20, z = P.pos.z + 20, y = AG.heightAt(x, z), made = [];
    for (let i = 0; i < 3; i++) kinds.forEach((k, j) => { const p = B.place(k, new V(x + i * 3, y, z + 3 * j), 0); if (p) made.push(p); }); await sleep(500); for (const p of made) B.remove(p, false); await sleep(400);` },
  gear: { n: 5, code: `for (const id of ['torch', 'peltaShield', 'crudeSpear', 'crudeBow', 'crudeAxe']) { if (!inv.slots.some((q) => q?.id === id)) inv.add(id, 1); const i = inv.slots.findIndex((q) => q?.id === id); if (i < 0) continue; g.equip(i, { quiet: true }); await sleep(200); if (inv.slots[i]?.worn) g.equip(i, { quiet: true }); await sleep(60); }` },
  weather: { n: 5, code: `for (const w of ['heavyRain', 'thunder', 'fog', 'clear']) { AG.setWeather(w); AG.snapWeather(); await sleep(700); }` },
};
export default {
  name: 'Nothing left behind (memory)',
  slow: true,
  viewport: { w: 640, h: 360 },
  async run(t) {
    const cdp = await t.page.context().newCDPSession(t.page); await cdp.send('Performance.enable');
    const read = async () => {
      for (let i = 0; i < 3; i++) await cdp.send('HeapProfiler.collectGarbage');
      const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((q) => [q.name, q.value]));
      return { heap: +(m.JSHeapUsedSize / 1e6).toFixed(1), listeners: m.JSEventListeners, nodes: m.Nodes, ...await t.eval(`let objects = 0; AG.scene.traverse(() => objects++); const I = AG.renderer.info; return { geometries: I.memory.geometries, textures: I.memory.textures, programs: I.programs.length, objects };`) };
    };
    await t.wait(3000);
    for (const [name, { n, code }] of Object.entries(PARTS)) {
      const rows = []; for (let i = 0; i < n; i++) { await t.eval(`${code} return true;`); rows.push(await read()); }
      const a = rows[n - 3], b = rows[n - 1], grew = (k, by) => (b[k] - a[k] > by ? `${k} ${rows.map((r) => r[k]).join(' ')}` : null);
      t.metric(name, `heap ${rows[0].heap} → ${b.heap} MB · geometries ${rows[0].geometries} → ${b.geometries} · textures ${rows[0].textures} → ${b.textures} · objects ${rows[0].objects} → ${b.objects} · listeners ${rows[0].listeners} → ${b.listeners}`);
      // (a megabyte or two of heap comes and goes with the streaming; the counts a few either way)
      const bad = [grew('heap', 3), grew('geometries', 4), grew('textures', 2), grew('programs', 1), grew('objects', 8), grew('listeners', 6), grew('nodes', 20)].filter(Boolean);
      t.check(`${name}, ${n} rounds: the last ones leave nothing behind`, !bad.length, bad.join('; '));
    }
  },
};
