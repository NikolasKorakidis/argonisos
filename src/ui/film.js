// What plays every time the game starts, before the title (Valheim's way: the user, 16 Dec): the two studios' logos, then
// the intro film, over everything while the world loads behind them, the title's music and the wind held until it is all
// over. Any key or click skips: during the logos both of them, on to the film; during the film, on to the title (the user,
// 19 Dec). The film is made in its own project and shows the packs' models and sounds, so it lives with them
// (assets/video/pack/, git-ignored, carried to the live site by tools/assets/backup.mjs), and the logos beside it; one
// that is missing is passed over, and with none of them the title simply comes up.
import { SETTINGS } from './settings.js';
import { setMusicVolume, setAmbienceVolume } from '../audio/sound.js';
import { MUSIC } from '../audio/music.js';

export const FILM = 'assets/video/pack/intro.mp4', FILM_CALM = 'assets/video/pack/intro-calm.mp4';   // (the calm one, with softer lightning, for Calm Flashes)
// the studios' logos, in the order they're shown (some 8 s each, both fading to black at the end)
export const STUDIOS = ['assets/video/pack/studio-5peaks.mp4', 'assets/video/pack/studio-sleeping-giant.mp4'];
const SLOW = 12000, TWICE = 400, BACK = 'argonisos.back';   // (one that hasn't begun by then, on a slow line, is given up for the next; and the ms after a skip in which another press is the same one, a double click)

// The game going back to its own title (Return to Main Menu, a new trial, after the picture was lost) starts the page
// again; it marks that here, so the page after it opens on the title: the film is for starting the game, as in Valheim.
export const backToTitle = () => { try { sessionStorage.setItem(BACK, '1'); } catch { /* private mode: the film then */ } };

// plays them; resolves when the film ends, is skipped or can't be played (or at once, after backToTitle)
export function introFilm() {
  return new Promise((done) => {
    try { if (sessionStorage.getItem(BACK)) { sessionStorage.removeItem(BACK); done(); return; } } catch { /* no storage: play it */ }
    const box = document.createElement('div'); box.id = 'film'; box.innerHTML = '<p class="hidden">Press any key</p>'; document.body.appendChild(box);
    const ask = box.querySelector('p'), reel = [...STUDIOS, SETTINGS.calmFlash ? FILM_CALM : FILM], last = reel.length - 1;
    MUSIC.hold = true; setMusicVolume(0); setAmbienceVolume(0);
    let v = null, next = null, at = -1, over = false, asking = false, late = 0, since = -1e9;
    // (each is a video of its own, the one after it loading while it plays, so nothing waits between them)
    const make = (i) => { const e = document.createElement('video'); e.playsInline = true; e.preload = 'auto'; e.volume = SETTINGS.volume; e.src = reel[i]; e.dataset.i = i; return e; };
    const drop = (e) => { if (!e) return; e.onended = e.onerror = null; e.pause(); e.removeAttribute('src'); e.load(); e.remove(); };
    const end = () => {
      if (over) return; over = true; clearTimeout(late); removeEventListener('keydown', press, true); removeEventListener('pointerdown', press, true);
      v.onended = v.onerror = null; v.pause(); box.classList.add('out'); setTimeout(() => { drop(v); box.remove(); }, 700);   // (its last picture stays as it all fades out into the title)
      MUSIC.hold = false; setMusicVolume(SETTINGS.music); setAmbienceVolume(SETTINGS.ambience); done();
    };
    // the one at i, or the title after the last of them
    const show = (i) => {
      if (over) return; clearTimeout(late); if (i > last) { end(); return; }
      const was = v; at = i; if (next && +next.dataset.i !== i) { drop(next); next = null; }
      v = next || make(i); next = null; box.insertBefore(v, ask); drop(was);
      const me = v, on = () => { if (v === me) show(i + 1); }; me.onended = me.onerror = on; if (me.error) { on(); return; }   // (failed already as it loaded ahead)
      late = setTimeout(() => { if (!asking && me.paused) on(); }, SLOW);
      // (a browser that allows no sound before the first key or click refuses play(): then the first press begins it)
      me.play().then(() => { if (v === me && i < last && !next) next = make(i + 1); }).catch((e) => { if (over || v !== me) return; if (e.name === 'NotAllowedError') { asking = true; clearTimeout(late); ask.classList.remove('hidden'); } else on(); });
    };
    // any key or click: begins them where the browser wouldn't play sound before one; else, during the logos, on to the
    // film, and during the film, on to the title. The press goes on to the rest of the game (sound.js opens its sound on
    // it); F11 and the browser's own shortcuts are left alone.
    const press = (e) => {
      if (e.code === 'F11' || e.code === 'F12' || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return; if (e.code === 'Space') e.preventDefault();
      const t = e.timeStamp; if (t - since < TWICE) return; since = t;   // (when it was pressed, not when the busy loading page got round to it)
      if (asking) { asking = false; ask.classList.add('hidden'); show(at); return; }
      if (at < last) show(last); else end();
    };
    addEventListener('keydown', press, true); addEventListener('pointerdown', press, true);
    show(0);
  });
}
