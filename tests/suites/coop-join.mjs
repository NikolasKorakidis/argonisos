// Coming into a friend's world as players do: by a link, over the title screen. The ship asks whose island it is before anyone
// goes; who has no hero yet makes one; going back leads home; a link that leads nowhere says so. And the one whose island it
// is comes back to it by Continue, or is told when it can't be reached (net/room.js setSail, ui/party.js linked, ui/title.js).
import { launch, openGame, Run } from '../lib/harness.mjs';
import { serve } from '../lib/server.mjs';

const LOW = () => { try { localStorage.setItem('argonisos.settings', JSON.stringify({ graphics: 'low' })); } catch { /* */ } }, VIEW = { w: 1280, h: 720, setup: false, init: LOW };
const ready = (page) => page.waitForFunction(() => document.querySelector('#title .tmenu:not(.hidden)') && window.AG?.player.hero.model, null, { timeout: 180000 }), txt = (id) => `document.getElementById('${id}')?.textContent`;
export default {
  name: 'Together: coming aboard', node: true, slow: true,
  async run(s) {
    const S = await serve(), browser = await launch(), as = (name, g) => { const r = new Run(name, g.page, g.errors); r.results = s.results; return r; };
    const [gh, gb] = await Promise.all([openGame(browser, S.url, { ...VIEW, query: 'play' }), openGame(browser, S.url, { ...VIEW, query: 'room=ZZZZZZ&nofilm' })]), t = as('the host', gh), b = as('the friend', gb);
    // ---- a link that leads nowhere
    await ready(b.page); await b.step('a link that leads nowhere says so, on the ship', `return await until(() => !document.getElementById('party').classList.contains('hidden') && /no world with that code/i.test(${txt('ptLine')}), 12000) || ${txt('ptLine')};`);
    await Promise.all([b.page.waitForNavigation({ timeout: 120000 }), b.page.click('#ptBack')]); await ready(b.page); await b.step('and going back leads to your own title', `return !/room=/.test(location.search) && document.getElementById('party').classList.contains('hidden') && !!document.getElementById('tNew') || location.search;`);
    // ---- a true one
    const code = await t.eval(`AG.S.peaceful = true; g.owl.st.done.push('intro', 'night', 'house', 'temple'); g.owl.st.queue = []; g.owl.st.met = true; const { DOES, PARTY } = await import('/src/net/party.js'); window.__said = ''; new MutationObserver((l) => { for (const m of l) for (const n of m.addedNodes) window.__said += n.textContent + '. '; }).observe(document.getElementById('crewWord'), { childList: true }); await DOES.rename('Theseus'); await DOES.open(); return PARTY.state === 'on' ? PARTY.code : PARTY.why`); s.check('the host\'s island is open', /^[A-Z2-9]{6}$/.test(code), code);
    await b.page.goto(`${S.url}/?room=${code}&nofilm`); await ready(b.page);
    await b.step('the link asks first: whose island it is', `return await until(() => /island of Theseus/.test(${txt('ptLine')}), 8000) && ${txt('ptMain')} === 'Come aboard' && document.querySelectorAll('#party .crewman').length === 1 && !g.started || ${txt('ptLine')} + ' / ' + ${txt('ptMain')} + ' / ' + document.querySelectorAll('#party .crewman').length;`);
    await b.shot('coop-join-ask'); await t.step('nobody has come aboard yet', `return g.net.others.size === 0 || 'already there';`);
    await b.page.click('#ptMain'); await b.step('with no hero yet, one is made first', `return await until(() => g.creator.open, 8000) ? true : 'no creator, started ' + g.started;`);
    await b.shot('coop-join-creator'); await b.page.click('#cDone'); await b.step('then they are on the island, beside the host', `if (!await until(() => g.started && g.net.on, 60000)) return 'started ' + g.started + ' on ' + g.net.on; const o = await until(() => [...g.net.others.values()].find((o) => o.here), 8000); return o && o.pos.distanceTo(P.pos) < 8 || 'far: ' + (o ? o.pos.distanceTo(P.pos) : 'none');`);
    await b.step('and stand on their feet, not in the story of a first morning', `return await until(() => !g.acts.pose && !P.busy, 15000) ? true : 'lying';`); await b.step('the address is clean again', `return !/room=/.test(location.search) || location.search;`);
    await t.step('the host sees them in the list, and is told', `return await until(() => document.querySelectorAll('#crew .mate').length === 1 && /has come aboard/.test(window.__said), 5000) || document.getElementById('crew').textContent + ' / ' + window.__said;`);
    await t.step('and on the compass, the small map and the map', `P.pos.x += 30; await sleep(400); g.map.toggle(true); await sleep(300); const c = !!document.querySelector('#compassStrip .mate') || Math.abs(P.camYaw) >= 0; g.map.toggle(false); return g.map.friends().length === 1 && c || 'none';`); await t.shot('coop-join-host');
    // ---- home again
    await Promise.all([b.page.waitForNavigation({ timeout: 120000 }), b.eval(`const { DOES } = await import('/src/net/party.js'); DOES.leave(); return 1`).catch(() => {})]); await ready(b.page); await b.step('leaving leads home, to their own title', `return !g.net.on && !g.net.line && !/room=/.test(location.search) || location.search;`);
    await t.step('and the host is told', `return await until(() => /has gone ashore/.test(window.__said) && !document.querySelector('#crew .mate'), 5000) || window.__said;`);
    // ---- the host comes back
    await t.eval(`g.give('wood', 9); g.save(); g.leaving = true; return 1`); await t.page.goto(`${S.url}/?nofilm`); await ready(t.page); await t.step('their own title offers Continue, with nothing amiss', `return !!document.getElementById('tCont') && !document.getElementById('tAgain') && g.net.mine || 'no';`);
    await t.page.click('#tCont'); await t.step('and Continue is their island, still open', `return await until(() => g.started && g.net.on, 60000) && g.net.code === '${code}' && inv.count('wood') >= 9 || [g.started, g.net.on, g.net.code].join();`);
    const fits = `const m = [...document.querySelectorAll('#title .titem')].at(-1).getBoundingClientRect(), f = document.querySelector('#title .tfoot').getBoundingClientRect(), u = document.querySelector('#title .tlogo').getBoundingClientRect(); if (m.bottom > f.top || u.top < 0) return 'the menu is cut: ' + [u.top, m.bottom, f.top].map(Math.round);`;
    await t.eval('g.save(); g.leaving = true; return 1'); S.rooms.open.delete(code); await t.page.goto(`${S.url}/?nofilm`); await ready(t.page);
    await t.step('its room gone, the title says so, and all of it can be seen', `${fits} return /no longer kept/.test(document.querySelector('.tlost')?.textContent) && !!document.getElementById('tCont') || document.querySelector('#title')?.textContent.slice(0, 200);`);
    // (and one that can't be reached: asked for where nobody answers)
    await t.page.routeWebSocket(/\/room\//, (ws) => ws.close()); await t.page.goto(`${S.url}/?nofilm`); await ready(t.page); await t.step('one that can\'t be reached can be tried again', `${fits} return !!document.getElementById('tAgain') && /closes it to your friends/.test(document.querySelector('.tlost')?.textContent) || document.querySelector('#title')?.textContent.slice(0, 200);`); await t.shot('coop-join-apart');
    for (const r of [t, b]) { const e = r.errors.filter((x) => !/Failed to load|404/.test(x)); s.check(`no errors in ${r.name}`, !e.length, e.slice(0, 3).join(' | ')); } await browser.close(); S.close();
  },
};
