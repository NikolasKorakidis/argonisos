// The game in headless Chrome on the real GPU (Metal through ANGLE: the default software renderer runs the world at
// under 1 fps, which makes every timing and streaming check meaningless), opened with ?play so the title screen is
// skipped, and set up to be calm and repeatable: no saving, no random rain putting fires out, the owl's talks already
// heard (her dialogue pauses the world), creatures peaceful until a test asks otherwise.
import { chromium } from 'playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from './server.mjs';

export const REPORTS = path.join(ROOT, 'tests/reports');
// Whether the machine is too busy for a fixed budget to mean anything (another heavy program running: a browser with many
// tabs pushed 60 fps down to 22 in one run): the 1-minute load average over a third of the cores. Timings and the like
// are then recorded but not failed (Run.budget).
export const busy = () => os.loadavg()[0] > os.cpus().length * 0.35;
// (the way to the card each system has: Metal on a Mac, Direct3D 11 on Windows, as players' browsers use, and Vulkan elsewhere)
export const GPU_ARGS = [`--use-angle=${{ darwin: 'metal', win32: 'd3d11' }[process.platform] || 'vulkan'}`, '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];
export const launch = (headed = false, extra = []) => chromium.launch({ headless: !headed, args: [...GPU_ARGS, ...extra] });

// Errors the page may print that say nothing about the game (a missing favicon)
const NOISE = [/favicon/i];

// The snippet prelude every step runs with: short names for what tests touch most
const H = 'const g = AG.game, P = g.player, B = g.build, V = AG.THREE.Vector3, inv = g.inv, C = g.crafting;';
// ...and, one scope out (so a snippet may still declare its own), ways to wait for something instead of a fixed sleep:
// until(f, ms) checks f (which may be async) every frame and gives its first truthy value, or false after ms;
// gaze(x, y, z) turns the camera until the crosshair is on that point (what E goes by: src/game/crosshair.js), the hero facing it.
// frames(n) waits n frames of the game; sleep(ms) is the plain timer, for the waits that really are about time.
const WAITS = 'const frames = async (n = 1) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); },'
  + ' gaze = async (x, y, z) => { const P = AG.game.player, c = AG.camera, d = new AG.THREE.Vector3(); P.yaw = Math.atan2(x - P.pos.x, z - P.pos.z); P.camYaw = P.yaw + Math.PI; for (let i = 0; i < 40; i++) { await frames(2); c.getWorldDirection(d); const dx = x - c.position.x, dy = y - c.position.y, dz = z - c.position.z, h = Math.hypot(dx, dz), a = Math.atan2(dx, dz) - Math.atan2(d.x, d.z), da = Math.atan2(Math.sin(a), Math.cos(a)), dp = Math.atan2(dy, h) - Math.asin(d.y); if (Math.abs(da) < 0.004 && Math.abs(dp) < 0.004) return true; P.camYaw += da; P.camPitch += dp; } return false; },'
  + ' sleep = (ms) => new Promise((r) => setTimeout(r, ms)),'
  + ' until = async (f, ms = 10000) => { const t0 = performance.now(); for (;;) { const v = await f(); if (v) return v; if (performance.now() - t0 > ms) return false; await frames(1); } };';
const wrap = (code) => `(async () => { ${WAITS} return (async () => { ${H} ${code} })(); })()`;

export async function openGame(browser, base, { w = 1100, h = 620, setup = true, query = 'play', init = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  if (init) await ctx.addInitScript(init); const page = await ctx.newPage(); page.setDefaultTimeout(120000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(`${e.message} ${(e.stack || '').split('\n')[1]?.trim() || ''}`));
  page.on('console', (m) => { if (m.type() === 'error' && !NOISE.some((r) => r.test(m.text()))) errors.push(m.text().slice(0, 300) + (/Failed to load/.test(m.text()) ? ' ' + (m.location()?.url || '') : '')); });
  try {   // (a page that never loads is closed, so a second try starts clean: run.mjs)
    await page.goto(`${base}/?${query}`);
    await page.waitForFunction(() => window.AG?.player.hero.model && AG.terrain.pending === 0, null, { timeout: 120000 });
  } catch (e) { await ctx.close().catch(() => {}); throw e; }
  if (setup) await page.evaluate(() => {
    localStorage.removeItem('argonisos.world.v1'); const g = AG.game;
    g.save = () => false; AG.S.peaceful = true; AG.setWeather('clear'); g.weatherRain = () => 0;
    g.owl.st.done.push('intro', 'night', 'house', 'temple'); g.owl.st.queue = []; g.owl.st.met = true;
  });
  return { ctx, page, errors };
}

// One suite's run: steps are snippets evaluated in the page that return true (pass) or anything else (the reason it failed)
export class Run {
  constructor(name, page, errors, { quiet = false } = {}) {
    this.name = name; this.page = page; this.errors = errors; this.results = []; this.metrics = {}; this.quiet = quiet;
    this.dir = path.join(REPORTS, 'shots'); fs.mkdirSync(this.dir, { recursive: true });
  }
  record(name, ok, why, ms = 0, warn = false) {
    this.results.push({ name, ok, why: ok && !warn ? undefined : String(why), ms, ...(warn ? { warn: true } : {}) });
    if (!this.quiet) console.log(`  ${warn ? '\x1b[33m!\x1b[0m' : ok ? '\x1b[32m✓\x1b[0m' : '\x1b[31m✗\x1b[0m'} ${name}${warn ? `\x1b[33m → ${why} (machine busy: a warning, not a failure)\x1b[0m` : ok ? '' : `\x1b[31m → ${why}\x1b[0m`}`);
    return ok;
  }
  async step(name, code) {
    const t0 = Date.now();
    try { const r = await this.page.evaluate(wrap(code)); return this.record(name, r === true, r, Date.now() - t0); }
    catch (e) { return this.record(name, false, 'threw: ' + e.message.split('\n')[0], Date.now() - t0); }
  }
  // a check decided on the Node side (e.g. from numbers a page snippet returned)
  check(name, ok, why) { return this.record(name, !!ok, why); }
  // a fixed budget (a frame time, a cost in milliseconds, triangles drawn while the world is still streaming in): judged
  // as a check on a quiet machine, only warned about on a busy one (busy, above)
  budget(name, ok, why) { return ok || !busy() ? this.record(name, !!ok, why) : this.record(name, true, why, 0, true); }
  eval(code) { return this.page.evaluate(wrap(code)); }
  wait(ms) { return this.page.waitForTimeout(ms); }
  // wait in the page until an expression is truthy (checked every frame): its value, or false after ms
  until(expr, ms = 10000) { return this.page.evaluate(wrap(`return until(async () => (${expr}), ${ms});`)); }
  metric(key, value) { this.metrics[key] = value; if (!this.quiet) console.log(`  · ${key}: ${typeof value === 'object' ? JSON.stringify(value) : value}`); }
  async shot(name, { hud = true } = {}) {
    if (!hud) await this.page.evaluate(() => { for (const e of document.querySelectorAll('body > *')) if (e.tagName !== 'CANVAS') e.dataset.vis = e.style.visibility, e.style.visibility = 'hidden'; });
    const file = path.join(this.dir, `${this.slug}-${name}.png`); await this.page.screenshot({ path: file });
    if (!hud) await this.page.evaluate(() => { for (const e of document.querySelectorAll('body > *')) if (e.tagName !== 'CANVAS') e.style.visibility = e.dataset.vis || ''; });
    return file;
  }
  get slug() { return this.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'); }
  // after the suite: anything the page threw or logged as an error is a failure too
  finish() {
    const errs = this.errors.filter((e, i, a) => a.indexOf(e) === i);
    this.record('no errors in the page', errs.length === 0, `${errs.length}: ${errs.slice(0, 3).join(' | ')}`);
    return { name: this.name, results: this.results, metrics: this.metrics, errors: errs, ok: this.results.every((r) => r.ok) };
  }
}
