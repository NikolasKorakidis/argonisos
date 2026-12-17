// The intro film, every time the game starts, before the title (Valheim's way: the user, 16 Dec): over everything while
// the world loads behind it, the title's music and the wind held until it is over. Any key or click skips it. The film is
// made in its own project and shows the packs' models and sounds, so it lives with them (assets/video/pack/, git-ignored,
// carried to the live site by tools/assets/backup.mjs); where it is missing the title simply comes up.
import { SETTINGS } from './settings.js';
import { setMusicVolume, setAmbienceVolume } from '../audio/sound.js';
import { MUSIC } from '../audio/music.js';

export const FILM = 'assets/video/pack/intro.mp4', FILM_CALM = 'assets/video/pack/intro-calm.mp4';   // (the calm one, with softer lightning, for Calm Flashes)
const SLOW = 12000, BACK = 'argonisos.back';   // (a film that hasn't begun by then, on a slow line, is given up for the title)

// The game going back to its own title (Return to Main Menu, a new trial, after the picture was lost) starts the page
// again; it marks that here, so the page after it opens on the title: the film is for starting the game, as in Valheim.
export const backToTitle = () => { try { sessionStorage.setItem(BACK, '1'); } catch { /* private mode: the film then */ } };

// plays the film; resolves when it ends, is skipped or can't be played (or at once, after backToTitle)
export function introFilm() {
  return new Promise((done) => {
    try { if (sessionStorage.getItem(BACK)) { sessionStorage.removeItem(BACK); done(); return; } } catch { /* no storage: play it */ }
    const box = document.createElement('div'); box.id = 'film'; box.innerHTML = '<video playsinline preload="auto"></video><p class="hidden">Press any key</p>'; document.body.appendChild(box);
    const v = box.querySelector('video'), ask = box.querySelector('p'); v.volume = SETTINGS.volume; v.src = SETTINGS.calmFlash ? FILM_CALM : FILM;
    MUSIC.hold = true; setMusicVolume(0); setAmbienceVolume(0);
    let over = false, asking = false; const late = setTimeout(() => { if (!asking && v.paused) end(); }, SLOW);
    const end = () => {
      if (over) return; over = true; clearTimeout(late); removeEventListener('keydown', press, true); removeEventListener('pointerdown', press, true);
      v.pause(); v.removeAttribute('src'); v.load(); box.classList.add('out'); setTimeout(() => box.remove(), 700);
      MUSIC.hold = false; setMusicVolume(SETTINGS.music); setAmbienceVolume(SETTINGS.ambience); done();
    };
    // any key or click: begins it where the browser wouldn't play sound before one, else ends it. The press goes on to the
    // rest of the game (sound.js opens its sound on it); F11 and the browser's own shortcuts are left alone.
    const press = (e) => {
      if (e.code === 'F11' || e.code === 'F12' || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return; if (e.code === 'Space') e.preventDefault();
      if (asking) { asking = false; ask.classList.add('hidden'); v.play().catch(end); return; } end();
    };
    addEventListener('keydown', press, true); addEventListener('pointerdown', press, true);
    v.onended = end; v.onerror = end;
    // (a browser that allows no sound before the first key or click refuses play(): then the first press begins it)
    v.play().catch((e) => { if (over) return; if (e.name === 'NotAllowedError') { asking = true; clearTimeout(late); ask.classList.remove('hidden'); } else end(); });
  });
}
