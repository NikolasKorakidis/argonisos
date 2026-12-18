// Performance at fixed places, at 1280×720 with the resolution pinned at 100%: frame rate, slow frames, the time a
// frame takes to render uncapped, draw calls and triangles, held to budgets with headroom over what the game does today
// (Apple M4, Metal). Draw calls and triangles depend only on the game, so they're strict; timings also depend on the
// machine, so a slower one may need PERF_FPS=… or PERF_RENDER_MS=… to move those bars. Each run is appended to
// tests/reports/perf-history.jsonl to follow the trend.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { visit } from '../lib/places.mjs';
import { REPORTS, busy } from '../lib/harness.mjs';

// Timings mean nothing while another heavy program runs (a browser with many tabs pushed 60 fps down to 22 in one run):
// on a busy machine they are recorded but not judged. Draw calls and triangles too are only warned about then (Run.budget):
// a machine that slow is still streaming the place in when they are counted.
const BUDGET = { fps: Number(process.env.PERF_FPS) || 50, p95: 28, render: Number(process.env.PERF_RENDER_MS) || 12, draws: 650, tris: 3.5e6 };
const WHERE = ['meadow', 'forest', 'giantwood', 'temple', 'labyrinth', 'summit', 'night', 'labyrinthIn'];   // (labyrinthIn last: it leaves a torch in hand)

export default {
  name: 'Performance',
  slow: true,
  order: 0,   // (run early: timings and pictures suffer once the GPU has been busy for minutes)
  viewport: { w: 1280, h: 720 },
  async run(t) {
    const rows = {}, load = os.loadavg()[0];
    t.metric('machine load (1 min average / cores)', `${load.toFixed(1)} / ${os.cpus().length}${busy() ? ' (busy: timings not judged)' : ''}`);
    for (const name of WHERE) {
      await visit(t, name);
      const m = await t.eval(`const d = []; let last = performance.now(); await new Promise((done) => { const f = (now) => { d.push(now - last); last = now; if (d.length < 180) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); });
        d.sort((a, b) => a - b); const avg = d.reduce((a, b) => a + b, 0) / d.length, i = AG.renderer.info.render;
        // frames are capped at 60, which hides headroom: also time 20 renders back to back, waiting for the GPU to finish
        const gl = AG.renderer.getContext(); gl.finish(); let t0 = performance.now(); for (let k = 0; k < 20; k++) AG.render(); gl.finish(); const render = (performance.now() - t0) / 20;
        return { render: +render.toFixed(2), fps: +(1000 / avg).toFixed(1), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), worst: +d[d.length - 1].toFixed(1), draws: i.calls, tris: i.triangles, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null };`);
      rows[name] = m;
      t.metric(name, `${m.fps} fps · render ${m.render} ms · p95 ${m.p95} ms · ${m.draws} draws · ${(m.tris / 1e6).toFixed(2)}M tris · heap ${m.heapMB} MB`);
      const judge = !busy(), note = judge ? '' : ' (machine busy: not judged)';
      t.check(`${name}: at least ${BUDGET.fps} fps, 95% of frames under ${BUDGET.p95} ms${note}`, !judge || (m.fps >= BUDGET.fps && m.p95 <= BUDGET.p95), `${m.fps} fps, p95 ${m.p95} ms`);
      t.check(`${name}: a frame renders in under ${BUDGET.render} ms${note}`, !judge || m.render <= BUDGET.render, `${m.render} ms`);
      t.budget(`${name}: under ${BUDGET.draws} draw calls and ${BUDGET.tris / 1e6}M triangles`, m.draws <= BUDGET.draws && m.tris <= BUDGET.tris, `${m.draws} draws, ${(m.tris / 1e6).toFixed(2)}M tris`);
    }
    // and a 40 s walk through the forest with the day running (perf review, 20 Nov: the woods hitched, a sky bake linking a
    // shader, trees streaming in, the far shadow map drawn again): no frame may take over 50 ms
    await t.eval(`const i = inv.slots.findIndex((q) => q?.worn && q.id === 'torch'); if (i >= 0) g.equip(i, { quiet: true }); return true;`);   // (the Labyrinth's torch put away)
    await visit(t, 'forest');
    await t.eval(`AG.S.timeScale = 1; AG.S.still = false; return true;`); await t.page.keyboard.down('KeyW');
    const w = await t.eval(`const p0 = P.pos.clone(), d = []; let last = performance.now(); const t0 = last; await new Promise((done) => { const f = (now) => { d.push(now - last); last = now; if (now - t0 < 40000) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); });
      return { frames: d.length, over50: d.filter((x) => x > 50).length, worst: +Math.max(...d.slice(2)).toFixed(1), walked: Math.round(Math.hypot(P.pos.x - p0.x, P.pos.z - p0.z)) };`);
    await t.page.keyboard.up('KeyW'); await t.eval(`AG.S.timeScale = 0; AG.S.still = true; return true;`);
    rows.forestWalk = w; const wj = !busy();
    t.metric('forest walk, 40 s with the day running', `${w.frames} frames · ${w.over50} over 50 ms · worst ${w.worst} ms · walked ${w.walked} m`);
    t.check(`forest walk: no frame over 50 ms${wj ? '' : ' (machine busy: not judged)'}`, !wj || w.over50 === 0, `${w.over50} frames over 50 ms, worst ${w.worst} ms`);
    fs.mkdirSync(REPORTS, { recursive: true });
    fs.appendFileSync(path.join(REPORTS, 'perf-history.jsonl'), JSON.stringify({ when: new Date().toISOString(), load, rows }) + '\n');
  },
};
