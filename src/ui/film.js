// The two studios' logos, every time the game starts, over everything while the world loads behind them (any key or click
// skips them, on to the title); and the intro film, once a new trial has been begun, before you wake by the river (the
// tester, 22 Dec; it played at every start until then): ten seconds in it says [E] to Skip, and only E skips it. The
// title's music and the wind are held meanwhile. The film is made in its own project and shows the packs' models and sounds, so it lives with them
// (assets/video/pack/, git-ignored, carried to the live site by tools/assets/backup.mjs), and the logos beside it; one
// that is missing is passed over, and with none of them the title simply comes up.
import { SETTINGS } from './settings.js';
import { setMusicVolume, setAmbienceVolume } from '../audio/sound.js';
import { MUSIC } from '../audio/music.js';

export const FILM = 'assets/video/pack/intro.mp4', FILM_CALM = 'assets/video/pack/intro-calm.mp4';   // (the calm one, with softer lightning, for Calm Flashes)
// the studios' logos, in the order they're shown (some 8 s each, both fading to black at the end)
export const STUDIOS = ['assets/video/pack/studio-5peaks.mp4', 'assets/video/pack/studio-sleeping-giant-2.mp4'];
// What the narrator says, word by word as he says it, shown in the black under the picture: { cues: [[[word, from, to], …], …] }
// in the film's seconds (the same in both films). It lies beside them, and without it there are simply no subtitles.
const SUBS = 'assets/video/pack/intro-subs.json', NAMES = /^(Olympus|Hera|Hercules|Zeus(['’]s)?|Artemis|Argonisos|Golden|Hind)[.,]?$/, LINGER = 0.9;
// The film and the game's own loading, kept out of each other's way (main.js): while on, the world behind isn't drawn at
// all; ready() says that the long still moment of the loading is due, and it is given the black after the logos (dark), where
// nobody sees it. (It was drawn in full behind the film, and its shaders made in one go: on the user's
// Windows PC the film stood still for 41 seconds, 19 Dec.)
export const FILM_UP = { on: false, dark: false, ready: null };
const HINT = 10;   // (seconds into the film before it says how to skip it)
const SLOW = 12000, TWICE = 400, BACK = 'argonisos.back';   // (one that hasn't begun by then, on a slow line, is given up for the next; and the ms after a skip in which another press is the same one, a double click)

// The game going back to its own title (Return to Main Menu, a new trial, after the picture was lost) starts the page
// again; it marks that here, so the page after it opens on the title: the film is for starting the game, as in Valheim.
export const backToTitle = () => { try { sessionStorage.setItem(BACK, '1'); } catch { /* private mode: the film then */ } };

// plays the logos (at once over, after backToTitle)
export const studioLogos = () => play(STUDIOS, false);
// and the film; ?nofilm leaves both out, for the tests
export const introFilm = () => play([SETTINGS.calmFlash ? FILM_CALM : FILM], true);
// resolves when the last of the reel ends, is skipped or can't be played
function play(reel, film) {
  return new Promise((done) => {
    if (new URLSearchParams(location.search).has('nofilm')) { done(); return; }
    if (!film) try { if (sessionStorage.getItem(BACK)) { sessionStorage.removeItem(BACK); done(); return; } } catch { /* no storage: play it */ }
    const box = document.createElement('div'); box.id = 'film'; box.innerHTML = '<div class="sub"></div><p class="hidden">Press any key</p><div class="skip"><span class="kbd">E</span> to Skip</div>'; document.body.appendChild(box);
    FILM_UP.on = true; const ask = box.querySelector('p'), sub = box.querySelector('.sub'), skip = box.querySelector('.skip'), last = reel.length - 1;
    MUSIC.hold = true; setMusicVolume(0); setAmbienceVolume(0);
    let v = null, next = null, at = -1, over = false, asking = false, late = 0, since = -1e9;
    // (each is a video of its own, the one after it loading while it plays, so nothing waits between them)
    const make = (i) => { const e = document.createElement('video'); e.playsInline = true; e.preload = 'auto'; e.volume = SETTINGS.volume; e.src = reel[i]; e.dataset.i = i; return e; };
    const drop = (e) => { if (!e) return; e.onended = e.onerror = null; e.pause(); e.removeAttribute('src'); e.load(); e.remove(); };
    // the subtitles: the line being said, each word coming up as he says it, the names in gold
    let cues = [], line = null; if (film && SETTINGS.subtitles) fetch(SUBS).then((r) => (r.ok ? r.json() : null)).then((d) => { cues = d?.cues || []; }).catch(() => { /* none */ });
    const say = () => {
      if (over) return; requestAnimationFrame(say); const t = film && v && !v.paused ? v.currentTime : -1; let i = -1; if (t >= HINT) skip.classList.add('on'); if (t >= 0) for (let k = 0; k < cues.length && cues[k][0][1] - 0.15 <= t; k++) i = k;
      const c = i >= 0 && t < cues[i].at(-1)[2] + LINGER ? cues[i] : null;
      if (c !== line) { line = c; sub.classList.toggle('on', !!c); if (c) sub.replaceChildren(...c.flatMap(([w]) => { const e = document.createElement('span'); e.textContent = w; if (NAMES.test(w)) e.className = 'name'; return [e, ' ']; })); }
      if (c) [...sub.children].forEach((e, k) => e.classList.toggle('said', t >= c[k][1] - 0.08));
    };
    // (the black after the logos: the loading's long moment first, if it is due, then the title)
    const end = () => {
      if (over) return; over = true; if (film || !FILM_UP.ready?.()) { close(); return; }
      FILM_UP.dark = true; v.style.visibility = 'hidden'; const t0 = performance.now(), wait = () => { if (FILM_UP.ready() && performance.now() - t0 < 4000) requestAnimationFrame(wait); else close(); }; wait();
    };
    const close = () => {
      FILM_UP.on = FILM_UP.dark = false; sub.classList.remove('on'); clearTimeout(late); removeEventListener('keydown', press, true); removeEventListener('pointerdown', press, true);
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
    // any key or click begins them where the browser wouldn't play sound before one, and skips the logos; the film only E
    // skips. The press goes on to the rest of the game (sound.js opens its sound on it), the film's E apart; F11 and the
    // browser's own shortcuts are left alone.
    const press = (e) => {
      if (e.code === 'F11' || e.code === 'F12' || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return; if (e.code === 'Space') e.preventDefault();
      const t = e.timeStamp; if (t - since < TWICE) return; since = t;   // (when it was pressed, not when the busy loading page got round to it)
      if (asking) { asking = false; ask.classList.add('hidden'); show(at); return; }
      if (!film) end(); else if (e.code === 'KeyE') { e.stopImmediatePropagation(); end(); }
    };
    addEventListener('keydown', press, true); addEventListener('pointerdown', press, true);
    say(); show(0);
  });
}
