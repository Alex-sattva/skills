// ============================================================================
// ink.js — turns any three.js scene into a drawn comic panel.
//
// Pass 1 (light):   the scene with its own Lambert/Basic materials. Green = how lit, blue = green minus the accent
//                   mask (kit.mat encodes it), so one render gives both light and "is this the accent colour".
// Pass 2 (normals): the same scene with a normal material on every mesh: view normal in rgb, 1/depth in alpha.
//                   Cut-out cards keep their alpha here, so their outlines follow the drawn shape.
// Composite:        paper + cross-hatching by light band (screen space, hand wobble, broken lines, "boil" at 8 fps)
//                   + outlines from depth and normal breaks + accent fill + fog + light rays + panel frame + grain.
// Transitions:      both panels composite into targets, then an ink-bleed wipe mixes them.
// ============================================================================
import * as THREE from 'three';

const NOISE = /* glsl */`
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}`;

// The skinning chunks let a rigged model (kit.model with an animation) outline in its posed shape, not its rest pose.
const NRM_VERT = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
varying vec3 vN; varying float vD;
void main() {
  #include <skinbase_vertex>
  #include <beginnormal_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vN = normalize(transformedNormal); vD = -mvPosition.z;
}`;
const NRM_FRAG = /* glsl */`
varying vec3 vN; varying float vD;
void main() { vec3 n = normalize(vN); n = gl_FrontFacing ? n : -n; gl_FragColor = vec4(n * .5 + .5, 1. / max(vD, .001)); }`;

// Cut-out cards (kit.card, kit.frame) are planes whose shape is the alpha of a drawn texture. The normal pass must
// cut them the same way, or every card would outline as a rectangle. So a card gets its own normal material with
// the card's map and alphaTest, and its outline follows the drawn edge.
const NRM_CARD_VERT = NRM_VERT.replace('varying vec3 vN;', 'varying vec3 vN; varying vec2 vUv;').replace('vN = normalize', 'vUv = uv; vN = normalize');
const NRM_CARD_FRAG = /* glsl */`
uniform sampler2D map; uniform float alphaTest;
varying vec3 vN; varying float vD; varying vec2 vUv;
void main() {
  if (texture2D(map, vUv).a < alphaTest) discard;
  vec3 n = normalize(vN); n = gl_FrontFacing ? n : -n; gl_FragColor = vec4(n * .5 + .5, 1. / max(vD, .001));
}`;

const QUAD_VERT = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

const COMPOSITE = /* glsl */`
precision highp float;
uniform sampler2D tCol, tNrm;
uniform vec2 uRes; uniform float uPx, uSeed;
uniform vec3 uPaper, uInk, uAccent;
uniform vec4 uFog;      // near, far, amount, sky tone lift
uniform vec4 uFrame;    // x0 y0 x1 y1 in uv (y up)
uniform float uFrameOn;
uniform vec4 uRays;     // x, y (uv), amount, spokes
uniform float uRayDepth; // rays only bleach what is farther than this (0 = everything), so a figure stays a silhouette
uniform vec4 uLook;     // hatch spacing scale, edge width, tone shift, line weight
varying vec2 vUv;
${NOISE}

// One family of parallel strokes. p in css px. Returns ink coverage 0..1.
float strokes(vec2 p, float ang, float sp, float w, float seed, float d) {
  if (w <= .01) return 0.;
  vec2 dir = vec2(cos(ang), sin(ang));
  float along = dot(p, dir), across = dot(p, vec2(-dir.y, dir.x));
  across += (noise(vec2(along * .006, across / sp * .31 + seed * 9.)) - .5) * sp * .42;  // the hand wanders a little
  float c = across / sp, id = floor(c);
  float f = abs(fract(c) - .5) * sp;
  float var = .8 + .4 * hash(vec2(id, seed));                                        // each stroke its own weight
  float gap = smoothstep(.12, .3, noise(vec2(along * .02 / var + id * 3.7, seed * 5.))); // strokes break now and then
  gap = mix(gap, 1., smoothstep(.35, .6, d));                                        // ...never in shadow
  float hw = .5 * w * var, aa = .7 / uPx + .3;
  return (1. - smoothstep(hw - aa, hw + aa, f)) * gap;
}

void main() {
  vec2 px = vUv * uRes, p = px / uPx;
  vec2 jit = (vec2(hash(vec2(uSeed, 1.7)), hash(vec2(uSeed, 8.3))) - .5) * 4.;      // boil: pattern shifts 8x a second
  vec4 c = texture2D(tCol, vUv), nd = texture2D(tNrm, vUv);
  float iz = nd.a; bool sky = iz < 1. / 900.;
  float depth = 1. / max(iz, 1e-5);
  float light = clamp(c.g, 0., 1.);
  float mask = c.g > .015 ? clamp(1. - c.b / c.g, 0., 1.) : 0.;

  float fog = sky ? 0. : smoothstep(uFog.x, uFog.y, depth) * uFog.z;
  float l = pow(light, .8);
  l = mix(l, 1., fog);
  l = clamp(l + uLook.z, 0., 1.);
  // light rays: paper-white spokes that bleach the hatching
  if (uRays.z > 0. && depth > uRayDepth) {
    vec2 q = (vUv - uRays.xy) * vec2(uRes.x / uRes.y, 1.);
    float a = atan(q.y, q.x), r = length(q);
    float s = noise(vec2(a * uRays.w / 6.2832 * 2., uSeed * .07));
    float beam = smoothstep(.5, .66, s) * smoothstep(1.6, .05, r) + smoothstep(.18, 0., r);
    l = mix(l, 1., clamp(beam, 0., 1.) * uRays.z);
  }
  float d = 1. - l;

  // cross-hatching by tone band: clean paper in the light, one stroke direction, two, three, then solid ink.
  // Floors, sea and sky take horizontal strokes (like an engraving); everything else diagonal.
  vec3 nv = nd.rgb * 2. - 1.;
  bool level = sky || nv.y > .5;
  float a1 = level ? .04 : .79, a2 = level ? .55 : -.6, a3 = level ? -.5 : .05;
  float sp = 5.4 * uLook.x, lw = uLook.w;
  vec2 hp = p + jit;
  float h = strokes(hp, a1, sky ? sp * .85 : sp, lw * mix(.75, 2.0, smoothstep(.3, .62, d)), 1., d) * smoothstep(.2, .27, d);
  h = max(h, strokes(hp, a2, sp * 1.1, lw * mix(.7, 1.7, smoothstep(.5, .75, d)), 2., d) * smoothstep(.44, .5, d));
  h = max(h, strokes(hp, a3, sp * .9, lw * 1.4, 3., d) * smoothstep(.64, .7, d));
  h = max(h, smoothstep(.8, .86, d));                                                // solid ink

  // outlines: breaks in 1/depth (planes are flat in 1/z, so floors stay clean) and in normals
  float e = 0.;
  if (uLook.y > 0.) {
    float r = uLook.y * uPx * (.85 + .5 * noise(p * .045 + uSeed * .13));
    vec2 o = r / uRes;
    vec4 L = texture2D(tNrm, vUv - vec2(o.x, 0.)), R = texture2D(tNrm, vUv + vec2(o.x, 0.));
    vec4 D = texture2D(tNrm, vUv - vec2(0., o.y)), U = texture2D(tNrm, vUv + vec2(0., o.y));
    float izc = max(iz, 1e-4);
    float lap = (abs(L.a + R.a - 2. * iz) + abs(U.a + D.a - 2. * iz)) / izc;
    float jump = max(max(abs(L.a - R.a), abs(U.a - D.a)) / izc, 0.);
    e = smoothstep(.06, .16, lap) * smoothstep(.02, .06, jump);
    vec3 n = nv;
    float nb = max(max(1. - dot(n, L.rgb * 2. - 1.), 1. - dot(n, R.rgb * 2. - 1.)), max(1. - dot(n, U.rgb * 2. - 1.), 1. - dot(n, D.rgb * 2. - 1.)));
    if (!sky) e = max(e, smoothstep(.32, .6, nb));
    // accent boundaries get a line too
    vec4 cL = texture2D(tCol, vUv - vec2(o.x, 0.)), cU = texture2D(tCol, vUv + vec2(0., o.y));
    float mL = cL.g > .015 ? clamp(1. - cL.b / cL.g, 0., 1.) : mask, mU = cU.g > .015 ? clamp(1. - cU.b / cU.g, 0., 1.) : mask;
    e = max(e, smoothstep(.35, .7, max(abs(mL - mask), abs(mU - mask))));
    e *= 1. - fog * .85;
    e *= smoothstep(.0, .25, noise(p * .09 + uSeed * .21) + .2);                      // the pen lifts now and then
  }

  vec3 paper = uPaper * (1. - (noise(p * .7) * .02 + noise(p * .03) * .03));
  vec3 base = mix(paper, uAccent * (.96 + .08 * noise(p * .5)), mask);
  vec3 inkC = mix(uInk, uInk * .55 + uAccent * .22, mask) * (.92 + .16 * noise(p * .3));
  vec3 col = mix(base, inkC, clamp(max(h, e), 0., 1.));

  // comic panel frame: paper outside, a wobbly ink border
  if (uFrameOn > 0.) {
    vec4 rr = mix(vec4(0., 0., 1., 1.), uFrame, uFrameOn) * uRes.xyxy;
    float de = min(min(px.x - rr.x, rr.z - px.x), min(px.y - rr.y, rr.w - px.y));
    float wob = (noise(px * .02 / uPx + 3.) - .5) * 1.6 * uPx;
    col = mix(paper, col, step(0., de));
    col = mix(col, uInk, (1. - smoothstep(1.2 * uPx, 2.2 * uPx, abs(de + wob))) * uFrameOn);
  }
  float v = length(vUv - .5);
  col *= 1. - .1 * pow(v * 1.4, 3.);
  col += (hash(px + uSeed * 31.) - .5) * .035;
  gl_FragColor = vec4(col, 1.);
}`;

const WIPE = /* glsl */`
precision highp float;
uniform sampler2D tA, tB; uniform float uP, uPx; uniform vec2 uRes; uniform vec3 uInk; uniform float uDir;
varying vec2 vUv;
${NOISE}
void main() {
  vec2 p = vUv * uRes / uPx;
  float n = noise(p * .005) * .6 + noise(p * .016) * .3 + noise(p * .05) * .1;
  float g = mix(vUv.x * .7 + (1. - vUv.y) * .3, 1. - vUv.x * .7 - vUv.y * .3, uDir) + (n - .5) * .32;
  float front = mix(-.3, 1.3, uP);
  float k = smoothstep(front - .006, front + .006, g);
  vec3 col = mix(texture2D(tB, vUv).rgb, texture2D(tA, vUv).rgb, k);
  float edge = 1. - smoothstep(.0, .02, abs(g - front + .004));
  gl_FragColor = vec4(mix(col, uInk, edge * .92), 1.);
}`;

// The composite writes straight to the sRGB canvas, so palette colours go in as plain sRGB numbers.
const srgb = hex => { const n = parseInt(hex.replace('#', ''), 16); return new THREE.Vector3((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };

export function createInk(renderer, palette) {
  const mk = (type = THREE.HalfFloatType) => new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const tCol = mk(), tNrm = mk();
  const outA = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const outB = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const normalMat = new THREE.ShaderMaterial({ vertexShader: NRM_VERT, fragmentShader: NRM_FRAG, side: THREE.DoubleSide });
  const cardNormals = new WeakMap();
  const normalFor = m => {
    if (!m || Array.isArray(m) || !m.map || !(m.alphaTest > 0)) return normalMat;
    let n = cardNormals.get(m);
    if (!n) { n = new THREE.ShaderMaterial({ vertexShader: NRM_CARD_VERT, fragmentShader: NRM_CARD_FRAG, side: THREE.DoubleSide, uniforms: { map: { value: m.map }, alphaTest: { value: m.alphaTest } } }); cardNormals.set(m, n); }
    return n;
  };
  // swap every visible mesh to its normal material for pass 2, then put them back (arrays reused, no per-frame garbage)
  const swapObj = [], swapMat = [];
  const collect = o => { if (o.isMesh) { swapObj.push(o); swapMat.push(o.material); o.material = normalFor(o.material); } };
  const pal = { uPaper: { value: srgb(palette.paper) }, uInk: { value: srgb(palette.ink) }, uAccent: { value: srgb(palette.accent) } };
  const res = new THREE.Vector2(1, 1), px = { value: 1 };
  const composite = new THREE.ShaderMaterial({
    vertexShader: QUAD_VERT, fragmentShader: COMPOSITE, depthTest: false, depthWrite: false,
    uniforms: {
      tCol: { value: tCol.texture }, tNrm: { value: tNrm.texture }, uRes: { value: res }, uPx: px, uSeed: { value: 0 },
      ...pal, uFog: { value: new THREE.Vector4(30, 200, 0, 0) }, uFrame: { value: new THREE.Vector4(0, 0, 1, 1) }, uFrameOn: { value: 0 },
      uRays: { value: new THREE.Vector4(.5, .5, 0, 24) }, uRayDepth: { value: 0 }, uLook: { value: new THREE.Vector4(1, 1.1, 0, 1) },
    },
  });
  const wipe = new THREE.ShaderMaterial({
    vertexShader: QUAD_VERT, fragmentShader: WIPE, depthTest: false, depthWrite: false,
    uniforms: { tA: { value: outA.texture }, tB: { value: outB.texture }, uP: { value: 0 }, uPx: px, uRes: { value: res }, uInk: pal.uInk, uDir: { value: 0 } },
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), composite); quad.frustumCulled = false;
  const qScene = new THREE.Scene(); qScene.add(quad);
  const qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const black = new THREE.Color(0, 0, 0), white = new THREE.Color(1, 1, 1);

  function setSize(w, h, pixelScale) {
    res.set(w, h); px.value = pixelScale;
    for (const t of [tCol, tNrm, outA, outB]) t.setSize(w, h);
  }

  // look: { fog:[near, far, amount], frame:[x0,y0,x1,y1] (y down, like CSS), frameOn, rays:[x, y(down), amount, spokes], rayDepth,
//         hatch (spacing scale), edge (outline width), tone (-.2..+.2 darker/lighter), weight (stroke weight), seed }
  function draw(scene, camera, look, target = null) {
    renderer.shadowMap.needsUpdate = true;
    renderer.setRenderTarget(tCol); renderer.setClearColor(white, 1); renderer.clear(); renderer.render(scene, camera);
    renderer.shadowMap.needsUpdate = false;
    const keepBg = scene.background; scene.background = null;
    swapObj.length = 0; swapMat.length = 0; scene.traverseVisible(collect);
    renderer.setRenderTarget(tNrm); renderer.setClearColor(black, 0); renderer.clear(); renderer.render(scene, camera);
    for (let i = 0; i < swapObj.length; i++) swapObj[i].material = swapMat[i];
    scene.background = keepBg;
    const u = composite.uniforms;
    const f = look.fog || [0, 1, 0]; u.uFog.value.set(f[0], f[1], f[2], 0);
    const fr = look.frame || [0, 0, 1, 1]; u.uFrame.value.set(fr[0], 1 - fr[3], fr[2], 1 - fr[1]);
    u.uFrameOn.value = look.frame ? (look.frameOn ?? 1) : 0;
    const r = look.rays || [.5, .5, 0, 24]; u.uRays.value.set(r[0], 1 - r[1], r[2], r[3] ?? 24); u.uRayDepth.value = look.rayDepth ?? 0;
    u.uLook.value.set(look.hatch ?? 1, look.edge ?? 1.4, look.tone ?? 0, look.weight ?? 1);
    u.uSeed.value = look.seed ?? 0;
    quad.material = composite;
    renderer.setRenderTarget(target); renderer.render(qScene, qCam);
  }

  function drawWipe(p, dir = 0) {
    wipe.uniforms.uP.value = p; wipe.uniforms.uDir.value = dir;
    quad.material = wipe; renderer.setRenderTarget(null); renderer.render(qScene, qCam);
  }

  return { setSize, draw, drawWipe, outA, outB, tCol, tNrm };
}
