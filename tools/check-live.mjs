// Looks at the live site as two players would, after a deploy: npm run live (or another address after --). It checks that
// the build is the newest on main, that nothing the page asks for is missing (a pack file that was never backed up shows
// only there), that a friend gets in by the code through the real rooms, and that both see every kind of creature.
import { execFileSync } from 'node:child_process';
import { launch } from '../tests/lib/harness.mjs';

const SITE = (process.argv[2] || 'https://nikolaskorakidis.github.io/argonisos/').replace(/\/?$/, '/');
const KINDS = ['deer', 'hog', 'rabbit', 'fox', 'dryad', 'dryadling', 'skeleton', 'skeletonArcher', 'giant'];
let bad = 0; const check = (name, ok, why = '') => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', name, ok ? '' : '→ ' + JSON.stringify(why).slice(0, 600)); };
const until = (p, f, a, ms = 25000) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);

const main = (() => { try { return execFileSync('git', ['ls-remote', 'origin', 'refs/heads/main'], { encoding: 'utf8' }).slice(0, 7); } catch { return ''; } })();
const build = /<meta name="build" content="([^"]*)"/.exec(await (await fetch(SITE + '?' + Date.now())).text())?.[1] || '';
console.log(SITE, build); check('it is the newest build of main', main && build.startsWith(main), { main, build });

const browser = await launch(), missing = new Set(), errors = [];
const game = async (q) => {
  const p = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
  p.on('response', (r) => { if (r.status() >= 400) missing.add(`${r.status()} ${r.url().replace(SITE, '')}`); }); p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('argonisos.settings', JSON.stringify({ graphics: 'low' })); } catch { /* */ } });
  await p.goto(SITE + '?play' + q, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.AG?.game?.player && window.AG.game.net, null, { timeout: 150000 }); return p;
};
const A = await game(''), room = await A.evaluate(async (u) => { const { DOES, PARTY } = await import(u); await DOES.rename('Host'); await DOES.open(); return { state: PARTY.state, why: PARTY.why, code: PARTY.code }; }, SITE + 'src/net/party.js');
check('a world opens to friends', room.state === 'on', room);
if (room.state === 'on') {
  const B = await game('&room=' + room.code); check('a friend comes in by the code', await until(B, () => AG.game.net.on && AG.game.net.others.size === 1));
  await B.evaluate(() => { AG.game.S.peaceful = true; });
  await A.evaluate((K) => { const g = AG.game, P = g.player; g.S.peaceful = true; for (const c of [...g.creatures.list]) g.creatures.remove(c); g.creatures.hold = true; K.forEach((k, i) => g.creatures.spawn(k, P.pos.x + 6 + i * 3, P.pos.z + 8, { level: 0 })); }, KINDS);
  // (there, and with a body you can see: a creature without one still hunts and strikes)
  const seen = (K) => K.every((k) => AG.game.creatures.list.some((c) => { let n = 0; if (c.type === k) c.body.obj.traverse((o) => { if (o.isMesh && o.visible) n++; }); return n > 0; }));
  for (const [who, p] of [['the first', A], ['the friend', B]]) check(`${who} sees every kind of creature`, await until(p, seen, KINDS), await p.evaluate(() => AG.game.creatures.list.map((c) => c.type)));
}
check('nothing is missing', !missing.size, [...missing]); check('no errors', !errors.length, errors);
await browser.close(); process.exit(bad ? 1 : 0);
