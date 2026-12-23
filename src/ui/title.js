// The title screen while the world streams in (Continue / New Game / Patch Notes), and the pause menu on Escape.
import { hasSave, clearSave, SAVE_LOST, prevSave, restorePrev } from '../game/save.js';
import { input, lock, unlock } from '../input.js';
import { PATCHES, notesPanel, notesUnread } from './patchnotes.js';
import { characterCreator } from './creator.js';
import { summitScene } from './summit.js';
import { introsPanel } from './intros.js';
import { backToTitle, introFilm } from './film.js';
import { glyph } from './icons.js';
import { fillAll } from './menu.js';
import { party } from './party.js';
import { PARTY, onParty } from '../net/party.js';
import { SETTINGS, PRESETS, ULTRA_NOTE, RES, applyGraphics, setGraphics, setRes, setVol, setMusic, setSfx, setAmbience, setSens, setCalmFlash, setFocusBlur, setSubtitles, setColour, SHAKES, setShake, setPerfOverlay, toggleFullscreen, isFullscreen, onFullscreenChange } from './settings.js';
// which build this is (the commit and date the deploy stamps into index.html), so we can tell what GitHub Pages is serving
const BUILD = document.querySelector('meta[name=build]')?.content || '';

// The title screen is a main menu over the world: the hero sits on a ledge at the top of Olympos, legs over the drop,
// and the camera turns slowly round him while the island streams in (ui/summit.js), the HUD hidden, the menu on the left
// (Continue, New Game, Join a Friend, Patch Notes, Fullscreen). Starting goes through a short loading screen (Valheim's way): it fades
// in over the summit, the hero is set down where the game was behind it and the land round him streamed in, then it
// fades out into play (the world only runs from then: g.started).
// (local: served from this computer or the local network, where the intro film's samples can be watched)
export function titleScreen(g, ready, local = false) {
  const el = document.createElement('div'); el.id = 'title'; document.body.classList.add('titling');
  const save = (() => { try { return JSON.parse(localStorage.getItem('argonisos.world.v1') || 'null'); } catch { return null; } })();
  const ago = save?.at ? agoText(Date.now() - save.at) : '';
  // (the previous good save, a quarter of an hour or more before the last: to go back to if the last went wrong, or
  // couldn't be read at all: save.js PREV)
  const prev = prevSave(), prevAgo = prev?.at ? agoText(Date.now() - prev.at) : '';
  const apart = g.net?.apart;   // (your own island, open to friends, whose room can't be reached: why. net/room.js)
  const item = (id, name, sub, extra = '') => `<button class="titem" id="${id}"><b>${name}</b>${extra}${sub ? `<small>${sub}</small>` : ''}</button>`;
  el.innerHTML = `<div class="tcover"></div><div class="tside">
      <div class="tlogo"><div class="sup">The Trial of Zeus</div><h1>Argonisos</h1><div class="meander"></div></div>
      <div class="tload"><div class="load"><i></i></div><p class="tip">The island is rising from the sea…</p></div>
      ${g.saveLost ? `<p class="tlost">${SAVE_LOST}</p>` : ''}
      ${apart ? `<p class="tlost">${apart === 'none' ? 'Your shared island is no longer kept for you and your friends. <b>Continue</b> plays your own copy, as you left it.' : 'Your shared island can\'t be reached just now. <b>Continue</b> plays your own copy, as you left it, and closes it to your friends.'}</p>` : ''}
      <nav class="tmenu hidden">
        ${apart && apart !== 'none' ? item('tAgain', 'Try Again', 'Look for your shared island once more') : ''}
        ${g.loaded ? item('tCont', 'Continue', `Day ${g.S.day}${ago ? ` · saved ${ago}` : ''}`) : ''}
        ${item('tNew', g.loaded ? 'New Game' : 'Begin the Trial', g.loaded ? 'Start a new trial (your saved world is lost)' : 'You wake up by a river in Argonisos')}
        ${item('tJoin', 'Join a Friend', 'Go aboard with the code they give you')}
        ${prev ? item('tPrev', 'Restore previous save', `Day ${prev.day ?? '?'}${prevAgo ? ` · saved ${prevAgo}` : ''}`) : ''}
        ${item('tNotes', 'Patch Notes', `${PATCHES[0].name} · ${PATCHES[0].title}`, notesUnread() ? '<em class="new">New</em>' : '')}
        ${local ? item('tIntros', 'Intros', 'Five looks for the intro film, to choose from') : ''}
        ${item('tFs', 'Fullscreen', 'Recommended')}
      </nav>
    </div>
    <div class="tfoot"><span>${PATCHES[0].name} · ${PATCHES[0].date}${BUILD ? ` · build ${BUILD}` : ''}</span><span>Esc pauses · the world saves itself every minute</span></div>`;
  document.body.appendChild(el); input.uiOpen = true;
  const notes = notesPanel(), scene = summitScene(g); g.summit = scene;
  // (no ledge to sit on, which shouldn't happen: the old title, the camera drifting slowly round the hero where he stands)
  if (!scene.begin()) { const P = g.player; let last = performance.now(); P.camDist = 9; P.camPitch = -0.08; const drift = (t) => { if (g.started) { P.camDist = 5.5; P.camPitch = -0.25; return; } P.camYaw += Math.min(0.05, (t - last) / 1000) * 0.045; last = t; requestAnimationFrame(drift); }; requestAnimationFrame(drift); }
  const bar = el.querySelector('.load i');
  // (the menu once the summit is in, its shaders compiled and the hero standing on his crag; and the picture fading in
  // from dark behind it, slowly: .tcover)
  const tick = () => { if (!el.isConnected) return; const k = Math.min(ready(), scene.ready ? 1 : 0.97); bar.style.width = Math.round(k * 100) + '%'; if (k >= 1) { el.querySelector('.tload').classList.add('hidden'); el.querySelector('.tmenu').classList.remove('hidden'); el.querySelector('.tcover').classList.add('gone'); party(g).linked(); } else requestAnimationFrame(tick); };
  tick();
  // into the game: the title fades as the loading screen comes up over it; behind that the hero goes back where the game
  // was and the land round him comes in (main.js arrival); then it fades out and the game begins. (The pointer is taken
  // now, while the click still counts as the player's: the browser lets a page take it only then.)
  let going = false;
  const start = async ({ film = !g.loaded, line = '' } = {}) => {
    if (going) return; going = true; lock(); el.classList.add('out'); setTimeout(() => el.remove(), 900);
    if (film) await introFilm();   // (a new trial: the story first, then the river)
    const L = loadingScreen(line || (g.loaded ? 'You come down from the mountain…' : 'You wake up by a river in Argonisos…'));
    L.shown(() => {
      scene.end(); const arrived = g.arrival(), rouse = g.loaded ? null : g.acts.rouse();   // (a new trial: he wakes in the grass, game/acts.js)
      const wait = () => { const k = Math.min(arrived(), rouse ? rouse() : 1); L.bar(k); if (k < 1) { requestAnimationFrame(wait); return; } document.body.classList.remove('titling'); input.uiOpen = false; g.started = true; L.hide(); };
      wait();
    });
  };
  el.querySelector('#tCont')?.addEventListener('click', () => start());
  // a new trial: who wakes by the river first (the character creator, the hero on his feet on the summit), then the trial begins
  const create = (how) => { el.classList.add('hidden'); scene.stand(); g.creator.show({ first: true, onDone: () => start(how), onBack: () => { scene.down(); el.classList.remove('hidden'); party(g).linked(true); } }); };
  g.enter = (how) => (g.loaded ? start(how) : create(how));   // (aboard a friend's ship: ui/party.js. Who has no hero yet makes one first)
  el.querySelector('#tNew').addEventListener('click', () => { if (g.loaded) { if (!confirm('Start a new trial? Your saved world will be lost.')) return; clearSave(); removeEventListener('beforeunload', g.save); g.save = () => false; g.leaving = true; backToTitle(); location.reload(); return; } create(); });
  el.querySelector('#tAgain')?.addEventListener('click', () => { g.leaving = true; backToTitle(); location.reload(); });
  el.querySelector('#tJoin').onclick = () => party(g).join();
  el.querySelector('#tNotes').onclick = () => notes.open(() => el.querySelector('#tNotes .new')?.remove());
  if (local) { const intros = introsPanel(el); el.querySelector('#tIntros').onclick = () => intros.open(); }
  el.querySelector('#tPrev')?.addEventListener('click', () => {
    if (!confirm(`Go back to your save from ${prevAgo || 'before'}? What you have done since is set aside (a copy is kept in this browser).`)) return;
    if (!restorePrev()) { alert('The previous save could not be restored: the browser\'s storage is full or blocked.'); return; }
    g.save = () => false; g.leaving = true; backToTitle(); location.reload();
  });
  el.querySelector('#tFs').onclick = () => toggleFullscreen((m) => g.hud.toast(m));
  void hasSave;
}
// The loading screen between the title and play: the game's name over a dark ground, a bar and a line of what's
// happening; shown(fn) runs fn once it covers the screen, bar(k) fills it, hide() fades it into the game
function loadingScreen(line) {
  const el = document.createElement('div'); el.id = 'loading';
  el.innerHTML = `<div class="lbox"><div class="sup">The Trial of Zeus</div><h2>Argonisos</h2><div class="meander"></div><div class="load"><i></i></div><p class="tip">${line}</p></div>`;
  document.body.appendChild(el); const bar = el.querySelector('.load i');
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));   // (a frame drawn without it first, so it fades in)
  return {
    shown(fn) { setTimeout(fn, LOADING.fadeIn); },
    bar(k) { bar.style.width = Math.round(Math.max(0, Math.min(1, k)) * 100) + '%'; },
    hide() { el.classList.remove('on'); el.classList.add('out'); setTimeout(() => el.remove(), LOADING.fadeOut); },
  };
}
// (how long it takes to fade in over the title and out into the game, ms: ui.css #loading's transitions)
const LOADING = { fadeIn: 650, fadeOut: 1100 };
const agoText = (ms) => { const m = Math.round(ms / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 60 * 24 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };

// ---- the pause menu (Esc or P): what you can do down the left, large, and beside it the settings in three, Picture, Sound
// and Play, one of them open at a time (the one last looked at)
export function pauseMenu(g) {
  const pm = document.createElement('div'); pm.id = 'pause'; pm.className = 'hidden';
  const item = (id, ic, name, sub = '', cls = '') => `<button class="pitem ${cls}" id="${id}">${glyph(ic)}<b>${name}</b>${sub ? `<small>${sub}</small>` : ''}</button>`;
  const set = (name, sub, control) => `<div class="set"><span>${name}${sub ? `<small>${sub}</small>` : ''}</span>${control}</div>`;
  const onoff = (id, name) => `<button class="onoff" id="${id}" aria-label="${name}"></button>`, seg = (id, list) => `<div class="seg" id="${id}">${list.map(([v, l, t]) => `<button data-v="${v}"${t ? ` title="${t}"` : ''}>${l}</button>`).join('')}</div>`;
  const range = (id, min, max, name) => `<span class="rng"><input type="range" id="${id}" min="${min}" max="${max}" aria-label="${name}"><span class="num" data-of="${id}"></span></span>`;
  const PANES = [['picture', 'Picture', 'eye', `
      ${set('Fullscreen', 'F11. Hold Esc to leave it', onoff('sFs', 'Fullscreen'))}
      ${set('Graphics', '', seg('sGfx', Object.entries(PRESETS).map(([k, q]) => [k, q.name, k === 'ultra' ? ULTRA_NOTE : ''])))}
      <p class="hint gfxNote hidden">${ULTRA_NOTE}</p>
      ${set('Resolution', 'Lower is faster', seg('sRes', RES))}
      ${set('Colour', '', range('sCol', 0, 100, 'Colour'))}
      ${set('Focus blur', 'What you are not looking at goes soft', onoff('sFocus', 'Focus blur'))}
      ${set('Reduce flashing', 'Softer lightning, and still menus', onoff('sCalm', 'Reduce flashing'))}
      ${set('Performance overlay', 'F3', onoff('sPerf', 'Performance overlay'))}`],
    ['sound', 'Sound', 'lyre', `
      ${set('Volume', 'All of it together', range('sVol', 0, 100, 'Volume'))}
      ${set('Effects', '', range('sSfx', 0, 100, 'Effects'))}
      ${set('Ambience', 'Wind, water, birds and beasts', range('sAmb', 0, 100, 'Ambience'))}
      ${set('Music', '', range('sMus', 0, 100, 'Music'))}
      ${set('Subtitles', 'In the intro film', onoff('sSubs', 'Subtitles'))}`],
    ['play', 'Play', 'hands', `
      ${set('Mouse sensitivity', '', range('sSens', 30, 250, 'Mouse sensitivity'))}
      ${set('Camera shake', 'At blows, falling trees and thunder', seg('sShake', SHAKES.map(([v, l]) => [v, l])))}`]];
  pm.innerHTML = `<div class="pnl"><h2>Paused</h2><div class="pbody">
    <nav class="pcol">
      ${item('pResume', 'sprint', 'Resume')}
      ${item('pFriends', 'ship', 'Call Your Friends', ' ', 'call')}
      ${item('pSave', 'tablet', 'Save', 'It also saves itself every minute')}
      ${item('pOwl', 'owl', "The Owl's Counsel", 'What she has told you, to read again')}
      ${item('pLook', 'helmet', 'Appearance')}
      ${item('pMain', 'temple', 'Return to Main Menu')}
      <div class="pmore"><button id="pNotes">Patch notes</button><button id="pNew">New trial</button><button id="pDev">Dev tools</button></div>
    </nav>
    <section class="psets"><div class="tabs" role="tablist">${PANES.map(([k, n, ic]) => `<button role="tab" data-tab="${k}">${glyph(ic)}${n}</button>`).join('')}</div>
      ${PANES.map(([k, , , body]) => `<div class="pane" data-pane="${k}">${body}</div>`).join('')}</section></div></div>`;
  document.body.appendChild(pm); party(g);   // (and the list of who is with you, on the screen from the start)
  const tab = (k) => { pm.querySelectorAll('[data-tab]').forEach((b) => { b.classList.toggle('on', b.dataset.tab === k); b.setAttribute('aria-selected', b.dataset.tab === k); }); pm.querySelectorAll('[data-pane]').forEach((p) => p.classList.toggle('hidden', p.dataset.pane !== k)); };
  pm.querySelector('.tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) { tab(b.dataset.tab); g.sound?.('ui'); } }; tab('picture');
  const RANGES = { sVol: 'volume', sMus: 'music', sSfx: 'sfx', sAmb: 'ambience', sSens: 'sens', sCol: 'colour' }, num = (id) => { pm.querySelector(`[data-of="${id}"]`).textContent = pm.querySelector('#' + id).value + '%'; };
  const sync = () => {
    const flag = (id, on) => { const b = pm.querySelector('#' + id); b.textContent = on ? 'On' : 'Off'; b.setAttribute('aria-pressed', !!on); }, pick = (id, v) => pm.querySelectorAll(`#${id} button`).forEach((b) => b.classList.toggle('on', b.dataset.v === String(v)));
    flag('sFs', isFullscreen()); const tf = document.querySelector('#tFs b'); if (tf) tf.textContent = isFullscreen() ? 'Exit Fullscreen' : 'Fullscreen';
    pick('sGfx', SETTINGS.graphics); pm.querySelector('.gfxNote').classList.toggle('hidden', SETTINGS.graphics !== 'ultra'); pick('sRes', SETTINGS.res); pick('sShake', SETTINGS.shake);
    flag('sCalm', SETTINGS.calmFlash); flag('sFocus', SETTINGS.focusBlur); flag('sSubs', SETTINGS.subtitles); flag('sPerf', SETTINGS.perf);
    for (const [id, k] of Object.entries(RANGES)) { pm.querySelector('#' + id).value = Math.round(SETTINGS[k] * 100); num(id); } fillAll(pm);
  };
  pm.addEventListener('input', (e) => { if (RANGES[e.target.id]) num(e.target.id); });
  // (your crew: who is aboard, or the call to make: party.js)
  const crew = () => { const n = PARTY.players.length, on = PARTY.state === 'on' || PARTY.state === 'lost'; pm.querySelector('#pFriends b').textContent = on ? 'Your Crew' : 'Call Your Friends'; pm.querySelector('#pFriends small').textContent = on ? `${n} of ${PARTY.max} aboard` : `Play together, up to ${PARTY.max} of you`; };
  onParty(crew); crew(); pm.querySelector('#pFriends').onclick = () => { pm.classList.add('hidden'); party(g).invite(() => { if (g.paused) pm.classList.remove('hidden'); }); };
  pm.querySelector('#sFs').onclick = async () => { await toggleFullscreen((m) => g.hud.toast(m)); sync(); };
  // (to or from Ultra, its view distances come only with a reload: settings.js)
  pm.querySelector('#sGfx').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (setGraphics(b.dataset.v)) g.hud.toast(`<b>${PRESETS[b.dataset.v].name}</b>: reload the page (F5) for its view distance. The rest has changed already.`); sync(); };
  pm.querySelector('#sRes').onclick = (e) => { const b = e.target.closest('button'); if (b) { setRes(+b.dataset.v); sync(); } };
  pm.querySelector('#sVol').oninput = (e) => setVol(e.target.value / 100);
  pm.querySelector('#sMus').oninput = (e) => setMusic(e.target.value / 100);
  pm.querySelector('#sSfx').oninput = (e) => setSfx(e.target.value / 100);
  pm.querySelector('#sAmb').oninput = (e) => setAmbience(e.target.value / 100);
  pm.querySelector('#sSens').oninput = (e) => setSens(e.target.value / 100);
  pm.querySelector('#sCol').oninput = (e) => setColour(e.target.value / 100);
  pm.querySelector('#sCalm').onclick = () => { setCalmFlash(!SETTINGS.calmFlash); sync(); };
  pm.querySelector('#sSubs').onclick = () => { setSubtitles(!SETTINGS.subtitles); sync(); };
  pm.querySelector('#sFocus').onclick = () => { setFocusBlur(!SETTINGS.focusBlur); sync(); };
  pm.querySelector('#sPerf').onclick = () => { setPerfOverlay(!SETTINGS.perf); sync(); };
  pm.querySelector('#sShake').onclick = (e) => { const b = e.target.closest('button'); if (b) { setShake(b.dataset.v); sync(); } };
  onFullscreenChange(sync); sync(); applyGraphics();
  pm.querySelector('#pDev').onclick = () => g.devMenu?.open();
  const notes = notesPanel(); pm.querySelector('#pNotes').onclick = () => notes.open();
  // the character creator, here to change the hero's look (Esc in it goes back to the pause menu, the old look kept)
  g.creator = characterCreator(g);
  // (what the Owl has told you, to read again: owl.js counsel)
  pm.querySelector('#pOwl').onclick = () => { pm.classList.add('hidden'); g.owl.counsel(() => pm.classList.remove('hidden')); };
  pm.querySelector('#pLook').onclick = () => { pm.classList.add('hidden'); const back = () => pm.classList.remove('hidden'); g.creator.show({ onDone: back, onBack: back }); };
  g.pause = (on) => {
    if (!on && g.creator.open) { g.creator.close(false); return; } pm.classList.toggle('hidden', !on); if (!on) document.getElementById('devPanel')?.classList.add('hidden'); g.paused = on; input.uiOpen = on; if (on) { unlock(); sync(); g.pausedAt = performance.now(); } else lock(); };
  pm.querySelector('#pResume').onclick = () => g.pause(false);
  pm.querySelector('#pSave').onclick = () => { g.hud.toast(g.save() ? 'Saved' : 'Could not save'); g.pause(false); };
  pm.querySelector('#pNew').onclick = () => { if (!confirm('Start a new trial? Your saved world will be lost.')) return; clearSave(); g.save = () => false; g.leaving = true; backToTitle(); location.reload(); };
  // Back to the title screen: the game saved as it saves every minute (save.js), then the page started again without
  // ?play, so the title comes up over the world as on a first visit, its Continue and New Game as ever. (Taking the world
  // down and building it again in place would mean undoing every system's state: a fresh page is the clean way back.)
  pm.querySelector('#pMain').onclick = () => {
    if (!g.save() && !confirm('The game could not be saved. Return to the main menu anyway? What you have done since it last saved will be lost.')) return;
    g.leaving = true; const u = new URL(location.href); u.searchParams.delete('play'); backToTitle(); location.replace(u.href);
  };
  // Leaving the page mid-game (Ctrl+W, which a page can't stop outside fullscreen, the tab's ×, a reload) asks first,
  // "Leave site?": not on the title screen, not when the game itself goes (g.leaving), nor for the tests and the playtest
  // bot (navigator.webdriver), whose reloads it would hold up. The world saves itself as the page goes either way (game.js)
  addEventListener('beforeunload', (e) => { if (!g.started || g.leaving || navigator.webdriver) return; e.preventDefault(); e.returnValue = true; });   // (returnValue: for the browsers before preventDefault was enough)
  // the browser keeps the Esc press that frees the mouse to itself, so losing the mouse mid-game pauses too
  // (Escape lets go of the mouse before any key is heard, so with a piece in your hands it means that, not the pause menu:
  // it puts the piece down, and a click takes hold of the mouse again)
  input.onUnlock = () => { if (!g.started || g.paused || input.uiOpen || g.player.dead) return; if (g.build?.sel && g.build.hammer && document.hasFocus()) { g.build.stop(); g.pausedAt = performance.now(); return; } g.pause(true); };
  // Fullscreen asks for Esc for itself (Keyboard Lock, settings.js), so a tap pauses and you hold it to leave. Where the
  // browser won't give it (Safari, Firefox), Esc leaves fullscreen and the page never hears it, and with the pack or the
  // map open the mouse is free already: so leaving fullscreen mid-game pauses as well, any panel closed so the menu shows
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement || !g.started || g.paused || g.player.dead || g.owl?.open || g.owl?.reading) return;
    if (g.hud.open) g.hud.toggle(false); if (g.map?.open) g.map.toggle(false); if (g.buildMenu?.open) g.buildMenu.toggle(false);
    g.pause(true);
  });
  // F11 makes the game's own fullscreen, the one Esc can still pause in, rather than the browser's
  addEventListener('keydown', (e) => { if (e.code !== 'F11' || e.repeat) return; e.preventDefault(); toggleFullscreen((m) => g.hud.toast(m)).then(sync); });
}
