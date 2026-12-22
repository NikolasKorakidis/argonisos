// The first steps, said one at a time at the side of the screen (the tester, 22 Dec, their list as it stands): from the first
// crafted hammer to the Temple of Zeus, and then nothing more. A step once done stays done (S.quest, saved with the game); a
// game from before there were any has them behind it. The dev tools' guided gameplay (guide.js) takes its place while on.
import { SITES } from '../world/sites.js';
import { icon } from '../ui/icons.js';

const K = (k) => `<span class="kbd">${k}</span>`, LAST = 16, DONE_FOR = 1.3;   // (seconds the last line stays, and a step done stands ticked before the next)
const steps = (g) => {
  const seen = (id) => g.inv.seen.has(id), n = (id) => g.inv.count(id), of = (id, k) => () => `<b>${Math.min(k, n(id))} / ${k}</b>`;
  return [
    { t: `Press ${K('C')} to open the Crafting Menu`, done: () => g.hud.open || seen('hammer') },
    { t: 'Craft a Wooden Hammer', h: () => (n('wood') < 4 ? `It takes 4 wood: pick up fallen branches with ${K('E')}. <b>${n('wood')} / 4</b>` : `You have the wood: ${K('C')}, then Craft`), done: () => seen('hammer') },
    { t: 'Equip the Wooden Hammer', h: 'Press its number on the hotbar, or right-click it in your pack', done: () => g.equippedTool('build') },
    { t: `Press ${K('RMB')} to open the Building Menu`, h: 'With the hammer in your hand', done: () => g.buildMenu.open },
    { t: 'Gather 10 Stone', h: of('stone', 10), done: () => n('stone') >= 10 },
    { t: 'Gather 10 Wood', h: of('wood', 10), done: () => n('wood') >= 10 },
    { t: 'Craft 5 Ropes', h: () => `<b>${Math.min(5, n('rope'))} / 5</b> · 3 fiber make 2: gather fiber bushes with ${K('E')}`, done: () => n('rope') >= 5 },
    { t: 'Find the Temple of Zeus', h: 'White marble on a rise, out in the meadows', done: () => g.map.isKnown(SITES.temple) },
    { t: 'Explore and enjoy the game!' },
  ];
};
export class Quest {
  constructor(g) {
    this.g = g; this.steps = steps(g); this.st = (g.S.quest ||= { i: 0 }); this.t = 0; this.left = LAST;
    const el = document.createElement('div'); el.id = 'quest'; el.className = 'hidden'; document.getElementById('hud').appendChild(el); this.el = el;
  }
  get over() { return this.st.i >= this.steps.length; }
  finish() { this.st.i = this.steps.length; }
  update(dt) {
    const g = this.g, S = this.steps, st = this.st, show = !this.over && !g.guide.on && !g.S.arena && !g.S.olympos && !g.acts.cine;
    if (show !== this.shown) { this.shown = show; this.el.classList.toggle('hidden', !show); }
    if (!show) return; if (st.i === S.length - 1 && (this.left -= dt) <= 0) { this.finish(); return; }
    this.t -= dt; const s = S[st.i], did = s.done?.();   // (the two menus are asked every frame: one opened and shut at once still counts)
    if (did) { st.i++; this.t = DONE_FOR; g.sound?.('chime'); if (!this.el.classList.contains('did')) this.el.querySelector('h4')?.insertAdjacentHTML('afterbegin', '<i>✓</i> '); this.el.classList.add('did'); this.last = null; } if (this.t > 0) return; this.t = 0.3; this.el.classList.remove('did');
    const q = S[st.i], html = `<div class="gh">${icon('goal')}<span>First steps</span><em>${Math.min(st.i + 1, S.length - 1)} / ${S.length - 1}</em></div><h4>${q.t}</h4>${q.h ? `<p>${typeof q.h === 'function' ? q.h() : q.h}</p>` : ''}`;
    if (html !== this.last) { this.last = html; this.el.innerHTML = html; }
  }
}
