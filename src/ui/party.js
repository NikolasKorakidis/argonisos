// Playing together, on the screen: the ship your friends come aboard (ui/argo.js), your code on her sail to tell them; the
// same ship from the title screen, where a friend's code is written; and in play the small list of who is with you and the
// word that somebody has come, gone or fallen. It reads net/party.js and asks through its DOES, and knows nothing else of
// the network. Names, reasons and codes are other people's words: they go in as text, never as markup.
import { PARTY, onParty, DOES } from '../net/party.js';
import { argo, beasts, bench, emblem, STAGE } from './argo.js';
import { glyph } from './icons.js';

const CODE = 6, tidy = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE), dashed = (c) => (c ? `${c.slice(0, 3)}-${c.slice(3)}` : '');
const OWN = '#e8b84a', colourOf = (p) => (typeof p?.colour === 'string' && CSS.supports('color', p.colour) && !/["<>&]/.test(p.colour) ? p.colour : OWN);
const nameOf = (p) => String(p?.name || '').trim().slice(0, 16) || 'A friend', aboard = () => PARTY.state === 'on' || PARTY.state === 'lost';
const plural = (n) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][n] || n;

// put on the clipboard, by the old way where the page isn't allowed the new one (a page not served safely, over a home network)
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* the old way, below */ }
  const t = document.createElement('textarea'), at = document.activeElement; t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* refused */ } t.remove(); at?.focus?.(); return ok;
}

let made = null;
export function party(g) { return (made ||= build(g)); }
function build(g) {
  const el = document.createElement('div'); el.id = 'party'; el.className = 'hidden'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-labelledby', 'ptTitle');
  el.innerHTML = `<div class="pfield"></div><div class="pstage"><div class="pfar">${beasts()}</div>
      <div class="pship"><div class="pdraw"></div><div class="pnames"></div>
        <div class="psail"><small id="ptSays"></small><button id="ptCode" title="Copy the code"></button>
          <label class="pcells hidden">${Array.from({ length: CODE }, (_, i) => `<i data-n="${i}"></i>`).join('')}<input id="ptIn" type="text" inputmode="text" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Your friend's code: six letters and figures"></label></div></div></div>
    <div class="pdark"></div><div class="psea"><i></i></div>
    <header><h2 id="ptTitle"></h2></header><button class="xbtn" id="ptX" aria-label="Back">${glyph('close')}</button>
    <footer><p class="pline" id="ptLine" aria-live="polite"></p>
      <div class="pname"><label for="ptName">Your name</label><input id="ptName" type="text" maxlength="16" placeholder="What they call you" autocomplete="off" spellcheck="false"></div>
      <div class="pacts"><button class="btn big" id="ptMain" data-first></button><button class="btn big ghost" id="ptAlso">Copy the code</button></div>
      <div class="pout"><button class="btn ghost" id="ptLeave">Leave the crew</button><button class="btn ghost" id="ptBack">Back</button></div></footer>`;
  document.body.appendChild(el);
  const $ = (id) => el.querySelector('#' + id), show = (id, on) => $(id).classList.toggle('hidden', !on), ship = el.querySelector('.pship');
  // (let in by a friend's link and still on the title: the ship is theirs, and it is yours to say whether you go: net/room.js waiting)
  const waiting = () => mode === 'join' && aboard() && !!g.net?.waiting;
  const whose = (all, day) => { const who = all.map(nameOf), d = +day > 0 ? `, on day ${Math.floor(+day)}` : ''; return who.length ? `This is the island of ${who.length > 1 ? `${who.slice(0, -1).join(', ')} and ${who[who.length - 1]}` : who[0]}${d}. Do you join them?` : `The island is there${d}, with nobody on it just now. Do you go?`; };
  let mode = 'invite', back = null, found = null, asking = 0, coming = false, going = false, sig = '', shown = new Set(), said = 0;

  const self = () => { const me = PARTY.players.find((p) => p.me); return { me: true, id: me?.id ?? 'me', name: me?.name || PARTY.name || 'You', colour: colourOf(me), look: me?.look || g.player?.hero?.look }; };
  // ---- the picture: drawn anew only when who is aboard has changed; whoever is new to it climbs up over the rail
  function crew() {
    if (waiting()) return PARTY.players.filter((p) => !p.me); if (mode === 'invite' || aboard()) return PARTY.players.length ? PARTY.players : [self()];
    return found?.ok ? found.players : [];
  }
  function draw() {
    const all = crew(), n = Math.max(2, Math.min(8, Math.max(PARTY.max, mode === 'join' && (!aboard() || waiting()) ? 0 : all.length))), seats = Array.from({ length: n }, (_, i) => (all[i] ? { ...all[i], colour: colourOf(all[i]) } : null));
    const now = JSON.stringify(seats.map((p) => p && [p.id, p.colour, p.look, p.name, !!p.me])); if (now === sig) return; sig = now;
    ship.querySelector('.pdraw').innerHTML = argo(seats);
    const names = ship.querySelector('.pnames'); names.textContent = ''; const ids = new Set();
    seats.forEach((p, i) => {
      const { x, per } = bench(i, n); if (!p) return; const key = String(p.id ?? p.name); ids.add(key);
      const b = document.createElement('b'); b.textContent = nameOf(p); b.classList.toggle('me', !!p.me); b.style.cssText = `left:${(x / STAGE[0]) * 100}%;width:calc(${per - 14} * var(--u));font-size:calc(${Math.max(14, Math.min(29, (per - 14) / (nameOf(p).length * 0.78))).toFixed(1)} * var(--u))`; names.appendChild(b);
      if (!shown.has(key)) for (const q of [...ship.querySelectorAll(`[data-seat="${i}"]`), ship.querySelector(`.grapes[data-i="${i}"]`), b]) q?.classList.add('new');
    });
    shown = ids;
  }
  // ---- the words and the buttons, by how things stand
  const line = (t, bad = false) => { const e = $('ptLine'); if (e.textContent !== t) e.textContent = t; e.classList.toggle('bad', bad); };
  const main = (t, on = true) => { const b = $('ptMain'); if (t && (performance.now() > said || t !== 'Copy the link')) b.textContent = t; b.classList.toggle('hidden', !t); b.disabled = !on; };
  function sync() {
    if (el.classList.contains('hidden')) return;
    const s = PARTY.state, ask = waiting(), join = mode === 'join' && (!aboard() || ask), n = PARTY.players.length, up = join || (s === 'on' || s === 'lost'); draw();
    el.dataset.state = s; el.dataset.mode = join ? 'join' : 'invite'; el.classList.toggle('up', up); el.classList.toggle('found', ask || (join && !!found?.ok));
    $('ptTitle').textContent = join ? 'Join a Friend' : aboard() ? 'Your Crew' : 'Call Your Friends';
    ship.querySelector('.pcells').classList.toggle('hidden', !join); show('ptCode', !join && up); show('ptAlso', !join && up); show('ptLeave', !join && up); show('ptBack', join || !up);
    ship.querySelector('#ptSays').textContent = !up ? '' : join ? "The code on your friend's sail" : 'Tell your friends this code';
    if (!join) { const c = dashed(PARTY.code); if ($('ptCode').textContent !== c) $('ptCode').textContent = c; }
    if (document.activeElement !== $('ptName')) $('ptName').value = PARTY.name || (self().name === 'You' ? '' : self().name);
    if (join) {
      if (ask) { if (tidy(field.value) !== PARTY.code) field.value = PARTY.code; cells(); const lost = s === 'lost'; main(going ? 'Climbing aboard…' : 'Come aboard', !going && !lost); line(lost ? 'The wind has dropped. Finding the way back by itself…' : whose(crew(), g.net.day), lost); return; }
      cells(); const c = tidy($('ptIn').value);
      if (s === 'opening' || coming) { main('Climbing aboard…', false); line('Climbing aboard…'); }
      else if (s === 'refused' && !found) { main('Try again', c.length === CODE); line(PARTY.why || 'Nobody could let you in.', true); }
      else if (asking) { main('Come aboard', false); line('Looking for the island…'); }
      else if (found?.ok) { main('Come aboard'); line(whose(found.players, found.day)); }
      else if (found) { main('Try again', c.length === CODE); line(String(found.why || 'No island goes by that code.').slice(0, 160), true); }
      else { main('Come aboard', false); line('Type the code, or paste it. The link your friend sends does it for you.'); }
      return;
    }
    if (s === 'on') { main('Copy the link'); const room = PARTY.max - n; line(n < 2 ? 'Your island is open. Send a friend the link, or read them the code on the sail.' : room > 0 ? `${plural(n)[0].toUpperCase()}${plural(n).slice(1)} aboard, and room for ${plural(room)} more.` : 'Every bench is taken. Row!'); }
    else if (s === 'lost') { main('Copy the link', false); line('The wind has dropped. Finding the way back by itself…', true); }
    else if (s === 'opening') { main('Raising the sail…', false); line('Raising the sail…'); }
    else if (s === 'refused') { main('Try again'); line(PARTY.why || 'The sail would not go up.', true); }
    else { main('Raise the sail'); line('Raise the sail, and your friends can come to your island.'); }
  }
  // ---- the code being written on the sail: one field over the six, so pasting and the arrows are the browser's own
  const field = $('ptIn');
  function cells() { const v = field.value, at = Math.min(CODE - 1, field.selectionStart ?? v.length), on = document.activeElement === field; ship.querySelectorAll('.pcells i').forEach((c, i) => { if (c.textContent !== (v[i] || '')) c.textContent = v[i] || ''; c.classList.toggle('at', on && i === (v.length >= CODE && at >= CODE - 1 ? CODE - 1 : at)); }); }
  async function look() {
    const c = tidy(field.value), mine = ++asking; found = null; if (c.length < CODE) { asking = 0; sync(); return; } sync();
    let r; try { r = await DOES.peek(c); } catch { r = null; }
    if (mine !== asking || el.classList.contains('hidden')) return; asking = 0; found = r && typeof r === 'object' ? { ...r, players: Array.isArray(r.players) ? r.players : [] } : { ok: false, players: [], why: 'The rooms could not be reached. Is your connection up?' }; sync(); if (found.ok) { g.sound?.('ui'); $('ptMain').focus({ focusVisible: false }); }
  }
  field.addEventListener('input', () => { const p = field.value.slice(0, field.selectionStart), v = tidy(field.value), at = tidy(p).length; if (field.value !== v) { field.value = v; field.setSelectionRange(at, at); } look(); });
  for (const e of ['keyup', 'click', 'focus', 'blur', 'select']) field.addEventListener(e, () => { if (mode === 'join') cells(); });

  // ---- up and away
  function open(m) { mode = m; sig = ''; shown = new Set(); said = 0; coming = false; el.classList.remove('hidden', 'out'); sync(); g.sound?.('ui', { open: true }); }
  function close() { if (el.classList.contains('hidden')) return; asking = 0; el.classList.add('hidden'); if (el.contains(document.activeElement)) document.activeElement.blur(); const b = back; back = null; b?.(); }
  // (a link's code is asked about once: turned down, or used, it goes out of the address, or the next reload would ask again)
  const spent = () => { const u = new URL(location.href); if (u.searchParams.has('room')) { u.searchParams.delete('room'); u.searchParams.delete('aboard'); history.replaceState(null, '', u); } };
  // (turned back from a link: the land behind the title is theirs or a new one, not your own, so the page begins again)
  const leave = () => { if (mode === 'join' && !g.started && g.net?.linked) { g.net.turnBack(); return; } if (mode === 'join') spent(); close(); };
  const aboardNow = () => { going = true; sync(); spent(); close(); g.enter({ film: false, line: 'You go aboard, and the island rises from the sea…' }); };
  async function raise() { try { await DOES.open(); } catch { /* the state says so */ } sync(); }
  async function board() {
    const c = tidy(field.value); if (c.length < CODE || coming) return; if (!found?.ok) { look(); return; }
    coming = true; found = { ...found }; sync(); try { await DOES.join(c); } catch { /* the state says so */ }
    coming = false; if (PARTY.state === 'refused') found = null; else if (aboard() || PARTY.state === 'opening') spent(); if (aboard()) close(); else sync();
  }
  const tell = async (b, text, was) => { const ok = await copy(text); said = performance.now() + 1500; b.textContent = ok ? 'Copied' : 'Could not copy it'; setTimeout(() => { if (b.textContent === (ok ? 'Copied' : 'Could not copy it')) b.textContent = was; said = 0; sync(); }, 1500); };
  $('ptMain').onclick = () => { if (waiting()) aboardNow(); else if (mode === 'join' && !aboard()) board(); else if (aboard()) tell($('ptMain'), PARTY.link || dashed(PARTY.code), 'Copy the link'); else raise(); };
  $('ptAlso').onclick = $('ptCode').onclick = () => tell($('ptAlso'), dashed(PARTY.code), 'Copy the code');
  $('ptLeave').onclick = async () => { const n = PARTY.players.length - 1; if (n > 0 && !confirm('Leave your crew and play alone again?')) return; try { await DOES.leave(); } catch { /* the state says so */ } sync(); };
  $('ptBack').onclick = $('ptX').onclick = leave;
  const rename = () => { const v = $('ptName').value.trim().slice(0, 16); if (v && v !== PARTY.name) Promise.resolve(DOES.rename(v)).catch(() => {}); };
  $('ptName').addEventListener('change', rename);
  // (nothing typed here is the game's, and Escape only ever shuts this: the pause menu under it stays)
  addEventListener('keydown', (e) => {
    if (el.classList.contains('hidden') || /^F\d/.test(e.code)) return; e.stopPropagation();
    if (e.code === 'Escape') { if (document.activeElement === $('ptName')) $('ptName').value = PARTY.name; leave(); }
    else if (e.code === 'Enter' && document.activeElement === $('ptName')) $('ptName').blur(); else if (e.code === 'Enter' && document.activeElement === field && !waiting()) board();
  }, true);

  // ---- in play: who is with you, down the left, and the word when that changes
  const list = document.createElement('div'); list.id = 'crew'; list.className = 'hidden'; const rows = new Map(), word = document.createElement('div'); word.id = 'crewWord'; word.setAttribute('aria-live', 'polite');
  const hud = document.getElementById('hud'); hud.append(list, word);
  function say(p, text, cls = '', ms = 5000) { const b = document.createElement('div'); b.className = 'crewBanner ' + cls; if (p) b.innerHTML = emblem(colourOf(p)); const t = document.createElement('span'), n = document.createElement('b'); if (p) { n.textContent = nameOf(p); t.append(n, ' ' + text); } else t.textContent = text; b.append(t); word.append(b); while (word.children.length > 3) word.firstChild.remove(); if (ms) setTimeout(() => { b.classList.add('out'); setTimeout(() => b.remove(), 500); }, ms); return b; }
  let were = new Map(), was = 'off', dropped = null;
  function changed() {
    const now = new Map(PARTY.players.filter((p) => !p.me).map((p) => [p.id, p])), s = PARTY.state;
    if (was === 'on' && s === 'on') { for (const [id, p] of now) if (!were.has(id)) say(p, 'has come aboard'); for (const [id, p] of were) if (!now.has(id)) say(p, 'has gone ashore', 'gone'); }
    if (s === 'lost' && was !== 'lost') { dropped?.remove(); dropped = say(null, 'You have lost sight of your crew. Finding them again…', 'lost', 0); } else if (s !== 'lost' && dropped) { dropped.remove(); dropped = null; if (s === 'on') say(null, 'You are back with your crew'); }
    if (s === 'on' || s === 'off') were = new Map([...now].map(([id, p]) => [id, { ...p }])); was = s;
    for (const [id, r] of rows) if (!now.has(id) || !aboard()) { r.el.remove(); rows.delete(id); }
    if (aboard()) for (const [id, p] of now) {
      let r = rows.get(id); if (!r) { const e = document.createElement('div'); e.className = 'mate'; e.innerHTML = '<i></i><b></b><u><s></s></u><small></small>'; list.append(e); rows.set(id, r = { el: e, last: '' }); }
      const c = colourOf(p); if (r.colour !== c) { r.colour = c; r.el.firstChild.innerHTML = emblem(c); } r.el.querySelector('b').textContent = nameOf(p);
    }
    list.classList.toggle('hidden', !rows.size); list.classList.toggle('lost', s === 'lost'); beat(); if (mode === 'join' && s === 'on' && !waiting()) { if (!el.classList.contains('hidden')) spent(); close(); } else sync();   // (let in: the screen has done its work, and the game comes up)
  }
  // (health and places change without a word said, so they are looked at four times a second, and written only when they differ)
  function beat() {
    if (!rows.size) return; const mine = PARTY.players.find((p) => p.me)?.place;
    for (const p of PARTY.players) {
      const r = rows.get(p.id); if (!r) continue; const k = Math.max(0, Math.min(1, (+p.hp || 0) / (+p.maxHp || 100))), place = String(p.place || '').slice(0, 40), t = p.dead ? 'Fallen' : place && place !== mine ? `Away in ${place}` : '', key = `${Math.round(k * 100)}|${t}`; if (key === r.last) continue; r.last = key;
      r.el.querySelector('s').style.width = (p.dead ? 0 : k * 100) + '%'; r.el.querySelector('small').textContent = t; r.el.classList.toggle('fallen', !!p.dead); r.el.classList.toggle('low', !p.dead && k < 0.3); r.el.classList.toggle('away', !p.dead && !!t);
      if (p.dead && !r.dead && r.known) say(p, 'has fallen', 'fell'); r.dead = !!p.dead; r.known = true;
    }
  }
  onParty(changed); setInterval(beat, 250); changed();

  return {
    // from the pause menu: your island opened as this comes up, if it wasn't (whoever has just left chooses for themselves)
    invite(then) { back = then || null; open('invite'); if (PARTY.state === 'off') raise(); $('ptMain').focus({ focusVisible: false }); },
    join(code) { back = null; found = null; field.value = tidy(code); open('join'); if (waiting()) $('ptMain').focus({ focusVisible: false }); else if (field.value.length === CODE) look(); else field.focus(); },
    // the page opened by a friend's link: straight in if it has been asked already (Come aboard, before the page began again), or
    // the ship, to ask it. A link that leads nowhere says so there
    linked(again) { if (!g.net?.linked) return; mode = 'join'; if (!again && g.net.waiting && g.net.sure) { aboardNow(); return; } this.join(new URLSearchParams(location.search).get('room')); },
    close, get open() { return !el.classList.contains('hidden'); },
  };
}
