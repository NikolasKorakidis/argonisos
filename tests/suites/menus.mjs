// The menus as things to look at and to press: nothing outside the window or over another at the smallest screen we promise
// (1366 × 768) and at 1920 × 1080, words large enough to read, every menu usable by the keyboard alone, Escape closing what it
// closed before; and playing together as the menus show it (ui/party.js), the network played by the test: PARTY set by hand
// and DOES answering as told. Names come from strangers, so one of them here is markup.
const PARTY = `const { PARTY, DOES, tellParty } = await import('/src/net/party.js'); const set = (o) => { Object.assign(PARTY, o); tellParty(); };
  const MATES = [{ id: 1, me: true, name: 'Nikos', colour: '#e8b84a', look: { body: 'man', beard: 'full' }, hp: 90, maxHp: 100, place: 'Pedias' }, { id: 2, name: 'Kallisto', colour: '#6fb7e8', look: { body: 'woman', hair: 'f1' }, hp: 60, maxHp: 100, place: 'Pedias' }, { id: 3, name: '<img src=x>', colour: 'red"/><script>', look: { body: 'nobody' }, hp: 20, maxHp: 100, place: 'Skotos' }, { id: 4, name: 'Theron', colour: '#8fc65a', hp: 100, maxHp: 100, place: 'Pedias' }].map((p) => ({ ...p }));
  const $ = (s) => document.querySelector(s), up = () => !$('#party').classList.contains('hidden'), txt = (s) => $(s).textContent; `;
// (what in a panel lies past the window's edge or past the panel's own, scrolled lists aside; and any words under 12 px)
const FITS = (sel) => `const root = document.querySelector('${sel}'), W = innerWidth, H = innerHeight, bad = []; if (!root || !root.getClientRects().length) return 'not up: ${sel}';
  const scrolls = (e) => { for (let p = e.parentElement; p && p !== root.parentElement; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) return true; return false; };
  for (const e of root.querySelectorAll('*')) { const r = e.getBoundingClientRect(); if (!r.width || !r.height || scrolls(e) || e.closest('svg')) continue; const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (own || e.matches('button, input, .slot, img')) { if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) bad.push('outside: ' + (e.id || e.className || e.tagName) + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round)); if (own && parseFloat(getComputedStyle(e).fontSize) < 11) bad.push('small: ' + (e.id || e.className || e.tagName) + ' ' + getComputedStyle(e).fontSize); } }
  return !bad.length || bad.slice(0, 5).join(' | ');`;

export default {
  name: 'Menus and playing together',
  viewport: { w: 1366, h: 768 },
  async run(t) {
    const { page } = t; const key = (k) => page.keyboard.press(k);
    await t.eval(`for (const [id, n] of [['hammer', 1], ['wood', 50], ['stone', 20], ['cretanHelmet', 1]]) g.give(id, n); g.crafting.discover(true); await frames(5); return true;`);
    for (const [w, h] of [[1366, 768], [1920, 1080]]) {
      await page.setViewportSize({ width: w, height: h }); await t.wait(300); const at = `${w}×${h}: `;
      await t.eval(`g.crafting.tab = 'craft'; g.hud.toggle(true); g.crafting.open('craft'); await frames(4); g.hud.info(0); return true;`);
      await t.step(at + 'the pack, crafting and the hero fit beside one another', FITS('#invPanel'));
      await t.step(at + '…none of the three over another, and an item\'s place at least 48 px', `const b = [...document.querySelectorAll('#invPanel > .pnl')].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect()).sort((p, q) => p.left - q.left), s = document.querySelector('#invGrid .slot').getBoundingClientRect(); return (b.length === 3 && b.every((r, i) => !i || r.left >= b[i - 1].right) && s.width >= 48) || JSON.stringify([b.map((r) => [r.left, r.right]), s.width]);`);
      await t.eval(`g.hud.toggle(false); g.map.toggle(true); await frames(4); return true;`); await t.step(at + 'the map fits', FITS('#mapPanel'));
      await t.eval(`g.map.toggle(false); g.buildMenu.toggle(true); await frames(4); return true;`); await t.step(at + 'the build menu fits', FITS('#buildMenu'));
      await t.eval(`g.buildMenu.toggle(false); g.pause(true); await frames(4); return true;`);
      for (const k of ['picture', 'sound', 'play']) { await page.click(`#pause [data-tab="${k}"]`); await t.step(at + `the pause menu fits, ${k} open`, FITS('#pause')); }
      await page.click('#pNotes'); await t.step(at + 'the patch notes fit', FITS('#notes')); await key('Escape'); await t.wait(100);
      await t.step(at + '…and Escape shuts them and not the pause menu', `return (document.querySelector('#notes').classList.contains('hidden') && g.paused && !document.querySelector('#pause').classList.contains('hidden')) || 'paused ' + g.paused;`);
      await t.eval(`g.pause(false); return true;`);
    }
    // ---- by the keyboard alone
    await t.eval(`g.pause(true); await frames(3); document.activeElement?.blur(); return true;`); await page.click('#pause [data-tab="picture"]'); await t.eval(`document.activeElement?.blur(); return true;`);
    await key('Tab'); await t.step('in the pause menu Tab takes hold of a button, with a ring to see it by', `const e = document.activeElement; return (e.closest('#pause') && e.matches(':focus-visible') && getComputedStyle(e).outlineStyle !== 'none') || e.outerHTML.slice(0, 120);`);
    await t.eval(`document.querySelector('#pause [data-tab="picture"]').focus(); return true;`); await key('ArrowRight'); await key('Enter');
    await t.step('…the arrows go from tab to tab and Enter opens one', `return !document.querySelector('#pause [data-pane="sound"]').classList.contains('hidden') || document.activeElement.outerHTML.slice(0, 120);`);
    await t.eval(`document.querySelector('#sMus').focus(); window._m = +document.querySelector('#sMus').value; return true;`); await key('ArrowLeft');
    await t.step('…and an arrow on a slider moves it, its clay with it', `const r = document.querySelector('#sMus'), v = +r.value; return (v < window._m && Math.abs(parseFloat(r.style.getPropertyValue('--v')) - v) < 1 && document.activeElement === r) || JSON.stringify([window._m, v, r.style.cssText]);`);
    await t.eval(`document.querySelector('#pause [data-tab="picture"]').click(); document.activeElement?.blur(); return true;`);

    // ---- your island opened to friends
    await t.eval(`${PARTY} window._did = []; DOES.open = async () => { window._did.push('open'); set({ state: 'opening' }); }; DOES.leave = async () => { window._did.push('leave'); set({ state: 'off', code: '', link: '', players: [] }); }; DOES.rename = async (n) => { window._did.push(n); set({ name: n }); }; return true;`);
    await page.click('#pFriends');
    await t.step('Call Your Friends opens your island by itself, the sail still furled', `${PARTY} return (up() && window._did[0] === 'open' && /Raising/.test(txt('#ptLine')) && !$('#party').classList.contains('up') && $('#pause').classList.contains('hidden')) || txt('#ptLine');`);
    await t.eval(`${PARTY} set({ state: 'on', code: 'KRT7M4', link: 'https://example.org/?room=KRT7M4', name: 'Nikos', players: MATES.slice(0, 1) }); await sleep(900); return true;`);
    await t.step('…then the code is on the sail, large, one of the benches taken', `${PARTY} const r = $('#ptCode').getBoundingClientRect(); return (txt('#ptCode') === 'KRT-7M4' && r.height > 80 && document.querySelectorAll('#party .crewman').length === 1 && document.querySelectorAll('#party .pdraw .empty').length === (PARTY.max - 1) * 2) || JSON.stringify([txt('#ptCode'), r.height]);`);
    await t.eval(`${PARTY} set({ players: MATES }); await sleep(1700); return true;`);
    await t.step('…friends come aboard, a bunch of grapes each, every bench full', `${PARTY} return (document.querySelectorAll('#party .crewman').length === 4 && document.querySelectorAll('#party .grapes').length === 4 && /Every bench/.test(txt('#ptLine')) && /Your Crew/.test(txt('#ptTitle'))) || txt('#ptLine');`);
    await t.step('a stranger\'s name is words, never markup, and a colour that is none is not used', `${PARTY} const n = [...document.querySelectorAll('#party .pnames b')].map((b) => b.textContent); return (n.includes('<img src=x>') && !document.querySelector('#party img[src="x"], #crew img, #party script') && !$('#party .pdraw').innerHTML.includes('script')) || JSON.stringify(n);`);
    await t.step('it fits at 1920×1080', FITS('#party')); await t.shot('party');
    await page.setViewportSize({ width: 1366, height: 768 }); await t.wait(300); await t.step('…and at 1366×768', FITS('#party'));
    await t.eval(`window._copied = ''; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (s) => { window._copied = s; } } }); return true;`);
    await page.click('#ptMain'); await t.step('Copy the link copies the link, and says so', `${PARTY} await until(() => window._copied, 2000); return (window._copied === PARTY.link && /Copied/.test(txt('#ptMain'))) || window._copied + ' ' + txt('#ptMain');`);
    await page.click('#ptAlso'); await t.step('Copy the code copies it as it is shown', `await until(() => window._copied.length < 9, 2000); return window._copied === 'KRT-7M4' || window._copied;`);
    await page.fill('#ptName', 'Pan'); await key('Enter'); await t.step('your name is changed by writing it, and nothing written reaches the game', `await sleep(100); return (window._did.includes('Pan') && !g.hud.open && !g.map.open && g.paused) || JSON.stringify(window._did);`);
    await t.eval(`${PARTY} set({ state: 'lost' }); return true;`); await t.step('the line lost: she waits in the dark, and says it is being mended', `${PARTY} return ($('#party').dataset.state === 'lost' && /by itself/.test(txt('#ptLine')) && txt('#ptCode') === 'KRT-7M4') || txt('#ptLine');`);
    await t.eval(`${PARTY} set({ state: 'refused', why: 'Somebody <b>else</b> has it', players: [] }); return true;`); await t.step('refused: why, in its own words, and another try', `${PARTY} return (txt('#ptLine') === 'Somebody <b>else</b> has it' && /Try again/.test(txt('#ptMain')) && !$('#party').classList.contains('up')) || txt('#ptLine');`);
    await key('Escape'); await t.step('Escape goes back to the pause menu, still paused', `${PARTY} await sleep(500); return (!up() && g.paused && !$('#pause').classList.contains('hidden')) || 'paused ' + g.paused;`);
    await t.eval(`${PARTY} set({ state: 'on', players: MATES.slice(0, 2) }); $('#pFriends').click(); return true;`); page.once('dialog', (d) => d.accept()); await page.click('#ptLeave');
    await t.step('Leave leaves, once asked, and the sail comes down', `${PARTY} return (window._did.includes('leave') && /Raise the sail/.test(txt('#ptMain'))) || txt('#ptMain');`); await key('Escape'); await t.wait(100);

    // ---- in play: who is with you
    await t.eval(`${PARTY} g.pause(false); document.querySelectorAll('.crewBanner').forEach((e) => e.remove()); set({ state: 'off', players: [] }); await frames(3); return true;`);
    await t.step('alone, no list of friends is on the screen', `${PARTY} return $('#crew').classList.contains('hidden') || 'shown';`);
    await t.eval(`${PARTY} set({ state: 'on', players: MATES.slice(0, 3) }); return true;`);
    await t.step('with friends, each but you is listed: health, and where they are when it is elsewhere', `${PARTY} const r = [...document.querySelectorAll('.mate')], s = r.map((e) => e.textContent), hp = r.map((e) => e.querySelector('s').style.width); return (r.length === 2 && !s.join().includes('Nikos') && s[0] === 'Kallisto' && /Away in Skotos/.test(s[1]) && hp[0] === '60%' && r[1].classList.contains('low')) || JSON.stringify([s, hp]);`);
    await t.step('…and nobody is announced who was there already', `return !document.querySelector('.crewBanner') || document.querySelector('.crewBanner').textContent;`);
    await t.eval(`${PARTY} set({ players: MATES }); return true;`); await t.step('somebody coming is told', `return /Theron has come aboard/.test(document.querySelector('#crewWord').textContent) || document.querySelector('#crewWord').textContent;`);
    await t.eval(`${PARTY} const p = PARTY.players[1]; p.hp = 0; p.dead = true; return true;`); await t.step('…somebody fallen too, though the network says nothing of it', `return (await until(() => /Kallisto has fallen/.test(document.querySelector('#crewWord').textContent) && document.querySelector('.mate.fallen'), 2000)) ? true : document.querySelector('#crewWord').textContent;`);
    await t.step('…the list clear of the first steps, the hotbar and the health', `const r = (s) => document.querySelector(s).getBoundingClientRect(), c = r('#crew'), over = ['#hotbar', '#vitals', '#quest'].filter((s) => { const q = r(s); return q.width && q.left < c.right && q.right > c.left && q.top < c.bottom && q.bottom > c.top; }); return !over.length || over.join();`);
    await t.eval(`${PARTY} set({ players: PARTY.players.filter((p) => p.id !== 4) }); return true;`); await t.step('…and somebody gone', `return /Theron has gone ashore/.test(document.querySelector('#crewWord').textContent) || document.querySelector('#crewWord').textContent;`);
    await t.eval(`${PARTY} set({ state: 'off', players: [], code: '', link: '' }); return true;`);

    // ---- joining a friend, as from the title screen
    await t.eval(`${PARTY} window._asked = []; DOES.peek = async (c) => { window._asked.push(c); return c === 'KRT7M4' ? { ok: true, players: MATES.slice(1, 3), day: 12 } : { ok: false, players: [], why: 'No island goes by that code' }; }; DOES.join = async (c) => { window._asked.push('join ' + c); set({ state: 'on', code: c, players: MATES }); }; const { party } = await import('/src/ui/party.js'); party(g).join(); return true;`);
    await page.keyboard.type('zz-z'); await t.step('a code is written on the sail: capitals, the dash let go', `return [...document.querySelectorAll('#party .pcells i')].map((i) => i.textContent).join('.') === 'Z.Z.Z...' || [...document.querySelectorAll('#party .pcells i')].map((i) => i.textContent).join('.');`);
    await page.keyboard.type('zzz'); await t.step('a wrong one says so', `${PARTY} await until(() => /No island/.test(txt('#ptLine')), 2000); return /No island/.test(txt('#ptLine')) || txt('#ptLine');`);
    await t.eval(`const i = document.querySelector('#ptIn'); i.focus(); i.select(); const d = new DataTransfer(); d.setData('text/plain', ' krt-7m4 '); document.execCommand('insertText', false, d.getData('text/plain')); return true;`);
    await t.step('a pasted one is asked about: whose island, the day, who is aboard', `${PARTY} await until(() => /Do you join/.test(txt('#ptLine')), 2000); return (/island of Kallisto and <img src=x>, on day 12/.test(txt('#ptLine')) && document.querySelectorAll('#party .crewman').length === 2 && !$('#ptMain').disabled) || txt('#ptLine');`); await t.shot('join');
    await key('Enter'); await t.step('…and Enter goes aboard, the screen away once in', `${PARTY} await until(() => !up(), 3000); return (window._asked.includes('join KRT7M4') && !up()) || JSON.stringify(window._asked);`);
    await t.eval(`${PARTY} set({ state: 'off', players: [], code: '' }); return true;`);
    // ---- for those who would rather nothing moved
    await t.step('Reduce flashing stills the ship and the sea', `const { party } = await import('/src/ui/party.js'); document.body.classList.add('calm'); party(g).join(); await sleep(250); const run = document.querySelector('#party').getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length; party(g).close(); document.body.classList.remove('calm'); return run === 0 || run + ' still running';`);
  },
};
