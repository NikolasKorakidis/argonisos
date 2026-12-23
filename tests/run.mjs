// Runs the test suites in tests/suites, each in a fresh game.
//   node tests/run.mjs                  all suites
//   node tests/run.mjs loop build       only suites whose file name starts with one of these
//   --quick                             skip the ones marked slow (perf, visual, creatures, combat, light, structures)
//   --headed                            watch it play in a visible window
//   --update                            visual: accept the current screenshots as the new baseline
// Writes tests/reports/results.json (and, for a run of every suite, results-all.json too, so running one suite
// afterwards doesn't lose it), and appends each check's outcome to tests/reports/history.jsonl, a line a check, to follow
// one that comes and goes; exits non-zero if anything failed.
// (A game that doesn't load in time is opened once more before the suite is failed for it: on a busy machine the first
// load, which compiles every shader, now and then runs past the limit.)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { serve, ROOT } from './lib/server.mjs';
import os from 'node:os';
import { launch, openGame, Run, REPORTS } from './lib/harness.mjs';

const args = process.argv.slice(2), flags = new Set(args.filter((a) => a.startsWith('--'))), names = args.filter((a) => !a.startsWith('--'));
const dir = path.join(ROOT, 'tests/suites');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.mjs')).sort();
const suites = [];
for (const f of files) {
  const s = (await import(pathToFileURL(path.join(dir, f)))).default; s.file = f.replace('.mjs', '');
  if (names.length && !names.some((n) => (n.endsWith('.mjs') ? f === n : s.file.startsWith(n)))) continue;
  if (flags.has('--quick') && s.slow) continue;
  suites.push(s);
}
if (!suites.length) { console.log('No suites match', names.join(' ')); process.exit(1); }
suites.sort((a, b) => (a.order ?? 50) - (b.order ?? 50));   // (timing-sensitive suites first, while the machine is fresh)
fs.mkdirSync(REPORTS, { recursive: true });

const server = await serve(), browser = suites.some((s) => !s.node) ? await launch(flags.has('--headed')) : null, out = [], t0 = Date.now();
for (const s of suites) {
  console.log(`\n\x1b[1m${s.name}\x1b[0m`);
  const st = Date.now(); let res;
  if (s.node) {
    const t = new Run(s.name, null, []);
    try { await s.run(t, { flags }); } catch (e) { t.check('suite finished', false, e.stack?.split('\n').slice(0, 2).join(' ')); }
    res = { name: s.name, results: t.results, metrics: t.metrics, errors: [], ok: t.results.every((r) => r.ok) };
  } else {
    let g;
    try {
      try { g = await openGame(browser, server.url, s.viewport || {}); }
      catch (e) { console.log('  \x1b[33m! the game did not load (' + e.message.split('\n')[0] + '): once more\x1b[0m'); g = await openGame(browser, server.url, s.viewport || {}); }
      const t = new Run(s.name, g.page, g.errors);
      try { await s.run(t, { flags, base: server.url }); } catch (e) { t.check('suite finished', false, e.message.split('\n')[0]); }
      res = t.finish();
    } catch (e) { res = { name: s.name, results: [{ name: 'game loads', ok: false, why: e.message.split('\n')[0] }], metrics: {}, errors: [], ok: false }; console.log('  \x1b[31m✗ game did not load:', e.message.split('\n')[0], '\x1b[0m'); }
    await g?.ctx.close();
  }
  res.file = s.file; res.secs = Math.round((Date.now() - st) / 1000); out.push(res);
}
await browser?.close(); server.close();

const pass = out.reduce((a, s) => a + s.results.filter((r) => r.ok).length, 0), fail = out.reduce((a, s) => a + s.results.filter((r) => !r.ok).length, 0);
const report = JSON.stringify({ when: new Date().toISOString(), secs: Math.round((Date.now() - t0) / 1000), pass, fail, suites: out }, null, 1);
fs.writeFileSync(path.join(REPORTS, 'results.json'), report);
{ const when = new Date().toISOString(), load = +os.loadavg()[0].toFixed(2);
  fs.appendFileSync(path.join(REPORTS, 'history.jsonl'), out.flatMap((s) => s.results.map((r) => JSON.stringify({ when, load, suite: s.file, check: r.name, ok: r.ok, ...(r.warn ? { warn: true } : {}), ...(r.ms ? { ms: r.ms } : {}), ...(r.ok && !r.warn ? {} : { why: r.why?.slice(0, 300) }) }) + '\n')).join('')); } if (!names.length && !flags.has('--quick') && !flags.has('--update')) fs.writeFileSync(path.join(REPORTS, 'results-all.json'), report);
console.log(`\n\x1b[1m${pass} passed, ${fail} failed\x1b[0m in ${Math.round((Date.now() - t0) / 1000)} s`);
if (out.length > 1) console.log('  slowest: ' + [...out].sort((a, b) => b.secs - a.secs).slice(0, 5).map((s) => `${s.file} ${s.secs} s`).join(', '));
for (const s of out) for (const r of s.results) if (!r.ok) console.log(`  \x1b[31m✗ ${s.name} › ${r.name}\x1b[0m → ${r.why}`);
process.exit(fail ? 1 : 0);
