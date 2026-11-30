// ============================================================================
// main.js — boot: renderer, scenes, warm-up behind a real progress bar, age gate, the two views
// (Experience = the story on the canvas, Collection = the DOM page), sound toggle, and the test hooks.
// ============================================================================
import * as THREE from 'three';
import './style.css';
import { brand, products, panels, collection, voiceover } from './content.js';
import * as kitFns from './kit.js';
import * as layerFns from './layers.js';
import { createInk } from './ink.js';
import { createAudio } from './audio.js';
import { createDirector } from './director.js';
import { buildCollection } from './collection.js';
import { loadModels, credits } from './models.js';
import { scenes as sceneDefs } from './scenes/index.js';

const params = new URLSearchParams(location.search);
const TEST = params.has('test');
const $ = s => document.querySelector(s);
const errors = [];
addEventListener('error', e => errors.push(String(e.message || e)));
addEventListener('unhandledrejection', e => errors.push(String(e.reason)));

// brand → CSS
const root = document.documentElement.style;
root.setProperty('--paper', brand.palette.paper); root.setProperty('--ink', brand.palette.ink); root.setProperty('--accent', brand.palette.accent);
root.setProperty('--f-display', brand.fonts.display); root.setProperty('--f-caption', brand.fonts.caption); root.setProperty('--f-body', brand.fonts.body);
document.title = `${brand.full} | ${brand.tagline}`;
for (const el of document.querySelectorAll('[data-brand]')) el.textContent = brand.name;
$('#title .l1').textContent = brand.experience[0]; $('#title .l2').textContent = brand.experience[1];

const setProgress = (f, msg) => { $('#loader .bar i').style.transform = `scaleX(${f})`; $('#loader .st').textContent = msg; };
const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));

// ---- renderer and size ----------------------------------------------------
const canvas = $('#gl');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); }
catch (e) { $('#loader .st').textContent = 'This story needs WebGL, which this browser could not start.'; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
const ink = createInk(renderer, brand.palette);
const phone = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 700;
const BUDGET = phone ? 1.4e6 : 2.6e6;   // pixels per frame; the ink is line art, so it needs real resolution
let director = null;
function resize() {
  const w = innerWidth, h = innerHeight;
  const px = Math.max(1, Math.min(devicePixelRatio || 1, 2, Math.sqrt(BUDGET / (w * h))));
  renderer.setPixelRatio(1); renderer.setSize(Math.round(w * px), Math.round(h * px), false);
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  ink.setSize(Math.round(w * px), Math.round(h * px), px);
  if (director) director.setAspect(w / h);
}
addEventListener('resize', resize);
resize();

// ---- the kit every scene gets ---------------------------------------------
const kit = { THREE, ...kitFns, ...layerFns, products, palette: brand.palette };

// ---- voiceover (optional) -------------------------------------------------
const voice = { enabled: false, data: null, url: key => voiceover.dir + key + voiceover.ext, timing: key => voice.data?.[key] ?? null };
async function loadVoice() {
  if (!voiceover.enabled) return;
  try { const r = await fetch(voiceover.timestamps); if (r.ok) { voice.data = await r.json(); voice.enabled = true; } } catch (e) { }
}

// ---- product stills for the Collection page -------------------------------
function renderStills() {
  const W = 480, H = 640, out = {};
  const scene = new THREE.Scene();
  kitFns.lights(scene, { dir: [-3, 5, 4], key: 1, amb: .2, shadow: 2, shadowFar: 20 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 48), kitFns.mat(.9)); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const cam = new THREE.PerspectiveCamera(30, W / H, .05, 6000); cam.position.set(.35, .9, 3.1); cam.lookAt(0, .58, 0);
  const tgt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
  const buf = new Uint8Array(W * H * 4), c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx2 = c.getContext('2d'), img = ctx2.createImageData(W, H);
  ink.setSize(W, H, 1.6);
  for (const p of products) {
    const b = kitFns.shadows(kitFns.bottle(p.shape)); b.scale.setScalar(1.05); scene.add(b);
    ink.draw(scene, cam, { fog: [0, 1, 0], edge: 1.4, hatch: 1.1, seed: 3 }, tgt);
    renderer.readRenderTargetPixels(tgt, 0, 0, W, H, buf);
    for (let y = 0; y < H; y++) img.data.set(buf.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    ctx2.putImageData(img, 0, 0); out[p.id] = c.toDataURL('image/webp', .9);
    scene.remove(b);
  }
  tgt.dispose(); renderer.setRenderTarget(null);
  resize();
  return out;
}

// ---- views ----------------------------------------------------------------
const audio = createAudio();
let view = 'experience', started = false, last = performance.now();
function setView(v) {
  view = v;
  document.body.classList.toggle('view-collection', v === 'collection');
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === v));
  director?.setActive(v === 'experience');
  if (v === 'collection') $('#collection').scrollTop = 0;
}
for (const b of document.querySelectorAll('[data-view]')) b.addEventListener('click', () => setView(b.dataset.view));
$('#end-collection').addEventListener('click', () => setView('collection'));
$('#end-again').addEventListener('click', () => { director.go(0, { instant: true }); });
const sndBtn = $('#snd');
function paintSound() { sndBtn.classList.toggle('off', !audio.running()); sndBtn.setAttribute('aria-pressed', String(audio.running())); }
sndBtn.addEventListener('click', () => { audio.toggle(); paintSound(); });
addEventListener('keydown', e => { if (e.key === 'm' || e.key === 'M') { audio.toggle(); paintSound(); } });

function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (started && view === 'experience') { director.step(dt); director.render(); }
  requestAnimationFrame(loop);
}

function start(withSound) {
  if (started) return;
  started = true;
  audio.start(withSound).then(paintSound);
  $('#loader').classList.add('gone'); document.body.classList.add('started');
  last = performance.now();
  director.go(0);
}

// ---- age gate -------------------------------------------------------------
function gate() {
  const g = brand.ageGate;
  let ok = false; try { ok = localStorage.getItem('age-ok') === '1'; } catch (e) { }
  const L = $('#loader');
  if (!g || ok) { L.classList.add('ready'); $('#go-snd').focus(); return; }
  $('#gate .q1').textContent = g.question[0]; $('#gate .q2').textContent = g.question[1];
  $('#gate-yes').textContent = g.yes; $('#gate-no').textContent = g.no;
  L.classList.add('gate');
  $('#gate-yes').addEventListener('click', () => { try { localStorage.setItem('age-ok', '1'); } catch (e) { } start(true); });
  $('#gate-no').addEventListener('click', () => { $('#gate .refused').textContent = g.refused; $('#gate').classList.add('refused-on'); });
  $('#gate-yes').focus();
}
$('#go-snd').addEventListener('click', () => start(true));
$('#go-mute').addEventListener('click', () => start(false));

// ---- boot -----------------------------------------------------------------
async function boot() {
  setProgress(.03, 'Loading type');
  try { await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 3500))]); } catch (e) { }
  await loadVoice();
  setProgress(.04, 'Fetching the props');
  kit.model = await loadModels();
  const built = {};
  for (let i = 0; i < sceneDefs.length; i++) {
    const d = sceneDefs[i];
    setProgress(.05 + .4 * i / sceneDefs.length, 'Drawing the world');
    await nextFrame();
    built[d.id] = d.build(kit);
  }
  // the choice buttons
  const box = $('#choices');
  for (const p of products) {
    const b = document.createElement('button'); b.dataset.id = p.id; b.type = 'button';
    b.innerHTML = `<span class="n display"></span><span class="k"></span>`; b.querySelector('.n').textContent = p.name; b.querySelector('.k').textContent = p.notes;
    box.appendChild(b);
  }
  const ui = {
    stage: $('#stage'), captions: $('#captions'), title: $('#title'), begin: $('#begin'), hint: $('#hint'),
    choices: box, choiceButtons: [...box.querySelectorAll('button')], end: $('#end'), progress: $('#progress i'), next: $('#next'), back: $('#back'),
  };
  director = createDirector({ ink, scenes: built, panels, products, audio, voice, ui });
  director.setAspect(innerWidth / innerHeight);
  for (let i = 0; i < panels.length; i++) {
    setProgress(.45 + .45 * i / panels.length, 'Inking the panels');
    await nextFrame();
    director.warm(i);
  }
  setProgress(.92, 'Labelling the bottles');
  await nextFrame();
  const stills = renderStills();
  buildCollection($('#collection'), { brand, products, collection, stills, credits });
  setProgress(1, 'Ready');
  requestAnimationFrame(loop);
  window.SITE.ready = true;
  if (TEST) { started = true; $('#loader').classList.add('gone'); $('#loader').style.display = 'none'; document.body.classList.add('started', 'test'); return; }
  gate();
}

// ---- test hooks (used by scripts/verify.mjs) --------------------------------
window.SITE = {
  ready: false,
  get count() { return panels.length; },
  panels: panels.map(p => ({ id: p.id, dur: p.dur ?? 8, holdAt: p.holdAt ?? null, choice: !!p.choice, touch: !!p.touch })),
  products: products.map(p => p.id),
  seek(i, t = 0, o = {}) { setView('experience'); director.seek(i - 1, t, o); },
  collection() { setView('collection'); },
  // advance real time by dt seconds (for testing transitions and autoplay), then draw
  step(dt) { director.D.paused = false; director.step(dt); director.D.paused = true; director.render(); },
  next() { director.D.lockUntil = 0; director.next(); },
  state: () => ({ panel: director ? director.D.cur + 1 : 0, t: director?.runs[director.D.cur]?.s.t ?? 0, touch: director?.runs[director.D.cur]?.s.touch ?? 0, choice: director?.D.choice ?? null, errors: [...errors], w: renderer.domElement.width, h: renderer.domElement.height }),
};
boot().catch(e => { console.error(e); errors.push(String(e && e.stack || e)); $('#loader .st').textContent = 'Something went wrong while loading.'; });
