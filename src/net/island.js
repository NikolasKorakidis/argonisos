// The island as the players of a room share it. The land is the same for all of them already (world/gen.js), so only what has
// been changed goes over the line: each thing felled, taken, built, dropped or found is a key and a value in the room's store
// (server/room.js), and here each kind of them is a shelf. A few times a second a shelf is looked over against what the room
// was last known to hold, and what differs is sent; what comes from the others is put into the game and noted as known, so it
// isn't sent back. Looked over rather than told of by the code that changes things: nothing in the game needs to know of the
// network to be shared, and nothing can be forgotten.
//   t/<cx,cz,i> a tree, rock or bush gone · st/<x_z> a stump · l/<id> a felled tree's log · pi/, ba/ fruit and tomatoes picked
//   (when) · pk/<id> picked up off the land (the day) · d/<id> dropped · b/<uid> built · gr/<pid>/<n> a grave · tr/<field>/<id>
//   the trial (what is found, offered, killed, searched) · w/time the day and the hour · h/<pid> where one was last, and their
//   bed (net/room.js)
import * as THREE from 'three';
import { SPECIES, STRIDE } from '../world/flora.js';
import { ITEMS } from '../game/items.js';
import { SITES } from '../world/sites.js';
import { SHARED_TRIAL } from '../game/save.js';

const r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000, num = (v) => Number.isFinite(v);
export const KINDS_OF = ['t', 'st', 'l', 'pi', 'ba', 'pk', 'd', 'b', 'gr', 'tr'];
const slotsOf = (list) => (list || []).map((s) => (s && ITEMS[s.id] ? s : null));

// One kind of change. all(fn): every one of them now, as fn(key, value, signature): the signature is what tells one from
// another when the value holds things that run on by themselves (a fire's fuel). put(key, value, was): one from the others,
// into the game; drop(key): one of the others' gone. every: seconds between looks
class Shelf {
  constructor(pre, every, all, put, drop) { this.pre = pre + '/'; this.every = every; this.t = Math.random() * every; this.all = all; this.put = put; this.drop = drop; this.known = new Map(); }
  look(out) {
    const seen = new Set();
    this.all((k, v, sig) => { seen.add(k); const s = sig ?? (typeof v === 'object' ? JSON.stringify(v) : v); if (this.known.get(k) === s) return; this.known.set(k, s); out.push([this.pre + k, v]); });
    if (seen.size !== this.known.size) for (const k of [...this.known.keys()]) if (!seen.has(k)) { this.known.delete(k); out.push([this.pre + k]); }
  }
}

export class Island {
  constructor(g, net) {
    this.g = g; this.net = net; this.shelves = new Map(); this.busy = false; const H = g.harvest, V = g.veg, K = g.pickups, B = g.build, T = g.trial, tag = net.pid.slice(0, 5) + Math.floor(Math.random() * 46656).toString(36);
    K.tag = 'd' + tag + '-'; B.tag = 'pc' + tag + '-'; H.tag = 'log' + tag + '-';   // (ids made here are nobody else's)
    const add = (pre, every, all, put, drop) => this.shelves.set(pre, new Shelf(pre, every, all, put, drop));
    const ids = (k) => k.split(',').map(Number);
    add('t', 0.2, (fn) => { for (const id of V.removed) fn(id, 1); }, (id) => this.gone(...ids(id)), () => {});
    const at = (s) => `${Math.round(s.x * 10)}_${Math.round(s.z * 10)}`;
    add('st', 0.3, (fn) => { for (const s of H.stumps) fn(at(s), { x: r2(s.x), y: r2(s.y), z: r2(s.z), r: r2(s.r), ...(s.sp && { sp: s.sp, v: s.v, s: r2(s.s), a: r2(s.a) }) }, 1); },
      (k, v) => { if (![v.x, v.y, v.z, v.r].every(num) || H.stumps.some((s) => at(s) === k)) return; H.addStump(v.x, v.y, v.z, v.r, num(v.s) && num(v.a) && v.s > 0.2 && v.s < 3 ? v : undefined); const s = H.stumps[H.stumps.length - 1]; s.key = k; },
      (k) => { const s = H.stumps.find((q) => at(q) === k); if (s) H.removeStump(s); });
    add('l', 0.15, (fn) => H.logRows((l, row) => fn(l.id, row(), this.logSig(l))), (id, v) => this.log(id, v), (id) => { const l = H.logs.find((q) => q.id === id); if (l) H.dropLog(l); });
    add('pi', 0.5, (fn) => { for (const [id, d] of H.picked) fn(id, r3(d)); }, (id, v) => { if (num(v)) H.picked.set(id, v); }, (id) => H.picked.delete(id));
    add('ba', 0.5, (fn) => { for (const [id, d] of H.bare) fn(id, r3(d)); }, (id, v) => { if (!num(v)) return; H.bare.set(id, v); V.setBare(...ids(id), true); }, (id) => { if (H.bare.delete(id)) V.setBare(...ids(id), false); });
    add('pk', 0.2, (fn) => { for (const [id, d] of K.taken) fn(id, d); }, (id, v) => { if (num(v)) { K.taken.set(id, v); K.dirty = true; } }, (id) => { K.taken.delete(id); K.dirty = true; });
    add('d', 0.15, (fn) => { for (const d of K.drops) fn(d.id, { item: d.item, n: d.n, x: r2(d.x), y: r2(d.y), z: r2(d.z), rot: r2(d.rot), ...(d.extra ? { extra: d.extra } : {}) }, d.n); },
      (id, v) => { if (!ITEMS[v?.item] || ![v.x, v.y, v.z, v.n].every(num)) return; const old = K.drops.findIndex((d) => d.id === id), d = { id, kind: 'drop', item: v.item, n: v.n, x: v.x, y: v.y, z: v.z, rot: +v.rot || 0, extra: v.extra }; if (old >= 0) K.drops[old] = d; else K.drops.push(d); K.dirty = true; },
      (id) => { const i = K.drops.findIndex((d) => d.id === id); if (i >= 0) { K.drops.splice(i, 1); K.dirty = true; } });
    add('b', 0.15, (fn) => { for (const p of B.placed) fn(p.uid, B.rowOf(p), this.pieceSig(p)); }, null, null);   // (put in and taken away together: pieces)
    add('gr', 0.5, (fn) => { for (const q of g.graves.list) fn(`${q.pid ||= net.pid}/${q.key ||= Math.floor(Math.random() * 1e9).toString(36)}`, { x: r2(q.x), y: r2(q.y), z: r2(q.z), name: q.name || net.name, slots: q.slots }, 1); },
      (k, v) => { const [pid, key] = k.split('/'); if (![v.x, v.y, v.z].every(num) || g.graves.list.some((q) => q.key === key)) return; const slots = (v.slots || []).filter((s) => s && ITEMS[s.id]); if (!slots.length) return; Object.assign(g.graves.make(v.x, v.y, v.z, slots), { pid, key, name: String(v.name || '').slice(0, 16), theirs: pid !== net.pid }); },
      (k) => { const q = g.graves.list.find((x) => x.key === k.split('/')[1]); if (q) g.graves.lift(q); });
    add('tr', 0.25, (fn) => { const st = T.st; for (const f of SHARED_TRIAL.lists) for (const id of st[f] || []) fn(`${f}/${id}`, 1); for (const f of SHARED_TRIAL.maps) for (const [id, v] of Object.entries(st[f] || {})) if (v !== undefined) fn(`${f}/${id}`, v); if (g.S.tier) fn('tier/', g.S.tier); if (st.spoils) fn('spoils/', st.spoils); },
      (k, v) => this.trial(k, v), (k) => { const i = k.indexOf('/'), f = k.slice(0, i), id = k.slice(i + 1); if (f === 'spoils') delete T.st.spoils; else if (SHARED_TRIAL.maps.includes(f) && T.st[f]) delete T.st[f][id]; });
  }
  // (a key whose change may never have arrived: to be sent again)
  forget(key) { const i = key.indexOf('/'); this.shelves.get(key.slice(0, i))?.known.delete(key.slice(i + 1)); }
  // ---- what is sent
  // everything that differs, by the shelves whose turn it is (force: all of them, now)
  look(dt, force) {
    if (this.busy) return []; const out = [];
    for (const s of this.shelves.values()) { if ((s.t -= dt) > 0 && !force) continue; s.t = s.every; s.look(out); }
    return out;
  }
  // the whole of it as it stands, for a room being made
  whole() { for (const s of this.shelves.values()) s.known.clear(); return this.look(0, true); }
  // A log is moved by the one who set it moving; the others see it set off and are told where it came to rest
  // (theirs: not mine to say anything of until they have said where it lies)
  logSig(l) { const s = `${l.asleep ? 1 : 0}|${Math.round(l.hp)}`; return l.theirs ? this.shelves.get('l').known.get(l.id) ?? s : s; }
  // a piece as the others need to hear of it: not of its fire burning down, which every computer reckons for itself (the lead's
  // word on that now and then, by the log)
  pieceSig(p) {
    const s = p.state; let x = `${Math.round(p.hp)}`; if (p.def.door) x += s.open ? 'o' : 'c';
    if (p.def.fire || p.def.torch) { if (s.fuel > (p.fuelWas ?? s.fuel) + 0.01) p.fed = (p.fed || 0) + 1; p.fuelWas = s.fuel; x += `${s.lit ? 1 : 0}${s.doused ? 1 : 0}|${p.fed || 0}|${this.net.lead ? Math.ceil(s.fuel) : p.fuelSaid ?? ''}`; if (this.net.lead) p.fuelSaid = Math.ceil(s.fuel); }
    if (p.def.cook) x += s.cook.map((c) => c.id + (c.t >= c.need ? 1 : 0)).join(); if (p.inv) x += JSON.stringify(p.inv.slots); return x;
  }
  // ---- what comes. entries: [[key, value] | [key]], in the order they were made; whole: all the room holds, so what isn't in
  // it isn't there. What has been changed here and not yet sent is found first and returned, to be sent: it comes after what
  // is being taken, so it is the last word on those keys, and so are those still on their way (flying), and theirs is let go
  take(entries, whole, flying) {
    const out = [], build = [], seen = !whole ? null : new Map([...this.shelves.keys()].map((k) => [k, new Set()])), touched = new Set(); for (const [key] of entries) { const s = typeof key === 'string' && this.shelves.get(key.slice(0, key.indexOf('/'))); if (s) touched.add(s); }
    const list = whole ? [...this.shelves.values()] : [...touched]; for (const s of list) s.look(out); const mine = new Set(out.map(([k]) => k)); this.busy = true;
    try {
      for (const [key, v] of entries) {
        const i = typeof key === 'string' ? key.indexOf('/') : -1; if (i < 0) continue; const s = this.shelves.get(key.slice(0, i)), k = key.slice(i + 1); if (!s) continue; seen?.get(key.slice(0, i)).add(k); if (mine.has(key) || flying?.has(key)) continue;
        if (s.pre === 'b/') { build.push([k, v]); continue; }
        try { if (v === undefined || v === null) { s.known.delete(k); s.drop(k); } else { if (whole && s.known.has(k) && s.known.get(k) === (typeof v === 'object' ? JSON.stringify(v) : v)) continue; s.put(k, v); } } catch (e) { console.warn('from the room:', key, e); }
      }
      if (whole) for (const [pre, keys] of seen) { const s = this.shelves.get(pre), here = []; s.all((k) => here.push(k)); for (const k of here) if (!keys.has(k) && !mine.has(s.pre + k)) { if (pre === 'b') build.push([k]); else { s.known.delete(k); s.drop(k); } } }
      if (build.length) this.pieces(build);
      this.settle(list);
    } finally { this.busy = false; }
    return out;
  }
  // (all that stands now is known to the room: signatures made anew)
  settle(list = this.shelves.values()) { for (const s of list) s.look([]); }
  pieces(list) {
    const B = this.g.build, by = new Map(B.placed.map((p) => [p.uid, p])); let changed = false;
    for (const [uid, v] of list) if (!v) { const p = by.get(uid); if (!p) continue; B.leave(p); by.delete(uid); changed = true; }
    const fresh = []; for (const [uid, v] of list) if (v) {
      if (!B.piece(v.id) || ![v.x, v.y, v.z, v.rot].every(num)) continue; const p = by.get(uid);
      if (!p) { fresh.push({ uid, ...v, state: { ...v.state, ...(v.state?.slots ? { slots: slotsOf(v.state.slots) } : {}) } }); continue; }
      p.hp = +v.hp || p.hp; const st = v.state || {};
      if (p.def.door && !!st.open !== !!p.state.open) { B.setDoor(p, !!st.open); this.g.sound('door', { open: !!st.open, at: p.pos }); }
      if (p.def.fire || p.def.torch) { const lit = !!st.lit; if (lit !== !!p.state.lit) this.g.sound(lit ? 'fireStart' : 'douse', { at: p.pos }); Object.assign(p.state, { lit, doused: !!st.doused, fuel: +st.fuel || 0, rainT: 0 }); p.fuelWas = p.state.fuel; p.fuelSaid = Math.ceil(p.state.fuel); if (p.flame) p.flame.visible = lit; }
      if (p.def.cook) { p.state.cook = (Array.isArray(st.cook) ? st.cook : []).filter((c) => ITEMS[c?.id]?.cook); B.drawCook(p); }
      if (p.inv) { const S = slotsOf(st.slots), n = p.inv.slots.length; p.inv.slots = Array.from({ length: n }, (_, i) => S[i] ?? null); if (B.chest === p) B.drawChest(); }
    }
    if (fresh.length) B.join(fresh); else if (changed) B.settle();
  }
  gone(cx, cz, i) {
    const { veg, colliders, harvest: H } = this.g, id = `${cx},${cz},${i}`; if (veg.removed.has(id)) return;
    veg.remove(cx, cz, i); H.hp.delete(id); const c = this.standing(cx, cz, i); if (c) colliders.removeOne(c);
  }
  // the collider of a tree or rock where you are, or nothing where its cell isn't in
  standing(cx, cz, i) { const it = this.g.veg.near.get(cx + ',' + cz)?.items; if (!it) return null; for (const c of this.g.colliders.near(it[i * STRIDE + 2], it[i * STRIDE + 4], 0.5)) if (c.ref?.cx === cx && c.ref.cz === cz && c.ref.i === i) return c; return null; }
  // another's tree coming down, seen as it falls: it strikes nobody and leaves no log here (its log comes from them)
  felled({ cx, cz, i, x, z }) { const c = this.standing(cx, cz, i); if (!c || this.g.veg.removed.has(`${cx},${cz},${i}`)) return; const f = this.g.harvest.fell(c, SPECIES[c.ref.sp], { x: +x || 0, z: +z || 1 }, { chain: true, theirs: true }); if (f) f.theirs = true; this.g.sound('creak'); }
  log(id, v) {
    const H = this.g.harvest, V = (a) => new THREE.Vector3().fromArray(a); if (!Array.isArray(v?.a) || !Array.isArray(v.b) || ![...v.a, ...v.b, v.R, v.L].every(num)) return; const l = H.logs.find((q) => q.id === id);
    if (!l) { H.addLog({ ...v, a: V(v.a), b: V(v.b), awake: v.moving, id }).theirs = !!v.moving; return; }
    l.hp = v.hp; if (v.moving) { l.theirs = true; return; } l.P[0].fromArray(v.a); l.P[1].fromArray(v.b); H.pose(l); H.rest(l); l.theirs = false;
  }
  trial(k, v) {
    const g = this.g, T = g.trial, st = T.st, i = k.indexOf('/'), f = k.slice(0, i), id = k.slice(i + 1);
    if (f === 'tier') { g.S.tier = Math.max(g.S.tier || 0, +v || 0); g.crafting.discover?.(true); return; }
    if (f === 'spoils') { if (ITEMS[v?.items?.[0]?.[0]] && [v.x, v.y, v.z].every(num) && !(T.boss && !T.boss.far)) st.spoils = v; return; }   // (whoever killed it lays it; if they have gone, the lead: bossend.js lootLights)
    if (SHARED_TRIAL.lists.includes(f)) { if (st[f].includes(id)) return; st[f].push(id); for (const u of g.structures.uses) if (u.id === id) { if (u.kind === 'scrap' || u.kind === 'carving') u.taken = true; if (u.kind === 'loot' && u.lid) u.lid.rotation.x = -1.2; } if (f === 'looted') this.searched = true; else if (this.live && st[f].length < 3) g.hud.toast(`A friend has found a piece: <b>${st[f].length} of 3</b>`); return; }
    if (!SHARED_TRIAL.maps.includes(f)) return; const had = st[f]?.[id]; (st[f] ||= {})[id] = v; if (had) return;
    if (f === 'revealed' && SITES[id]) { g.map.reveal(SITES[id]); if (this.live) g.hud.toast(id === 'labyrinth' ? 'The pieces fit: <b>the Labyrinth</b> is marked on your map' : 'The carvings fit: <b>the Chimera\'s lair</b> is marked on your map'); }
    if (f === 'offered') for (const u of g.structures.uses) if (u.kind === 'offering' && u.boss === id) T.mountHead(u);
    if (f === 'broken' && !T.boss) g.structures.ruin(id, { live: false });
  }
  step() { if (this.searched) { this.searched = false; this.g.loot.sync(); } }
}

// ---- a save's shape from a room's store, and back: how a world is first read as it is entered (game/save.js loadSave)
export function worldOf(room) {
  const w = { time: room.get('w/time') || { day: 1, time: 0.06 }, build: [], harvest: { removed: [], hp: [], picked: [], bare: [], stumps: [], logs: [] }, pickups: { taken: [], drops: [] }, graves: [], trial: {}, tier: 0 };
  for (const f of SHARED_TRIAL.lists) w.trial[f] = []; for (const f of SHARED_TRIAL.maps) w.trial[f] = {};
  for (const [key, v] of room) {
    const i = key.indexOf('/'), pre = key.slice(0, i), k = key.slice(i + 1);
    switch (pre) {
      case 't': w.harvest.removed.push(k); break; case 'st': w.harvest.stumps.push(v); break; case 'l': w.harvest.logs.push({ ...v, id: k, moving: false }); break;
      case 'pi': w.harvest.picked.push([k, v]); break; case 'ba': w.harvest.bare.push([k, v]); break; case 'pk': w.pickups.taken.push([k, v]); break;
      case 'd': if (v) w.pickups.drops.push({ ...v, id: k, kind: 'drop' }); break; case 'b': w.build.push({ uid: k, ...v }); break;
      case 'gr': { const [pid, q] = k.split('/'); w.graves.push({ ...v, pid, key: q }); break; }
      case 'tr': { const j = k.indexOf('/'), f = k.slice(0, j), id = k.slice(j + 1); if (f === 'tier') w.tier = v; else if (f === 'spoils') w.trial.spoils = v; else if (SHARED_TRIAL.lists.includes(f)) w.trial[f].push(id); else if (SHARED_TRIAL.maps.includes(f)) w.trial[f][id] = v; break; }
      default: break;
    }
  }
  return w;
}
