// The weather's look (graphics plan, phase 1): the world gets wet in the rain and dries in the sun; soaked ground is
// darker; a dry world looks exactly as it did before the wet look existed.
import { visit } from '../lib/places.mjs';
import { read, shrink } from '../lib/image.mjs';

const mean = (img, y0, y1) => { let s = 0, n = 0; for (let y = Math.floor(y0 * img.height); y < y1 * img.height; y++) for (let x = 0; x < img.width; x++) { const o = (y * img.width + x) * 4; s += img.data[o] + img.data[o + 1] + img.data[o + 2]; n += 3; } return s / n; };
const differ = (a, b) => { let s = 0; for (let i = 0; i < a.data.length; i += 4) s += Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]); return s / (a.data.length / 4 * 3); };

export default {
  name: 'Weather',
  viewport: { w: 1280, h: 720 },
  async run(t) {
    await t.step('rain soaks the world in about a minute; it dries over minutes, faster in the sun', `const W = await import('/src/world/wetness.js'); const w0 = W.WET.value;
      W.WET.value = 0; for (let i = 0; i < 60; i++) W.updateWetness(1, 1, 1); const soaked = W.WET.value;
      for (let i = 0; i < 60; i++) W.updateWetness(1, 0, 1); const sunDried = W.WET.value; W.WET.value = soaked; for (let i = 0; i < 60; i++) W.updateWetness(1, 0, 0); const shadeDried = W.WET.value; W.WET.value = w0;
      return (soaked > 0.95 && sunDried > 0.6 && sunDried < 0.85 && shadeDried > sunDried) || JSON.stringify({ soaked, sunDried, shadeDried });`);
    // the grass's gusts and the leaves' flutter as phases added up frame by frame (wind.js, trees.js WIND_U): a change of wind
    // changes how fast they go, never jumps them (the clock times the strength jumped by the whole time played at every gust)
    await t.step('the wind never jerks: however the wind changes, the flutter and the gusts move on smoothly and its strength eases', `const Wd = await import('/src/world/wind.js'), T = await import('/src/world/trees.js'), U = T.WIND_U, s0 = Wd.WIND.speed, g0 = Wd.WIND.gust, dt = 1 / 60;
      let worst = 0, step = 0; for (let i = 0; i < 240; i++) { Wd.WIND.speed = i % 2 ? 15 : 2; Wd.WIND.gust = i % 3 ? 1 : 0; const f = U.uFlutT.value, q = U.uGustT.value, k = U.uWindStr.value; Wd.updateWindLines(dt, { light: 1 });
        const df = (U.uFlutT.value - f + 6283.1853) % 6283.1853, dq = (U.uGustT.value - q + 6283.1853) % 6283.1853; worst = Math.max(worst, df / dt, dq / dt); step = Math.max(step, Math.abs(U.uWindStr.value - k)); }
      Wd.WIND.speed = s0; Wd.WIND.gust = g0;
      return (worst <= 1 + 1.3 * 1.2 + 1e-3 && step <= dt * 2.5 * 1.3 + 1e-6) || JSON.stringify({ pace: +worst.toFixed(2), strengthStep: +step.toFixed(3) });`);
    await t.step('wind lines show in a breeze, more of them in a gale; the storm wind is strong', `const Wd = await import('/src/world/wind.js'); const s0 = Wd.WIND.speed;
      Wd.WIND.speed = 3; Wd.updateWindLines(0.016, { light: 1 }); const breeze = Wd.WINDLINE_U.uAmount.value; Wd.WIND.speed = 9; Wd.updateWindLines(0.016, { light: 1 }); const gale = Wd.WINDLINE_U.uAmount.value;
      for (let i = 0; i < 200; i++) Wd.updateWind(0.1, { rain: 1, storm: 1, overcast: 1 }); const storm = Wd.WIND.speed; Wd.WIND.speed = s0;
      return (breeze > 0.2 && gale > breeze * 2 && storm > 8) || JSON.stringify({ breeze, gale, storm });`);
    // a lightning strike (lightning.js, docs/plans/lightning.md), frame by frame: the leader before the first stroke, 2 to 4
    // return strokes, the afterimage, and the bolt gone; no shader made for it; Reduce flashing far softer on the world,
    // the bolt still plain to see
    await t.step('a lightning strike: the leader, 2 to 4 return strokes, the afterimage, then gone; no program made; Reduce flashing softens the flash, not the bolt', `const Lg = await import('/src/world/lightning.js'); AG.STORM_WALL.quiet = true; AG.WEATHER.boltT = 999; const { AHEAD } = await import('/src/render/ahead.js'); await until(() => !AHEAD.waiting(), 20000); const p0 = AG.renderer.info.programs.length;   // (once what is sent ahead for the places near by is through: its shaders are not the lightning's)
     
      const run = async (soft) => { Lg.LIGHTNING.soft = soft; const x = P.pos.x + 200, z = P.pos.z, gy = AG.heightAt(x, z); Lg.strike({ at: new V(x + 20, gy + 230, z), ground: new V(x, gy, z), impact: false });   // (no scorch and smoke left about for the pictures below)
        const r = { strokes: 0, lead: false, first: 0, k: 0, after: 0 }; let last = 0;
        const gone = await until(() => { const A = Lg.BOLT_U.boltA.value, B = Lg.BOLT_U.boltB.value, y = Math.max(...A.map((a) => a.y));
          if (y > last + 0.15) r.strokes++; last = y; if (!r.first && y > 0.05) r.first = y; if (r.first) r.k = Math.max(r.k, Lg.LIGHTNING.glow / r.first); r.after = Math.max(r.after, ...A.map((a) => a.w));   // (the brightest light on the world for the first stroke's brightness: the world's light can trail the bolt by a frame)
          if (A.some((a, i) => a.x > 0 && a.y === 0 && B[i].w > 0)) r.lead = true; return !Lg.boltsLit(); }, 6000);
        return { ...r, made: Lg.LIGHTNING.last.strokes, gone: !!gone }; };   // (made: the strokes its timeline holds; strokes, those seen blaze in the frames, which a slow frame can split or merge)
      const n = await run(false), s = await run(true); Lg.LIGHTNING.soft = false; AG.STORM_WALL.quiet = false; const made = AG.renderer.info.programs.length - p0;
      return (n.lead && n.strokes >= 2 && n.made >= 2 && n.made <= 4 && n.after > 0.05 && n.gone && s.gone && s.made <= 2 && s.k < n.k * 0.75 && s.first > n.first * 0.5 && made === 0) || JSON.stringify({ n, s, made });`);
    await visit(t, 'meadow');
    await t.eval(`for (const e of document.querySelectorAll('body > *')) if (e.tagName !== 'CANVAS') e.style.visibility = 'hidden'; P.camPitch = -0.6; P.camDist = 5; return true;`); await t.wait(800);
    const shot = async () => shrink(read(await t.page.screenshot()), 4);
    const dry = await shot();
    await t.eval(`(await import('/src/world/wetness.js')).WET.value = 1; return true;`); await t.wait(1200);
    const wet = await shot();
    await t.eval(`(await import('/src/world/wetness.js')).WET.value = 0; return true;`); await t.wait(600);
    const dryAgain = await shot();
    const a = mean(dry, 0.5, 1), b = mean(wet, 0.5, 1);
    t.metric('ground brightness, dry / soaked (0-255)', `${a.toFixed(1)} / ${b.toFixed(1)}`);
    t.check('soaked ground is darker', b < a * 0.93, `dry ${a.toFixed(1)}, soaked ${b.toFixed(1)}`);
    const d = differ(dry, dryAgain); t.metric('change once dry again (0-255)', d.toFixed(2));
    // (the hero breathing and the pollen drifting change a picture by up to ~2; left-over wetness would be ~18)
    t.check('once dry, the world looks as before', d < 2.5, `mean change ${d.toFixed(2)}`);
  },
};
