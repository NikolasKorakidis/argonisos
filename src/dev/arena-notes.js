// The fight arena's notes (src/dev/arena.js): what the player thought of a fight, typed as it goes, each kept with what
// was being fought, in what gear, how far into the fight and with which of the arena's settings, in this browser, and
// copied out as plain text to paste to us. { id, at, text, vs, gear, armour, skills, into, flags, place }
const KEY = 'argonisos.dev.arenaNotes';
let list = [];
try { list = JSON.parse(localStorage.getItem(KEY) || '[]'); if (!Array.isArray(list)) list = []; } catch { list = []; }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* no storage: the notes live for the visit */ } };
const when = (iso) => { const d = new Date(iso); return `${d.getDate()} ${d.toLocaleString('en-GB', { month: 'short' })} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

export const arenaNotes = {
  KEY,
  all: () => list,
  add(text, ctx = {}) { const n = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: new Date().toISOString(), text: text.trim(), ...ctx }; list.push(n); store(); return n; },
  remove(id) { list = list.filter((n) => n.id !== id); store(); },
  clear() { list = []; store(); },
  // one note's circumstances on a line: what, how far in, in what, with what on
  about: (n) => [n.vs, n.into, n.place].filter(Boolean).join(' · '),
  kit: (n) => [n.gear, n.armour, n.skills !== undefined ? `skills ${n.skills}` : '', ...(n.flags || [])].filter(Boolean).join(' · '),
  // every note, oldest first, ready to paste
  text() {
    if (!list.length) return 'No arena notes yet.';
    let s = `Argonisos arena notes, ${new Date().toISOString().slice(0, 10)} (${list.length})\n`;
    list.forEach((n, i) => { s += `\n${i + 1}. ${when(n.at)} · ${this.about(n)}\n   ${this.kit(n)}\n   ${n.text.replace(/\n/g, '\n   ')}\n`; });
    return s;
  },
};
