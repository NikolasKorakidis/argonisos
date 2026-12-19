// The title screen while the world streams in (Continue / New Game / Patch Notes), and the pause menu on Escape.
import { hasSave, clearSave, SAVE_LOST, prevSave, restorePrev } from '../game/save.js';
import { input, lock, unlock } from '../input.js';
import { PATCHES, notesPanel, notesUnread } from './patchnotes.js';
import { characterCreator } from './creator.js';
import { summitScene } from './summit.js';
import { introsPanel } from './intros.js';
import { backToTitle } from './film.js';
import { SETTINGS, PRESETS, ULTRA_NOTE, RES, applyGraphics, setGraphics, setRes, setVol, setMusic, setSfx, setAmbience, setSens, setCalmFlash, setFocusBlur, setSubtitles, setColour, PIXELS, setPixel, SHAKES, setShake, setPerfOverlay, toggleFullscreen, isFullscreen, onFullscreenChange } from './settings.js';
// which build this is (the commit and date the deploy stamps into index.html), so we can tell what GitHub Pages is serving
const BUILD = document.querySelector('meta[name=build]')?.content || '';

// The title screen is a main menu over the world: the hero sits on a ledge at the top of Olympos, legs over the drop,
// and the camera turns slowly round him while the island streams in (ui/summit.js), the HUD hidden, the menu on the left
// (Continue, New Game, Patch Notes, Fullscreen). Starting goes through a short loading screen (Valheim's way): it fades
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
  const item = (id, name, sub, extra = '') => `<button class="titem" id="${id}"><b>${name}</b>${extra}${sub ? `<small>${sub}</small>` : ''}</button>`;
  el.innerHTML = `<div class="tcover"></div><div class="tside">
      <div class="tlogo"><div class="sup">The Trial of Zeus</div><h1>Argonisos</h1><div class="meander"></div></div>
      <div class="tload"><div class="load"><i></i></div><p class="tip">The island is rising from the sea…</p></div>
      ${g.saveLost ? `<p class="tlost">${SAVE_LOST}</p>` : ''}
      <nav class="tmenu hidden">
        ${g.loaded ? item('tCont', 'Continue', `Day ${g.S.day}${ago ? ` · saved ${ago}` : ''}`) : ''}
        ${item('tNew', g.loaded ? 'New Game' : 'Begin the Trial', g.loaded ? 'Start a new trial (your saved world is lost)' : 'You wake up by a river in Argonisos')}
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
  const tick = () => { if (!el.isConnected) return; const k = Math.min(ready(), scene.ready ? 1 : 0.97); bar.style.width = Math.round(k * 100) + '%'; if (k >= 1) { el.querySelector('.tload').classList.add('hidden'); el.querySelector('.tmenu').classList.remove('hidden'); el.querySelector('.tcover').classList.add('gone'); } else requestAnimationFrame(tick); };
  tick();
  // into the game: the title fades as the loading screen comes up over it; behind that the hero goes back where the game
  // was and the land round him comes in (main.js arrival); then it fades out and the game begins. (The pointer is taken
  // now, while the click still counts as the player's: the browser lets a page take it only then.)
  let going = false;
  const start = () => {
    if (going) return; going = true; lock(); el.classList.add('out'); setTimeout(() => el.remove(), 900);
    const L = loadingScreen(g.loaded ? 'You come down from the mountain…' : 'You wake up by a river in Argonisos…');
    L.shown(() => {
      scene.end(); const arrived = g.arrival(), rouse = g.loaded ? null : g.acts.rouse();   // (a new trial: he wakes in the grass, game/acts.js)
      const wait = () => { const k = Math.min(arrived(), rouse ? rouse() : 1); L.bar(k); if (k < 1) { requestAnimationFrame(wait); return; } document.body.classList.remove('titling'); input.uiOpen = false; g.started = true; L.hide(); };
      wait();
    });
  };
  el.querySelector('#tCont')?.addEventListener('click', start);
  // a new trial: who wakes by the river first (the character creator, the hero on his feet on the summit), then the trial begins
  const create = () => { el.classList.add('hidden'); scene.stand(); g.creator.show({ first: true, onDone: start, onBack: () => { scene.down(); el.classList.remove('hidden'); } }); };
  el.querySelector('#tNew').addEventListener('click', () => { if (g.loaded) { if (!confirm('Start a new trial? Your saved world will be lost.')) return; clearSave(); removeEventListener('beforeunload', g.save); g.save = () => false; g.leaving = true; backToTitle(); location.reload(); return; } create(); });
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

// ---- the pause menu (Esc or P), with the settings
export function pauseMenu(g) {
  const pm = document.createElement('div'); pm.id = 'pause'; pm.className = 'hidden';
  pm.innerHTML = `<div class="pnl"><h2>Paused</h2><div class="pbody">
    <div class="pcol"><button class="btn" id="pResume">Resume</button><button class="btn" id="pSave">Save</button><button class="btn ghost" id="pOwl">The Owl's counsel</button><button class="btn ghost" id="pLook">Appearance</button><button class="btn ghost" id="pNotes">Patch notes</button><button class="btn ghost" id="pDev">Dev tools</button><button class="btn ghost" id="pMain">Return to Main Menu</button><button class="btn ghost" id="pNew">New trial</button></div>
    <p class="psub">Settings</p>
    <div class="set"><span>Fullscreen</span><button class="btn small" id="sFs"></button></div>
    <div class="set"><span>Graphics</span><div class="seg" id="sGfx">${Object.entries(PRESETS).map(([k, q]) => `<button data-v="${k}"${k === 'ultra' ? ` title="${ULTRA_NOTE}"` : ''}>${q.name}</button>`).join('')}</div></div>
    <p class="hint gfxNote hidden">${ULTRA_NOTE}</p>
    <div class="set"><span>Resolution</span><div class="seg" id="sRes">${RES.map(([v, l]) => `<button data-v="${v}">${l}</button>`).join('')}</div></div>
    <div class="set"><span>Focus blur</span><button class="btn small" id="sFocus"></button></div>
    <div class="set"><span>Subtitles <small>(intro film)</small></span><button class="btn small" id="sSubs"></button></div>
    <div class="set"><span>Colour</span><input type="range" id="sCol" min="0" max="100"></div>
    <div class="set"><span>Pixel texture</span><div class="seg" id="sPix">${PIXELS.map(([v, l]) => `<button data-v="${v}">${l}</button>`).join('')}</div></div>
    <div class="set"><span>Volume</span><input type="range" id="sVol" min="0" max="100"></div>
    <div class="set"><span>Effects</span><input type="range" id="sSfx" min="0" max="100"></div>
    <div class="set"><span>Ambience</span><input type="range" id="sAmb" min="0" max="100"></div>
    <div class="set"><span>Music</span><input type="range" id="sMus" min="0" max="100"></div>
    <div class="set"><span>Mouse sensitivity</span><input type="range" id="sSens" min="30" max="250"></div>
    <div class="set"><span>Reduce flashing</span><button class="btn small" id="sCalm"></button></div>
    <div class="set"><span>Camera shake</span><div class="seg" id="sShake">${SHAKES.map(([v, l]) => `<button data-v="${v}">${l}</button>`).join('')}</div></div>
    <div class="set"><span>Performance overlay <small>(F3)</small></span><button class="btn small" id="sPerf"></button></div>
    <p class="hint">Esc or P pauses · F11 for fullscreen, where Esc still pauses: hold it to leave · the world saves itself every minute</p></div></div>`;
  document.body.appendChild(pm);
  const sync = () => {
    pm.querySelector('#sFs').textContent = isFullscreen() ? 'On' : 'Off'; const tf = document.querySelector('#tFs b'); if (tf) tf.textContent = isFullscreen() ? 'Exit Fullscreen' : 'Fullscreen';
    pm.querySelectorAll('#sGfx button').forEach((b) => b.classList.toggle('on', b.dataset.v === SETTINGS.graphics)); pm.querySelector('.gfxNote').classList.toggle('hidden', SETTINGS.graphics !== 'ultra');
    pm.querySelectorAll('#sRes button').forEach((b) => b.classList.toggle('on', +b.dataset.v === SETTINGS.res));
    pm.querySelector('#sCalm').textContent = SETTINGS.calmFlash ? 'On' : 'Off'; pm.querySelector('#sFocus').textContent = SETTINGS.focusBlur ? 'On' : 'Off'; pm.querySelector('#sSubs').textContent = SETTINGS.subtitles ? 'On' : 'Off'; pm.querySelector('#sPerf').textContent = SETTINGS.perf ? 'On' : 'Off'; pm.querySelectorAll('#sShake button').forEach((b) => b.classList.toggle('on', b.dataset.v === SETTINGS.shake));
    pm.querySelector('#sVol').value = Math.round(SETTINGS.volume * 100); pm.querySelector('#sMus').value = Math.round(SETTINGS.music * 100); pm.querySelector('#sSfx').value = Math.round(SETTINGS.sfx * 100); pm.querySelector('#sAmb').value = Math.round(SETTINGS.ambience * 100); pm.querySelector('#sSens').value = Math.round(SETTINGS.sens * 100); pm.querySelector('#sCol').value = Math.round(SETTINGS.colour * 100); pm.querySelectorAll('#sPix button').forEach((b) => b.classList.toggle('on', b.dataset.v === SETTINGS.pixel));
  };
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
  pm.querySelector('#sPix').onclick = (e) => { const b = e.target.closest('button'); if (b) { setPixel(b.dataset.v); sync(); } };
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
  input.onUnlock = () => { if (g.started && !g.paused && !input.uiOpen && !g.player.dead) g.pause(true); };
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
