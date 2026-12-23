// The black-figure icon set (icon-set.js) plus the things the open world adds: new materials, food, tools, weapons,
// armour and the condition badges. Where the item's own 3D model has been pictured (tools/assets/icons.mjs: pack art,
// in the git-ignored assets/ui/pack/, listed in its index.json) icon() shows that picture instead; glyph() always draws,
// for symbols that must stay symbols (conditions, the map, patch notes).
import { ICONS, K, R, C, G, O, L, icon as glyph, iconImg } from './icon-set.js';

const inc = (d, w = 1.6) => `<path d="${d}" fill="none" stroke="${C}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const fill = (d, c = K) => `<path d="${d}" fill="${c}"/>`;
const ln = (d, c = K, w = 3) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const circ = (x, y, r, c = K) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const owlOf = (body, mark, pupil) => { const cut = (d, w = 1.3) => ln(d, mark, w);
  return fill('M27 4 C17 4 11 10 11 18 C11 23 13 27 16 30 C12 37 13 46 18 51 C21 54 25 55 29 55 L36 52 L58 60 C56 47 51 36 42 29 C44 26 45 22 44 18 C43 10 37 4 27 4z', body)   // (head, breast, the long back, the tail)
    + fill('M20 53 L19 60 H12 L11 62 H25 L25 54z M28 54 L28 60 H22 L21 62 H34 L33 54z', body)
    + cut('M36 28 C46 31 52 41 57 57', 1.6) + cut('M35 31 C31 38 32 45 37 50', 1.6) + cut('M39 35 C44 38 47 43 49 49 M37 40 C41 42 44 46 46 51 M43 35 C48 40 51 46 53 53', 1.1)   // (the folded wing, its long feathers)
    + [[17, 36], [22, 36], [27, 36], [19.5, 40], [24.5, 40], [18, 44], [23, 44], [28, 44], [21, 48], [26, 48]].map(([x, y]) => cut(`M${x - 1.5} ${y} q1.5 2 3 0`, 1.1)).join('')
    + circ(20, 18, 6.6, mark === K ? K : C) + circ(34.5, 18, 6.6, mark === K ? K : C) + circ(20, 18, 4.7, G) + circ(34.5, 18, 4.7, G) + circ(20.6, 18, 2.9, pupil) + circ(33.9, 18, 2.9, pupil)
    + fill('M8 7 L27.2 17.5 L46.5 7 C41 6 35 6.5 27.2 12.5 C20 6.5 14 6 8 7z', body) + cut('M12 9.4 L27.2 18 L42.5 9.4', 1.2)   // (the brow)
    + fill('M27.2 18 L24.4 23 L27.2 30 L30 23z', mark === K ? K : C) + cut('M14 26 C17 31 23 32 25 30 M40.5 26 C38 31 32 32 29.5 30', 1.1); };
const ell = (x, y, rx, ry, c = K, a = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" transform="rotate(${a} ${x} ${y})"/>`;

Object.assign(ICONS, {
  fiber: ln('M18 54 q4 -22 -2 -44 M26 54 q2 -24 4 -46 M34 54 q0 -22 8 -42 M42 54 q-2 -20 10 -38', K, 2.6) + fill('M14 40 h34 v7 h-34z', O) + ln('M14 40 h34 v7 h-34z', K, 2),
  log: fill('M6 26 h46 a8 10 0 0 1 0 20 h-46z') + ell(52, 36, 8, 10, O) + inc('M52 30 a3 5 0 1 1 -0.1 0 M52 27 a6 9 0 0 1 3 9', 1.3) + inc('M12 32 h30 M16 40 h22', 1.2),
  leather: fill('M10 18 q12 -8 22 0 q10 -8 22 0 q-4 16 2 30 q-14 6 -24 -2 q-12 8 -24 2 q6 -14 2 -30z', O) + ln('M10 18 q12 -8 22 0 q10 -8 22 0 q-4 16 2 30 q-14 6 -24 -2 q-12 8 -24 2 q6 -14 2 -30z', K, 2.4),
  lightstone: fill('M14 44 L22 18 L38 10 L52 24 L48 46 L30 54z', C) + ln('M14 44 L22 18 L38 10 L52 24 L48 46 L30 54z', K, 2.6) + ln('M22 18 L32 30 L38 10 M32 30 L30 54 M32 30 L52 24', K, 1.4),
  coal: fill('M10 44 q2 -16 16 -18 q6 -12 18 -6 q12 4 10 18 q-2 12 -18 12 q-22 4 -26 -6z') + inc('M20 38 l6 -4 M34 30 l6 2 M30 46 l8 -2', 1.2),
  resin: fill('M32 8 q14 20 14 32 a14 14 0 1 1 -28 0 q0 -12 14 -32z', G) + ln('M32 8 q14 20 14 32 a14 14 0 1 1 -28 0 q0 -12 14 -32z', K, 2.4) + fill('M26 36 q-2 8 4 12 q-8 -2 -4 -12z', C),
  feather: fill('M50 8 q-30 6 -36 40 l4 2 q20 -14 32 -42z') + ln('M12 56 L44 16', C, 1.4) + inc('M24 38 l-6 -2 M30 30 l-6 -3 M36 22 l-5 -3 M28 40 l2 6 M34 32 l3 5', 1),
  flower: ln('M32 60 Q30 44 32 30', L, 3) + [0, 1, 2, 3, 4, 5].map((i) => { const a = i / 6 * Math.PI * 2; return ell(32 + Math.cos(a) * 9, 20 + Math.sin(a) * 9, 7, 4, G, a * 57.3); }).join('') + circ(32, 20, 5) + fill('M32 46 q-12 -2 -14 -10 q10 0 14 10z', L),
  seed: ell(24, 34, 9, 13, K, -20) + ell(42, 30, 7, 10, O, 25) + ln('M42 30 m-7 0 a7 10 25 1 0 14 0 a7 10 25 1 0 -14 0', K, 2) + inc('M22 26 q4 8 2 16', 1.2),
  cone: ell(32, 34, 13, 20) + [-12, -4, 4, 12].map((y) => inc(`M21 ${34 + y} q11 5 22 0`, 1.3)).join('') + ln('M32 14 L32 6', K, 3),
  trophy: fill('M18 10 h28 v6 q10 0 10 10 q0 10 -12 10 q-4 8 -10 10 v6 h8 v6 h-24 v-6 h8 v-6 q-6 -2 -10 -10 q-12 0 -12 -10 q0 -10 10 -10z', G) + ln('M18 10 h28 v14 q0 14 -14 18 q-14 -4 -14 -18z', K, 2.4) + inc('M24 18 v8 q2 6 8 8', 1.4),
  heart: fill('M32 56 Q8 40 8 24 Q8 12 20 12 Q28 12 32 20 Q36 12 44 12 Q56 12 56 24 Q56 40 32 56z', L) + ln('M32 20 Q30 34 32 54 M32 34 l-10 -6 M32 42 l10 -8', K, 2) + fill('M44 18 q6 0 6 6 q-2 -3 -6 -6z', C),
  olive: ell(26, 36, 10, 14, L, -25) + ell(42, 30, 9, 13, K, 20) + ln('M28 22 Q34 10 46 8', K, 2.4) + ell(48, 12, 7, 3, L, -20) + fill('M24 30 q-2 6 2 10 q-6 -2 -2 -10z', C),
  acorn: fill('M18 26 q14 -12 28 0 q2 6 -4 6 h-20 q-6 0 -4 -6z') + ln('M32 18 l2 -8', K, 3) + fill('M20 32 h24 q0 22 -12 26 q-12 -4 -12 -26z', O) + ln('M20 32 h24 q0 22 -12 26 q-12 -4 -12 -26z', K, 2.2) + inc('M22 26 h20', 1.2),
  tomato: circ(32, 36, 20, '#c4321f') + ln('M32 16 m-20 20 a20 20 0 1 0 40 0 a20 20 0 1 0 -40 0', K, 2.4) + fill('M32 22 l-12 -4 l8 -2 l-4 -8 l8 6 l8 -6 l-4 8 l8 2z', L) + ln('M32 14 L34 6', L, 3) + fill('M22 32 q-2 8 4 12 q-8 -2 -4 -12z', C),
  pomegranate: circ(32, 36, 20, R) + ln('M32 16 m-20 20 a20 20 0 1 0 40 0 a20 20 0 1 0 -40 0', K, 2.4) + fill('M24 18 l4 -10 l4 6 l4 -6 l4 10z') + fill('M24 30 q-2 10 6 16 q-10 -4 -6 -16z', C),
  cookedMeat: fill('M10 40 q-4 -20 16 -26 q16 -4 22 10 q4 10 -6 18 l-12 6 q-16 6 -20 -8z', O) + ln('M10 40 q-4 -20 16 -26 q16 -4 22 10 q4 10 -6 18 l-12 6 q-16 6 -20 -8z', K, 2.4) + fill('M38 40 l12 10 a4 4 0 1 1 4 5 a4 4 0 1 1 -5 4 l-11 -11z', C) + ln('M16 26 l12 10 M22 20 l10 8', K, 2),
  fish: fill('M8 32 q14 -16 34 -6 l12 -10 v32 l-12 -10 q-20 10 -34 -6z') + circ(18, 30, 2.4, C) + inc('M28 24 q4 8 0 16 M34 26 q3 6 0 12', 1.2),
  cookedFish: fill('M8 32 q14 -16 34 -6 l12 -10 v32 l-12 -10 q-20 10 -34 -6z', O) + ln('M8 32 q14 -16 34 -6 l12 -10 v32 l-12 -10 q-20 10 -34 -6z', K, 2.4) + ln('M22 24 l8 16 M32 24 l6 12', K, 2),
  spoiled: fill('M10 40 q-4 -20 16 -26 q16 -4 22 10 q4 10 -6 18 l-12 6 q-16 6 -20 -8z', '#5d6b3a') + ln('M10 40 q-4 -20 16 -26 q16 -4 22 10 q4 10 -6 18 l-12 6 q-16 6 -20 -8z', K, 2.4) + circ(22, 30, 3, K) + circ(32, 38, 2, K) + ln('M44 10 q4 -4 0 -8 M52 14 q4 -4 0 -8', L, 2),
  hoe: ln('M14 58 L44 12', K, 5) + fill('M38 10 l18 4 l-2 8 l-14 -4z') + inc('M18 52 L42 16', 1),
  torch: ln('M28 60 L34 28', K, 5) + fill('M28 30 h12 l-2 6 h-8z', O) + fill('M34 4 q12 10 6 22 h-12 q-6 -12 6 -22z', R) + fill('M34 12 q6 6 2 14 h-6 q-2 -8 4 -14z', G),
  pickaxe: ln('M30 60 L34 14', K, 5) + fill('M8 22 q24 -16 48 0 l-2 4 q-22 -10 -44 0z') + inc('M12 20 q20 -10 40 0', 1.2) + `<rect x="29" y="12" width="9" height="9" fill="${R}"/>`,
  dagger: ln('M14 50 L22 42', K, 6) + fill('M20 40 L50 10 L54 14 L24 44z') + inc('M24 38 L48 14', 1.1) + ln('M14 36 L28 50', K, 4) + circ(12, 52, 3.4, R),
  club: fill('M12 56 L20 48 L46 10 q10 -4 10 6 L26 54 L18 60z') + inc('M24 46 L46 16', 1.2) + circ(46, 14, 2, C) + circ(40, 24, 2, C) + circ(50, 18, 1.6, C),
  spear: ln('M8 58 L48 18', K, 4) + fill('M44 14 L58 4 L54 22 L48 20z') + inc('M50 14 L55 8', 1.2) + `<rect x="38" y="24" width="7" height="5" fill="${R}" transform="rotate(-45 41 26)"/>`,
  shield: circ(32, 32, 24) + ln('M32 8 m-24 24 a24 24 0 1 0 48 0 a24 24 0 1 0 -48 0', G, 2.4) + circ(32, 32, 7, R) + inc('M32 14 v8 M32 42 v8 M14 32 h8 M42 32 h8', 1.4),
  towerShield: fill('M14 6 h36 v40 q-6 12 -18 14 q-12 -2 -18 -14z') + inc('M20 12 h24 v32 q-4 9 -12 11 q-8 -2 -12 -11z', 1.4) + circ(32, 28, 5, R),
  // (the pelta: a crescent cut from a round hide shield, its rim pale lightstone; a leaf-bladed sword, the blade pale)
  pelta: fill('M12 14 q-8 18 2 36 q10 12 26 10 q14 -4 18 -18 q2 -14 -6 -24 q-8 8 -20 8 q-12 0 -20 -12z') + ln('M12 14 q-8 18 2 36 q10 12 26 10 q14 -4 18 -18 q2 -14 -6 -24 q-8 8 -20 8 q-12 0 -20 -12z', C, 2.4) + circ(32, 38, 5, R),
  swordLight: fill('M50 8 L56 14 L28 44 L22 40z', C) + ln('M50 8 L56 14 L28 44 L22 40z', K, 1.8) + ln('M16 34 L32 50', K, 4.5) + ln('M22 44 L12 54', K, 5) + circ(10, 56, 3.4, G),
  arrow: ln('M8 56 L50 14', K, 3) + fill('M46 10 L58 6 L54 18z') + fill('M8 56 l-2 -10 l8 6z M8 56 l10 2 l-6 -8z', R),
  helmet: fill('M10 40 q0 -28 22 -30 q22 2 22 30 v8 h-10 v-12 q-4 -4 -12 -4 q-8 0 -12 4 v12 h-10z') + fill('M26 10 q6 -8 14 -4 q-4 2 -6 8z', R) + inc('M16 34 q16 -8 32 0', 1.4),
  armor: fill('M14 10 l10 -2 q8 6 16 0 l10 2 l6 14 l-8 4 v26 h-32 v-26 l-8 -4z') + inc('M24 26 h16 M22 34 h20 M22 42 h20', 1.3) + fill('M26 8 q6 6 12 0 l-2 6 q-4 2 -8 0z', R),
  legs: fill('M16 8 h32 l-2 18 l-4 30 h-8 l-2 -26 l-2 26 h-8 l-4 -30z') + inc('M20 16 h24 M24 36 v12 M40 36 v12', 1.3),
  cape: fill('M18 8 h28 q6 22 10 48 q-12 -6 -24 -2 q-12 -4 -24 2 q4 -26 10 -48z', R) + ln('M18 8 h28 q6 22 10 48 q-12 -6 -24 -2 q-12 -4 -24 2 q4 -26 10 -48z', K, 2.4) + ln('M18 10 h28', G, 3),
  // condition badges
  rested: fill('M8 40 q0 -10 10 -10 h30 q8 0 8 8 v8 h-48z') + `<rect x="6" y="46" width="52" height="5" fill="${K}"/>` + inc('M40 10 h10 l-10 10 h10', 2),
  roof: fill('M4 30 L32 8 L60 30 h-8 v24 h-40 v-24z') + fill('M26 54 v-14 h12 v14z', C) + inc('M10 28 L32 12 L54 28', 1.3),
  wet: fill('M32 6 q18 24 18 34 a18 18 0 1 1 -36 0 q0 -10 18 -34z', '#3d6a8a') + ln('M32 6 q18 24 18 34 a18 18 0 1 1 -36 0 q0 -10 18 -34z', K, 2.4) + fill('M24 38 q-2 10 6 14 q-10 -2 -6 -14z', C),
  smoke: fill('M14 50 a10 10 0 0 1 2 -19 a12 12 0 0 1 22 -6 a10 10 0 0 1 14 12 a8 8 0 0 1 -2 13z', '#6d6964') + fill('M22 22 a7 7 0 0 1 12 -8 a6 6 0 0 1 8 5', '#8c8781'),
  cold: ln('M32 6 V58 M9 19 L55 45 M9 45 L55 19', '#3d6a8a', 4) + ln('M26 10 L32 16 L38 10 M26 54 L32 48 L38 54', '#3d6a8a', 3) + circ(32, 32, 5, C),
  freezing: ln('M32 6 V58 M9 19 L55 45 M9 45 L55 19', K, 5) + ln('M32 6 V58 M9 19 L55 45 M9 45 L55 19', '#8fc2e0', 2.4) + circ(32, 32, 7, '#8fc2e0'),
  stunned: [0, 1, 2, 3, 4].map((i) => { const a = i / 5 * Math.PI * 2; return fill(`M${32 + Math.cos(a) * 20} ${30 + Math.sin(a) * 10} l3 -6 l3 6 l-3 6z`, G); }).join('') + circ(32, 44, 12),
  zeus: fill('M38 4 L18 34 h12 L24 60 L48 26 h-12 L44 4z', G) + ln('M38 4 L18 34 h12 L24 60 L48 26 h-12 L44 4z', K, 2.2),
  blessing: Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2; return ln(`M${(32 + Math.cos(a) * 16).toFixed(1)} ${(32 + Math.sin(a) * 16).toFixed(1)} L${(32 + Math.cos(a) * 26).toFixed(1)} ${(32 + Math.sin(a) * 26).toFixed(1)}`, G, 2.6); }).join('') + circ(32, 32, 12, G) + fill('M34 22 L26 33 h5 L28 42 L38 30 h-5 L36 22z'),
  swift: fill('M10 32 q14 -18 40 -10 l-8 4 q8 2 12 8 q-26 -4 -44 -2z') + ln('M6 40 h20 M10 46 h14', K, 2.4),
  hammerBuild: ICONS.hammer,
  // the owl of Athens as the city struck her on its coins: standing, her body turned aside and her face to you, the brow low
  // over the eyes. (Her round toy of an owl went on 23 Dec: "very stupid… a little bit more serious".) owl: gold, on a
  // stronger creature's plate; athena: in black glaze, beside her words
  owl: owlOf(G, K, K), athena: owlOf(K, C, K),
  wall: `<rect x="8" y="10" width="48" height="44" fill="${K}"/>` + [16, 24, 32, 40, 48].map((x) => inc(`M${x} 12 V52`, 1.2)).join('') + `<rect x="8" y="10" width="48" height="5" fill="${O}"/>` + `<rect x="8" y="10" width="5" height="44" fill="${O}"/><rect x="51" y="10" width="5" height="44" fill="${O}"/>`,
  door: `<rect x="10" y="8" width="44" height="50" fill="${K}"/>` + `<rect x="20" y="18" width="24" height="40" fill="${O}"/>` + ln('M26 20 V56 M32 20 V56 M38 20 V56', K, 1.4) + circ(40, 38, 2, K),
  beam: `<rect x="27" y="4" width="10" height="56" fill="${K}"/>` + inc('M30 8 V56 M34 10 V52', 1) + ln('M10 50 L54 14', K, 6) + inc('M14 47 L50 18', 1),
  floor: fill('M4 40 L32 26 L60 40 L32 54z') + [0, 1, 2, 3].map((i) => inc(`M${11 + i * 7} ${36.5 - i * 3.5} L${39 + i * 7} ${50.5 - i * 3.5}`, 1.1)).join('') + fill('M4 40 v5 L32 59 L60 45 v-5 L32 54z', O),
  roofEnd: fill('M6 52 L32 12 L58 52z') + inc('M14 46 L32 20 L50 46z', 1.3) + `<rect x="4" y="52" width="56" height="5" fill="${O}"/>`,
  stairs: fill('M6 56 V46 H18 V36 H30 V26 H42 V16 H58 V56z') + inc('M8 52 H54 M20 42 H54 M32 32 H54 M44 22 H54', 1.1),
  fence: ln('M12 16 V56 M32 16 V56 M52 16 V56', K, 5) + ln('M6 28 H58 M6 44 H58', K, 4) + inc('M8 28 H56', 1),
  stockade: [10, 18, 26, 34, 42, 50].map((x, i) => fill(`M${x - 3.5} 58 V${16 + (i % 2) * 4} L${x} ${8 + (i % 2) * 4} L${x + 3.5} ${16 + (i % 2) * 4} V58z`)).join('') + ln('M6 30 H58 M6 46 H58', O, 3),
  gate: ln('M8 10 V58 M56 10 V58', K, 5) + fill('M12 18 H52 V54 H12z') + inc('M18 20 V52 M26 20 V52 M34 20 V52 M42 20 V52 M12 22 L52 50', 1.2),
  repair: ln('M16 54 L40 30', K, 6) + fill('M36 14 a12 12 0 1 0 14 14 l-8 -2 l-4 -4 z') + inc('M20 50 L38 32', 1),
});
// items with a model of their own share their kind's drawing
for (const [k, of] of Object.entries({ arrowLight: 'arrow', axeLight: 'axe', daggerLight: 'dagger', spearLight: 'spear', cretanBow: 'bow', dandelion: 'flower', moonflower: 'flower', oliveScrap: 'scroll', caveCarving: 'scroll',
  spoiledMeat: 'spoiled', spoiledFish: 'spoiled', throwerHelmet: 'helmet', cretanHelmet: 'helmet', corinthianHelmet: 'helmet', throwerArmor: 'armor', cretanArmor: 'armor', corinthianArmor: 'armor', throwerLegs: 'legs', cretanLegs: 'legs', corinthianLegs: 'legs',
  ...Object.fromEntries(['fox', 'deer', 'rabbit', 'boar', 'giant', 'minotaur', 'chimera'].map((a) => [a + 'Hide', 'hide'])) })) ICONS[k] = ICONS[of];

// The pictured models, if this copy of the game has them (the public one doesn't).
// Read before anything draws, so the first hotbar already shows them; without them the game looks as it always did.
const PACK = new URL('../../assets/ui/pack/', import.meta.url);
const pack = await fetch(new URL('index.json', PACK)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
const pictured = new Set(pack?.icons || []), v = encodeURIComponent(pack?.made || '');
// An item's picture, or its drawing. key: a more particular picture to prefer (a building piece's own, p_<id>)
function icon(name, cls = '', key) {
  const k = key && pictured.has(key) ? key : pictured.has(name) ? name : null;
  return k ? `<img class="ic pk ${cls}" src="${PACK.href}icons/${k}.webp?v=${v}" alt="" draggable="false">` : glyph(name, cls);
}

export { ICONS, icon, glyph, iconImg, K, R, C, G, O, L };
