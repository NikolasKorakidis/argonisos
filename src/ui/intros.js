// The title screen's "Intros": short samples of looks for the intro film, side by side, to watch and choose between. Only
// where the game is served from this computer or the local network (main.js LOCAL): the videos are kept out of git, so
// they are never on the live site. This goes once a look is chosen and the film itself is in.
import { SETTINGS } from './settings.js';
import { setMusicVolume, setAmbienceVolume } from '../audio/sound.js';
import { FILM as FILM_SRC } from './film.js';

const DIR = 'assets/video/intros/';
const SAMPLES = [
  ['vase', 'The Vase', 'Black figures on a turning clay vase by firelight. The lightning cracks it.'],
  ['storm', 'The Storm', 'The same figures as giant shadows against the rain, with Olympos behind.'],
  ['gold', 'Drawn in Gold', 'Lines of golden light draw themselves on the dark.'],
  ['relief', 'The Relief', 'Figures carved in a temple wall. A torch moves their shadows.'],
  ['game', 'In the Game', 'The real Minotaur, hero and storm, filmed in the game.'],
];
// The look chosen was the vase: the film itself, shown before the samples it grew out of
const FILM = SAMPLES.length, ALL = [...SAMPLES, ['film', 'The Film', 'The whole story, from the vase to the storm to the island itself. Two minutes and sixteen seconds.']];

// The panel, built inside the title screen (host); gives what opens it
export function introsPanel(host) {
  const el = document.createElement('div'); el.id = 'intros'; el.className = 'hidden';
  el.innerHTML = `<div class="pnl"><h2>Intros</h2><button class="x" title="Close">×</button><div class="iwrap">
    <button class="icard" data-i="${FILM}"><img src="${DIR}film.jpg" alt=""><b>${ALL[FILM][1]}</b><span>${ALL[FILM][2]}</span></button>
    ${SAMPLES.map(([key, name, line], i) => `<button class="icard" data-i="${i}"><img src="${DIR}${key}.jpg" alt=""><b>${i + 1}. ${name}</b><span>${line}</span></button>`).join('')}
    <button class="icard iall"><b>Play the five samples</b><span>One after another. Any key or click stops them.</span></button></div></div>`;
  host.appendChild(el);
  let stop = null;   // (what ends the sample playing, while one is)
  // plays the samples listed, one after another, over the whole screen with the game's own music and wind hushed
  const play = (list) => {
    stop?.(); document.activeElement?.blur();   // (or the space bar that skips would press the card again as it came up)
    const box = document.createElement('div'); box.id = 'introPlay'; box.innerHTML = '<video playsinline></video><p></p>'; host.appendChild(box);
    const v = box.querySelector('video'), p = box.querySelector('p'); v.volume = SETTINGS.volume; setMusicVolume(0); setAmbienceVolume(0);
    stop = () => { stop = null; v.pause(); v.removeAttribute('src'); v.load(); box.remove(); setMusicVolume(SETTINGS.music); setAmbienceVolume(SETTINGS.ambience); };
    const next = () => { const i = list.shift(); if (i === undefined) { stop?.(); return; } p.textContent = i === FILM ? '' : `${i + 1}. ${ALL[i][1]}`; v.src = i === FILM ? FILM_SRC : `${DIR}${ALL[i][0]}.mp4`; v.play().catch(() => {}); };   // (refused only when stopped before it began)
    v.onended = next; v.onerror = () => { if (stop) p.textContent = 'This video is not on this computer'; }; box.onclick = () => stop?.(); next();
  };
  const close = () => el.classList.add('hidden');
  el.onclick = (e) => { const b = e.target.closest('.icard'); if (b) play(b.dataset.i ? [+b.dataset.i] : SAMPLES.map((_, i) => i)); else if (e.target === el || e.target.closest('.x')) close(); };
  // any key skips the sample playing (but F11, the game's fullscreen, and the browser's own shortcuts); Escape then closes the panel
  addEventListener('keydown', (e) => {
    if (el.classList.contains('hidden') || !el.isConnected || e.code === 'F11' || e.metaKey || e.ctrlKey) return;
    if (stop) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) stop(); } else if (e.code === 'Escape') { e.stopPropagation(); close(); }
  }, true);
  return { open: () => el.classList.remove('hidden') };
}
