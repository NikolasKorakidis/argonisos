// The Argo, drawn as on the side of a cup: a black ship on fired clay, a bench for every friend who may come, their shield
// hung on the rail before them in their own colour, and the vine that grew up her mast for Dionysos, a bunch of grapes on
// it for each who has come aboard. Only the drawing, as SVG; ui/party.js says who is on her. Figures as the Attic painters
// did them: black glaze with cut lines, a woman's skin in white, hair and beards touched with red.
const K = '#1c120c', R = '#8a2f18', C = '#f0e2c2', G = '#c9973a', O = '#c56b38';
const fill = (d, c = K, x = '') => `<path d="${d}" fill="${c}"${x}/>`;
const cut = (d, w = 2, c = C) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x, y, r, c = K) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const f1 = (v) => +v.toFixed(1);
// the stage everything here is placed on, and the rail the crew sit at
export const STAGE = [1920, 1080];
const RAIL = 640;

// ---- the devices on the shields, each inside a round of 34 about the middle
const petal = (n, r0, r1, w) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, b = Math.PI / n * w, p = (r, t) => `${f1(Math.sin(t) * r)} ${f1(-Math.cos(t) * r)}`; return `M${p(r0, a - b)}L${p(r1, a)}L${p(r0, a + b)}z`; }).join('');
const DEVICES = [
  // a star of eight rays
  fill(petal(8, 9, 34, 0.55)) + dot(0, 0, 11) + dot(0, 0, 5, C),
  // a bull's head, from the front
  fill('M-10 -14 C-24 -14 -32 -22 -30 -34 C-24 -27 -16 -25 0 -25 C16 -25 24 -27 30 -34 C32 -22 24 -14 10 -14 C22 -14 27 -10 28 -5 C20 -3 15 -4 12 -6 C11 6 9 14 8 22 C6 31 -6 31 -8 22 C-9 14 -11 6 -12 -6 C-15 -4 -20 -3 -28 -5 C-27 -10 -22 -14 -10 -14z') + cut('M-8 -7 l5 2 M8 -7 l-5 2 M-4 23 h.1 M4 23 h.1 M-5 -17 q5 5 10 0', 2.4),
  // a dolphin
  `<g transform="translate(-31 -16) scale(.31)">${dolphinBody()}</g>`,
  // a serpent, coiled
  `<path d="M-24 20 C-34 2 -14 -4 -2 4 C10 12 22 4 14 -6 C6 -14 -12 -8 -14 -18 C-15 -28 4 -31 16 -26" fill="none" stroke="${K}" stroke-width="7.5" stroke-linecap="round"/>` + fill('M12 -32 C22 -34 32 -28 33 -21 C26 -17 16 -18 11 -21z') + cut('M33 -21 l5 3 M33 -21 l5 -2', 1.6, R) + dot(22, -26, 1.8, C) + cut('M-22 14 l5 -4 M-8 2 l0 6 M8 6 l-2 -6 M-8 -13 l5 -3', 1.6),
  // a leaf of ivy
  fill('M0 -32 C6 -20 14 -19 27 -21 C24 -8 27 0 20 7 C12 12 5 12 2 13 L3 32 L-3 32 L-2 13 C-5 12 -12 12 -20 7 C-27 0 -24 -8 -27 -21 C-14 -19 -6 -20 0 -32z') + cut('M0 -22 V11 M0 6 L16 -11 M0 6 L-16 -11', 2),
  // the trident
  fill('M-3 34 V-6 H3 V34z M-4 -14 L0 -35 L4 -14 V-2 H-4z') + `<path d="M-20 -20 C-20 0 -10 0 0 0 C10 0 20 0 20 -20" fill="none" stroke="${K}" stroke-width="6"/>` + fill('M-26 -16 L-20 -33 L-14 -16z M26 -16 L20 -33 L14 -16z'),
  // the horned moon
  fill('M-8 -31 A32 32 0 1 0 31 8 A27 27 0 1 1 -8 -31z') + fill(petal(5, 4, 12, 0.6), K, ' transform="translate(13 -11)"'),
  // the owl
  fill('M-17 -30 C-10 -24 10 -24 17 -30 C22 -18 21 -8 18 0 C19 14 12 26 5 30 L0 35 L-5 30 C-12 26 -19 14 -18 0 C-21 -8 -22 -18 -17 -30z') + dot(-8, -13, 7, C) + dot(8, -13, 7, C) + dot(-8, -13, 3.2) + dot(8, -13, 3.2) + cut('M0 -9 l-2 5 h4z', 2) + cut('M-8 6 q3 4 6 0 M2 6 q3 4 6 0 M-5 13 q3 4 6 0 M-3 20 q3 4 6 0', 1.7)];
// (the same friend has the same device on every screen: it goes by their colour, which is theirs in the room; the
// multiplier is one that gives the room's eight colours a device each)
export const device = (colour) => { let h = 0; for (const c of String(colour).toLowerCase()) h = (h * 232 + c.charCodeAt(0)) >>> 0; return (h >>> 9) % DEVICES.length; };
export function shield(colour, r = 48) {
  const beads = Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2; return dot(f1(Math.cos(a) * 45.4), f1(Math.sin(a) * 45.4), 1.5, C); }).join('');
  return `<g transform="scale(${r / 50})">${dot(0, 0, 50)}${beads}${dot(0, 0, 40.5, colour)}<circle r="37" fill="none" stroke="${K}" stroke-width="1.6"/>${DEVICES[device(colour)]}</g>`;
}
// (small, for the lists: a drawing of its own)
export const emblem = (colour) => `<svg viewBox="-51 -51 102 102" aria-hidden="true">${shield(colour, 50)}</svg>`;

// ---- a hero from the waist up, facing the prow, where they sit at 0,0 on the rail; look: as the creator gave it
const HAIR = { black: '#2a1c14', darkBrown: '#2f1c12', brown: '#4a2a18', chestnut: '#6b2c18', auburn: '#7c2b16', copper: '#9a4522', darkBlond: '#a07a38', blond: '#cf9f49', grey: '#a79c88', white: '#e6dcc4' };
const LONG = new Set(['f1', 'f6', 'g1', 'g1b', 'g2', 'g3', 'g4', 'g7', 'g8', 'f3']), TAIL = new Set(['tail', 'hightail', 'ftail', 'wavestied', 'curlstied', 'm3']), BUN = new Set(['bun', 'fbun', 'bandbun', 'f2', 'f4', 'f5', 'g5', 'fgather']);
const HEAD = 'M-19 -104 C-29 -120 -26 -149 2 -152 C17 -153 26 -146 27 -136 L38 -119 C38 -116 34 -115 31 -115 L33 -109 L29 -106 C31 -97 25 -92 15 -92 L10 -91 L10 -78 L-14 -78 C-12 -90 -14 -98 -19 -104z';
const CLOAK = 'M-50 16 C-56 -34 -46 -72 -16 -84 C-6 -88 6 -88 14 -84 C34 -76 44 -50 47 16z';
export function hero(look, colour) {
  const l = look || {}, woman = l.body === 'woman', skin = woman ? C : K, hair = HAIR[l.hairColour] || HAIR.brown, line = woman ? K : C, bald = l.hair === 'none', H = l.hair || (woman ? 'f1' : 'curls');
  const seam = ['black', 'darkBrown', 'brown', 'chestnut', 'auburn'].includes(l.hairColour || 'brown') ? C : K;
  let s = `<path d="M60 26 V-172" stroke="${K}" stroke-width="5.5"/>` + fill('M60 -206 C70 -190 69 -180 62 -168 H58 C51 -180 50 -190 60 -206z') + cut('M60 -196 V-174', 1.6);   // (the spear, upright beside them)
  if (LONG.has(H)) s += fill('M-20 -142 C-40 -128 -42 -90 -36 -54 C-28 -46 -14 -48 -6 -58 C-12 -80 -4 -100 -8 -124z', hair) + cut('M-24 -124 C-33 -104 -33 -82 -29 -58 M-17 -112 C-24 -96 -23 -78 -19 -58', 1.7, seam);
  if (TAIL.has(H)) s += fill('M-18 -138 C-44 -144 -50 -116 -42 -80 C-38 -92 -32 -104 -18 -118z', hair) + cut('M-24 -130 C-38 -126 -40 -108 -38 -92', 1.7, seam) + dot(-21, -128, 4.5, R);
  if (BUN.has(H)) s += dot(-29, -128, 13, hair) + cut('M-37 -132 q8 -8 16 0 M-37 -124 q8 7 15 1', 1.7, seam);
  s += fill(HEAD, skin) + (woman ? cut('M27 -136 L38 -119 C38 -116 34 -115 31 -115 L33 -109 L29 -106 C31 -97 25 -92 15 -92 L10 -91 L10 -80', 2.2, K) : '');
  s += fill(CLOAK, colour, ` style="fill:color-mix(in srgb, ${colour} 86%, #7a4a24)" stroke="${K}" stroke-width="3.5"`) + cut('M-14 -83 C-24 -52 -28 -20 -26 14 M-2 -86 C-8 -54 -10 -18 -6 14 M-34 -66 C-42 -36 -42 -8 -41 14 M12 -84 C-2 -78 -14 -80 -18 -82', 2.6, K);
  s += `<path d="M20 -62 C34 -50 42 -42 48 -36 L60 -66" fill="none" stroke="${K}" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>` + `<path d="M20 -62 C34 -50 42 -42 48 -36 L60 -66" fill="none" stroke="${skin}" stroke-width="${woman ? 12.5 : 14}" stroke-linecap="round" stroke-linejoin="round"/>` + dot(60, -68, 9.5, K) + dot(60, -68, woman ? 7.4 : 8.6, skin) + cut('M55 -71 h10 M55 -66 h10', 1.5, line) + dot(9, -78, 6, G) + dot(9, -78, 2.2, K);   // (the arm and the fist on the spear, the pin of the cloak)
  if (!bald) {
    const crop = H === 'm7' ? 'M-20 -106 C-30 -122 -24 -142 -10 -147 C-8 -136 -6 -128 -4 -120 L-6 -108 C-10 -104 -15 -102 -20 -106z' : 'M-20 -103 C-32 -122 -27 -154 3 -156 C19 -157 29 -148 28 -137 C18 -141 9 -139 3 -132 C-1 -127 1 -120 -3 -116 L-7 -104 C-11 -101 -16 -100 -20 -103z';
    s += fill(crop, hair, ` stroke="${K}" stroke-width="1.6"`) + cut(H === 'curls' || H === 'f6' || H === 'g8' ? 'M-20 -112 q5 -5 8 0 M-22 -124 q5 -6 9 0 q4 -6 8 0 M-19 -136 q5 -6 9 0 q5 -7 9 -1 M-8 -148 q5 -5 9 0 q5 -6 10 0' : 'M-16 -108 C-22 -124 -16 -143 6 -148 M-9 -110 C-14 -124 -6 -139 16 -145', 1.7, seam);
  } else if (!woman) s += cut('M-16 -112 C-22 -128 -14 -146 4 -147', 1.6);
  const long = ['long', 'philosopher', 'whiskers'].includes(l.beard);
  if (!woman && l.beard && l.beard !== 'none') s += l.beard === 'moustache' ? fill('M30 -114 C24 -117 16 -114 13 -106 C19 -109 25 -109 31 -109z', hair) : fill(long ? 'M-3 -117 C2 -110 10 -109 18 -110 L31 -109 L30 -104 C36 -92 34 -78 30 -66 C18 -72 4 -84 -3 -100z' : 'M-3 -117 C2 -110 10 -109 18 -110 L31 -109 L30 -104 C35 -96 32 -87 26 -82 C14 -84 2 -92 -3 -104z', hair === HAIR.black || hair === HAIR.darkBrown ? '#45210f' : hair, ` stroke="${K}" stroke-width="1.6"`) + cut(long ? 'M4 -103 C9 -92 16 -84 24 -77 M13 -104 C17 -94 23 -88 29 -82' : 'M4 -103 C8 -96 14 -91 21 -88 M14 -104 C17 -98 22 -94 28 -92', 1.5, seam);
  s += woman ? fill('M10 -126 C15 -132 22 -132 27 -127 C21 -122 15 -122 10 -126z', C, ` stroke="${K}" stroke-width="1.8"`) + dot(19, -127, 2.8) + cut('M9 -136 C15 -140 21 -140 26 -137', 2, K) + cut('M25 -108 l7 -1', 1.8, R) : dot(18, -127, 5.6, C) + dot(18.6, -127, 3.4, K) + dot(18.6, -127, 1.4, R) + cut('M10 -136 C15 -140 21 -140 26 -137', 1.8) + (l.beard && !['none', 'chops'].includes(l.beard) ? '' : cut('M24 -109 l7 -.6', 1.6));
  s += cut('M-3 -122 c-6 -2 -8 5 -4 8 c3 2 6 0 5 -4', 1.8, woman ? K : C);   // (the ear)
  if (l.wreath && l.wreath !== 'none') { const c = l.wreath === 'golden' ? '#dcae4c' : '#7c8a3c'; for (let i = 0; i < 7; i++) { const t = i / 6, x = -23 + t * 49, y = -131 - Math.sin(t * 2.4 + 0.35) * 13; s += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="8.5" ry="3.8" fill="${c}" stroke="${K}" stroke-width="1.2" transform="rotate(${f1(-52 + t * 92)} ${f1(x)} ${f1(y)})"/>`; } }
  else if (!bald) s += cut('M-25 -127 C-14 -137 8 -143 27 -139', 4.5, seam === C ? R : K);   // (a ribbon round the hair)
  return s;
}
// nobody there yet: how the painter roughs a figure in before the glaze goes on
const SKETCH = `<g fill="#5d2a10" fill-opacity=".16" stroke="#5d2a10" stroke-opacity=".62" stroke-width="2.4" stroke-dasharray="9 7" stroke-linecap="round"><path d="${HEAD}"/><path d="${CLOAK}"/></g>`;
const BLANK = `<circle r="47" fill="#a85a2c" stroke="${K}" stroke-width="4"/><circle r="38" fill="none" stroke="#5d2a10" stroke-opacity=".6" stroke-width="2" stroke-dasharray="7 6"/>`;

// ---- the sea's beasts and the vine
function dolphinBody() { return fill('M0 56 C34 6 104 -8 156 30 C172 42 190 46 208 47 C194 58 174 62 156 61 C116 70 74 70 44 84 C38 98 22 108 2 110 C12 98 13 88 8 80 C-2 75 -14 75 -26 80 C-18 66 -10 60 0 56z M86 12 C84 -8 96 -22 116 -26 C108 -10 112 2 122 12z M112 62 C106 84 92 94 74 98 C86 84 88 74 88 64z') + cut('M30 66 C70 48 120 52 160 52', 3.4) + dot(160, 40, 4.4, C) + cut('M178 48 l22 0', 2.6); }
const dolphin = (x, y, s, turn, flip = 1) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s * flip} ${s})">${dolphinBody()}</g>`;
const LEAF = 'M0 0 C-5 -7 -14 -5 -21 -10 C-16 -15 -18 -21 -14 -27 C-9 -25 -6 -27 0 -37 C6 -27 9 -25 14 -27 C18 -21 16 -15 21 -10 C14 -5 5 -7 0 0z';
const leaf = (x, y, a, s = 1) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${fill(LEAF)}${cut('M0 -3 V-28 M0 -8 L-13 -12 M0 -8 L13 -12', 1.6, O)}</g>`;
const bunch = (x, y) => { let s = `<path d="M${x} ${y - 20} V${y}" stroke="${K}" stroke-width="3"/>`; for (const [r, n] of [[0, 4], [1, 5], [2, 4], [3, 3], [4, 2], [5, 1]]) for (let i = 0; i < n; i++) { const a = x + (i - (n - 1) / 2) * 15, b = y + r * 13; s += dot(f1(a), b, 8.6) + `<path d="M${f1(a - 4)} ${b - 2} a5 5 0 0 1 5 -4" fill="none" stroke="${O}" stroke-width="1.8" stroke-linecap="round"/>`; } return s; };
// where a bunch may hang, one side and then the other; the nth comes with the nth friend
const BUNCH = [[416, 210], [1504, 210], [506, 178], [1414, 178], [336, 232], [1584, 232], [452, 322], [1468, 322]];
function vine() {
  const half = (m) => { const X = (x) => (m ? 1920 - x : x), A = (a) => (m ? -a : a);
    return cut(`M960 150 C${X(900)} 92 ${X(700)} 116 ${X(590)} 142 C${X(470)} 170 ${X(372)} 150 ${X(306)} 214 C${X(276)} 246 ${X(272)} 292 ${X(300)} 316`, 6, K) + cut(`M${X(470)} 160 C${X(430)} 210 ${X(448)} 260 ${X(478)} 286 M${X(590)} 142 C${X(560)} 176 ${X(548)} 190 ${X(556)} 214 c4 12 18 8 14 -3`, 4, K) + cut(`M${X(372)} 176 c${A(-6)} -26 ${A(-34)} -30 ${A(-38)} -12 c${A(-2)} 10 ${A(12)} 14 ${A(14)} 4`, 3, K)
      + [[840, 112, 8, 0.95], [742, 116, -14, 1], [664, 126, 12, 0.9], [560, 150, 165, 0.95], [532, 158, -18, 1.05], [430, 164, 10, 1], [352, 178, -48, 1], [288, 246, -82, 0.95], [462, 262, -78, 0.85], [478, 290, 138, 0.95], [300, 318, 160, 0.9], [886, 122, 162, 0.7]].map(([x, y, a, s]) => leaf(X(x), y, A(a), s)).join(''); };
  return half(false) + half(true);
}

// ---- the ship herself
const HULL = `M450 782 C300 782 186 712 168 572 C156 462 188 366 282 330 C268 352 262 364 262 378 C226 424 222 492 240 548 C258 606 318 ${RAIL} 410 ${RAIL} H1492 V598 H1606 C1640 580 1652 540 1634 492 C1684 530 1694 610 1676 672 C1700 686 1738 692 1786 696 L1772 710 L1792 716 L1772 724 L1788 738 C1732 742 1700 752 1668 782z`;
function hull() {
  let s = fill('M282 330 C318 318 346 334 350 362 C332 348 312 352 300 366 C326 362 344 378 342 402 C326 386 304 384 288 394 C274 388 264 384 262 378z') + fill(HULL);   // (the stern's plume, then the hull in one)
  s += cut(`M224 556 C246 626 316 ${RAIL + 16} 412 ${RAIL + 16} H1650 M206 628 C250 722 340 768 470 768 H1650`, 2.4) + cut(`M412 ${RAIL + 22} H1648`, 1.4) + cut('M212 440 C206 500 212 552 232 596', 2);
  s += cut('M1506 612 H1600 M1520 612 V636 M1540 612 V636 M1560 612 V636 M1580 612 V636', 2);   // (the rail of the foredeck)
  s += `<g transform="translate(1612 700)">${fill('M-52 4 C-30 -26 16 -32 50 -6 C28 22 -20 30 -52 4z', C)}${cut('M-64 8 C-34 -38 22 -42 62 -8', 3)}${dot(2, -4, 20)}${dot(2, -4, 14, '#c8542a')}${dot(2, -4, 7.5)}${dot(6, -8, 2.4, C)}</g>`;   // (the eye she sees her way by)
  s += cut('M1716 702 C1730 704 1744 704 1760 706 M1712 720 H1758 M1716 733 L1760 730', 2);   // (the ram)
  // the steering oar over her quarter
  s += `<path d="M330 560 L228 800" stroke="${C}" stroke-width="13" stroke-linecap="round"/><path d="M330 560 L228 800" stroke="${K}" stroke-width="8.5" stroke-linecap="round"/>` + fill('M250 742 C222 760 196 812 196 850 L222 858 C240 832 258 790 266 752z', K, ` stroke="${C}" stroke-width="2.4"`);
  return s;
}
const OARS = Array.from({ length: 10 }, (_, i) => { const x = 520 + i * 108; return `<path d="M${x} 760 L${x - 58} 862" stroke="${K}" stroke-width="8" stroke-linecap="round"/>` + fill(`M${x - 46} 828 l-28 52 l16 8 l22 -54z`); }).join('');

// where bench i of n is, and how large those on them are drawn
export function bench(i, n) { const per = Math.min(258, 1050 / n); return { x: 960 + (i - (n - 1) / 2) * per, k: n <= 4 ? 1.12 : Math.max(0.7, per / 180), per }; }

// The ship with her crew: seats, [{ colour, look, name, me }] with null for a bench that waits. Names are drawn by the page
// (party.js) over the hull, never put into this markup: they are other people's words
export function argo(seats) {
  const n = seats.length, here = seats.filter(Boolean).length; let crew = '', rail = '';
  seats.forEach((p, i) => { const { x, k } = bench(i, n), at = (y, w) => `<g class="${w}" data-seat="${i}"><g transform="translate(${f1(x)} ${y}) scale(${f1(k * 100) / 100})">`;
    crew += at(RAIL + 4, p ? 'crewman' : 'empty') + (p ? hero(p.look, p.colour) : SKETCH) + '</g></g>'; rail += at(RAIL + 26, p ? 'hung' : 'empty') + (p ? shield(p.colour) : BLANK) + '</g></g>'; });
  return `<svg class="argo" viewBox="0 0 ${STAGE[0]} ${STAGE[1]}" aria-hidden="true">
    ${cut('M960 132 L286 360 M960 132 L1636 506 M960 132 L640 640 M960 132 L1280 640', 2.6, K)}${vine()}${BUNCH.slice(0, here).map(([x, y], i) => `<g class="grapes" data-i="${i}">${bunch(x, y)}</g>`).join('')}
    ${fill('M951 118 H969 L974 650 H946z')}${cut('M960 128 V640', 1.6, '#6d4a2c')}
    <g class="sail"><path d="M588 190 Q960 172 1332 190 C1358 268 1356 372 1322 452 Q960 414 598 452 C564 372 562 268 588 190z" fill="${C}" stroke="${K}" stroke-width="5"/>
      <path d="M596 428 Q960 390 1329 428 L1322 452 Q960 414 598 452z" fill="${R}" stroke="${K}" stroke-width="2.5"/>${cut('M720 186 Q700 300 718 418 M840 181 Q828 300 838 408 M1080 181 Q1092 300 1082 408 M1200 186 Q1220 300 1202 418', 1.6, '#cbb58c')}${Array.from({ length: 29 }, (_, i) => { const t = (i + 0.5) / 29, x = 600 + t * 722, y = 440 - Math.sin(t * Math.PI) * 25; return dot(f1(x), f1(y - 1), 4, C); }).join('')}</g>
    <path class="yard" d="M566 188 Q960 164 1354 188" fill="none" stroke="${K}" stroke-width="13" stroke-linecap="round"/>
    <g class="furled">${fill('M600 192 Q960 168 1320 192 C1330 214 1316 230 1290 228 Q960 206 630 228 C604 230 590 214 600 192z', C, ` stroke="${K}" stroke-width="4"`)}${cut(Array.from({ length: 11 }, (_, i) => `M${650 + i * 62} ${f1(186 - Math.sin(((i + 1) / 12) * Math.PI) * 9)} q-10 20 0 38`).join(' '), 3.4, K)}</g>
    ${crew}${OARS}${hull()}${rail}</svg>`;
}
export const beasts = () => `<svg class="beasts" viewBox="0 0 ${STAGE[0]} ${STAGE[1]}" aria-hidden="true">${dolphin(56, 650, 0.6, -24)}${dolphin(48, 420, 0.42, 14)}${dolphin(1770, 560, 0.55, -30)}${dolphin(1808, 372, 0.4, 20)}</svg>`;
