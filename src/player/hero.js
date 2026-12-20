// The hero: the Mixamo-rigged character and its clips. A base layer plays on an AnimationMixer: standing (breathing, the
// guard with a shield, crouched), walking, running and sprinting, backing up and strafing (by the way the legs go against
// the way the hero faces), sneaking, swimming and falling, every cycle kept in step and played at the rate the ground
// goes by. One-shots (jump, strikes, draw / sheathe, the bow, the block, hits, and any action: hero.action) are sampled
// straight from their tracks and blended over it: whole body when standing, upper body only while moving.
import * as THREE from 'three';
import { FootIK, soleOf } from './footik.js';
import { Grace } from './grace.js';
import { Cape, CAPE_MODEL } from './cape.js';
import { Spear, BLOWS, pointing } from './spear.js';
import { heroMaterial, restLook, KIND } from './hero-look.js';
import { loadFBX, loadGLB, loadPack, loadTex } from '../assets.js';
import { clamp, lerp, smooth, angDiff } from '../util/math.js';
import { HEIGHT, BODY_REF } from './speeds.js';

const ss = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const UPPER = /Spine|Neck|Head|Shoulder|Arm|Hand/, UPV = new THREE.Vector3(0, 1, 0);
// The bodies to choose from (the character creator, ui/creator.js): Synty's plain man and woman in their underwear, fitted
// onto the Mixamo rig (tools/assets/fbx-page.mjs refit: same bones, same clips), each this tall (speeds.js HEIGHT); the tint takes the
// palette's glare off in our light
// (brows: the man's own are one heavy band that reads as dark glasses: newBrows lays a pair of our own in its place; the
// woman's are a pair already, but as thick as a man's: thinBrows thins them. hair: the style a body starts with when it's
// chosen in the creator and the hair worn isn't one of its own)
export const BODIES = { man: { file: 'hero', height: HEIGHT.man, tint: 0xb4aeb4, name: 'Man', brows: 'new', hair: 'curls' }, woman: { file: 'heroWoman', height: HEIGHT.woman, tint: 0xb4aeb4, name: 'Woman', brows: 'thin', hair: 'f1' } };

// ---- The hero's look, chosen in the character creator and kept with the saved game. Hair, beards and wreaths are
// Synty's (Ancient Empire and Generic: pack/heroLooks, each a part of its own, fitted on the head like the helmets);
// colours are the body's palette recoloured where it shows skin, hair, brows, eyes and cloth (lookMaterial)
// [id, name, colour]: the colour each takes, in sRGB. Muted, earthy (Valheim's way: the reviewer, 23 Nov): skins a little
// greyer, hair dyes nearer natural, clothes the colours of wool, linen and plant dyes, each still unlike its neighbours
export const SKINS = [['pale', 'Pale', 0xf0d6c4], ['fair', 'Fair', 0xe8c6ae], ['olive', 'Olive', 0xcca886], ['tan', 'Sun-browned', 0xb88c6c], ['bronze', 'Bronze', 0x9a7054], ['brown', 'Brown', 0x7a5640], ['dark', 'Dark', 0x5a3e2e], ['deep', 'Deep', 0x3e2a20]];
export const HAIR_COLOURS = [['black', 'Black', 0x1c1916], ['darkBrown', 'Dark brown', 0x2f241d], ['brown', 'Brown', 0x4c3f30], ['chestnut', 'Chestnut', 0x5e3c2a], ['auburn', 'Auburn', 0x703a26], ['copper', 'Copper', 0x8e5634], ['darkBlond', 'Dark blond', 0x846e4a], ['blond', 'Blond', 0xb49e72], ['grey', 'Grey', 0x8a8781], ['white', 'White', 0xd0ccc2]];
export const EYES = [['brown', 'Brown', 0x2a1a10], ['dark', 'Dark', 0x100c0a], ['hazel', 'Hazel', 0x3a2c14], ['green', 'Green', 0x263828], ['blue', 'Blue', 0x26344a], ['grey', 'Grey', 0x32373b]];   // (dark: the eye is a flat little panel, a bright one reads as paint)
export const CLOTHS = [['linen', 'Linen', 0xb0a68e], ['white', 'White', 0xcfc9ba], ['saffron', 'Saffron', 0xb88a3e], ['madder', 'Madder red', 0x8a3c2c], ['purple', 'Tyrian purple', 0x5e2e46], ['indigo', 'Indigo', 0x36425e], ['olive', 'Olive', 0x62643e], ['umber', 'Umber', 0x6a5038]];
// [id, name, part(s)] (the parts in pack/heroLooks; 'hair' is the Greek warriors' curls, from pack/heroArmour), and whom
// it suits first ('m' / 'f': the creator lists those first for the body chosen, and Randomise picks among them). The packs
// have no more women's hair of its own (the other packs' women wear theirs as part of the body), so the Patch 26 styles
// are the Generic pack's bun and ponytail over other heads of hair, and the fringe over the hair gathered up
const G = (n) => 'SM_Gen_Chr_Attach_' + n, AE = (n) => 'SM_Chr_Hair_' + n;
export const HAIRS = [['none', 'Shaven', null, 'mf'], ['curls', 'Warrior\'s curls', 'hair', 'm'],
  ['m1', 'Cropped', AE('Male_01'), 'm'], ['m2', 'Short', AE('Male_02'), 'm'], ['m4', 'Swept up', AE('Male_04'), 'm'], ['m6', 'Thick crop', AE('Male_06'), 'm'],
  ['m5', 'Shaggy', AE('Male_05'), 'm'], ['m3', 'Tied back', AE('Male_03'), 'mf'], ['m7', 'Balding', AE('Male_07'), 'm'],
  ['g9', 'Slicked back', G('Hair_09'), 'm'], ['g9b', 'Close crop', G('Hair_09_alt'), 'm'], ['g10', 'Brush cut', G('Hair_10'), 'm'], ['g11', 'Neat', G('Hair_11'), 'mf'], ['g6', 'Fringe', G('Hair_06'), 'mf'],
  ['f3', 'Bob', AE('Female_03'), 'f'], ['f1', 'Long waves', AE('Female_01'), 'f'], ['f6', 'Long curls', AE('Female_06'), 'f'], ['f2', 'Gathered up', AE('Female_02'), 'f'], ['f4', 'Bound up', AE('Female_04'), 'f'],
  ['f5', 'Banded', AE('Female_05'), 'f'], ['g5', 'Ribboned', G('Hair_05'), 'f'], ['bun', 'Bun', [G('Hair_09'), G('Bun_01')], 'f'], ['tail', 'Ponytail', [G('Hair_09'), G('Ponytail_01')], 'f'],
  ['hightail', 'High ponytail', [AE('Female_02'), G('Ponytail_01')], 'f'], ['fgather', 'Fringe, gathered up', [G('Hair_06'), AE('Female_02')], 'f'], ['ftail', 'Fringe and ponytail', [G('Hair_06'), G('Ponytail_01')], 'f'],
  ['fbun', 'Fringe and bun', [G('Hair_06'), G('Bun_01')], 'f'], ['wavestied', 'Waves, tied up', [AE('Female_01'), G('Ponytail_01')], 'f'], ['curlstied', 'Curls, tied up', [AE('Female_03'), G('Ponytail_01')], 'f'],
  ['bandbun', 'Banded bun', [AE('Female_05'), G('Bun_01')], 'f'],
  ['g1', 'Long and loose', G('Hair_01'), 'f'], ['g1b', 'Long, parted', G('Hair_01_alt'), 'f'], ['g2', 'Flowing', G('Hair_02'), 'f'], ['g3', 'Long and straight', G('Hair_03'), 'f'],
  ['g4', 'Long and thick', G('Hair_04'), 'f'], ['g7', 'Locks', G('Hair_07'), 'f'], ['g8', 'Wild curls', G('Hair_08'), 'f']];
export const BEARDS = [['none', 'None', null], ['full', 'Full beard', AE('Beard_01')], ['short', 'Short beard', AE('Beard_03')], ['philosopher', 'Philosopher\'s', AE('Beard_04')],
  ['long', 'Long beard', G('Beard_01')], ['trim', 'Trimmed', G('Beard_02')], ['moustache', 'Moustache', G('Moustache_01')], ['whiskers', 'Long whiskers', AE('Beard_02')], ['chops', 'Side whiskers', G('Chops_01')]];
export const WREATHS = [['none', 'None', null], ['laurel', 'Laurel wreath', 'SM_Chr_Attach_Crown_Leaf_01'], ['golden', 'Golden wreath', 'SM_Chr_Attach_Crown_Leaf_02']];
// what can be chosen, in the order the creator shows it
const LOOK_OPTIONS = { skin: SKINS, hair: HAIRS, hairColour: HAIR_COLOURS, beard: BEARDS, eyes: EYES, cloth: CLOTHS, wreath: WREATHS };
// the look before anything is chosen (and for ?play and the tests): the hero as he has always been
const LOOK0 = { body: 'man', skin: 'fair', hair: 'curls', hairColour: 'brown', beard: 'none', eyes: 'brown', cloth: 'linen', wreath: 'none' };
// a look made whole: unknown or missing choices fall back to the first look's (older saves had only a body)
export function normLook(l) {
  const o = { ...LOOK0 }; if (!l) return o;
  if (BODIES[l.body]) o.body = l.body;
  for (const [k, list] of Object.entries(LOOK_OPTIONS)) if (list.some((x) => x[0] === l[k])) o[k] = l[k];
  return o;
}
// A random look for a body: its own hair styles mostly, a beard on half the men, eyes and skin from anywhere
export function randomLook(body = Math.random() < 0.5 ? 'man' : 'woman') {
  const pick = (a) => a[Math.floor(Math.random() * a.length)][0], sex = body === 'man' ? 'm' : 'f';
  const hairs = HAIRS.filter((h) => h[0] !== 'none' && h[3].includes(sex));
  return { body, skin: pick(SKINS), hair: Math.random() < 0.08 ? 'none' : pick(hairs), hairColour: pick(HAIR_COLOURS.slice(0, 8)), beard: body === 'man' && Math.random() < 0.55 ? pick(BEARDS.slice(1)) : 'none',
    eyes: pick(EYES), cloth: pick(CLOTHS), wreath: Math.random() < 0.15 ? pick(WREATHS.slice(1)) : 'none' };
}
const LOOK_PARTS = new Set([...HAIRS, ...BEARDS, ...WREATHS].flatMap((x) => [].concat(x[2] || [])));
const colourOf = (list, id) => (list.find((x) => x[0] === id) || list[0])[2];
const lin = (hex) => new THREE.Color(hex);   // (three keeps colours linear: the palette's are compared there)
// The palette's cells (in the refit model's UVs: u across, v up from the bottom of Synty's Generic_01_A), as Synty's own
// SkinMask / HairMask place them, and the colours they hold, which the chosen ones replace
const BASE = { skin: lin(0xffcbad), hair: lin(0x4f402c), cloth: lin(0xc6c2be), curls: lin(0x3e2616) };   // (curls: the Greek warriors' hair, in their own palette)
// The armour's material (painted: hero-look.js). Its bare arms and legs (the Greek warriors' palette has its skin in two
// columns) take the chosen skin; its gold and bronze, told by their colour, are metal (painted highlights and bevels, not
// polished plastic: the reviews of 20 and 23 Nov); its dark warm browns are leather straps, the rest is cloth
function armourMaterial(map, U) {
  return heroMaterial({ map, color: 0xc4c4c4, key: U ? 'heroArmourSkin' : 'heroArmourMetal', U: U ? { uSkin: U.uSkin } : {}, pars: U ? 'uniform vec3 uSkin;' : '', sort: `
    ${U ? `if (q.x > 0.505 && q.x < 0.575 && q.y < 0.125) { diffuseColor.rgb *= uSkin; hKind = ${KIND.skin}; } else` : ''}
    if (hMetal(diffuseColor.rgb) > 0.5) { hKind = ${KIND.metal}; hBronze = hBronzeK(diffuseColor.rgb); }
    else { hKind = hLeather(diffuseColor.rgb) > 0.5 ? ${KIND.leather} : ${KIND.cloth}; diffuseColor.rgb = hMute(diffuseColor.rgb, 0.75); }` });
}
// The bare pieces worn over the body (shells: the Corinthian set) were made on the Greek warriors' slimmer body, and a
// low-poly shell over a low-poly body lets the body's corners through its faces. Two passes, in the rest pose, once per
// body: the piece's points that lie less than GAP clear of the body's nearest face are moved out to GAP; then the body's
// points that lie under one of the piece's faces (straight under it, facing the same way) but less than GAP below it are
// drawn in to GAP below, by at most DEEP, as a morph target of the body's that show() turns on while the piece is worn.
// (Only facing points count: the inside of an arm is not pushed off the corslet's side.) Distances go by the body's height.
const facesOf = (m, out) => {
  const g = m.geometry, n = g.attributes.position.count, at = []; for (let i = 0; i < n; i++) at.push(m.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(m.matrix));
  const I = g.index ? g.index.array : [...Array(n).keys()]; for (let i = 0; i < I.length; i += 3) out.push(new THREE.Triangle(at[I[i]], at[I[i + 1]], at[I[i + 2]])); return at;
};
function overBody(shells, body) {
  if (!shells.length || !body.length) return;
  const box = new THREE.Box3(), skin = [], pts = new Map(); for (const m of body) { const at = facesOf(m, skin); pts.set(m, at); for (const p of at) box.expandByPoint(p); }
  const H = box.max.y - box.min.y, GAP = H * 0.006, DEEP = H * 0.03, C = H * 0.04, cell = (a) => Math.floor(a / C);
  const gridOf = (tris) => { const g = new Map(), c = new THREE.Vector3(); for (const t of tris) { t.getMidpoint(c); const k = `${cell(c.x)},${cell(c.y)},${cell(c.z)}`; (g.get(k) || g.set(k, []).get(k)).push(t); } return g; };
  // the face of grid nearest v, facing the way of nrm (if given): { t, p (the nearest point on it), n (its normal), d (v's height over it) }
  const nearest = (grid, v, nrm) => {
    let best = Infinity, out = null; const p = new THREE.Vector3(), n = new THREE.Vector3(), x = cell(v.x), y = cell(v.y), z = cell(v.z);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const t of grid.get(`${x + a},${y + b},${z + c}`) || []) {
      t.closestPointToPoint(v, p); const d2 = p.distanceToSquared(v); if (d2 >= best) continue; t.getNormal(n); if (nrm && n.dot(nrm) < 0.4) continue;
      best = d2; out = { t, p: p.clone(), n: n.clone(), d: v.clone().sub(p).dot(n) };
    }
    return out;
  };
  const skinGrid = gridOf(skin), v = new THREE.Vector3(), nm = new THREE.Vector3(), q = new THREE.Vector3();
  for (const m of shells) {
    const P = m.geometry.attributes.position, N = m.geometry.attributes.normal, inv = new THREE.Matrix3().setFromMatrix4(m.matrix).invert(), rot = new THREE.Matrix3().setFromMatrix4(m.matrix);
    for (let i = 0; i < P.count; i++) {
      m.getVertexPosition(i, v).applyMatrix4(m.matrix); const f = nearest(skinGrid, v, nm.fromBufferAttribute(N, i).applyMatrix3(rot).normalize()); if (!f || f.d >= GAP) continue;
      q.copy(f.n).multiplyScalar(GAP - f.d).applyMatrix3(inv); P.setXYZ(i, P.getX(i) + q.x, P.getY(i) + q.y, P.getZ(i) + q.z);
    }
    P.needsUpdate = true; m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere();
    const shell = []; facesOf(m, shell); const shellGrid = gridOf(shell);
    for (const b of body) {
      const at = pts.get(b), N2 = b.geometry.attributes.normal, d = new Float32Array(at.length * 3), inv2 = new THREE.Matrix3().setFromMatrix4(b.matrix).invert(), rot2 = new THREE.Matrix3().setFromMatrix4(b.matrix); let moved = 0;
      at.forEach((x, i) => {
        const f = nearest(shellGrid, x, nm.fromBufferAttribute(N2, i).applyMatrix3(rot2).normalize()); if (!f || f.d <= -GAP) return;
        if (f.p.distanceTo(x) > Math.abs(f.d) + 1e-3 * H) return;   // (not straight under the face: past the piece's edge)
        q.copy(f.n).multiplyScalar(-Math.min(DEEP, f.d + GAP)).applyMatrix3(inv2); q.toArray(d, i * 3); moved++;
      });
      if (!moved) continue;
      const g = b.geometry; g.morphTargetsRelative = true; (g.morphAttributes.position ||= []).push(new THREE.Float32BufferAttribute(d, 3));
      (b.userData.under ||= []).push(m.name);
    }
  }
  for (const b of body) if (b.userData.under) { b.updateMorphTargets(); b.morphTargetInfluences.fill(0); }
}
// The man's brows. The model draws them as one heavy band laid straight across the face, its lower edge down over the
// tops of the eyes: from any way off, band and eyes read as a pair of dark glasses, and the band has too few points to be
// reshaped. So it's folded away (its points drawn together into nothing) and a pair of our own is laid on the face: each
// arched, thicker at the inner end, parted over the nose and clear of the eye below, a strip set just off the skin (found
// by a ray onto the head along its forward axis), on the band's bone and in its cell of the palette (coloured as brows).
// In the head's own units (centimetres, the eyes from 187.9 to 190.7 up and 3.1 to 6.1 out from the middle):
// inner and outer ends out from the middle, the lower edge at the ends, how much higher it rises in the arch, the
// thickness at the inner and outer ends, how far off the skin, how many quads along
const isBrow = (u, v) => v < 0.0156 && u > 0.0938 && u < 0.125;
const BROW = { inner: 1.9, outer: 7.3, low: 191.5, arch: 0.6, thick: [1.4, 0.55], off: 0.2, n: 8 };
function newBrows(head, mat) {
  const g = head.geometry, P = g.attributes.position, UV = g.attributes.uv, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, band = new Set();
  for (let i = 0; i < P.count; i++) if (isBrow(UV.getX(i), UV.getY(i))) band.add(i);
  if (!band.size || !SI) return null;
  const i0 = band.values().next().value, idx = g.index ? g.index.array : Array.from({ length: P.count }, (_, i) => i);
  // the skin straight in front of the band's place: the frontmost of the head's own triangles a ray along -z meets there
  const ray = new THREE.Ray(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), hit = new THREE.Vector3(), tris = [];
  for (let t = 0; t < idx.length; t += 3) if (!band.has(idx[t]) && !band.has(idx[t + 1]) && !band.has(idx[t + 2])) tris.push(idx[t], idx[t + 1], idx[t + 2]);
  const skin = (x, y) => {
    ray.set(a.set(x, y, 60), b.set(0, 0, -1)); let best = null;
    for (let t = 0; t < tris.length; t += 3) {
      a.fromBufferAttribute(P, tris[t]); b.fromBufferAttribute(P, tris[t + 1]); c.fromBufferAttribute(P, tris[t + 2]);
      if (Math.max(a.y, b.y, c.y) < y || Math.min(a.y, b.y, c.y) > y || !ray.intersectTriangle(a, b, c, false, hit) || (best && hit.z <= best.p.z)) continue;
      best = { p: hit.clone(), n: new THREE.Triangle(a, b, c).getNormal(new THREE.Vector3()) }; if (best.n.z < 0) best.n.negate();
    }
    return best && best.p.addScaledVector(best.n, BROW.off) && best;
  };
  const pos = [], nor = [], index = [];
  for (const s of [-1, 1]) {
    const base = pos.length / 3;
    for (let j = 0; j <= BROW.n; j++) {
      const u = j / BROW.n, x = s * (BROW.inner + (BROW.outer - BROW.inner) * u), low = BROW.low + BROW.arch * Math.sin(Math.PI * Math.pow(u, 0.75)), th = BROW.thick[0] + (BROW.thick[1] - BROW.thick[0]) * u * u;
      for (const y of [low, low + th]) { const q = skin(x, y) || { p: new THREE.Vector3(x, y, 0), n: new THREE.Vector3(0, 0, 1) }; pos.push(q.p.x, q.p.y, q.p.z); nor.push(q.n.x, q.n.y, q.n.z); }
      // (each quad turned to face out of the face: the two sides run opposite ways along x)
      if (j) { const [b0, t0, b1, t1] = [base + (j - 1) * 2, base + (j - 1) * 2 + 1, base + j * 2, base + j * 2 + 1]; index.push(...(s > 0 ? [b0, b1, t0, t0, b1, t1] : [b0, t0, b1, t0, t1, b1])); }
    }
  }
  // the old band folded into one point inside the head
  for (const i of band) P.setXYZ(i, 0, BROW.low, 0);
  P.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere();
  const n = pos.length / 3, geo = new THREE.BufferGeometry(), rep = (src, k) => new THREE.BufferAttribute(new src.array.constructor(n * k).map((_, i) => src.array[i0 * k + (i % k)]), k, src.normalized);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [UV.getX(i0), UV.getY(i0)]).flat(), 2));
  geo.setAttribute('skinIndex', rep(SI, 4)); geo.setAttribute('skinWeight', rep(SW, 4)); geo.setIndex(index);
  const m = new THREE.SkinnedMesh(geo, mat); m.name = 'brows'; m.position.copy(head.position); m.quaternion.copy(head.quaternion); m.scale.copy(head.scale);
  m.bind(head.skeleton, head.bindMatrix); m.receiveShadow = true; m.frustumCulled = false;
  return m;
}
// The woman's brows (the reviewer, 24 Nov: thinner). Hers are a pair, arched and parted, but over a centimetre deep, as
// heavy as the man's: each is thinned from below, every point of the band drawn up towards the brow's top over it (the
// highest of the band's points within reach across, cm) to k of its depth there, from the inner end to the outer, which
// tapers; so the arch keeps its line and the brow comes up clear of the eye
const BROW_THIN = { reach: 0.8, k: [0.5, 0.3] };
function thinBrows(head) {
  const P = head.geometry.attributes.position, UV = head.geometry.attributes.uv, band = [];
  for (let i = 0; i < P.count; i++) if (isBrow(UV.getX(i), UV.getY(i))) band.push(i);
  if (!band.length) return;
  const w = Math.max(...band.map((i) => Math.abs(P.getX(i)))), top = band.map((i) => Math.max(...band.filter((j) => Math.abs(P.getX(j) - P.getX(i)) < BROW_THIN.reach).map((j) => P.getY(j))));
  band.forEach((i, n) => P.setY(i, top[n] - (top[n] - P.getY(i)) * lerp(BROW_THIN.k[0], BROW_THIN.k[1], Math.abs(P.getX(i)) / w)));
  P.needsUpdate = true; head.geometry.computeBoundingBox(); head.geometry.computeBoundingSphere();
}
// The body's material (painted: hero-look.js), its palette recoloured where it shows skin (by how much the chosen skin
// differs from the palette's, so lips and stubble keep their shade), hair (the hair cell: Synty's hair and beards, all
// made on it), the brows (a near black band on the man, too heavy: the hair's colour, a little darker), the eyes and the
// cloth (a grey column); whatever else the palette holds is muted
function lookMaterial(map, tint) {
  const U = { uSkin: { value: new THREE.Color(1, 1, 1) }, uShade: { value: new THREE.Color(1, 1, 1) }, uHair: { value: new THREE.Color(1, 1, 1) }, uBrow: { value: new THREE.Color(0.02, 0.02, 0.02) }, uEyes: { value: new THREE.Color(0, 0, 0) }, uCloth: { value: new THREE.Color(1, 1, 1) } };
  return heroMaterial({ map, color: tint, key: 'heroLook', U, pars: 'uniform vec3 uSkin, uShade, uHair, uBrow, uEyes, uCloth;', sort: `
    if (q.x < 0.0361 && q.y > 0.1577 && q.y < 0.1743) { diffuseColor.rgb = diffuse * uShade; hKind = ${KIND.skin}; }   // (the man's stubble, a pale grey mask: the skin in shadow)
    else if (q.x < 0.0415 && q.y > 0.1289 && q.y < 0.2188) { diffuseColor.rgb *= uSkin; hKind = ${KIND.skin}; }
    else if (q.x > 0.042 && q.x < 0.0586 && q.y > 0.1875 && q.y < 0.2031) { diffuseColor.rgb *= uHair; hKind = ${KIND.hair}; }
    else if (q.x > 0.245 && q.x < 0.256 && q.y > 0.0996 && q.y < 0.2188) { diffuseColor.rgb *= uCloth; hKind = ${KIND.cloth}; }
    else if (q.y < 0.0156 && q.x > 0.0938 && q.x < 0.125) diffuseColor.rgb = diffuse * uBrow;
    else if (q.y < 0.0156 && q.x < 0.0313) diffuseColor.rgb = diffuse * uEyes;
    else diffuseColor.rgb = hMute(diffuseColor.rgb, 0.75);` });
}
// How the right hand holds a handle, in the hand bone's space (+x thumb side, +y fingers, +z palm; units of the rig, ~0.8 cm):
// where the handle's grip point sits, how far the handle tips from across the palm, and how far each finger joint curls
export const GRIP = { at: [0, 10.6, 4.1], tilt: -1.8, curl: 1.0 };
// A shield is strapped to the left forearm (bone space: +y elbow to wrist, the body's side +z): its middle this far down
// the forearm, its back this far out from the bone, on the outside of the arm, so the arm never passes through it
export const STRAP = { along: 15, out: 5 };
// A shield taken off hangs on the back (hero.slingShield, Valheim's way): its middle drop of the back's height (the hips
// to the neck) below the chest bone, in the middle of the back, or a tall one's top top metres over that bone (about the
// crown of the head: lower, it would drag at the heels); the plane of its rim laid against what it covers (the body, the
// armour worn, the cape as it hangs at rest), leant up to lean radians to touch it above and below, gap metres off; a
// round one turned tilt radians
const BACK = { top: 0.45, drop: 0.15, gap: 0.012, lean: 0.35, tilt: 0.12 };
// The tower shield carried (hero.carry), Valheim's way: at the left side, close to the arm. Its inside's middle at its grip
// (in the hero's frame, metres: left, up, ahead) or follow of the way from there to where the clip's forearm would
// strap it (so it goes with the arm, in a stride or a swing, without flailing), never back in the body (at least front
// ahead of the hero's middle and clear ahead of the left shoulder); its face turned turn radians out to the left (square
// in the block); in the block drawn across him by across of the way to his middle, its grip blockY metres up (so it
// covers him from the shins to over the head). The arm is strapped behind it: the forearm laid along its inside, arm
// metres back from it (the strap), the wrist at its grip, the elbow down and out (pole), the fist turned to grip it
const CARRY = { at: [0.26, 1.12, 0.27], follow: 0.35, front: 0.25, clear: 0.12, turn: 0.2, across: 0.6, blockY: 1.02, arm: 0.06, pole: [0.5, -1, 0] }, _cm = new THREE.Matrix4(), _cm2 = new THREE.Matrix4();
const _ik = [0, 1, 2, 3, 4, 5, 6, 7].map(() => new THREE.Vector3()), _iq = new THREE.Quaternion();
// The run and sprint clips put each foot down across the line under the body (the run's right foot most, the sprint's
// left), a catwalk stride on our long-legged heroes, each planted shin leaning in over a flat foot (the ankle seen to
// buckle): in motion each thigh turns out this far (radians, [left, right] at full stride, the run's and the sprint's),
// its foot turned back flat, which sets the feet down 7 to 9 cm either side of that line, as the walk's own are, the
// shins nearer upright
const STANCE = { run: [0.17, 0.23], sprint: [0.2, 0.12] };
// How far off the bow's line the aim may be and still turn the body to it (radians: in full to the first, none past the second)
const AIM_REACH = [0.9, 1.6];
// How far the string hand flies back at the loose (m: hero.releaseKick)
const RELEASE = 0.16, _rk = [0, 1, 2, 3, 4].map(() => new THREE.Vector3()), _rq = [0, 1, 2].map(() => new THREE.Quaternion());
// How the hips' turn follows the cycles' (easeHips): eased at k a second, never faster than max (radians a second)
const HIPS_EASE = { k: 10, max: 8 };
// In the water, Valheim's way: swimming, the body laid out near level, chest and head up (pitch: radians head up, of the
// line from the hips to the neck; Mixamo's crawl is made a little head down, and its head bowed into the water: the neck
// lifted by neck radians, so the face looks ahead); treading water, upright, as its clip is. Either way the body is
// lifted or let down so the shoulders are at the surface (shoulder: m over it) and the head clear of it (head: its bone,
// at the base of the skull, at least this far over: the face clears it)
const SWIM = { pitch: 0.3, neck: 0.55, shoulder: 0.0, head: 0.14 };

// A clip from an animation-only FBX, with its root motion taken out (we move the player ourselves): only the hips' steady
// travel, start to end, so their sway stays and planted feet stay planted; the travel kept as the clip's root (as
// moves.mjs keeps it), rootSpeed its speed
function loadClip(name) {
  const C = { ready: false, clip: null, dur: 1, rootSpeed: 0, root: null };
  loadFBX(name).then((obj) => {
    const clip = obj.animations[0]; if (!clip) throw new Error(`no animation in ${name}.fbx`);
    for (const t of clip.tracks) if (/Hips\.position/.test(t.name)) {
      const v = t.values, n = v.length, T = t.times[t.times.length - 1] || 1, dx = v[n - 3] - v[0], dz = v[n - 1] - v[2];
      for (let i = 0; i < n; i += 3) { const f = t.times[i / 3] / T; v[i] -= dx * f; v[i + 2] -= dz * f; }
      C.rootSpeed = Math.hypot(dx, dz) / clip.duration; C.root = new THREE.VectorKeyframeTrack('root.position', [0, T], [0, 0, 0, dx, 0, dz]).createInterpolant();
    }
    C.clip = clip; C.dur = clip.duration; C.ready = true;
  }).catch((e) => console.warn(`${name} animation failed to load`, e));
  return C;
}
export const CLIPS = {
  run: loadClip('run'), sprint: loadClip('sprint'), jump: loadClip('jump'), attack: loadClip('attack'), punch: loadClip('punch'),
  equip: loadClip('equip'), disarm: loadClip('disarm'),
  bowEquip: loadClip('bow_equip'), bowDraw: loadClip('bow_draw'), bowAim: loadClip('bow_aim'), bowDisarm: loadClip('bow_disarm'),
};
// ---- The moves library (tools/assets/moves.mjs): Mixamo's clips retargeted onto our rig, in two files. moves.glb (the
// base layer's cycles, the guard and block, the strikes, hits, deaths, falls and the roll) is fetched once the hero
// stands; acts.glb (gestures and the like: drinking, sitting, waving...) the first time one is wanted, or a while into the
// game. Until a clip is in, whatever needs it does as it did before (the run slowed down, the old strike...)
const LIBS = {};
const move = (name) => (CLIPS[name] ||= { ready: false, clip: null, dur: 1, rootSpeed: 0, root: null });
export function loadMoves(file) {
  return (LIBS[file] ||= loadGLB(file).then((gl) => {
    gl.animations.forEach((clip, i) => {
      const x = gl.parser.json.animations[i].extras || {}, C = move(clip.name), rt = clip.tracks.find((t) => t.name === 'root.position');
      // (the hips' travel, kept apart: rootSpeed for a cycle, the path for a one-shot; a still finger's one key)
      clip.tracks = clip.tracks.filter((t) => t !== rt);
      for (const [b, q] of Object.entries(x.hands || {})) clip.tracks.push(new THREE.QuaternionKeyframeTrack(b + '.quaternion', [0], q));
      Object.assign(C, { clip, dur: clip.duration, loop: !!x.loop, rootSpeed: x.speed || 0, root: rt ? rt.createInterpolant() : null, lib: file, extras: x, ready: true });   // (extras.from: its Mixamo file)
    });
    return gl.animations.map((c) => c.name);
  }).catch((e) => { console.warn(`${file}.glb failed to load`, e); return []; }));
}
// a clip by name, fetched from whichever file holds it (moves first)
const want = (name) => { const C = move(name); if (!C.ready) loadMoves('moves').then((names) => { if (!names.includes(name)) loadMoves('acts'); }); return C; };

// The strikes. Each weapon kind goes through its moves in turn while the blows follow each other (a combo); each move is
// a stretch of its clip (from, to: seconds), the moment in it the weapon meets what's in front (hit: the clip's own
// second, found from where the striking hand stops dead), and how long the swing takes in the game (time). The hit is
// when the damage is dealt (player.update → onStrike); tools and fists keep the old clips, stretched as they always were.
// A sword's combo is Valheim's: two quick cuts, forehand and back, and a thrust. A spear's: a quick thrust with one hand, a
// deep one with both and the body behind it, and a spin that sweeps it round at everyone about him (spear.js; sweep: from
// when to when in the swing it strikes what it passes; walk: the share of your speed left while it goes; force: its share of the weapon's damage)
const STRIKE = {
  punch: { clip: 'punch', from: 0, to: 1.03, hit: 0.46, time: 0.45 }, tool: { clip: 'attack', from: 0, to: 2.27, hit: 1.02, time: 0.74 },
  chop: { clip: 'chop', from: 0.15, to: 1.6, hit: 0.88, time: 0.75 }, sweep: { clip: 'sweep', from: 0.3, to: 1.75, hit: 0.93, time: 0.75 },
  slash: { clip: 'slash', from: 0.4, to: 1.5, hit: 0.84, time: 0.72 }, slash2: { clip: 'slash2', from: 0.12, to: 1.3, hit: 0.62, time: 0.72 },
  stab: { clip: 'stab', from: 0.12, to: 1.35, hit: 0.38, time: 0.7 },
  // (the spear's are poses, not clips: spear.js BLOWS; the old stab stands in for them should there be no spear to pose with)
  ...Object.fromEntries(Object.entries(BLOWS).map(([k, { time, hit, sweep, walk, force }]) => [k, { clip: 'stab', from: 0.12, to: 1.35, pose: k, time, at: hit / time, sweep: sweep?.map((t) => t / time), walk, force, point: (u) => pointing(k, u * time) }])),
};
const STRIKES = { punch: ['punch'], tool: ['tool'], axe: ['chop', 'sweep'], mace: ['chop', 'sweep'], sword: ['slash', 'slash2', 'stab'], dagger: ['stab', 'sweep'], spear: ['jab', 'thrust', 'spin'] };
// the kind of strike an item makes (its weapon skill, or a tool's, or a fist's)
export const strikeKind = (item) => (!item ? 'punch' : STRIKES[item.skill] ? item.skill : 'tool');
// A clip's pose at a time (seconds), straight from its tracks: { bones: { name: [x, y, z, w] }, hips: [x, y, z] (its hips'
// place, travel taken out), root: [x, y, z] (the travel moves.mjs took out, or the old clips' steady travel) }, in the
// rig's own units; null while the clip isn't in
export function samplePose(C, time) {
  if (typeof C === 'string') C = CLIPS[C]; if (!C?.ready) return null;
  const t = clamp(time, 0, C.dur), bones = {}; let hips = null;
  for (const tr of C.clip.tracks) {
    const v = [...(tr._at ||= tr.createInterpolant()).evaluate(t)], n = tr.name.slice(0, tr.name.lastIndexOf('.'));
    if (tr.name.endsWith('.quaternion')) bones[n] = v; else if (n === 'mixamorigHips' && tr.name.endsWith('.position')) hips = v;
  }
  return { bones, hips, root: C.root ? [...C.root.evaluate(t)] : [0, 0, 0] };
}
// the n-th move of a combo with that kind: { C, from, to, time, at (the fraction of the swing where it hits) }
export function strikeOf(kind, n = 0) {
  const list = STRIKES[kind] || STRIKES.tool; let s = STRIKE[list[n % list.length]];
  if (s.pose) return { ...s, C: want(s.clip) };
  if (!(CLIPS[s.clip] || want(s.clip)).ready) s = kind === 'punch' ? STRIKE.punch : STRIKE.tool;
  return { ...s, C: CLIPS[s.clip], at: (s.hit - s.from) / (s.to - s.from) };
}
// A hit this hard (or this share of the hero's health) staggers rather than flinches; a fall this fast (m/s) lands hard
const HIT_LARGE = { dmg: 15, share: 0.2 }, HARD_LANDING = 11.5;
// The guard's kick (parried): how long (s), how far back at the most (radians), and each bone's share of it
const KICK = { t: 0.34, lean: 0.3, bones: [['mixamorigSpine1', 0.35], ['mixamorigSpine2', 0.5], ['mixamorigLeftArm', 1], ['mixamorigRightArm', 0.7], ['mixamorigLeftForeArm', 0.4]] };
// The base layer's cycles, kept in step: [clip, which way it goes (from the way the hero faces)]
const CYCLES = [['walk', 0], ['run', 0], ['sprint', 0], ['walkBack', Math.PI], ['runBack', Math.PI], ['walkLeft', Math.PI / 2], ['jogLeft', Math.PI / 2], ['walkRight', -Math.PI / 2], ['jogRight', -Math.PI / 2],
  ['crouchWalk', 0], ['crouchBack', Math.PI], ['crouchLeft', Math.PI / 2], ['crouchRight', -Math.PI / 2]];
const ZERO3 = [0, 0, 0];
// Nothing through the floor: Mixamo made its clips on a body of other proportions, so lying, rolling or getting up our
// hero's head, back, hands or legs can go under the ground. Some 500 points of what shows are watched (fitBody)
// and the body lifted by however far the lowest goes under (hero.floorLift). FEET_OFF: the clips the game plays with
// the feet off the ground (hero.js, game/acts.js), which it lifts so
export const FEET_OFF = new Set(['roll', 'deathBack', 'deathLeft', 'getUp', 'sit', 'sleep', 'pray', 'getUpM', 'sleepM']);
// The getting-up clip (Mixamo "Getting Up") ends with the fists raised, a fighter's guard, from some 5.6 s in: whoever
// plays it (waking, rising after a fall, standing from sitting) stops it at end, fading out over its last out seconds of
// the clip (from 5.1 s, as the hips come up; fade: that in seconds at the rate it plays), so he straightens into the calm
// idle under it (the coordinator, 2 Dec: waking should end relaxed, never in a fighting stance)
export const GET_UP = { end: 5.9, out: 0.8, fade: (rate) => GET_UP.out / rate };
const _fa = new THREE.Vector3(), _aimV = new THREE.Vector3();
export const BOW_DUR = { equip: 0.88, draw: 0.8, lower: 0.3, disarm: 1.0, blend: 0.14, unaim: 0.12 };
// The dodge (Space with RMB held, or Shift + Space: player.js): how far it goes (m) and how long it takes (s); and its clips,
// each with the way it goes against the way the hero faces (radians, + to his left) and the stretch of it played (its own
// seconds, all of it if not given). The roll (Mixamo's Stand To Roll) is in from the start, played from the dive, its
// lean into it left out, so it sets off at once and slows as it comes up; the others are only played if moves.mjs found
// them in "incoming assets/mixamo": a quicker roll from a run, and dodges to the side and back that keep the facing
FEET_OFF.add('rollFast'); FEET_OFF.add('dodgeLeft'); FEET_OFF.add('dodgeRight'); FEET_OFF.add('dodgeBack');
export const DODGE_MOVE = { dist: 3.5, time: 0.75 };
export const DODGES = { roll: { axis: 0, from: 0.3, to: 1.65 }, rollFast: { axis: 0 }, dodgeLeft: { axis: Math.PI / 2 }, dodgeRight: { axis: -Math.PI / 2 }, dodgeBack: { axis: Math.PI } };

// A body bound with its legs astride (the refit turns the pack's legs to point as the rig's, which rest a little apart,
// and the feet go with them: the woman stands with her shins 9° out and her soles rolled onto their inner edges) shows
// every clip so: legs wide, ankles bent in. The legs are set straight from the start of every pose instead, each leg bone
// turned (in the world, about its own joint, the feet with the shins) as far as it would take the body to stand as the
// man is bound, his thighs LEG_FIT[0] out from upright and his shins LEG_FIT[1] (radians, seen from the front). A bone's
// fix is a turn in its own frame and its parent's undone (fitBone), so it holds under any pose. [[bone, k, parent's k]...]
// per leg; empty for a body already standing so
const LEG_FIT = [0.032, 0.007];
function legFit(B) {
  const out = [], v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), FWD = new THREE.Vector3(0, 0, 1);
  for (const [sd, x] of [['Left', 1], ['Right', -1]]) {
    const up = B[`mixamorig${sd}UpLeg`], knee = B[`mixamorig${sd}Leg`], foot = B[`mixamorig${sd}Foot`], toe = B[`mixamorig${sd}ToeBase`]; if (!up || !knee || !foot) continue;
    const lean = (a, b) => { a.getWorldPosition(v); b.getWorldPosition(w); return Math.atan2((w.x - v.x) * x, v.y - w.y); };   // (how far a bone leans out, foot first)
    const turn = (d) => (Math.abs(d) > 0.017 ? q.setFromAxisAngle(FWD, -d * x).clone() : null), dUp = turn(lean(up, knee) - LEG_FIT[0]), dLeg = turn(lean(knee, foot) - LEG_FIT[1]);
    if (!dUp && !dLeg) continue;
    // k = W⁻¹·D·W: D, a turn in the world about the bone's joint, as a turn in the bone's own frame (W, as it rests)
    const local = (b, D) => { const W = b.getWorldQuaternion(new THREE.Quaternion()); return D ? W.clone().invert().multiply(D).multiply(W) : new THREE.Quaternion(); };
    const kUp = local(up, dUp), kLeg = local(knee, dLeg), kFoot = local(foot, dLeg), list = [[up, kUp, null], [knee, kLeg, kUp], [foot, kFoot, kLeg]];
    if (toe) list.push([toe, local(toe, dLeg), kFoot]);
    out.push(list);
  }
  return out;
}
const _fk = new THREE.Quaternion();
// The actions a spear stays in both hands through (spear.js): flinches, looking about, getting down to sneak and up again
const KEEPS_SPEAR = new Set(['hitSmall', 'hitLarge', 'look', 'breathe', 'crouchDown', 'crouchUp']);
// a bone's local rotation with its fit: its parent's undone before it, its own after (the world rotation then W·k)
function fitBone(b, k, kp) { if (kp) b.quaternion.premultiply(_fk.copy(kp).invert()); b.quaternion.multiply(k); }

const _hq = new THREE.Quaternion(), _ab = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
const _sq = new THREE.Quaternion(), _sp = new THREE.Quaternion(), _sb = new THREE.Quaternion(), _sv = new THREE.Vector3();
// the joints that turn the upper body round to the way its clip has it (overlay → upperSet)
const UPPER_SET = ['mixamorigSpine', 'mixamorigSpine1', 'mixamorigSpine2'], _us = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
// turn a bone by a world-space rotation q, keeping its parent where it is
function turnWorld(bone, q) { bone.parent.getWorldQuaternion(_sp); bone.getWorldQuaternion(_sb); bone.quaternion.copy(_sp.invert().multiply(_sb.premultiply(q))); }

export class Hero {
  // look: the look to start with (player.js: the one last chosen on this computer; normLook fills in the rest)
  constructor(scene, look) {
    this.root = new THREE.Group(); this.root.rotation.order = 'YXZ'; scene.add(this.root);
    this.wrap = new THREE.Group(); this.root.add(this.wrap);
    this.mixer = null; this.model = null; this.bones = {}; this.acts = {}; this.samplers = {}; this.s = 1; this.t = 0;
    this.sprintW = 0; this.upperK = 0; this.strafeA = 0; this.airT = 0; this.landT = 0;
    // the base layer's blends (each eased in and out), the shared step of every cycle (0 → 1, the left foot down at 0),
    // the way the legs go against the facing (rel), the hips' turn for in-between angles, the swimmer's lift
    this.crouchK = 0; this.swimK = 0; this.guardK = 0; this.blockK = 0; this.fallK = 0; this.ph = 0; this.rel = 0; this.twist = 0; this.lift = 0; this.floorUp = 0; this.blockT = 0;
    this.offs = {}; this.weights = {};
    // actions (hero.action) playing now, the travel they ask of the player this frame (world metres, taken by player.js),
    // how freely the player may move (1 free, 0 held still), how long the hero has stood idle (for a look around)
    this.actions = []; this.step = new THREE.Vector3(); this.moveK = 1; this.stillT = 0; this.fidgetAt = 9; this.calm = false; this.sneak = false;
    // attachment points, filled once the rig loads: right hand (tools and weapons), left hand (bow, shield), back
    this.handR = new THREE.Group(); this.handL = new THREE.Group(); this.armL = new THREE.Group(); this.back = new THREE.Group(); this.backBow = new THREE.Group(); this.backShield = new THREE.Group();
    this.placeholder = this.makePlaceholder(); this.wrap.add(this.placeholder);
    this.look = normLook(look); this.sized();
    this.ready = this.load();
    // the moves library once the body is in (it would only slow the start), the gestures a while later
    this.ready.then(() => loadMoves('moves')).then(() => setTimeout(() => loadMoves('acts'), 20000));
  }
  // Take a look (the creator, a saved game): another body is loaded and swapped in; anything else changes at once
  setLook(look) {
    const next = normLook(look), body = next.body !== this.look.body; this.look = next;
    if (body) this.ready = this.ready.then(() => this.load()); else this.show();
    return this.ready;
  }
  // The body's height, and against the one everything on it was measured at (k: speeds.js BODY_REF)
  sized() { this.height = (BODIES[this.look.body] || BODIES.man).height; this.k = this.height / BODY_REF; this.placeholder.scale.setScalar(this.k); }
  // The scale a held thing hangs at on a bone (the model's own undone), drawn in with the body: the tower shield wholly (it
  // covers him from the shins to over the head), all else half way, so a sword stays a sword in a smaller fist
  heldS(o) { return (o?.userData.strap?.upright ? this.k : Math.sqrt(this.k)) / this.s; }
  makePlaceholder() {      // a simple figure while the model streams in
    const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0xe9e0cc, roughness: 0.8 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.0, 4, 10), m); body.position.y = 0.95; body.castShadow = true; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshStandardMaterial({ color: 0xc89a78 })); head.position.y = 1.72; head.castShadow = true; g.add(head);
    return g;
  }
  async load() {
    // the chosen body, the armour to dress it in (pack/heroArmour: the Greek warriors' pieces, converted on a body of
    // their own and moved onto this one's bones), or the old model when the pack isn't there
    const kind = BODIES[this.look.body] || BODIES.man;
    const [gl, dress, looks, cape] = await Promise.all([...['pack/' + kind.file, 'pack/heroArmour', 'pack/heroLooks'].map((f) => loadGLB(f).catch(() => null)), loadPack(CAPE_MODEL).catch(() => null)]);
    let obj = gl?.scene, mat;
    if (obj) { obj.updateMatrixWorld(true); let map = null; obj.traverse((m) => { if (m.isMesh && !map) map = m.material.map; }); mat = lookMaterial(map, kind.tint); }
    else { obj = await loadFBX('hero_rig'); mat = new THREE.MeshStandardMaterial({ map: loadTex('hero_diffuse.jpg'), normalMap: loadTex('hero_normal.jpg', false), roughness: 0.8, metalness: 0 }); }
    const size = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3());
    const bones = {};
    obj.traverse((m) => {
      if (m.isBone) bones[m.name] = m;
      if (!m.isMesh) return;
      m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;   // skinned bounds don't follow the pose
      m.material = mat;
    });
    // (the legs set straight, legFit, and then how each sole lies in its foot bone: for FootIK to set planted feet flat)
    obj.updateMatrixWorld(true); this.legFit = legFit(bones);
    const restQ = new Map(); for (const f of this.legFit) for (const [b, k, kp] of f) { restQ.set(b, b.quaternion.clone()); fitBone(b, k, kp); }
    obj.updateMatrixWorld(true); for (const sd of ['Left', 'Right']) { const f = bones[`mixamorig${sd}Foot`], t = bones[`mixamorig${sd}ToeBase`]; if (f && t) f.userData.sole = soleOf(f, t); }
    const rest = { q: new Map(), p: new Map() }; for (const b of Object.values(bones)) { rest.q.set(b, b.getWorldQuaternion(new THREE.Quaternion())); rest.p.set(b, b.getWorldPosition(new THREE.Vector3())); }   // (as he stands at rest: spear.js)
    for (const [b, q] of restQ) b.quaternion.copy(q); obj.updateMatrixWorld(true);
    if (gl && kind.brows) { let head = null; obj.traverse((m) => { if (m.name === 'base_head') head = m; }); if (head && kind.brows === 'thin') thinBrows(head); const brows = head && kind.brows === 'new' && newBrows(head, mat); if (brows) head.parent.add(brows); }
    this.mat = gl ? mat : null;
    if (gl && dress) this.dress(obj, dress.scene, bones);
    if (gl && looks) this.dress(obj, looks.scene, bones, mat);
    this.sized(); this.s = this.height / size.y; obj.scale.multiplyScalar(this.s);
    obj.animations = [];
    // (a body swapped in the settings: the old one goes, with what it held, the clips bound to it and its feet)
    const held = [this.handR, this.handL, this.armL, this.back, this.backBow, this.backShield];
    if (this.model) { this.wrap.remove(this.model); this.mixer.stopAllAction(); this.acts = {}; this.samplers = {}; this.ik = null; }
    this.bones = bones; this.parts = {}; obj.traverse((m) => { if (m.isMesh) this.parts[m.name] = m; }); this.show();
    this.wrap.remove(this.placeholder); this.wrap.add(obj); this.model = obj;
    // the cape (cape.js), fitted to this body while it stands in its rest pose, shown when worn
    this.cape = gl && cape ? new Cape(cape, obj, bones, this.parts, this.k) : null; this.show();
    // (where every painted part lies in the rest pose, for its painted detail: hero-look.js)
    if (gl) { const all = []; obj.traverse((m) => { if (m.isMesh) all.push(m); }); if (this.cape) all.push(this.cape.mesh); restLook(all, this.wrap); }
    this.skin = null;
    this.mixer = new THREE.AnimationMixer(obj); this.grace = this.look.body === 'woman' && gl ? new Grace(this) : null; this.spear = new Spear(this, rest, GRIP);
    // Bones are in centimetres: attachment points sit in bone space, the objects on them undo the model scale
    const B = this.bones;
    B.mixamorigRightHand.add(this.handR); B.mixamorigLeftHand.add(this.handL); B.mixamorigLeftForeArm.add(this.armL);
    for (const g of [this.back, this.backBow, this.backShield]) B.mixamorigSpine2.add(g);
    // (the chest bone as it rests, in the hero's own frame: what's hung on the back is placed from it, slingShield)
    this.root.updateMatrixWorld(true); this.chestRest = new THREE.Matrix4().copy(this.root.matrixWorld).invert().multiply(B.mixamorigSpine2.matrixWorld);
    // (and the back as it rests, which a shield hung there is laid against: how tall it is, the hips to the neck, and the
    // points of the body and of each piece of armour behind the chest bone, in the hero's frame)
    const inv = new THREE.Matrix4().copy(this.root.matrixWorld).invert(), yOf = (b) => _ab[0].setFromMatrixPosition(b.matrixWorld).applyMatrix4(inv).y;
    this.backSpan = B.mixamorigNeck && B.mixamorigHips ? yOf(B.mixamorigNeck) - yOf(B.mixamorigHips) : 0.6; this.backPts = {};
    const cz = _ab[1].setFromMatrixPosition(this.chestRest).z;
    for (const [n, m] of Object.entries(this.parts)) {
      if (!m.isSkinnedMesh || !/^(base_(body|legs|head)|wear_)/.test(n)) continue;   // (not the hair: it hangs where it will)
      const P = m.geometry.attributes.position, pts = [];
      for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, _ab[0]); _ab[0].applyMatrix4(m.matrixWorld).applyMatrix4(inv); if (_ab[0].z < cz && Math.abs(_ab[0].x) < 0.5) pts.push(_ab[0].x, _ab[0].y, _ab[0].z); }
      this.backPts[n] = new Float32Array(pts);
    }
    this.placeBack();
    for (const g of held) for (const o of g.children) o.scale.setScalar(this.heldS(o));
    this.back.position.set(2, 8, -16); this.backBow.position.set(-2, 2, -17); this.backBow.rotation.set(0, 0, 0.6);
    return this;
  }
  // The armour's pieces (wear_<item>) and the hair from their own file onto this body, or (looks: the body's material)
  // the hair, beards and wreaths of pack/heroLooks: each keeps its bind (where it sat on the body it came from) and
  // follows the bones of the same name here, so every piece goes where its joints went. Helmets, hair, beards and
  // wreaths are fitted to this head first (the warrior's was smaller, the looks' a man's): moved and scaled from that
  // head's box onto this one's, less the head bone's own move, which the bones then make. Both stand in their rest pose here.
  dress(obj, src, bones, looks) {
    src.updateMatrixWorld(true); obj.updateMatrixWorld(true);
    let host = null; obj.traverse((m) => { if (m.isSkinnedMesh && !host) host = m.parent; });
    let map = null, headA = null; const wear = [];
    src.traverse((m) => { if (!m.isSkinnedMesh) return; if (m.name === 'base_head') headA = m; if (looks ? !m.name.startsWith('base_') : m.name.startsWith('wear_') || m.name === 'hair') { wear.push(m); map ||= m.material.map; } });
    const headB = host?.children.find((m) => m.name === 'base_head');
    const box = (m) => m.geometry.boundingBox.clone().applyMatrix4(m.bindMatrix), Ba = headA && headB && box(headA), Bb = Ba && box(headB);
    const mat = looks || armourMaterial(map, this.mat?.userData.look);
    // (the wreaths are coloured from the Ancient Empire's palette, not the body's: the golden one metal, the laurel left
    // plain; the curls take the chosen hair colour)
    if (looks) this.wreathMat ||= heroMaterial({ map: loadTex('pack/tex/empire.webp'), color: 0xb4b4b4, key: 'heroWreath', sort: `if (hMetal(diffuseColor.rgb) > 0.5) hKind = ${KIND.metal}; diffuseColor.rgb = hMute(diffuseColor.rgb, 0.8);` });
    else { this.curlsMat = heroMaterial({ map, key: 'heroHair', sort: `hKind = ${KIND.hair};` }); this.curlsMat.userData.base = map; }
    const ca = new THREE.Vector3(), cb = new THREE.Vector3(), ja = new THREE.Vector3(), jb = new THREE.Vector3(), v = new THREE.Vector3(), inv = new THREE.Matrix4();
    for (const m of wear) {
      const list = m.skeleton.bones.map((b) => bones[b.name]); if (!host || list.some((b) => !b)) continue;
      const hi = m.skeleton.bones.findIndex((b) => b.name === 'mixamorigHead');
      if (Bb && hi >= 0 && (looks || /Helmet$|^hair$/.test(m.name))) {
        const k = (Bb.max.x - Bb.min.x) / (Ba.max.x - Ba.min.x); Ba.getCenter(ca); Bb.getCenter(cb);
        ja.setFromMatrixPosition(inv.copy(m.skeleton.boneInverses[hi]).invert()); jb.setFromMatrixPosition(bones.mixamorigHead.matrixWorld);
        const P = m.geometry.attributes.position; inv.copy(m.bindMatrix).invert();
        for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.bindMatrix).sub(ca).multiplyScalar(k).add(cb).sub(jb).add(ja).applyMatrix4(inv); P.setXYZ(i, v.x, v.y, v.z); }
        P.needsUpdate = true; m.geometry.computeBoundingBox();
      }
      host.add(m); m.bind(new THREE.Skeleton(list, m.skeleton.boneInverses), m.bindMatrix);
      m.material = m.name === 'hair' ? this.curlsMat : /Crown/.test(m.name) ? this.wreathMat : mat; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
    }
    if (host && !looks) overBody(wear.filter((m) => m.userData.shell && m.parent === host), host.children.filter((m) => /^base_/.test(m.name)));
  }
  // Every part shown for a moment and then put back as it was (main.js warmUp: the armour's, the cape's, the hair's and
  // the wreaths' programs compiled with the rest, so putting one on later doesn't stall a frame)
  warmAll() {
    const was = [...Object.values(this.parts || {}), ...(this.cape ? [this.cape.group] : [])].map((m) => [m, m.visible]);
    for (const [m] of was) m.visible = true;
    return () => { for (const [m, v] of was) m.visible = v; };
  }
  // Show the armour worn ({ head, body, legs }: item ids). The pack's hero carries each piece as a part of its own
  // (wear_<id>, from dress) and its own body in three (base_head, base_body, base_legs): armour takes the place of the
  // body under it (a shell goes over it instead), and a helmet the hair's. The old model has none: nothing changes on it.
  wear(ids = {}) { this.wearing = ids; this.show(); }
  // Show the armour worn and the look chosen: the chosen hair, beard and wreath (hair and wreath go under a helmet, the
  // beard stays), the body's colours
  show() {
    const P = this.parts; if (!P) return; const ids = this.wearing || {}, L = this.look; this.skin = null;
    const on = (slot) => !!(ids[slot] && P['wear_' + ids[slot]]), part = (list, id) => list.find((x) => x[0] === id)?.[2];
    for (const [n, m] of Object.entries(P)) if (n.startsWith('wear_')) m.visible = Object.values(ids).includes(n.slice(5)); else if (LOOK_PARTS.has(n)) m.visible = false;
    // (a shell, the Corinthian set's bare corslet and greaves, goes over the body and its tunic rather than in their place)
    const hides = (slot) => on(slot) && !P['wear_' + ids[slot]].userData.shell;
    if (P.base_body) P.base_body.visible = !hides('body'); if (P.base_legs) P.base_legs.visible = !hides('legs');
    for (const n of ['base_head', 'base_body', 'base_legs']) P[n]?.userData.under?.forEach((w, k) => { P[n].morphTargetInfluences[k] = P[w].visible ? 1 : 0; });   // (the body drawn in under the shells worn: overBody)
    this.cape?.show(!!ids.cape, on('body')); this.placeBack();   // (the shield on the back stands off the armour and the cape)
    const want = [part(BEARDS, L.beard), ...(on('head') ? [] : [part(HAIRS, L.hair), part(WREATHS, L.wreath)])].flat();
    for (const n of want) if (n && P[n]) P[n].visible = true;
    const U = this.mat?.userData.look; if (!U) return;
    const hair = lin(colourOf(HAIR_COLOURS, L.hairColour));
    const over = (c, a, b) => c.setRGB(a.r / b.r, a.g / b.g, a.b / b.b);   // (how much the chosen colour differs from the palette's)
    const skin = lin(colourOf(SKINS, L.skin)); over(U.uSkin.value, skin, BASE.skin); U.uShade.value.copy(skin).multiply(new THREE.Color(0.88, 0.8, 0.78)); over(U.uHair.value, hair, BASE.hair);
    U.uBrow.value.copy(hair).multiplyScalar(0.8); U.uEyes.value.copy(lin(colourOf(EYES, L.eyes))); over(U.uCloth.value, lin(colourOf(CLOTHS, L.cloth)), BASE.cloth);
    if (this.curlsMat) over(this.curlsMat.color, hair, BASE.curls);
  }
  // Hold an object in the right hand. A long-handled tool (axe, club, spear...) runs across the palm and is gripped near its
  // end, head up and forward over the thumb (bone +X thumb side, +Y fingers, +Z palm); its head (the model's +x: an axe's
  // blade, a hammer's face, a dagger's edge; held.js turns each so) faces the way the knuckles do, the way the hand
  // strikes, so a blade cuts edge first instead of lying flat across the swing
  holdRight(obj) { this.handR.clear(); if (obj) { this.handR.add(obj); obj.scale.setScalar(this.heldS(obj)); obj.position.fromArray(GRIP.at); obj.rotation.set(0, Math.PI, GRIP.tilt, 'ZYX'); } this.gripR = !!obj; this.spearIn = !!obj?.userData.spear; }
  // Hang a shield on the upper back (BACK), or take it off (null): flat against the back, its painted face out, standing
  // up, outside the armour and the cape; the cape is kept between it and the back (cape.js shield)
  slingShield(obj) { this.backShield.clear(); this.slung = obj || null; if (obj) this.backShield.add(obj); this.placeBack(); }
  placeBack() {
    const o = this.slung; if (this.cape) this.cape.shield = null; if (!o || !this.chestRest) return;
    const par = o.parent; par?.remove(o); o.position.set(0, 0, 0); o.quaternion.identity(); const hs = this.heldS(o) * this.s; o.scale.setScalar(hs); o.updateMatrixWorld(true);   // (measured in its own frame)
    const box = new THREE.Box3().setFromObject(o), c = box.getCenter(new THREE.Vector3()), hw = (box.max.x - box.min.x) / 2, hh = (box.max.y - box.min.y) / 2, tall = hh > 0.6 * this.k;
    const out = (x, y) => (tall ? Math.max(Math.abs(x / hw), Math.abs(y / hh)) : Math.hypot(x / hw, y / hh));   // (how far out a point lies across it: 1 at the edge)
    // (its rim: the inside's farthest in round its edge; the grip in its middle may sink into the back, unseen behind it)
    let rim = -Infinity; o.traverse((m) => { if (!m.isMesh) return; const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const v = _ab[0].fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); if (out(v.x - c.x, v.y - c.y) > 0.75) rim = Math.max(rim, v.z); } });
    par?.add(o); if (!Number.isFinite(rim)) rim = box.max.z;
    const chest = new THREE.Vector3().setFromMatrixPosition(this.chestRest), y = tall ? chest.y + BACK.top * this.k - hh : chest.y - BACK.drop * (this.backSpan || 0.6);
    // what it covers there, as the hero rests: the points of the body and the armour shown, and of the cape worn
    const pts = []; for (const [n, A] of Object.entries(this.backPts || {})) if (this.parts[n]?.visible) pts.push(A);
    if (this.cape?.group.visible) { const C = this.cape, M = _cm.compose(C.group.position, C.group.quaternion, C.group.scale).premultiply(this.chestRest), P = C.mesh.geometry.attributes.position, A = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) _ab[0].fromBufferAttribute(P, i).applyMatrix4(M).toArray(A, i * 3); pts.push(A); }
    const ys = [], zs = []; for (const A of pts) for (let i = 0; i < A.length; i += 3) if (out(A[i], A[i + 1] - y) < 1) { ys.push(A[i + 1] - y); zs.push(A[i + 2]); }
    // (its plane z = a + b (y - middle), as near the back as it goes: the lean that lets it closest in, touching above and below)
    let a = chest.z + (this.cape?.backBare ?? -0.13), b = 0;
    if (ys.length) { a = -Infinity; for (let k = -BACK.lean; k <= BACK.lean + 1e-6; k += 0.01) { let at = Infinity; for (let i = 0; i < ys.length; i++) at = Math.min(at, zs[i] - k * ys[i]); if (at > a + 1e-4) { a = at; b = k; } } }
    a -= BACK.gap; const lean = Math.atan(b), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, 0, tall ? 0 : BACK.tilt));
    const mid = new THREE.Vector3(0, y, a - (rim - c.z) / Math.cos(lean)), at = mid.clone().sub(c.clone().applyQuaternion(q));   // (its middle, and so where its own origin goes)
    const want = new THREE.Matrix4().compose(at, q, new THREE.Vector3(hs, hs, hs));
    new THREE.Matrix4().copy(this.chestRest).invert().multiply(want).decompose(o.position, o.quaternion, o.scale);
    if (this.cape) this.cape.shield = { o, h: hh, mid: y - at.y };   // (how far its middle lies above its origin, in the hero's frame, and half its height)
  }
  // Sling something across the back (scaled out of bone space like the hand items)
  sling(obj, slot = this.back) { slot.clear(); if (obj) { slot.add(obj); obj.scale.setScalar(this.heldS(obj)); } }
  // Hold something in the left hand (the bow), or strap it on the forearm (a shield: userData.strap, its face along -z)
  // (a strap of its own, userData.strap { along, out, upright }: upright, a tall shield carried square to the front
  // whatever the forearm does, carry)
  holdLeft(obj) {
    this.handL.clear(); this.armL.clear(); this.gripL = !!obj; this.upright = null; if (!obj) return;
    obj.scale.setScalar(this.heldS(obj));
    if (!obj.userData.strap) { this.handL.add(obj); obj.position.fromArray(GRIP.at); obj.rotation.set(0, 0, Math.PI / 2); return; }   // (the bow, by its grip, in the fist)
    const S = obj.userData.strap === true ? STRAP : obj.userData.strap;
    obj.rotation.set(0, 0, Math.PI); const back = new THREE.Box3().setFromObject(obj).max.z;   // (turned upright as the arm hangs; how deep its back is, in bone units)
    this.armL.add(obj); obj.position.set(0, S.along, -S.out - back); if (S.upright) { this.upright = obj; obj.userData.carry = { along: S.along, inner: back * this.s }; }
  }
  // The tower shield carried (CARRY): upright, its painted face the way the hero faces, whatever the arm does (idle, the
  // guard, the block, a swing, a run), and the left arm bent to hold it (reachLeft)
  carry(o) {
    this.armL.updateWorldMatrix(true, false); const c = o.userData.carry, inv = _cm.copy(this.root.matrixWorld).invert(), k = this.blockK;
    const arm = _ab[0].set(0, c.along, 0).applyMatrix4(this.armL.matrixWorld).applyMatrix4(inv), sh = this.bones.mixamorigLeftArm.getWorldPosition(_ab[1]).applyMatrix4(inv);
    const h = this.k, p = _ab[2].fromArray(CARRY.at).multiplyScalar(h).lerp(arm, CARRY.follow), turn = CARRY.turn * (1 - k);
    p.x *= 1 - CARRY.across * k; p.y = lerp(p.y, CARRY.blockY * h, k); p.z = Math.max(p.z, CARRY.front * h, sh.z + CARRY.clear * h);   // (its inside's middle at the grip)
    const face = _ik[6].set(Math.sin(turn), 0, Math.cos(turn)).applyQuaternion(this.root.quaternion), grip = _ik[5].copy(p).addScaledVector(_ab[0].set(Math.sin(turn), 0, Math.cos(turn)), -CARRY.arm * h).applyMatrix4(this.root.matrixWorld);
    const plane = grip.dot(face);   // (the forearm's plane, behind its inside)
    p.addScaledVector(_ab[0], c.inner);   // (its origin, the depth of its back ahead of its inside)
    const world = _cm2.compose(p, _ab[3].setFromAxisAngle(UPV, Math.PI + turn), _ab[1].setScalar(this.heldS(o) * this.s)).premultiply(this.root.matrixWorld);
    this.reachLeft(grip, face, plane, _ab[0].fromArray(CARRY.pole).normalize().applyQuaternion(this.root.quaternion));
    this.armL.updateWorldMatrix(true, false); world.premultiply(_cm.copy(this.armL.matrixWorld).invert()).decompose(o.position, o.quaternion, o.scale);
  }
  // Bend the left arm so its wrist comes to t (world; as near as the arm reaches) with the elbow in the plane across f
  // (a world direction) at f-distance at (or as near it as it goes: so the forearm lies flat behind a shield), on the
  // pole's side (a world direction); the hand turned on along the forearm, its palm to f
  reachLeft(t, f, at, pole) {
    const B = this.bones, up = B.mixamorigLeftArm, fore = B.mixamorigLeftForeArm, hand = B.mixamorigLeftHand; if (!up || !fore || !hand) return;
    const a = up.getWorldPosition(_ik[0]), b = fore.getWorldPosition(_ik[1]), w = hand.getWorldPosition(_ik[2]);
    const l1 = a.distanceTo(b), l2 = b.distanceTo(w), d = _ik[3].subVectors(t, a), n = clamp(d.length(), Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.999); d.normalize();
    const along = (l1 * l1 + n * n - l2 * l2) / (2 * n), out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    // (round the circle the elbow may lie on: u the way most across f, v square to it; the point at the plane, on the pole's side)
    const u = _ik[4].copy(f).addScaledVector(d, -f.dot(d)), uf = u.length(); if (uf < 1e-4) return; u.divideScalar(uf);
    const v = _ik[7].crossVectors(d, u), cos = clamp((at - a.dot(f) - along * d.dot(f)) / Math.max(1e-4, out * uf), -1, 1), sin = Math.sqrt(1 - cos * cos) * (v.dot(pole) < 0 ? -1 : 1);
    const elbow = u.multiplyScalar(cos * out).addScaledVector(v, sin * out).addScaledVector(d, along).add(a);
    turnWorld(up, _iq.setFromUnitVectors(b.sub(a).normalize(), _ik[2].subVectors(elbow, a).normalize())); up.updateMatrixWorld(true);
    const to = _ik[2].copy(d).multiplyScalar(n).add(a).sub(elbow).normalize();
    turnWorld(fore, _iq.setFromUnitVectors(hand.getWorldPosition(_ik[1]).sub(elbow).normalize(), to)); fore.updateMatrixWorld(true);
    // (the hand on along the forearm, then turned about it, its palm, +z, as near to f as it goes)
    const hy = _ik[1].set(0, 1, 0).applyQuaternion(hand.getWorldQuaternion(_sb)); turnWorld(hand, _iq.setFromUnitVectors(hy, to)); hand.updateMatrixWorld(true);
    const pz = _ik[1].set(0, 0, 1).applyQuaternion(hand.getWorldQuaternion(_sb)), fz = _ik[0].copy(f).addScaledVector(to, -f.dot(to));
    if (fz.lengthSq() > 1e-6) { pz.addScaledVector(to, -pz.dot(to)).normalize(); fz.normalize(); turnWorld(hand, _iq.setFromAxisAngle(to, Math.atan2(_ik[3].crossVectors(pz, fz).dot(to), pz.dot(fz)))); hand.updateMatrixWorld(true); }
  }
  // A base-layer action on the mixer (made the first time its clip is in). idleAt: a held frame of it (the old idle);
  // synced: its time set by the shared step (the cycles), not by the mixer
  act(key, C, idleAt, synced) {
    if (this.acts[key] || !C?.ready || !this.mixer) return this.acts[key];
    const a = this.mixer.clipAction(C.clip.clone());
    if (idleAt !== undefined) { a.time = C.dur * idleAt; a.paused = true; }   // a held frame used as the idle pose
    if (synced) a.paused = true;
    a.setEffectiveWeight(0); a.play(); return (this.acts[key] = a);
  }
  sampler(C) {
    if (!C.ready || !this.mixer) return null;
    let S = this.samplers[C.clip.uuid]; if (S) return S;
    S = [];
    for (const tr of C.clip.tracks) {
      if (!tr.name.endsWith('.quaternion')) continue;
      const bone = this.bones[tr.name.slice(0, -11)]; if (!bone) continue;
      S.push({ bone, upper: UPPER.test(bone.name), interp: tr.createInterpolant() });
    }
    const hp = C.clip.tracks.find((tr) => tr.name === 'mixamorigHips.position');
    if (hp && this.bones.mixamorigHips) S.hips = { bone: this.bones.mixamorigHips, interp: hp.createInterpolant() };
    S.hipsQ = S.find((s) => s.bone === this.bones.mixamorigHips);   // (the hips' turn in the clip: overlay sets the upper body by it)
    return (this.samplers[C.clip.uuid] = S);
  }
  // When each foot comes down in a looping clip, as fractions of it. The legs are posed at 60 points through the clip,
  // with the clip's own travel added back (the hips were taken out of it: a planted foot then stands still), and a foot
  // is planted where its heel (the ankle) or its ball (the toe) is both still (slower than half the cycle's own speed)
  // and low (in the lower 60% of its own lift: a foot can land a little high and settle). Each foot steps once a
  // cycle: where its longest planted stretch begins (fwd), or, played backwards, where it ends (back). Found once per clip
  // and body, before the mixer poses the frame
  footfalls(C) {
    const S = this.sampler(C); if (!S) return null; if (S.feet) return S.feet;
    const B = this.bones, N = 60, legs = S.filter((x) => /Hips$|UpLeg$|Leg$|Foot$|ToeBase$/.test(x.bone.name)), P = { Left: [[], []], Right: [[], []] };
    const inv = new THREE.Matrix4().copy(this.model.matrixWorld).invert(), k = this.s * 100, drift = C.root ? C.root.evaluate(C.dur).slice() : ZERO3;   // (in centimetres)
    for (let i = 0; i < N; i++) {
      const time = i / N * C.dur; for (const x of legs) x.bone.quaternion.fromArray(x.interp.evaluate(time));
      if (S.hips) S.hips.bone.position.fromArray(S.hips.interp.evaluate(time));
      B.mixamorigHips.updateMatrixWorld(true);
      for (const side in P) ['Foot', 'ToeBase'].forEach((n, j) => { const b = B[`mixamorig${side}${n}`] || B[`mixamorig${side}Foot`]; _sv.setFromMatrixPosition(b.matrixWorld).applyMatrix4(inv); P[side][j].push([(_sv.x + drift[0] * i / N) * k, _sv.y * k, (_sv.z + drift[2] * i / N) * k]); });
    }
    const fwd = [], back = [], speed = Math.hypot(drift[0], drift[2]) * k / C.dur, still = Math.max(speed / 2, 8);   // (cm/s)
    for (const [side, pts] of Object.entries(P)) {
      const planted = new Array(N).fill(false); let lift = 0;
      for (const p of pts) {
        const low = Math.min(...p.map((q) => q[1])), up = Math.max(...p.map((q) => q[1])) - low, tol = Math.max(2, up * 0.6); lift = Math.max(lift, up);
        for (let i = 0; i < N; i++) {
          const a = p[(i + N - 1) % N], b = p[(i + 1) % N], wrap = i === 0 || i === N - 1 ? 1 : 0;   // (across the seam the travel starts over)
          const v = Math.hypot(b[0] - a[0] + wrap * drift[0] * k, b[2] - a[2] + wrap * drift[2] * k) / (2 * C.dur / N);
          if (p[i][1] - low < tol && v < still) planted[i] = true;
        }
      }
      // (a blip of two samples or less doesn't lift the foot)
      const was = planted.slice(); for (let i = 0; i < N; i++) if (!was[i] && ((was[(i + N - 1) % N] && (was[(i + 1) % N] || was[(i + 2) % N])) || (was[(i + 1) % N] && was[(i + N - 2) % N]))) planted[i] = true;
      if (lift < 3 || planted.every(Boolean) || !planted.some(Boolean)) continue;   // (a foot that never lifts takes no steps)
      let best = null;
      for (let i = 0; i < N; i++) if (planted[i] && !planted[(i + N - 1) % N]) { let n = 0; while (n < N && planted[(i + n) % N]) n++; if (!best || n > best.n) best = { i, n }; }
      fwd.push({ side, at: best.i / N }); back.push({ side, at: ((best.i + best.n) % N) / N });
    }
    return (S.feet = { fwd, back });
  }
  // Blend clip C at normalised time t over the current pose with weight w. upper: true = upper body only, false = whole
  // body, or 0..1 to fade the legs out. hips: true = take the clip's hip height too (crouched stances); 'keep' = and its
  // travel (a fall backwards lands where it lands)
  // The upper body over legs that aren't the clip's is set as the clip has it against the way the hero faces, not against
  // the hips: the cycles turn the hips far round (the strafes' by 60 to 80°, backing up by 30°) and the bow's and the
  // guard's stances turn them the other way (by 55 to 90°), so the bow drawn over a strafe to the left came out turned
  // half round, and the aim (aimUpperBody), bending the spine the rest of the way, threw the body over and spun it. The
  // spine takes up the difference, a third at each of its joints (UPPER_SET)
  overlay(C, t, w, upper, hips) {
    const S = this.sampler(C); if (!S || w <= 0.001) return;
    const time = clamp(t, 0, 0.999) * C.dur, lw = w * (upper === true ? 0 : upper ? 1 - upper : 1);
    for (const s of S) { const ww = s.upper ? w : lw; if (ww <= 0.001) continue; _hq.fromArray(s.interp.evaluate(time)); s.bone.quaternion.slerp(_hq, ww); }
    if (w - lw > 0.01 && S.hipsQ) this.upperSet(S.hipsQ, time, w);
    if (hips && lw > 0.001 && S.hips) {
      const v = S.hips.interp.evaluate(time), p = S.hips.bone.position; p.y = lerp(p.y, v[1], lw);
      if (hips === 'keep') { const r = C.root ? C.root.evaluate(time) : ZERO3; p.x = lerp(p.x, v[0] + r[0], lw); p.z = lerp(p.z, v[2] + r[2], lw); }
    }
  }

  // (the spine turned about the upright by the turn between the clip's hips and the hips as they stand, by the share w of
  // the clip in the pose; seen from above, by each one's forward axis)
  upperSet(hq, time, w) {
    const pq = hq.bone.parent.getWorldQuaternion(_us[0]), yaw = (q) => { _sv.set(0, 0, 1).applyQuaternion(q); return Math.hypot(_sv.x, _sv.z) < 0.3 ? null : Math.atan2(_sv.x, _sv.z); };
    const a = yaw(_us[1].copy(pq).multiply(_hq.fromArray(hq.interp.evaluate(time)))), b = yaw(_us[1].copy(pq).multiply(hq.bone.quaternion)); if (a === null || b === null) return;
    const d = angDiff(a, b) * w; if (Math.abs(d) < 0.01) return;
    _us[2].setFromAxisAngle(UPV, d / UPPER_SET.length); for (const n of UPPER_SET) if (this.bones[n]) turnWorld(this.bones[n], _us[2]);
  }

  // ---- Actions: a clip played over everything else, for the game's own moves (hits, deaths, a hard landing, the roll,
  // a look around) and for whatever else wants one (drinking, sitting, waving...):
  //   const h = hero.action('drink', { upper, loop, hold, rate, from, to, lock, lockFor, cancel, root, feet, blend, fade, weight, layer, quiet, onDone })
  //   upper   'auto' (the default): whole body standing, upper body only while moving (the legs keep walking);
  //           true: upper body only, always; false: whole body, always (the hips' height too)
  //   loop    play round until stopped; hold: stay on the last frame until stopped (a death, sitting down)
  //   rate    playback speed (1); from / to: the stretch of the clip played, in its own seconds
  //   lock    true: the player can't move, jump or strike while it plays; a number: their speed is that share (0.3);
  //           lockFor: only for its first so many seconds
  //   cancel  true: stops (fading) as soon as the player moves or jumps
  //   root    'move': the player is carried along the clip's own travel (a roll, a stagger back); 'keep': the travel
  //           stays in the pose, the player stays put
  //   feet    false: the feet aren't set on the ground while it plays (lying, sitting, rolling)
  //   blend / fade  seconds to blend in (0.2) and out (0.25); weight: its full weight (1)
  //   layer   true: plays alongside what's playing; otherwise it replaces any other action (which fades, onDone('replaced'))
  //   quiet   not counted in hero.busy (the hero's own fidgets)
  //   pose(hero, w)  called once the clip is posed, to set some bones another way (sitting cross-legged: game/acts.js)
  //   onDone(why)  'end', 'stopped', 'cancelled', 'replaced' or 'missing' (its clip never came)
  // The clip comes from moves.glb or acts.glb (tools/assets/moves.mjs; fetched if it isn't in yet: the action starts when
  // it arrives, or gives up after 4 s). Returns a handle: h.stop(fade?) to end it, h.playing, h.done, h.t (seconds in),
  // h.w (its weight now). hero.busy: any action not quiet is playing. hero.stopActions(fade?) ends them all.
  action(name, o = {}) {
    const C = want(name), h = { name, C, o: { upper: 'auto', rate: 1, blend: 0.2, fade: 0.25, weight: 1, ...o }, t: 0, time: 0, w: 0, wait: 0, end: null, done: false };
    h.stop = (fade = h.o.fade, why = 'stopped') => { if (h.done || h.end) return; h.end = { fade: Math.max(fade, 1e-3), left: Math.max(fade, 1e-3), w: h.w, why }; };
    Object.defineProperty(h, 'playing', { get: () => !h.done && h.C.ready });
    if (!o.layer) for (const x of this.actions) x.stop(Math.min(x.o.fade, 0.2), 'replaced');
    this.actions.push(h); return h;
  }
  // the moves library is in (the base layer's new clips), and whether a clip is (fetching it if not)
  get crouches() { return move('walk').ready && move('breathe').ready; }
  has(name) { return want(name).ready; }
  get busy() { return this.actions.some((h) => !h.done && !h.o.quiet && !h.end); }
  stopActions(fade = 0) { for (const h of this.actions) { h.stop(fade); if (!fade) h.w = 0; } }
  // Run the actions one frame on: their time, weights, the travel they ask for and the locks they hold
  runActions(dt, st) {
    this.moveK = 1; this.noFeet = 0; let lock = 1;
    for (const h of this.actions) {
      const o = h.o, C = h.C;
      if (!C.ready) { if ((h.wait += dt) > 4) { h.done = true; o.onDone?.('missing'); } continue; }
      const from = o.from ?? 0, to = Math.min(o.to ?? C.dur, C.dur), was = h.time;
      if (!h.t) h.time = from;
      h.t += dt; h.time += dt * o.rate;
      if (h.time >= to) h.time = o.loop ? from + ((h.time - from) % Math.max(to - from, 1e-3)) : to;
      // (a one-shot fades out over its last moments, ending as its clip does)
      if (!o.loop && !o.hold && !h.end && (to - h.time) / o.rate <= o.fade) h.stop((to - h.time) / o.rate, 'end');
      if (o.cancel && st.moving && h.t > 0.1) h.stop(o.fade, 'cancelled');
      if (h.end) { h.end.left -= dt; h.w = h.end.w * Math.max(0, h.end.left / h.end.fade); if (h.end.left <= 0) { h.done = true; h.w = 0; o.onDone?.(h.end.why); continue; } }
      else h.w = o.weight * Math.min(1, h.t / Math.max(o.blend, 1e-3));
      if (o.root === 'move' && C.root && h.time > was) {
        const a = C.root.evaluate(was), ax = a[0], az = a[2], b = C.root.evaluate(h.time), k = this.s * h.w;
        this.step.x += ((b[0] - ax) * Math.cos(this.root.rotation.y) + (b[2] - az) * Math.sin(this.root.rotation.y)) * k;
        this.step.z += (-(b[0] - ax) * Math.sin(this.root.rotation.y) + (b[2] - az) * Math.cos(this.root.rotation.y)) * k;
      }
      if (o.lock !== undefined && o.lock !== false && !(o.lockFor < h.t)) lock = Math.min(lock, 1 - h.w * (1 - (o.lock === true ? 0 : o.lock)));
      if (o.feet === false) this.noFeet = Math.max(this.noFeet, h.w);
    }
    this.actions = this.actions.filter((h) => !h.done); this.moveK = lock;
  }
  // ...and posed over the rest
  poseActions() {
    for (const h of this.actions) {
      if (!h.C.ready || h.w <= 0.001) continue; const up = h.o.upper === 'auto' ? this.upperK : h.o.upper;
      this.overlay(h.C, h.time / h.C.dur, h.w, up, up === true ? false : h.o.root === 'keep' ? 'keep' : true);
      h.o.pose?.(this, h.w);
    }
  }
  // The game's own: a flinch or (a hard enough blow) a stagger back, a death (held on the ground until revive), a hard
  // landing. Each returns false when its clips aren't in yet (the caller does as before)
  // the guard kicked back by a blow it met (combat.js: k 1 a parry, less a plain block)
  parried(k = 1) { this.kickT = KICK.t; this.kickK = k; }
  hurt(dmg, maxHealth = 100) {
    const big = dmg >= Math.min(HIT_LARGE.dmg, maxHealth * HIT_LARGE.share), C = want(big ? 'hitLarge' : 'hitSmall'); if (!C.ready || this.death) return false;
    this.action(big ? 'hitLarge' : 'hitSmall', { layer: true, blend: 0.06, fade: 0.3, rate: big ? 1.15 : 1.3, root: big && this.upperK < 0.5 ? 'move' : undefined, lock: big ? 0.35 : undefined, quiet: true });
    return true;
  }
  die() {
    const name = Math.random() < 0.5 ? 'deathBack' : 'deathLeft'; if (!want(name).ready) return false;
    this.death = this.action(name, { upper: false, hold: true, root: 'keep', lock: true, feet: false, blend: 0.12 });
    return true;
  }
  revive() { this.death = null; this.stopActions(0); this.actions = []; }
  // A dodge the way dir points (its yaw in the world), the hero facing yaw. With the facing held (held: the bow drawn, the
  // guard up) a dodge to the side or back keeps it, if its clip is in; otherwise (and always with the facing free) he turns
  // to face the way and rolls, as in Valheim (the quick roll, if it's in, from a run: fast). The clip nearest the way goes
  // in the way it was made, the hero turned the little rest of the way (a diagonal). Returns { name, yaw (the facing while it
  // plays), h (its action), path(u) (the share of its travel done a share u of its time in: the clip's own, so its hands and
  // feet go with the ground) }, or null while the roll isn't in. onDone: as hero.action's
  dodge(dir, yaw, held, fast, onDone) {
    if (!want('roll').ready) return null;
    let name = fast && this.has('rollFast') ? 'rollFast' : 'roll';
    if (held) for (const n of ['dodgeLeft', 'dodgeRight', 'dodgeBack']) if (this.has(n) && Math.abs(angDiff(dir - yaw, DODGES[n].axis)) < Math.abs(angDiff(dir - yaw, DODGES[name].axis))) name = n;
    const D = DODGES[name], C = CLIPS[name], from = D.from ?? 0, to = Math.min(D.to ?? C.dur, C.dur), r0 = C.root && [...C.root.evaluate(from)], r1 = C.root && [...C.root.evaluate(to)];
    const ax = r1 ? [r1[0] - r0[0], r1[2] - r0[2]] : [0, 0], L2 = ax[0] ** 2 + ax[1] ** 2;
    const h = this.action(name, { upper: false, from, to, rate: (to - from) / DODGE_MOVE.time, blend: 0.06, fade: 0.15, lock: true, feet: false, onDone });
    // (a clip made in place has no travel to go by: an ease out instead)
    const path = (u) => { u = clamp(u, 0, 1); if (L2 < 100) return 1 - (1 - u) ** 2.5; const r = C.root.evaluate(from + u * (to - from)); return clamp(((r[0] - r0[0]) * ax[0] + (r[2] - r0[2]) * ax[1]) / L2, 0, 1); };
    return { name, yaw: dir - D.axis, h, path };
  }
  landed(fall) {
    if (fall < HARD_LANDING || !want('land').ready || this.death) return false;
    this.action('land', { upper: false, root: 'keep', rate: 1.25, blend: 0.05, fade: 0.3, lock: 0.25, lockFor: 0.7, quiet: true }); this.airT = 0;
    return true;
  }
  // Drive the rig every frame. st: { baseY (how high the body is set this frame before the hero's own lifts and drops:
  // a seat's lift, the old sneaking crouch; 0 if not given: wrap.position.y is set from it here, so the caller needn't
  // reset it), speed, sprinting, onGround, jumped, vy, moving (the player is trying to move),
  // moveRel (walk direction relative to facing while aiming or blocking), sneaking, guard (a one-handed weapon and a
  // shield), blocking, swing (1 → 0 while striking), strike (strikeOf: the move being made), equip ({ kind: 'equip'|'disarm',
  // t }), bow, aimPt, swimming, water (its surface, while swimming), ground (x, z, y → the surface height there) and rootY
  // (where the body stands), for setting the feet on the ground }
  update(dt, st) {
    if (!this.mixer) return;
    if (this.still) dt = 0;   // (screenshot tests, S.still: the breathing idle and its fidgets hold one pose, as the wind and water do)
    this.wrap.position.y = st.baseY ?? 0;
    const C = CLIPS, lib = move('walk').ready && move('breathe').ready, B = this.bones, speed = st.speed, e = (r) => Math.min(1, dt * r);
    // ---- the blends, eased: crouched, in the water, the guard, the block, falling (beyond a jump's arc), sprinting
    if (!st.onGround && !st.swimming) this.airT += dt; else { if (this.airT > 0.3) this.landT = 0.25; this.airT = 0; }
    this.crouchK = lerp(this.crouchK, lib && st.sneaking ? 1 : 0, e(7)); this.swimK = lerp(this.swimK, lib && st.swimming ? 1 : 0, e(5));
    this.guardK = lerp(this.guardK, lib && st.guard ? 1 : 0, e(5)); this.blockK = lerp(this.blockK, lib && st.blocking ? 1 : 0, e(10));
    this.fallK = lerp(this.fallK, lib && !st.swimming && (this.airT > 0.9 || (this.airT > 0.35 && st.vy < -9)) ? 1 : 0, e(5));
    this.sprintW = lerp(this.sprintW, st.sprinting && C.sprint.ready ? 1 : 0, e(6));
    this.rel = angDiff(this.rel + angDiff(st.moveRel || 0, this.rel) * e(10), 0);
    // (sneaking begun or ended standing still: the clip that crouches down or stands up)
    if (lib && !!st.sneaking !== this.sneak && speed < 0.3 && st.onGround && !st.swimming) this.action(st.sneaking ? 'crouchDown' : 'crouchUp', { upper: false, root: 'keep', blend: 0.15, fade: 0.15, cancel: true, layer: true, quiet: true });
    this.sneak = !!st.sneaking;
    const W = this.base(dt, st, lib);
    // (where each cycle stands before this frame, for the footsteps)
    const ph0 = this.ph, feet = W.lead && this.footfalls(C[W.lead]);
    this.ph = (this.ph + W.rate * dt) % 1;
    for (const [n] of CYCLES) { const a = this.acts[n]; if (a && C[n].ready) a.time = this.phaseOf(n, this.ph) * C[n].dur; }
    this.mixer.update(dt);
    // The mixer only writes a bone when its value changed; the idle is a held frame, so re-apply every binding or the
    // overlays below would pile up frame after frame
    const off = this.mixer._accuIndex + 1;
    for (const b of this.mixer._bindings) b.binding.setValue(b.buffer, off * b.valueSize);
    this.t += dt;
    if (B.mixamorigSpine2 && !lib) B.mixamorigSpine2.rotateX(Math.sin(this.t * 1.9) * 0.02 * (1 - W.move));     // breathing (the breathing idle has its own)
    this.upperK = lerp(this.upperK, speed > 0.5 || !st.onGround ? 1 : 0, e(8));
    // walking one way, facing another: the cycle nearest the way the legs go, the hips turned the rest of the way
    if (Math.abs(this.twist) > 0.01 && B.mixamorigHips) B.mixamorigHips.rotateOnWorldAxis(UPV, this.twist);
    this.easeHips(dt, W.w);
    // jump: skip the wind-up, map airtime onto the rise and fall, then a short landing settle (or, past a jump's arc, falling)
    const jumpT = st.jumped || this.airT > 0.25 ? this.airT : 0;
    if (this.landT > 0) this.landT -= dt;
    // footsteps: a foot came down in the stride this frame (onFootfall: the player's step sound), while the legs show it
    if (feet && W.move > 0.25 && st.onGround && !st.swimming && jumpT === 0) {
      const p0 = this.phaseOf(W.lead, ph0), p1 = this.phaseOf(W.lead, this.ph), dir = W.back ? -1 : 1, list = feet[dir > 0 ? 'fwd' : 'back'];
      let d = (p1 - p0) * dir; d -= Math.floor(d);   // (how far through the cycle this frame went, its own way round)
      if (d < 0.5) for (const f of list) { let x = (f.at - p0) * dir; x -= Math.floor(x); if (x > 0 && x <= d) this.onFootfall?.(f.side); }
    }
    if (jumpT > 0) this.overlay(C.jump, 0.28 + jumpT / 0.7 * 0.5, Math.min(1, jumpT * 8) * (1 - this.fallK), false);
    else if (this.landT > 0) this.overlay(C.jump, 0.8 + (0.25 - this.landT) * 0.6, this.landT / 0.25, false);
    // (drawing and sheathing: the arms only; the old clips' legs, made on another body, skate on ours)
    if (st.equip) { const E = st.equip.kind === 'equip' ? C.equip : C.disarm, w = Math.min(1, Math.sin(Math.min(st.equip.t, 1) * Math.PI) * 2.5); this.overlay(E, st.equip.t, w, true); }
    // the block: the guard raised, the whole body braced standing (its hips lower), the arms only while moving
    const spear = this.spear?.on ? this.spear : null;   // (the spear's guard and blows are poses of its own, laid on below)
    if (this.blockK > 0.01 && !spear) { this.blockT += dt; this.overlay(C.block, (this.blockT / C.block.dur) % 1, this.blockK, this.upperK, true); } else this.blockT = 0;
    if (st.swing > 0 && !(spear && st.strike?.pose)) {
      const S = st.strike || strikeOf(st.swingKind === 'punch' ? 'punch' : 'tool'), p = 1 - st.swing, k = S.time;
      this.overlay(S.C, (S.from + p * (S.to - S.from)) / S.C.dur, Math.min(1, p * k / 0.07, st.swing * k / 0.15 + 0.1), this.upperK);
    }
    // the guard thrown back as a blow meets it (parried: a parry's whole kick, a plain block's smaller one), the chest
    // rocked back and the arms knocked up, then brought to bear again (KICK)
    if (this.kickT > 0) { this.kickT = Math.max(0, this.kickT - dt); const u = this.kick = 1 - this.kickT / KICK.t, a = -KICK.lean * this.kickK * Math.sin(Math.min(1, u * 5) * Math.PI / 2) * (1 - u) ** 1.6, ax = _sv.set(1, 0, 0).applyQuaternion(this.root.quaternion);
      if (!spear) for (const [n, k] of KICK.bones) if (B[n]) turnWorld(B[n], _sq.setFromAxisAngle(ax, a * k)); }
    // standing idle a while (nothing in hand but a tool, no bow, no guard, not in the creator: calm): a look around
    const idle = lib && speed < 0.05 && st.onGround && !st.swimming && !st.swing && !st.bow && !st.equip && !st.blocking && !st.sneaking && !st.guard && !this.calm && !this.actions.length;
    this.stillT = idle ? this.stillT + dt : 0;
    if (this.stillT > this.fidgetAt) { this.action('look', { cancel: true, blend: 0.5, fade: 0.6, layer: true, quiet: true }); this.stillT = 0; this.fidgetAt = 10 + Math.random() * 8; }
    this.runActions(dt, st); this.poseActions();
    // (the bow's poses give way to an action of the whole body: a roll, a stagger, a death)
    let body = 0; for (const h of this.actions) if (h.o.upper === false && h.C.ready) body = Math.max(body, h.w);
    if (st.bow && body < 0.999) this.poseBow(st.bow, st.aimPt, st.sprinting, (1 - body) * (st.bow.st === 'ready' || st.bow.st === 'lower' ? 1 - this.blockK : 1));   // (the bow raised to block: the guard's pose, not the bow held ready)
    // the legs set straight on a body bound standing astride (legFit), the clips' poses kept
    for (const f of this.legFit || []) for (const [b, k, kp] of f) fitBone(b, k, kp);
    this.keepAboveFloor(dt, st);
    // swimming: the old run, leaned into a crawl, while the swimming clips aren't in
    if (st.swimming && B.mixamorigHips && !lib) B.mixamorigHips.rotateX(0.9);
    // a wider stance in motion: each thigh turned out about the way the legs face (the hips', strafing too), its foot
    // turned back flat; before the feet find the ground, so they're set down where the wider legs put them. Only the
    // run and the sprint need it (their feet cross the line under the body); the other cycles step wide enough
    const spr = (1 - Math.min(1, jumpT * 8)) * (1 - this.swimK);
    if (spr > 0.02 && B.mixamorigLeftUpLeg && B.mixamorigRightUpLeg) {
      const tw = lib ? this.twist : this.strafeA, ax = _sv.set(Math.sin(tw), 0, Math.cos(tw)).applyQuaternion(this.root.quaternion);
      for (const [side, k, i] of [['Left', 1, 0], ['Right', -1, 1]]) {
        const a = spr * k * ((W.w.run || 0) * STANCE.run[i] + (W.w.sprint || 0) * STANCE.sprint[i]); if (Math.abs(a) < 1e-3) continue;
        const up = B[`mixamorig${side}UpLeg`], foot = B[`mixamorig${side}Foot`];
        turnWorld(up, _sq.setFromAxisAngle(ax, a)); if (foot) turnWorld(foot, _sq.setFromAxisAngle(ax, -a));
      }
    }
    // the woman's own way of moving over the clips (grace.js), giving way to a blow, the bow, the guard, whatever else the body does
    if (this.grace) {
      let act = 0; for (const h of this.actions) if (h.C.ready && h.name !== 'look' && h.name !== 'breathe') act = Math.max(act, h.w);
      const bow = st.bow && st.bow.st !== 'ready' && st.bow.st !== 'equip' && st.bow.st !== 'disarm', on = st.swing > 0 || bow || this.kickT > 0 || st.swimming ? 0 : (1 - act) * (1 - this.blockK) * (1 - (spear ? spear.body : 0)), eq = st.equip || (st.bow && st.bow.t >= 0) ? 0 : on;
      this.grace.update(dt, W.w, this.ph, on, [this.upright ? 0 : this.gripL ? eq * 0.5 : eq, this.gripR ? eq * 0.6 : eq], Math.min(1, jumpT * 8));
    }
    // a closed fist round a held handle, the bow or the shield's grip (the clips leave the hands open)
    for (const [side, on] of [['Right', this.gripR], ['Left', this.gripL]]) if (on) for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) for (let k = 1; k <= 3; k++) { const b = B[`mixamorig${side}Hand${f}${k}`]; if (b) b.rotation.x += GRIP.curl; }
    // in the water (SWIM): the swimming body turned about its hips to lie near level (by what the pose has, eased, so the
    // stroke's own rise and fall stay), the neck lifted; then the shoulders put at the surface, the head over it. (Patch 29
    // and before tipped the hips about an axis taken in their parent's frame, which is turned: the body went head down,
    // its seat out of the water, and the lift that should have raised the head ran into its limit)
    if (this.swimK > 0.01 && B.mixamorigHead && B.mixamorigHips && B.mixamorigNeck) {
      const sw = (W.w.swim || 0) * this.swimK, side = _sv.set(1, 0, 0).applyQuaternion(this.root.quaternion), fx = Math.sin(this.root.rotation.y), fz = Math.cos(this.root.rotation.y);
      this.root.updateMatrixWorld(true); const hp = B.mixamorigHips.getWorldPosition(_ab[0]), nk = B.mixamorigNeck.getWorldPosition(_ab[1]).sub(hp);
      this.swimPitch = Math.atan2(nk.y, nk.x * fx + nk.z * fz);   // (as the clip has it)
      this.swimFix = lerp(this.swimFix || 0, sw > 0.01 ? (SWIM.pitch - this.swimPitch) * sw : 0, e(4));
      if (Math.abs(this.swimFix) > 1e-3) turnWorld(B.mixamorigHips, _sq.setFromAxisAngle(side, -this.swimFix));
      if (sw > 0.01) turnWorld(B.mixamorigNeck, _sq.setFromAxisAngle(side, -SWIM.neck * sw));
      this.root.updateMatrixWorld(true);   // (before the lift is added)
      const w = st.water ?? 0, sh = (B.mixamorigLeftArm.getWorldPosition(_ab[0]).y + B.mixamorigRightArm.getWorldPosition(_ab[1]).y) / 2, hd = B.mixamorigHead.getWorldPosition(_ab[2]).y;
      this.lift = lerp(this.lift, clamp(Math.max(w + SWIM.shoulder - sh, w + SWIM.head * this.k - hd), -1.6, 1.6) * this.swimK, e(6));
    } else { this.lift = lerp(this.lift, 0, e(6)); this.swimFix = 0; }
    // the spear in both hands: carried, struck with or held across as the guard, over all of the above (spear.js), as far as
    // the rest of the body leaves it (not swimming, nor in a roll, a fall or at a meal; drawn, once it's over the shoulder)
    if (this.spear) {
      let room = 1 - this.swimK; for (const h of this.actions) if (h.C.ready && !KEEPS_SPEAR.has(h.name)) room = Math.min(room, 1 - h.w);
      if (st.equip) room *= st.equip.kind === 'equip' ? smooth(0.4, 0.75, st.equip.t) : 0;
      this.spear.update(dt, st, W.w, clamp(room, 0, 1), Math.min(1, jumpT * 8) * (1 - this.fallK));
    }
    this.wrap.position.y += this.lift;
    // feet on the real ground: the hips drop for the lower foot, the legs bend, planted feet follow the slope
    if (st.ground) {
      this.ik ||= new FootIK(B, st.ground);
      this.wrap.position.y += this.ik.plan(dt, st.rootY, st.onGround && !st.swimming && jumpT === 0 && this.noFeet < 0.5 && this.fallK < 0.5);
      this.root.updateMatrixWorld(true); this.ik.solve(st.rootY);
    }
    if (this.upright) this.carry(this.upright);
    this.cape?.update(dt); this.lastY = this.root.rotation.y;
  }
  // The points watched for the floor: every so many of the vertices of what shows (the body, its hair, what it wears:
  // chosen again when that changes, show), each with the bone that moves it most
  fitBody() {
    this.skin = [];
    const meshes = Object.values(this.parts).filter((m) => m.isSkinnedMesh && m.visible), total = meshes.reduce((n, m) => n + m.geometry.attributes.position.count, 0), every = Math.max(1, Math.round(total / 500));
    for (const m of meshes) {
      const SI = m.geometry.attributes.skinIndex, SW = m.geometry.attributes.skinWeight;
      for (let i = 0; i < m.geometry.attributes.position.count; i += every) { let best = 0, bw = -1; for (let k = 0; k < 4; k++) if (SW.getComponent(i, k) > bw) { bw = SW.getComponent(i, k); best = SI.getComponent(i, k); } this.skin.push({ m, i, bone: m.skeleton.bones[best] }); }
    }
  }
  // How far the body must be lifted (metres, ≥ 0) for none of the watched skin to go under floorAt(x, z) (taken under
  // each point's bone), the bones' world matrices current
  floorLift(floorAt) {
    if (!this.skin) this.fitBody(); let want = 0; const floors = new Map(), done = new Set();
    for (const p of this.skin) {
      if (!done.has(p.m)) { p.m.skeleton.update(); done.add(p.m); }   // (the skinning matrices as the bones stand now)
      let f = floors.get(p.bone); if (f === undefined) { p.bone.getWorldPosition(_fa); floors.set(p.bone, (f = floorAt(_fa.x, _fa.z))); }
      p.m.getVertexPosition(p.i, _fa).applyMatrix4(p.m.matrixWorld); want = Math.max(want, f + 0.01 - _fa.y);
    }
    return want;
  }
  // Nothing through the floor (floorLift): while an action with the feet off the ground plays, the body is lifted at
  // once as far as it needs, and let down eased. The floor is the ground where each point is, or the flat floor the hero
  // rests on (st.floorY: a bed's top)
  keepAboveFloor(dt, st) {
    let want = 0;
    // (anything much higher than where the hero stands, a gravestone, a wall's foot, is beside the body, not under it)
    if (this.noFeet > 0.01 && st.rootY !== undefined) { this.root.updateMatrixWorld(true); want = this.floorLift((x, z) => st.floorY ?? (st.ground ? Math.min(st.ground(x, z, st.rootY), st.rootY + 0.25) : st.rootY)); }
    this.floorUp = want > this.floorUp ? want : lerp(this.floorUp, want, Math.min(1, dt * 6));
    this.wrap.position.y += this.floorUp;
  }
  // The cycles hold the hips turned each its own way (seen from above: the walk 5° right, backing up 30° left, the strafes
  // 65 to 80° towards where they go, the guard and the bow's stance 55 to 90° right), so a quick crossfade between two of
  // them (the legs going round as the hero turns to his aim, or back to where he goes when the aim ends) swung the hips
  // and all above them round by up to 100° in a frame or two. The hips' turn is eased instead (HIPS_EASE: how quickly,
  // and the most a second), the thighs turned back by as much so the legs step as their clips have them
  easeHips(dt, w) {
    const Hb = this.bones.mixamorigHips; if (!Hb) return; let x = 0, z = 0;
    for (const n in w) { const a = this.meanYaw(CLIPS[n]); if (a !== null) { x += Math.sin(a) * w[n]; z += Math.cos(a) * w[n]; } }
    if (Math.hypot(x, z) < 0.2) { this.hipsY = null; return; }
    const want = Math.atan2(x, z) + this.twist; if (this.hipsY === null || this.hipsY === undefined || !dt) { this.hipsY = want; return; }
    const d0 = angDiff(want, this.hipsY), step = Math.sign(d0) * Math.min(Math.abs(d0) * Math.min(1, dt * HIPS_EASE.k), HIPS_EASE.max * dt);
    this.hipsY = angDiff(this.hipsY + step, 0); const d = angDiff(this.hipsY, want); if (Math.abs(d) < 0.005) return;
    Hb.rotateOnWorldAxis(UPV, d); _us[2].setFromAxisAngle(UPV, -d);
    for (const s of ['Left', 'Right']) { const b = this.bones[`mixamorig${s}UpLeg`]; if (b) turnWorld(b, _us[2]); }
  }
  // a clip's hips' mean turn about the upright (radians, in the model; null if they lie too flat to tell: swimming)
  meanYaw(C) {
    if (!C?.ready) return null; const S = this.sampler(C); if (!S?.hipsQ) return null; if (S.yaw0 !== undefined) return S.yaw0;
    let x = 0, z = 0; for (let i = 0; i < 16; i++) { _sv.set(0, 0, 1).applyQuaternion(_hq.fromArray(S.hipsQ.interp.evaluate(C.dur * i / 16))); const l = Math.hypot(_sv.x, _sv.z); if (l > 0.3) { x += _sv.x / l; z += _sv.z / l; } }
    return (S.yaw0 = Math.hypot(x, z) > 4 ? Math.atan2(x, z) : null);
  }
  // A cycle's own time (0..1) at the shared step: each is offset so its left foot comes down at step 0; the old run
  // played backwards stands in for backing up while the moves aren't in
  phaseOf(n, ph) { const p = n === 'run' && this.runBack ? 1 - ph : ph; return (p + (this.offs[n] ?? 0) + 1) % 1; }
  // The base layer's weights for this frame (set on the mixer's actions, summing to one), and how fast the shared step
  // goes: { w (by clip), move (how much of it is a moving cycle), lead (the heaviest cycle, for footsteps), back, rate }
  base(dt, st, lib) {
    const C = CLIPS, speed = st.speed, w = {}, v = (n) => (C[n].rootSpeed > 30 ? C[n].rootSpeed * this.s : n === 'sprint' ? 7.2 : 3.9);
    const add = (n, x) => { if (x > 1e-4) w[n] = (w[n] || 0) + x; };
    const moveW = clamp(speed / (lib ? 0.9 : 2.2), 0, 1), water = this.swimK, ground = 1 - water, fall = ground * this.fallK, on = ground - fall;
    const stand = on * (1 - moveW), go = on * moveW, crouch = this.crouchK;
    // standing: breathing (the old held frame until it's in), the guard with a shield up, or crouched
    if (lib) { add('breathe', stand * (1 - crouch) * (1 - this.guardK)); add('guard', stand * (1 - crouch) * this.guardK); } else add('idle', stand);
    add('crouch', stand * crouch); add('fall', fall);
    // in the water: swimming when moving, treading water when not
    const sw = clamp(speed / 0.8, 0, 1); add('swim', water * sw); add('tread', water * (1 - sw));
    // moving: by the way the legs go against the facing, the cycle on either side of it (crossfading between the two
    // near the diagonals), the hips turned the rest of the way; by speed, the walk into the run (or a strafe walk into
    // the jog...), the sprint over both
    this.runBack = false;
    if (lib) {
      const a = (this.rel + Math.PI * 2) % (Math.PI * 2), q = a / (Math.PI / 2), i = Math.floor(q) % 4, t = q - Math.floor(q), x = smooth(0.3, 0.7, t);
      this.twist = (Math.PI / 2) * (t - x) * moveW;
      const dirs = [[i, 1 - x], [(i + 1) % 4, x]], band = (lo, hi) => clamp((speed - v(lo)) / (v(hi) - v(lo)), 0, 1);
      for (const [d, dw] of dirs) {
        if (dw < 1e-4) continue; const up = go * (1 - crouch) * dw, low = go * crouch * dw;
        if (d === 0) { const k = band('walk', 'run'); add('walk', up * (1 - k) * (1 - this.sprintW)); add('run', up * k * (1 - this.sprintW)); add('sprint', up * this.sprintW); add('crouchWalk', low); }
        if (d === 1) { const k = band('walkLeft', 'jogLeft'); add('walkLeft', up * (1 - k)); add('jogLeft', up * k); add('crouchLeft', low); }
        if (d === 2) { const k = band('walkBack', 'runBack'); add('walkBack', up * (1 - k)); add('runBack', up * k); add('crouchBack', low); }
        if (d === 3) { const k = band('walkRight', 'jogRight'); add('walkRight', up * (1 - k)); add('jogRight', up * k); add('crouchRight', low); }
      }
    } else {
      // (the old way: the run, played backwards to back up, the hips turned toward the way the legs go)
      const rel = st.moveRel || 0, back = Math.abs(rel) > 1.95; this.runBack = back; this.twist = 0;
      this.strafeA = lerp(this.strafeA, clamp(back ? angDiff(rel, Math.PI) : rel, -1.35, 1.35), Math.min(1, dt * 10));
      add('run', go * (C.sprint.ready ? 1 - this.sprintW : 1)); add('sprint', go * (C.sprint.ready ? this.sprintW : 0));
    }
    if (!lib && Math.abs(this.strafeA) > 0.01) this.twist = this.strafeA; else if (lib) this.strafeA = 0;
    // onto the mixer: any clip not in yet gives its weight to the old idle or the run
    let sum = 0;
    for (const n of Object.keys(w)) if (n !== 'idle' && !C[n]?.ready) { const to = CYCLES.some((c) => c[0] === n) && C.run.ready ? 'run' : 'idle'; w[to] = (w[to] || 0) + w[n]; delete w[n]; }
    for (const n in w) sum += w[n];
    if (sum < 1e-3) { w.idle = 1; sum = 1; }
    for (const n of new Set([...Object.keys(this.acts), ...Object.keys(w)])) {
      const a = this.acts[n] || this.act(n, n === 'idle' ? C.disarm : C[n], n === 'idle' ? 0.97 : undefined, CYCLES.some((c) => c[0] === n)); if (!a) continue;
      a.setEffectiveWeight((w[n] || 0) / sum);
      if (n === 'swim') a.timeScale = clamp(speed / Math.max(v('swim'), 0.3), 0.7, 1.6);
    }
    // the shared step: as fast as the blend of cycles, each at its own stride, covers the ground going by
    let cw = 0, len = 0, freq = 0, lead = null;
    for (const [n] of CYCLES) { const x = w[n]; if (!x) continue; if (!(n in this.offs)) this.offs[n] = this.footfalls(C[n])?.fwd.find((f) => f.side === 'Left')?.at ?? 0;
      cw += x; len += x * v(n) * C[n].dur; freq += x / C[n].dur; if (!lead || x > w[lead]) lead = n; }
    const f0 = cw ? freq / cw : 1, rate = cw ? clamp(speed / Math.max(len / cw, 0.05), f0 * 0.5, f0 * 1.8) : 0;
    this.weights = w;
    return { w: Object.fromEntries(Object.entries(w).map(([n, x]) => [n, x / sum])), move: cw / sum, lead, back: lead === 'run' && this.runBack, rate };
  }
  // Bow states: equip → ready → draw (hold LMB) → aim (full draw, held) → loose (let go: the follow-through) → lower → ready
  // → disarm; a draw let down (the guard raised, a roll) goes straight to lower. A loose holds the pose it let go from (fromC at fromT)
  poseBow(b, aimPt, sprinting, k = 1) {
    if (b.t < 0) return;
    const C = CLIPS, up = this.upperK, aimPh = (t) => Math.min(t / C.bowAim.dur, 1), pose = (c, t, w) => this.overlay(c, t, w * k, up, true);   // (k: how much of the pose is the bow's)
    if (b.st === 'equip') pose(C.bowEquip, b.t / BOW_DUR.equip, Math.min(1, b.t * 6));
    else if (b.st === 'disarm') pose(C.bowDisarm, b.t / BOW_DUR.disarm, Math.min(1, (BOW_DUR.disarm - b.t) * 5));
    // (held ready, in motion, the bow only part way into the arms; lowering eases into that, not dropping to it at the end;
    // drawing from ready eases up from it)
    const readyW = lerp(1, sprinting ? 0.15 : 0.3, up);
    if (b.st === 'ready') pose(C.bowDraw, 0, readyW);
    else if (b.st === 'draw') pose(C.bowDraw, Math.max(b.ph, b.from || 0), b.fromC ? 1 : lerp(readyW, 1, ss(b.t / BOW_DUR.blend)));
    else if (b.st === 'aim') pose(C.bowAim, aimPh(b.t), 1);
    else if (b.st === 'loose') pose(C[b.fromC] || C.bowDraw, b.fromT ?? 0, 1);
    else if (b.st === 'lower') pose(C.bowDraw, 0, lerp(1, readyW, ss(b.t / BOW_DUR.lower)));
    const fade = b.st === 'lower' ? 1 - ss(b.t / BOW_DUR.lower) : b.st === 'draw' ? 1 - ss(b.t / BOW_DUR.blend) : 0;
    if (b.fromC && fade > 0) pose(C[b.fromC], b.fromT, fade);
    const fromW = b.fromC === 'bowAim' ? 1 : ss((b.fromT - 0.6) / 0.3);
    const aimW = k * (b.st === 'aim' ? 1 : b.st === 'draw' ? ss((b.ph - 0.6) / 0.3) : b.st === 'loose' ? fromW : b.st === 'lower' && b.fromC ? (1 - ss(b.t / BOW_DUR.unaim)) * fromW : 0);
    // (lowered, the aim lets go of the body at once (BOW_DUR.unaim), and meanwhile goes round with the hero as he turns back to
    // where he walks: held where it was in the world, or let go of slowly, it kept the chest there as he turned under it,
    // then let go of it all at once)
    if (b.st === 'lower' && aimPt) { const r = this.root, y = r.rotation.y; if (!b.aimAt) { const dx = aimPt.x - r.position.x, dz = aimPt.z - r.position.z; b.aimAt = { y: this.lastY ?? y, x: dx, z: dz, h: aimPt.y - r.position.y }; }   // (the facing it was aimed from: the frame before, he may have turned since)
      const a = b.aimAt, t = y - a.y, c = Math.cos(t), sn = Math.sin(t); aimPt = _aimV.set(r.position.x + a.x * c + a.z * sn, r.position.y + a.h, r.position.z - a.x * sn + a.z * c); }
    if (aimW > 0.01 && aimPt) this.aimUpperBody(aimPt, aimW);
    // (let go, the string hand flies back past the cheek and comes to rest: further the fuller the draw was)
    if (b.st === 'loose') this.releaseKick(k * fromW * (0.4 + 0.6 * (b.f ?? 1)) * (b.t < 0.05 ? b.t / 0.05 : Math.max(0, 1 - (b.t - 0.05) / 0.17)));
  }
  // The string hand thrown back along the arrow's line (from the bow hand through it) by up to RELEASE metres, k of it, by
  // turning the upper arm about the shoulder
  releaseKick(k) {
    const Bn = this.bones, A = Bn.mixamorigRightArm, R = Bn.mixamorigRightHand, L = Bn.mixamorigLeftHand; if (!A || !R || !L || k <= 0.001) return;
    const s = A.getWorldPosition(_rk[0]), h = R.getWorldPosition(_rk[1]), back = _rk[2].copy(h).sub(L.getWorldPosition(_rk[3])).normalize();
    const cur = _rk[3].copy(h).sub(s), want = _rk[4].copy(cur).addScaledVector(back, RELEASE * this.k * k).normalize(); cur.normalize();
    const d = _rq[0].setFromUnitVectors(cur, want), pq = A.parent.getWorldQuaternion(_rq[1]).invert(), wq = A.getWorldQuaternion(_rq[2]);
    A.quaternion.copy(pq.multiply(d.multiply(wq)));
  }

  // Turn the spine (split over two joints) so the line string hand → bow hand points at the target. Only so far: a
  // target well off to the side or behind (the aim let go, the hero turning back to where he walks) would bend the body
  // over and wheel it round, the shortest turn there being any way at all; past AIM_REACH it is let go
  aimUpperBody(target, w) {
    const Bn = this.bones, R = Bn.mixamorigRightHand, L = Bn.mixamorigLeftHand; if (!R || !L) return;
    for (const [bone, part] of [[Bn.mixamorigSpine1, 0.5], [Bn.mixamorigSpine2, 1]]) {
      const r = R.getWorldPosition(_ab[0]), cur = L.getWorldPosition(_ab[1]).sub(r).normalize(), want = _ab[2].copy(target).sub(r).normalize(), off = cur.angleTo(want);
      const d = _ab[3].identity().slerp(_ab[4].setFromUnitVectors(cur, want), w * part * (1 - smooth(AIM_REACH[0], AIM_REACH[1], off)));
      const pq = bone.parent.getWorldQuaternion(_ab[5]).invert(), wq = bone.getWorldQuaternion(_ab[4]);
      bone.quaternion.copy(pq.multiply(d.multiply(wq)));
    }
  }
}

