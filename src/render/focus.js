// The eye: what it looks at is sharp, and what lies nearer or further goes softly out of focus (the user, 22 Dec: "the
// only place not blurry is where our hero is looking… if I look far away with the cursor, then after a second or
// something, very subtle and beautiful, this area is not blurry any more"). And the eye by the sun: looked at, it floods the
// picture with light and the rest of the world sinks into shade (the lens's part of it: lensdirt.js).
// Both need to know what the picture itself shows (how far off what is under the crosshair stands, how much of the sun's
// disc isn't behind a trunk), which only the card knows, and asking it would stall every frame. So it is kept on the card:
// a picture of a single pixel (EYE), each frame moved a little from the last towards what is seen now. Read by whatever
// needs it. r: what the eye is set to, as one over the distance (a lens's own measure: from
// fifty metres to the mountains is hardly a turn of it, and from ten to two is most of one); g: how much of the sun is seen; b: how fast r is turning;
// a: the same of what is looked at now.
// The eye turns as a lens does, not all at once (the user, 23 Dec: "if I look on the mountain far ahead, it should take 1
// second or 2 seconds to unblur… then I look down, and it takes 1.5 seconds"): it gathers way, swings over and settles
// without overshooting (a spring, critically damped), and until it has, what is looked at is itself out of focus.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from '../../vendor/three/jsm/postprocessing/Pass.js';
import { CAPS } from './caps.js';
import { lod0 } from './lod0.js';

// k: how strong the blur is (the graphics preset's, settings.js; 0 off); hold: something else sets the focus (the title's
// summit has a depth of field of its own: atmosphere.js BLUR); far, near: the seconds the eye takes to come to rest on what
// is further off than it was set to, and nearer
export const FOCUS = { k: 0, hold: false, far: 2, near: 1.7, dt: 0.016, still: false, hero: new THREE.Vector3(), tall: 1.8 };
export const EYE_U = { tEye: { value: null } };
// What is before you is sharp too: a band up the middle of the picture, from the crosshair to a quarter of the screen over it
// (WAY: its half width and its height, in shares of the picture's height). The crosshair often lies on the ground a few steps
// ahead, and the way you were going was a blur (the user, 22 Dec: "the dot and 25% more of the screen over the dot"); the
// sides, and the top of the view, stay soft
const WAY = { wide: 0.3, up: 0.25 };
const RADIUS = 0.0062;   // (the widest blur, a share of the picture's height: 6 or 7 pixels at 1080 lines)

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const LIN = 'float linD(float d) { return camNF.x * camNF.y / (camNF.y - d * (camNF.y - camNF.x)); }';
// (nine looks at the depth close round the crosshair, by their logarithms, so a blade of grass crossing it hardly counts and
// a tree against the sky is still the tree: the nearer half of what is there is what is looked at)
const PROBE = `uniform sampler2D tDepth, tWas; uniform vec2 camNF, sunUV; uniform float aspect, uDt, uFresh, uSunEase, uSunUp; uniform vec2 uTurn; varying vec2 vUv; ${LIN}
  float seen(vec2 o) { return log2(clamp(linD(texture2D(tDepth, vec2(0.5) + o * vec2(1.0 / aspect, 1.0)).x), 0.6, 1500.0)); }
  void main() {
    float c = seen(vec2(0.0)), sum = c, low = c; for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854, v = seen(vec2(cos(a), sin(a)) * (i % 2 == 0 ? 0.012 : 0.024)); sum += v; low = min(low, v); }
    float want = exp2(-mix(sum / 9.0, low, 0.35)), sun = 0.0;
    if (uSunUp > 0.0) for (int i = 0; i < 12; i++) { float a = float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 12.0) * 0.022; vec2 u = sunUV + vec2(cos(a) / aspect, sin(a)) * r, q = clamp(u, 0.002, 0.998);
      sun += step(0.99999, texture2D(tDepth, q).x) * smoothstep(0.22, 0.0, length((u - q) * vec2(aspect, 1.0))); }   // (off the edge of the screen it is taken for what stands at the edge, less and less)
    vec4 was = texture2D(tWas, vec2(0.5)); float g = mix(was.g, sun / 12.0 * uSunUp, uSunEase);
    if (uFresh > 0.5) { gl_FragColor = vec4(want, g, 0.0, want); return; }
    float aim = mix(was.a, want, 1.0 - exp(-uDt * 9.0));   // (what is looked at, held a moment: a blade of grass blown across it is not looked at)
    float w = mix(uTurn.y, uTurn.x, smoothstep(-0.01, 0.01, was.r - aim)), o = was.r - aim, j = was.b + w * o, e = exp(-w * uDt);
    gl_FragColor = vec4(aim + (o + j * uDt) * e, g, (was.b - w * j * uDt) * e, aim); }`;
// How far out of focus a point is, 0 to 1, as in a lens: by the difference between one over its distance and one over that of
// what is looked at. The ground at your feet looked at, the trees go soft; a far tree looked at, all beyond it is sharp with
// it, to the mountains (23 Dec: before, they stayed a blur behind it). What is nearer softens less; the hero hardly at all, wherever
// they look, nor the sky, whose clouds and stars would only look badly drawn; and the edges of the view a touch more.
const COC = `uniform sampler2D tDepth, tEye; uniform vec2 camNF; uniform float aspect, uK, uTall; uniform mat4 projInv, camWorld; uniform vec3 uHero; varying vec2 vUv; ${LIN}
  float coc(vec2 uv) { float d = texture2D(tDepth, uv).x, z = linD(d); vec4 eye = texture2D(tEye, vec2(0.5)); float t = eye.r - 1.0 / max(z, 0.6);
    float far = smoothstep(0.014, 0.15, t) * (d > 0.99999 ? 0.4 : 1.0), near = 0.62 * smoothstep(0.035, 0.34, -t), c = max(far, near);
    { vec2 o = (uv - 0.5) * vec2(aspect, 1.0); o.y -= clamp(o.y, 0.0, ${WAY.up.toFixed(3)}); c *= mix(1.0, mix(0.04, 1.0, smoothstep(0.45, 1.0, length(o * vec2(1.0, 1.7)) / ${WAY.wide.toFixed(3)})), 1.0 - smoothstep(0.012, 0.09, abs(eye.a - eye.r))); }   // (a round-ended band: clear within half its width, soft again by its edge; and only as the eye comes to rest)
    c = max(c, 0.22 * smoothstep(0.42, 1.0, length((uv - 0.5) * vec2(aspect, 1.0))) * step(d, 0.99999));
    if (z < 14.0) { vec4 v = projInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); vec3 P = (camWorld * vec4(v.xyz / v.w, 1.0)).xyz - uHero; c *= mix(0.1, 1.0, smoothstep(0.75, 2.4, length(vec2(length(P.xz), max(P.y - uTall, 0.0))))); }
    return c * uK; }`;
// (at half the resolution: the colour, with how far out of focus it is; then twenty-two looks on a disc, each counting only
// if it is itself blurred that widely, so that what is sharp never smears into what isn't. Bright things, fires and
// fireflies, open into soft round lights: it runs before the bloom, on the light as it is)
const HALF = `uniform sampler2D tIn; uniform vec2 texel; ${COC}
  void main() { vec3 c = vec3(0.0); for (int i = 0; i < 4; i++) c += min(texture2D(tIn, vUv + vec2(i % 2 == 0 ? -0.5 : 0.5, i < 2 ? -0.5 : 0.5) * texel).rgb, 12.0); gl_FragColor = vec4(c * 0.25, coc(vUv)); }`;
const DISC = `uniform sampler2D tIn; uniform float aspect, uR; varying vec2 vUv;
  void main() { vec4 m = texture2D(tIn, vUv); vec3 acc = m.rgb; float tot = 1.0, c = max(m.a, 0.12);
    for (int i = 0; i < 22; i++) { float r = sqrt((float(i) + 0.7) / 22.0), a = float(i) * 2.39996; vec4 q = texture2D(tIn, vUv + vec2(cos(a) / aspect, sin(a)) * r * uR * c); float w = smoothstep(r * c - 0.18, r * c + 0.02, q.a); acc += q.rgb * w; tot += w; }
    gl_FragColor = vec4(acc / tot, m.a); }`;
// (laid over the picture by how blurred each of its own pixels is: a leaf in focus keeps its edge to the pixel)
const LAY = `uniform sampler2D tIn; ${COC} void main() { float c = coc(vUv); if (c < 0.02) discard; gl_FragColor = vec4(texture2D(tIn, vUv).rgb, smoothstep(0.02, 0.3, c)); }`;

export class FocusPass extends Pass {
  constructor(atmo) {
    super(); this.needsSwap = false; const { tDepth, camNF, aspect, projInv, camWorld, texel, sunUV } = atmo;
    this.U = { tDepth, camNF, aspect, projInv, camWorld, sunUV, texel, tEye: EYE_U.tEye, tIn: { value: null }, tWas: { value: null }, uDt: { value: 0.016 }, uFresh: { value: 1 }, uTurn: { value: new THREE.Vector2() }, uSunEase: { value: 1 }, uSunUp: { value: 0 }, uK: { value: 0 }, uR: { value: RADIUS }, uHero: { value: FOCUS.hero }, uTall: { value: 1.8 } };
    const quad = (fragmentShader, o = {}) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: VERT, fragmentShader: lod0(fragmentShader), depthTest: false, depthWrite: false, ...o }));
    this.probe = quad(PROBE); this.half = quad(HALF); this.disc = quad(DISC); this.lay = quad(LAY, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    const rt = (w, h, type = THREE.HalfFloatType) => { const t = new THREE.WebGLRenderTarget(w, h, { type: CAPS.floatTarget ? type : THREE.UnsignedByteType, depthBuffer: false }); t.texture.generateMipmaps = false; return t; };
    this.eye = [rt(1, 1, THREE.FloatType), rt(1, 1, THREE.FloatType)]; for (const e of this.eye) e.texture.minFilter = e.texture.magFilter = THREE.NearestFilter;
    this.a = rt(2, 2); this.b = rt(2, 2); this.i = 0; this.fresh = true; EYE_U.tEye.value = this.eye[0].texture;
  }
  // (before the atmosphere's own picture, which the sun's glare darkens: atmosphere.js calls it once the scene's depth is in)
  look(renderer, sunUp) {
    const { U } = this, dt = Math.min(FOCUS.dt, 0.1), at = FOCUS.still || this.fresh; U.tWas.value = this.eye[this.i].texture; this.i = 1 - this.i;
    U.uFresh.value = at ? 1 : 0; U.uDt.value = dt; U.uTurn.value.set(4.74 / FOCUS.far, 4.74 / FOCUS.near);   // (such a spring is within a twentieth of its rest after 4.74 of its own times)
    U.uSunEase.value = at ? 1 : 1 - Math.exp(-dt * 5); U.uSunUp.value = sunUp; this.fresh = false;
    renderer.setRenderTarget(this.eye[this.i]); this.probe.render(renderer); EYE_U.tEye.value = this.eye[this.i].texture;
  }
  render(renderer, writeBuffer, readBuffer) {
    if (!(FOCUS.k > 0) || FOCUS.hold || !CAPS.floatTarget) return;
    const { U } = this, w = Math.max(1, Math.ceil(readBuffer.width / 2)), h = Math.max(1, Math.ceil(readBuffer.height / 2)); if (this.a.width !== w || this.a.height !== h) { this.a.setSize(w, h); this.b.setSize(w, h); }
    U.uK.value = FOCUS.k; U.uTall.value = FOCUS.tall;
    U.tIn.value = readBuffer.texture; renderer.setRenderTarget(this.a); this.half.render(renderer);
    U.tIn.value = this.a.texture; renderer.setRenderTarget(this.b); this.disc.render(renderer);
    const clear = renderer.autoClear; renderer.autoClear = false; U.tIn.value = this.b.texture; renderer.setRenderTarget(readBuffer); this.lay.render(renderer); renderer.autoClear = clear;
  }
  dispose() { for (const q of [this.probe, this.half, this.disc, this.lay]) { q.material.dispose(); q.dispose(); } for (const t of [...this.eye, this.a, this.b]) t.dispose(); }
}
