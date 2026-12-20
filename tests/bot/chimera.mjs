// The Chimera's fight played over and over by a bot (chimera-bot.js), for its balance: how many of three kinds of player win
// in the gear of its time (lightstone spear, Cretan armour, cooked food, skills at 12), how long it takes them, and what
// hurts them. What it should come to, and what it came to: docs/plans/balance.md.
//   node tests/bot/chimera.mjs [--fights 14] [--skills beginner,average,good] [--pages 3] [--max 600]
//     [--weapons lightstoneSpear,lightstoneAxe,lightstoneDagger,bow] [--bow crudeBow] [--out chimera-fights]   (a shield goes with a one-handed weapon)
// The fights run in stepped time with nothing drawn, some twenty times as fast as they are played; a page each side by side.
// Writes tests/reports/chimera-fights.json.
import fs from 'node:fs';
import path from 'node:path';
import { serve, ROOT } from '../lib/server.mjs';
import { launch, openGame, REPORTS } from '../lib/harness.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const N = Number(arg('fights', 14)), SKILLS = arg('skills', 'beginner,average,good').split(','), PAGES = Number(arg('pages', 3)), MAX = Number(arg('max', 600)), WEAPONS = arg('weapons', 'lightstoneSpear').split(','), BOW = arg('bow', 'crudeBow');
const BOT = fs.readFileSync(path.join(ROOT, 'tests/bot/chimera-bot.js'), 'utf8');
const server = await serve(), browser = await launch(), jobs = [], out = []; for (let i = 0; i < N; i++) for (const w of WEAPONS) jobs.push(...SKILLS.map((s) => [s, w]));

async function play() {
  const { page, errors, ctx } = await openGame(browser, server.url, { w: 480, h: 270 });
  await page.evaluate(BOT); await page.waitForFunction(() => window.BOT, null, { timeout: 20000 });
  await page.evaluate(async () => { BOT.virtual(); await BOT.ready(); });
  while (jobs.length) {
    const [s, weapon] = jobs.shift(), r = await page.evaluate(([s, o]) => BOT.fight(s, o), [s, { max: MAX, weapon, bow: BOW }]); if (!r.err) out.push(r);
    console.log(`${s.padEnd(9)} ${weapon.padEnd(16)} ${r.err || (r.win ? 'won ' : 'lost') + ` in ${r.secs} s, health left ${r.hp}, the beast's ${r.bossHp}${r.win ? '' : ', killed by ' + r.killer}`}`);
    if (errors.length) { console.log('page error:', errors.splice(0).slice(0, 3).join(' | ')); process.exitCode = 1; }
  }
  await ctx.close();
}
for (const r of await Promise.allSettled(Array.from({ length: Math.min(PAGES, jobs.length) }, play))) if (r.status === 'rejected') { console.log(r.reason.message.slice(0, 300)); process.exitCode = 1; }

const mid = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? '-', sum = (a, f) => a.reduce((n, x) => n + f(x), 0);
for (const w of WEAPONS) for (const s of SKILLS) {
  const all = out.filter((r) => r.skill === s && r.weapon === w); if (!all.length) continue;
  const won = all.filter((r) => r.win), lost = all.filter((r) => !r.win), killers = {}, by = {}, moves = {};
  for (const r of lost) killers[r.killer] = (killers[r.killer] || 0) + 1;
  for (const r of all) { for (const [k, m] of Object.entries(r.by)) { const b = (by[k] ||= { n: 0, dmg: 0, dodged: 0 }); b.n += m.n; b.dmg += m.dmg; b.dodged += m.dodged; } for (const [k, n] of Object.entries(r.moves)) moves[k] = (moves[k] || 0) + n; }
  const a = (n) => (n / all.length).toFixed(1), secs = won.map((r) => r.secs);
  console.log(`\n${s}, ${w}: ${won.length} of ${all.length} won${secs.length ? ' (health left ' + mid(won.map((r) => r.hp)) + ')' : ''}, in ${mid(secs)} s (${secs.length ? `${Math.min(...secs)} to ${Math.max(...secs)}` : '-'}); lost after ${mid(lost.map((r) => r.secs))} s, the beast's health left ${mid(lost.map((r) => r.bossHp))}`);
  console.log(`  hardest single blow ${Math.max(...all.map((r) => r.worst)).toFixed(0)}; a minute: taken ${((sum(all, (r) => r.taken) / sum(all, (r) => r.secs)) * 60).toFixed(0)}, dealt ${((sum(all, (r) => r.dealt) / sum(all, (r) => r.secs)) * 60).toFixed(0)}; killed by ${JSON.stringify(killers)}`);
  console.log(`  a fight: choked ${a(sum(all, (r) => r.chokes))} of ${a(sum(all, (r) => r.archs))} tries, into rocks ${a(sum(all, (r) => r.crashes))}, open to blows ${a(sum(all, (r) => r.tired))} s; ${Object.entries(moves).map(([k, n]) => `${k} ${a(n)}`).join(', ')}`);
  console.log(`  phases: the goat's from ${mid(all.filter((r) => r.phases?.[2]).map((r) => r.phases[2]))} s, the serpent's from ${mid(all.filter((r) => r.phases?.[3]).map((r) => r.phases[3]))} s (reached by ${all.filter((r) => r.phases?.[2]).length} and ${all.filter((r) => r.phases?.[3]).length} of ${all.length}); bitten itself ${a(sum(all, (r) => r.bites))} times a fight, rocks broken ${a(sum(all, (r) => r.broke))}`);
  for (const [k, b] of Object.entries(by).sort((x, y) => y[1].dmg - x[1].dmg).slice(0, 9)) console.log(`    ${k.padEnd(12)} ${a(b.dmg)} damage, ${a(b.n)} blows landed, ${a(b.dodged)} rolled through`);
  console.log(`  it went at most ${Math.max(...all.map((r) => r.wide))} m from the middle, ${Math.max(...all.map((r) => r.inRock))} m into anything solid, held up ${Math.max(...all.map((r) => r.stuck))} s at the longest, put free ${sum(all, (r) => r.freed)} times`);
}
fs.mkdirSync(REPORTS, { recursive: true }); fs.writeFileSync(path.join(REPORTS, arg('out', 'chimera-fights') + '.json'), JSON.stringify(out));
await browser.close(); server.close();
