// ---- The Labyrinth (the user, 2 Dec: "an epic structure… a very big, God of War style labyrinth… double the size of the
// Minotaur… an actual labyrinth, so I need to get lost a little bit in there"; and later the same day "a little more
// uneven, the walls and everything, and when the labyrinth is destroyed I want the floor to be fully even and the
// boulders and everything to be more concrete"). The maze of maze.js built in the old Cretan stone: walls of big
// squared blocks twice the Minotaur's height (LAB.h), no two lengths alike: each its own height (broken, stepped tops),
// its own thickness, its tiers leaning a little this way or that and bulging, blocks standing proud and gaps where blocks
// have gone, a cornice only here and there, a few lengths slumped and cracked, rubble at their feet, the floor's slabs
// cracked, tilted and sunk; pilasters at every doorway and wherever a wall meets another, buttresses round the outside of
// the outer wall; carved panels of charging bulls and double axes (the labrys) let into the walls; moss along their feet,
// ivy hanging from their tops in places. A towering gate, two battered pylons under a lintel and the horns of
// consecration over it, a bull's skull on its face and bronze double axes on their poles before it; the same, smaller, at
// the one door of the round arena in the middle, where the altar stands open to the sky. Braziers at the ways' meeting
// places, bones, shattered shields and helmets in the dead ends, broken statues and bulls' skulls in the chambers, a low
// mist down in the corridors and the sun's light falling into them.
//   What the Minotaur's coming does (Structures.ruin, through this site's anim): the whole maze comes down, from the arena
// outwards like a wave, every length of wall in three tiers, the top first, each toppling away from the middle (a wall
// between two cells of a ring to one side) and sinking away, dust billowing out over it all, a long rumble and the
// ground shaking as each comes down near you. All of it on the card: each block carries where it starts, where it lands,
// how it turns and when (labFall: aFa, aFb, aFc), and one clock (uFallT) moves them all, so the collapse costs no more
// draws than the maze standing. What is left is a clean field to fight on: the paved floor, even everywhere, a scatter
// of flat chips; at the edge a few stubs of the outer walls (STANDS) and the gate's pylons; and COVER great pieces thrown
// down off the walls' tops, whole lengths of wall and great dressed blocks and fragments of the carved frieze, sitting
// square on the floor, each big enough to hide behind and too tall for him to stride over, spaced to lead him round. The
// braziers and the chambers' statues go with the walls. The guards (trial.js) keep their posts (posts) until it falls.
//   Then (the user, 18 Dec: "even larger, more epic, like God of War… an epic roof and when you go in it should be dark…
// navigate in there with a torch but also have some fires on the walls here and there, also the skeletons stay"): the
// whole maze roofed over in great slabs on stone beams, each ring's roof a step higher than the one outside it, so from
// afar it is a dark mountain of masonry in terraces rising to the dome over the arena, a corbelled vault of stepped
// courses (the Mycenaeans' tholos) open to the sky at its crown; the walls under it as high as the roofs they carry (none
// to see over), lintels over every doorway up to the roof. Here and there a slab has fallen in and lies on the floor, the
// sun falling through the hole; under the roof it is dark at noon (updateLabDark: the sky's light cut out of the
// shade, the fog turned dark), and you find your way by your torch (a basket of them left inside the gate), the fires on
// the walls (sconces, some lit, some long cold) and the shafts of light. The roof and the dome come down with the rest.
//   And the same day its look ("it isn't God of War epic yet"): it lies some six metres under the meadow round it, so you
// come to it down an avenue between stone colossi of the Minotaur (a third fallen beside it) and pillars bearing the
// double axe, and go down a great stair to the gate, one of its bronze doors still hanging, the other fallen on the stair
// (WAY, COLOSSI); twelve towers round the outer wall, each crowned with the horns of consecration (TOWERS), a crown of
// great horns round the dome's oculus (CROWN); the arena a hall of red Minoan columns under a gallery (COLS), a shaft of
// sunlight coming down through the dome, horns and a bull's skull behind the altar; a stone Minotaur in each hall of the maze.
//   Drawn in CHUNKS of the plan, each one mesh for each material, so what is out of view is left out (and the far
// version, past FAR_SITE, a plain block for each length: farAs).
import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/three/jsm/utils/BufferGeometryUtils.js';
import { LAB, LAB_R, DOME, layMaze, mazeWalls, cellAt, roofH, wallH } from './maze.js';
import { sun } from '../render/core.js';
import { INDOOR, LAB_U, LAB_SUN_GLSL, layIndoor, clear } from '../render/indoor.js';
import { heightAt } from './gen.js';
import { wettable, wetLike } from './wetness.js';
import { pixelate, pixelLike } from '../render/pixel.js';
import { piece, pieceAt, hasPiece } from './site-pack.js';
import { seeded } from '../util/math.js';
import { spawn as emit } from '../render/emit.js';
import { addShake, rumble, burst } from '../render/fx.js';
import { LIGHT, sunDir, lightDir } from './sky.js';
import { WEATHER } from './weather.js';
import { clearGrass } from './grass.js';
import { poseOf } from '../creatures/models.js';
import { pixFlat } from '../render/pixfx.js';

const H = LAB.h, T = LAB.wall, TAU = Math.PI * 2;
// the tiers a length of wall comes down in (the share of its height each starts at), the plinth's height, the cornice's
const TIERS = [0.012, 0.33, 0.65], PLINTH = 0.3, CORNICE = 0.8;
// the roof: its slabs' thickness, the beams under them (how deep and wide, how far apart along a corridor), how far the
// walls stand up through it (a ridge: from above the maze's plan shows in the roof), how high the outer wall's parapet is,
// and the share of the cells whose roof has fallen in
const ROOF = { slab: 1.2, beam: 1.3, beamW: 1.0, every: 4.6, ridge: DOME.ridge, parapet: [1.2, 3.2], holes: 0.11 };
// the collapse: how fast its wave runs out from the arena (m/s), how long each tier takes to come down (s), how far out
// it lands (m) and how far over it turns (rad), top tier first
const WAVE = 13, FALL = [[0.95, 1.15], [1.1, 1.4], [1.3, 1.7]], OUT = [[1.5, 3], [3.5, 6.5], [6.5, 11]], TURN = [[0.5, 0.85], [0.9, 1.3], [1.25, 1.65]];
// how uneven: a length's thickness either way, its tiers' lean (rad, a little: the roof rests on them) and bulge (m), the
// share of the outer wall's lengths with a cornice under their parapet
const ROUGH = { thick: [-0.2, 0.3], lean: 0.005, bulge: 0.14, cornice: 0.65 };
// the lengths that stand through it, all at the edge (the outer wall's and the ring inside it: ring boundary and angle,
// picked as the nearest length there), each left 6.5 to 10 m high
const STANDS = [[7, 0.3], [7, 2.0], [7, 3.2], [7, 4.4], [7, 5.5], [6, 1.0], [6, 2.6], [6, 3.9], [6, 5.0]];
const CHUNK = 4, CW = (2 * (LAB_R + 8)) / CHUNK;
// the cover left in the ruin: how many pieces and of what (block: a great dressed block; wall: a whole length of wall
// come down upright; frieze: a fragment of the carved panels), how far apart at the least and how far from the middle
const COVER = { kinds: ['block', 'wall', 'block', 'frieze', 'block', 'wall', 'block', 'block', 'wall', 'frieze', 'block', 'wall', 'block', 'block'], apart: 21, r: [37, 88] };
// the fires on the walls (sconces): the share of cells with one, how high, and the share of them lit; and what one lit
// gives (the light pool, render/lights.js: enough to find the way by, not to see without a torch)
const SCONCE = { cold: 0.14, apart: 4, y: 4.4, k: 5.5, d: 13 };   // (cold: the share of the cells off the way with a dead bowl; apart: the most cells of the way between two fires)
// the towers round its outer wall: how many, how wide along it and deep, how tall (the two by the gate, then one tall and
// one lower by turns), how far out their middles stand, and which of them have lost their tops
const TOWERS = { n: 12, w: 12, d: 10, h: [51, 42, 35], out: 2.5, broken: [3, 8] };
// the way to the gate: the Labyrinth's floor lies some six metres under the meadow round it, so you come to it along an
// avenue and go down a great stair to its door. How far out the stair begins and ends, its treads, how wide, how far out
// the avenue runs; the colossi at the stair's head: how far out, how far to either side, how tall, their plinths' height;
// the third, fallen beside the avenue; the pillars along it (how far out, how far to either side)
const WAY = { foot: 9.6, head: 27, tread: 0.72, w: LAB.gate + 5, end: 70, pillars: [[33, 10.4], [66, 13]] };
const COLOSSI = { out: 46, side: 15.5, h: 15, plinth: 3.2 }, FALLEN = { out: 60, side: -20, h: 17 };
// the crown of horns round the dome's oculus: how many, how tall
const CROWN = { n: 14, h: 15 };
// the arena's colonnade: how many columns, how far out, how tall (to the gallery's beams), their heads' and feet's radii
const COLS = { n: 16, r: 24.6, h: 15.5, top: 1.3, foot: 1.0 };

// ---- the stone: clean dressed ashlar (the coordinator, 2 Dec: "clean, weathered ashlar… coursed blocks with crisp
// joints, gentle tonal variation per block, edge wear, a few cracks, moss low down and in the joints. No large noise
// blobs"). Courses two and a half metres high (since the maze grew, 18 Dec), blocks three to five metres long, each its own even tone a touch lighter at its top;
// joints narrow and dark (the moss low down is in the vertex colours: box); the arrises worn pale with a few small chips out of them; a fine grain, a
// crack now and then, faint rain streaks. A texture ST metres across, laid on in metres (box).
const ST = 10;
function canvasTex(w, h, seed, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h, seeded(seed));
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const wallTex = canvasTex(512, 512, 911, (g, W, Hh, r) => {
  g.fillStyle = '#3c3a32'; g.fillRect(0, 0, W, Hh); const rows = 4, h = Hh / rows, J = 2;   // (the joints: dark)
  for (let row = 0; row < rows; row++) { let x = -r() * 160;
    while (x < W) { const w = 120 + r() * 140, v = 152 + r() * 36, warm = 2 + r() * 8, y = row * h;
      for (const dx of [0, -W, W]) { const x0 = x + dx + J, y0 = y + J, bw = w - 2 * J, bh = h - 2 * J;
        const gr = g.createLinearGradient(0, y0, 0, y0 + bh); gr.addColorStop(0, `rgb(${v + 6 + warm},${v + 4},${v - 4 - warm})`); gr.addColorStop(1, `rgb(${v - 8 + warm},${v - 10},${v - 17 - warm})`);
        g.fillStyle = gr; g.fillRect(x0, y0, bw, bh);
        g.fillStyle = 'rgba(250,244,228,.16)'; g.fillRect(x0, y0, bw, 2); g.fillRect(x0, y0, 2, bh);   // (the arrises worn pale)
        g.fillStyle = 'rgba(60,54,44,.18)'; g.fillRect(x0, y0 + bh - 2, bw, 2); g.fillRect(x0 + bw - 2, y0, 2, bh);
        g.fillStyle = 'rgba(74,74,60,.55)'; for (let k = 0; k < 4; k++) if (r() < 0.55) { const s = 2 + r() * 2, ex = r() < 0.5, px = ex ? x0 + r() * bw : (r() < 0.5 ? x0 : x0 + bw - s), py = ex ? (r() < 0.5 ? y0 : y0 + bh - s) : y0 + r() * bh; g.fillRect(px, py, ex ? s * 2 : s, ex ? s : s * 2); }   // (small chips out of the edges)
      }
      for (let i = 0; i < 160; i++) { const px = x + J + r() * (w - 2 * J), py = y + J + r() * (h - 2 * J), d = r() < 0.5; g.fillStyle = d ? `rgba(80,72,60,${0.05 + r() * 0.06})` : `rgba(235,228,212,${0.04 + r() * 0.05})`; for (const dx of [0, -W, W]) g.fillRect(px + dx, py, 1 + r() * 2, 1 + r() * 2); }   // (a fine grain)
      if (r() < 0.12) { g.strokeStyle = 'rgba(58,52,44,.7)'; g.lineWidth = 1; let cx = x + 10 + r() * (w - 20), cy = y + J; g.beginPath(); g.moveTo(cx, cy); while (cy < y + h * (0.4 + r() * 0.6) - J) { cx += (r() - 0.5) * 8; cy += 5 + r() * 9; g.lineTo(cx, cy); } g.stroke(); }   // (a crack)
      x += w; } }
  for (let k = 0; k < 10; k++) { const x = r() * W, w = 6 + r() * 18, gr = g.createLinearGradient(0, 0, 0, Hh); gr.addColorStop(0, `rgba(70,64,54,${0.05 + r() * 0.05})`); gr.addColorStop(1, 'rgba(70,64,54,0)'); g.fillStyle = gr; g.fillRect(x, 0, w, Hh * (0.3 + r() * 0.5)); }   // (faint rain streaks)
});
// the carved panels, each 4 m square: a charging bull in low relief in a moulded frame (left half), and the double axe
// over the horns of consecration with rosettes in the corners (right half); the relief's edges lit from up and left
const reliefTex = canvasTex(1024, 512, 913, (g, W, Hh, r) => {
  const panel = (ox, body) => {
    const base = g.createLinearGradient(0, 0, 0, Hh); base.addColorStop(0, '#b4aa98'); base.addColorStop(1, '#a29886'); g.fillStyle = base; g.fillRect(ox, 0, 512, Hh);
    for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.6 ? `rgba(50,42,32,${r() * 0.16})` : `rgba(230,220,200,${r() * 0.08})`; g.beginPath(); g.arc(ox + r() * 512, r() * Hh, 0.8 + r() * 3, 0, 7); g.fill(); }
    // the frame: a raised moulding, lit above and to the left
    for (const [d, col] of [[10, '#6a6152'], [16, '#cfc5af'], [26, '#73695a'], [32, '#beb49e']]) { g.strokeStyle = col; g.lineWidth = 5; g.strokeRect(ox + d, d, 512 - 2 * d, Hh - 2 * d); }
    const relief = (draw) => { for (const [dx, dy, col] of [[7, 8, 'rgba(46,38,30,.7)'], [-3, -3, '#ddd3bd'], [0, 0, '#c0b69f']]) { g.save(); g.translate(dx, dy); draw(col); g.restore(); } };
    relief(body);
  };
  panel(0, (col) => {   // the bull, head down, charging to the left
    const P = (x, y) => [x, y + 20]; g.fillStyle = col; g.strokeStyle = col; g.lineCap = 'round';
    g.beginPath(); g.ellipse(...P(280, 245), 140, 74, -0.06, 0, 7); g.fill();
    g.beginPath(); g.ellipse(...P(185, 215), 78, 74, -0.5, 0, 7); g.fill();
    g.beginPath(); g.moveTo(...P(135, 185)); g.quadraticCurveTo(...P(70, 200), ...P(62, 268)); g.lineTo(...P(104, 288)); g.quadraticCurveTo(...P(140, 250), ...P(172, 252)); g.closePath(); g.fill();
    g.lineWidth = 13; for (const [a, b, c2] of [[[100, 200], [38, 168], [66, 112]], [[118, 196], [96, 146], [140, 112]]]) { g.beginPath(); g.moveTo(...P(...a)); g.quadraticCurveTo(...P(...b), ...P(...c2)); g.stroke(); }
    g.lineWidth = 22; for (const [x0, y0, x1, y1] of [[150, 290, 98, 392], [190, 300, 178, 400], [345, 290, 372, 392], [385, 272, 446, 372]]) { g.beginPath(); g.moveTo(...P(x0, y0)); g.lineTo(...P(x1, y1)); g.stroke(); }
    g.lineWidth = 7; g.beginPath(); g.moveTo(...P(416, 224)); g.quadraticCurveTo(...P(470, 200), ...P(462, 146)); g.stroke();
  });
  panel(512, (col) => {   // the labrys over the horns
    const cx = 768, cy = 210; g.fillStyle = col;
    g.fillRect(cx - 9, cy - 150, 18, 300);
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * 8, cy - 64); g.quadraticCurveTo(cx + s * 62, cy - 58, cx + s * 128, cy - 122); g.quadraticCurveTo(cx + s * 88, cy - 18, cx + s * 128, cy + 82); g.quadraticCurveTo(cx + s * 62, cy + 22, cx + s * 8, cy + 28); g.closePath(); g.fill(); }
    g.beginPath(); g.moveTo(cx - 150, 470); g.lineTo(cx - 150, 400); g.quadraticCurveTo(cx - 160, 330, cx - 190, 300); g.quadraticCurveTo(cx - 110, 330, cx - 100, 400); g.lineTo(cx + 100, 400); g.quadraticCurveTo(cx + 110, 330, cx + 190, 300); g.quadraticCurveTo(cx + 160, 330, cx + 150, 400); g.lineTo(cx + 150, 470); g.closePath(); g.fill();
    for (const [x, y] of [[560, 60], [976, 60]]) for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; g.beginPath(); g.ellipse(x + Math.cos(a) * 14, y + Math.sin(a) * 14, 10, 5, a, 0, 7); g.fill(); }
  });
});
// The clock of the collapse: seconds since it began (-1: standing; anything after it all: down)
const FALL_U = { value: -1 };
const FALL_VERT = `attribute vec4 aFa, aFb, aFc; uniform float uFallT;
  vec3 labRot(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }`;
// aFa: where the block's middle starts, and when it goes · aFb: where its middle lands, and how long it takes · aFc: how
// it goes (0 it stays; 1 it falls and sinks away into the rubble; 2 it is hidden till then and comes up out of the ground
// aFc.w metres; 3 it falls and is gone the moment it lands, its resting copy shown), the axis it turns about (its angle
// round from x), how far it turns, and how high it is thrown
const FALL_NORMAL = `#include <beginnormal_vertex>
  float labE = uFallT - aFa.w, labK = clamp(labE / max(aFb.w, 1e-3), 0.0, 1.0), labM = aFc.x; vec3 labAx = vec3(cos(aFc.y), 0.0, sin(aFc.y));
  if (labE > 0.0 && ((labM > 0.5 && labM < 1.5) || labM > 2.5)) objectNormal = labRot(objectNormal, labAx, aFc.z * labK * labK);`;
const FALL_POS = `#include <begin_vertex>
  if (labM > 0.5) {
    if (labM < 1.5 || labM > 2.5) {
      if (labE > 0.0) {
        float kk = labK * labK; transformed = mix(aFa.xyz, aFb.xyz, kk) + vec3(0.0, aFc.w * 4.0 * labK * (1.0 - labK), 0.0) + labRot(transformed - aFa.xyz, labAx, aFc.z * kk);
        float s = labE - aFb.w;
        if (s > 0.0) { if (labM > 2.5) transformed = aFb.xyz - vec3(0.0, 60.0, 0.0); else { transformed.y -= s * 2.0 + s * s * 7.0; if (s > 0.9) transformed = aFb.xyz - vec3(0.0, 60.0, 0.0); } }
      }
    } else if (labE < 0.0) transformed = aFa.xyz - vec3(0.0, 60.0, 0.0);
    else transformed.y -= aFc.w * (1.0 - smoothstep(0.0, 1.0, labK));
  }`;
function labFall(mat) {
  const base = mat.onBeforeCompile, key = mat.customProgramCacheKey() + '|labFall';
  mat.onBeforeCompile = (sh, r) => { base?.call(mat, sh, r); sh.uniforms.uFallT = FALL_U; sh.vertexShader = FALL_VERT + '\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', FALL_NORMAL).replace('#include <begin_vertex>', FALL_POS); };
  mat.customProgramCacheKey = () => key; return mat;
}
// (its texels twice as fine as the world's and gentler, as the summit's crag is (structures.js SMAT.crag, fine): at the
// world's own the 'stone' look's patches came out as blotches a metre across over the ashlar)
const PX_FINE = { map: 1.25 };
const stoneMat = (map, o = {}) => labFall(pixelate(wettable(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.93, color: 0xbcb6aa, envMapIntensity: 0.45, ...o }), { dark: 0.66, gloss: 0.28 }), 'stone', PX_FINE));
export const LMAT = {
  wall: stoneMat(wallTex),
  relief: stoneMat(reliefTex),
  ivy: labFall(pixelate(wettable(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true, side: THREE.DoubleSide, envMapIntensity: 0.3 }), { dark: 0.8, gloss: 0.45 }), 'leaf')),
};
LMAT.wall.name = 'labWall'; LMAT.relief.name = 'labRelief'; LMAT.ivy.name = 'labIvy';
// the sun's light falling into the corridors: soft shafts drawn added on (their strength follows the daylight: update)
const shaftTex = canvasTex(64, 256, 917, (g, W, Hh) => {
  const im = g.createImageData(W, Hh);
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const u = Math.abs(x / (W - 1) - 0.5) * 2, v = y / (Hh - 1), a = Math.pow(Math.max(0, 1 - u), 1.6) * Math.pow(Math.sin(Math.PI * Math.min(1, v * 1.05)), 0.7) * (0.55 + 0.45 * v); im.data.set([255, 238, 196, Math.round(a * 255)], (y * W + x) * 4); }
  g.putImageData(im, 0, 0);
});
const SHAFT = new THREE.MeshBasicMaterial({ map: shaftTex, color: 0xffe6b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
// (each card's foot pushed along the way the sunlight goes, as far as the hole it falls through is high (aTop), so the
// shaft lands where the sun's own patch does: uShear, the sun's direction over its height; and drawn only where the sun
// does come, asked of the plan as the stone is (render/indoor.js labSun): slanting low they ran on through the walls and
// stood as pale sheets in the corridors beyond, with no hole over them)
const SHAFT_U = { uShear: { value: new THREE.Vector2() } };
SHAFT.onBeforeCompile = (sh) => { sh.uniforms.uShear = SHAFT_U.uShear; Object.assign(sh.uniforms, LAB_U); sh.vertexShader = 'attribute float aTop; uniform vec2 uShear; varying vec3 vPlan; varying float vNear;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed.xz -= uShear * (aTop - transformed.y); vPlan = transformed;').replace('#include <project_vertex>', '#include <project_vertex>\n  vNear = -mvPosition.z;');
  sh.fragmentShader = 'varying vec3 vPlan; varying float vNear;\n' + LAB_SUN_GLSL + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.a *= smoothstep(1.0, 13.0, vNear); if (diffuseColor.a < 0.002) discard; diffuseColor.a *= labSun(vPlan);'); };   // (a card close to the eye fades away: standing in the light, the cards washed the whole view yellow)
SHAFT.customProgramCacheKey = () => 'labShaft';

// ---- building blocks. Every block is a box in the plan's own frame (site-local metres), run along t ([tx, tz]) and
// turned so its depth runs along t's normal; its colour (vertex colours) from where it stands: the stone's tone for its
// length (tint), darker and damp at the foot, moss creeping up from the floor and over the tops where the noise says
const _v = new THREE.Vector3(), _n = new THREE.Vector3();
const hash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), w = fz * fz * (3 - 2 * fz); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - w) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * w; };
// (open: the faces never seen left out, 'b' its underside on the floor or a course below, 't' its top under the next
// course: a third of a wall's triangles)
function box(w, h, d, x, y0, z, tx, tz, { taper = 0, tint = 1, moss = 1, open = '' } = {}) {
  const g = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), p = g.attributes.position;
  if (open) { const ix = g.index.array, keep = []; for (const gr of g.groups) if (!(gr.materialIndex === 3 && open.includes('b')) && !(gr.materialIndex === 2 && open.includes('t'))) for (let i = gr.start; i < gr.start + gr.count; i++) keep.push(ix[i]); g.setIndex(keep); g.clearGroups(); }
  if (taper) for (let i = 0; i < p.count; i++) if (p.getY(i) > h / 2) { p.setX(i, p.getX(i) * (1 - taper)); p.setZ(i, p.getZ(i) * (1 - taper)); }
  g.rotateY(Math.atan2(-tz, tx)).translate(x, y0, z); if (taper) g.computeVertexNormals();
  const nm = g.attributes.normal, uv = g.attributes.uv, col = new Float32Array(p.count * 3), nx = -tz, nz = tx;
  for (let i = 0; i < p.count; i++) {
    _v.fromBufferAttribute(p, i); _n.fromBufferAttribute(nm, i);
    if (Math.abs(_n.y) > 0.7) uv.setXY(i, _v.x / ST, _v.z / ST);
    else if (Math.abs(_n.x * tx + _n.z * tz) > 0.7) uv.setXY(i, (_v.x * nx + _v.z * nz) / ST, _v.y / ST);
    else uv.setXY(i, (_v.x * tx + _v.z * tz) / ST + tint * 3.7, _v.y / ST);
    const damp = 0.8 + 0.2 * Math.min(1, Math.max(0, _v.y / 2.5)), m = moss * (0.35 + 0.3 * vnoise(_v.x * 0.6, _v.z * 0.6)) * (1 - Math.min(1, Math.max(0, _v.y / 1.6))), k = tint * damp;   // (damp and moss only low down, along the foot)
    col[i * 3] = k * (1 - 0.42 * m); col[i * 3 + 1] = k * (1 - 0.12 * m); col[i * 3 + 2] = k * (1 - 0.5 * m);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
// a fall's attributes on every corner of a block (see FALL_POS); f: { a: [x, y, z], b: [x, y, z], t0, dur, mode, yaw, ang, arc }
function fallOn(g, f) {
  const n = g.attributes.position.count, A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { A.set([f.a[0], f.a[1], f.a[2], f.t0], i * 4); B.set([f.b[0], f.b[1], f.b[2], f.dur], i * 4); C.set([f.mode, f.yaw, f.ang, f.arc || 0], i * 4); }
  g.setAttribute('aFa', new THREE.BufferAttribute(A, 4)); g.setAttribute('aFb', new THREE.BufferAttribute(B, 4)); g.setAttribute('aFc', new THREE.BufferAttribute(C, 4)); return g;
}
// (a block where a fall leaves it: turned ang about the level axis at yaw, its middle moved from a to b, as FALL_POS has it at the end)
const _m = new THREE.Matrix4(), _r = new THREE.Matrix4();
const landed = (g, f) => g.clone().applyMatrix4(_m.makeTranslation(f.b[0], f.b[1], f.b[2]).multiply(_r.makeRotationAxis(_v.set(Math.cos(f.yaw), 0, Math.sin(f.yaw)), f.ang)).multiply(new THREE.Matrix4().makeTranslation(-f.a[0], -f.a[1], -f.a[2])));
// the ivy hanging from a wall's top down its face: a sheet of leaves w wide, ragged along its foot, just off the face
function ivy(w, drop, x, z, tx, tz, nx, nz, seed) {
  const r = seeded(seed), N = Math.max(3, Math.round(w / 0.6)), pos = [], col = [];
  for (let i = 0; i < N; i++) {
    const u0 = (i / N - 0.5) * w, u1 = ((i + 1) / N - 0.5) * w, d0 = drop * (0.35 + 0.65 * r()), lift = 0.04 + r() * 0.12, k = 0.7 + r() * 0.5;
    const P = (u, y, o) => [x + tx * u + nx * o, H - 0.2 - y, z + tz * u + nz * o];
    const q = [P(u0, -0.25, lift), P(u1, -0.25, lift), P(u1, d0 * (0.7 + r() * 0.3), lift + 0.05), P(u0, d0, lift + 0.05)];
    for (const t of [[0, 1, 2], [0, 2, 3]]) for (const j of t) { pos.push(...q[j]); col.push(0.11 * k, 0.17 * k, 0.07 * k); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.computeVertexNormals(); return g;
}
// A curved slab (the roof's, a course of the dome): the ring between radii r0 and r1 from angle a0 to a1 (site-local: x =
// cos, z = sin), y0 to y1 high, in lengths about step metres round it; its picture laid on in metres as box's, its top
// weathered (moss in the noise's patches, moss), its underside darker (under: the soot of a thousand years of torches)
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
function sector(r0, r1, a0, a1, y0, y1, { tint = 1, under = 0.6, moss = 0, step = 3, open = '' } = {}) {
  const n = Math.max(1, Math.ceil(((a1 - a0) * r1) / step)), pos = [], uv = [], col = [], P = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
  // (each triangle wound to face want)
  const tri = (A, B, C, want, k, top) => {
    _a.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]); _b.set(C[0] - A[0], C[1] - A[1], C[2] - A[2]); if (_a.cross(_b).dot(want) < 0) [B, C] = [C, B];
    for (const p of [A, B, C]) { pos.push(...p); const m = top ? moss * (0.25 + 0.75 * vnoise(p[0] * 0.12, p[2] * 0.12)) : 0, kk = k * (top ? 0.85 + 0.3 * vnoise(p[0] * 0.5 + 3, p[2] * 0.5) : 1);
      col.push(kk * (1 - 0.42 * m), kk * (1 - 0.12 * m), kk * (1 - 0.5 * m)); uv.push(Math.abs(want.y) > 0.5 ? p[0] / ST : (Math.atan2(p[2], p[0]) * Math.hypot(p[0], p[2])) / ST, Math.abs(want.y) > 0.5 ? p[2] / ST : p[1] / ST); }
  };
  const quad = (A, B, C, D, want, k, top) => { tri(A, B, C, want, k, top); tri(A, C, D, want, k, top); }, up = new THREE.Vector3(0, 1, 0), dn = new THREE.Vector3(0, -1, 0), w = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const s = a0 + ((a1 - a0) * i) / n, e = a0 + ((a1 - a0) * (i + 1)) / n, m = (s + e) / 2;
    if (!open.includes('t')) quad(P(r0, s, y1), P(r1, s, y1), P(r1, e, y1), P(r0, e, y1), up, tint, true);
    if (!open.includes('b')) quad(P(r0, s, y0), P(r1, s, y0), P(r1, e, y0), P(r0, e, y0), dn, tint * under);
    quad(P(r1, s, y0), P(r1, e, y0), P(r1, e, y1), P(r1, s, y1), w.set(Math.cos(m), 0, Math.sin(m)), tint * 0.92);
    quad(P(r0, s, y0), P(r0, e, y0), P(r0, e, y1), P(r0, s, y1), w.set(-Math.cos(m), 0, -Math.sin(m)), tint * 0.8);
  }
  for (const [a, sd] of [[a0, -1], [a1, 1]]) quad(P(r0, a, y0), P(r1, a, y0), P(r1, a, y1), P(r0, a, y1), w.set(-Math.sin(a) * sd, 0, Math.cos(a) * sd), tint * 0.85);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals(); return g;
}

let FLOOR = null;
// ---- the site (structures.js labyrinth(): St the Structures, ctx the site, K its kit: SMAT, mergeByMat, crater, rr…)
export function buildLabyrinth(St, ctx, K) {
  const s = ctx.s, P = ctx.P, pack = hasPiece('plWall'), dr = seeded(4517), lr = (a, b) => a + dr() * (b - a), ruinR = seeded(4519), rd = (a, b) => a + ruinR() * (b - a);
  if (!pack) for (let n = oldDice(); n > 0; n--) K.rr(0, 1);   // (the old maze's draws from the shared dice, without the pack: the places after it keep theirs)
  // (its gate looks at the gap in the crags where the road comes over: dead-form.js)
  const gateA = s.gate, M = layMaze(gateA), { walls, doors } = mazeWalls(M), RU = St.ruinOf('labyrinth', ctx);
  const into = (list, fn) => { const keep = St.solids; St.solids = list; fn(); St.solids = keep; };
  const lump = (x, z, r, h = 1, low = true) => { const p = St.w(ctx, x, z); RU.rubble.push({ x: p.x, z: p.z, r, y: p.y, h, low }); };
  // what is built, by set (keep: stays; whole: falls; debris: comes when it falls), chunk of the plan and material
  const B = new Map(), add = (set, x, z, mat, g) => { const ci = Math.min(CHUNK - 1, Math.max(0, Math.floor((x + LAB_R + 8) / CW))), cj = Math.min(CHUNK - 1, Math.max(0, Math.floor((z + LAB_R + 8) / CW))), k = set + '|' + (ci + cj * CHUNK) + '|' + mat.name;
    (B.get(k) || B.set(k, { set, mat, gs: [] }).get(k)).gs.push(g); };
  const coarse = [], lands = [], dusts = [], W = LMAT.wall;
  // (the plan of what stands between a fire and the stone: render/indoor.js; each a little smaller than it is drawn, so a
  // rough face never shades itself)
  const plan = { boxes: [], rounds: [], statues: [], holes: [] }, block = (x, z, tx, tz, hx, hz) => plan.boxes.push({ x, z, tx, tz, hx, hz });
  // (what goes without moving at the moment t: sinks away into the dust where it stands; the plinths, the floor's
  // slabs, the stones at the walls' feet)
  const sink = (g, x, z, t) => add('whole', x, z, W, fallOn(g, { a: [x, 0, z], b: [x, 0, z], t0: t, dur: 0.25, mode: 1, yaw: 0, ang: 0, arc: 0 }));
  const wave = (x, z) => 0.15 + (Math.hypot(x, z) - LAB.arena) / WAVE;
  // A length of wall from (x0, z0) to (x1, z1): plinth, three tiers (each leaning a little, the middle one bulging),
  // string courses, blocks standing proud and gaps where blocks have gone; the outer wall's parapet a cornice or a broken
  // top; o: { nx, nz: the side its top falls to, t0: when it starts, h: its height, t: its thickness, stub: the height it
  // is left standing to (its upper part falls), outer: the outer wall's (its top open to the sky), relief, ivy }
  const wallRun = (x0, z0, x1, z1, o) => {
    const L = Math.hypot(x1 - x0, z1 - z0), tx = (x1 - x0) / L, tz = (z1 - z0) / L, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, tint = 0.92 + dr() * 0.14, hh = o.h ?? H, Tw = o.t ?? T;
    const { nx, nz } = o, fyaw = Math.atan2(-nx, nz), axis = new THREE.Vector3(tx, 0, tz);   // (fyaw: the axis the top turns about to go nx, nz)
    { const g = box(L + 0.12, PLINTH, Tw + 0.5, mx, 0, mz, tx, tz, { tint: tint * 0.9, open: 'b' }); if (o.stub) add('keep', mx, mz, W, g); else sink(g, mx, mz, o.t0 + 0.7); }
    coarse.push(box(L, hh, Tw, mx, 0, mz, tx, tz, { tint, moss: 0 }));
    // (stones fallen at its feet, shin-high at most)
    for (let b = 0, n = 1 + Math.floor(lr(0, 3)); b < n; b++) { const sd = dr() < 0.5 ? 1 : -1, u = lr(-L / 2, L / 2), off = sd * (Tw / 2 + lr(0.3, 1.1)), x = mx + tx * u - tz * off, z = mz + tz * u + tx * off, yaw = lr(0, TAU), hb = lr(0.22, 0.45);
      const g = box(lr(0.4, 1.1), hb, lr(0.4, 0.9), 0, -hb * 0.15, 0, Math.cos(yaw), Math.sin(yaw), { tint: tint * lr(0.85, 1), moss: 0.4 }).rotateZ(lr(-0.2, 0.2)).translate(x, 0, z); if (o.stub) add('keep', x, z, W, g); else sink(g, x, z, o.t0 + 0.8); }
    const top = o.outer ? hh - CORNICE : hh, cornice = o.outer && dr() < ROUGH.cornice;
    TIERS.forEach((f0, q) => {
      let y0 = q ? f0 * hh : PLINTH; const y1 = q === 2 ? top : TIERS[q + 1] * hh;
      const lean = lr(-ROUGH.lean, ROUGH.lean), bulge = q === 1 ? lr(-ROUGH.bulge, ROUGH.bulge) : 0;
      // (a tier's parts leaned about the foot of its face and bulged out along the wall's normal)
      const set = (g, ya) => g.translate(-mx, -ya, -mz).applyMatrix4(_r.makeRotationAxis(axis, lean)).translate(mx - tz * bulge, ya, mz + tx * bulge);
      const parts = [], stubbed = o.stub && y1 <= o.stub + 0.01, cut = o.stub && !stubbed && y0 < o.stub;   // (a stub: the tiers below its height stay, the one it breaks in is split)
      const lay = (ya, yb, list) => { list.push([box(L + 0.02, yb - ya, Tw, mx, ya, mz, tx, tz, { tint, open: q < 2 && yb === y1 ? 'bt' : 'b' }), W]);
        for (let b = 0; b < 2; b++) if (yb - ya > 3 && dr() < 0.6) { const w = lr(1.4, Math.min(3.2, L * 0.6)), u = lr(-L / 2 + w / 2, L / 2 - w / 2), y = lr(ya + 0.4, yb - 1.8); list.push([box(w, lr(1.1, 1.8), Tw + lr(0.18, 0.4), mx + tx * u, y, mz + tz * u, tx, tz, { tint: tint * lr(0.88, 1.08), open: 'b' }), W]); }   // (a block standing proud)
        if (yb - ya > 3 && dr() < 0.4) { const w = lr(1.2, 2.6), u = lr(-L / 2 + w / 2, L / 2 - w / 2), y = lr(ya + 0.3, yb - 2); list.push([box(w, lr(0.9, 1.8), Tw + 0.04, mx + tx * u, y, mz + tz * u, tx, tz, { tint: tint * 0.42, moss: 0, open: 'bt' }), W]); }   // (a block gone: a dark gap in the face)
        if (q > 0 && ya === y0) list.push([box(L + 0.06, 0.42, Tw + 0.34, mx, ya - 0.21, mz, tx, tz, { tint: tint * 1.05, open: 'b' }), W]); };   // (the string course)
      // (and a core of plain stone inside a ring's wall, longer than the length and reaching into the tier below: the lengths
      // lean and bulge each their own way and meet at a slight angle, and daylight came through the hairlines between them,
      // rows of white dots and a bright line along the plinth in the dark)
      if (o.ring) parts.push([box(L + 0.9, y1 - y0 + 0.9, 0.9, mx, y0 - (q ? 0.8 : 0.4), mz, tx, tz, { tint: 0.3, moss: 0, open: 'bt' }), W]);
      if (stubbed) { lay(y0, y1, parts); for (const [g, m] of parts) add('keep', mx, mz, m, set(g, y0)); return; }
      if (cut) { const kept = []; lay(y0, o.stub, kept);
        for (let b = 0; b < 3; b++) { const w = lr(1.2, 2.4), u = lr(-L / 2 + w / 2, L / 2 - w / 2); kept.push([box(w, lr(0.8, 2.2), Tw - 0.1, mx + tx * u, o.stub, mz + tz * u, tx, tz, { tint }), W]); }   // (its broken top: a few blocks still in place)
        for (const [g, m] of kept) add('keep', mx, mz, m, set(g, y0)); y0 = o.stub; }
      lay(y0, y1, parts);
      if (q === 2 && o.outer) {   // (the outer wall's parapet, over the roof: a cornice, or broken, a few blocks higher; ivy down its outer face)
        if (cornice) parts.push([box(L + 0.14, CORNICE, Tw + 0.6, mx, top, mz, tx, tz, { tint: tint * 1.04, open: 'b' }), W]);
        for (let b = 0, n = Math.floor(lr(0, 3)) + (cornice ? 0 : 2); b < n; b++) { const w = lr(1.2, 2.6), u = lr(-L / 2 + w / 2, L / 2 - w / 2); parts.push([box(w, lr(0.6, 1.9), Tw - 0.2, mx + tx * u, cornice ? hh : top, mz + tz * u, tx, tz, { tint }), W]); }
        if (o.ivy) parts.push([ivy(L * lr(0.5, 0.9), lr(3, 11), mx, mz, tx, tz, nx, nz, Math.floor(dr() * 1e6)).translate(0, top + CORNICE - H, 0), LMAT.ivy]); }
      // (a panel of the carved frieze let into a face low down, at a torch's height: the bull or the double axe)
      if (q === 0 && o.relief) { const pw = 3.6, ox = mx - nx * o.relief * (Tw / 2 + 0.06), oz = mz - nz * o.relief * (Tw / 2 + 0.06), g = new THREE.BoxGeometry(pw, pw, 0.24).translate(0, pw / 2, 0).rotateY(Math.atan2(-tz, tx)).translate(ox, 1.6, oz), uv = g.attributes.uv, pick = dr() < 0.55 ? 0 : 0.5;
        for (let i = 0; i < uv.count; i++) uv.setX(i, pick + uv.getX(i) * 0.5);
        g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(tint), 3)); parts.push([g, LMAT.relief]); }
      // the fall: this tier's middle tipping over away from the middle and coming down OUT metres off, sinking away
      const d = rd(...OUT[q]), t0 = o.t0 + (2 - q) * 0.22 + rd(0, 0.25), dur = rd(...FALL[q]);
      const f = { a: [mx, (y0 + y1) / 2, mz], b: [mx + nx * d, Math.max(1, (y1 - y0) * 0.25), mz + nz * d], t0, dur, mode: 1, yaw: fyaw, ang: rd(...TURN[q]), arc: 0 };
      for (const [g, m] of parts) add('whole', mx, mz, m, fallOn(set(g, y0), f));
      if (q === 2) { lands.push({ t: t0 + dur, x: mx + nx * d, z: mz + nz * d, k: Math.min(1.4, L / 5) }); dusts.push({ t: t0 + dur * 0.85, x: mx, z: mz, nx, nz, L, tx, tz }); }
      if (q === 1) dusts.push({ t: t0 + dur * 0.9, x: mx, z: mz, nx, nz, L: L * 0.7, tx, tz, low: true });
    });
    // (and a flat chip or two of it left on the paving where it came down: nothing to trip over)
    if (o.stub) return;
    for (let b = 0, n = Math.floor(lr(0, 2.6)); b < n; b++) { const u = lr(-L / 2, L / 2), off = rd(1.5, 7), x = mx + tx * u + nx * off, z = mz + tz * u + nz * off, yaw = lr(0, TAU), hb = lr(0.08, 0.18);
      add('debris', x, z, W, fallOn(box(lr(0.6, 1.5), hb, lr(0.5, 1.2), 0, 0, 0, Math.cos(yaw), Math.sin(yaw), { tint: tint * 0.9, moss: 0 }).translate(x, 0.04, z), { a: [x, 0, z], b: [x, 0, z], t0: o.t0 + 1.2, dur: 0.5, mode: 2, yaw: 0, ang: 0, arc: 0.4 })); }
  };
  // ---- the walls, each length knowing its stand, its fall and its dress
  const standAt = STANDS.map(([k, a]) => walls.filter((w) => w.k === k).reduce((b, w) => (Math.abs(Math.atan2(Math.sin(w.a - a), Math.cos(w.a - a))) < Math.abs(Math.atan2(Math.sin(b.a - a), Math.cos(b.a - a))) ? w : b), walls.find((w) => w.k === k)));
  for (const w of walls) {
    const L = Math.hypot(w.x1 - w.x0, w.z1 - w.z0); if (L < 0.4) continue;
    const mx = (w.x0 + w.x1) / 2, mz = (w.z0 + w.z1) / 2, R = Math.hypot(mx, mz);
    let nx, nz; if (w.radial) { const s2 = dr() < 0.5 ? 1 : -1; nx = -Math.sin(w.a) * s2; nz = Math.cos(w.a) * s2; } else { nx = mx / R; nz = mz / R; }   // (a ring's walls fall outward, those across a ring to one side)
    block(mx, mz, (w.x1 - w.x0) / L, (w.z1 - w.z0) / L, L / 2 + 0.1, T / 2 - 0.22);
    const stub = standAt.includes(w) ? rd(6.5, 10) : 0, outer = w.k === LAB.rings, t0 = wave(mx, mz) + rd(0, 0.7);
    // (as high as the roof it carries, standing up through it a little; the outer wall its parapet over the outer roof)
    const base = w.radial ? roofH(w.ring) : wallH(w.k), par = outer ? lr(...ROOF.parapet) : ROOF.ridge;
    const o = { nx, nz, t0, stub, outer, ring: !w.radial, h: base + par, t: T + lr(...ROUGH.thick), relief: !outer && w.k > 0 && dr() < 0.3 ? (dr() < 0.5 ? 1 : -1) : 0, ivy: outer && dr() < 0.3 };
    wallRun(w.x0, w.z0, w.x1, w.z1, o);
    // (its colliders: the whole height while it stands; a stub's own, as high as it's left, for good)
    const p0 = [w.x0, w.z0], p1 = [w.x1, w.z1]; into(RU.walls, () => St.wall(ctx, ...p0, ...p1, o.h, o.t / 2));
    if (stub) St.wall(ctx, ...p0, ...p1, stub, o.t / 2);
    // the outer wall's buttresses, battered, stepping out at their feet
    if (outer && L > 3) { const x = mx + nx * (T / 2 + 1.3), z = mz + nz * (T / 2 + 1.3), tx = (w.x1 - w.x0) / L, tz = (w.z1 - w.z0) / L, tint = 0.9 + dr() * 0.15, t0b = t0 + 0.3, bh = H + 1.5 - lr(0, 2.5);
      const g0 = box(3.4, 1.2, 3.2, x, 0, z, tx, tz, { tint }); if (stub) add('keep', x, z, W, g0); else sink(g0, x, z, t0b + 0.8);
      const g = box(2.6, bh, 2.6, x, 1.2, z, tx, tz, { taper: 0.25, tint }), f = { a: [x, bh / 2, z], b: [x + nx * 7, 1.5, z + nz * 7], t0: t0b, dur: rd(1.3, 1.6), mode: 1, yaw: Math.atan2(-nx, nz), ang: rd(1.2, 1.5), arc: 0 };
      add('whole', x, z, W, fallOn(g, f)); coarse.push(box(2.6, bh, 2.6, x, 0, z, tx, tz, { moss: 0 })); into(RU.walls, () => St.solid(ctx, x, z, 1.5, H)); }
  }
  // pilasters: either side of every doorway, up to its lintel, and wherever a wall across a ring meets a ring's wall, up
  // to the beams of the roof: a tall square pier on a base with a capital, falling with the walls
  // the wall over a doorway (d, maze.js mazeWalls' openings), from y0 up to y1: a great lintel block on its jambs and the
  // courses over it, coming down with the wall's top
  function lintel(d, y0, y1, t0) {
    const tx = -Math.sin(d.a), tz = Math.cos(d.a), nx = Math.cos(d.a), nz = Math.sin(d.a), span = d.w + 1.4, f = { a: [d.x, (y0 + y1) / 2, d.z], b: [d.x + nx * rd(4, 7), 1.5, d.z + nz * rd(4, 7)], t0: t0 + rd(0, 0.4), dur: rd(1.4, 1.8), mode: 1, yaw: Math.atan2(-nx, nz), ang: rd(1, 1.5), arc: 0 };
    add('whole', d.x, d.z, W, fallOn(box(span + 1.2, 1.5, T + 0.5, d.x, y0, d.z, tx, tz, { tint: 1.04, moss: 0 }), f));
    add('whole', d.x, d.z, W, fallOn(box(span, y1 - y0 - 1.5, T, d.x, y0 + 1.5, d.z, tx, tz, { tint: 0.95, moss: 0, open: 'b' }), f));
    coarse.push(box(span, y1 - y0, T, d.x, y0, d.z, tx, tz, { moss: 0 }));
    // (the horns of consecration over it, on one face or both)
    if (d.kind === 'door') for (const sd of [-1, 1]) if (hash(d.x, d.z * sd) < 0.6) add('whole', d.x, d.z, W, fallOn(hornsOf(0.42, d.x + nx * sd * (T / 2 + 0.3), y0 + 1.5, d.z + nz * sd * (T / 2 + 0.3), tx, tz), f));
  }
  const pier = (x, z, w, ax, az, t0, nx, nz, h) => {
    block(x, z, ax, az, w / 2 - 0.1, w / 2 - 0.1);
    const tint = 0.92 + dr() * 0.14; sink(box(w + 0.5, 0.9, w + 0.5, x, 0, z, ax, az, { tint: tint * 0.9 }), x, z, t0 + 0.9);
    const shaft = box(w, h - 2.1, w, x, 0.9, z, ax, az, { tint }), cap = box(w + 0.6, 1.2, w + 0.6, x, h - 1.2, z, ax, az, { tint: tint * 1.05 });
    const f = { a: [x, h / 2, z], b: [x + nx * rd(5, 8), 1.2, z + nz * rd(5, 8)], t0: t0 + rd(0, 0.3), dur: rd(1.3, 1.7), mode: 1, yaw: Math.atan2(-nx, nz), ang: rd(1.2, 1.6), arc: 0 };
    add('whole', x, z, W, fallOn(shaft, f)); add('whole', x, z, W, fallOn(cap, f)); coarse.push(box(w, h, w, x, 0, z, ax, az, { moss: 0 }));
    into(RU.walls, () => St.solid(ctx, x, z, w * 0.62, h));
  };
  const ceil = (j) => roofH(j) - ROOF.slab - ROOF.beam;   // (a corridor's ceiling: the beams' undersides)
  for (const d of doors) { if (d.kind !== 'door') continue; const tx = -Math.sin(d.a), tz = Math.cos(d.a), R = d.R, t0 = wave(d.x, d.z);
    for (const sd of [-1, 1]) { const x = d.x + tx * sd * (d.w / 2 + 0.9), z = d.z + tz * sd * (d.w / 2 + 0.9); pier(x, z, T + 0.6, tx, tz, t0, d.x / R, d.z / R, LAB.doorH + 1.2); }
    lintel(d, LAB.doorH + 1.2, wallH(d.k) + ROOF.ridge, t0); }
  for (const e of M.edges) if (e.kind === 'radial' && !e.open) { const j = Math.round((e.r0 - LAB.arena) / LAB.ring); for (const R of [e.r0, e.r1]) { if (R < LAB.arena + 0.1) continue; const x = Math.cos(e.ang) * R, z = Math.sin(e.ang) * R; pier(x, z, T + 0.5, -Math.sin(e.ang), Math.cos(e.ang), wave(x, z), Math.cos(e.ang), Math.sin(e.ang), ceil(j)); } }

  // ---- the gate and the arena's door: two battered pylons, a lintel, the horns of consecration over it; the gate's pylons'
  // feet stand through the fall, at the edge of the ruin; the arena's door comes down whole, so the middle is clear
  const portal = (d, big) => {
    const a = d.a, nx = Math.cos(a), nz = Math.sin(a), tx = -nz, tz = nx, pw = big ? 8 : 4.6, pd = big ? 11 : 5.5, open = d.w, lin = big ? H - 2 : LAB.doorH + 2, ph = lin + 4.4, t0 = wave(d.x, d.z) + 0.4, stub = big ? 11 : 1.4;
    lintel(d, lin, big ? H + ROOF.parapet[1] : wallH(0) + ROOF.ridge, t0);   // (the wall over it, up to the roof)
    for (const sd of [-1, 1]) {
      const x = d.x + tx * sd * (open / 2 + pw / 2) + nx * (big ? 2.5 : 0), z = d.z + tz * sd * (open / 2 + pw / 2) + nz * (big ? 2.5 : 0), tint = 0.95;
      block(x, z, tx, tz, pw / 2 - 0.15, pd / 2 - 0.15);
      const base = box(pw + 1, 1.4, pd + 1, x, 0, z, tx, tz, { tint: tint * 0.88 }); if (big) add('keep', x, z, W, base); else sink(base, x, z, t0 + 0.9);
      if (big) add('keep', x, z, W, box(pw, stub - 1.4, pd, x, 1.4, z, tx, tz, { tint, taper: 0.03 }));
      const g = box(pw * 0.97, ph - stub, pd * 0.97, x, stub, z, tx, tz, { tint, taper: 0.1 }), f = { a: [x, (ph + stub) / 2, z], b: [x + nx * rd(7, 10) + tx * sd * 3, 2, z + nz * rd(7, 10) + tz * sd * 3], t0, dur: 1.7, mode: 1, yaw: Math.atan2(-nx, nz), ang: 1.4, arc: 0 };
      add('whole', x, z, W, fallOn(g, f)); coarse.push(box(pw, ph, pd, x, 0, z, tx, tz, { moss: 0 }));
      if (big) { St.solid(ctx, x - tx * sd * pw * 0.25, z - tz * sd * pw * 0.25, pw * 0.48, stub); St.solid(ctx, x + tx * sd * pw * 0.2, z + tz * sd * pw * 0.2, pw * 0.48, stub); }
      into(RU.walls, () => St.solid(ctx, x, z, pw * 0.6, ph));
      // (a carved panel on each pylon's outer face, in the part that stands)
      if (big) { const g2 = new THREE.BoxGeometry(5.4, 5.4, 0.24).translate(0, 2.7, 0).rotateY(Math.atan2(-tz, tx)).translate(x + nx * (pd / 2 + 0.1), 3.4, z + nz * (pd / 2 + 0.1)), uv = g2.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5); g2.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g2.attributes.position.count * 3).fill(0.95), 3)); add('keep', x, z, LMAT.relief, g2); }
    }
    // the lintel and the horns over it, and the labrys band along its face
    const lx = d.x + nx * (big ? 2.5 : 0), lz = d.z + nz * (big ? 2.5 : 0), span = open + pw * 2, f = { a: [lx, lin + 2, lz], b: [lx + nx * 6, 1.6, lz + nz * 6], t0: t0 - 0.1, dur: 1.5, mode: 1, yaw: Math.atan2(-nx, nz), ang: 0.5, arc: 1.5 };
    add('whole', lx, lz, W, fallOn(box(span, 3.6, pd + 0.6, lx, lin, lz, tx, tz, { tint: 1.02 }), f));
    add('whole', lx, lz, W, fallOn(box(span + 1, 0.8, pd + 1.2, lx, lin + 3.6, lz, tx, tz, { tint: 1.06 }), f));
    coarse.push(box(span, 4.4, pd, lx, lin, lz, tx, tz, { moss: 0 }));
    { const g = new THREE.BoxGeometry(span * 0.8, 2.2, 0.24).translate(0, 1.1, 0).rotateY(Math.atan2(-tz, tx)).translate(lx + nx * (pd / 2 + 0.35), lin + 0.7, lz + nz * (pd / 2 + 0.35)), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + uv.getX(i) * 0.5 * (span * 0.8 / 4), 0.35 + uv.getY(i) * 0.5); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); add('whole', lx, lz, LMAT.relief, fallOn(g, f)); }
    // the horns of consecration: a stepped base and two horns rising and curling out, in the same stone
    const S = big ? 2.1 : 0.7, hw = 4.6 * S, hh2 = 6.5 * S, horns = hornsOf(S, lx, lin + 4.4, lz, tx, tz);
    add('whole', lx, lz, W, fallOn(horns, { ...f, a: [lx, lin + 4.4 + hh2 / 2, lz], b: [lx + nx * 11, 2.5, lz + nz * 11], t0: t0 - 0.25, dur: 1.9, ang: 1.6 })); coarse.push(box(hw * 2, hh2 * 0.6, 2.4 * S, lx, lin + 4.4, lz, tx, tz, { moss: 0 }));
    // (a bull's skull, bleached and huge, on the lintel's face)
    const skull = 'all/polygonvikings/sm-prop-cow-skull-01';
    if (hasPiece(skull)) for (const [g] of piece(skull, 0, 0, 0, 0, big ? 8.5 : 3)) add('whole', lx, lz, W, fallOn(skullStone(g.rotateX(Math.PI / 2).rotateY(Math.atan2(nx, nz)).translate(lx + nx * (pd / 2 + 0.5), lin + 1.8, lz + nz * (pd / 2 + 0.5))), f));   // (its brow to the sky turned to face out, flat on the lintel)
  };
  for (const d of doors) if (d.kind === 'gate') portal(d, true); else if (d.kind === 'arena') portal(d, false);
  // ---- the towers: great square bastions standing out from the outer wall, taller than it by half, each a battered body
  // on a plinth, string courses, a carved panel high on its face, arrow slits, a cornice and, on a stepped base over it,
  // the horns of consecration as wide as the tower itself, so the whole place is crowned with bulls' horns against the
  // sky; a couple have lost their tops, broken off ragged. They come down outwards with the wall, their feet left standing
  // at the ruin's edge
  for (let k = 0; k < TOWERS.n; k++) {
    const a = gateA + ((k + 0.5) / TOWERS.n) * TAU, nx = Math.cos(a), nz = Math.sin(a), tx = -nz, tz = nx, R = LAB_R + TOWERS.out, x = nx * R, z = nz * R, tint = 0.86 + hash(k, 41) * 0.12, broke = TOWERS.broken.includes(k);
    const w = TOWERS.w, d = TOWERS.d, h = (k === 0 || k === TOWERS.n - 1 ? TOWERS.h[0] : TOWERS.h[1 + (k % 2)]) + (hash(k, 43) - 0.5) * 4 - (broke ? 5 : 0), t0 = wave(x, z) + 0.4 + rd(0, 0.4), f = { a: [x, h / 2, z], b: [x + nx * 13, 2, z + nz * 13], t0, dur: rd(1.9, 2.3), mode: 1, yaw: Math.atan2(-nx, nz), ang: rd(1.2, 1.5), arc: 0 };
    add('keep', x, z, W, box(w + 1.4, 4.4, d + 1.4, x, 0, z, tx, tz, { tint: tint * 0.88, taper: 0.03 })); St.solid(ctx, x, z, w * 0.5, 4.4);
    // (at: how wide it is at a share of its height, its sides leaning in)
    const TAP = 0.16, at2 = (y) => 1 - TAP * Math.max(0, (y - 4.4) / (h - 4.4)), up = [box(w, h - 4.4, d, x, 4.4, z, tx, tz, { tint, taper: TAP, open: 'b' })];
    for (const y of [0.38, 0.7]) up.push(box(w * at2(h * y) + 0.5, 0.8, d * at2(h * y) + 0.5, x, h * y, z, tx, tz, { tint: tint * 1.06, moss: 0 }));
    const tw = w * (1 - TAP), td = d * (1 - TAP), on = (u, v) => [x + tx * u + nx * v, z + tz * u + nz * v];
    if (broke) for (let q = 0; q < 9; q++) { const u = ((q % 3) - 1) * tw * 0.33, v = (Math.floor(q / 3) - 1) * td * 0.33, [bx, bz] = on(u, v), bh = Math.max(0.3, 5.5 * hash(k * 3 + q, 47) - (q % 3) * 1.1 * (k % 2 ? 1 : -1)); up.push(box(tw * 0.33, bh, td * 0.33, bx, h, bz, tx, tz, { tint: tint * (0.85 + 0.2 * hash(q, k)), moss: 0 })); }
    else {
      up.push(box(tw + 1.2, 0.9, td + 1.2, x, h - 0.2, z, tx, tz, { tint: tint * 1.0, moss: 0 }), box(tw + 2.4, 1.1, td + 2.4, x, h + 0.7, z, tx, tz, { tint: tint * 1.06, moss: 0 }));
      up.push(box(tw * 0.92, 1.8, td * 0.92, x, h + 1.8, z, tx, tz, { tint, moss: 0 }), box(tw * 0.8, 1.4, td * 0.7, x, h + 3.6, z, tx, tz, { tint: tint * 1.04, moss: 0 }), hornsOf(1.15, x, h + 5, z, tx, tz, tint * 1.1));
      coarse.push(box(tw + 2.4, 2, td + 2.4, x, h - 0.2, z, tx, tz, { moss: 0 }), box(tw * 0.86, 3.2, td * 0.8, x, h + 1.8, z, tx, tz, { moss: 0 }), hornsOf(1.15, x, h + 5, z, tx, tz, tint)); }
    for (const [y, u] of [[h * 0.56, -2.6], [h * 0.56, 2.6], [h * 0.84, 0]]) { const [sx, sz] = on(u, (d / 2) * at2(y) - 0.15); up.push(box(0.6, 3, 0.5, sx, y, sz, tx, tz, { tint: 0.16, moss: 0 })); }
    for (const g of up) add('whole', x, z, W, fallOn(g, f));
    { const pw = 7.5, py = h * 0.38 - pw - 0.6, g = new THREE.BoxGeometry(pw, pw, 0.5).translate(0, pw / 2, 0).rotateY(Math.atan2(-tz, tx)).translate(x + nx * ((d / 2) * at2(py + pw / 2) + 0.1), py, z + nz * ((d / 2) * at2(py + pw / 2) + 0.1)), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, (k % 2) * 0.5 + uv.getX(i) * 0.5);
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.95), 3)); add('whole', x, z, LMAT.relief, fallOn(g, f)); }
    coarse.push(box(w, h, d, x, 0, z, tx, tz, { taper: TAP, moss: 0 }));
    into(RU.walls, () => { for (const u of [-3.4, 0, 3.4]) St.solid(ctx, x + tx * u, z + tz * u, 4.6, h); }); lands.push({ t: t0 + f.dur, x: x + nx * 13, z: z + nz * 13, k: 1.6 });
  }

  const figures = []; let gateDoors;
  // ---- the way down to the gate (WAY): an avenue of worn slabs over the meadow, pillars bearing the double axe along it,
  // two stone colossi of the Minotaur at the head of a great stair (a third fallen beside the avenue), and the stair down
  // to the gate between its cheek walls, fires at its foot. Built in the lane's own frame (u across, v out from the gate)
  const aged = K.SMAT.bronze.clone(); aged.color.set(0x33291a); aged.roughness = 0.6; aged.metalness = 0.55; aged.name = 'labDoor';   // (bronze gone dark with age: the axes, the gate's doors)
  const gate = doors.find((q) => q.kind === 'gate'), gnx = Math.cos(gate.a), gnz = Math.sin(gate.a), gtx = -gnz, gtz = gnx, gyaw = Math.atan2(gnx, gnz), way = (u, v) => [gate.x + gnx * v + gtx * u, gate.z + gnz * v + gtz * u];
  const ground = (x, z) => heightAt(s.x + x, s.z + z) - s.y, wayG = (u, v) => ground(...way(u, v)), spread = (u, v, r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, r], [r, -r], [-r, -r]].map(([p, q]) => wayG(u + p, v + q));
  { const n = Math.round((WAY.head - WAY.foot) / WAY.tread), ys = [], hw = WAY.w / 2;
    // (each tread as high as the ground is anywhere under it, never lower than the one before, and no riser over 0.42)
    for (let i = 0; i < n; i++) { let y = 0.1; for (const dv of [0, 0.5, 1]) for (let u = -hw; u <= hw; u += 2) y = Math.max(y, wayG(u, WAY.foot + (i + dv) * WAY.tread) + 0.06); ys.push(Math.max(y, ys[i - 1] ?? 0)); }
    for (let i = n - 2; i >= 0; i--) ys[i] = Math.max(ys[i], ys[i + 1] - 0.42);
    const c = St.w(ctx, ...way(0, 0)), lane = { s: { x: c.x, y: s.y, z: c.z }, rot: gyaw };   // (its own frame for the treads you stand on)
    for (let i = 0; i < n; i++) { const v = WAY.foot + (i + 0.5) * WAY.tread, y = ys[i], [x, z] = way(0, v), deep = i === n - 1 ? WAY.tread + 1.6 : WAY.tread, [x2, z2] = way(0, v + (deep - WAY.tread) / 2), low = y - Math.min(...[-hw, 0, hw].map((u) => wayG(u, v))) + 0.6;
      add('keep', x, z, W, box(WAY.w, low, deep + 0.06, x2, y - low, z2, gtx, gtz, { tint: 0.84 + hash(i, 61) * 0.16, moss: 0.2, open: 'b' }));
      St.top(lane, -hw, hw, v - WAY.tread / 2, v - WAY.tread / 2 + deep, y); }
    // (the cheek walls: great stepped blocks down either side of it, a bowl of fire on the lowest and the highest)
    const m = 5, per = (WAY.head + 1 - WAY.foot) / m;
    for (const sd of [-1, 1]) for (let q = 0; q < m; q++) { const v = WAY.foot + (q + 0.5) * per, [x, z] = way(sd * (hw + 1.2), v), y = ys[Math.min(n - 1, Math.round(((q + 1) * per) / WAY.tread))] + 1.1;
      add('keep', x, z, W, box(2.4, y + 1.2, per + 0.04, x, -1.2, z, gtx, gtz, { tint: 0.8 + hash(q, sd) * 0.12, moss: 0.4, open: 'b' })); add('keep', x, z, W, box(2.8, 0.45, per + 0.2, x, y, z, gtx, gtz, { tint: 1.0, moss: 0.2, open: 'b' }));
      for (const dv of [-1.2, 0, 1.2]) St.solid(ctx, ...way(sd * (hw + 1.2), v + dv), 1.3, y + 0.45); St.top(lane, -sd * (hw + 1.2) - 1.4, -sd * (hw + 1.2) + 1.4, v - per / 2 - 0.1, v + per / 2 + 0.1, y + 0.45);   // (and their flat tops to stand on)
      if (q === 0 || q === m - 1) { const top = []; brazier(St, ctx, top, K, pack, x, z, 1.3); St.solids.pop(); St.solid(ctx, x, z, 0.6, 2.9, y + 0.45); for (const [g, mt] of top) P.push([g.translate(0, y + 0.45, 0), mt]); St.flames.at(-1).position.y += y + 0.45; St.lights.at(-1).y += y + 0.45; } }
    // (the avenue: slabs laid on the land as it lies, worn, cracked and here and there gone)
    for (let v = WAY.head + 2.4, r = 0; v < WAY.end; v += 1.72, r++) for (let q = 0; q < 7; q++) { const k = hash(r * 7 + q, 67), k2 = hash(q, r * 3 + 5), u = (q - 3) * 2.28 + (r % 2 ? 0.6 : -0.6); if (k < 0.06 + 0.4 * Math.max(0, (v - 48) / 22)) continue;
      const [x, z] = way(u, v), gu = (wayG(u + 1, v) - wayG(u - 1, v)) / 2, gv = (wayG(u, v + 0.9) - wayG(u, v - 0.9)) / 1.8, g = box(2.05 + 0.18 * k2, 0.5, 1.52 + 0.16 * k, 0, -0.5, 0, 1, 0, { tint: 1.2 + k * 0.35, moss: 0, open: 'b' }), guv = g.attributes.uv, gp = g.attributes.position;
      for (let i = 0; i < guv.count; i++) guv.setXY(i, k2 * 0.8 + gp.getX(i) * 0.05, Math.floor(k * 4) / 4 + 0.125 + gp.getZ(i) * 0.1);   // (the stone's own grain, no course's joint across it)
      add('keep', x, z, W, g.rotateZ(-Math.atan(gu)).rotateX(-Math.atan(gv)).rotateY(gyaw + (k2 - 0.5) * 0.06).translate(x, Math.max(wayG(u, v), (wayG(u - 1, v) + wayG(u + 1, v)) / 2) + 0.09 + (k - 0.5) * 0.06, z)); }
    // (and the paving at the stair's foot, up to the gate)
    { const len = WAY.foot + 2.5, ap = new THREE.BoxGeometry(LAB.gate + 18, 0.14, len), uv = ap.attributes.uv, pp = ap.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pp.getX(i) / 2.4, pp.getZ(i) / 2.4); const [x, z] = way(0, len / 2 - 1.5); P.push([ap.rotateY(gyaw).translate(x, 0.02, z), K.SMAT.flags]); }
    { const v0 = WAY.foot - 2, w2 = St.w(ctx, ...way(0, (v0 + WAY.end) / 2)); clearGrass('labGate', { x: w2.x, z: w2.z, hw: hw + 1, hd: (WAY.end - v0) / 2, rot: gyaw, bare: true }); }
    // (the pillars: battered shafts of stone bearing the labrys, in pairs)
    for (const [v, pu] of WAY.pillars) for (const sd of [-1, 1]) { const [x, z] = way(sd * pu, v), y = Math.min(...spread(sd * pu, v, 1.3)); labrysPillar(add, x, y, z, gtx, gtz, 0.84 + hash(v, sd) * 0.14); P.push(...labrysAxe(aged, x, y + 11.4, z, gyaw)); St.solid(ctx, x, z, 1.5, y + 11); coarse.push(box(2, 15, 1.4, x, y, z, gtx, gtz, { moss: 0 })); }
    // (the colossi, on plinths carved with the labrys; each comes once the pack's model has loaded, looking up the avenue)
    for (const sd of [-1, 1]) { const u = sd * COLOSSI.side, v = COLOSSI.out, [x, z] = way(u, v), gs = spread(u, v, 4.6), y0 = Math.min(...gs) - 0.3, y1 = Math.max(...gs) + COLOSSI.plinth;
      add('keep', x, z, W, box(9.6, y1 - y0 - 0.7, 9.6, x, y0, z, gtx, gtz, { tint: 0.86, taper: 0.04, moss: 0 })); add('keep', x, z, W, box(10, 0.8, 10, x, y1 - 0.8, z, gtx, gtz, { tint: 1.0, moss: 0 }));
      St.solid(ctx, x, z, 5.2, y1 + COLOSSI.h); for (const [p, q] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) St.solid(ctx, ...way(u + p * 3.5, v + q * 3.5), 1.5, y1 + COLOSSI.h); coarse.push(box(9.6, y1 - y0, 9.6, x, y0, z, gtx, gtz, { moss: 0 }), box(7, COLOSSI.h, 4.5, x, y1, z, gtx, gtz, { moss: 0 }));
      figures.push(poseOf('minotaur', sd < 0 ? 'Attack1' : 'Taunt', sd < 0 ? 0.95 : 1.1).then((g) => g && colossus(ctx.grp, g, x, y1 - 0.05, z, gyaw, COLOSSI.h / 3.2, 0.95))); }
    // (and the one that fell, on its back beside the avenue, its horns towards you as you come, sunk in the turf and lying
    // with the slope; its axe, flung from its hand in the creature's own fall, left out)
    { const [x, z] = way(FALLEN.side, FALLEN.out), y = wayG(FALLEN.side, FALLEN.out), k = FALLEN.h / 3.2, yaw = gyaw + Math.PI + 0.3, slope = (wayG(FALLEN.side, FALLEN.out + 6) - wayG(FALLEN.side, FALLEN.out - 6)) / 12;
      figures.push(poseOf('minotaur', 'Death', 2.0).then((g) => { if (!g) return null; const q = g.attributes.position, keep = []; for (let i = 0; i < q.count; i += 3) if (Math.min(q.getZ(i), q.getZ(i + 1), q.getZ(i + 2)) > -3.75) for (let j = i; j < i + 3; j++) keep.push(q.getX(j), q.getY(j), q.getZ(j));
        const b = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)).translate(-0.4, 0, 2.1).rotateX(Math.atan(slope)); b.computeVertexNormals(); g.dispose(); return colossus(ctx.grp, b, x, y - 0.5, z, yaw, k, 0.85); }));
      for (const q of [-5.5, -1.5, 2.5, 6]) { const v = FALLEN.out - q, [px, pz] = [x + Math.sin(yaw) * q, z + Math.cos(yaw) * q]; St.solid(ctx, px, pz, 3, wayG(FALLEN.side, v) + 3.4); }
      coarse.push(box(17, 3.6, 7, x, y - 0.5, z, Math.sin(yaw), Math.cos(yaw), { moss: 0 })); }
  }

  // ---- the arena: the altar on its stepped dais, its fires, a ring of great columns inside the wall (some broken),
  // statues fallen, under the dome (below)
  // (the dais grimed with old smoke and blood: clean white marble stood out of the dark like a shop window)
  let top; const grime = new Map(), sooty = (m) => { if (!grime.has(m)) { const c = pixelLike(wetLike(m.clone(), m), m); c.color.multiply(new THREE.Color(0.4, 0.33, 0.28)); grime.set(m, c); } return grime.get(m); };
  if (pack) { P.push(...pieceAt('plDais', 0, 0, 0).map(([g, m]) => [g, sooty(m)])); top = 1.05; for (let i = 0; i < 3; i++) { const k = 2.625 - i * 0.583; St.top(ctx, -k, k, -k, k, 0.35 * (i + 1)); } }
  else { top = K.steps(P, 5, 5, 3, 0.35, 0, K.SMAT.stone); P.push([K.uvBox(2.2, 1.0, 1.4).translate(0, top + 0.5, 0), K.SMAT.marble]); St.stepTops(ctx, 5, 5, 3, 0.35); }
  P.push([new THREE.TorusGeometry(0.9, 0.12, 6, 18, Math.PI).rotateZ(Math.PI).translate(0, pack ? top + 2.3 : top + 1.95, 0), K.SMAT.bronze]);
  for (const sx of [-1, 1]) { if (pack) P.push(...piece('plBrazier', sx * 3.4, 0, 2, 0, 0.7)); else P.push([new THREE.CylinderGeometry(0.35, 0.2, 1.1, 10).translate(sx * 3.4, top + 0.55, 2), K.SMAT.bronze]);
    St.fire(ctx, sx * 3.4, pack ? 1.45 : top + 1.1, 2); if (pack) St.solid(ctx, sx * 3.4, 2, 0.6, 1.4); }
  St.solid(ctx, 0, 0, 1.3, top + 1);
  St.uses.push({ kind: 'summon', boss: 'minotaur', at: St.w(ctx, 0, 1.4), r: 3.2, center: St.w(ctx, 0, 0), land: St.w(ctx, 0, -7) });   // (land: where he comes down, behind the altar from you)
  // the colonnade: COLS.n great Minoan columns round the floor (narrower at the foot than the head, fluted, painted the red
  // of old blood under black cushion capitals), carrying a gallery that runs round the arena's wall under the dome; they
  // stand when it all comes down, the gallery falling from their heads. A brazier at the foot of every other one
  const DOOR = (a, w) => Math.abs(Math.atan2(Math.sin(a - M.door.at), Math.cos(a - M.door.at))) * COLS.r < w;
  const Rin = LAB.arena - T / 2, gy = COLS.h + 1.8;   // (the gallery's floor under its parapet)
  for (let i = 0; i < COLS.n; i++) {
    const a = ((i + 0.5) / COLS.n) * TAU + M.door.at, x = Math.cos(a) * COLS.r, z = Math.sin(a) * COLS.r; if (DOOR(a, 5)) continue;
    for (const [g, m] of minoanColumn(x, z, COLS.h, a)) add('keep', x, z, m, g);
    St.solid(ctx, x, z, COLS.top * 0.9, COLS.h); plan.rounds.push({ x, z, r: COLS.foot });
    // (the beam from its head back to the wall, under the gallery)
    { const ca = Math.cos(a), sa = Math.sin(a), rm = (COLS.r + Rin) / 2, f = { a: [ca * rm, COLS.h, sa * rm], b: [ca * rm * 0.8, 1, sa * rm * 0.8], t0: 0.4 + rd(0, 0.4), dur: rd(1.3, 1.7), mode: 1, yaw: a + Math.PI / 2, ang: rd(0.6, 1.2), arc: 0 };
      add('whole', x, z, W, fallOn(box(Rin - COLS.r + 1.6, 1.0, 1.6, ca * rm, COLS.h - 1, sa * rm, ca, sa, { tint: 0.7, moss: 0 }), f)); }
    if (i % 2) { brazier(St, ctx, P, K, pack, Math.cos(a) * (COLS.r - 2.8), Math.sin(a) * (COLS.r - 2.8), 1.1); Object.assign(St.lights.at(-1), { k: 7.5, d: 15 }); }
  }
  // (the gallery: its floor on the columns' heads and the beams, its parapet; in lengths that fall in, between the dome's courses and the walls)
  for (let q = 0; q < COLS.n; q++) {
    const a0 = (q / COLS.n) * TAU + M.door.at, a1 = ((q + 1) / COLS.n) * TAU + M.door.at, ac = (a0 + a1) / 2, rm = (COLS.r + Rin) / 2, px = Math.cos(ac) * rm, pz = Math.sin(ac) * rm;
    const f = { a: [px, gy, pz], b: [px * 0.7, 1, pz * 0.7], t0: 0.3 + rd(0, 0.5), dur: rd(1.4, 1.9), mode: 1, yaw: ac + Math.PI / 2, ang: rd(-0.9, 0.9), arc: rd(0, 1.5) };
    add('whole', px, pz, W, fallOn(sector(COLS.r - COLS.top - 0.4, Rin, a0, a1, COLS.h, gy, { tint: 0.66, moss: 0, under: 0.45 }), f));
    add('whole', px, pz, W, fallOn(sector(COLS.r - COLS.top - 0.4, COLS.r - COLS.top + 0.2, a0 + 0.004, a1 - 0.004, gy, gy + 1.3, { tint: 0.78, moss: 0.2 }), f));
    coarse.push(sector(COLS.r - COLS.top - 0.4, Rin, a0, a1, COLS.h, gy + 1.3, { tint: 0.66, step: 9 }));
  }
  // (the horns of consecration on the altar's dais, behind it: what he comes down before)
  add('keep', 0, -3.4, W, box(8.4, top + 0.3, 2.6, 0, 0, -3.4, 1, 0, { tint: 0.8, moss: 0 })); add('keep', 0, -3.4, W, hornsOf(0.85, 0, top + 0.3, -3.4, 1, 0, 1.1)); for (const sx of [-3.2, 0, 3.2]) St.solid(ctx, sx, -3.4, 1.2, top + (sx ? 5.8 : 2.2));
  if (hasPiece('all/polygonvikings/sm-prop-cow-skull-01')) for (const [g] of piece('all/polygonvikings/sm-prop-cow-skull-01', 0, 0, 0, 0, 2.6)) add('keep', 0, -2.3, W, skullStone(g.rotateX(Math.PI / 2).translate(0, top + 1.2, -2.3)));
  // (those who came this far, turned to stone where they stood: one at the foot of every column without a fire, and four out on the
  // floor, no two alike: tools/assets/stone-men.py. They go with the walls when it falls: propsG, below)
  const caught = []; for (let i = 0; i < COLS.n; i += 2) { const a = ((i + 0.5) / COLS.n) * TAU + M.door.at + 0.06, r = COLS.r - 3.1; if (!DOOR(a, 6)) caught.push([Math.cos(a) * r, Math.sin(a) * r, Math.atan2(-Math.cos(a), -Math.sin(a)) + (hash(i, 91) - 0.5) * 1.4]); }
  const CLEARWAY = (x, z) => { const c = Math.cos(M.door.at), s = Math.sin(M.door.at); return x * c + z * s > -2 && Math.abs(x * s - z * c) < 3.2; };   // (none on the straight way from the door to the altar: his, and yours)
  for (const [a, r, t] of [[1.9, 18, 2.4], [3.4, 17, 0.4], [4.9, 18.5, 3.6], [0.4, 16.5, 5]]) if (!CLEARWAY(Math.cos(a) * r, Math.sin(a) * r)) caught.push([Math.cos(a) * r, Math.sin(a) * r, t]);
  St.crater(RU, [0, -7], 28, 9091);

  // ---- the roof: over every cell of the maze its slab, on beams across the corridor, each ring's a step higher than the
  // one outside it (roofH), between the walls, which stand up through it a little; over a few cells (ROOF.holes) part of
  // it has fallen in, the sun coming through onto the floor (and a shaft of light drawn in the air: below), the slab lying
  // broken against the wall. It comes down a moment before the walls, straight down into the corridors
  const holes = [];
  for (const c of M.cells) {
    const j = c.k, y1 = roofH(j), y0 = y1 - ROOF.slab, rm = (c.r0 + c.r1) / 2, am = (c.a0 + c.a1) / 2, tint = 0.5 + hash(c.id, 7) * 0.14;
    const hole = c !== M.gate.cell && c !== M.door.cell && hash(c.k * 3.7 + 11, c.i * 1.3 + 5) < ROOF.holes, hw = hole ? (2.8 + hash(c.id, 9) * 1.4) / rm : 0;
    const spans = hole ? [[c.a0, am - hw], [am + hw, c.a1]] : [[c.a0, c.a1]];
    for (const [a0, a1] of spans) {
      const ac = (a0 + a1) / 2, px = Math.cos(ac) * rm, pz = Math.sin(ac) * rm, t0 = wave(px, pz) - 0.3 + rd(0, 0.3);
      const f = { a: [px, (y0 + y1) / 2, pz], b: [px + rd(-1, 1), 0.7, pz + rd(-1, 1)], t0, dur: rd(1.5, 1.9), mode: 1, yaw: ac, ang: rd(-0.45, 0.45), arc: 0 };
      add('whole', px, pz, W, fallOn(sector(c.r0, c.r1, a0, a1, y0, y1, { tint, moss: 0.35 }), f));
      // (its beams, across the corridor from wall to wall)
      const n = Math.max(1, Math.round(((a1 - a0) * rm) / ROOF.every));
      for (let i = 0; i < n; i++) { const a = a0 + ((i + 0.5) * (a1 - a0)) / n; add('whole', px, pz, W, fallOn(box(LAB.ring - T + 0.6, ROOF.beam, ROOF.beamW, Math.cos(a) * rm, y0 - ROOF.beam, Math.sin(a) * rm, Math.cos(a), Math.sin(a), { tint: tint * 0.85, moss: 0, open: 't' }), f)); }
      if (hash(c.id, 13) < 0.25) lands.push({ t: t0 + f.dur, x: px, z: pz, k: 1.2 });
    }
    for (const [a0, a1] of spans) coarse.push(sector(c.r0, c.r1, a0, a1, y0, y1, { tint, moss: 0.35, step: 8, open: 'b' }));   // (its holes seen from afar too)
    if (!hole) continue;
    // (the slab that fell, lying broken against the outer wall, and a few pieces of it; solid, till it all falls)
    const sx = Math.cos(am) * (c.r1 - T / 2 - 2.4), sz = Math.sin(am) * (c.r1 - T / 2 - 2.4), tx = -Math.sin(am), tz = Math.cos(am), L = hw * rm * 1.5;
    sink(box(L, 0.9, 4.2, 0, -0.45, 0, 1, 0, { tint, moss: 0.5 }).rotateX(0.5).rotateY(Math.atan2(-tz, tx)).translate(sx, 1.25, sz), sx, sz, wave(sx, sz) + 1);
    for (let k = 0; k < 3; k++) { const u = lr(-L / 2, L / 2), off = lr(1.6, 3.6), x = sx + tx * u - Math.cos(am) * off, z = sz + tz * u - Math.sin(am) * off, yaw = lr(0, TAU); sink(box(lr(0.6, 1.4), lr(0.3, 0.6), lr(0.6, 1.2), x, 0, z, Math.cos(yaw), Math.sin(yaw), { tint, moss: 0.3 }), x, z, wave(x, z) + 1); }
    for (const u of [-L / 3, 0, L / 3]) into(RU.walls, () => St.solid(ctx, sx + tx * u, sz + tz * u, 1.5, 2.6));
    holes.push({ x: Math.cos(am) * rm, z: Math.sin(am) * rm, top: y1, w: hw * rm * 2, a: am }); plan.holes.push({ ...holes.at(-1), hw, r0: c.r0, r1: c.r1 });
  }
  // ---- the dome over the arena: a tholos of DOME.courses stepped courses springing from the arena's wall, each a ring of
  // DOME.pieces great curved blocks set further in than the one below (in a quarter round: steep at the foot, closing over
  // towards the crown), open to the sky at its crown (the oculus: the arena's light, and where the Minotaur comes down).
  // It falls in first, the top courses first, inwards onto the arena's floor
  { const yb = wallH(0) + ROOF.ridge, Rin = LAB.arena - T / 2, N = DOME.courses;
    for (let i = 0; i < N; i++) {
      // (each course reaches back over the one it stands on and a metre more: near the crown, where they close in fastest,
      // the last came short of the one under it and a ring of sun fell through, a dashed white arc on the arena's floor)
      const rAt = (k) => DOME.oculus + (Rin - DOME.oculus) * Math.cos((Math.max(0, k / (N - 1)) * Math.PI) / 2);
      const u = i / (N - 1), r = rAt(i), y0 = yb + i * DOME.course, y1 = y0 + DOME.course, th = Math.max(DOME.thick * (1 - u * 0.3), rAt(i - 1) - r + 1), off = (i % 2) * (Math.PI / DOME.pieces), tint = 0.7 + hash(i, 3) * 0.1;
      for (let q = 0; q < DOME.pieces; q++) {
        const a0 = off + (q / DOME.pieces) * TAU, a1 = off + ((q + 1) / DOME.pieces) * TAU, ac = (a0 + a1) / 2, rm = r + th / 2, px = Math.cos(ac) * rm, pz = Math.sin(ac) * rm, k = rd(0.3, 0.7);
        const f = { a: [px, (y0 + y1) / 2, pz], b: [px * k, 1.2, pz * k], t0: 0.05 + (N - 1 - i) * 0.07 + rd(0, 0.35), dur: rd(1.5, 2.1), mode: 1, yaw: Math.atan2(Math.cos(ac), -Math.sin(ac)), ang: rd(0.8, 1.6) * (q % 2 ? 1 : -1), arc: rd(0, 2.5) };
        add('whole', px, pz, W, fallOn(sector(r + (i === N - 1 ? hash(q, 51) * 1.8 : 0), r + th, a0, a1, y0, y1, { tint, moss: 0.7, under: 0.5 }), f));   // (the crown's own blocks broken back unevenly: the sun's pool ragged with them)
        if (q % 3 === 0) lands.push({ t: f.t0 + f.dur, x: px * k, z: pz * k, k: 1.3 });
      }
      coarse.push(sector(r, r + th, 0, TAU, y0, y1, { tint, moss: 0.7, step: 9 }));
    }
    // (and on the crown a ring of great stone horns, curling up and in over the opening: the Labyrinth's crown, seen from
    // across the meadows; they go with the top course)
    const yt = yb + N * DOME.course, rc = DOME.oculus + 1.7;
    for (let q = 0; q < CROWN.n; q++) { const a = ((q + 0.5) / CROWN.n) * TAU, px = Math.cos(a) * rc, pz = Math.sin(a) * rc, hk = CROWN.h * (hash(q, 53) < 0.2 ? 0.45 : 0.85 + 0.3 * hash(q, 57)), g = tusk(px, yt - 0.3, pz, a, hk, 1.25); coarse.push(g.clone());
      add('whole', px, pz, W, fallOn(g, { a: [px, yt + hk / 2, pz], b: [px * 0.6, 1.2, pz * 0.6], t0: rd(0, 0.3), dur: rd(1.7, 2.1), mode: 1, yaw: Math.atan2(Math.cos(a), -Math.sin(a)), ang: rd(0.8, 1.6), arc: rd(0, 2) })); } }

  // ---- the maze's floor: worn flagstones from the outer wall in, even (what is left when it falls); over it while the
  // maze stands, slabs of their own, cracked, tilted and sunk, two or three to a cell, going with the walls
  // (its own material, the sites' flagstones drawn a little forward of the ground under them: from a few hundred metres
  // the depth can't tell four centimetres apart and the meadow's green came through in streaks)
  { const fl = new THREE.CircleGeometry(LAB_R + 1, 120).rotateX(-Math.PI / 2).translate(0, 0.05, 0), fu = fl.attributes.uv, fp = fl.attributes.position; for (let i = 0; i < fu.count; i++) fu.setXY(i, fp.getX(i) / 2.4, fp.getZ(i) / 2.4);
    FLOOR ||= pixelate(wettable(new THREE.MeshStandardMaterial({ map: K.SMAT.flags.map, roughness: 0.95, color: K.SMAT.flags.color, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), { dark: 0.66, gloss: 0.26 }), 'stone'); P.push([fl, FLOOR]); }
  const mid = (c) => [(c.a0 + c.a1) / 2, (c.r0 + c.r1) / 2], at = (c, da = 0, dr2 = 0) => { const [a, r] = mid(c); return [Math.cos(a + da / r) * (r + dr2), Math.sin(a + da / r) * (r + dr2)]; };
  for (const c of M.cells) for (let k = 0, n = 2 + Math.floor(lr(0, 2)); k < n; k++) {
    const [x, z] = at(c, lr(-5, 5), lr(-3.2, 3.2)), yaw = lr(0, TAU), t = wave(x, z) + 0.9;
    sink(box(lr(1.0, 1.9), 0.16, lr(1.0, 1.9), 0, -0.08, 0, Math.cos(yaw), Math.sin(yaw), { tint: lr(0.95, 1.2), moss: 0, open: 'b' }).rotateX(lr(-0.06, 0.06)).rotateZ(lr(-0.06, 0.06)).translate(x, lr(-0.03, 0.05), z), x, z, t);
    if (dr() < 0.35) { const [cx, cz] = at(c, lr(-5, 5), lr(-3.2, 3.2)), cy = lr(0, TAU); sink(box(lr(1.2, 3), 0.03, 0.07, cx, 0.045, cz, Math.cos(cy), Math.sin(cy), { tint: 0.3, moss: 0, open: 'b' }), cx, cz, t); }   // (a crack across the paving)
  }
  // ---- dressing the corridors: braziers at some of the ways' meeting places, fires on the walls (sconces), bones, broken
  // shields and helmets in the dead ends, a broken statue and a bull's skull on a plinth in each chamber, mist low down,
  // the sun's light falling in where the roof has gone. The braziers, the sconces and the chambers' statues go with the
  // walls (PP, propsG: hidden once it has fallen, their colliders with the walls', their fires out), so the ruin's floor
  // is clear; the bones and the shields lie flat and stay
  const PP = [], propsG = new THREE.Group(), vanLights = []; ctx.grp.add(propsG);
  const vanFire = () => { const f = St.flames.at(-1); f.removeFromParent(); propsG.add(f); vanLights.push(St.lights.at(-1)); };
  const dim = (k = 6, d = 13) => Object.assign(St.lights.at(-1), { k, d });   // (the maze's fires lighting less than the sites' great fires: structures.js update)
  const meets = M.cells.filter((c) => c.nb.filter((e) => e.open).length >= 3 && !M.halls.some((h) => h.cells.includes(c)) && M.ways.some((w) => w.includes(c)));   // (on the right way only, as every fire in the maze: below)
  for (let i = 0, n = 0; i < meets.length && n < 8; i += 3) { const c = meets[(i * 7) % meets.length], [x, z] = at(c, 0, LAB.ring / 2 - T / 2 - 1.1); into(RU.walls, () => brazier(St, ctx, PP, K, pack, x, z, 0.9)); vanFire(); dim(); n++; }
  // the fires on the walls: a bronze bowl on a stone bracket at SCONCE.y, on the face of a ring's wall in a cell here and
  // there (never across a doorway); a lit one is a little light, enough to make for
  // (SCONCE.k, .d), its flame seen far down the dark
  const bowl = 'all/polygonancientempire/sm-prop-brazier-04';
  //   The fires show the way (the user, 19 Dec: "I cannot get into the center"): they burn along the way from the gate to
  // the arena and nowhere else, in the first cell past each parting of the ways and never more than a few cells apart, so
  // where the bowls are cold or there are none you have taken a wrong turning. And two braziers stand just
  // inside the gate, so its opening is seen to be one from outside: it was a black hole with a dark wall behind it.
  const blocked = (R, am, more) => doors.some((d) => Math.abs(d.R - R) < 0.1 && Math.abs(Math.atan2(Math.sin(d.a - am), Math.cos(d.a - am))) * R < d.w / 2 + more);
  // (a place along a cell's walls, clear of its doorways: near its middle for choice, else wherever there is one)
  const spot = (c) => { const first = hash(c.id, 23) < 0.5; for (const q of [(hash(c.id, 21) - 0.5) * 0.3, 0, 0.28, -0.28, 0.38, -0.38]) for (const o of [first, !first]) { const a = (c.a0 + c.a1) / 2 + q * (c.a1 - c.a0); if (!blocked(o ? c.r1 : c.r0, a, 1.2)) return [a, o]; } return null; };
  const litWay = new Map(), onWay = new Set(M.ways.flat()); for (const w of M.ways) { let last = 0, due = false; w.forEach((c, i) => { if (!i || litWay.has(c)) return; due ||= (w[i - 1].nb.filter((e) => e.open).length >= 3 && i - last > 1) || i - last >= SCONCE.apart; const at = due && spot(c); if (at) { litWay.set(c, at); last = i; due = false; } }); }
  for (const sg of [-1, 1]) { const [x, z] = way(sg * 3.9, -T / 2 - 2.2); into(RU.walls, () => brazier(St, ctx, PP, K, pack, x, z, 1.2)); vanFire(); dim(14, 22); }
  for (const c of M.cells) {
    const lit = litWay.has(c), at = lit ? litWay.get(c) : !onWay.has(c) && hash(c.k * 7.3 + 1, c.i * 2.9 + 4) < SCONCE.cold ? spot(c) : null; if (!at) continue;
    const [am, outer] = at, R = outer ? c.r1 : c.r0, sd = outer ? -1 : 1;
    const nx = Math.cos(am) * sd, nz = Math.sin(am) * sd, tx = -Math.sin(am), tz = Math.cos(am), face = R + sd * (T / 2 + 0.05), y = SCONCE.y, x0 = Math.cos(am) * face, z0 = Math.sin(am) * face;
    PP.push([box(0.9, 0.5, 1.0, x0 + nx * 0.45, y - 0.5, z0 + nz * 0.45, tx, tz, { tint: 0.85, moss: 0 }), W], [box(0.5, 0.9, 0.6, x0 + nx * 0.25, y - 1.4, z0 + nz * 0.25, tx, tz, { tint: 0.8, moss: 0, taper: 0.2 }), W]);
    const bx = x0 + nx * 0.62, bz = z0 + nz * 0.62;
    if (hasPiece(bowl)) PP.push(...piece(bowl, bx, y, bz, am, 0.95)); else PP.push([new THREE.CylinderGeometry(0.5, 0.28, 0.4, 10).translate(bx, y + 0.2, bz), K.SMAT.bronze]);
    if (lit) { St.fire(ctx, bx, y + 0.42, bz, 0.7); vanFire(); Object.assign(St.lights.at(-1), { k: SCONCE.k, d: SCONCE.d, sconce: true }); }
    else PP.push([new THREE.CylinderGeometry(0.36, 0.36, 0.06, 10).translate(bx, y + 0.3, bz), K.SMAT.dark]);   // (cold: black char in the bowl)
  }
  // the gate's two doors, plates of bronze gone green-brown on timber, as high as the gate: one still hangs on its hinges,
  // swung out against the pylon (it goes with the walls), the other has broken off and fallen out onto the stair; a pair of broken chains hang from the lintel
  { const d = doors.find((q) => q.kind === 'gate'), nx = Math.cos(d.a), nz = Math.sin(d.a), tx = -nz, tz = nx, lh = H - 2.6, lw = LAB.gate / 2 - 0.3;
    const leaf = (lh) => { const gs = [new THREE.BoxGeometry(lw, lh, 0.45)];
      for (const y of [0.03, 0.27, 0.5, 0.73, 0.97]) gs.push(new THREE.BoxGeometry(lw + 0.1, 0.55, 0.7).translate(0, (y - 0.5) * lh, 0));
      for (const x of [-1, 1]) gs.push(new THREE.BoxGeometry(0.5, lh, 0.7).translate(x * (lw / 2 - 0.22), 0, 0));
      for (let r = 0; r < 12; r++) for (let c = 0; c < 4; c++) gs.push(new THREE.CylinderGeometry(0.13, 0.2, 0.18, 6).rotateX(Math.PI / 2).translate((c - 1.5) * lw * 0.21, (r / 11 - 0.5) * lh * 0.92 + 0.6, 0.3));
      gs.push(new THREE.TorusGeometry(0.85, 0.13, 6, 16).translate(-lw * 0.32, -lh * 0.16, 0.6)); return mergeGeometries(gs); };
    const hx = d.x + tx * (LAB.gate / 2 - 0.35) + nx * 8, hz = d.z + tz * (LAB.gate / 2 - 0.35) + nz * 8, sw = -0.12;
    const cx = Math.cos(sw) * nx - Math.sin(sw) * nz, cz = Math.sin(sw) * nx + Math.cos(sw) * nz;   // (the way it stands out from its hinge, a little past square)
    PP.push([leaf(lh).translate(0, lh / 2 + 0.1, 0).rotateY(Math.atan2(-cz, cx)).translate(hx + cx * lw / 2, 0, hz + cz * lw / 2), aged]);
    into(RU.walls, () => St.wall(ctx, hx + cx * 0.3, hz + cz * 0.3, hx + cx * (lw - 0.3), hz + cz * (lw - 0.3), lh, 0.46)); for (const q of RU.walls) if (q.h === lh) delete q.wall;   // (the whole leaf: at two metres apart its colliders let you walk through it between them)
    // (the fallen one lies on the stair, down its one side, its foot where it hung: a ramp of bronze a little steeper than
    // the stair, waist-high over its treads. You jump up on it and walk it, as steep as it lies; its sides stop you, all
    // the way round. The player, 19 Dec: "I jumped on the door and I fell inside the door and then I got stuck": it had
    // no top, only rounds that pushed you from one into the next)
    { const fl = lh * 0.72, lean = 0.36, u = -WAY.w / 2 + lw / 2 + 0.5, v = WAY.foot - 0.3 + (Math.cos(lean) * fl) / 2, y = 0.5 + (Math.sin(lean) * fl) / 2, [x, z] = way(u, v), yaw = gyaw + 0.04; P.push([leaf(fl).rotateX(-Math.PI / 2 - lean).rotateY(yaw).translate(x, y, z), aged]);
      const c = St.w(ctx, x, z), sz = Math.tan(lean), hl = (Math.cos(lean) * fl) / 2, sn = Math.sin(yaw), cs = Math.cos(yaw), over = 0.34, top = (wx, wz) => s.y + y + over + Math.max(-hl, Math.min(hl, (wx - c.x) * sn + (wz - c.z) * cs)) * sz;
      St.top({ s: { x: c.x, y: s.y, z: c.z }, rot: yaw }, -lw / 2 - 0.05, lw / 2 + 0.05, -hl, hl, y + over, false, { sz });
      const n = 14, r = 0.75, at2 = (q, k) => [x + cs * q + sn * k, z - sn * q + cs * k];
      for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) { const k = -hl + r + ((2 * hl - 2 * r) * i) / (n - 1), q = (j / 2 - 1) * (lw / 2 - r); St.solid(ctx, ...at2(q, k), r, 2 * hl * sz + 1, 0, top); }
      // (where the two of them are, in the world, for the tests: a place on the fallen one, across it and up it; a place by the hanging one, along it and off its face)
      const W = (lx, lz) => { const q = St.w(ctx, lx, lz); return [q.x, q.z]; }, h0 = W(hx, hz);
      gateDoors = { w: lw, h: 2 * hl, fallen: (q, k) => W(...at2(q, k)), hung: (u, o) => W(hx + cx * lw * u - cz * o, hz + cz * lw * u + cx * o), along: (wx, wz) => ((wx - h0[0]) * cx + (wz - h0[1]) * cz) / lw, side: (wx, wz) => (wz - h0[1]) * cx - (wx - h0[0]) * cz }; }
    const links = []; for (const sd of [-1, 1]) { const n = sd < 0 ? 30 : 17; for (let i = 0; i < n; i++) links.push(new THREE.TorusGeometry(0.3, 0.075, 5, 8).scale(1, 1.45, 1).rotateY(i % 2 ? Math.PI / 2 : 0).rotateZ(Math.sin(i * 0.9 + sd) * 0.03).translate(d.x + tx * sd * 3.4 + nx * 2.5, H - 2 - 0.4 - i * 0.62, d.z + tz * sd * 3.4 + nz * 2.5)); }
    PP.push([mergeGeometries(links), K.SMAT.dark]); }
  // (a basket of torches left just inside the gate, for those who come without one: loot.js torches)
  { const d = doors.find((q) => q.kind === 'gate'), R = LAB_R - T / 2 - 1.3, a = d.a + (d.w / 2 + 2.4) / R, x = Math.cos(a) * R, z = Math.sin(a) * R;
    St.stash(ctx, 'torches', () => { P.push(...piece('twBasket', x, 0, z, a, 1.2));
      for (let k = 0; k < 4; k++) { const ta = k * 1.7, lean = 0.18 + k * 0.05, g = new THREE.CylinderGeometry(0.05, 0.06, 1.0, 6).translate(0, 0.5, 0).rotateZ(lean).rotateY(ta), h = new THREE.CylinderGeometry(0.11, 0.08, 0.24, 7).translate(0, 1.0, 0).rotateZ(lean).rotateY(ta);
        P.push([g.translate(x + Math.cos(ta) * 0.12, 0.2, z + Math.sin(ta) * 0.12), K.SMAT.wood], [h.translate(x + Math.cos(ta) * 0.12, 0.2, z + Math.sin(ta) * 0.12), K.SMAT.dark]); } }, x, z, 0, { sub: 'The Labyrinth' });
    St.solid(ctx, x, z, 0.5, 1); }
  const BN = ['all/pnb-swamp-marshland/sm-prop-bone-pile-01', 'all/pnb-swamp-marshland/sm-prop-bone-ribcage-01', 'all/pnb-swamp-marshland/sm-prop-bone-pile-02', 'all/pnb-swamp-marshland/sm-prop-bone-skull-01'];
  const skull0 = BN[3], SH = ['all/greekwarfare/shield-hoplon-sparta', 'all/greekwarfare/shield-hoplon-athens', 'all/greekwarfare/shield-hoplon-corinth-a'], HELM = 'all/polygonancientempire/sm-chr-attach-helmet-01', SPEAR = 'all/polygonancientempire/sm-wep-spear-01';
  // (and on the arena's floor, what the Minotaur has left of those who reached him: bones, shields, helmets and spears,
  // flat, between the altar's dais and the columns, never in the door's way)
  for (let k = 0, n = 0; k < 60 && n < 16; k++) { const a = hash(k, 71) * TAU, r = 6.5 + hash(k, 73) * 13, x = Math.cos(a) * r, z = Math.sin(a) * r, yaw = hash(k, 79) * TAU; if (DOOR(a, 4) || Math.hypot(x, z + 7) < 5) continue; n++;
    const kind = n % 5, id = kind === 1 ? SH[n % 3] : kind === 2 ? HELM : kind === 3 ? SPEAR : BN[n % 4]; if (!hasPiece(id)) continue;
    if (kind === 1) P.push(...piece(id, 0, 0, 0, 0, 1.3).map(([g, m]) => [g.rotateX(-Math.PI / 2 + 0.06).rotateY(yaw).translate(x, 0.16, z), m]));
    else if (kind === 2) P.push(...piece(id, x, 0.06, z, yaw, 1.4).map(([g, m]) => [g.translate(0, 0, 0), m]));
    else if (kind === 3) P.push(...piece(id, 0, 0, 0, 0, 1.3).map(([g, m]) => [g.rotateZ(Math.PI / 2 - 0.05).rotateY(yaw).translate(x, 0.1, z), m]));
    else P.push(...piece(id, x, 0.06, z, yaw, 1.5 + hash(k, 83) * 0.8)); }
  M.deadEnds.forEach((c, i) => {
    // (heaped against the dead end's far wall: those who came this way and got no further)
    const e = c.nb.find((q) => q.open), o = M.other(e, c), [cx, cz] = at(c), [ox, oz] = at(o), l = Math.hypot(cx - ox, cz - oz) || 1, bx = (cx - ox) / l, bz = (cz - oz) / l, x = cx + bx * 2.5, z = cz + bz * 2.5, sx = -bz, sz = bx, rot = Math.atan2(-bx, -bz);
    for (let k = 0; k < 3; k++) { const b = BN[(i + k) % 3], u = lr(-2.5, 2.5); if (hasPiece(b)) P.push(...piece(b, x + sx * u, 0.06, z + sz * u, lr(0, TAU), lr(1.6, 2.1))); }
    if (hasPiece(BN[3])) for (let k = 0; k < 2; k++) P.push(...piece(BN[3], x + sx * lr(-2, 2) - bx * lr(0.5, 2), 0.06, z + sz * lr(-2, 2) - bz * lr(0.5, 2), rot + lr(-1, 1), 1.6));
    const shield = SH[i % 3]; if (hasPiece(shield)) for (let k = 0; k < 2; k++) { const half = (i + k) % 2 ? [[-9, 0, -9, 9, -9, 9]] : null, u = lr(-3, 3), lean = k ? -Math.PI / 2 + lr(-0.2, 0.2) : -0.35;   // (one leant on the wall, one lying; half of some cut away, split by a blow)
      for (const [gg, m] of piece(shield, 0, 0, 0, 0, 1.3, half)) (k ? P : PP).push([gg.rotateX(lean).rotateY(rot + lr(-0.4, 0.4)).translate(x + sx * u + bx * (k ? -lr(0.5, 2) : 1.2), k ? 0.14 : 0.82, z + sz * u + bz * (k ? -lr(0.5, 2) : 1.2)), m]); }   // (the one leant on the wall goes with it)
    if (hasPiece(HELM)) P.push(...piece(HELM, x + sx * lr(-2, 2) - bx, 0.05, z + sz * lr(-2, 2) - bz, lr(0, TAU), 1.4).map(([g, m]) => [g.rotateZ(1.4).translate(0, 0.2, 0), m]));
    if (hasPiece(SPEAR)) P.push(...piece(SPEAR, 0, 0, 0, 0, 1.2).map(([g, m]) => [g.rotateZ(Math.PI / 2 - 0.08).rotateY(lr(0, TAU)).translate(x - bx * lr(1, 3), 0.08, z - bz * lr(1, 3)), m]));
  });
  // (in each hall a stone Minotaur three times a man's height on a plinth against the outer wall, skulls at his feet)
  M.halls.forEach((h, i) => {
    const R = h.r + 2.9, a = h.at, x = Math.cos(a) * R, z = Math.sin(a) * R, tx = -Math.sin(a), tz = Math.cos(a), skull = 'all/polygonvikings/sm-prop-cow-skull-01';
    PP.push([box(3.6, 1.6, 3.2, x, 0, z, tx, tz, { tint: 0.85, taper: 0.04, moss: 0.4 }), W], [box(3.9, 0.35, 3.5, x, 1.6, z, tx, tz, { tint: 1, moss: 0 }), W]); into(RU.walls, () => St.solid(ctx, x, z, 1.5, 9)); plan.statues.push({ x, z, r: 1.25 });   // (against the wall, so the way down the middle stays clear)
    figures.push(poseOf('minotaur', ['Idle', 'Taunt', 'Attack3'][i % 3], [0.2, 1.1, 0.5][i % 3]).then((g) => g && colossus(propsG, g, x, 1.9, z, Math.atan2(-Math.cos(a), -Math.sin(a)), 6.4 / 3.2, 0.9)));
    for (const sd of [-1, 1]) { into(RU.walls, () => brazier(St, ctx, PP, K, pack, x + tx * sd * 2.9 - Math.cos(a) * 1.4, z + tz * sd * 2.9 - Math.sin(a) * 1.4, 0.9)); vanFire(); dim(7.5, 14); }   // (fires at his feet, lighting him from below)
    if (hasPiece(skull)) for (const sd of [-1, 1]) PP.push(...piece(skull, x + tx * sd * 1.4 - Math.cos(a) * 2.2, 0.05, z + tz * sd * 1.4 - Math.sin(a) * 2.2, -a - Math.PI / 2 + sd * 0.4, 1.8));
  });
  // (the men of stone: in the arena, and one at the end of every blind way, his back to it)
  M.deadEnds.forEach((c, i) => { const e = c.nb.find((q) => q.open), o = M.other(e, c), [cx, cz] = at(c), [ox, oz] = at(o), l = Math.hypot(cx - ox, cz - oz) || 1; if (i % 2) caught.push([cx + (cx - ox) / l * 1.2 - (cz - oz) / l * 1.6, cz + (cz - oz) / l * 1.2 + (cx - ox) / l * 1.6, Math.atan2(ox - cx, oz - cz)]); });
  caught.forEach(([x, z, yaw], i) => { const g = piece('stoneMan' + (i * 5) % 12, 0, 0, 0)[0]?.[0]; if (!g) return; const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); colossus(propsG, q, x, 0.02, z, yaw, 1.22, 0.72); into(RU.walls, () => St.solid(ctx, x, z, 0.5, 2)); });
  // (what he leaves: heaps of bones round the altar and along the wall, and old blood, dragged from the door to its foot)
  for (let k = 0; k < 16; k++) { const a = M.door.at + 0.5 + (k / 16) * (TAU - 1) + (hash(k, 93) - 0.5) * 0.24, r = k % 3 ? LAB.arena - 7 + hash(k, 94) * 2.5 : 7 + hash(k, 95) * 3, b = BN[k % 3]; if (hasPiece(b)) P.push(...piece(b, Math.cos(a) * r, 0.05, Math.sin(a) * r, hash(k, 96) * TAU, 1.7 + hash(k, 97) * 0.9)); if (k % 2 && hasPiece(skull0)) P.push(...piece(skull0, Math.cos(a + 0.05) * (r - 1.4), 0.05, Math.sin(a + 0.05) * (r - 1.4), hash(k, 98) * TAU, 1.5)); }
  ctx.grp.add(bloodOf(M.door.at, LAB.arena));
  for (const m of K.mergeByMat(PP)) propsG.add(m);
  // (the shafts: a cross of tall cards under each hole in the roof, slanting as the sun goes, SHAFT_U. There was mist
  // too, soft round sprites lying low in the corridors: by a fire or under a hole each showed as a pale ball of light)
  layIndoor({ c: St.w(ctx, 0, 0), gate: gateA, ...plan });
  const shafts = []; for (const h of holes) for (const q of [0, Math.PI / 2, Math.PI / 4]) {
    const g = new THREE.PlaneGeometry(q === Math.PI / 4 ? LAB.ring * 0.5 : q ? h.w * 0.8 : LAB.ring * 0.6, h.top).translate(0, h.top / 2, 0).rotateY(-h.a + q).translate(h.x, 0, h.z);
    g.setAttribute('aTop', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(h.top), 1)); shafts.push(g); }
  // (and the oculus's: wider, from the dome's crown down onto the arena's floor)
  { const top = wallH(0) + ROOF.ridge + DOME.courses * DOME.course; for (const q of [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4]) {
    const g = new THREE.PlaneGeometry(DOME.oculus * 1.9, top).translate(0, top / 2, 0).rotateY(q), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 0.3 + 0.62 * uv.getY(i));   // (down to the floor at full strength, unlike the thin ones)
    g.setAttribute('aTop', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(top), 1)); shafts.push(g); } }
  const shaftMesh = shafts.length ? new THREE.Mesh(mergeGeometries(shafts), SHAFT) : null; if (shaftMesh) { shaftMesh.renderOrder = 5; shaftMesh.castShadow = shaftMesh.receiveShadow = false; shaftMesh.frustumCulled = false; ctx.grp.add(shaftMesh); }

  // ---- the cover the fall leaves (COVER): whole lengths of wall come down upright, great dressed blocks and fragments of
  // the carved frieze, each thrown down off the top of the length of wall nearest its spot as that length goes, landing
  // square on the floor (turned about one of its own edges, so it sits flat on a face), each too tall for him to stride
  // over and big enough to hide behind, spaced for leading him round; a resting copy shown as it lands (mode 3 and 2),
  // its colliders a row of solid rounds along its length
  const tops = walls.filter((w) => !w.radial && w.k >= 1 && w.k < LAB.rings), cover = [], spots = [], off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  for (let i = 0; spots.length < COVER.kinds.length && i < 400; i++) {
    const a = gateA + 0.9 + i * 2.39996, R = COVER.r[0] + ((i * 0.6180339) % 1) * (COVER.r[1] - COVER.r[0]), x = Math.cos(a) * R, z = Math.sin(a) * R;
    if (spots.some(([px, pz]) => Math.hypot(px - x, pz - z) < COVER.apart) || off(a, gateA) * R < 9 || (R < 45 && off(a, M.door.at) * R < 8)) continue;   // (not across the way in from the gate, nor before the arena's door)
    spots.push([x, z]);
  }
  spots.forEach(([fx, fz], i) => {
    const kind = COVER.kinds[i], w0 = tops.reduce((b, w) => (Math.hypot((w.x0 + w.x1) / 2 - fx, (w.z0 + w.z1) / 2 - fz) < Math.hypot((b.x0 + b.x1) / 2 - fx, (b.z0 + b.z1) / 2 - fz) ? w : b), tops[0]);
    const sx = (w0.x0 + w0.x1) / 2, sz = (w0.z0 + w0.z1) / 2, L = Math.hypot(w0.x1 - w0.x0, w0.z1 - w0.z0), tx = (w0.x1 - w0.x0) / L, tz = (w0.z1 - w0.z0) / L, y0 = H;
    const [bw, bh, bd] = kind === 'wall' ? [rd(6.5, 8), rd(4.4, 5.4), 2.5] : kind === 'frieze' ? [4.8, 4.8, 1.6] : [rd(4.6, 6), rd(4.2, 5.2), rd(4.2, 5.4)];
    const g = kind === 'frieze' ? reliefSlab(bw, bh, bd, sx, y0, sz, tx, tz, i) : kind === 'wall' ? wallPiece(bw, bh, bd, sx, y0, sz, tx, tz, rd(0.9, 1.04)) : box(bw, bh, bd, sx, y0, sz, tx, tz, { tint: rd(0.9, 1.04), moss: 0 });
    // (turned about its length or its depth: a block a quarter turn over onto another face, or barely, a length of wall and
    // a fragment of the frieze coming down upright, a little out of true)
    const flip = kind === 'block' && dr() < 0.6, alongX = dr() < 0.5, yaw = alongX ? Math.atan2(tz, tx) : Math.atan2(tx, -tz), ang = (flip ? (dr() < 0.5 ? 1 : -1) * Math.PI / 2 : 0) + rd(-0.035, 0.035);
    const f = { a: [sx, y0 + bh / 2, sz], b: [fx, 0, fz], t0: wave(sx, sz) + rd(0, 0.4), dur: rd(1.4, 1.8), mode: 3, yaw, ang, arc: rd(2.5, 4.5) };
    const rest = landed(g, f); rest.computeBoundingBox(); f.b[1] = -rest.boundingBox.min.y + 0.04; const fin = landed(g, f); fin.computeBoundingBox();
    add('whole', sx, sz, kind === 'frieze' ? LMAT.relief : W, fallOn(g, f)); add('debris', fx, fz, kind === 'frieze' ? LMAT.relief : W, fallOn(fin, { a: [fx, 0, fz], b: [fx, 0, fz], t0: f.t0 + f.dur, dur: 0.02, mode: 2, yaw: 0, ang: 0, arc: 0 }));
    // (its footprint: its own three edges turned as it lies, the two most level of them across the floor)
    const Rm = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw)), ang), ax = [new THREE.Vector3(tx, 0, tz).multiplyScalar(bw), new THREE.Vector3(0, 1, 0).multiplyScalar(bh), new THREE.Vector3(-tz, 0, tx).multiplyScalar(bd)].map((v) => v.applyMatrix4(Rm));
    const flat = ax.sort((p, q) => Math.abs(p.y) - Math.abs(q.y)).slice(0, 2).map((v) => ({ l: Math.hypot(v.x, v.z), ux: v.x / Math.hypot(v.x, v.z), uz: v.z / Math.hypot(v.x, v.z) })).sort((p, q) => q.l - p.l);
    const hl = flat[0].l / 2, hs = flat[1].l / 2, h = fin.boundingBox.max.y, n = Math.max(1, Math.ceil((hl - hs) / (hs * 0.6)) + 1), wpt = St.w(ctx, fx, fz);
    for (let k = 0; k < n; k++) { const u = n > 1 ? -hl + hs + ((2 * hl - 2 * hs) * k) / (n - 1) : 0; lump(fx + flat[0].ux * u, fz + flat[0].uz * u, hs * 1.05, h, false); }
    cover.push({ x: wpt.x, z: wpt.z, ux: flat[0].ux, uz: flat[0].uz, hl, hs, h: +h.toFixed(2), kind });
    lands.push({ t: f.t0 + f.dur, x: fx, z: fz, k: 1.5 }); dusts.push({ t: f.t0 + f.dur, x: fx, z: fz, nx: 0, nz: 0, L: 3, tx: 1, tz: 0, boulder: true });
  });

  // ---- into meshes: each set's buckets merged (the far version: one plain block for each length)
  const meshes = { keep: [], whole: [], debris: [] };
  for (const { set, mat, gs } of B.values()) {
    const geo = mergeGeometries(gs.map((g) => (g.index ? g.toNonIndexed() : g))); for (const g of gs) g.dispose(); if (!geo) continue;
    geo.computeBoundingSphere(); geo.boundingSphere.radius += set === 'whole' ? 12 : 0; geo.computeBoundingBox();
    const m = new THREE.Mesh(geo, mat); m.castShadow = set !== 'debris'; m.receiveShadow = true; m.userData.labWall = set !== 'debris'; meshes[set].push(m);   // (labWall: its shade by firelight is render/indoor.js's while it stands, lights.js)
  }
  for (const m of meshes.keep) ctx.grp.add(m);
  const far = coarse.length ? new THREE.Mesh(mergeGeometries(coarse.map((g) => (g.index ? g.toNonIndexed() : g))), W) : null; for (const g of coarse) g.dispose();
  if (far) { far.geometry.computeBoundingSphere(); far.castShadow = far.receiveShadow = true; far.raycast = () => {}; }
  meshes.whole.forEach((m, i) => { m.userData.farAs = i === 0 ? far : null; });
  // the ruin's pace: the landings (sound, shaking), the dust (all of it born at once, each puff waiting its moment: emit)
  lands.sort((p, q) => p.t - q.t); const END = Math.max(...lands.map((q) => q.t)) + 1.6;
  const anim = {
    meshes,
    start() {
      FALL_U.value = 0; this.next = 0; this.heard = -1; for (const m of meshes.whole) m.castShadow = false; if (shaftMesh) shaftMesh.visible = false;
      const day = 0.35 + 0.55 * (LIGHT.day ?? 1), col = new THREE.Color(0x8d8272).multiplyScalar(day), v = new THREE.Vector3(), p = new THREE.Vector3();
      for (const q of dusts) for (let j = 0; j < (q.boulder ? 5 : q.low ? 2 : 3); j++) {
        const u = (Math.random() - 0.5) * q.L, out = q.boulder ? Math.random() * 2 : 1 + Math.random() * (q.low ? 3 : 6); p.copy(St.w(ctx, q.x + q.tx * u + q.nx * out, q.z + q.tz * u + q.nz * out, 0.8 + Math.random() * (q.low ? 2 : 4)));
        v.set(q.nx * (1 + Math.random() * 2) + (Math.random() - 0.5), 0.4 + Math.random() * 1.2, q.nz * (1 + Math.random() * 2) + (Math.random() - 0.5));
        emit(p, v, { life: 5 + Math.random() * 4, size: q.boulder ? 3.5 : 4 + Math.random() * 3, grav: -0.12, col, cover: 0.8, drag: 0.6, grow: 1.9, turb: 0.35, soft: 1, wind: 0.5, fade: 0.08, delay: q.t + Math.random() * 0.3 });
      }
    },
    step(t) {
      FALL_U.value = t; const g = St.g, pp = g.player.pos; let near = null, nd = 1e9;
      while (this.next < lands.length && lands[this.next].t <= t) { const q = lands[this.next++], w = St.w(ctx, q.x, q.z, 0.4), d = w.distanceTo(pp); if (d < nd) { nd = d; near = { w, k: q.k }; }
        if (d < 55) { addShake(0.22 * (1 - d / 55) * q.k); if (d < 40 && Math.random() < 0.5) burst(w, { color: 0x8f8678, n: 5, speed: 4, size: 0.3, up: 4 }); } }
      if (near && nd < 140 && t - this.heard > 0.16) { this.heard = t; g.sound?.('collapse', { at: near.w, k: 0.7 + 0.5 * near.k }); }
      if (t < END - 1.5) rumble(0.12 + 0.2 * Math.max(0, 1 - Math.abs(Math.hypot(pp.x - s.x, pp.z - s.z) - (LAB.arena + t * WAVE)) / 40));   // (the ground shaking hardest where the wave of it is)
      if (t > 3 && propsG.visible) this.clear();   // (the braziers and statues gone under the dust as the walls round them come down)
      return t < END;
    },
    // (what went with the walls: hidden, the fires out)
    clear() { propsG.visible = false; for (const l of vanLights) { const i = St.lights.indexOf(l); if (i >= 0) St.lights.splice(i, 1); } },
    end() { FALL_U.value = 1e5; this.clear(); for (const m of meshes.debris) m.castShadow = true; if (shaftMesh) shaftMesh.visible = false; },
    reset() { FALL_U.value = -1; propsG.visible = true; for (const l of vanLights) if (!St.lights.includes(l)) St.lights.push(l); for (const m of meshes.whole) m.castShadow = true; for (const m of meshes.debris) m.castShadow = false; if (shaftMesh) shaftMesh.visible = true; },
    sound: () => St.g.sound?.('quake', { dur: Math.min(7, END - 1) }),
  };
  St.finishRuin(RU);
  RU.wholeMeshes = meshes.whole; for (const m of meshes.whole) ctx.grp.add(m);
  for (const m of meshes.debris) { m.castShadow = false; RU.debrisG.add(m); }
  RU.anim = anim; RU.onBreak = () => anim.sound();
  St.ticks.push(() => { if (!shaftMesh?.visible) return; const sy = Math.max(0.3, sunDir.y); SHAFT_U.uShear.value.set(sunDir.x / sy, sunDir.z / sy); SHAFT.opacity = 0.3 * Math.max(0, (LIGHT.day ?? 1) - 0.15) * (1 - WEATHER.k.overcast) ** 2 * Math.min(1, Math.max(0, sunDir.y * 3)); });
  // ---- what the rest of the game asks of it: where its middle is, whether it is broken, its posts for the guards, the
  // cover its fall leaves, and the ways through it for the creatures (navTarget)
  // (each post: where its guard stands, facing the way into its cell; every third walks a round of its cell and the next
  // one or two the ways lead to)
  const toW = (c) => { const [x, z] = at(c); return St.w(ctx, x, z); };
  const posts = M.posts.map((c, i) => { const w = toW(c), nb = c.nb.filter((e) => e.open).map((e) => M.other(e, c)), look = nb.length ? toW(nb[0]) : w;
    return { x: w.x, y: w.y, z: w.z, cell: c.id, yaw: Math.atan2(look.x - w.x, look.z - w.z), patrol: i % 3 === 1 && nb.length ? [w, ...nb.slice(0, 2).map(toW)].map((q) => ({ x: q.x, z: q.z })) : null }; });
  St.lab = { c: St.w(ctx, 0, 0), broken: false, over: new THREE.Vector3(s.x, s.z, LAB_R), maze: M, posts, cover, local: (p) => [p.x - s.x, p.z - s.z], flow: new Map(), holes, doors: gateDoors };
  LAB_DARK.lab = St.lab; St.lab.figures = Promise.all(figures);   // (the colossi, in once the pack's model has loaded: for the tests)
  St.labyrinthCtx = ctx; St.finish(ctx, { r: LAB_R + 1 }); clearGrass('labFloor', { x: s.x, z: s.z, r: LAB_R + 8, whole: true, bare: true });   // (bare: or tufts stood in lines across the arena, grass.js)
}
// ---- Dark under the roof (the user, 18 Dec: "when you go in it should be dark"; and 19 Dec: "some sources of light inside
// the labyrinth… just coming out of nowhere"). What light there is in there is worked out for every point by itself
// (render/indoor.js: the sky's and the sun's only by the holes, the dome's eye and the gate, the fires' not through a
// wall), so the place is as dark seen from outside as from within, and the meadow seen out of the gate stays as it is.
// Here, each frame: the numbers that goes by (the way the light falls, the sun's pool under the dome and what it throws
// back up), and how far in under the roof the camera itself is (k: 0 out in the open, 1 inside, eased over the gate's
// passage and in time), for what has no place of its own: the lens, the picture's edges, the dust in the air (main.js).
// FAINT: the share of the sky's light left everywhere under the roof, even, so that the dark is black stone and not a
// blank screen. All of it gone once the Minotaur has brought the roof down (lab.broken).
const FAINT = 0.0012, POOL_BACK = 0.15;   // (a fifth of what they were: the user, 23 Dec, "our torch should be our main source of light. So now it's very, very bright")
export const LAB_DARK = { k: 0, lab: null };
const LAB_SEEN = LAB_R + 260;   // (further off than this nobody can tell how its inside is lit, and no material asks)
export function updateLabDark(dt, cam, still = false) {
  const L = LAB_DARK.lab, U = INDOOR.p; let want = 0; U[0] = L && !L.broken && INDOOR.on ? 1 : 0; U[15] = U[0] && Math.hypot(cam.x - L.c.x, cam.z - L.c.z) < LAB_SEEN ? 1 : 0;
  if (U[0]) {
    // (through the gate's passage it comes on over 14 m, from 6 m out; elsewhere at the outer wall itself)
    const dx = cam.x - L.c.x, dz = cam.z - L.c.z, r = Math.hypot(dx, dz), y = cam.y - L.c.y, ga = L.maze.gate.at, a = Math.atan2(dz, dx) - ga;
    const side = smooth01((Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * r - LAB.gate / 2 - 3) / 6);
    want = smooth01((LAB_R + 6 - 5.5 * side - r) / (14 - 12 * side)) * smooth01((roofH(0) + 4 - y) / 6);
    const sy = Math.max(0.12, lightDir.y), ux = lightDir.x / sy, uz = lightDir.z / sy; U[4] = ux; U[5] = uz; U[8] = FAINT * (1 + 3 * (LIGHT.night ?? 0));
    const hy = wallH(0) + ROOF.ridge + DOME.courses * DOME.course, ul = Math.hypot(ux, uz), off = Math.min(20, ul * hy) / (ul || 1), b = sun.intensity * lightDir.y * POOL_BACK * (1 - WEATHER.k.overcast * 0.6);
    U[9] = sun.color.r * b; U[10] = sun.color.g * b * 0.92; U[11] = sun.color.b * b * 0.8; U[12] = -ux * off; U[13] = -uz * off;
  }
  LAB_DARK.k += (want - LAB_DARK.k) * (still ? 1 : Math.min(1, dt * 1.4)); const k = LAB_DARK.k < 1e-3 ? 0 : LAB_DARK.k;
  return U[14] = LIGHT.dark = k;
}
// (whether p stands under the Labyrinth's roof, its holes left out: out of the rain and the wind, structures.js underRoof)
export function underLab(L, p) {
  if (!L || L.broken) return false; const [x, z] = L.local(p), r = Math.hypot(x, z); if (r > LAB_R - T / 2 || r < DOME.oculus || p.y - L.c.y > H) return false;
  return !L.holes.some((h) => Math.hypot(h.x - x, h.z - z) < h.w * 0.6);
}
const smooth01 = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
// How near a fire at p counts as to the pool of lights (metres squared, render/lights.js askLight) seen from cam: in the
// Labyrinth as far as the way to it goes, a ring's corridor further for every cell the maze puts between them, and not
// at all when that is many, or when one of them is deep inside and the other out on the grass: the three nearest as the
// crow flies were as often as not behind a wall, and the fire burning in front of you gave no light
export function labNear(L, p, cam) {
  const d = p.distanceToSquared(cam); if (!L || L.broken) return d;
  const M = L.maze, [px, pz] = L.local(p), [cx, cz] = L.local(cam); if (Math.hypot(px, pz) > LAB_R + 40) return d;
  const a = cellAt(M, px, pz), b = cellAt(M, cx, cz); if (!a || !b || a === b) return d;
  const n = flowTo(L, b)[flowIx(M, a)]; if (n < 0 || n > 5) return Infinity;
  return n <= 1 || clear(cx, cz, px, pz, 1.5) > 0.05 ? d : (Math.sqrt(d) + 7 * (n - 1)) ** 2;
}
// How far into the Labyrinth p is, by the way you walk it: 0 outside (and on top of it, and once it has fallen), 1 at the
// arena's door and within, a little of the way already in the gate's own passage (what is heard there: audio/sound.js)
export function labDepth(L, p) {
  if (!L || L.broken || p.y - L.c.y > H) return 0; const M = L.maze, [x, z] = L.local(p), r = Math.hypot(x, z); if (r > LAB_R) return 0;
  const c = cellAt(M, x, z); if (c === 'arena') return 1;
  const n = flowTo(L, M.gate.cell)[flowIx(M, c)], t = n ? 0.5 : Math.min(1, (LAB_R - r) / LAB.ring); return Math.min(1, Math.max(0.001, (n + t) / (M.steps + 1)));
}
// A waypoint for something in the Labyrinth making for a point elsewhere in it: the doorway into the next cell along the
// maze's ways (and once at it, a step through), or that cell's middle where there's no wall between; null in the same
// cell (straight at it), and always once a boss has broken it open. The ways to each cell are worked out once and kept.
const _nav = new THREE.Vector3();
// (every cell's steps to the cell ct; the arena and outside as cells of their own behind their doors)
const flowIx = (M, c) => (c === 'arena' ? M.cells.length : c === 'out' ? M.cells.length + 1 : c.id);
const nbsOf = (M, c) => (c === 'arena' ? [M.door.cell] : c === 'out' ? [M.gate.cell] : [...c.nb.filter((e) => e.open).map((e) => M.other(e, c)), ...(c === M.door.cell ? ['arena'] : []), ...(c === M.gate.cell ? ['out'] : [])]);
function flowTo(L, ct) {
  const M = L.maze, key = flowIx(M, ct); let D = L.flow.get(key); if (D) return D;
  D = new Int32Array(M.cells.length + 2).fill(-1); const q = [ct]; D[key] = 0;
  for (let h = 0; h < q.length; h++) for (const o of nbsOf(M, q[h])) if (D[flowIx(M, o)] < 0) { D[flowIx(M, o)] = D[flowIx(M, q[h])] + 1; q.push(o); }
  if (L.flow.size > 64) L.flow.clear(); L.flow.set(key, D); return D;
}
export function labNav(L, from, to) {
  if (!L || L.broken) return null;
  const M = L.maze, [fx, fz] = L.local(from), [tx, tz] = L.local(to), cf = cellAt(M, fx, fz), ct = cellAt(M, tx, tz);
  if (!cf || !ct || cf === ct || (cf === 'out' && ct === 'out')) return null;
  const D = flowTo(L, ct), ix = (c) => flowIx(M, c), here = D[ix(cf)]; if (here <= 0) return null;
  const next = nbsOf(M, cf).find((o) => D[ix(o)] === here - 1); if (!next) return null;
  // the doorway between cf and next: the gate, the arena's door, a ring's doorway, or none (the same ring, open between)
  let door = null, R = 0;
  if (next === 'out' || cf === 'out') { door = M.gate.at; R = LAB_R; } else if (next === 'arena' || cf === 'arena') { door = M.door.at; R = LAB.arena; }
  else if (next.k !== cf.k) { const e = cf.nb.find((q) => q.open && M.other(q, cf) === next); door = e.at; R = e.R; }
  const base = L.c, fr = Math.hypot(fx, fz);
  // (just through a doorway, or pressed to a wall: out to the middle of the corridor first, square to it, so as not to go
  // along the wall's foot to the next one)
  if (cf !== 'arena' && cf !== 'out') { const rm = (cf.r0 + cf.r1) / 2, crossing = door !== null && Math.sign(R - rm) === Math.sign(fr - rm); if (!crossing && Math.abs(fr - rm) > 1.2) { const a = Math.atan2(fz, fx); return _nav.set(base.x + Math.cos(a) * rm, from.y, base.z + Math.sin(a) * rm); } }
  if (door === null) { const a = (next.a0 + next.a1) / 2, r = (next.r0 + next.r1) / 2; return _nav.set(base.x + Math.cos(a) * r, from.y, base.z + Math.sin(a) * r); }
  // (to a point a few metres short of the doorway, square in front of it, then straight through it: a line across the
  // corridor to the doorway itself grazed its jambs)
  const out = next === 'out' || (next !== 'arena' && cf !== 'out' && (cf === 'arena' || next.k > cf.k)) ? 1 : -1, side = Math.abs(Math.atan2(Math.sin(Math.atan2(fz, fx) - door), Math.cos(Math.atan2(fz, fx) - door))) * fr;
  const r = side > 1.2 && Math.abs(fr - R) > 1 ? R - out * 3 : R + out * 4.2;
  return _nav.set(base.x + Math.cos(door) * r, from.y, base.z + Math.sin(door) * r);
}
// a brazier on its stand with a fire in it (the pack's, or carved)
function brazier(St, ctx, P, K, pack, x, z, s = 0.8) {
  if (pack) P.push(...piece('plBrazier', x, 0, z, 0, s)); else P.push([new THREE.CylinderGeometry(0.22, 0.3, 1.1, 8).translate(x, 0.55, z), K.SMAT.stone], [new THREE.CylinderGeometry(0.42, 0.24, 0.3, 10).translate(x, 1.25, z), K.SMAT.bronze]);
  St.fire(ctx, x, pack ? 2.07 * s : 1.35, z, 0.85); St.solid(ctx, x, z, 0.5);
}
// the horns of consecration, S times the gate's own size (9.2 m wide, 6.5 m high at 1): a base and two horns rising and
// curling out, in the wall's stone, its foot's middle at (x, y, z), its face across t
function hornsOf(S, x, y, z, tx, tz, tint = 1.04) {
  const sh = new THREE.Shape(), hw = 4.6 * S, hh2 = 6.5 * S;
  sh.moveTo(-hw, 0); sh.lineTo(hw, 0); sh.lineTo(hw, 1.4 * S); sh.quadraticCurveTo(hw + 0.4 * S, hh2 * 0.6, hw + 1.6 * S, hh2); sh.quadraticCurveTo(hw - 1.4 * S, hh2 * 0.62, hw - 1.6 * S, 2.2 * S);
  sh.lineTo(-hw + 1.6 * S, 2.2 * S); sh.quadraticCurveTo(-hw + 1.4 * S, hh2 * 0.62, -hw - 1.6 * S, hh2); sh.quadraticCurveTo(-hw - 0.4 * S, hh2 * 0.6, -hw, 1.4 * S); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 2.4 * S, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -1.2 * S).rotateY(Math.atan2(-tz, tx)).translate(x, y, z).toNonIndexed();
  const hp = g.attributes.position, hn = g.attributes.normal, huv = g.attributes.uv; for (let i = 0; i < hp.count; i++) { _v.fromBufferAttribute(hp, i); _n.fromBufferAttribute(hn, i); huv.setXY(i, (Math.abs(_n.y) > 0.7 ? _v.x : _v.x * tx + _v.z * tz) / ST, (Math.abs(_n.y) > 0.7 ? _v.z : _v.y) / ST); }
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(hp.count * 3).fill(tint), 3)); return g;
}
// A colossus: a creature's pose (creatures/models.js poseOf) in the Labyrinth's stone, k times its own size, its foot at
// (x, y, z), facing yaw; stone laid on by its faces as a block's is, moss on what looks up and the feet damp
function colossus(to, g, x, y, z, yaw, k, tint) {
  g.scale(k, k, k).rotateY(yaw).translate(x, y, z); const p = g.attributes.position, nm = g.attributes.normal, uv = new Float32Array(p.count * 2), col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i); _n.fromBufferAttribute(nm, i); const ax = Math.abs(_n.x), ay = Math.abs(_n.y), az = Math.abs(_n.z);
    uv[i * 2] = (ax > az ? _v.z : _v.x) / ST; uv[i * 2 + 1] = (ay > ax && ay > az ? _v.z : _v.y) / ST;
    const m = (_n.y > 0.4 ? 0.6 : 0.15) * (0.4 + 0.6 * vnoise(_v.x * 0.5, _v.z * 0.5)), kk = tint * (0.82 + 0.18 * Math.min(1, (_v.y - y) / 4)) * (0.9 + 0.2 * vnoise(_v.x * 0.9, _v.y * 0.9));
    col.set([kk * (1 - 0.42 * m), kk * (1 - 0.12 * m), kk * (1 - 0.5 * m)], i * 3); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, LMAT.wall); m.castShadow = m.receiveShadow = true; m.name = 'colossus'; to.add(m); return m;
}
// A Minoan column at (x, z), h high to the top of its abacus: a round base, a fluted shaft widening upwards (COLS.foot to
// COLS.top), painted red, a black cushion capital and a square abacus over it; [geometry, material] pairs in the wall's stone
function minoanColumn(x, z, h, a) {
  const out = [], hs = h - 2.4, FL = 20, paint = (g, c) => { g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).map((_, i) => c[i % 3]), 3)); return g; };
  const metres = (g, around, tall) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * around / ST, uv.getY(i) * tall / ST); return g; };
  // (the shaft's flutes: its ring of corners in and out, twenty channels round it)
  const shaft = new THREE.CylinderGeometry(COLS.top, COLS.foot, hs, FL * 2, 4, true), p = shaft.attributes.position;
  for (let i = 0; i < p.count; i++) { const px = p.getX(i), pz = p.getZ(i), ang = Math.atan2(pz, px), k = 1 - 0.07 * (0.5 + 0.5 * Math.cos(ang * FL)); p.setX(i, px * k); p.setZ(i, pz * k); }
  shaft.computeVertexNormals(); out.push([paint(metres(shaft, TAU * COLS.top, hs), [0.46, 0.16, 0.1]).translate(x, 0.8 + hs / 2, z).toNonIndexed(), LMAT.wall]);
  out.push([paint(metres(new THREE.CylinderGeometry(COLS.foot + 0.5, COLS.foot + 0.7, 0.8, 24), TAU * 1.6, 0.8), [0.62, 0.6, 0.55]).translate(x, 0.4, z).toNonIndexed(), LMAT.wall]);
  // (the cushion: a squat round swelling, black)
  const cush = new THREE.LatheGeometry([[COLS.top, 0], [COLS.top + 0.55, 0.3], [COLS.top + 0.75, 0.7], [COLS.top + 0.5, 1.1], [COLS.top + 0.1, 1.2]].map(([r, y]) => new THREE.Vector2(r, y)), 24);
  out.push([paint(metres(cush, TAU * 2, 1.2), [0.1, 0.09, 0.08]).translate(x, 0.8 + hs, z).toNonIndexed(), LMAT.wall]);
  out.push([box(COLS.top * 2 + 1.4, 0.4 + 0.0, COLS.top * 2 + 1.4, x, h - 0.4, z, Math.cos(a), Math.sin(a), { tint: 0.5, moss: 0 }).toNonIndexed(), LMAT.wall]);
  return out;
}
// a pillar of the avenue: a battered shaft of stone on a stepped foot, eleven metres high, its foot at y; and the bronze
// double axe it bears, five metres across, on a short pole out of its head
function labrysPillar(add, x, y, z, tx, tz, tint) {
  add('keep', x, z, LMAT.wall, box(3.4, 1.4, 3.4, x, y - 0.6, z, tx, tz, { tint: tint * 0.85, moss: 0 })); add('keep', x, z, LMAT.wall, box(2.6, 0.8, 2.6, x, y + 0.8, z, tx, tz, { tint, moss: 0 }));
  add('keep', x, z, LMAT.wall, box(1.9, 8.6, 1.9, x, y + 1.6, z, tx, tz, { tint, taper: 0.22, moss: 0 })); add('keep', x, z, LMAT.wall, box(2.2, 0.5, 2.2, x, y + 10.2, z, tx, tz, { tint: tint * 1.06, moss: 0 }));
}
function labrysAxe(mat, x, y, z, rot) {
  const sh = new THREE.Shape(); sh.moveTo(0.1, -0.5); sh.quadraticCurveTo(1.2, -0.65, 2.5, -2.1); sh.quadraticCurveTo(1.95, 0, 2.5, 2.1); sh.quadraticCurveTo(1.2, 0.65, 0.1, 0.5); sh.closePath();
  const blade = (sd) => { const g = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.1, bevelSegments: 1 }).translate(0, 0, -0.11); return (sd < 0 ? g.rotateY(Math.PI) : g).rotateY(rot).translate(x, y + 1.6, z); };
  return [[blade(1), mat], [blade(-1), mat], [new THREE.CylinderGeometry(0.17, 0.2, 5.6, 8).translate(x, y + 1.4, z), mat], [new THREE.SphereGeometry(0.34, 8, 6).translate(x, y + 4.3, z), mat]];
}
// One horn of the dome's crown: its root at (x, y, z), leaning out along a (the angle round) and curling up and back in,
// h high, w thick at the root, in the wall's stone
function tusk(x, y, z, a, h, w) {
  const N = 7, S = 7, c = Math.cos(a), sn = Math.sin(a), ring = [], pos = [], uv = [], col = [];
  for (let i = 0; i <= N; i++) { const t = i / N, out = h * 0.34 * Math.sin(t * Math.PI * 0.85), r = w * Math.pow(1 - t, 0.75) + 0.03, up = t * h, pts = []; for (let j = 0; j <= S; j++) { const b = (j / S) * TAU, o = out + Math.cos(b) * r, q = Math.sin(b) * r; pts.push([x + c * o - sn * q, y + up, z + sn * o + c * q]); } ring.push(pts); }
  for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) for (const [p, q] of [[i, j], [i + 1, j], [i, j + 1], [i, j + 1], [i + 1, j], [i + 1, j + 1]]) { pos.push(...ring[p][q]); uv.push((q / S) * 0.4, (p / N) * h / ST); const k = 1.15 - 0.25 * (p / N); col.push(k, k * 0.96, k * 0.88); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
// a whole length of wall come down upright (cover in the ruin): its squared blocks, a string course across its face and
// a block or two still on its top, as one piece
function wallPiece(w, h, d, x, y0, z, tx, tz, tint) {
  const parts = [box(w, h, d, x, y0, z, tx, tz, { tint, moss: 0 }), box(w + 0.06, 0.42, d + 0.34, x, y0 + h * 0.55, z, tx, tz, { tint: tint * 1.05, moss: 0 })];
  for (const u of [-w * 0.3, w * 0.22]) parts.push(box(1.6, 0.9, d - 0.2, x + tx * u, y0 + h, z + tz * u, tx, tz, { tint, moss: 0 }));
  const g = mergeGeometries(parts.map((q) => q.toNonIndexed())); for (const q of parts) q.dispose(); return g;
}
// a fragment of the carved frieze: a slab, its face the panel's picture, the rest the wall's stone
function reliefSlab(w, h, d, x, y0, z, tx, tz, i) {
  const g = box(w, h, d, x, y0, z, tx, tz, { tint: 0.95, moss: 0 }), n = g.attributes.normal, uv = g.attributes.uv, nx = -tz, nz = tx, p = g.attributes.position, pick = i % 2 ? 0 : 0.5;
  for (let k = 0; k < uv.count; k++) { _n.fromBufferAttribute(n, k); if (_n.x * nx + _n.z * nz > 0.7) { const u = ((p.getX(k) - x) * tx + (p.getZ(k) - z) * tz) / w + 0.5, v = (p.getY(k) - y0) / h; uv.setXY(k, pick + u * 0.5, v); } else uv.setXY(k, 0.004, 0.5); }   // (the edges in the panel's plain margin)
  return g;
}
// the pack's bull's skull made the walls' stone (bleached bone in the wall's colour, vertex colours to match)
// Old blood on the arena's floor: a dragged trail from its door (at the angle a, R out) to the altar's foot, in smears and the prints of
// what dragged it, and a dark pool where it ends; one flat picture laid on the flags, in the ground's texels (render/pixfx.js)
function bloodOf(a, R) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 512; const g = cv.getContext('2d'), d = seeded(6613); g.lineCap = 'round';
  const blot = (x, y, r, k) => { g.fillStyle = `rgba(${116 + d() * 44 | 0},${22 + d() * 9 | 0},${13 + d() * 6 | 0},${k})`; g.beginPath(); g.ellipse(x, y, r * (0.7 + d() * 0.6), r * (0.7 + d() * 0.6), d() * 3, 0, 7); g.fill(); };
  for (let q = 0; q < 26; q++) { let x = 128 + (d() - 0.5) * 46, y = 500 - d() * 90; g.strokeStyle = `rgba(${112 + d() * 44 | 0},24,14,${0.12 + d() * 0.24})`; g.lineWidth = 2 + d() * 9; g.beginPath(); g.moveTo(x, y); const to = 40 + d() * 160; while (y > to) { y -= 12; x += (d() - 0.5) * 6 + Math.sin(y * 0.02) * 1.8; g.lineTo(x, y); } g.stroke(); }
  for (let q = 0; q < 70; q++) blot(128 + (d() - 0.5) * 110, 78 + (d() - 0.5) * 90, 4 + d() * 22, 0.34); for (let q = 0; q < 90; q++) blot(128 + (d() - 0.5) * 190, d() * 500, 1 + d() * 3.4, 0.6);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const L = R - 5, m = new THREE.Mesh(new THREE.PlaneGeometry(9, L).rotateX(-Math.PI / 2), pixFlat(new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })));
  m.position.set(Math.cos(a) * (L / 2 + 3.4), 0.05, Math.sin(a) * (L / 2 + 3.4)); m.rotation.y = Math.atan2(Math.cos(a), Math.sin(a)); m.receiveShadow = true; m.renderOrder = 1; m.name = 'blood'; return m;
}
function skullStone(g) { const c = new Float32Array(g.attributes.position.count * 3).fill(1.35); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const uv = g.attributes.uv; if (uv) for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.13, 0.2); return g; }
// How many numbers the old Labyrinth drew from the sites' shared dice without the pack (its walls' broken heights and
// its three broken columns' tops), so the places built after it come out as they always have (structures.js rnd)
function oldDice() {
  let n = 0;
  for (const [R, gap] of [[22, 0.3], [15, 2.1], [9, 4.2]]) { const m = Math.ceil(R * 0.9); for (let i = 0; i < m; i++) { const a0 = (i / m) * TAU, a1 = ((i + 1) / m) * TAU; if (Math.abs(Math.sin((a0 - gap) / 2)) < 0.12) continue; n += Math.ceil(Math.hypot(Math.cos(a1) * R - Math.cos(a0) * R, Math.sin(a1) * R - Math.sin(a0) * R) / 0.9); } }
  return n + 3 * (1 + 62);
}
