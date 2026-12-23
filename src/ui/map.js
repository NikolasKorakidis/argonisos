// The world map (M) and the compass. The map is painted once by a worker and uncovered as you travel; places appear
// on it when you find them, or when a clue or the trial reveals them. The compass band at the top shows the bearing
// and the marked places ahead.
import { glyph as icon, iconImg } from './icons.js';   // (the map's marks stay drawn: symbols, not pictures)
import { SITES } from '../world/sites.js';
import { BIOME_NAMES, biomeAt } from '../world/gen.js';
import { input, lock, unlock } from '../input.js';
import { UI } from './scale.js';
import { PRIORITY } from '../world/pool.js';

// (N: the painted map's size, 3 m a pixel, and FOG the explored mask's, so the minimap, 300 m across, isn't a blur)
const EXT = 3200, N = 1024, FOG = 1024, SEEN_R = 70;
const LABEL = { temple: 'Ancient Temple', house: 'Abandoned House', labyrinth: 'The Labyrinth', chimera: "Chimera's Shrine", olive: 'Ancient Olive', cave: 'Giant Cave' };
const ICON = { temple: 'temple', house: 'roof', labyrinth: 'goal', chimera: 'goal', olive: 'olivebranch', cave: 'stone' };

// What you can mark the map with (the tester, 22 Dec): a double click puts down the one chosen, the right button chooses it,
// or over a mark already there changes it or takes it away. Kept with the map (S.map.marks: [kind, x, z] each)
export const MARKS = [['mkPillar', 'Parthenon pillar'], ['mkSword', 'Greek sword'], ['helmet', 'Greek helmet'], ['mkDrop', 'Water'], ['mkBoulder', 'Boulder']];
const MARKS_MAX = 200;

export class WorldMap {
  constructor(g) {
    this.g = g; this.open = false; this.zoom = 1; this.cx = 0; this.cz = 0; this.img = null;
    const st = (g.S.map ||= { known: [] }); this.st = st;
    this.fog = document.createElement('canvas'); this.fog.width = this.fog.height = FOG; this.fctx = this.fog.getContext('2d', { willReadFrequently: true }); this.fctx.fillStyle = '#d4c49a'; this.fctx.fillRect(0, 0, FOG, FOG);   // unexplored: blank parchment (kept in memory, not on the graphics card: the minute's save reads it, and waited there for every frame under way, 155 ms of one)
    this.base = document.createElement('canvas'); this.base.width = this.base.height = N;
    // (painted after the land round you is in, background work: a few seconds of one worker's time)
    g.pool.post({ type: 'mapImage', N, extent: EXT }, PRIORITY.background).then((m) => { const c = this.base.getContext('2d'), id = c.createImageData(N, N); id.data.set(m.data); c.putImageData(id, 0, 0); this.img = true; }, (err) => console.warn('Argonisos: the map\'s picture could not be made', err));   // (the pool already retried it: world/pool.js)
    // panel
    const p = document.createElement('div'); p.id = 'mapPanel'; p.className = 'hidden';
    p.innerHTML = `<div class="pnl"><h2>Argonisos</h2><button class="xbtn" id="mapX">${icon('close')}</button><div class="pbody"><canvas id="mapCanvas"></canvas><div id="mapLegend"></div></div></div>`;
    document.body.appendChild(p); this.panel = p; this.cv = p.querySelector('#mapCanvas');
    p.querySelector('#mapX').onclick = () => this.toggle(false);
    p.querySelector('#mapLegend').onclick = (e) => { const b = e.target.closest('[data-k]'); if (b) { st.mark = +b.dataset.k; this.unpick(); this.draw(); } };   // (which marker a double click puts down)
    addEventListener('resize', () => { if (this.open) { this.fit(); this.draw(); } });
    this.cv.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom = Math.max(1, Math.min(6, this.zoom * (e.deltaY < 0 ? 1.2 : 1 / 1.2))); this.draw(); }, { passive: false });
    let drag = null; this.cv.addEventListener('pointerdown', (e) => e.button === 0 && (drag = { x: e.clientX, y: e.clientY, cx: this.cx, cz: this.cz }));
    addEventListener('pointermove', (e) => { if (!drag) return; const k = EXT / this.zoom / this.cv.clientWidth; this.cx = drag.cx - (e.clientX - drag.x) * k; this.cz = drag.cz - (e.clientY - drag.y) * k; this.draw(); });
    addEventListener('pointerup', () => (drag = null));
    // your own marks
    st.marks ||= []; st.mark ||= 0;
    this.cv.addEventListener('dblclick', (e) => { this.unpick(); const [x, z] = this.under(e); if (this.markAt(x, z) >= 0 || st.marks.length >= MARKS_MAX) return; st.marks.push([st.mark, Math.round(x), Math.round(z)]); g.sound?.('ui', { open: true, kind: 'map' }); this.draw(); });
    this.cv.addEventListener('contextmenu', (e) => { e.preventDefault(); this.pick(e); }); this.cv.addEventListener('pointerdown', (e) => { if (e.button === 0) this.unpick(); });
    // compass
    const mm = document.createElement('div'); mm.id = 'minimap'; mm.innerHTML = '<canvas width="260" height="260"></canvas><div id="biomeLabel"></div>'; document.getElementById('hud').appendChild(mm); this.mini = mm.querySelector('canvas'); this.biomeEl = mm.querySelector('#biomeLabel');
    const c = document.createElement('div'); c.id = 'compass'; c.innerHTML = '<div id="compassStrip"></div><i></i>'; document.getElementById('hud').appendChild(c); this.strip = c.querySelector('#compassStrip');
    this.know(SITES.house);   // the temple is found by exploring
  }
  // where on the island the pointer is, and the mark under it (-1: none)
  under(e) { const r = this.cv.getBoundingClientRect(), k = EXT / this.zoom / r.width; return [this.cx + (e.clientX - r.left - r.width / 2) * k, this.cz + (e.clientY - r.top - r.height / 2) * k]; }
  markAt(x, z) { const near = (18 * UI.k * EXT) / this.zoom / this.cv.clientWidth; let best = -1, bd = near; this.st.marks.forEach(([, mx, mz], i) => { const d = Math.hypot(mx - x, mz - z); if (d < bd) { bd = d; best = i; } }); return best; }
  // the row of marks to choose from, at the pointer
  pick(e) {
    this.unpick(); const st = this.st, i = this.markAt(...this.under(e)), at = i >= 0 ? st.marks[i] : null, el = document.createElement('div'); el.id = 'mapPick';
    el.innerHTML = MARKS.map(([n, t], k) => `<button data-k="${k}" title="${t}"${(at ? at[0] : st.mark) === k ? ' class="on"' : ''}>${icon(n)}</button>`).join('') + (at ? `<button data-k="x" title="Remove this marker">${icon('close')}</button>` : '');
    el.addEventListener('contextmenu', (ev) => ev.preventDefault());
    el.onclick = (ev) => { const k = ev.target.closest('button')?.dataset.k; if (k === undefined) return; if (k === 'x') st.marks.splice(i, 1); else { if (at) at[0] = +k; st.mark = +k; } this.unpick(); this.draw(); };
    document.body.appendChild(el); el.style.left = Math.min(innerWidth - el.offsetWidth - 8, e.clientX + 6) + 'px'; el.style.top = Math.min(innerHeight - el.offsetHeight - 8, e.clientY + 6) + 'px'; this.picker = el;
  }
  unpick() { this.picker?.remove(); this.picker = null; }
  drawMark(c, k, x, y, r) { const im = iconImg(MARKS[k]?.[0] || 'mkPillar'); c.fillStyle = 'rgba(244,230,196,.92)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = '#a8401f'; c.lineWidth = r > 10 ? 2 : 1.5; c.stroke(); if (im.complete) c.drawImage(im, x - r * 0.74, y - r * 0.74, r * 1.48, r * 1.48); }
  know(s) { if (s && !this.st.known.includes(s.x.toFixed(0) + ',' + s.z.toFixed(0))) this.st.known.push(s.x.toFixed(0) + ',' + s.z.toFixed(0)); }
  isKnown(s) { return this.st.known.includes(s.x.toFixed(0) + ',' + s.z.toFixed(0)); }
  reveal(s) { this.know(s); this.uncover(s.x, s.z, 90); }
  uncover(x, z, r) { const k = FOG / EXT, f = this.fctx; f.globalCompositeOperation = 'destination-out'; const g = f.createRadialGradient((x + EXT / 2) * k, (z + EXT / 2) * k, 0, (x + EXT / 2) * k, (z + EXT / 2) * k, r * k); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.7, 'rgba(0,0,0,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)'); f.fillStyle = g; f.beginPath(); f.arc((x + EXT / 2) * k, (z + EXT / 2) * k, r * k, 0, 7); f.fill(); f.globalCompositeOperation = 'source-over'; }
  done(s) { const st = this.g.trial?.st; if (!st) return false; const i = SITES.olives.indexOf(s); if (i >= 0) return st.scraps.includes('olive' + i); const k = SITES.caves.indexOf(s); return k >= 0 && st.carvings.includes('cave' + k); }
  sites() { return [SITES.temple, SITES.house, SITES.labyrinth, SITES.chimera, ...SITES.olives, ...SITES.caves].filter(Boolean); }   // (the abandoned town isn't marked: it's there to be come upon)
  toggle(on = !this.open) { if (on !== this.open) this.g.sound?.('ui', { open: on, kind: 'map' }); this.open = on; this.unpick(); this.panel.classList.toggle('hidden', !on); input.uiOpen = on || this.g.hud.open; if (on) { unlock(); this.cx = this.g.player.pos.x; this.cz = this.g.player.pos.z; this.zoom = 2; this.fit(); this.draw(); } else if (!this.g.hud.open) lock(); }
  // (as large as the window takes with the frame, the title and the legend round it: the picture as fine as the screen, the
  // marks and the names on it drawn at the interface's size: c.scale in draw)
  fit() { const s = Math.floor(Math.min(innerWidth - 80 * UI.k, innerHeight - 196 * UI.k)); this.side = s / UI.k; this.fine = UI.k * Math.min(2, devicePixelRatio || 1); this.cv.width = this.cv.height = Math.round(this.side * this.fine); this.cv.style.width = this.cv.style.height = s + 'px'; }
  draw() {
    if (!this.open) return; const c = this.cv.getContext('2d'), W = this.side, span = EXT / this.zoom, k = W / span, x0 = this.cx - span / 2, z0 = this.cz - span / 2;
    c.setTransform(this.fine, 0, 0, this.fine, 0, 0); c.fillStyle = '#d8c79c'; c.fillRect(0, 0, W, W); c.imageSmoothingEnabled = true;
    const sx = ((x0 + EXT / 2) / EXT) * N, sz = ((z0 + EXT / 2) / EXT) * N, sw = (span / EXT) * N;
    if (this.img) c.drawImage(this.base, sx, sz, sw, sw, 0, 0, W, W);
    // the unexplored: parchment fog
    c.save(); c.globalAlpha = 0.96; c.drawImage(this.fog, (sx / N) * FOG, (sz / N) * FOG, (sw / N) * FOG, (sw / N) * FOG, 0, 0, W, W); c.restore();
    const P = (x, z) => [(x - x0) * k, (z - z0) * k];
    // (a name under a mark, in dark ink with the parchment's own colour round it, so it reads over anything)
    const name = (t, x, y, col = '#2b1c0f') => { c.font = '700 17px Cinzel, serif'; c.textAlign = 'center'; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = 'rgba(244,230,196,.92)'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); };
    const known = this.sites().filter((s) => this.isKnown(s)).map((s) => [s, ...P(s.x, s.z)]);
    for (const [s, px, py] of known) {
      const im = iconImg(ICON[s.kind]), done = this.done(s); c.globalAlpha = done ? 0.55 : 1;
      c.fillStyle = '#e3a06c'; c.beginPath(); c.arc(px, py, 19, 0, 7); c.fill(); c.strokeStyle = '#1d120a'; c.lineWidth = 2.5; c.stroke(); if (im.complete) c.drawImage(im, px - 14, py - 14, 28, 28);
      c.globalAlpha = 1;
    }
    // (their names after all of them, each under its mark, or over it where a neighbour's mark stands in the way)
    for (const [s, px, py] of known) { const done = this.done(s), t = LABEL[s.kind] + (done ? (s.kind === 'olive' ? ' (copied)' : ' (taken)') : ''), taken = (y) => known.some(([o, x2, y2]) => o !== s && Math.abs(x2 - px) < 19 + t.length * 5.5 && Math.abs(y2 - y) < 26); c.globalAlpha = done ? 0.55 : 1; name(t, px, py + (taken(py + 32) && !taken(py - 32) ? -26 : 38)); } c.globalAlpha = 1;
    for (const [k, x, z] of this.st.marks) this.drawMark(c, k, ...P(x, z), 18);
    const gt = this.guideTarget; if (gt) { const [gx, gy] = P(gt.x, gt.z); c.strokeStyle = '#c9973a'; c.lineWidth = 4; c.setLineDash([8, 5]); c.beginPath(); c.arc(gx, gy, 29, 0, 7); c.stroke(); c.setLineDash([]); }
    const b = this.g.S.bed; if (b) { const [px, py] = P(b.x, b.z); this.spawnMark(c, px, py, 1.45); name('Spawn point', px, py + 34, '#7a2614'); }
    const gr = this.g.graves?.list || []; for (const q of gr) { const [px, py] = P(q.x, q.z); this.graveMark(c, px, py, 1.45); name(q.theirs ? `${q.name || 'A friend'}'s grave` : 'Your grave', px, py + 34); }
    for (const o of this.friends()) { const [fx, fy] = P(o.pos.x, o.pos.z); this.friendMark(c, fx, fy, 1.4, o); name(o.name, fx, fy + 32); }
    const pl = this.g.player, [px, py] = P(pl.pos.x, pl.pos.z); c.save(); c.translate(px, py); c.rotate(-pl.yaw + Math.PI); c.scale(1.4, 1.4); c.fillStyle = '#a8401f'; c.strokeStyle = '#fff4dc'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -11); c.lineTo(8, 9); c.lineTo(0, 4); c.lineTo(-8, 9); c.closePath(); c.fill(); c.stroke(); c.restore();
    const html = `<span>${icon('you')} You</span>${b ? `<span>${icon('roof')} Spawn point</span>` : ''}${gr.some((q) => !q.theirs) ? `<span>${icon('bone')} Your grave</span>` : ''}<span class="marks">${MARKS.map(([n, t], k) => `<button data-k="${k}" title="${t}"${this.st.mark === k ? ' class="on"' : ''}>${icon(n)}</button>`).join('')}</span><span class="dim">Double-click to mark a place · right-click to change it · wheel to zoom</span>`;
    if (html !== this.lastL) { this.lastL = html; document.getElementById('mapLegend').innerHTML = html; }
  }
  // the friends with you (net/others.js): an arrow of each one's own colour, the way they face; a ring round one who has fallen
  friends() { const n = this.g.net; return n?.on ? [...n.others.values()].filter((o) => o.here) : []; }
  friendMark(c, x, y, k, o, rim) { c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = o.colour; c.strokeStyle = '#1d120a'; c.lineWidth = 2; c.beginPath(); if (rim || o.dead) c.arc(0, 0, 6, 0, 7); else { c.rotate(-o.yaw + Math.PI); c.moveTo(0, -10); c.lineTo(7.5, 8); c.lineTo(0, 4); c.lineTo(-7.5, 8); c.closePath(); } if (o.dead) { c.globalAlpha = 0.6; } c.fill(); c.stroke(); c.restore(); }
  // your grave (save.js Graves): a dark stone with bones on it, until you've emptied it
  graveMark(c, x, y, k) { const r = 11 * k, im = iconImg('bone'); c.fillStyle = '#3a3430'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = '#f4e6c4'; c.lineWidth = 2; c.stroke(); if (im.complete) { c.save(); c.filter = 'invert(1)'; c.drawImage(im, x - r * 0.75, y - r * 0.75, r * 1.5, r * 1.5); c.restore(); } }
  spawnMark(c, x, y, k) { const r = 11 * k, im = iconImg('roof'); c.fillStyle = '#9a3420'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = '#f4e6c4'; c.lineWidth = 2; c.stroke(); if (im.complete) { c.save(); c.filter = 'invert(1) sepia(0.4)'; c.drawImage(im, x - r * 0.75, y - r * 0.75, r * 1.5, r * 1.5); c.restore(); } }
  // ---- the minimap (bottom right): north up, 300 m across, the same painted map and fog as the big one
  drawMini() {
    const cv = this.mini, c = cv.getContext('2d'), W = 260, fine = UI.k * Math.min(2, devicePixelRatio || 1), P = this.g.player.pos, span = 300, k = W / span, x0 = P.x - span / 2, z0 = P.z - span / 2;
    { const n = Math.round(W * fine); if (cv.width !== n) cv.width = cv.height = n; c.setTransform(fine, 0, 0, fine, 0, 0); }   // (drawn as fine as the screen shows it)
    c.save(); c.clearRect(0, 0, W, W); c.beginPath(); c.arc(W / 2, W / 2, W / 2, 0, 7); c.clip();
    c.fillStyle = '#d4c49a'; c.fillRect(0, 0, W, W); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    const sx = ((x0 + EXT / 2) / EXT) * N, sz = ((z0 + EXT / 2) / EXT) * N, sw = (span / EXT) * N;
    if (this.img) c.drawImage(this.base, sx, sz, sw, sw, 0, 0, W, W);
    c.globalAlpha = 0.96; c.drawImage(this.fog, (sx / N) * FOG, (sz / N) * FOG, (sw / N) * FOG, (sw / N) * FOG, 0, 0, W, W); c.globalAlpha = 1;
    const at = (x, z) => [(x - x0) * k, (z - z0) * k], inside = ([x, y]) => Math.hypot(x - W / 2, y - W / 2) < W / 2 - 11;
    for (const s of this.sites()) { if (!this.isKnown(s)) continue; const q = at(s.x, s.z); if (!inside(q)) continue; const im = iconImg(ICON[s.kind]); c.globalAlpha = this.done(s) ? 0.5 : 1; c.fillStyle = '#e3a06c'; c.beginPath(); c.arc(q[0], q[1], 12, 0, 7); c.fill(); c.strokeStyle = '#1d120a'; c.lineWidth = 1.5; c.stroke(); if (im.complete) c.drawImage(im, q[0] - 9, q[1] - 9, 18, 18); c.globalAlpha = 1; }
    for (const [k, x, z] of this.st.marks) { const q = at(x, z); if (inside(q)) this.drawMark(c, k, q[0], q[1], 12); }
    const gt = this.guideTarget; if (gt) { const q = at(gt.x, gt.z); if (inside(q)) { c.strokeStyle = '#c9973a'; c.lineWidth = 2; c.setLineDash([4, 3]); c.beginPath(); c.arc(q[0], q[1], 11, 0, 7); c.stroke(); c.setLineDash([]); } }
    const rim = (q) => { if (inside(q)) return q; const a = Math.atan2(q[1] - W / 2, q[0] - W / 2); return [W / 2 + Math.cos(a) * (W / 2 - 12), W / 2 + Math.sin(a) * (W / 2 - 12)]; };
    for (const o of this.friends()) { const q = at(o.pos.x, o.pos.z), p = rim(q); this.friendMark(c, p[0], p[1], 1, o, !inside(q)); }   // (one further off, a round mark on the rim)
    for (const q of (this.g.graves?.list || []).filter((q) => !q.theirs)) { const p = rim(at(q.x, q.z)); this.graveMark(c, p[0], p[1], 1); }   // (your grave too, on the rim while it's further off)
    const b = this.g.S.bed; if (b) { let q = at(b.x, b.z); if (!inside(q)) { const a = Math.atan2(q[1] - W / 2, q[0] - W / 2); q = [W / 2 + Math.cos(a) * (W / 2 - 12), W / 2 + Math.sin(a) * (W / 2 - 12)]; } this.spawnMark(c, q[0], q[1], 1); }   // kept on the rim when it's further away
    c.save(); c.translate(W / 2, W / 2); c.rotate(-this.g.player.yaw + Math.PI); c.scale(1.2, 1.2); c.fillStyle = '#a8401f'; c.strokeStyle = '#fff4dc'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -9); c.lineTo(7, 8); c.lineTo(0, 4); c.lineTo(-7, 8); c.closePath(); c.fill(); c.stroke(); c.restore();
    c.restore();
    c.fillStyle = '#211610'; c.font = '700 15px Cinzel, serif'; c.textAlign = 'center'; c.fillText('N', W / 2, 17);
  }
  update(dt) {
    const P = this.g.player.pos; this.t = (this.t || 0) - dt;
    this.mt = (this.mt || 0) - dt; if (this.mt <= 0) { this.mt = 0.125; this.drawMini(); const bn = 'Biome: ' + BIOME_NAMES[biomeAt(P.x, P.z)]; if (bn !== this.lastBiome) { this.lastBiome = bn; this.biomeEl.textContent = bn; } }
    if (this.t <= 0) { this.t = 0.5; this.uncover(P.x, P.z, SEEN_R); for (const s of this.sites()) if (!this.isKnown(s) && Math.hypot(s.x - P.x, s.z - P.z) < (s.kind === 'temple' ? 70 : 45) && (s.kind === 'olive' || s.kind === 'cave' || s.kind === 'house' || s.kind === 'temple')) { this.know(s); this.g.hud.toast(`Found: <b>${LABEL[s.kind]}</b>`); } if (this.open) this.draw(); }
    // compass: 1 px per 0.25°, cardinal points and known places (its width read once a second: read every frame, just
    // after the strip was written, it made the browser lay the page out again each frame, up to a millisecond)
    this.wT = (this.wT || 0) - dt; if (this.wT <= 0 || !this.stripW) { this.wT = 1; this.stripW = this.strip.parentElement.clientWidth || 440; }
    const yaw = this.g.player.camYaw, W = this.stripW, deg = (((yaw * 180) / Math.PI + 180) % 360 + 360) % 360, px = 2.4 * UI.k;
    let html = ''; const put = (bearing, label, cls) => { let d = bearing - deg; d = ((d + 540) % 360) - 180; if (Math.abs(d) > 90) return; html += `<span class="${cls}" style="left:${W / 2 - d * px}px">${label}</span>`; };
    [['N', 180], ['E', 90], ['S', 0], ['W', 270]].forEach(([l, b]) => put(b, l, 'card')); [45, 135, 225, 315].forEach((b) => put(b, '·', 'mid'));
    for (const s of this.sites()) if (this.isKnown(s) && !this.done(s)) { const b = ((Math.atan2(s.x - P.x, s.z - P.z) * 180) / Math.PI + 360) % 360, dist = Math.hypot(s.x - P.x, s.z - P.z); if (dist > 15) put(b, `${icon(ICON[s.kind])}<small>${dist > 999 ? (dist / 1000).toFixed(1) + 'km' : Math.round(dist) + 'm'}</small>`, 'poi'); }
    const sp = this.g.S.bed; if (sp) { const b = ((Math.atan2(sp.x - P.x, sp.z - P.z) * 180) / Math.PI + 360) % 360, dist = Math.hypot(sp.x - P.x, sp.z - P.z); if (dist > 8) put(b, `${icon('roof')}<small>${dist > 999 ? (dist / 1000).toFixed(1) + 'km' : Math.round(dist) + 'm'}</small>`, 'poi spawn'); }
    for (const o of this.friends()) { const b = ((Math.atan2(o.pos.x - P.x, o.pos.z - P.z) * 180) / Math.PI + 360) % 360, dist = Math.hypot(o.pos.x - P.x, o.pos.z - P.z); if (dist > 12) put(b, `<i style="background:${o.colour}"></i><small>${dist > 999 ? (dist / 1000).toFixed(1) + 'km' : Math.round(dist) + 'm'}</small>`, 'poi mate'); }   // (the colour is one of ours, never their word: others.js COLOURS)
    for (const q of (this.g.graves?.list || []).filter((q) => !q.theirs)) { const b = ((Math.atan2(q.x - P.x, q.z - P.z) * 180) / Math.PI + 360) % 360, dist = Math.hypot(q.x - P.x, q.z - P.z); if (dist > 4) put(b, `${icon('bone')}<small>${dist > 999 ? (dist / 1000).toFixed(1) + 'km' : Math.round(dist) + 'm'}</small>`, 'poi grave'); }
    // (and your own marks: one within 15 m is under your feet)
    for (const [k, x, z] of this.st.marks) { const b = ((Math.atan2(x - P.x, z - P.z) * 180) / Math.PI + 360) % 360, dist = Math.hypot(x - P.x, z - P.z); if (dist > 15) put(b, `${icon(MARKS[k]?.[0] || 'mkPillar')}<small>${dist > 999 ? (dist / 1000).toFixed(1) + 'km' : Math.round(dist) + 'm'}</small>`, 'poi mark'); }
    const gt = this.guideTarget; if (gt) { const b = ((Math.atan2(gt.x - P.x, gt.z - P.z) * 180) / Math.PI + 360) % 360, dist = Math.hypot(gt.x - P.x, gt.z - P.z); if (dist > 6) put(b, `${icon('goal')}<small>${dist > 999 ? (dist / 1000).toFixed(1) + 'km' : Math.round(dist) + 'm'}</small>`, 'poi guide'); }
    if (html !== this.lastC) { this.lastC = html; this.strip.innerHTML = html; }
  }
  toJSON() { return { known: this.st.known, fog: this.fog.toDataURL() }; }
}
