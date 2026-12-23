// Streaming terrain: a quadtree over the whole world. Patches near the camera are small and dense (2 m between
// vertices), far ones are large and coarse; every patch has the same 32×32 grid, so a few hundred draw calls cover
// 4 km. Patches are built in a small pool of workers and swapped in only when ready: while children are still being
// built the parent stays on screen, so the ground never has holes. Skirts hide the seams between detail levels.
import * as THREE from 'three';
import { WORLD, heightAt } from './gen.js';
import { seeded, hash21, tileNoise } from '../util/math.js';
import { PRIORITY } from './pool.js';
import { ULTRA } from '../render/quality.js';
import { ATMO } from '../render/atmosphere.js';
import { STONE_GLSL } from './rock.js';
import { PIXEL_U, pxaMat } from '../render/pixel.js';
import { farAttribute } from './farmap.js';
import { SHADES } from '../render/bodyshade.js';

// (On Ultra, render/quality.js, a patch splits into finer ones half as far out again, so the land keeps its shape further
// off: hills and ridges in the distance with their own folds rather than a few broad facets; more of them kept.)
const RES = 32, MIN_SIZE = 64, ROOT = WORLD.SIZE, SPLIT = ULTRA ? 2.1 : 1.35, MAX_INFLIGHT = ULTRA ? 8 : 6, CACHE = ULTRA ? 1600 : 700;

// one shared index buffer: the grid plus the skirt quads
const INDEX = (() => {
  const n = RES + 1, idx = [];
  for (let j = 0; j < RES; j++) for (let i = 0; i < RES; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); }
  const ring = [];
  for (let i = 0; i < RES; i++) ring.push(i);
  for (let j = 0; j < RES; j++) ring.push(j * n + RES);
  for (let i = RES; i > 0; i--) ring.push(RES * n + i);
  for (let j = RES; j > 0; j--) ring.push(j * n);
  const s0 = n * n, L = ring.length;
  for (let k = 0; k < L; k++) { const a = ring[k], b = ring[(k + 1) % L], sa = s0 + k, sb = s0 + ((k + 1) % L); idx.push(a, b, sa, b, sb, sa); }   // (facing outwards, towards the neighbour they are seen from: facing in, they were never drawn, and the sky showed at every seam where the neighbour's edge stood higher)
  return new THREE.BufferAttribute(new Uint32Array(idx), 1);
})();

// (each node keyed by a number, its size and its corner on the smallest patches' grid: a string key made several hundred
// strings a frame in the selection below)
const nodeKey = (x0, z0, size) => size * 4096 + ((x0 + ROOT / 2) / MIN_SIZE) * 64 + (z0 + ROOT / 2) / MIN_SIZE;
export class Terrain {
  constructor(scene, material, pool) {
    this.scene = scene; this.material = material; this.pool = pool;
    this.group = new THREE.Group(); this.group.name = 'terrain'; scene.add(this.group);
    this.nodes = new Map();           // nodeKey -> { key, x0, z0, size, mesh, state: 'none'|'queued'|'pending'|'ready', lastUsed, empty, shown, retry }
    this.queue = []; this.inflight = 0; this.frame = 0; this.ready = 0;
    this.visible = []; this.sel = [];   // (this frame's patches and last frame's, swapped: no list made a frame)
  }
  requestHeightTexture(N, extent) { return this.pool.post({ type: 'heightTex', N, extent }); }
  node(x0, z0, size) {
    const k = nodeKey(x0, z0, size); let nd = this.nodes.get(k);
    if (!nd) { nd = { key: `${size}:${x0}:${z0}`, k, x0, z0, size, mesh: null, state: 'none', lastUsed: 0, empty: false, shown: 0, retry: 0 }; this.nodes.set(k, nd); }
    return nd;
  }
  // (a patch whose job failed is asked for again a couple of seconds later, not every frame: retry)
  want(nd, dist) { if (nd.state === 'none' && nd.retry <= this.frame) { nd.state = 'queued'; nd.dist = dist; this.queue.push(nd); } else if (nd.state === 'queued') nd.dist = Math.min(nd.dist, dist); }
  receive(nd, m) {
    this.inflight--;
    if (nd.state !== 'pending') return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(m.col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(m.uv, 2)); g.setAttribute('rock', new THREE.BufferAttribute(m.rock, 1)); g.setAttribute('bio', new THREE.BufferAttribute(m.bio, 3)); g.setAttribute('far', farAttribute(m.pos.length / 3, nd.x0, nd.z0, nd.size)); g.setIndex(INDEX);   // (far: its picture's slot, farmap.js)
    g.boundingBox = new THREE.Box3(new THREE.Vector3(nd.x0, m.minH - 4, nd.z0), new THREE.Vector3(nd.x0 + nd.size, m.maxH, nd.z0 + nd.size));
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    const mesh = new THREE.Mesh(g, this.material); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.visible = false;
    nd.mesh = mesh; nd.state = 'ready'; nd.empty = m.maxH < -6; this.ready++;   // (empty: all deep sea, the ocean surface covers it, skip drawing)
    this.group.add(mesh);
  }
  // A job that failed (pool.js: after its tries) or was dropped as no longer wanted: the patch is asked for again when it's
  // next wanted, a failed one not before a couple of seconds have passed. (Before, a failed job never answered: the patches
  // in flight stayed counted for good, and after six of them the ground streamed in no more.)
  lost(nd, err) { this.inflight--; if (nd.state === 'pending') { nd.state = 'none'; nd.retry = err?.stale ? 0 : this.frame + 120; } }
  // Pick the patches to draw around point p (camera). Returns true if the ground near p is fully covered. The children's
  // picks go straight into out, and are taken back out again if this patch is drawn in their place: no lists made.
  select(nd, p, out) {
    const cx = nd.x0 + nd.size / 2, cz = nd.z0 + nd.size / 2, d = Math.max(0, Math.hypot(p.x - cx, p.z - cz) - nd.size * 0.5) + this.up;
    nd.lastUsed = this.frame; nd.d = d;
    if (nd.size > MIN_SIZE && d < nd.size * SPLIT) {
      const h = nd.size / 2, start = out.length;
      const a = this.select(this.node(nd.x0, nd.z0, h), p, out), b = this.select(this.node(nd.x0 + h, nd.z0, h), p, out);
      const c = this.select(this.node(nd.x0, nd.z0 + h, h), p, out), e = this.select(this.node(nd.x0 + h, nd.z0 + h, h), p, out);
      if (a && b && c && e) return true;
      this.want(nd, d);                                    // children not ready yet: draw this level meanwhile
      if (nd.state === 'ready') { out.length = start; out.push(nd); return true; }
      return false;
    }
    this.want(nd, d);
    if (nd.state === 'ready') { out.push(nd); return true; }
    return false;
  }
  update(camPos) {
    const f = ++this.frame, sel = this.sel; sel.length = 0;
    const { x, z } = camPos, g = Math.max(0, heightAt(x, z), heightAt(x + 60, z), heightAt(x - 60, z), heightAt(x, z + 60), heightAt(x, z - 60));   // (the highest ground about: at a cliff's edge what lies straight below changes by hundreds of metres in a step)
    this.up = Math.max(0, camPos.y - g - 120) * 0.5;   // (from high in the air everything is further off; by the height over the ground, not over the sea: standing on Olympos, the ground at your feet was drawn as coarsely as from a bird's height)
    this.select(this.node(-ROOT / 2, -ROOT / 2, ROOT), camPos, sel);
    for (const nd of sel) { nd.shown = f; if (nd.mesh) nd.mesh.visible = !nd.empty; }
    for (const nd of this.visible) if (nd.shown !== f && nd.mesh) nd.mesh.visible = false;
    this.sel = this.visible; this.visible = sel;
    this.farMap?.shown(sel);   // (the far patches' pictures asked for: farmap.js)
    // dispatch the nearest queued patches
    if (this.queue.length) {
      this.queue.sort((a, b) => a.dist - b.dist);
      let i = 0;
      while (this.inflight < MAX_INFLIGHT && i < this.queue.length) {
        const nd = this.queue[i++]; if (nd.state !== 'queued') continue;
        if (f - nd.lastUsed > 3) { nd.state = 'none'; continue; }   // no longer wanted (the camera moved on)
        nd.state = 'pending'; this.inflight++;
        // (dropped unsent if the camera has moved on by its turn in the pool, as after a teleport: pool.js)
        this.pool.post({ type: 'patch', id: nd.key, x0: nd.x0, z0: nd.z0, size: nd.size, res: RES }, PRIORITY.near, () => this.frame - nd.lastUsed > 3).then((m) => this.receive(nd, m), (err) => this.lost(nd, err));
      }
      this.queue.splice(0, i);
    }
    // Forget what nobody has looked at for a while: nodes that were never built (or no longer wanted) at once, and the built
    // patches beyond CACHE, the longest unseen first. (Only built ones count against it: the never-built ones left behind
    // by travelling counted too, so after a long walk almost every built patch was thrown away every two seconds.)
    if (f % 120 === 0) {
      this.queue = this.queue.filter((nd) => { if (nd.state === 'queued' && f - nd.lastUsed > 3) nd.state = 'none'; return nd.state === 'queued'; });
      for (const [k, nd] of this.nodes) if (nd.state === 'none' && f - nd.lastUsed > 300) this.nodes.delete(k);
      if (this.ready > CACHE) {
        const old = []; for (const nd of this.nodes.values()) if (nd.state === 'ready' && f - nd.lastUsed > 300) old.push(nd);
        old.sort((a, b) => a.lastUsed - b.lastUsed);
        for (const nd of old.slice(0, this.ready - CACHE)) { this.farMap?.drop(nd); this.group.remove(nd.mesh); nd.mesh.geometry.dispose(); nd.mesh = null; this.ready--; this.nodes.delete(nd.k); }
      }
    }
  }
  get pending() { return this.inflight + this.queue.length; }
  get drawn() { let n = 0; for (const nd of this.visible) if (nd.mesh && nd.mesh.visible) n++; return n; }
}

// ---- Bare rock (tester feedback, 15 and 16 Oct): where the slope rule makes the ground rock (the 'rock' attribute the
// worker fills from groundColor), the terrain shader lays a rock surface over the colour: slabs split by dark cracks,
// each slab its own grey, fine grain, a few lichen specks, and here and there faint bedding (layers dipping a little
// across the land, wandering, fading with distance). It is projected from three sides, so steep faces don't smear,
// and its relief catches the light.
// One tileable texture made here at start-up: R tone, G relief, B lichen, A broad variation.
const ROCK_TEX = (() => {
  const N = 256, C = 4, d = new Uint8Array(N * N * 4);
  const r = seeded(91), pts = Array.from({ length: C * C }, () => [r(), r(), r()]);   // a point in each cell of a C×C grid (and the slab's tone)
  const noise = (period, oct, seed) => tileNoise(N, period, oct, (x, z) => hash21(x + seed, z - seed));
  const grain = noise(32, 3, 0), broad = noise(4, 3, 7), lichen = noise(12, 3, 3), wa = noise(6, 3, 11), wb = noise(6, 3, 19);
  // the cracks: the edges of a Voronoi pattern whose coordinates are warped by noise, so they wander and kink like real
  // fractures rather than run straight; big slabs (C across the tile) split again by finer cracks (3C)
  const cells = (u, v, C, P) => { const ci = Math.floor(u), cj = Math.floor(v); let f1 = 9, f2 = 9, id = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const i = ci + di, j = cj + dj, p = P[((j % C) + C) % C * C + ((i % C) + C) % C], dd = Math.hypot(i + p[0] - u, j + p[1] - v);
      if (dd < f1) { f2 = f1; f1 = dd; id = p[2]; } else if (dd < f2) f2 = dd;
    }
    return [f2 - f1, id]; };
  const fine = Array.from({ length: 9 * C * C }, () => [r(), r(), r()]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = y * N + x, g = grain[k], ox = (wa[k] - 0.5) * 0.9, oz = (wb[k] - 0.5) * 0.9;
    const [e1, id] = cells(x / N * C + ox, y / N * C + oz, C, pts), [e2, id2] = cells(x / N * 3 * C + ox * 2, y / N * 3 * C + oz * 2, 3 * C, fine);
    const w1 = 0.05 + wa[k] * 0.06, c1 = Math.min(1, e1 / w1), c2 = 1 - (1 - Math.min(1, e2 / 0.09)) * 0.55;   // (crack widths vary along their length)
    const relief = Math.min(1, e1 / 0.5) * 0.55 + Math.min(1, e2 / 0.3) * 0.15 + g * 0.3;   // slabs rounded off toward their cracks
    const tone = (0.48 + id * 0.42 + (id2 - 0.5) * 0.12 + (g - 0.5) * 0.4) * (0.25 + 0.75 * c1 * c1) * c2;
    d.set([Math.min(255, tone * 200), relief * 255, lichen[k] * 255, broad[k] * 255], k * 4);
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
})();
// ---- Each biome's own floor (the reviewer, 16 Nov: the biomes must look different underfoot). The forest floor gets a
// litter of needles and twigs and cushions of moss (with a little relief that catches the light; no roots drawn across it
// since Patch 45, thin dark lines that read as cracks: the trees have roots of their own now); the marsh dark sodden hollows that shine where water stands; the meadows keep their plain painted
// strokes (the grass covers them). How much of each from the 'bio' attribute (the forest's and the marsh's weights:
// terrain-worker.js).
// One tileable texture, made at start-up: R litter (0.5 bare, darker and lighter strokes), G moss, B nothing, A wet hollows.
const FLOOR_TEX = (() => {
  const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), r = seeded(53);
  // the litter and the roots drawn on a canvas, nine times over so they wrap round the tile's edges
  const strokes = (n, len, wid, tone, wander) => { for (let i = 0; i < n; i++) {
    let x = r() * N, y = r() * N, a = r() * 6.283; const l = len[0] + r() * (len[1] - len[0]), segs = wander ? 14 : 1, pts = [[x, y]];
    for (let k = 0; k < segs; k++) { a += wander ? (r() - 0.5) * 0.9 : 0; x += Math.cos(a) * l / segs; y += Math.sin(a) * l / segs; pts.push([x, y]); }
    g.strokeStyle = tone(); g.lineWidth = wid[0] + r() * (wid[1] - wid[0]);
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { g.beginPath(); g.moveTo(pts[0][0] + ox, pts[0][1] + oy); for (const [px, py] of pts) g.lineTo(px + ox, py + oy); g.stroke(); } } };
  g.lineCap = 'round'; g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, N, N);
  strokes(2200, [3, 9], [0.6, 1.3], () => { const v = r() < 0.55 ? 40 + r() * 50 : 170 + r() * 70; return `rgb(${v},${v},${v})`; }, false);
  const litter = g.getImageData(0, 0, N, N).data;
  const moss = tileNoise(N, 6, 4, (x, z) => hash21(x + 41, z - 17)), grain = tileNoise(N, 48, 2, (x, z) => hash21(x - 5, z + 23)), wet = tileNoise(N, 3, 3, (x, z) => hash21(x + 77, z + 3));
  const d = new Uint8Array(N * N * 4);
  for (let k = 0; k < N * N; k++) d.set([litter[k * 4], Math.min(255, (moss[k] * 0.85 + grain[k] * 0.15) * 255), 0, wet[k] * 255], k * 4);
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
})();
const FLOOR = `
      // each biome's floor (FLOOR_TEX), not on bare rock, fading out with distance (where the mipmaps would only grey it);
      // the forest's litter and roots only where there is wood (the woods texture) and above the beach (the review of 20
      // Nov: the forest's weight runs out over the east coast and up Olympos, and drew black roots over the sand and rock)
      float fw = smoothstep(0.12, 0.45, texture2D(uWoods, vRockP.xz / uWoodsExt + 0.5).r) * smoothstep(1.5, 4.0, vRockP.y) * (1.0 - smoothstep(230.0, 330.0, vRockP.y));   // (nor above the trees on Olympos, whose snow and stone its moss dyed green)
      float fy = vBio.x * (1.0 - vRock) * fw, fv = vBio.y * (1.0 - vRock), fd = 1.0 - smoothstep(25.0, 70.0, length(vViewPosition));
      // (its colour in texels when the Pixel texture setting is on, render/pixel.js; the moss's relief, and so the light,
      // from the smooth look)
      vec4 fl = pixelTexL(uFloorTex, vRockP.xz / 9.0, uTexel * 9.0, PX_REACH * uTexel), fs = pixelTexL(uFloorTex, vRockP.xz / 3.3 + 0.43, uTexel * 3.3, PX_REACH * uTexel), flr = texture2D(uFloorTex, vRockP.xz / 9.0);
      float fmoss = smoothstep(0.56, 0.74, fl.g), fpool = smoothstep(0.52, 0.68, fl.a + (fs.a - 0.5) * 0.15) * fv;
      vec3 fc = diffuseColor.rgb;
      fc *= mix(1.0, 0.62 + mix(fl.r, fs.r, 0.6) * 0.75, fy * fd * (1.0 - fmoss * 0.7));          // needles and twigs, light and dark
      fc = mix(fc, fc * vec3(0.78, 1.22, 0.7), fmoss * fy * 0.75);                                  // the moss greener
      fc *= mix(1.0, 0.82 + fs.a * 0.3, fv) * (1.0 - fpool * 0.45);                                // the marsh's mud, darker where it's sodden
      // bare earth, paths and sand a little darker (warm grounds, redder than green), and all the soil darker by night: its
      // pale colour under the moon's silver light read as frost or snow among the dark grass
      fc *= (1.0 - 0.3 * smoothstep(-0.02, 0.05, fc.r - fc.g)) * (1.0 - 0.35 * uNight * (1.0 - vRock));
      // (trodden earth painted, render/paint.js: clods and pebbles in patches; fainter where grass grows over it)
      if (uTexel > 0.0) { vec2 q = vRockP.xz * uTexel * 2.0, w = fwidth(q), l = PX_REACH * uTexel * 2.0; float g = pxGrowL(q, l.x, l.y); vec4 pe = pxPaint(q * g, w * g, g, 3.0);
        fc *= mix(vec3(1.0), pe.r * pxPaintHue(pe.b), mix(0.5, 1.0, smoothstep(-0.02, 0.05, fc.r - fc.g)) * (1.0 - vRock)); }
      diffuseColor.rgb = fc;
      float floorRelief = smoothstep(0.56, 0.74, flr.g) * (0.4 + flr.g * 0.4) * fy * fd, fpoolR = smoothstep(0.52, 0.68, flr.a) * fv;   // (the pools' shine from the smooth look too)   // (the moss cushions stand up)`;
export function rockGround(mat) {
  pxaMat(mat);   // (pixel art's ground and rock: render/pixel.js)
  (mat.defines ||= {}).LAB_NONE = '';   // (no ground shows under the Labyrinth's roof, and this is the material with the most textures: render/indoor.js)
  const base = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    base?.call(mat, sh, r);
    Object.assign(sh.uniforms, PIXEL_U); sh.uniforms.uRockTex = { value: ROCK_TEX }; sh.uniforms.uFloorTex = { value: FLOOR_TEX }; sh.uniforms.uWoods = ATMO.tWoods; sh.uniforms.uWoodsExt = ATMO.woodsExt; sh.uniforms.uNight = ATMO.night;
    sh.vertexShader = 'attribute float rock; attribute vec3 bio; varying float vRock; varying vec3 vBio; varying vec3 vRockP, vRockN;\n' + sh.vertexShader.replace('#include <project_vertex>', `
      vRock = rock; vBio = bio; vRockP = (modelMatrix * vec4(transformed, 1.0)).xyz; vRockN = normalize(mat3(modelMatrix) * objectNormal);
      #include <project_vertex>`);
    sh.fragmentShader = SHADES + 'uniform sampler2D uRockTex, uFloorTex; uniform float uNight; varying float vRock; varying vec3 vBio; varying vec3 vRockP, vRockN;\n' + STONE_GLSL + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>${FLOOR}
      // (sampled everywhere, not only on rock: the relief's screen derivatives need every pixel of the quad)
      vec3 rbw = pow(abs(vRockN), vec3(4.0)); rbw /= rbw.x + rbw.y + rbw.z;
      vec3 rp = vRockP / 7.0;   // (a tile 7 m across: slabs of about 1.7 m)
      vec4 rk = texture2D(uRockTex, rp.zy) * rbw.x + texture2D(uRockTex, rp.xz) * rbw.y + texture2D(uRockTex, rp.xy + 0.37) * rbw.z;   // (for the relief)
      vec4 rkc = pixelTexL(uRockTex, rp.zy, uTexel * 7.0, PX_REACH * uTexel) * rbw.x + pixelTexL(uRockTex, rp.xz, uTexel * 7.0, PX_REACH * uTexel) * rbw.y + pixelTexL(uRockTex, rp.xy + 0.37, uTexel * 7.0, PX_REACH * uTexel) * rbw.z;   // (for the colour, in texels)
      float rbroad = texture2D(uRockTex, vRockP.xz / 41.0 + 0.5).a;
      // bedding: the rock laid down in beds a couple of metres thick, each a tone of its own, level but for a little dip and
      // the broad noise, soft where one meets the next (they were parted by thin dark seams till Patch 45, which drew dotted
      // contour lines over whole walls); here and there on the hills, everywhere on Olympos, and gone with distance
      float rmacro = texture2D(uRockTex, vRockP.xz / 197.0 + 0.13).a, rpatch = texture2D(uRockTex, vRockP.zx / 113.0 + 0.71).a;
      float rlayer = (vRockP.y + dot(vRockP.xz, vec2(0.11, -0.07))) / 2.3 + (rmacro - 0.5) * 4.0 + (rbroad - 0.5) * 1.2, rbi = floor(rlayer), rbf = smoothstep(0.7, 1.0, rlayer - rbi);
      float rbed = mix(fract(sin(rbi * 12.9898) * 43758.5453), fract(sin((rbi + 1.0) * 12.9898) * 43758.5453), rbf);
      float rlie = smoothstep(0.5, 0.88, vRockN.y);   // (how level it lies: beds show in a face, and on the level the same bands wander about as patches of camouflage)
      float rmtn = smoothstep(110.0, 170.0, vRockP.y), rbk = max(smoothstep(0.42, 0.72, rpatch), rmtn * 0.85) * (1.0 - smoothstep(30.0, 110.0, length(vViewPosition))) * (1.0 - rlie);
      float rtone = mix(1.0, 0.84 + rbed * 0.28, rbk) * (0.8 + rbroad * 0.25 + rmacro * 0.15);
      // far off, where the slabs have mipmapped away to one grey, the broad variation and Olympos's beds stay (the review
      // of 20 Nov, item 15: a featureless cone at middle distance): pale and darker beds some 9 m thick, wandering with the
      // noise, faded out where they would be finer than a pixel or two; nothing finer than the broad channels
      float rfar = smoothstep(45.0, 170.0, length(vViewPosition));
      // (each bed a tone and a thickness of its own, over broader ones of thirty metres and more, and here strong, there hardly
      // to be made out: as an even wave they were the rows of a knitted jumper all over the mountain)
      float rsl = vRockP.y / 11.0 + dot(vRockP.xz, vec2(0.013, -0.009)) + (rmacro - 0.5) * 6.0 + (rpatch - 0.5) * 2.0, rsw = rsl * 0.31 + 0.6 * sin(rsl * 0.7) + 5.0, rsi = floor(rsl + 0.35 * sin(rsl * 2.1)), rsf = smoothstep(0.6, 1.0, rsl + 0.35 * sin(rsl * 2.1) - rsi), rsj = floor(rsw), rsg = smoothstep(0.7, 1.0, rsw - rsj);
      float rsb = (mix(fract(sin(rsi * 12.9898) * 43758.5453), fract(sin((rsi + 1.0) * 12.9898) * 43758.5453), rsf) - 0.5) * (1.0 - smoothstep(0.2, 0.5, fwidth(rsl))) * (0.35 + 1.3 * smoothstep(0.35, 0.7, rbroad)) + (mix(fract(sin(rsj * 78.233) * 43758.5453), fract(sin((rsj + 1.0) * 78.233) * 43758.5453), rsg) - 0.5) * 1.3;
      rtone *= mix(1.0, 0.72 + rbroad * 0.56, rfar * 0.7) * (1.0 + rsb * 0.12 * rmtn);
      float rmean; vec4 rst = stoneWall(vRockP, normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)) * mat3(viewMatrix)), stoneK(), PX_REACH, uRockTex, rmean);   // (the island's stone, painted as the boulders on these slopes are: rock.js)
      // (the drawing's slabs are lit as faces of a cliff are; lying flat each was a patch of another shade with a toothed edge,
      // camouflage: on the level a slab's own shade is taken out of it, the cracks and chips stay)
      // (and high on Olympos most of it, on its walls too: hundreds of metres of slabs each of its own shade were camouflage
      // again; there the beds tell one part of a wall from another)
      vec3 rcol = diffuseColor.rgb * rtone * mix(rst.r, clamp(rst.r / max(rmean, 0.4), 0.55, 1.35), max(rlie * 0.92, 0.5 + rmtn * 0.22)) * pxPaintHue(mix(rst.b, 0.5, max(rlie, 0.5 + rmtn * 0.5) * 0.6));
      rcol = mix(rcol, rcol * vec3(0.85, 1.0, 0.62), smoothstep(0.72, 0.85, rkc.b) * 0.6);   // lichen
      float rockK = vRock;
      #if defined( USE_COLOR ) && defined( PXA_ON )
      // Pixel art (render/pixel.js): the ground's colour as at its texel's middle, on the palette, the steps' edges following
      // clusters a few texels across; bare rock painted as the boulders are (pxaStone, larger slabs, on the rock's own
      // colour and its broad and far variation, lichen in clusters), with no texture of its own; where rock ends, a texel's
      // edge; no relief
      {
        vec3 ga = abs(normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)) * mat3(viewMatrix))); vec2 gq = (ga.x > ga.y && ga.x > ga.z ? vRockP.zy : ga.y > ga.z ? vRockP.xz + 0.37 : vRockP.xy + 0.71) * uTexel;
        gq *= pxGrowD(gq, dFdx(gq), dFdy(gq)); float gk = 1.0; pxaSet(gq, gk); vec2 gc = floor(gq);
        float vrm = vRock + dFdx(vRock) * pxaD.x + dFdy(vRock) * pxaD.y; vec3 vcm = vColor + dFdx(vColor) * pxaD.x + dFdy(vColor) * pxaD.y;
        vec3 gcol = diffuseColor.rgb * mix(vec3(1.0), clamp(vcm / max(vColor, vec3(1e-3)), 0.5, 2.0), gk);
        diffuseColor.rgb = mix(gcol, pxaPal(gcol, (pxaV(gc / 3.0) - 0.5) * 0.8 + (pxaH(gc) - 0.5) * 0.3), gk);
        vec3 rb = gcol * (0.8 + rbroad * 0.25 + rmacro * 0.15) * mix(1.0, 0.72 + rbroad * 0.56, rfar * 0.7) * (1.0 + rsb * 0.12 * rmtn);
        vec3 pr = pxaRamp(pxaPal(rb, 0.0), pxaStone(gc + 0.5, 9.0));
        if (rkc.b + (pxaV(gc / 2.5) - 0.5) * 0.3 > 0.74) pr = pxaRamp(pxaPal(rb * vec3(0.85, 1.0, 0.62), 0.0), 2.0 + step(0.6, pxaH(gc + 3.0)));
        rcol = mix(rb * 0.92, pr, gk); rockK = mix(vRock, step(0.5, vrm), gk);
      }
      #endif
      diffuseColor.rgb = mix(diffuseColor.rgb, rcol, rockK);
      // the Dead Lands' floor (dead-form.js): clay dried out and split into plates, the cracks of the rock's own texture at
      // two sizes, under drifts of smooth ash that bury them here and there (the rock's broad noise)
      float da = vBio.z * (1.0 - vRock), dfd = 1.0 - smoothstep(60.0, 190.0, length(vViewPosition)), ddr = da > 0.001 ? smoothstep(0.62, 0.42, texture2D(uRockTex, vRockP.xz / 47.0 + 0.21).a + (texture2D(uRockTex, vRockP.xz / 13.0).a - 0.5) * 0.35) : 0.0;
      vec4 dk1 = pixelTexL(uRockTex, vRockP.xz / 7.0 + 0.11, uTexel * 7.0, PX_REACH * uTexel), dk2 = pixelTexL(uRockTex, vRockP.zx / 3.7 + 0.57, uTexel * 3.7, PX_REACH * uTexel);
      diffuseColor.rgb *= mix(1.0, (0.46 + smoothstep(0.06, 0.5, dk1.r) * 0.66) * (0.7 + dk2.r * 0.5), da * dfd * ddr);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.1, 1.08, 1.05) + 0.015, da * (1.0 - ddr));
      float rockRelief = rk.g * (1.0 - 0.45 * rlie) * vRock * (1.0 - smoothstep(25.0, 70.0, length(vViewPosition))) + floorRelief + texture2D(uRockTex, vRockP.xz / 7.0 + 0.11).g * 0.5 * da * ddr * fd;
      #ifdef PXA_ON
        rockRelief = 0.0;   // (pixel art: no relief, render/pixel.js)
      #endif`)
      // (the ground's painterly strokes, main.js groundDetail at a third of a metre's scale, in texels too)
      .replace('#include <map_fragment>', `#ifdef USE_MAP
      diffuseColor *= pixelTexL(map, vMapUv, uTexel * 3.0, PX_REACH * uTexel);
      #endif`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = min(roughnessFactor, mix(1.0, 0.35, fpoolR));   // (standing water in the marsh's hollows shines)`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {   // the relief tilts the normal (bump mapping from screen-space derivatives)
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
        float det = dot(sx, r1) * faceDirection, hx = dFdx(rockRelief) * 0.25, hy = dFdy(rockRelief) * 0.25;
        normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2));
      }`);
  };
}
