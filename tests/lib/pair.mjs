// Two games side by side for the co-op suites, each a player of its own (its own storage). duo(t, base): both loaded at
// once into a room made here for them (an empty island), so a suite waits for one load and not two; a.step, b.step run in
// either (harness.mjs Run), their checks counted with the suite's. friend(t, base): the runner's own game opens its world and
// a second comes in by the link, the way players do it. Small windows on the lowest preset: two draw at once.
import { openGame, launch, Run } from './harness.mjs';
import { serve, ROOT } from './server.mjs';
import fs from 'node:fs';
// (the world's layout as the game has it, read and not written here: a room of another layout is refused)
const LAYOUT = +/WORLD_LAYOUT = (\d+)/.exec(fs.readFileSync(ROOT + '/src/game/save.js', 'utf8'))[1];
const LOW = () => { try { localStorage.setItem('argonisos.settings', JSON.stringify({ graphics: 'low' })); } catch { /* */ } };
async function load(browser, base, query, { w = 640, h = 360 } = {}) { const g = await openGame(browser, base, { w, h, query, init: LOW }); return g; }
const as = (t, name, g) => { const r = new Run(name, g.page, g.errors); r.results = t.results; r.ctx = g.ctx; return r; };
// what each page threw, a check for each at the end
export function clean(t, ...games) { for (const r of games) { const e = r.errors.filter((x, i, a) => a.indexOf(x) === i); t.check(`no errors in ${r.name}`, !e.length, e.slice(0, 3).join(' | ')); } }
export const rename = (r, n) => r.eval(`const { DOES } = await import('/src/net/party.js'); await DOES.rename('${n}'); return 1`);

let kept = null; export const keep = (D) => { kept = D; };   // (a pair already open, used again instead: while working on a suite)
export async function duo(t, { code = 'TESTAB', data = [], n = 2 } = {}) {
  if (kept) { for (const r of kept.games) { r.results = t.results; r.quiet = false; } return { ...kept, end: async () => {} }; }
  const s = await serve(), browser = await launch(), { rooms } = s, room = rooms.make(code); for (const [k, v] of [['meta', { v: 1, layout: LAYOUT, by: 'nobody00' }], ['w/time', { day: 2, time: 0.2 }], ...data]) room.set(k, v);
  const games = await Promise.all(Array.from({ length: n }, () => load(browser, s.url, `play&room=${code}`))), R = games.map((g, i) => as(t, ['the first game', 'the second game', 'the third game'][i], g));
  const met = await Promise.all(R.map((r) => r.until(`g.net.on && g.net.others.size === ${n - 1}`, 20000))); t.check('all are in one room', met.every(Boolean), JSON.stringify(met));
  await Promise.all(R.map((r, i) => rename(r, ['Theseus', 'Ariadne', 'Daedalus'][i]))); const order = await Promise.all(R.map((r) => r.eval('return g.net.slot'))); R.sort((p, q) => order[R.indexOf(p)] - order[R.indexOf(q)]);   // (the first of them the lead)
  await Promise.all(R.map((r) => r.eval(`return until(() => [...g.net.others.values()].every((o) => o.here), 8000)`)));
  return { games: R, room, url: s.url, browser, more: (q) => load(browser, s.url, q), end: async () => { await browser.close(); s.close(); } };
}
export async function friend(t, base, name) {
  const code = await t.eval(`const { DOES, PARTY } = await import('/src/net/party.js'); await DOES.rename('Host'); await DOES.open(); return PARTY.state === 'on' ? PARTY.code : 'no: ' + PARTY.state + ' ' + PARTY.why;`);
  t.check('a world is opened, and has a code', /^[A-Z2-9]{6}$/.test(code), code);
  const g = await load(t.page.context().browser(), base, `play&room=${code}`), b = as(t, 'the friend\'s game', g); b.code = code;
  b.check('a friend comes in by the link', await b.until('g.net.on && g.net.others.size === 1', 20000), await b.eval(`const { PARTY } = await import('/src/net/party.js'); return JSON.stringify([PARTY.state, PARTY.why, g.net.others.size])`)); await rename(b, name); return b;
}
