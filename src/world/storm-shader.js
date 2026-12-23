// The storm wall's shaders (stormwall.js): Zeus's storm as a supercell. How one is built, and how the best games draw one
// (Guerrilla's "Nubis, Evolved" and "Nubis Cubed", Hillaire's Frostbite and Unreal clouds): docs/plans/storm-wall.md.
// The cloud is a volume, not a sheet. Everything in it is measured in metres inside its surface (`env`: negative outside),
// which is made in three goes:
//   - the great shape (`macro`), from how far a place lies inside the marsh's border (a 2D field, `tField`: r the signed
//     distance, inside positive, g the smoothed ground), how high it is and how far from the storm's middle: a dark foot
//     on the border, a shelf cloud jutting out over the land in tiers with a flat underside, a waist, a tower leaning out
//     as it climbs, an anvil spreading over the land from its top, and a dome bursting through the anvil over the middle;
//     and three bands of cloud wheeling round it in true circles, one over another (the player's wish of 14 Nov);
//   - lobes, billows and cauliflower heads pushed out of that (`lumps`), each a third or so of the one before, the small
//     ones growing on the crests of the big and fading in the clefts, all turning about the marsh at paces of their own
//     and rolling upward, and wound up the tower like a rope (each octave turns as one body, so it never shears apart);
//   - under the shelf, what hangs and flies there: rain in curtains, torn scud, dust off the land, spray off the sea.
// Because it is a distance, the march strides through empty air by as much as the cloud is away and slows at its skin.
// Its light: how much of the sun and of the sky reaches each part of it is worked out in a small 3D grid of its own (GRID,
// a few layers a frame), so the anvil shades the tower and one tower the next over hundreds of metres; close to, one look
// towards the sun finds which side of a billow is lit; and the light scattered many times over is taken as three
// weakening octaves of the first (Wrenninge's), so its thick parts glow a little rather than going to soot.
// It is marched at a quarter of the resolution, one pixel in four of a half-sized picture each frame, and the other three
// kept from the frames before, seen from where the eye now stands (RESOLVE): four times the detail for the same work.
// It is marched as if nothing stood before it, keeping how far off it begins and how far its middle lies, and the
// atmosphere pass hides it behind what is nearer at the full resolution, so a leaf in front of it is as sharp as the leaf.
import { MIST_TONE } from '../render/atmosphere.js';

// ---- The noise, baked into a texture that tiles: r Perlin-Worley (great lobes with soft gaps), g billows (round heads
// with sharp clefts, three sizes), b finer billows, a a Perlin fBm (to warp the others)
export const NOISE_FRAG = `
  uniform float uZ; varying vec2 vUv;
  vec3 h33(vec3 p) { p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453123); }
  float perlin(vec3 x, float P) {
    vec3 i = floor(x), f = fract(x), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); float r[8];
    for (int k = 0; k < 8; k++) { vec3 c = vec3(float(k & 1), float((k >> 1) & 1), float((k >> 2) & 1)); r[k] = dot(normalize(h33(mod(i + c, P)) * 2.0 - 1.0), f - c); }
    return mix(mix(mix(r[0], r[1], u.x), mix(r[2], r[3], u.x), u.y), mix(mix(r[4], r[5], u.x), mix(r[6], r[7], u.x), u.y), u.z);
  }
  // (the square of the distance to the nearest point: its inverse is a round head on each, with a sharp cleft where two meet)
  float worley(vec3 x, float P) {
    vec3 i = floor(x), f = fract(x); float d = 1.0;
    for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int k = -1; k <= 1; k++) { vec3 c = vec3(float(k), float(y), float(z)), o = c + h33(mod(i + c, P)) - f; d = min(d, dot(o, o)); }
    return d;
  }
  // (each finer size of head grown on the crests of the coarser one)
  float heads(vec3 p, float P) { float a = 1.0 - worley(p * P, P), b = 1.0 - worley(p * P * 2.0 + 0.37, P * 2.0), c = 1.0 - worley(p * P * 4.0 + 0.71, P * 4.0);
    return a * 0.62 + b * 0.26 * (0.35 + 0.65 * a) + c * 0.12 * (0.35 + 0.65 * b); }
  float pfbm(vec3 p, float P) { return perlin(p * P, P) * 0.6 + perlin(p * P * 2.0, P * 2.0) * 0.3 + perlin(p * P * 4.0, P * 4.0) * 0.15; }
  float remap(float v, float a, float b, float c, float d) { return c + (v - a) / (b - a) * (d - c); }
  void main() {
    vec3 p = vec3(vUv, uZ);
    float pf = clamp(pfbm(p, 4.0) * 0.7 + 0.5, 0.0, 1.0), h4 = heads(p, 4.0);
    // (each stretched over the whole 0..1, from the ranges they come out in)
    gl_FragColor = clamp(vec4((clamp(remap(pf, h4 - 1.0, 1.0, 0.0, 1.0), 0.0, 1.0) - 0.5) / 0.4, (h4 - 0.42) / 0.52, (heads(p + 0.23, 8.0) - 0.42) / 0.52, (pfbm(p, 2.0) * 0.7 + 0.5 - 0.36) / 0.32), 0.0, 1.0);
  }`;

// ---- The storm's shape, shared by its march and its light's grid. bands: the three bands (stormwall.js), each its
// height, half its thickness and its radius, and (bandsAt) how far round it has turned.
export const NBANDS = 3;
export const SHAPE = `
  precision highp sampler3D;
  uniform sampler2D tField; uniform sampler3D tNoise;
  uniform vec4 bounds; uniform vec3 field; uniform vec2 centre; uniform float uTop;
  uniform vec2 turnA, turnB, turnC; uniform vec3 rise; uniform vec2 turnS; uniform vec3 bands[${NBANDS}]; uniform vec4 bandsAt[${NBANDS}];
  vec2 fieldAt(vec2 xz) { return textureLod(tField, ((xz + field.x) / field.y + 0.5) / field.z, 0.0).rg; }
  vec2 rot(vec2 a, vec2 v) { return vec2(a.x * v.x - a.y * v.y, a.y * v.x + a.x * v.y); }   // (a: the turn's cosine and sine)
  float smax(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return max(a, b) + h * h * k * 0.25; }
  // how far inside the great shape a point lies: fg the field there, h its height over the ground, q how far from the
  // storm's middle, r how far from the island's (its arms sink and fray away out at sea rather than ending in a cut)
  float macro(vec2 fg, float h, float q, float r) {
    float shelf = 150.0 * smoothstep(44.0, 60.0, h) * (1.0 - smoothstep(64.0, 250.0, h));
    float wall = -6.0 + 84.0 * smoothstep(120.0, 640.0, h) + 14.0 * smoothstep(0.0, 60.0, h);
    float low = 1.0 - 0.74 * smoothstep(1150.0, 1900.0, q), top = (uTop + 520.0 * exp(-q * q / 420000.0)) * low;
    float body = -smax(-(fg.x + max(shelf, wall)), h - top, 140.0);
    float a = min(560.0 + fg.x, 1560.0 - q), th = 14.0 + 92.0 * smoothstep(0.0, 480.0, a);   // (the anvil: thin at its rim, its underside sloping up to it)
    float anvil = min(a * 0.6, th - abs(h - (uTop + 34.0 - 50.0 * smoothstep(0.0, 480.0, a))));
    return smax(body, anvil, 60.0) - 700.0 * smoothstep(2150.0, 2600.0, r);
  }
  // the bands: how far inside the nearest a point lies (they thin and swell along their way, and break here and there: by
  // the double and five-fold turn of the bearing, which come of the bearing's cosine and sine by multiplying, no angle taken)
  vec2 cmul(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
  float bandAt(vec2 c, float y, float q) {
    float d = -1e4; vec2 u = c / max(q, 1.0), u2 = cmul(u, u), u5 = cmul(cmul(u2, u2), u);
    for (int i = 0; i < ${NBANDS}; i++) { vec3 b = bands[i]; vec4 f = bandsAt[i]; float e = length(vec2((q - b.z) * 0.42, y - b.x)); d = max(d, b.y * (0.78 + 0.26 * dot(u2.yx, f.xy) + 0.18 * dot(u5.yx, f.zw)) - e); }
    return d;
  }
  // how strongly the billows push at a height: little on the smooth, layered shelf and foot, most on the tower, less again
  // on the anvil
  float rough(float h) { return 0.42 + 0.62 * (1.0 - smoothstep(26.0, 60.0, h)) + 0.58 * smoothstep(90.0, 330.0, h) - 0.68 * smoothstep(uTop - 160.0, uTop - 40.0, h) + 0.6 * smoothstep(uTop + 130.0, uTop + 220.0, h); }
  // the point as the storm has turned: round the middle, wound with height
  vec2 wound(vec2 c, float h) { float a = h * 0.0009; return rot(vec2(cos(a), sin(a)), c); }`;

// ---- The light's grid: how much of the sun's light (or the moon's) and of the sky's reaches each part of the storm, a
// layer of it at each height, marched through its great shape and lobes. r: exp(-depth × ${0.12}) towards the light, g:
// the same towards the sky, overhead and out to the side
export const GRID = [64, 80, 32], GRID_K = 0.12, GRID_TOP = 1420, GRID_FAR = 600;
export const GRID_FRAG = `${SHAPE}
  uniform vec3 sunDir; uniform float uLayer;
  float dens(vec3 p) {
    vec2 fg = fieldAt(p.xz), c = p.xz - centre; float h = p.y - fg.y, q = length(c), m = macro(fg, h, q, length(p.xz));
    if (m < -130.0 || h < 0.0) return 0.0;
    vec2 w = wound(c, h); vec4 L = textureLod(tNoise, vec3(rot(turnA, w), p.y * 0.7 - rise.x).xzy / 1600.0, 1.0);
    return smoothstep(-10.0, 40.0, m + (L.r - 0.5) * 150.0 * rough(h));
  }
  void main() {
    vec2 uv = gl_FragCoord.xy / vec2(${GRID[0]}.0, ${GRID[1]}.0); vec3 p = vec3(mix(bounds.x, bounds.z, uv.x), uLayer * ${GRID_TOP}.0, mix(bounds.y, bounds.w, uv.y));
    float s = 0.0, k = 0.0, t = 14.0, dt = 28.0;
    for (int i = 0; i < 9; i++) { s += dens(p + sunDir * t) * dt; t += dt; dt *= 1.35; }
    // (the sky: straight up, and out over the land, away from the storm's middle, where most of what lights its flanks is)
    vec2 o = normalize(p.xz - centre + 1e-3); vec3 side = normalize(vec3(o.x, 0.35, o.y)); float a = 0.0, b = 0.0; t = 20.0; dt = 40.0;
    for (int i = 0; i < 5; i++) { a += dens(p + vec3(0.0, t, 0.0)) * dt; b += dens(p + side * t) * dt; t += dt; dt *= 1.5; }
    gl_FragColor = vec4(exp(-s * 0.05 * ${GRID_K}), 0.45 * exp(-a * 0.012) + 0.55 * exp(-b * 0.012), 0.0, 1.0);
    // (and how far off the nearest of it can be, its billows pushed all the way out, its bands and the air under its shelf
    // counted in: what the march strides by, one look a stride)
    vec2 fg = fieldAt(p.xz); float h = p.y - fg.y, q = length(p.xz - centre), bd = -1e4; for (int i = 0; i < ${NBANDS}; i++) bd = max(bd, bands[i].y * 1.22 - length(vec2((q - bands[i].z) * 0.42, p.y - bands[i].x)));
    gl_FragColor.b = clamp(-max(max(macro(fg, h, q, length(p.xz)) + 62.0 + 74.0 * rough(h), bd + 14.0), min(fg.x + 235.0, 88.0 - h)) / ${GRID_FAR}.0, 0.0, 1.0);
  }`;

// ---- The air between the eye and the wall. Its own haze with distance, thinner than the fog (it must read from across the
// island) and never quite closing in; and the player's mist (atmosphere.js), laid as the atmosphere pass lays it on
// whatever lies past the mist's far edge (by where the line of sight is when it reaches that edge), over the wall's foot
// only from the ground, so its towers rise clear. High up (hiK: the air clears with the eye's height, as main.js clears
// the fog) the land below lies in the mist's sky-coloured haze, and so did the sky round the wall, while the wall stood
// out of it near black (the player, 21 Nov: "from the top of the mountain everything is foggy and nice, but the storm
// looks very dark… it really stands out"). Up there its haze leans towards the sky's colour along the line of sight and
// the mist lies over the towers too, if more thinly than over its foot.
const STORM_AIR = `uniform vec3 fogCol; uniform float fogV, fogMax, hiK, mzR0, mzR1, mzAmt, mzTop, mzSoft;
  ${MIST_TONE}
  vec3 airTone(vec3 rd) { return mistTone(vec3(rd.x, 0.5 * (rd.y + sqrt(rd.y * rd.y + 0.02)), rd.z)); }   // (the sky's colour along the line of sight, with no crease at the horizon)
  vec3 stormHaze(vec3 rd) { return mix(fogCol, airTone(rd), 0.25 + hiK * 0.3); }
  float stormFog(float t) { return fogMax * (1.0 - 0.2 * hiK) * (1.0 - exp(-t / fogV)); }
  float stormMist(vec3 rd, float h, float t) { return smoothstep(mzR0, mzR1, t * length(rd.xz)) * mzAmt * mistUp(camPos.y + rd.y * (mzR1 / max(length(rd.xz), 1e-3))) * max(0.6 * (1.0 - smoothstep(40.0, 200.0, h)), 0.4 * hiK); }`;

// (what the march and its resolve share: which pixel of the half-sized picture each texel of the march stands for)
const VIEW = `uniform sampler2D tDepth; uniform mat4 projInv, camWorld; uniform vec3 camPos; uniform vec2 halfRes, quartRes, fullRes, off; uniform vec2 camNF;
  vec3 rayAt(vec2 uv) { vec4 v = projInv * vec4(uv * 2.0 - 1.0, 1.0, 1.0); return normalize((camWorld * vec4(v.xyz / v.w, 0.0)).xyz); }`;

// STEPS: how many strides at most (stormwall.js, by the preset), LONG: how long they are in the cloud; FINE: whether the
// smallest heads are looked up
export const MARCH_FRAG = `${SHAPE}
  ${VIEW}
  layout(location = 1) out highp vec4 oFar;
  uniform sampler3D tLight; uniform vec3 sunDir, sunCol, ambCol, gndCol, flashCol, dustCol; uniform float uFall, pxA, jitK;
  ${STORM_AIR}
  uniform vec4 flashP[4]; uniform float flashI[4], flashOn; uniform vec4 caves[4];
  float LOOKS = 0.0;   // (how many looks into its textures a ray takes: for the tests, PROBE)
  float LOD;   // (the noise's level for how far off it is read: finer than a pixel it would only shimmer)
  // the cloud's surface at a point (metres inside it), and for the light how far out on a head it lies (0 in a cleft, 1 on
  // the crest)
  float envAt(vec3 p, float m, float h, vec2 c, float t, out float crest) {
    vec2 w = wound(c, h); float R = rough(h); LOOKS += 2.0;
    vec4 L = textureLod(tNoise, vec3(rot(turnA, w), p.y * 0.7 - rise.x).xzy / 1600.0, 0.0);
    vec3 q = vec3(rot(turnB, w), p.y * 0.85 - rise.y).xzy + (L.a - 0.5) * vec3(150.0, 90.0, 150.0);
    float M = textureLod(tNoise, q / 640.0, max(LOD - 2.3, 0.0)).g, D = 0.5, F = 0.0;
    if (t < 2600.0) { LOOKS += 1.0; D = textureLod(tNoise, (vec3(rot(turnC, w), p.y - rise.z).xzy + (L.a - 0.5) * 60.0 + (M - 0.5) * 20.0) / 215.0, max(LOD - 0.7, 0.0)).g; }
    #ifdef FINE
    if (t < 800.0) { LOOKS += 1.0; F = (dot(textureLod(tNoise, (vec3(rot(turnC, w), p.y - rise.z * 1.3).xzy + (D - 0.5) * 9.0) / 61.0, max(LOD + 1.1, 0.0)).gb, vec2(0.7, 0.45)) - 0.56) * (1.0 - smoothstep(450.0, 800.0, t)); }
    #endif
    // (the shelf and the foot are layered, not lumpy: tiers one over another, round-lipped, a little uneven; and the tower
    // is wound about with faint bands, as the updraught turns it)
    float y = h + (L.a - 0.5) * 60.0, tier = abs(sin(y * 0.105)) * smoothstep(40.0, 62.0, h) * (1.0 - smoothstep(120.0, 260.0, h));
    float ra = h * 0.026 + (L.a - 0.5) * 3.0; vec2 u = normalize(c), u3 = cmul(cmul(cmul(u, u), u), turnS); float rope = abs(sin(ra) * u3.x + cos(ra) * u3.y) * smoothstep(170.0, 300.0, h) * (1.0 - smoothstep(520.0, 720.0, h));
    float up = 0.35 + 0.65 * L.r;   // (the small grows on the crests of the great)
    crest = clamp(M * 0.52 + D * 0.48 + F * 0.35, 0.0, 1.0);
    return m + (L.r - 0.5) * 170.0 * R + (M - 0.55) * 78.0 * R * up + (D - 0.5) * 34.0 * (0.3 + 0.7 * R) * (0.4 + 0.6 * M) + F * 17.0 * (0.4 + 0.6 * D) + (tier - 0.6) * 20.0 + (rope - 0.6) * 26.0;
  }
  float hg(float mu, float g) { float g2 = g * g; return (1.0 - g2) / pow(1.0 + g2 - 2.0 * g * mu, 1.5) * 0.25; }
  bool box(vec3 ro, vec3 rd, vec3 lo, vec3 hi, out float t0, out float t1) {
    vec3 inv = 1.0 / rd, a = (lo - ro) * inv, b = (hi - ro) * inv, mn = min(a, b), mx = max(a, b);
    t0 = max(max(mn.x, mn.y), mn.z); t1 = min(min(mx.x, mx.y), mx.z); return t1 > max(t0, 0.0);
  }
  float distOf(vec2 uv, float cosV) { float d = textureLod(tDepth, uv, 0.0).x; return d > 0.99999 ? 1e5 : camNF.x * camNF.y / (camNF.y - d * (camNF.y - camNF.x)) / cosV; }
  void main() {
    gl_FragColor = vec4(0.0); oFar = vec4(0.0);
    vec2 ih = floor(gl_FragCoord.xy) * 2.0 + off, uv = (ih + 0.5) / halfRes; vec3 rd = rayAt(uv);
    float t0, t1; if (!box(camPos, rd, vec3(bounds.x, -30.0, bounds.y), vec3(bounds.z, uTop + 420.0, bounds.w), t0, t1)) return;
    // (as far as the furthest thing seen in the few pixels round it: what is nearer hides the storm in the atmosphere pass,
    // pixel by pixel; and no further than the sea, which is drawn without depth: its foot stands on the water)
    float cosV = max(dot(rd, -camWorld[2].xyz), 0.05); vec2 px = 2.6 * vec2(2.0) / fullRes;
    float tEnd = max(max(distOf(uv + px, cosV), distOf(uv - px, cosV)), max(max(distOf(uv + vec2(px.x, -px.y), cosV), distOf(uv + vec2(-px.x, px.y), cosV)), distOf(uv, cosV)));
    if (rd.y < 0.0 && camPos.y > 0.0) tEnd = min(tEnd, camPos.y / -rd.y);
    t0 = max(t0, 0.0); t1 = min(t1, tEnd + 25.0); if (t0 >= t1) return;
    // where each pixel's strides fall is moved on a little, a different way each time round, and evened out over the frames
    float jit = fract(52.9829189 * fract(dot(ih, vec2(0.06711056, 0.00583715))) + jitK);
    float mu = dot(rd, sunDir), ph0 = mix(hg(mu, 0.72), hg(mu, -0.2), 0.45), ph1 = mix(hg(mu, 0.4), 0.25, 0.4);   // (the sun's light on through it, some back; and that scattered again, more evenly)
    float t = t0, T = 1.0, sT = 0.0, sA = 0.0, tF = 0.0, lit = 0.0, relief = 0.7, hS = 0.0, tB = 0.0, last = 0.0, gone = 0.0; vec3 C = vec3(0.0); float Fl = 0.0; bool first = true;
    for (int i = 0; i < STEPS; i++) {
      if (t >= t1 || T < 0.06) break; LOOKS += 1.0;
      vec3 p = camPos + rd * t, g = vec3((p.x - bounds.x) / (bounds.z - bounds.x), (p.z - bounds.y) / (bounds.w - bounds.y), p.y / ${GRID_TOP}.0);
      // nowhere near the cloud: on through the empty air by as much as it is away
      vec3 V = textureLod(tLight, g, 0.0).rgb; float far = V.b * ${GRID_FAR}.0 - 8.0;
      if (far > 0.0) { gone = max(far * 0.9, (3.0 + t * 0.008) * (1.0 + float(i) * 0.03)) * (first ? 0.55 + 0.45 * jit : 1.0); last = -far; t += gone; continue; }
      LOOKS += 1.0; vec2 fg = fieldAt(p.xz), c = p.xz - centre; float h = p.y - fg.y, q = length(c), m = macro(fg, h, q, length(p.xz)), bd = bandAt(c, p.y, q);
      bool under = h < 82.0 && fg.x > -230.0;   // (under the shelf, where the rain, the scud, the dust and the spray are)
      LOD = log2(1.0 + t * pxA * 0.2) + jit - 0.5; float crest = 0.5, env = -1e3, bandK = 0.0;
      { env = envAt(p, m, h, c, t, crest); float be = bd + (crest - 0.6) * 22.0; bandK = smoothstep(-12.0, 12.0, be - env); env = max(env, be); }
      float low = 0.0, rain = 0.0, dust = 0.0, scud = 0.0, form = 0.5;
      if (under) {
        LOOKS += 3.0;
        // rain in curtains from the shelf's underside to the ground, streaked, slanting in on the wind
        vec2 w = rot(turnB, c); float ry = p.y + uFall, k = smoothstep(-225.0, -110.0, fg.x);
        vec2 sv = textureLod(tNoise, vec3(w.x + h * 0.25, ry * 0.1, w.y + h * 0.25) / 300.0, max(LOD - 1.2, 0.0)).gb; float s1 = clamp(sv.x * 0.7 + sv.y * 0.5 - 0.1, 0.0, 1.0), s2 = textureLod(tNoise, vec3(rot(turnA, c), h * 0.3).xzy / 900.0, 0.0).r;
        rain = k * (0.1 + 1.6 * smoothstep(0.42, 0.72, s2)) * (0.06 + 0.94 * s1 * s1) * (1.0 - smoothstep(44.0, 66.0, h));
        // dust rolled up off the land at its foot, or spray off the sea, in low billows running out before it
        vec2 s34 = textureLod(tNoise, vec3(rot(turnC, c), p.y * 1.4 - rise.z).xzy / 260.0, max(LOD - 1.0, 0.0)).gb; float s3 = clamp(s34.x * 0.75 + s34.y * 0.4 - 0.08, 0.0, 1.0), dh = mix(8.0, 58.0, smoothstep(-130.0, 0.0, fg.x)) * (0.35 + 0.9 * s3);
        dust = smoothstep(-120.0, -10.0, fg.x) * (1.0 - smoothstep(dh * 0.4, dh, h)) * (0.3 + 0.7 * s3);
        // (scud: rags of cloud torn off and flying under the shelf, dark against the light behind)
        scud = smoothstep(0.58, 0.8, s34.x * 0.6 + s2 * 0.5) * smoothstep(12.0, 34.0, h) * smoothstep(-215.0, -150.0, fg.x);
        low = rain * 0.0075 + dust * 0.026 + scud * 0.03; form = mix(mix(s1, s3, clamp(dust * 0.026 / max(low, 1e-5), 0.0, 1.0)), 0.12 + 0.5 * s34.y, clamp(scud * 0.03 / max(low, 1e-5), 0.0, 1.0));
      }
      float fine = LONG * (1.5 + t * 0.0095) * (1.0 + float(i) * 0.015), dt = max(fine, -env * 0.8); if (under) dt = min(dt, 8.0 + t * 0.018);
      // (a long stride that lands inside the cloud goes back to where it went in, so its skin is met everywhere at the same
      // depth: left where it fell, the strides drew hatching over it)
      if (env > 0.0 && last < 0.0 && gone > fine * 1.2) { t -= gone * min(env / (env - last), 0.98) - fine * jit * 0.8; last = 1.0; continue; }
      last = env; gone = dt;
      if (first) { first = false; t += dt * jit * 0.9; if (env < -4.0) continue; }
      // its skin: crisp on the tower's heads, soft on the anvil, where it is ice, and thicker with distance (a pixel's worth)
      float ice = smoothstep(uTop - 170.0, uTop - 30.0, h), dens = smoothstep(0.0, 2.5 + 3.5 * smoothstep(40.0, 260.0, t) + 34.0 * ice + 0.006 * t, env) * smoothstep(-25.0, 5.0, h) * mix(1.0, 0.7, bandK);
      if (dens <= 0.0 && low <= 0.0) { t += dt; continue; }
      if (fg.y < 0.5 && !(h > 40.0)) dens *= smoothstep(-5.0, 40.0, h);   // (on the sea it thins down into its own spray, rather than ending on the water in a dark cut)
      float near = smoothstep(1.0, 16.0, t); dens *= near; low *= smoothstep(4.0, 80.0, t);   // (up close it parts like mist rather than meeting you as a sheet)
      // none in the Giants' caves by the border: their chambers are hollowed out of hills (the land's height there is the
      // cave's floor), so there is air under the rock that the cloud would otherwise fill
      if (p.y < 120.0) for (int k = 0; k < 4; k++) { vec4 v = caves[k]; if (v.w > 0.0 && p.y < v.y + 30.0 && length(p.xz - v.xz) < v.w) { dens = 0.0; low = 0.0; } }
      float s = dens * mix(0.15, 0.06, ice) + low, a = 1.0 - exp(-s * dt);
      if (a > 0.0004) {
        vec3 col;
        // one look towards the sun (or, where none of it comes through, out over the land, where the sky's light comes in under
        // the shelf from): how deep the cloud lies that way tells the lit side of a head from its shaded one
        // (while there is much of it still to be seen: deep in, the last answer does)
        if (dens > 0.0 && T > 0.55 * LONG) { float e = 5.0 + 4.0 * smoothstep(40.0, 260.0, t) + t * 0.009, cr; vec2 o2 = c / max(q, 1.0); vec3 ps = p + normalize(mix(vec3(o2.x, 0.12, o2.y), sunDir, smoothstep(0.02, 0.35, V.r))) * e; vec2 f2 = fieldAt(ps.xz), c2 = ps.xz - centre; float h2 = ps.y - f2.y;
          float m2 = m + f2.x - fg.x, e2 = mix(envAt(ps, m2, h2, c2, t * 1.8, cr), env - sunDir.y * e, bandK); float k = (e2 - env) / e; lit = mix(max(e2, 0.0) * 0.062, clamp(0.62 + k * 0.62, 0.0, 1.3), 0.6); relief = clamp(0.62 - k * 0.75, 0.06, 1.5); }
        float od = -log(max(V.r, 1e-3)) / ${GRID_K} + lit * 2.4;
        float S = ph0 * exp(-od) * 1.6 + ph1 * 0.62 * exp(-od * 0.36) + 0.075 * exp(-od * 0.11);
        // the sky's light: less in the clefts and the deeper in, and none that the cloud overhead keeps out; and what the
        // land below throws back up at its underside
        float prof = clamp(env / 90.0, 0.0, 1.0), open = (0.05 + V.g) * (0.25 + 0.75 * crest * crest) * sqrt(1.0 - prof * 0.8) * relief;
        vec3 dark = mix(vec3(0.42, 0.47, 0.53), vec3(1.0), smoothstep(230.0, 900.0, h)); col = sunCol * dark * S * 5.0 + ambCol * mix(vec3(0.46, 0.56, 0.62), vec3(0.9), smoothstep(100.0, 800.0, h)) * open + gndCol * (1.0 - smoothstep(30.0, 420.0, h)) * (0.15 + 1.1 * crest * crest) * relief;
        if (low > 0.0) { float lk = low / s; vec3 air = (ambCol * (0.3 + 0.35 * V.g) + sunCol * ph1 * 0.35 * V.r) * (0.22 + 1.6 * form * form); col = mix(col, mix(air, air * dustCol, clamp(dust * 0.026 / low, 0.0, 1.0) * step(0.5, fg.y)), lk); }
        // lightning inside it lights it from within: brightest near the flash, through the clefts, where the cloud between
        // is thinnest, the heads standing dark against it, so for an instant its whole depth is seen
        if (flashOn > 0.0) { float f = 0.0; for (int k = 0; k < 4; k++) if (flashI[k] > 0.0) { float x = max(1.0 - length(p - flashP[k].xyz) / (flashP[k].w * 3.2), 0.0); f += flashI[k] * x * x * x * x; }
          Fl += T * a * f * (0.16 + 1.15 * (1.0 - crest) * (1.0 - crest)); }
        C += T * a * col; float wA = T * a; sT += wA * t; hS += wA * h; sA += wA; if (tF == 0.0 && sA > 0.02) tF = t; T *= 1.0 - a; if (wA > 0.02) tB = t;
      }
      t += dt;
    }
    #ifdef PROBE
    gl_FragColor = vec4(LOOKS + 6.0, 1.0 - T, 0.0, 1.0); return;
    #endif
    if (sA < 0.002) return;
    if (T < 0.06) { C /= 1.0 - T; Fl /= 1.0 - T; T = 0.0; }   // (as good as opaque)
    float A = 1.0 - T, tm = sT / sA; if (tF == 0.0) tF = tm; hS /= sA;
    // the air before it, by how far off its middle lies
    float fk = stormFog(tm); C = mix(mix(C, stormHaze(rd) * A, fk), airTone(rd) * A, stormMist(rd, hS, tm)) + flashCol * Fl * (1.0 - fk * 0.6);
    gl_FragColor = vec4(C, A); oFar = vec4(1.0 / tF, 1.0 / tm, 1.0 / max(tB, tm + 4.0), 1.0);
    if (any(isnan(gl_FragColor)) || any(isinf(gl_FragColor))) { gl_FragColor = vec4(0.0); oFar = vec4(0.0); }   // (never let a bad sample spread through the bloom)
  }`;

// ---- The half-sized picture kept from frame to frame: each pixel in its turn takes what has just been marched for it; the
// rest keep what they had, found where that part of the storm stood in the last frame's view (turned with the storm), and
// held to what is round them now, so that nothing trails behind what moves.
export const RESOLVE_FRAG = `
  ${VIEW}
  layout(location = 1) out highp vec4 oFar;
  uniform sampler2D tNew, tNewFar, tOld, tOldFar; uniform mat4 prevVP; uniform vec2 centre; uniform float histOK, fresh, hot, spin;
  void main() {
    vec2 ih = floor(gl_FragCoord.xy), uv = (ih + 0.5) / halfRes, qt = 1.0 / quartRes, qu = ((ih - off) * 0.5 + 0.5) * qt;
    vec4 now = textureLod(tNew, qu, 0.0), nf = textureLod(tNewFar, qu, 0.0);
    bool mine = all(equal(ih - floor(ih * 0.5) * 2.0, off));
    if (histOK < 0.5) { gl_FragColor = now; oFar = nf; return; }
    // (where it stood: by the distance of its middle here, or of the nearest cloud beside it)
    vec4 a = textureLod(tNew, qu + vec2(qt.x, qt.y), 0.0), b = textureLod(tNew, qu + vec2(-qt.x, qt.y), 0.0), c = textureLod(tNew, qu + vec2(qt.x, -qt.y), 0.0), d = textureLod(tNew, qu - qt, 0.0);
    if (max(now.a, max(max(a.a, b.a), max(c.a, d.a))) <= 0.0) { gl_FragColor = vec4(0.0); oFar = vec4(0.0); return; }
    float inv = max(nf.y, 1.0 / 6000.0); vec3 P = camPos + rayAt(uv) / inv; vec2 s = P.xz - centre; float ca = cos(spin), sa = sin(spin); P.xz = centre + vec2(ca * s.x - sa * s.y, sa * s.x + ca * s.y);
    vec4 v = prevVP * vec4(P, 1.0); vec2 pu = v.xy / v.w * 0.5 + 0.5; if (v.w <= 0.0 || any(lessThan(pu, vec2(0.0))) || any(greaterThan(pu, vec2(1.0)))) { gl_FragColor = now; oFar = nf; return; }
    float mv = smoothstep(0.02, 0.6, length((pu - uv) * halfRes));   // (0 while the view is held)
    vec4 old = textureLod(tOld, pu, 0.0), of = textureLod(tOldFar, pu, 0.0);
    vec4 lo = min(now, min(min(a, b), min(c, d))), hi = max(now, max(max(a, b), max(c, d))), pad = (hi - lo) * mix(0.9, 0.2, max(mv, hot)) + abs(hi) * mix(0.06, 0.01, max(mv, hot));
    vec4 held = mix(old, clamp(old, lo - pad, hi + pad), mine ? 1.0 : clamp(mv * 4.0 + hot * 3.0, 0.0, 1.0));   // (while the view is held only in its own turn: by the others' rays, which fall beside its own, an edge of the cloud came and went)
    float k = mix(mine ? fresh : mv * 0.1, 0.4, smoothstep(0.0, 0.3, hot));   // (a flash is followed within a few frames by every pixel alike: in their turns only, it came up as a grid of dots; any sooner, and the strides showed as hatching)
    gl_FragColor = mix(held, now, k); oFar = mix(of, nf, mine ? max(k, 0.5) : k);
  }`;

// ---- The scene's depth kept as distance from the eye while a bolt is lit, for the bolts drawn after the atmosphere pass
// (by then the depth has been written over)
export const KEEP_FRAG = `
  uniform sampler2D tDepth; uniform vec2 camNF; varying vec2 vUv;
  void main() { float d = texture2D(tDepth, vUv).x; gl_FragColor = vec4(d > 0.99999 ? 60000.0 : camNF.x * camNF.y / (camNF.y - d * (camNF.y - camNF.x)), 0.0, 0.0, 1.0); }`;

// ---- Dust and leaves swept along the ground into the wall near it: a box of motes round the camera, each on its own
// path, drifting in on the wind and lifted as they near the cloud
export const DUST_VERT = `
  attribute vec4 aSeed; uniform vec3 camPos; uniform vec2 inward; uniform float uT, amount, speed, pxScale;
  varying float vA, vK;
  void main() {
    float B = 70.0; vec3 o = (aSeed.xyz - 0.5) * vec3(B, 1.0, B);
    vec2 drift = inward * uT * speed * (0.6 + aSeed.w * 0.8) + vec2(sin(uT * 1.3 + aSeed.w * 40.0), cos(uT * 1.1 + aSeed.x * 30.0)) * 1.5;
    vec2 xz = mod(o.xz + drift - camPos.xz + B * 0.5, B) - B * 0.5;
    float along = dot(xz, inward);   // (lifted as they go in)
    vec3 p = vec3(camPos.x + xz.x, camPos.y - 1.5 + aSeed.y * 6.0 + max(along, 0.0) * 0.35 + sin(uT * 3.0 + aSeed.z * 20.0) * 0.4, camPos.z + xz.y);
    vA = amount * (1.0 - smoothstep(B * 0.3, B * 0.5, length(xz))); vK = aSeed.w;
    vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = (aSeed.w > 0.8 ? 0.14 : 0.06) * projectionMatrix[1][1] * pxScale / -mv.z;
  }`;
export const DUST_FRAG = `
  uniform vec3 dustCol; varying float vA, vK;
  void main() { vec2 c = gl_PointCoord - 0.5; float r = dot(c, c); if (r > 0.25 || vA <= 0.0) discard; gl_FragColor = vec4(dustCol * (vK > 0.8 ? 0.8 : 1.0), vA * (1.0 - r * 4.0) * 0.8); }`;
