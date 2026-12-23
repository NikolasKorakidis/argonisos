// The Owl, Athena's messenger. She turns up when there's something worth knowing (your first find, the first evening,
// the temple, the house, the clues, the lairs, the bosses, your first death), flies alongside you with a "!" over her
// head until you talk to her (E), tells you what she knows, then flies off until the next time.
import * as THREE from 'three';
import { heightAt, biomeWeights } from '../world/gen.js';
import { SITES } from '../world/sites.js';
import { icon } from '../ui/icons.js';
import { loadGLB } from '../assets.js';
import { pixelate } from '../render/pixel.js';
import { input, lock, unlock, consume } from '../input.js';

const K = (k) => `<span class="kbd">${k}</span>`;
// What she has to say, topic by topic. Each topic is one or more cards.
export const TOPICS = {
  intro: [
    { title: 'The Trial', body: 'You wake on Argonisos because Zeus wills it. This island is your trial: survive it, grow strong on it, and bring down the beasts that rule its lands.<br><br>I am the Owl. I will find you whenever there is something you should know.' },
    { title: 'Everything Teaches', body: `Whatever you pick up shows you what it can become. Fallen branches give you wood; wood and stone make a club, a dagger, a hammer.<br><br>Press ${K('C')} to see what you can make, ${K('Tab')} for your pack, ${K('M')} for your map: it is empty, and fills as you walk. Somewhere out in the meadows stands Zeus's temple: find it.` },
    { title: 'How You Move', body: `${K('WASD')} move · ${K('Shift')} sprint · ${K('Space')} jump · ${K('Ctrl')} sneak<br>${K('LMB')} strike, or hold to draw the bow and let go to loose · ${K('RMB')} block · ${K('RMB')}+${K('Space')} dodge · ${K('Q')} kick (with the hammer, free placement) · ${K('E')} use · ${K('R')} put away or take up what you hold · ${K('1')}–${K('8')} hotbar<br>${K('X')} sit down (by a fire it rests you; ${K('F10')} hides the HUD, ${K('WASD')} stands you up) · ${K('G')} wave · ${K('H')} cheer<br><br>Hunt with care: a beast that hasn't noticed you takes a sneak attack hard.` },
  ],
  fight: [{ title: 'Guard and Roll', body: `You took a blow. Hold ${K('RMB')} with a weapon, a shield or the bow to raise your guard: it soaks the blow for stamina. Raise it <b>just as the blow comes</b> and you parry it: the beast staggers, open to you. The biggest of them don't stagger, and a tower shield can't parry.<br><br>With ${K('RMB')} held, whatever is in your hands (the bow, or nothing at all), ${K('Space')} <b>rolls</b> you clear, the way you are pressing. It costs stamina, and in the heart of the roll nothing touches you.<br><br>Wounds close only on food: without it you heal not at all. Eat what you pick (olives, acorns, tomatoes) from the hotbar, and later cooked meat; every few breaths each food heals you a little, and the more you have eaten the more.` }],
  night: [{ title: 'Night Is Coming', body: `Night and rain make you cold, and the cold slows your healing. High in the hills and on Olympos the night and the rain <b>freeze</b> you, and the heights freeze you always: freezing, you heal not at all and slowly lose health. Warm armour keeps the worst of it off, and a cape of fox fur all of it. Light a <b>campfire</b> (10 stone, 10 wood) and keep it fed with wood; rain drowns a fire that has no roof over it.<br><br>Make a <b>hammer</b> and hold ${K('RMB')} to build. Build a <b>workbench</b> first (its ghost shows the ring of its reach): within twenty metres of it you can raise walls, a roof, a <b>bed</b>. Pieces snap to what you've built; ${K('Q')} places one freely instead, turned finely by the wheel. Sleep in it under a roof and the night passes, and you wake there if you fall.` }],
  house: [{ title: 'The Abandoned House', body: 'Someone lived here before you, and left in a hurry. Search the old chest: <b>rope</b> is precious early on, and you will need it for an axe and for building.<br><br>When it runs out, twist rope from the <b>fiber bushes</b> that grow in the meadows, or make it from <b>leather</b> at a workbench. Leather comes from the animals of the meadows.' }],
  temple: [
    { title: 'The Ancient Temple', body: 'This is Zeus\'s house on Argonisos. <b>Pray at the altar</b> before the steps once a day and he will bless you: more health, more speed, harder blows, for a while. Pray the first time and he will show you where the trial begins.<br><br>Its fire never dies. Warm yourself by it on cold nights.' },
    { title: 'The Offering Stands', body: 'The two stands by the steps wait for heads: the <b>Minotaur\'s</b> and the <b>Chimera\'s</b>. Bring them here and Zeus will give you the beast\'s power and teach you to work stronger things.' },
  ],
  olive: [{ title: 'The Marked Olives', body: 'See the marks cut into this ancient olive? The old ones left them to show the way to the <b>Minotaur\'s Labyrinth</b>.<br><br>Copy the marks with ' + K('E') + '. Each tree points to another; <b>three</b> pieces make the map.' }],
  labyrinth: [{ title: 'The Way Is Clear', body: 'The pieces fit. The <b>Labyrinth</b> is marked on your map and compass. It lies far in the east, beyond the meadows and the green hills, by the sea: <b>Skotos</b>, where nothing grows. Armies went there before you. Find the old road where the hills begin to climb, and follow it over the crags.<br><br>Its walls are a maze under a great stone roof, dark as a tomb inside: <b>bring a torch</b>. Its dead still keep it, and the altar stands at its heart.<br><br>Its altar asks for a tribute: <b>5 deer hides and 10 olives</b>. Deer give hides; olive trees give olives once a day. It is a long way back for what you forget: bring them with you, and food, and a bow or a spear, for the Minotaur shrugs off cuts and blows, but not points.' }],
  labyrinthAltar: [{ title: 'The Altar of the Minotaur', body: 'Lay the tribute here (' + K('E') + ') and he will come. He swings a great axe, charges, and roars hard enough to stun you. One of the Labyrinth\'s dead rises to help him every half minute.<br><br>Wound him to half his strength and he kneels and turns to <b>stone</b>. No blow can hurt him then: his dead come for you, two, then four, then six, and he wakes when the last of them falls. Save your strength for them.<br><br>Eat well before you call him. Run from the arena and he will not follow, but he heals while you are gone, and the fight waits for you. If you fall, the fight is over, but the tribute stays on the altar: you can call him again.' }],
  minotaurDown: [{ title: 'The Minotaur Is Dead', body: 'Well done. His power is in you now. What he leaves lies <b>under the light</b>, where he fell. Take his <b>head</b> to the Ancient Temple and lay it on its stand. Zeus keeps his promises.' }],
  offered1: [{ title: 'The Next Land', body: `Zeus is pleased. Remember the Minotaur's roar: ${K('F')} stuns every enemy around you. And now you can work <b>lightstone</b>: better axes, spears and daggers, the light pelta shield, lightstone arrows, and Cretan armour from deer hides.<br><br>The forest of <b>Yleos</b> is next. Its master is the Chimera.` }],
  yleos: [{ title: 'Yleos', body: '<b>The dark forest.</b> Dryads live here and hunt on sight, and no fire frightens them; only their little dryadlings shy from a campfire. Giants walk among the trees, slow but terrible: one blow can kill you. Eat your best food and wear armour.<br><br>Lightstone lies in these hills. A pickaxe breaks it out of the boulders.' }],
  cave: [{ title: 'The Giants\' Caves', body: 'The Giants carve what they see on the walls of their caves, and they have seen where the <b>Chimera</b> sleeps. Each cave has a guard.<br><br>Take a rubbing of the carving inside. Three of them will show you the way.' }],
  chimera: [{ title: 'The Chimera\'s Shrine', body: 'The carvings fit. The <b>Chimera\'s Shrine</b> is on your map: the far south, past the forest, on a height over the sea, where <b>fire comes out of the bare rock</b> and has never gone out.<br><br>Its altar asks for <b>3 dryad hearts and 10 pomegranates</b>. Some dryads carry a heart; pomegranate trees grow in the meadow groves.' }],
  chimeraAltar: [{ title: 'The Altar of the Chimera', body: 'Lion, goat and serpent in one body. The lion bites and claws what is before it, the serpent guards its back with venom, and when you have hurt it enough <b>the goat wakes, and breathes fire</b>. Stand behind a rock, or get in under it.<br><br>They say one man beat it before you: he put lead in its throat, and its own fire did the rest. <b>Bring a bow.</b>' }],
  chimeraDown: [{ title: 'The Chimera Is Dead', body: 'I did not think anyone could. Its power is in you now. What it leaves lies <b>under the light</b>, where it fell. Take its <b>head</b> to the Ancient Temple.' }],
  offered2: [{ title: 'The Trial So Far', body: `The Chimera's claws are yours (${K('F')}), with the Cretan bow, the lightstone sword and the Corinthian armour.<br><br>Beyond Zeus's storm lies the marsh of <b>Valtos</b>. The storm will not part for you yet: that trial is still to come. Until then, Argonisos is yours.` }],
  death: [{ title: 'You Fell', body: 'Zeus lifted you up again, as he will. Everything you carried lies in your <b>grave</b> where you fell: go back and take it (' + K('E') + '), and for a while you carry more and go quicker to bring it home. Fall again soon and you lose nothing of what you have learned. A bed under a roof decides where you wake.' }],
};
const ORDER = Object.keys(TOPICS);
// What no longer needs saying (tr: the trial's state): an altar's counsel or a lair's tribute once its beast is dead,
// held through a fight and dropped from what she has to tell you (want, watch)
const STALE = { labyrinth: (tr) => tr.down?.minotaur, labyrinthAltar: (tr) => tr.down?.minotaur, chimera: (tr) => tr.down?.chimera, chimeraAltar: (tr) => tr.down?.chimera };

function owlModel() {
  const g = new THREE.Group(), fe = new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.9, flatShading: true }), pale = new THREE.MeshStandardMaterial({ color: 0xe0d0b0, roughness: 0.9, flatShading: true });
  const eye = new THREE.MeshStandardMaterial({ color: 0xffc040, emissive: 0xc88010, emissiveIntensity: 0.8 }), dark = new THREE.MeshBasicMaterial({ color: 0x120a04 });
  const m = (geo, mat, x, y, z, p = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  m(new THREE.IcosahedronGeometry(0.17, 1), fe, 0, 0.22, 0).scale.set(1, 1.3, 0.95); m(new THREE.IcosahedronGeometry(0.12, 1), pale, 0, 0.2, 0.08).scale.set(1, 1.3, 0.6);
  const head = new THREE.Group(); head.position.y = 0.45; g.add(head); m(new THREE.IcosahedronGeometry(0.13, 1), fe, 0, 0, 0, head).scale.set(1.1, 0.95, 1);
  m(new THREE.CircleGeometry(0.1, 12), pale, 0, 0, 0.115, head).scale.set(1.3, 1, 1);
  for (const sx of [-1, 1]) { m(new THREE.SphereGeometry(0.035, 8, 6), eye, sx * 0.05, 0.01, 0.12, head); m(new THREE.SphereGeometry(0.017, 6, 4), dark, sx * 0.05, 0.01, 0.15, head); m(new THREE.ConeGeometry(0.03, 0.07, 4), fe, sx * 0.08, 0.12, 0, head).rotation.z = -sx * 0.3; }
  m(new THREE.ConeGeometry(0.02, 0.05, 4).rotateX(Math.PI / 2 + 0.6), new THREE.MeshStandardMaterial({ color: 0x4a3a28 }), 0, -0.035, 0.14, head);
  const wings = []; for (const sx of [-1, 1]) { const w = new THREE.Group(); w.position.set(sx * 0.14, 0.32, -0.02); g.add(w); m(new THREE.BoxGeometry(0.42, 0.03, 0.2).translate(sx * 0.2, 0, 0), fe, 0, 0, 0, w); wings.push(w); }
  m(new THREE.BoxGeometry(0.12, 0.03, 0.14).translate(0, 0, -0.05), fe, 0, 0.08, -0.14).rotation.x = 0.4;
  // the mark that says she has something to tell you: a stroke of soft gold light over her, tapering to a point, and its dot
  // (light, so smooth: a flat yellow bar with a black edge until 22 Dec, the oldest picture left in the game)
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d'), halo = (cy, rx, ry, k) => { x.save(); x.translate(64, cy); x.scale(rx, ry); const q = x.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(255,176,70,${k})`); q.addColorStop(0.45, `rgba(255,150,50,${k * 0.3})`); q.addColorStop(1, 'rgba(255,140,40,0)'); x.fillStyle = q; x.fillRect(-1, -1, 2, 2); x.restore(); };
  halo(104, 62, 104, 0.5); halo(214, 42, 42, 0.5); x.shadowColor = 'rgba(255,190,90,0.9)'; x.shadowBlur = 12; x.fillStyle = '#ffe9b8';
  x.beginPath(); x.moveTo(64, 184); x.quadraticCurveTo(46, 70, 54, 40); x.quadraticCurveTo(64, 26, 74, 40); x.quadraticCurveTo(82, 70, 64, 184); x.fill(); x.beginPath(); x.arc(64, 214, 9, 0, 7); x.fill();
  const lit = new THREE.CanvasTexture(c); lit.colorSpace = THREE.SRGBColorSpace;
  const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: lit, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending })); mark.scale.set(0.3, 0.6, 1); mark.position.y = 1.0; mark.renderOrder = 10; g.add(mark);
  g.scale.setScalar(1.25);
  const o = { g, head, wings, mark, mixer: null, acts: {}, cur: null };
  // the barn owl from the team's pack (tools/assets) takes the carved one's place once it has loaded: a metre and a bit
  // across the wings, flapping, gliding and hovering with her own clips
  loadGLB('pack/owl').then((gl) => {
    const body = gl.scene; body.updateMatrixWorld(true); const size = new THREE.Box3().setFromObject(body).getSize(new THREE.Vector3()); body.scale.multiplyScalar(1.1 / Math.max(size.x, size.z));
    body.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; m.material.color.multiplyScalar(0.4); m.material.roughness = 0.95; pixelate(m.material, 'fur'); } });   // (her white plumage glows in our light otherwise; her feathers in texels, render/pixel.js)
    for (const c of [...g.children]) if (c !== mark) g.remove(c);
    g.add(body); body.position.y = 0.3; o.wings.length = 0; o.head = new THREE.Object3D();
    o.mixer = new THREE.AnimationMixer(body); for (const c of gl.animations) o.acts[c.name] = o.mixer.clipAction(c);
  }).catch(() => {});
  return o;
}
// her clip for the moment (the carved owl flaps its box wings instead)
function owlPose(o, name, rate, dt) {
  if (!o.mixer) return;
  if (o.cur !== name) { o.acts[name].reset().fadeIn(0.3).play(); o.acts[o.cur]?.fadeOut(0.3); o.cur = name; }
  o.acts[name].timeScale = rate; o.mixer.update(dt);
}

const LEFT = 9;   // (metres from her before she follows)

export class Owl {
  constructor(g) {
    this.g = g; this.st = g.S.owl ||= {}; this.st.done ||= []; this.st.queue ||= [];
    if (this.st.met && !this.st.done.includes('intro')) this.st.done.push('intro');   // older saves
    this.o = owlModel(); this.o.g.visible = false; g.scene.add(this.o.g);
    this.state = 'away'; this.t = 0; this.pos = this.o.g.position; this.vel = new THREE.Vector3(); this.cards = []; this.card = 0; this.checkT = 0;
    const box = document.createElement('div'); box.id = 'owlTalk'; box.className = 'pnl hidden';
    box.innerHTML = `<div class="who">${icon('star')}<span>The Owl</span></div><h3></h3><p></p><div class="foot"><span class="dots"></span><button class="btn" id="owlNext">Next</button></div>`;
    document.body.appendChild(box); this.box = box; box.querySelector('#owlNext').onclick = () => this.next();
    const base = g.onFirstItem; g.onFirstItem = (id) => { base?.(id); this.want('intro'); };
    const bd = g.onDeath; g.onDeath = () => { bd?.(); this.want('death'); };
  }
  // ---- one-time hints (a toast, once ever: st.hints), for small lessons the moment they matter
  // (not in a boss fight: held, so it comes the next time it's earned)
  hint(key) {
    const H = { parry: `Blocked. Raise your guard (${K('RMB')}) <b>just as</b> a blow lands to <b>parry</b> it and stagger the beast.` };
    const h = (this.st.hints ||= []); if (h.includes(key) || !H[key] || this.hushed) return; h.push(key); this.g.hud.toast(H[key]);
  }
  // ---- what she has told you, to read again (the pause menu's Owl's counsel): a list of the topics heard, in the order
  // she tells them, and a topic's cards in her box (closing it goes back to the list, nothing else changes)
  counsel(onClose) {
    let box = document.getElementById('owlCounsel');
    if (!box) { box = document.createElement('div'); box.id = 'owlCounsel'; box.className = 'pnl hidden'; document.body.appendChild(box); }
    const heard = ORDER.filter((t) => this.st.done.includes(t));
    box.innerHTML = `<h2>The Owl's Counsel</h2><div class="pbody">${heard.length ? `<p class="psub">What she has told you</p><div class="clist">${heard.map((t) => `<button class="btn ghost" data-t="${t}">${TOPICS[t][0].title}</button>`).join('')}</div>` : '<p>She has told you nothing yet.</p>'}<div class="btns"><button class="btn" id="counselX">Back</button></div></div>`;
    box.classList.remove('hidden');
    const done = () => { box.classList.add('hidden'); onClose?.(); };
    box.querySelector('#counselX').onclick = done;
    box.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { box.classList.add('hidden'); this.reread(b.dataset.t, () => box.classList.remove('hidden')); }));
  }
  reread(topic, back) {
    this.cards = TOPICS[topic]; this.card = 0; this.talked = []; this.rereading = back; this.box.classList.remove('hidden'); this.draw();
  }
  // (the counsel or one of its topics open: the pause key leaves it be, main.js)
  get reading() { return !!this.rereading || !!document.getElementById('owlCounsel')?.offsetParent; }
  // ---- topics
  want(topic) { if (this.st.done.includes(topic) || this.st.queue.includes(topic) || STALE[topic]?.(this.g.trial?.st || {})) return; this.st.queue.push(topic); this.st.queue.sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)); }
  get hasNews() { return this.st.queue.length > 0; }
  get hushed() { return !!this.g.trial?.fighting; }
  watch() {
    const g = this.g, P = g.player.pos, S = SITES, tr = g.trial?.st || {}, near = (s, r) => s && Math.hypot(s.x - P.x, s.z - P.z) < r;
    if (!this.st.done.includes('intro')) return;                           // nothing else before the first meeting
    const q = this.st.queue; for (let i = q.length - 1; i >= 0; i--) if (STALE[q[i]]?.(tr)) q.splice(i, 1);   // (what a fight made stale)
    if (g.S.time > 0.62 && g.S.time < 0.74) this.want('night');
    if (near(S.house, 30)) this.want('house');
    if (near(S.temple, 60)) this.want('temple');   // (the precinct: the temple stands on its hill with the altar 40 m out, Patch 19)
    if (S.olives.some((o) => near(o, 18)) || tr.scraps?.length) this.want('olive');
    if (tr.revealed?.labyrinth) this.want('labyrinth');
    if (near(S.labyrinth, 32)) this.want('labyrinthAltar');
    if (tr.down?.minotaur) this.want('minotaurDown');
    if (tr.offered?.minotaur) this.want('offered1');
    if (biomeWeights(P.x, P.z).y > 0.75) this.want('yleos');
    if (S.caves.some((c) => near(c, 60)) || tr.carvings?.length) this.want('cave');
    if (tr.revealed?.chimera) this.want('chimera');
    if (near(S.chimera, 34)) this.want('chimeraAltar');
    if (tr.down?.chimera) this.want('chimeraDown');
    if (tr.offered?.chimera) this.want('offered2');
  }
  // ---- talking
  talk() {
    if (!this.hasNews) return;
    this.cards = this.st.queue.flatMap((t) => TOPICS[t]); this.talked = [...this.st.queue]; this.card = 0;
    this.open = true; this.box.classList.remove('hidden'); input.uiOpen = true; unlock(); this.draw(); this.g.sound?.('owl', { at: this.pos });
  }
  next() { this.card++; if (this.card >= this.cards.length) this.close(); else this.draw(); }
  close() {
    if (this.rereading) { const back = this.rereading; this.rereading = null; this.box.classList.add('hidden'); back(); return; }   // (read again from the counsel: back to its list)
    this.open = false; this.box.classList.add('hidden'); input.uiOpen = this.g.hud.open || this.g.map?.open || false; if (!input.uiOpen) lock();
    for (const t of this.talked || []) { if (!this.st.done.includes(t)) this.st.done.push(t); this.st.queue.splice(this.st.queue.indexOf(t), 1); }
    this.st.met = true; this.leave(); this.g.acts?.wave();   // (a wave as she flies off)
  }
  draw() { const c = this.cards[this.card]; this.box.querySelector('h3').textContent = c.title; this.box.querySelector('p').innerHTML = c.body; this.box.querySelector('.dots').innerHTML = this.cards.map((_, i) => `<i class="${i === this.card ? 'on' : ''}"></i>`).join(''); this.box.querySelector('#owlNext').textContent = this.card === this.cards.length - 1 ? 'Farewell' : 'Next'; }
  // near enough to talk to (game.js target: she is easy to aim at, and E finds her with nothing else under the crosshair)
  interactable(pos) { if (this.state !== 'escort' || this.hushed || !this.hasNews || Math.hypot(this.pos.x - pos.x, this.pos.z - pos.z) > 5.5 || Math.abs(this.pos.y - pos.y) > 4) return null; return { label: 'Talk to the Owl', sub: 'She has something to tell you', use: () => this.talk() }; }
  // ---- flying
  arrive() { const P = this.g.player.pos; this.state = 'escort'; this.spot?.set(1e9, 0, 0); this.o.g.visible = true; this.pos.copy(P).add(new THREE.Vector3(25, 22, -15)); this.vel.set(0, 0, 0); this.g.sound?.('owl', { at: this.pos }); this.g.hud.toast('The <b>Owl</b> has something to tell you <span class="kbd">E</span>'); }
  leave() { this.state = 'leave'; this.t = 0; this.from = this.pos.clone(); }
  // She comes down before you, at the height of your eyes, and stays there (the user, 23 Dec: "it's moving with me… it's too
  // difficult to talk to the owl"): beside where you were looking as she came, on open ground, and only when you have gone
  // LEFT metres from it does she choose another place. (Before, she flew at your shoulder, a step out of every reach)
  escortTarget(out) {
    const P = this.g.player, at = this.spot ||= new THREE.Vector3(1e9, 0, 0); if (Math.hypot(at.x - P.pos.x, at.z - P.pos.z) > LEFT) this.settle(at);
    return out.copy(at).setY(at.y + Math.sin(this.t * 1.7) * 0.03);
  }
  settle(at) {
    const g = this.g, P = g.player, cy = g.player.camYaw + Math.PI, y0 = P.pos.y;
    for (const [d, a] of [[2.6, -0.4], [2.6, 0.4], [2.6, -0.9], [2.6, 0.9], [2.2, 0], [2.6, 1.6], [2.6, -1.6], [2.4, 0]]) {
      const x = P.pos.x + Math.sin(cy + a) * d, z = P.pos.z + Math.cos(cy + a) * d, gy = P.groundHere ? P.groundHere(x, z, y0 + 1) : heightAt(x, z); at.set(x, Math.max(gy, y0 - 0.6, -0.2) + 1.15, z);
      if (Math.abs(gy - y0) < 1.4 && !(g.colliders && [...g.colliders.near(x, z, 0.8)].length)) return;
    }
  }
  update(dt) {
    const g = this.g, o = this.o; this.t += dt;
    // (the key that turns or closes a card is hers: taken, so the E that says farewell doesn't also use what's in front
    // of you, nor the Space jump, in the frame the cards go)
    if (this.open && (input.pressed.has('Enter') || input.pressed.has('KeyE') || input.pressed.has('Space'))) { this.next(); consume('Enter', 'KeyE', 'Space'); }
    if (this.open && input.pressed.has('Escape')) { this.close(); consume('Escape'); }
    this.checkT -= dt; if (this.checkT <= 0) { this.checkT = 0.5; this.watch(); }
    // (not in a boss fight, from the summons until its ashes have blown away: trial.js fighting; what she would say waits
    // for it to end, and if she was by you as it began she flies off until then)
    const busy = this.hushed || g.player.dead;
    if (this.state === 'away' && this.hasNews && !busy && !this.open) this.arrive();
    if (this.state === 'escort' && this.hushed && !this.open) this.leave();
    if (this.state === 'escort') {
      // fly alongside, catching up quickly when far behind; flap when moving, glide when keeping pace
      const want = this.escortTarget(new THREE.Vector3()), d = want.clone().sub(this.pos), dist = d.length();
      if (dist > 70) this.pos.copy(want).add(new THREE.Vector3(0, 6, 0));
      const k = Math.min(1, dt * (dist > 8 ? 2.2 : 3.5)); this.vel.lerp(d.multiplyScalar(dist > 8 ? 1.6 : 2.5), k); this.pos.addScaledVector(this.vel, dt);
      const sp = this.vel.length(), face = Math.atan2(this.vel.x, this.vel.z);
      if (sp > 0.4) o.g.rotation.y += Math.atan2(Math.sin(face - o.g.rotation.y), Math.cos(face - o.g.rotation.y)) * Math.min(1, dt * 5);
      else { const P = g.player.pos, look = Math.atan2(P.x - this.pos.x, P.z - this.pos.z); o.g.rotation.y += Math.atan2(Math.sin(look - o.g.rotation.y), Math.cos(look - o.g.rotation.y)) * Math.min(1, dt * 3); }
      const flap = sp > 3 ? 14 : 9; o.wings.forEach((w, i) => (w.rotation.z = Math.sin(this.t * flap) * (sp > 3 ? 0.75 : 0.5) * (i ? -1 : 1)));
      owlPose(o, sp > 3 ? 'Flap' : sp > 0.4 ? 'Glide' : 'Hover', sp > 3 ? 1.2 : 1, dt);
      o.head.rotation.y = Math.sin(this.t * 0.8) * 0.25;
      o.mark.visible = this.hasNews && !this.open; o.mark.position.y = 1.0 + Math.sin(this.t * 3) * 0.06; o.mark.material.opacity = 0.8 + Math.sin(this.t * 2.2) * 0.2;
      if (!this.hasNews && !this.open) this.leave();
    } else if (this.state === 'leave') {
      o.mark.visible = false; const k = Math.min(1, this.t / 3.5); this.pos.copy(this.from).add(new THREE.Vector3(30 * k * k, 26 * k * k, -20 * k * k));
      o.wings.forEach((w, i) => (w.rotation.z = Math.sin(this.t * 13) * 0.7 * (i ? -1 : 1))); owlPose(o, 'Flap', 1.3, dt); o.g.rotation.y = Math.atan2(30, -20);
      if (k >= 1) { this.state = 'away'; o.g.visible = false; }
    }
  }
}
