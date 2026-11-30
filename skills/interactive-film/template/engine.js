import * as THREE from 'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.182.0/three.module.min.js';
document.documentElement.classList.add('lit');

// ============================================================================
// helpers
// ============================================================================
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const ease = {
  lin: x => x,
  in2: x => x * x, out2: x => 1 - (1 - x) * (1 - x), io2: x => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2,
  in3: x => x * x * x, out3: x => 1 - Math.pow(1 - x, 3), io3: x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2,
  in5: x => x ** 5, out5: x => 1 - Math.pow(1 - x, 5), io5: x => x < .5 ? 16 * x ** 5 : 1 - Math.pow(-2 * x + 2, 5) / 2,
  outExpo: x => x >= 1 ? 1 : 1 - Math.pow(2, -10 * x), inExpo: x => x <= 0 ? 0 : Math.pow(2, 10 * x - 10),
  outBack: x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); },
};
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ============================================================================
// quality
// ============================================================================
const QS = new URLSearchParams(location.search);
const TESTING = !!navigator.webdriver || QS.has('test');
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const Q = {
  mobile: QS.get('q') === 'low' || matchMedia('(pointer: coarse)').matches || Math.max(innerWidth, innerHeight) < 820,
  scale: 1,
};
Q.budget = Q.mobile ? 1.05e6 : 2.9e6;
Q.n = (count, floor = .42) => Math.max(1, Math.round(Q.mobile ? count * floor : count));
const V = { w: innerWidth, h: innerHeight, aspect: innerWidth / innerHeight, rw: 1, rh: 1 };

// ============================================================================
// renderer
// ============================================================================
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: TESTING });
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.autoClear = false;
renderer.info.autoReset = false;
const HDR = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
const RT_TYPE = HDR ? THREE.HalfFloatType : THREE.UnsignedByteType;
const U = { uTime: { value: 0 }, uPx: { value: 500 }, uRes: { value: new THREE.Vector2(1, 1) }, uAspect: { value: 1 } };

const mkRT = (w, h, samples = 0, depth = false) => new THREE.WebGLRenderTarget(w, h, { type: RT_TYPE, depthBuffer: depth, samples, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
let rtA, rtB, rtMix, bloomRTs = [];
const BLOOM_LEVELS = Q.mobile ? 4 : 5;

const fsGeo = new THREE.BufferGeometry();
fsGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
fsGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fsScene = new THREE.Scene();
const fsMesh = new THREE.Mesh(fsGeo); fsMesh.frustumCulled = false; fsScene.add(fsMesh);
const FS_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const fsMat = (frag, uniforms = {}, extra = {}) => new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...extra });
function pass(mat, target) { fsMesh.material = mat; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); }

const GLSL_HASH = `
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
vec3 hash32(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yzz) * p3.zyx); }`;
const GLSL_SNOISE = `
vec3 mod289(vec3 x){ return x - floor(x * (1. / 289.)) * 289.; } vec4 mod289(vec4 x){ return x - floor(x * (1. / 289.)) * 289.; }
vec4 permute(vec4 x){ return mod289(((x * 34.) + 1.) * x); } vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - .85373472095314 * r; }
float snoise(vec3 v){ const vec2 C = vec2(1. / 6., 1. / 3.); const vec4 D = vec4(0., .5, 1., 2.);
  vec3 i = floor(v + dot(v, C.yyy)); vec3 x0 = v - i + dot(i, C.xxx); vec3 g = step(x0.yzx, x0.xyz); vec3 l = 1. - g;
  vec3 i1 = min(g.xyz, l.zxy); vec3 i2 = max(g.xyz, l.zxy); vec3 x1 = x0 - i1 + C.xxx; vec3 x2 = x0 - i2 + C.yyy; vec3 x3 = x0 - D.yyy;
  i = mod289(i); vec4 p = permute(permute(permute(i.z + vec4(0., i1.z, i2.z, 1.)) + i.y + vec4(0., i1.y, i2.y, 1.)) + i.x + vec4(0., i1.x, i2.x, 1.));
  float n_ = .142857142857; vec3 ns = n_ * D.wyz - D.xzx; vec4 j = p - 49. * floor(p * ns.z * ns.z); vec4 x_ = floor(j * ns.z); vec4 y_ = floor(j - 7. * x_);
  vec4 x = x_ * ns.x + ns.yyyy; vec4 y = y_ * ns.x + ns.yyyy; vec4 h = 1. - abs(x) - abs(y); vec4 b0 = vec4(x.xy, y.xy); vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2. + 1.; vec4 s1 = floor(b1) * 2. + 1.; vec4 sh = -step(h, vec4(0.)); vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy; vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x); vec3 p1 = vec3(a0.zw, h.y); vec3 p2 = vec3(a1.xy, h.z); vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3))); p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.); m = m * m;
  return 42. * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3))); }`;

// ---- post materials --------------------------------------------------------
const mixMat = fsMat(`
  uniform sampler2D tA, tB; uniform float uW, uBlurA, uBlurB, uTime, uIrisOn; uniform vec2 uRes, uC; uniform vec3 uIris; varying vec2 vUv;
  ${GLSL_HASH}
  vec3 zoom(sampler2D t, vec2 uv, float k){
    if (k < .001) return min(texture2D(t, uv).rgb, vec3(48.));
    vec2 c = uC; vec3 acc = vec3(0.); float j = hash12(uv * uRes + uTime * 60.);
    for (int i = 0; i < 10; i++){ float f = (float(i) + j) / 10.; acc += min(texture2D(t, c + (uv - c) * (1. - k * f)).rgb, vec3(48.)); }
    return acc / 10.;
  }
  void main(){
    // handoff: the new scene opens out of a point in the old one as a soft growing circle
    float w = uW;
    if (uIrisOn > .5) { float d = length((vUv - uIris.xy) * vec2(uRes.x / uRes.y, 1.)); w = 1. - smoothstep(uIris.z * .72, uIris.z, d); }
    vec3 a = w < .999 ? zoom(tA, vUv, uBlurA) : vec3(0.);
    vec3 b = w > .001 ? zoom(tB, vUv, uBlurB) : vec3(0.);
    gl_FragColor = vec4(mix(a, b, w), 1.);
  }`, { tA: { value: null }, tB: { value: null }, uW: { value: 0 }, uBlurA: { value: 0 }, uBlurB: { value: 0 }, uTime: U.uTime, uRes: U.uRes,
     uC: { value: new THREE.Vector2(.5, .5) }, uIris: { value: new THREE.Vector3(.5, .5, 0) }, uIrisOn: { value: 0 } });

const prefilterMat = fsMat(`
  uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThreshold; varying vec2 vUv;
  vec3 tap(vec2 o){ return min(texture2D(tSrc, vUv + o * uTexel).rgb, vec3(24.)); }
  void main(){
    vec3 c = (tap(vec2(-1., -1.)) + tap(vec2(1., -1.)) + tap(vec2(-1., 1.)) + tap(vec2(1., 1.))) * .25;
    float br = max(c.r, max(c.g, c.b)); float knee = uThreshold * .5 + 1e-4;
    float soft = clamp(br - uThreshold + knee, 0., 2. * knee); soft = soft * soft / (4. * knee);
    float contrib = max(soft, br - uThreshold) / max(br, 1e-4);
    c *= contrib; float l = dot(c, vec3(.2126, .7152, .0722)); c /= 1. + l * .12;
    gl_FragColor = vec4(c, 1.);
  }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 1 } });

const downMat = fsMat(`
  uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
  void main(){ vec3 c = texture2D(tSrc, vUv).rgb * 4.;
    c += texture2D(tSrc, vUv + vec2(-1., -1.) * uTexel).rgb + texture2D(tSrc, vUv + vec2(1., -1.) * uTexel).rgb
       + texture2D(tSrc, vUv + vec2(-1., 1.) * uTexel).rgb + texture2D(tSrc, vUv + vec2(1., 1.) * uTexel).rgb;
    gl_FragColor = vec4(c / 8., 1.); }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });

const upMat = fsMat(`
  uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uGain; varying vec2 vUv;
  void main(){ vec2 t = uTexel;
    vec3 c = texture2D(tSrc, vUv + vec2(-t.x * 2., 0.)).rgb + texture2D(tSrc, vUv + vec2(t.x * 2., 0.)).rgb
       + texture2D(tSrc, vUv + vec2(0., -t.y * 2.)).rgb + texture2D(tSrc, vUv + vec2(0., t.y * 2.)).rgb
       + (texture2D(tSrc, vUv + vec2(-t.x, -t.y)).rgb + texture2D(tSrc, vUv + vec2(t.x, -t.y)).rgb
       + texture2D(tSrc, vUv + vec2(-t.x, t.y)).rgb + texture2D(tSrc, vUv + vec2(t.x, t.y)).rgb) * 2.;
    gl_FragColor = vec4(c / 12. * uGain, 1.); }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uGain: { value: .95 } },
  { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });

const finalMat = fsMat(`
  uniform sampler2D tScene, tBloom; uniform vec2 uRes; uniform float uTime, uBloom, uExposure, uVignette, uGrain, uCA, uEdge, uSat, uFade, uGrainFreeze, uAgX, uContrast;
  uniform vec3 uTint, uFadeColor; varying vec2 vUv;
  ${GLSL_HASH}
  vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
  vec3 agxCurve(vec3 x){ vec3 x2 = x * x; vec3 x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + .4298 * x2 + .1191 * x - .00232; }
  vec3 agx(vec3 c){
    const mat3 inM = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104);
    const mat3 outM = mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116);
    c = inM * c; c = clamp(log2(max(c, 1e-10)), -12.47393, 4.026069); c = (c + 12.47393) / 16.49999; c = agxCurve(c); c = outM * c;
    return pow(max(c, 0.), vec3(2.2)); }
  vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
  void main(){
    vec2 uv = vUv; vec2 d = uv - .5; float r2 = dot(d * vec2(uRes.x / uRes.y, 1.), d * vec2(uRes.x / uRes.y, 1.));
    float ca = uCA * r2 * 1.6; vec2 dir = d * ca;
    vec3 col = vec3(texture2D(tScene, uv - dir).r, texture2D(tScene, uv).g, texture2D(tScene, uv + dir).b);
    if (uEdge > .001) { float e = clamp(r2 * 1.4 - .25, 0., 1.) * uEdge; if (e > .01) { vec2 px = 1.6 * e / uRes;
      vec3 b = texture2D(tScene, uv + vec2(px.x, px.y)).rgb + texture2D(tScene, uv + vec2(-px.x, px.y)).rgb + texture2D(tScene, uv + vec2(px.x, -px.y)).rgb + texture2D(tScene, uv + vec2(-px.x, -px.y)).rgb;
      col = mix(col, b * .25, clamp(e, 0., .85)); } }
    col = min(col, vec3(48.));
    col += texture2D(tBloom, uv).rgb * uBloom;
    col *= uExposure * uTint;
    float vig = smoothstep(1.25, .18, length(d * vec2(1., .92)) * 1.45); col *= mix(1., vig, uVignette);
    col = uAgX > .5 ? agx(col) : aces(col);
    float l = dot(col, vec3(.2126, .7152, .0722)); col = mix(vec3(l), col, uSat);
    col = clamp((col - .5) * uContrast + .5, 0., 1.);
    col = toSRGB(col);
    float tg = uGrainFreeze > .5 ? 0. : floor(uTime * 24.);
    float g = hash12(uv * uRes + tg * 17.13) - .5; float lum = dot(col, vec3(.333));
    col += g * uGrain * (1. - abs(lum - .5) * 1.4) * 1.5;
    col = mix(col, uFadeColor, uFade);
    if (!(col.r > .9985 && col.g > .9985 && col.b > .9985)) { col += (hash12(uv * uRes + fract(uTime) * 91.7) + hash12(uv * uRes * 1.37 + fract(uTime * 1.3) * 53.1) - 1.) / 255.; }
    gl_FragColor = vec4(col, 1.);
  }`, {
  tScene: { value: null }, tBloom: { value: null }, uRes: U.uRes, uTime: U.uTime, uBloom: { value: .5 }, uExposure: { value: 1 }, uVignette: { value: .7 },
  uGrain: { value: .05 }, uCA: { value: .012 }, uEdge: { value: .8 }, uSat: { value: 1 }, uFade: { value: 0 }, uGrainFreeze: { value: 0 }, uAgX: { value: 0 },
  uContrast: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) }, uFadeColor: { value: new THREE.Color(0, 0, 0) },
});

function resize() {
  V.w = innerWidth; V.h = innerHeight; V.aspect = V.w / V.h;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const scale = Math.max(.5, Math.min(dpr, Math.sqrt(Q.budget / (V.w * V.h))) * Q.scale);
  renderer.setPixelRatio(scale); renderer.setSize(V.w, V.h, false);
  const w = Math.max(2, Math.round(V.w * scale)), h = Math.max(2, Math.round(V.h * scale));
  V.rw = w; V.rh = h;
  U.uRes.value.set(w, h); U.uAspect.value = w / h;
  [rtA, rtB, rtMix, ...bloomRTs].forEach(t => t && t.dispose());
  const S = Q.mobile ? 0 : 4;
  rtA = mkRT(w, h, S, true); rtB = mkRT(w, h, S, true); rtMix = mkRT(w, h);
  bloomRTs = []; let bw = w, bh = h;
  for (let i = 0; i < BLOOM_LEVELS; i++) { bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); bloomRTs.push(mkRT(bw, bh)); }
  for (const R of runs) { try { R.inst.resize && R.inst.resize(V); } catch (e) { console.error(e); } }
}

// ============================================================================
// palette, fonts, shared copy
// ============================================================================
// STORY comes from film.json (build.mjs puts it in front of this file). Its palette entries override these.
// Keep the palette tiny: ink, paper, ONE warm accent (the person) and ONE cool accent (the machine). The others
// are quiet helpers for skies and dust; never add a new saturated hue.
const PAL = { ink: 0x07080b, paper: 0xefe6d8, warm: 0xffb45e, cool: 0x8fd0ff, deep: 0x0b1424, dusk: 0x1a1430, ember: 0xff7a3c, steel: 0x9fb0c4 };
for (const [key, hex] of Object.entries(STORY.palette || {})) PAL[key] = typeof hex === 'string' ? parseInt(hex.replace('#', ''), 16) : hex;
const FONT = {
  line: '"Newsreader", "Iowan Old Style", Georgia, serif',
  sans: '"Inter", system-ui, -apple-system, "Segoe UI", sans-serif',          // every small label, in the world or over it
  mono: '"IBM Plex Mono", ui-monospace, "SF Mono", Menlo, monospace',          // only text ON a machine's screen in the scene
};
// Shared copy: every piece of text the story reuses (the question, its words, its tokens, the answer) lives in
// film.json "copy", and scenes read it from the kit (k.QUESTION, k.TOKENS…), so it can never disagree.
const COPY = STORY.copy || {};
// Typographic punctuation for anything shown on screen: curly quotes and apostrophes, a real ellipsis.
const typo = s => s == null ? s : String(s).replace(/(^|[\s(\[{\u2014\u2013-])"/g, '$1\u201c').replace(/"/g, '\u201d')
  .replace(/(^|[\s(\[{\u2014\u2013-])'/g, '$1\u2018').replace(/'/g, '\u2019').replace(/\.\.\./g, '\u2026');
// The corner meter. film.json "clock": { format: 'seconds' | 'year' | 'count', decimals, unit, warmAbove }.
// Past warmAbove the meter turns warm (a year past today gets a "?"). A scene can still pass its own clockFmt.
const CLK = STORY.clock || {};
const clockWarm = v => CLK.warmAbove != null && Math.round(v * 1000) / 1000 > CLK.warmAbove;
const fmtClock = v => CLK.format === 'year' ? `${Math.round(v)}${clockWarm(v) ? '?' : ''}`
  : CLK.format === 'count' ? Math.round(v).toLocaleString('en-US') + (CLK.unit ?? '')
  : v.toFixed(CLK.decimals ?? 3) + (CLK.unit ?? ' s');

// ============================================================================
// the kit
// ============================================================================
const _c = new THREE.Color();
const kit = {
  THREE, Q, U, V, PAL, FONT, CALM, TESTING,
  clamp, lerp, seg, smooth, ease, rng,
  ...COPY, typo,
  shared: {},
  glsl: { hash: GLSL_HASH, snoise: GLSL_SNOISE },
  // hex (sRGB) -> [r,g,b] linear, times gain. For k.points colours and shader uniforms.
  rgb(hex, gain = 1) { _c.setHex(hex); return [_c.r * gain, _c.g * gain, _c.b * gain]; },
  // hex (sRGB) -> THREE.Color in linear space, times gain (values above 1 bloom).
  col(hex, gain = 1) { return new THREE.Color().setHex(hex).multiplyScalar(gain); },
  // widen a vertical fov (degrees) when the screen is narrower than refAspect, so the stage still fits.
  fitFov(fov, aspect, refAspect = 1) { if (aspect >= refAspect) return fov; return 2 * Math.atan(Math.tan(fov * Math.PI / 360) * refAspect / aspect) * 180 / Math.PI; },
};

// ---- k.points ---------------------------------------------------------------
// k.points(n, { size=.1, color=[1,1,1,1], additive=true, twinkle=0, drift=0, depthTest=false, renderOrder=0 })
// Soft glowing points in one draw call. Edit p.pos (xyz), p.size (world diameter), p.color (rgba, rgb may exceed 1), then p.commit().
// p.setCount(n) limits how many draw. p.uniforms.uOpacity / uSizeMul scale everything.
// ============================================================================
// 3D models: open models or Blender-made ones (models.json), packed into the page by build.mjs as MODELS.
// loadModels() runs once in boot, before any scene builds. Scenes then call k.model(id, options).
// ============================================================================
const ADDONS = `https://cdn.jsdelivr.net/npm/three@0.${THREE.REVISION}.0/examples/jsm/`;
const LOADED = {};
let ENV = null, cloneSkinned = null;
async function loadModels() {
  const ids = Object.keys(MODELS); if (!ids.length) return;
  const [{ GLTFLoader }, { RoomEnvironment }, SU] = await Promise.all([
    import(ADDONS + 'loaders/GLTFLoader.js'), import(ADDONS + 'environments/RoomEnvironment.js'), import(ADDONS + 'utils/SkeletonUtils.js')]);
  cloneSkinned = SU.clone;
  const loader = new GLTFLoader();
  for (const id of ids) {
    const bin = atob(MODELS[id].b64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const g = await loader.parseAsync(bytes.buffer, '');
    LOADED[id] = { scene: g.scene, animations: g.animations, entry: MODELS[id] };
  }
  // soft studio light for the realistic look: an environment map, so real materials read without a lighting rig
  const pm = new THREE.PMREMGenerator(renderer); ENV = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose();
}
// k.model(id, { look, height, color, gain, env, edgeAngle, shadows, parts: { <material name>: { look, color, gain, hide } } })
//   look 'real'  - the model's own materials and textures, lit by a soft studio environment (env, default .5).
//                  The default for models fetched with --look real. Add your scene's lights for direction.
//   look 'tone'  - one plain material in the film's palette (color, default PAL.steel), so it sits with code-drawn objects.
//   look 'glow'  - the machine look: a near-black body with glowing edges (color, default PAL.cool; gain above 1 blooms).
//   parts        - per material name (node scripts/models.mjs prints them): a different look or colour, a glow (gain), or hide.
// Returns a Group with .part(name) -> that part's materials, and .pose(clip, t) for a rigged model (a pure function of t).
kit.model = function (id, o = {}) {
  const src = LOADED[id];
  if (!src) throw new Error(`No model "${id}". Add it with: node scripts/models.mjs get <source:id> --as ${id}`);
  const root = src.animations.length ? cloneSkinned(src.scene) : src.scene.clone(true);
  const baseLook = o.look ?? (src.entry.look === 'real' ? 'real' : 'tone');
  const made = {}, byName = {};
  const edgeMat = (color, gain) => new THREE.LineBasicMaterial({ color: kit.col(color, gain), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const meshes = []; root.traverse(m => { if (m.isMesh) meshes.push(m); });
  for (const m of meshes) {
    const name = m.material?.name || 'default', p = o.parts?.[name] ?? {}, look = p.look ?? baseLook;
    if (p.hide) { m.visible = false; continue; }
    let mat;
    if (look === 'real') {
      mat = m.material.clone();
      if ('envMap' in mat) { mat.envMap = ENV; mat.envMapIntensity = o.env ?? .5; }
      if (p.gain && 'emissive' in mat) { mat.emissive = kit.col(p.color ?? PAL.warm); mat.emissiveIntensity = p.gain; }
    } else if (look === 'glow') {
      mat = new THREE.MeshBasicMaterial({ color: kit.col(PAL.ink), transparent: true, opacity: .9 });
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, o.edgeAngle ?? 28), edgeMat(p.color ?? o.color ?? PAL.cool, p.gain ?? o.gain ?? 2.2));
      m.add(edges);
    } else {
      mat = new THREE.MeshStandardMaterial({ color: kit.col(p.color ?? o.color ?? PAL.steel), roughness: .62, metalness: .08, envMap: ENV, envMapIntensity: .5 });
      if (p.gain) { mat.emissive = kit.col(p.color ?? PAL.warm); mat.emissiveIntensity = p.gain; }
    }
    m.material = mat; (byName[name] ??= []).push(mat);
    m.castShadow = m.receiveShadow = o.shadows ?? true;
  }
  if (o.height && src.entry.size?.height) root.scale.setScalar(o.height / src.entry.size.height);
  let mixer = null, action = null;
  function pose(clipName, time) {
    const clip = THREE.AnimationClip.findByName(src.animations, clipName);
    if (!clip) throw new Error(`Model "${id}" has no clip "${clipName}" (has: ${src.animations.map(a => a.name).join(', ') || 'none'})`);
    mixer ??= new THREE.AnimationMixer(root);
    if (action?.getClip() !== clip) { mixer.stopAllAction(); action = mixer.clipAction(clip); action.play(); }
    mixer.setTime(time);
  }
  return Object.assign(root, { part: name => byName[name] ?? [], pose, credit: src.entry });
};

kit.points = function (n, o = {}) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), size = new Float32Array(n), color = new Float32Array(n * 4), seed = new Float32Array(n);
  const s0 = o.size ?? .1, c0 = o.color ?? [1, 1, 1, 1], r = rng(o.seed ?? 7);
  for (let i = 0; i < n; i++) { size[i] = s0; color.set([c0[0], c0[1], c0[2], c0[3] ?? 1], i * 4); seed[i] = r(); }
  const aPos = new THREE.BufferAttribute(pos, 3), aSize = new THREE.BufferAttribute(size, 1), aCol = new THREE.BufferAttribute(color, 4);
  geo.setAttribute('position', aPos); geo.setAttribute('size', aSize); geo.setAttribute('color', aCol); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const uniforms = { uTime: U.uTime, uPx: U.uPx, uTwinkle: { value: o.twinkle ?? 0 }, uDrift: { value: o.drift ?? 0 }, uSizeMul: { value: 1 }, uOpacity: { value: 1 } };
  const additive = o.additive !== false;
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthTest: !!o.depthTest, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute float size; attribute vec4 color; attribute float seed;
      uniform float uTime, uPx, uTwinkle, uDrift, uSizeMul, uOpacity; varying vec4 vColor;
      void main(){ vec3 p = position;
        if (uDrift > 0.) p += uDrift * vec3(sin(uTime * .13 + seed * 17.), sin(uTime * .11 + seed * 29.), sin(uTime * .09 + seed * 41.));
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        float tw = 1. + uTwinkle * sin(uTime * (1.3 + fract(seed * 7.) * 2.) + seed * 6.283);
        float ps = size * uSizeMul * tw * uPx / max(-mv.z, 1e-3);
        vColor = color; vColor.a *= uOpacity * clamp(ps / 1.5, 0., 1.);
        gl_PointSize = clamp(ps, 1.5, 256.); gl_Position = projectionMatrix * mv;
        if (mv.z > -.01) vColor.a = 0.; }`,
    fragmentShader: `varying vec4 vColor;
      void main(){ vec2 d = gl_PointCoord * 2. - 1.; float r2 = dot(d, d); if (r2 > 1. || vColor.a <= 0.) discard;
        float a = (exp(-r2 * 4.) - .0183) / .9817; float core = exp(-r2 * 16.);
        float k = (a * .75 + core * .5) * vColor.a; gl_FragColor = vec4(vColor.rgb * k, ${additive ? '0.' : 'a * vColor.a'}); }`,
  });
  const object = new THREE.Points(geo, mat); object.frustumCulled = false; object.renderOrder = o.renderOrder ?? 0;
  return {
    object, pos, size, color, seed, n, material: mat, uniforms, geometry: geo,
    commit() { aPos.needsUpdate = true; aSize.needsUpdate = true; aCol.needsUpdate = true; },
    setCount(c) { geo.setDrawRange(0, c); },
  };
};

// ---- k.dust ---------------------------------------------------------------
// k.dust({ n=500, radius=20, center=[0,0,0], size=.035, color=PAL.steel, alpha=.25, drift=.35, twinkle=.3, height }) -> points
// Faint drifting motes for depth. Add dust.object to the scene.
kit.dust = function (o = {}) {
  const n = Q.n(o.n ?? 500), R = o.radius ?? 20, c = o.center ?? [0, 0, 0], r = rng(o.seed ?? 99);
  const p = kit.points(n, { size: o.size ?? .035, twinkle: o.twinkle ?? .3, drift: o.drift ?? .35, seed: o.seed ?? 99 });
  const col = kit.rgb(o.color ?? PAL.steel), hgt = o.height ?? R;
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * R;
    p.pos.set([c[0] + Math.cos(a) * rr, c[1] + (r() - .5) * 2 * hgt, c[2] + Math.sin(a) * rr], i * 3);
    p.size[i] = (o.size ?? .035) * (.5 + r());
    p.color.set([col[0], col[1], col[2], (o.alpha ?? .25) * (.3 + r() * .7)], i * 4);
  }
  p.commit(); return p;
};

// ---- k.sky ----------------------------------------------------------------
// k.sky({ top, bottom, horizon, horizonPower=6, glow, glowDir=[0,.2,-1], glowPower=8, gain=1 }) -> mesh (hex colours)
// A gradient dome drawn behind everything (never a flat black frame). mesh.material.uniforms: uTop, uBottom, uHorizon, uGlow (Color), uGlowDir, uGain.
kit.sky = function (o = {}) {
  const uniforms = {
    uTop: { value: kit.col(o.top ?? 0x0a1020) }, uBottom: { value: kit.col(o.bottom ?? 0x030406) }, uHorizon: { value: kit.col(o.horizon ?? 0x1a2238) },
    uGlow: { value: kit.col(o.glow ?? 0x000000) }, uGlowDir: { value: new THREE.Vector3(...(o.glowDir ?? [0, .2, -1])).normalize() },
    uHP: { value: o.horizonPower ?? 6 }, uGP: { value: o.glowPower ?? 8 }, uGain: { value: o.gain ?? 1 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false, side: THREE.BackSide,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * vec4((viewMatrix * vec4(position, 0.)).xyz, 1.); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 uTop, uBottom, uHorizon, uGlow, uGlowDir; uniform float uHP, uGP, uGain; varying vec3 vDir;
      void main(){ vec3 d = normalize(vDir); float y = d.y;
        vec3 c = mix(uBottom, uTop, smoothstep(-.35, .9, y));
        c += uHorizon * exp(-abs(y) * uHP);
        c += uGlow * pow(max(dot(d, uGlowDir), 0.), uGP);
        gl_FragColor = vec4(c * uGain, 1.); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), mat); m.frustumCulled = false; m.renderOrder = -100; return m;
};

// ---- k.thread -----------------------------------------------------------------
// k.thread(curveOrPoints, { radius=.02, segments=200, color=PAL.cool, intensity=2, headColor=PAL.warm, headGain=0, headWidth=.04, closed=false })
// A glowing tube along a curve (THREE.Curve or array of Vector3). uniforms: uHead (0..1 pulse position), uHeadGain, uDraw (0..1 draw-on), uOpacity, uIntensity, uColor.
kit.thread = function (src, o = {}) {
  const curve = Array.isArray(src) ? new THREE.CatmullRomCurve3(src, !!o.closed) : src;
  const geo = new THREE.TubeGeometry(curve, o.segments ?? 200, o.radius ?? .02, o.radial ?? 8, !!o.closed);
  const uniforms = {
    uColor: { value: kit.col(o.color ?? PAL.cool) }, uHeadColor: { value: kit.col(o.headColor ?? PAL.warm) }, uIntensity: { value: o.intensity ?? 2 },
    uHead: { value: -1 }, uHeadWidth: { value: o.headWidth ?? .04 }, uHeadGain: { value: o.headGain ?? 0 }, uDraw: { value: 1 }, uOpacity: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: !!o.depthTest, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: `varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor, uHeadColor; uniform float uIntensity, uHead, uHeadWidth, uHeadGain, uDraw, uOpacity; varying vec2 vUv; varying vec3 vN, vV;
      void main(){ if (vUv.x > uDraw) discard; float rim = abs(dot(normalize(vN), normalize(vV))); float core = pow(rim, 1.6);
        float hd = (vUv.x - uHead) / uHeadWidth; float head = exp(-hd * hd);
        vec3 c = uColor * uIntensity * core + uHeadColor * uHeadGain * head * core;
        gl_FragColor = vec4(c * uOpacity, 0.); }`,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = o.renderOrder ?? 2;
  return { mesh, uniforms, curve, material: mat };
};

// ---- text ---------------------------------------------------------------------
const textKit = {
  // k.text.canvas(w, h) -> { canvas, ctx }
  canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return { canvas: c, ctx: c.getContext('2d') }; },
  // k.text.texture(canvas, { srgb=true, mipmaps=true }) -> CanvasTexture
  texture(c, o = {}) {
    const t = new THREE.CanvasTexture(c); t.colorSpace = o.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    t.anisotropy = 4; t.generateMipmaps = o.mipmaps !== false; t.minFilter = o.mipmaps === false ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; return t;
  },
};
// k.text.mesh(str, { height=1, font=FONT.line, weight=400, italic=false, color=PAL.paper, gain=1, align='center', additive=false, px=96, letterSpacing=0 })
// A text plane drawn from a 2D canvas. height = world height of one line. '\n' makes lines. mesh.setText(str), mesh.setOpacity(a), mesh.setColor(hex, gain).
textKit.mesh = function (str, o = {}) {
  const px = o.px ?? (Q.mobile ? 72 : 96), lineH = px * 1.28, pad = Math.ceil(px * .3);
  const font = `${o.italic ? 'italic ' : ''}${o.weight ?? 400} ${px}px ${o.font ?? FONT.line}`;
  const { canvas: c, ctx } = textKit.canvas(4, 4);
  const tex = textKit.texture(c);
  const uniforms = { map: { value: tex }, uColor: { value: kit.col(o.color ?? PAL.paper, o.gain ?? 1) }, uOpacity: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: o.depthTest ?? true, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: o.additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv;
      void main(){ float a = texture2D(map, vUv).a * uOpacity; if (a < .002) discard; gl_FragColor = vec4(uColor * a, ${o.additive ? '0.' : 'a'}); }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); mesh.renderOrder = o.renderOrder ?? 5;
  let last = null;
  mesh.setText = (s) => {
    s = String(s); if (s === last) return; last = s;
    const lines = s.split('\n'); ctx.font = font;
    if (o.letterSpacing) ctx.letterSpacing = o.letterSpacing + 'px';
    const w = Math.max(4, Math.ceil(Math.max(...lines.map(l => ctx.measureText(l).width)) + pad * 2)), h = Math.ceil(lineH * lines.length + pad * 2);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; tex.dispose(); }
    ctx.clearRect(0, 0, w, h); ctx.font = font; if (o.letterSpacing) ctx.letterSpacing = o.letterSpacing + 'px';
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
    const al = o.align ?? 'center'; ctx.textAlign = al;
    const x = al === 'left' ? pad : al === 'right' ? w - pad : w / 2;
    lines.forEach((l, i) => ctx.fillText(l, x, pad + lineH * (i + .5)));
    tex.needsUpdate = true;
    const H = (o.height ?? 1) * (h / lineH), W = H * w / h;
    mesh.geometry.dispose(); mesh.geometry = new THREE.PlaneGeometry(W, H);
    if (al === 'left') mesh.geometry.translate(W / 2 - (o.height ?? 1) * pad / lineH, 0, 0);
    if (al === 'right') mesh.geometry.translate(-W / 2 + (o.height ?? 1) * pad / lineH, 0, 0);
    mesh.userData.width = W; mesh.userData.height = H;
  };
  mesh.setOpacity = a => { uniforms.uOpacity.value = a; mesh.visible = a > .002; };
  mesh.setColor = (hex, gain = 1) => { uniforms.uColor.value.setHex(hex).multiplyScalar(gain); };
  mesh.setText(str);
  return mesh;
};
// k.text.labels(words, { px=64, font=FONT.sans, weight=500, additive=false, depthTest=false })
// Many camera-facing words in one draw call. L.pos (xyz per word), L.height (world height per word), L.color (rgba per word; rgb may exceed 1),
// L.aspect[i] (width/height of word i), then L.commit(). L.mesh goes in the scene.
textKit.labels = function (words, o = {}) {
  const px = o.px ?? 64, font = `${o.weight ?? 500} ${px}px ${o.font ?? FONT.sans}`, rowH = Math.ceil(px * 1.35), pad = Math.ceil(px * .2);
  const meas = textKit.canvas(4, 4).ctx; meas.font = font;
  const widths = words.map(w => Math.ceil(meas.measureText(w).width) + pad * 2);
  const W = 2048; let x = 0, y = 0; const rects = [];
  for (const w of widths) { if (x + w > W) { x = 0; y += rowH; } rects.push([x, y, w, rowH]); x += w; }
  const H = Math.min(8192, THREE.MathUtils.ceilPowerOfTwo(y + rowH));
  const { canvas: c, ctx } = textKit.canvas(W, H);
  ctx.font = font; ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  words.forEach((w, i) => { const r = rects[i]; ctx.fillText(w, r[0] + r[2] / 2, r[1] + r[3] / 2); });
  const tex = textKit.texture(c, { srgb: false });
  const n = words.length, base = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry(); geo.index = base.index; geo.setAttribute('position', base.attributes.position); geo.setAttribute('uv', base.attributes.uv);
  const pos = new Float32Array(n * 3), height = new Float32Array(n).fill(.3), color = new Float32Array(n * 4).fill(1), sizeA = new Float32Array(n * 2), uvA = new Float32Array(n * 4);
  const aspect = rects.map(r => r[2] / r[3]);
  rects.forEach((r, i) => uvA.set([r[0] / W, 1 - (r[1] + r[3]) / H, r[2] / W, r[3] / H], i * 4));
  const aPos = new THREE.InstancedBufferAttribute(pos, 3), aSize = new THREE.InstancedBufferAttribute(sizeA, 2), aCol = new THREE.InstancedBufferAttribute(color, 4);
  geo.setAttribute('iPos', aPos); geo.setAttribute('iSize', aSize); geo.setAttribute('iUv', new THREE.InstancedBufferAttribute(uvA, 4)); geo.setAttribute('iColor', aCol);
  geo.instanceCount = n;
  const additive = !!o.additive;
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, uOpacity: { value: 1 } }, transparent: true, depthWrite: false, depthTest: !!o.depthTest,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec3 iPos; attribute vec2 iSize; attribute vec4 iUv; attribute vec4 iColor; varying vec2 vUv; varying vec4 vColor;
      void main(){ vec4 mv = modelViewMatrix * vec4(iPos, 1.); mv.xy += position.xy * iSize; gl_Position = projectionMatrix * mv; vUv = iUv.xy + uv * iUv.zw; vColor = iColor; if (iColor.a <= 0.) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: `uniform sampler2D map; uniform float uOpacity; varying vec2 vUv; varying vec4 vColor;
      void main(){ float a = texture2D(map, vUv).a * vColor.a * uOpacity; if (a < .003) discard; gl_FragColor = vec4(vColor.rgb * a, ${additive ? '0.' : 'a'}); }`,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = o.renderOrder ?? 6;
  const L = {
    mesh, n, pos, height, color, aspect, words, material: mat,
    commit() { for (let i = 0; i < n; i++) { sizeA[i * 2] = height[i] * aspect[i]; sizeA[i * 2 + 1] = height[i]; } aPos.needsUpdate = true; aSize.needsUpdate = true; aCol.needsUpdate = true; },
  };
  L.commit(); return L;
};
// k.text.glyphAtlas(chars, { px=48, font=FONT.mono }) -> { texture, cols, rows, index(ch) -> cell number, cellAspect }
textKit.glyphAtlas = function (chars, o = {}) {
  const px = o.px ?? 48, cols = 16, rows = Math.ceil(chars.length / cols), cw = Math.ceil(px * .7), ch = Math.ceil(px * 1.2);
  const { canvas: c, ctx } = textKit.canvas(cols * cw, rows * ch);
  ctx.font = `${o.weight ?? 400} ${px}px ${o.font ?? FONT.mono}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  [...chars].forEach((g, i) => ctx.fillText(g, (i % cols + .5) * cw, (Math.floor(i / cols) + .5) * ch));
  const texture = textKit.texture(c, { srgb: false });
  return { texture, cols, rows, cellAspect: cw / ch, index: g => Math.max(0, chars.indexOf(g)) };
};
kit.text = textKit;

// ---- ui, ray ------------------------------------------------------------------
const $ = id => document.getElementById(id);
let buildingId = null;
const _proj = new THREE.Vector3();
const raycaster = new THREE.Raycaster();
kit.ui = {
  // k.ui.panel(html) -> div. A full-screen layer for this scene's own DOM controls; shown only while the scene is on screen.
  panel(html = '') { const d = document.createElement('div'); d.className = 'panel'; d.innerHTML = html; d.dataset.scene = buildingId; $('layer').appendChild(d); return d; },
  // k.ui.interacted(): tell the director the viewer played with the scene.
  interacted() { D.interacted = true; },
  // k.ui.project(vec3, camera) -> { x, y, visible } in CSS pixels.
  project(v, cam) { _proj.copy(v).project(cam); return { x: (_proj.x * .5 + .5) * V.w, y: (-_proj.y * .5 + .5) * V.h, visible: _proj.z < 1 && _proj.z > -1 }; },
  // k.ui.handoff(vec3, camera) -> [x, y] in 0..1 screen space (y down), for s.handoff. Safe to call inside
  // camera(): it brings the camera's matrices up to date first.
  handoff(v, cam) { cam.updateMatrixWorld(); cam.updateProjectionMatrix(); _proj.copy(v).project(cam); return [_proj.x * .5 + .5, -_proj.y * .5 + .5]; },
};
// k.ray(e) -> THREE.Raycaster set from the event the director passed to pointer(e).
kit.ray = e => { raycaster.setFromCamera({ x: e.nx, y: e.ny }, e.camera); return raycaster; };

// ============================================================================
// audio: a generative score, nothing loaded
// ============================================================================
const AU = (() => {
  let ctx = null, master, comp, rev, bedBus, fxBus, noise, bed = null, curId = null, muted = false, wanted = false;
  const intensityFns = new Set(); let intensity = 0;
  const N = { D2: 73.42, A2: 110, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196, A3: 220, Bb3: 233.08, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, C5: 523.25, D5: 587.33, F5: 698.46, A5: 880 };
  const SCALE = [N.D3, N.E3, N.F3, N.G3, N.A3, N.C4, N.D4, N.E4, N.F4, N.G4, N.A4, N.C5, N.D5];
  function init() {
    if (ctx) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = .85;
      comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
      master.connect(comp); comp.connect(ctx.destination);
      const len = Math.floor(ctx.sampleRate * 3.4), ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { lp = lp * .6 + (Math.random() * 2 - 1) * .4; d[i] = lp * Math.pow(1 - i / len, 2.6); } }
      rev = ctx.createConvolver(); rev.buffer = ir; const wet = ctx.createGain(); wet.gain.value = .55; rev.connect(wet); wet.connect(master);
      bedBus = ctx.createGain(); bedBus.connect(master); fxBus = ctx.createGain(); fxBus.gain.value = .9; fxBus.connect(master);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      ctx.onstatechange = () => { if (ctx.state === 'running' && !bed && curId != null && !muted) startBed(curId); updateBtn(); };
      document.addEventListener('visibilitychange', () => { try { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (wanted && !muted) ctx.resume(); } catch (e) { } });
    } catch (e) { ctx = null; }
  }
  const running = () => !!ctx && ctx.state === 'running' && !muted;
  const now = () => ctx.currentTime;
  function env(g, gain, attack, dur, when) { g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(gain, when + attack); g.gain.exponentialRampToValueAtTime(.0001, when + attack + dur); }
  function out(node, pan = 0, revAmt = .3, bus = fxBus) {
    let n = node; if (pan) { const p = ctx.createStereoPanner(); p.pan.value = pan; n.connect(p); n = p; }
    n.connect(bus); if (revAmt > 0) { const s = ctx.createGain(); s.gain.value = revAmt; n.connect(s); s.connect(rev); }
  }
  function blip(type, f, gain, dur, o = {}) {
    const w = now() + (o.when ?? 0), osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(f, w); if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, w + (o.sweep ?? dur));
    env(g, gain, o.attack ?? .005, dur, w); osc.connect(g); out(g, o.pan, o.rev ?? .3, o.bus); osc.start(w); osc.stop(w + dur + .1);
  }
  function burst(ft, f, q, gain, dur, o = {}) {
    const w = now() + (o.when ?? 0), src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noise; src.loop = true; fl.type = ft; fl.frequency.setValueAtTime(f, w); fl.Q.value = q; if (o.f2) fl.frequency.exponentialRampToValueAtTime(o.f2, w + (o.sweep ?? dur));
    env(g, gain, o.attack ?? .005, dur, w); src.connect(fl); fl.connect(g); out(g, o.pan, o.rev ?? .3, o.bus); src.start(w, Math.random() * 1.5); src.stop(w + dur + .1);
  }
  // ---- one-shots, named by meaning ----
  const FX = {
    key: o => { burst('bandpass', 2400 + Math.random() * 1500, 4, .12, .035, { rev: .1 }); blip('square', 180 + Math.random() * 40, .02, .03, { rev: .05 }); },
    send: o => { blip('sine', 520, .12, .5, { f2: 1250, sweep: .35 }); burst('highpass', 3000, 1, .05, .4, { f2: 8000 }); },
    ping: o => blip('sine', o.f ?? N.A5, o.gain ?? .14, 1.2, { rev: .5, pan: o.pan }),
    tick: o => blip('triangle', o.f ?? 1800, o.gain ?? .06, .04, { rev: .1, pan: o.pan }),
    relay: o => { burst('bandpass', 1200 + Math.random() * 800, 6, .14, .03, { rev: .15, pan: (Math.random() - .5) * .8 }); },
    thunk: o => { blip('sine', 90, .3, .12, { f2: 50 }); burst('bandpass', 700, 2, .12, .06); },
    whoosh: o => burst('bandpass', 400, .8, o.gain ?? .14, 1.1, { f2: 2400, sweep: .9, attack: .45, rev: .4 }),
    rewind: o => { burst('bandpass', 3000, 1.2, .16, 2.6, { f2: 200, sweep: 2.4, attack: .4, rev: .5 }); blip('sawtooth', 880, .03, 2.4, { f2: 60, sweep: 2.3, attack: .3 }); },
    bell: o => { const f = o.f ?? N.D5;[1, 2.76, 5.4, 8.93].forEach((m, i) => blip('sine', f * m, (o.gain ?? .12) / (i + 1), 2.6 / (i * .6 + 1), { rev: .6 })); },
    shimmer: o => { [0, 2, 4, 7, 9].forEach((d, i) => blip('sine', SCALE[(d + 5) % SCALE.length] * 2, .035, 1.6, { when: i * .07, rev: .7, pan: (i - 2) * .3 })); },
    click: o => burst('bandpass', 3200, 3, .1, .02, { rev: .05 }),
    drop: o => { blip('sine', 220, .2, .6, { f2: 55, sweep: .5 }); burst('lowpass', 300, 1, .12, .5); },
    chime: o => blip('sine', SCALE[clamp(o.i ?? 5, 0, SCALE.length - 1) | 0] * (o.oct ?? 2), o.gain ?? .08, 1.4, { rev: .6, pan: o.pan }),
    pluck: o => blip('triangle', o.f ?? SCALE[(Math.random() * SCALE.length) | 0] * 2, .08, .5, { rev: .4, pan: o.pan }),
    exhale: o => burst('lowpass', 900, .7, .1, 2.2, { f2: 200, attack: .7, rev: .5 }),
    pop: o => blip('sine', 600, .12, .12, { f2: 1200, sweep: .05 }),
    on: o => { blip('sine', 60, .2, 1.5, { f2: 120, attack: .3 }); burst('bandpass', 2000, 2, .05, 1.2, { attack: .4 }); },
    boot: o => { blip('square', N.D5, .04, .12, { rev: .2 }); blip('square', N.A5, .04, .2, { when: .13, rev: .3 }); },
  };
  function fx(name, o = {}) { if (!running() || !FX[name]) return; try { FX[name](o); } catch (e) { } }

  // ---- beds ----
  function makeBed(id) {
    const g = ctx.createGain(); g.gain.value = 0; g.connect(bedBus);
    const send = ctx.createGain(); send.gain.value = .35; g.connect(send); send.connect(rev);
    const nodes = [], timers = []; let alive = true;
    const B = {
      g,
      tone(type, f, gain, o = {}) { const osc = ctx.createOscillator(), a = ctx.createGain(); osc.type = type; osc.frequency.value = f; if (o.detune) osc.detune.value = o.detune; a.gain.value = gain;
        let n = a; if (o.lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.lp; a.connect(fl); n = fl; B.lastFilter = fl; }
        if (o.pan) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; n.connect(p); n = p; }
        osc.connect(a); n.connect(g); osc.start(); nodes.push(osc); B.lastGain = a; B.lastOsc = osc; return a; },
      nz(ft, f, q, gain, o = {}) { const src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), a = ctx.createGain(); src.buffer = noise; src.loop = true; fl.type = ft; fl.frequency.value = f; fl.Q.value = q; a.gain.value = gain;
        src.connect(fl); fl.connect(a); a.connect(g); src.start(0, Math.random() * 1.8); nodes.push(src); B.lastFilter = fl; return { gain: a, filter: fl }; },
      lfo(rate, depth, param, type = 'sine') { const o = ctx.createOscillator(), a = ctx.createGain(); o.type = type; o.frequency.value = rate; a.gain.value = depth; o.connect(a); a.connect(param); o.start(); nodes.push(o); },
      pad(freqs, gain, cutoff = 900, o = {}) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = cutoff; fl.Q.value = .4; const a = ctx.createGain(); a.gain.value = gain; fl.connect(a); a.connect(g);
        freqs.forEach((f, i) => [-7, 7].forEach(dt => { const osc = ctx.createOscillator(); osc.type = o.type ?? 'sawtooth'; osc.frequency.value = f; osc.detune.value = dt + (i * 3 % 5); const og = ctx.createGain(); og.gain.value = 1 / (freqs.length * 2); osc.connect(og); og.connect(fl); osc.start(); nodes.push(osc); }));
        B.lfo(o.rate ?? .07, cutoff * .35, fl.frequency); return { gain: a, filter: fl }; },
      every(fn, min, max) { const go = () => { if (!alive) return; const m = typeof min === 'function' ? min() : min; const M = typeof max === 'function' ? max() : max; timers.push(setTimeout(() => { if (!alive) return; if (!document.hidden && running()) { try { fn(); } catch (e) { } } go(); }, m + Math.random() * (M - m))); }; go(); },
      onIntensity(f) { intensityFns.add(f); f(intensity); B._if = f; },
      stop(fade = 1.4) { alive = false; timers.forEach(clearTimeout); if (B._if) intensityFns.delete(B._if);
        const w = now(); g.gain.cancelScheduledValues(w); g.gain.setValueAtTime(g.gain.value, w); g.gain.linearRampToValueAtTime(0, w + fade);
        setTimeout(() => { nodes.forEach(n => { try { n.stop(); } catch (e) { } }); try { g.disconnect(); } catch (e) { } }, fade * 1000 + 200); },
    };
    const def = BEDS[id]; if (def) { try { def(B); } catch (e) { console.warn('bed', id, e); } }
    const w = now(); g.gain.setValueAtTime(0, w); g.gain.linearRampToValueAtTime(1, w + (id === 1 ? 2.5 : 1.4));
    return B;
  }
  const relays = B => B.every(() => FX.relay(), 60, 260);
  const BEDS = {
    1: B => { B.tone('sine', N.D2, .16); B.tone('sine', N.D3 * 1.004, .05); B.nz('lowpass', 500, .5, .05); const a = B.tone('sine', N.A3, .02); B.lfo(.11, .015, a.gain); },
    2: B => { B.tone('sine', 60, .07); B.tone('sine', 120, .035); B.nz('bandpass', 3200, 1.2, .025); B.tone('sine', N.D2, .1); relays(B); },
    3: B => { B.tone('sine', N.D2, .1); B.pad([N.D3, N.A3], .05, 500); B.nz('lowpass', 700, .6, .04);
      B.every(() => { for (let i = 0; i < 6; i++) setTimeout(() => FX.thunk(), i * 140); }, 1600, 2600); },
    4: B => { B.nz('lowpass', 800, .5, .1); const t = B.nz('bandpass', 400, 3, .03); B.lfo(.25, 250, t.filter.frequency); B.pad([N.D3, N.F3, N.A3], .045, 600);
      B.every(() => { const n = 3 + (Math.random() * 7 | 0); for (let i = 0; i < n; i++) setTimeout(() => FX.click(), i * 70); }, 900, 2200); },
    5: B => { B.tone('sine', N.D2, .08); B.pad([N.D3, N.A3], .035, 700, { type: 'triangle' }); let i = 0; const arp = [N.D4, N.F4, N.A4, N.D5, N.A4, N.F4];
      B.every(() => { blip('square', arp[i++ % arp.length], .022, .14, { rev: .35, bus: B.g }); }, 210, 230); },
    6: B => { B.pad([N.D3, N.F3 * 1.0595, N.A3, N.D4], .07, 1100, { rate: .05 }); B.tone('sine', N.D2, .08); B.every(() => FX.pluck({ pan: (Math.random() - .5) }), 1400, 3200); },
    7: B => { B.pad([N.F3, N.A3, N.C4, N.F4], .06, 1300); B.tone('sine', N.F3 / 2, .08); B.every(() => FX.chime({ i: 2 + (Math.random() * 9 | 0), pan: (Math.random() - .5) * 1.4, gain: .05 }), 500, 1500); },
    8: B => { B.pad([N.D3, N.F3, N.A3, N.C4], .06, 800); B.tone('sine', N.D2, .09); B.every(() => FX.chime({ i: Math.random() * 12 | 0, gain: .045, pan: (Math.random() - .5) }), 900, 2400); },
    9: B => { B.nz('lowpass', 800, .5, .08); B.tone('sine', 100, .05); B.tone('sine', 120, .03); B.nz('highpass', 5000, .5, .015); B.pad([N.D3, N.F3, N.A3], .05, 600);
      B.every(() => FX.click(), 400, 1600); },
    10: B => { const p = B.pad([N.D3, N.A3, N.D4], .05, 500); B.tone('sine', N.D2, .08); B.onIntensity(x => { try { p.filter.frequency.setTargetAtTime(500 + x * 2200, now(), .2); } catch (e) { } });
      B.every(() => FX.tick({ gain: .04 }), () => 520 - intensity * 380, () => 560 - intensity * 380); },
    11: B => { B.pad([N.D3, N.F3 * 1.0595, N.A3], .06, 900); B.tone('sine', N.D2, .08); B.every(() => FX.chime({ i: 12 - (Math.random() * 6 | 0), gain: .05 }), 1100, 2600); },
    12: B => { B.pad([N.F3, N.C4, N.E4, N.A4], .05, 1600, { type: 'triangle', rate: .04 }); B.nz('bandpass', 6000, 2, .012); B.every(() => FX.chime({ i: 4 + (Math.random() * 8 | 0), oct: 4, gain: .025 }), 700, 1800); },
    13: B => { B.pad([N.F3 / 2, N.F3, N.A3, N.C4, N.F4], .08, 1500, { rate: .03 }); B.tone('sine', N.F3 / 4, .1); B.every(() => FX.chime({ i: Math.random() * 13 | 0, oct: 2, gain: .04, pan: (Math.random() - .5) * 1.6 }), 300, 900); },
    14: B => { B.tone('sine', N.D2, .12); B.tone('sine', N.A2, .04); B.pad([N.D3, N.F3 * 1.0595, N.A3], .035, 700); B.nz('lowpass', 600, .5, .03); },
    15: B => { },
  };
  function startBed(id) { if (!running()) return; bed = makeBed(id); }
  function cue(id) {
    const prevId = curId; curId = id; intensity = 0; intensityFns.forEach(f => f(0));
    if (!running()) return;
    if (bed) { bed.stop(id === 15 ? 3.2 : 1.4); bed = null; }
    if (prevId != null && id !== 1 && id !== 15) FX.whoosh({ gain: .09 });
    startBed(id);
  }
  function updateBtn() {
    const b = $('snd'); if (!b) return; const on = running();
    b.innerHTML = on ? '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M2 6h3l4-3v10l-4-3H2z"/><path d="M11.5 5.5a3.5 3.5 0 0 1 0 5M13.5 3.5a6.5 6.5 0 0 1 0 9"/></svg>'
      : '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M2 6h3l4-3v10l-4-3H2z"/><path d="M11 6l4 4M15 6l-4 4"/></svg>';
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  return {
    init, cue, fx, updateBtn, N, SCALE,
    async start(withSound) { if (!withSound) { muted = true; updateBtn(); return; } init(); wanted = true; muted = false; try { await ctx.resume(); } catch (e) { } updateBtn(); },
    toggle() {
      init(); if (!ctx) return;
      if (running()) { muted = true; if (bed) { bed.stop(.4); bed = null; } master.gain.setTargetAtTime(0, now(), .05); }
      else { muted = false; wanted = true; master.gain.setTargetAtTime(.85, now(), .05); ctx.resume().then(() => { if (!bed && curId != null) startBed(curId); updateBtn(); }); }
      updateBtn();
    },
    set(name, x) { if (name === 'intensity') { intensity = clamp(x); intensityFns.forEach(f => f(intensity)); } },
    freeze(on) { if (!ctx) return; try { bedBus.gain.setTargetAtTime(on ? .06 : 1, now(), on ? .05 : .4); } catch (e) { } },
    running,
    allowed() { try { init(); return !!ctx && ctx.state === 'running'; } catch (e) { return false; } },
  };
})();
// k.audio.fx(name, opts): key send ping tick relay thunk whoosh rewind bell shimmer click drop chime({i,oct}) pluck exhale pop on boot.
// k.audio.set('intensity', 0..1) drives the current bed. k.audio.freeze(true) cuts the bed for a frozen moment. Fire one-shots on s.crossed(t).
kit.audio = { fx: (n, o) => { if (!D.seeking) AU.fx(n, o); }, set: AU.set, freeze: AU.freeze, N: AU.N, SCALE: AU.SCALE };

// ============================================================================
// scenes and the director
// ============================================================================
const defs = [];
function defineScene(d) { defs.push(d); }
const runs = [];   // one record per scene: { d, inst, cam, s, beats, panels, i }
const FX0 = { bloom: .55, threshold: 1, exposure: 1, vignette: .7, grain: .055, ca: .012, edge: .8, warp: 0, fade: 0, sat: 1, grainFreeze: 0, agx: 0, contrast: 1 };
const D = { cur: -1, prev: -1, tr: null, trDur: 1.7, paused: false, auto: false, seeking: false, interacted: false, started: false, advances: 0, errors: new Set(), buildErrors: [], calls: 0, ms: 0, lockUntil: 0 };

function stubScene(d, k) {
  const scene = new THREE.Scene(); scene.add(k.sky({ top: 0x101830, bottom: 0x030408, horizon: 0x1c2440 }));
  const p = k.points(Q.n(1400), { size: .06, twinkle: .4, drift: .2 }); const r = rng(d.id * 31 + 7);
  const warm = k.rgb(PAL.warm, 2), cool = k.rgb(PAL.cool, 2);
  for (let i = 0; i < p.n; i++) { const a = r() * 6.283, b = Math.acos(r() * 2 - 1), rr = 2 + r() * 5; p.pos.set([Math.sin(b) * Math.cos(a) * rr, Math.cos(b) * rr * .6, Math.sin(b) * Math.sin(a) * rr], i * 3); const c = r() < .2 ? warm : cool; p.color.set([c[0], c[1], c[2], .5 + r() * .5], i * 4); p.size[i] = .03 + r() * .09; }
  p.commit(); scene.add(p.object);
  const label = k.text.mesh(`${d.id}. ${d.name}`, { height: .5, font: FONT.mono, color: PAL.paper, gain: 1.2 }); scene.add(label);
  return { scene, update(t) { p.object.rotation.y = t * .08; }, camera(t, cam) { cam.position.set(Math.sin(t * .1) * 2, .5, 11 - t * .15); cam.lookAt(0, 0, 0); } };
}

function parseBeats(d) {
  let list = d.text ? d.text.slice() : (d.title ? [{ at: d.titleAt ?? 1.4, title: d.title, small: d.small, smallAt: d.smallAt, pos: d.textPos }] : []);
  return list.map(b => {
    const el = document.createElement('div'); el.className = 'beat ' + (b.pos ?? d.textPos ?? 'bl'); el.setAttribute('aria-hidden', 'true');
    const t = document.createElement('div'); t.className = 't'; const spans = [];
    // split into words, keep *warm* words and <br>
    b.title = typo(b.title); if (b.small) b.small = typo(b.small);
    const parts = b.title.split(/(<br>|\s+)/).filter(x => x !== '' && x !== undefined);
    let warm = false;
    for (const p of parts) {
      if (p === '<br>') { t.appendChild(document.createElement('br')); continue; }
      if (/^\s+$/.test(p)) { t.appendChild(document.createTextNode(' ')); continue; }
      let w = p; let isWarm = warm;
      if (w.startsWith('*')) { isWarm = true; warm = true; w = w.slice(1); }
      if (/\*[^\w]*$/.test(w)) { w = w.replace(/\*([^\w]*)$/, '$1'); warm = false; }
      const s = document.createElement('span'); s.textContent = w; if (isWarm) s.className = 'warm'; t.appendChild(s); spans.push(s);
    }
    el.appendChild(t);
    let sm = null; if (b.small) { sm = document.createElement('div'); sm.className = 's'; sm.textContent = b.small; el.appendChild(sm); }
    $('text').appendChild(el);
    const per = b.per ?? .11;
    return { b, el, spans, sm, per, smallAt: b.smallAt ?? (b.at + spans.length * per + .55), cache: { vis: -1, w: [], s: -1, sc: -1 }, label: b.title.replace(/<br>/g, ' ').replace(/\*/g, '') + (b.small ? ' ' + b.small : '') };
  });
}

function makeState(R) {
  const s = {
    t: 0, dt: 0, tLast: 0, active: false, aspect: 1, portrait: false, auto: false, pointer: { x: 0, y: 0 }, n: R.d.id, w: 0, enter: 1, exit: 0,
    fx: { ...FX0 }, ui: { label: null, clock: null, stopped: null, scrim: null }, _seek: false,
    crossed(time) { return !D.seeking && !s._seek && s.tLast < time && s.t >= time; },
  };
  return s;
}

const _dir = new THREE.Vector3();
const CUTS = ['push', 'handoff', 'match', 'pullback'];
const cutOf = d => (d && CUTS.includes(d.enterWith)) ? d.enterWith : 'push';
const ptr = { x: 0, y: 0, sx: 0, sy: 0 };
function stepScene(R, role, dt) {
  const d = R.d, s = R.s, cam = R.cam;
  s.dt = dt; s.active = role === 'cur'; s.aspect = V.aspect; s.portrait = V.aspect < .9; s.auto = D.auto; s.pointer.x = ptr.sx; s.pointer.y = ptr.sy; s._seek = D.seeking;
  const enterDur = d.enterDur ?? 1.7;
  s.enter = role === 'cur' ? clamp(s.t / enterDur) : 1;
  s.exit = role === 'prev' ? clamp(D.tr ?? 0) : 0;
  const w = D.tr == null ? 1 : smooth(seg(D.tr, .22, .78));
  s.w = role === 'cur' ? w : 1 - w;
  Object.assign(s.fx, FX0, d.post || {});
  s.ui.label = null; s.ui.clock = null; s.ui.stopped = null; s.ui.scrim = null; s.handoff = null;
  cam.fov = 45; cam.near = .05; cam.far = 4000; cam.up.set(0, 1, 0); cam.position.set(0, 0, 10); cam.lookAt(0, 0, 0);
  let ok = true;
  try { R.inst.update && R.inst.update(s.t, s); } catch (e) { ok = false; if (!D.errors.has(d.id)) console.error(`scene ${d.id} update`, e); D.errors.add(d.id); }
  if (ok) { try { R.inst.camera && R.inst.camera(s.t, cam, s); } catch (e) { if (!D.errors.has(d.id)) console.error(`scene ${d.id} camera`, e); D.errors.add(d.id); } }
  const scale = d.scale ?? 10, push = .8 * scale * (CALM ? .4 : 1);
  cam.getWorldDirection(_dir);
  // the cut is chosen by the incoming scene's enterWith: push (default) | handoff | match | pullback
  const cut = cutOf(role === 'cur' ? d : runs[D.cur]?.d);
  const fk = CALM ? .4 : 1;
  if (role === 'cur' && !d.ownEnter && s.enter < 1) {
    const k = 1 - ease.out3(s.enter);
    if (cut === 'push') { cam.position.addScaledVector(_dir, -push * k); cam.fov += 14 * k * fk; }
    else if (cut === 'pullback') { cam.position.addScaledVector(_dir, push * .7 * k); cam.fov -= 8 * k * fk; }
    else if (cut === 'handoff') { cam.position.addScaledVector(_dir, -push * .12 * k); }
  }
  if (role === 'prev' && !d.ownExit && s.exit > 0) {
    if (cut === 'push' || cut === 'handoff') { cam.position.addScaledVector(_dir, push * ease.in3(s.exit)); cam.fov += 14 * s.exit * s.exit * fk; }
    else if (cut === 'pullback') { cam.position.addScaledVector(_dir, -push * .8 * ease.in3(s.exit)); cam.fov += 10 * s.exit * s.exit * fk; }
  }
  if (!d.interactive && !d.noParallax) { cam.rotateY(-ptr.sx * .022); cam.rotateX(ptr.sy * .014); }
  cam.aspect = V.aspect; cam.updateProjectionMatrix();
  s.tLast = s.t;
}

function drawScene(R, target) {
  const cam = R.cam;
  U.uPx.value = V.rh / (2 * Math.tan(cam.fov * Math.PI / 360));
  renderer.setRenderTarget(target); renderer.setClearColor(0x000000, 1); renderer.clear(true, true, false);
  const before = renderer.info.render.calls;
  renderer.render(R.inst.scene, cam);
  D.calls += renderer.info.render.calls - before;
}

function blendFx() {
  const c = runs[D.cur], p = D.prev >= 0 ? runs[D.prev] : null;
  const w = D.tr == null || !p ? 1 : smooth(seg(D.tr, .22, .78));
  const out = {};
  for (const key in FX0) out[key] = p ? lerp(p.s.fx[key], c.s.fx[key], w) : c.s.fx[key];
  return out;
}

function render() {
  D.calls = 0; renderer.info.reset();
  const c = runs[D.cur], p = D.prev >= 0 ? runs[D.prev] : null;
  const f = blendFx();
  const cut = cutOf(c.d), blurK = { push: 1, pullback: .45, handoff: .25, match: 0 }[cut];
  const trk = D.tr == null ? 0 : Math.pow(Math.sin(Math.PI * clamp(D.tr)), 1.5) * (cut === 'match' ? 0 : 1);
  const warpK = CALM ? .25 : 1;
  let base;
  if (p && D.tr != null) {
    drawScene(p, rtA); drawScene(c, rtB);
    const w = smooth(seg(D.tr, .22, .78));
    mixMat.uniforms.tA.value = rtA.texture; mixMat.uniforms.tB.value = rtB.texture; mixMat.uniforms.uW.value = w;
    mixMat.uniforms.uBlurA.value = (trk * .32 * blurK * (p.d.enterWarp ?? 1) + p.s.fx.warp) * warpK; mixMat.uniforms.uBlurB.value = (trk * .32 * blurK * (c.d.enterWarp ?? 1) + c.s.fx.warp) * warpK;
    const hp = cut === 'handoff' ? (p.s.handoff || [.5, .5]) : null;
    mixMat.uniforms.uIrisOn.value = hp ? 1 : 0;
    if (hp) { mixMat.uniforms.uIris.value.set(hp[0], 1 - hp[1], 2.1 * Math.pow(smooth(seg(D.tr, .12, .9)), 1.6)); mixMat.uniforms.uC.value.set(hp[0], 1 - hp[1]); }
    else mixMat.uniforms.uC.value.set(.5, .5);
    pass(mixMat, rtMix); base = rtMix;
  } else {
    drawScene(c, rtA);
    if (f.warp > .001) { mixMat.uniforms.uIrisOn.value = 0; mixMat.uniforms.uC.value.set(.5, .5); mixMat.uniforms.tA.value = rtA.texture; mixMat.uniforms.tB.value = rtA.texture; mixMat.uniforms.uW.value = 1; mixMat.uniforms.uBlurB.value = f.warp * warpK; pass(mixMat, rtMix); base = rtMix; }
    else base = rtA;
  }
  // bloom
  prefilterMat.uniforms.tSrc.value = base.texture; prefilterMat.uniforms.uTexel.value.set(1 / V.rw, 1 / V.rh); prefilterMat.uniforms.uThreshold.value = f.threshold;
  pass(prefilterMat, bloomRTs[0]);
  for (let i = 1; i < bloomRTs.length; i++) { const src = bloomRTs[i - 1]; downMat.uniforms.tSrc.value = src.texture; downMat.uniforms.uTexel.value.set(1 / src.width, 1 / src.height); pass(downMat, bloomRTs[i]); }
  for (let i = bloomRTs.length - 1; i > 0; i--) { const src = bloomRTs[i]; upMat.uniforms.tSrc.value = src.texture; upMat.uniforms.uTexel.value.set(1 / src.width, 1 / src.height); pass(upMat, bloomRTs[i - 1]); }
  const F = finalMat.uniforms;
  F.tScene.value = base.texture; F.tBloom.value = bloomRTs[0].texture;
  F.uBloom.value = f.bloom / bloomRTs.length * 2.2; F.uExposure.value = f.exposure * (1 + .18 * trk); F.uVignette.value = f.vignette; F.uGrain.value = f.grain;
  F.uCA.value = f.ca + .05 * trk * warpK; F.uEdge.value = Q.mobile ? 0 : f.edge; F.uSat.value = f.sat; F.uFade.value = f.fade; F.uGrainFreeze.value = f.grainFreeze > .5 ? 1 : 0;
  F.uAgX.value = f.agx; F.uContrast.value = f.contrast;
  pass(finalMat, null);
}

// ---- overlay ----------------------------------------------------------------
const ui = { clockV: document.querySelector('#clock .v'), clockL: document.querySelector('#clock .l'), clock: $('clock'), next: $('next'), touch: $('touch'), ticks: [], last: {} };
// sources (film.json "sources") are listed in the help card, never under the lines on screen
{
  const box = $('sources'), list = (title, items) => { if (!items.length) return; const h = document.createElement('h2'), ol = document.createElement('ol'); h.textContent = title; for (const x of items) { const li = document.createElement('li'); li.textContent = typo(x); ol.appendChild(li); } box.append(h, ol); };
  list('Sources', STORY.sources || []);
  // credits for every 3D model that isn't the client's or made for this film (CC-BY requires it)
  list('3D models', Object.values(MODELS).filter(e => !['client', 'original'].includes(e.licence)).map(e => `${e.title} by ${e.author} (${e.licence}, ${e.source})${e.link ? ' ' + e.link : ''}`));
}
function setText(el, key, v) { if (ui.last[key] !== v) { ui.last[key] = v; el.textContent = v; } }
function setCls(el, key, cls, on) { const k = key + cls; if (ui.last[k] !== on) { ui.last[k] = on; el.classList.toggle(cls, on); } }

function updateBeats(R, alpha) {
  const t = R.s.t;
  for (const B of R.beats) {
    const b = B.b; let vis = alpha;
    if (b.until != null) vis *= 1 - seg(t, b.until, b.until + .6);
    if (t < b.at - .05) vis = 0;
    const show = vis > .003; const c = B.cache;
    if ((c.vis > .003) !== show) B.el.style.display = show ? 'block' : 'none';
    if (!show) { c.vis = vis; continue; }
    const v2 = Math.round(vis * 100) / 100; if (c.vis !== v2) { B.el.style.opacity = v2; c.vis = v2; }
    const sc = Math.round((R.s.ui.scrim ?? R.d.scrim ?? 1) * 100) / 100; if (c.sc !== sc) { B.el.style.setProperty('--scrim', sc); c.sc = sc; }
    for (let i = 0; i < B.spans.length; i++) {
      const e = ease.out3(seg(t, b.at + i * B.per, b.at + i * B.per + .7)); const q = Math.round(e * 50) / 50;
      if (c.w[i] !== q) { c.w[i] = q; const sp = B.spans[i].style; sp.opacity = q; sp.transform = q >= 1 ? 'none' : `translateY(${((1 - q) * .38).toFixed(3)}em)`; sp.filter = q >= 1 ? 'none' : `blur(${((1 - q) * 6).toFixed(2)}px)`; }
    }
    if (B.sm) { const q = Math.round(ease.out2(seg(t, B.smallAt, B.smallAt + .9)) * 50) / 50; if (c.s !== q) { c.s = q; B.sm.style.opacity = q; B.sm.style.transform = q >= 1 ? 'none' : `translateY(${((1 - q) * 6).toFixed(1)}px)`; } }
  }
}
function hideBeats(R) { for (const B of R.beats) { if (B.cache.vis > .003) B.el.style.display = 'none'; B.cache.vis = 0; } }

function updateOverlay() {
  const c = runs[D.cur], p = D.prev >= 0 ? runs[D.prev] : null;
  // text
  updateBeats(c, 1);
  if (p && D.tr != null) updateBeats(p, 1 - seg(D.tr, 0, .3));
  // clock: the outgoing scene until 30% of the cut
  const R = p && D.tr != null && D.tr < .3 ? p : c, d = R.d, s = R.s;
  let txt, warm;
  if (d.clock) { const [a, b] = d.clock; const v = lerp(a, b, ease.io2(seg(s.t, d.clockAt ?? 0, d.clockEnd ?? (d.duration ?? 8)))); txt = d.clockFmt ? d.clockFmt(v) : fmtClock(v); warm = clockWarm(v); }
  else { txt = ''; warm = false; }
  if (s.ui.clock != null) txt = s.ui.clock;
  if (d.clockStopped === true) warm = true;
  if (s.ui.stopped != null) warm = s.ui.stopped;
  const hide = (d.hideClock && s.ui.clock == null) || !txt;
  setCls(ui.clock, 'clock', 'hide', hide);
  setText(ui.clockV, 'cv', txt); setCls(ui.clock, 'clock', 'warm', !!warm);
  setText(ui.clockL, 'cl', s.ui.label ?? d.label ?? '');
  // panels
  for (const Rr of runs) {
    if (!Rr.panels.length) continue;
    let a = 0;
    if (Rr === c) a = D.tr == null ? 1 : seg(D.tr, .6, 1); else if (Rr === p && D.tr != null) a = 1 - seg(D.tr, 0, .3);
    a = Math.round(a * 50) / 50;
    for (const el of Rr.panels) {
      if (el._a === a) continue; el._a = a;
      el.style.display = a > 0 ? 'block' : 'none'; el.style.opacity = a; el.classList.toggle('live', Rr === c && a > .5);
    }
  }
  // nav
  const cue = c.d.cueAt ?? ((c.d.duration ?? 8) - 1.5);
  setCls(ui.next, 'next', 'pulse', D.cur < runs.length - 1 && (c.d.interactive || c.s.t > cue));
  setCls(ui.next, 'next', 'end', D.cur >= runs.length - 1);
  setCls(ui.touch, 'touch', 'on', !!c.d.interactive && !D.interacted && D.tr == null);
  ui.ticks.forEach((b, i) => { setCls(b, 'tk' + i, 'on', i === D.cur); setCls(b, 'tk' + i, 'done', i < D.cur); });
  $('back').style.visibility = D.cur > 0 ? 'visible' : 'hidden';
}

// ---- navigation -------------------------------------------------------------
function go(i, opts = {}) {
  if (i < 0 || i >= runs.length || i === D.cur) return;
  if (D.prev >= 0 && D.tr != null) { const P = runs[D.prev]; try { P.inst.leave && P.inst.leave(); } catch (e) { } hideBeats(P); }
  const instant = !!opts.instant;
  if (D.cur >= 0 && !instant) { D.prev = D.cur; } else { if (D.cur >= 0) { const C = runs[D.cur]; try { C.inst.leave && C.inst.leave(); } catch (e) { } hideBeats(C); } D.prev = -1; }
  D.cur = i; const R = runs[i];
  R.s.t = opts.t ?? 0; R.s.tLast = R.s.t; D.interacted = false;
  try { R.inst.enter && R.inst.enter(); } catch (e) { console.error(e); }
  if (instant) D.tr = null; else { D.tr = 0; D.trDur = R.d.enterDur ?? 1.7; }
  AU.cue(R.d.id);
  canvas.setAttribute('aria-label', `${STORY.title}, scene ${R.d.id} of ${runs.length}: ${R.beats.map(b => b.label).join(' ')}`);
}
function next() { if (D.cur < runs.length - 1) { D.advances++; go(D.cur + 1); } }
function back() { if (D.cur > 0) go(D.cur - 1); }
function setAuto(on) { D.auto = on; $('auto').hidden = !on; }

// ---- input ------------------------------------------------------------------
const down = { on: false, x: 0, y: 0, t: 0, lx: 0, ly: 0 };
function pev(type, e, extra = {}) {
  const R = runs[D.cur]; if (!R || !R.d.interactive || !R.inst.pointer) return;
  if (D.tr != null && D.tr < .5) return;
  const ev = { type, x: e.clientX, y: e.clientY, nx: (e.clientX / V.w) * 2 - 1, ny: -(e.clientY / V.h) * 2 + 1, dx: 0, dy: 0, dz: 0, down: down.on, camera: R.cam, ...extra };
  try { R.inst.pointer(ev); } catch (err) { console.error(err); }
}
canvas.addEventListener('pointerdown', e => {
  if (!D.started || performance.now() < D.lockUntil) return;
  down.on = true; down.x = down.lx = e.clientX; down.y = down.ly = e.clientY; down.t = performance.now();
  try { canvas.setPointerCapture(e.pointerId); } catch (er) { }
  pev('down', e);
});
canvas.addEventListener('pointermove', e => {
  ptr.x = (e.clientX / V.w) * 2 - 1; ptr.y = -(e.clientY / V.h) * 2 + 1;
  if (!D.started) return;
  pev('move', e, { dx: e.clientX - down.lx, dy: e.clientY - down.ly }); down.lx = e.clientX; down.ly = e.clientY;
});
canvas.addEventListener('pointerup', e => {
  if (!D.started || !down.on) return; down.on = false;
  const dx = e.clientX - down.x, dy = e.clientY - down.y, dist = Math.hypot(dx, dy), dt = performance.now() - down.t;
  const R = runs[D.cur];
  if (R.d.interactive) { pev('up', e); if (dist < 10 && dt < 600) pev('tap', e); return; }
  if (dist < 12 && dt < 700) next();
  else if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.2) { dx < 0 ? next() : back(); }
});
canvas.addEventListener('pointercancel', () => { down.on = false; });
canvas.addEventListener('wheel', e => { if (!D.started) return; const R = runs[D.cur]; if (R && R.d.interactive) { e.preventDefault(); pev('wheel', e, { dz: e.deltaY }); } }, { passive: false });
addEventListener('keydown', e => {
  const tg = e.target; if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.isContentEditable)) return;
  if (!D.started) return;
  if (e.key === '?' || (e.key === '/' && e.shiftKey)) { $('help').classList.toggle('on'); return; }
  if (e.key === 'Escape') { $('help').classList.remove('on'); return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  if (k === 'ArrowRight' || k === ' ' || k === 'Enter' || k === 'PageDown') { e.preventDefault(); next(); }
  else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); back(); }
  else if (k === 'a' || k === 'A') setAuto(!D.auto);
  else if (k === 'f' || k === 'F') { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => { }); } catch (er) { } }
  else if (k === 'm' || k === 'M') AU.toggle();
});
$('next').addEventListener('click', () => next());
$('back').addEventListener('click', () => back());
$('auto').addEventListener('click', () => setAuto(false));
$('snd').addEventListener('click', () => AU.toggle());
$('hlp').addEventListener('click', () => $('help').classList.toggle('on'));
$('help').addEventListener('click', () => $('help').classList.remove('on'));
addEventListener('resize', () => resize());

// ---- loop -------------------------------------------------------------------
let lastNow = performance.now(), slowFor = 0, msAvg = 16;
const LADDER = [1, .84, .7, .58]; let ladderI = 0;
function frame(now) {
  const dtRaw = Math.min(.1, Math.max(0, (now - lastNow) / 1000)); lastNow = now;
  if (!D.started) return;
  const dt = D.paused ? 0 : dtRaw;
  U.uTime.value += dt;
  ptr.sx += (ptr.x - ptr.sx) * Math.min(1, dtRaw * 3); ptr.sy += (ptr.y - ptr.sy) * Math.min(1, dtRaw * 3);
  const c = runs[D.cur], p = D.prev >= 0 ? runs[D.prev] : null;
  c.s.t += dt; if (p) p.s.t += dt;
  if (D.tr != null) { D.tr += dt / D.trDur; if (D.tr >= 1) { D.tr = null; if (p) { try { p.inst.leave && p.inst.leave(); } catch (e) { } hideBeats(p); } D.prev = -1; } }
  const P = D.prev >= 0 ? runs[D.prev] : null;
  if (P) stepScene(P, 'prev', dt);
  stepScene(c, 'cur', dt);
  render();
  updateOverlay();
  if (D.auto && !D.paused && D.tr == null && c.s.t > (c.d.duration ?? 8) && D.cur < runs.length - 1) next();
  // adaptive resolution (film mode only steps down)
  if (!TESTING && !D.paused) {
    msAvg = lerp(msAvg, dtRaw * 1000, .05); D.ms = msAvg;
    if (msAvg > 21 && D.tr == null) slowFor += dtRaw; else slowFor = Math.max(0, slowFor - dtRaw * 2);
    if (slowFor > 1.2 && ladderI < LADDER.length - 1) { ladderI++; Q.scale = LADDER[ladderI]; slowFor = 0; resize(); }
  }
}
function loop(now) { requestAnimationFrame(loop); try { frame(now); } catch (e) { console.error(e); } }
