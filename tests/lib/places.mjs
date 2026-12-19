// Fixed viewpoints across the island, for the performance benchmark and the screenshot comparisons. Each is a page
// snippet that sets the hour and puts the hero and camera somewhere; the world is generated from a fixed seed, so a
// place found by searching is the same place on every run.
const sunYaw = `(() => { const s = AG.sun.position.clone().sub(AG.sun.target.position); return Math.atan2(-s.x, -s.z); })()`;
const later = (ms, code) => `await new Promise((r) => setTimeout(r, ${ms})); ${code}`;

export const PLACES = {
  meadow: { time: 0.25, go: `AG.teleport(-220, 360, 2.2, -0.12); P.camDist = 9;` },   // (a wide clearing among the woods of Pedias)
  grove: { time: 0.3, go: `AG.teleport(-120, 140, 0.4, -0.35); P.camDist = 10;` },
  forest: { time: 0.3, go: `for (let r = 150; r < 1200; r += 10) { const x = r * 0.7, z = r * 0.7; if (AG.biomeWeights(x, z).y > 0.9) { AG.teleport(x, z, 0.9, 0.05); break; } }` },
  giantwood: { time: 0.28, settle: 8000, go: `const F = await import('/src/world/flora.js'); let done = false; for (let r = 300; r < 1100 && !done; r += 8) for (let a = 0; a < 6.28; a += 0.05) { const x = r * Math.cos(a), z = r * Math.sin(a); if (F.titanBand(x, z) > 0.75 && AG.heightAt(x, z) > 3) { AG.teleport(x, z, 0, 0.25); done = true; break; } } ${later(800, `P.camYaw = ${sunYaw} + 0.5; P.camPitch = 0.4; P.camDist = 5;`)}` },
  temple: { time: 0.32, go: `const s = g.SITES.temple, r = Math.atan2(-s.x, -s.z); AG.teleport(s.x + Math.sin(r) * 58 + Math.cos(r) * 4, s.z + Math.cos(r) * 58 - Math.sin(r) * 4, r, 0.1); P.camDist = 9;` },   // (at the head of the sacred way, the plaza and the whole front in view)
  labyrinth: { time: 0.35, go: `const L = g.structures.lab, a = L.maze.gate.at, x = L.c.x + Math.cos(a) * 140, z = L.c.z + Math.sin(a) * 140; AG.teleport(x, z, Math.atan2(x - L.c.x, z - L.c.z), 0.14); P.camDist = 9;` },   // (on the way up to its gate, the gate and the outer wall in view)
  // (deep in the Labyrinth's dark under its roof, a torch in hand, away from the holes in it: for the benchmark, not a picture, the torch's flame flickering)
  labyrinthIn: { time: 0.35, noShot: true, go: `const L = g.structures.lab, { underLab } = await import('/src/world/labyrinth.js'), mid = (c) => { const a = (c.a0 + c.a1) / 2, r = (c.r0 + c.r1) / 2; return [L.c.x + Math.cos(a) * r, L.c.z + Math.sin(a) * r, a]; };
    const c = L.maze.path.slice(8).find((c) => { const [x, z] = mid(c); return underLab(L, new V(x, L.c.y + 2, z)) && !L.holes.some((h) => Math.hypot(L.c.x + h.x - x, L.c.z + h.z - z) < 24); }), [x, z, a] = mid(c);
    if (!inv.slots.some((q) => q?.id === 'torch')) inv.add('torch', 1); const i = inv.slots.findIndex((q) => q?.id === 'torch'); if (!inv.slots[i].worn) g.equip(i, { quiet: true }); AG.teleport(x, z, a + Math.PI / 2, 0.1); P.camDist = 6;` },
  summit: { time: 0.32, settle: 9000, go: `const s = g.SITES.peak, a = (await import('/src/world/gen.js')).PEAK.a + 0.5; AG.teleport(s.x + Math.cos(a) * 6, s.z + Math.sin(a) * 6, Math.atan2(s.x, s.z), -0.25); P.camDist = 7;` },   // (beside the altar, looking out over the island)
  golden: { time: 0.69, go: `AG.teleport(40, -30, 0, -0.02); ${later(600, `P.camYaw = ${sunYaw} + 0.8;`)}` },
  night: { time: 0.8, settle: 8000, go: `AG.teleport(40, -30, 1.2, -0.08);` },
};

// Go there and settle: the hour and the wind frozen, clear sky, no creatures or owl wandering into view, the land and trees streamed
// in, the render resolution pinned at 100% (so frame rates and pictures don't depend on the automatic scaling)
export async function visit(t, name) {
  const p = PLACES[name];
  await t.eval(`AG.S.timeScale = 0; AG.S.still = true; AG.S.time = ${p.time}; AG.setWeather('clear'); AG.snapWeather(); for (const c of [...g.creatures.list]) g.creatures.remove(c);
    g.owl.update = () => {}; g.owl.o.g.visible = false; g.occlusion.clearAll();
    const R = await import('/src/render/core.js'); R.ADAPT.on = false; if (R.ADAPT.k !== 1) { R.ADAPT.k = 1; R.setScale(); }
    window._pose = false; P.hero.fidgetAt = 1e9; Object.defineProperty(P.hero, 'still', { configurable: true, get: () => window._pose, set() {} });
    ${p.go} return true;`);
  await t.page.waitForFunction(() => AG.terrain.pending === 0, null, { timeout: 90000 });
  // and the grass's ground texture re-centred on the hero (its bake takes a second or more after a long jump, longer on
  // a busy machine; a shot taken before it shows the grass of the place before, stretched)
  await t.eval(`const Gm = await import('/src/world/grass.js'); for (let i = 0; i < 300; i++) { const o = Gm.grassU.uOrigin.value, h = Gm.TEX_SIZE / 2; if (Math.hypot(o.x + h - P.pos.x, o.y + h - P.pos.z) < 30) return true; await new Promise((r) => setTimeout(r, 100)); } return 'grass never re-centred';`);
  await t.wait(p.settle || 6000);
  // (the cloud shadows drift with the frames that passed: put them back where they start. And the hero stands at the same
  // breath each time: he was stopped, by S.still, wherever his landing and his breathing had got to, which was all that
  // changed between two pictures of the same game. So he lives on while the place settles, then is set to his clips' start)
  await t.eval(`const H = P.hero; window._pose = true; for (const a of H.mixer._actions) a.time = 0; H.ph = 0; g.occlusion.clearAll(); (await import('/src/render/atmosphere.js')).ATMO.cloudOff.value.set(0, 0); return true;`);
  await t.wait(100);
}
