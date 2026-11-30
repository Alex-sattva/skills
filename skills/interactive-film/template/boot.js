// ============================================================================
// boot: build every scene, warm up, sound gate, start
// ============================================================================
const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));
const setProgress = (f, msg) => { document.querySelector('#loader .bar i').style.width = (f * 100).toFixed(1) + '%'; document.querySelector('#loader .st').textContent = msg; };

function warm(R) {
  const d = R.d, dur = d.duration ?? 8;
  D.seeking = true;
  try { R.inst.enter && R.inst.enter(); } catch (e) { }
  for (const t of [dur * .9, dur * .45, 0]) {
    R.s.t = t; R.s.tLast = t;
    const keepCur = D.cur, keepTr = D.tr; D.cur = R.i; D.tr = null;
    stepScene(R, 'cur', 0); drawScene(R, rtA);
    D.cur = keepCur; D.tr = keepTr;
  }
  try { renderer.compile(R.inst.scene, R.cam); } catch (e) { }
  R.inst.scene.traverse(o => {
    const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of mats) {
      for (const key of ['map', 'emissiveMap', 'alphaMap', 'normalMap', 'roughnessMap']) if (m[key] && m[key].isTexture) try { renderer.initTexture(m[key]); } catch (e) { }
      if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u && u.value && u.value.isTexture) try { renderer.initTexture(u.value); } catch (e) { }
    }
  });
  try { R.inst.leave && R.inst.leave(); } catch (e) { }
  R.s.t = 0; R.s.tLast = 0;
  D.seeking = false;
}

function start(withSound) {
  if (D.started) return;
  AU.start(withSound);
  D.started = true; D.lockUntil = performance.now() + 600;
  document.getElementById('loader').classList.add('gone');
  document.getElementById('ui').classList.add('on');
  lastNow = performance.now();
  go(0);
  try { canvas.focus({ preventScroll: true }); } catch (e) { }
}

async function boot() {
  try {
    defs.sort((a, b) => a.id - b.id);
    resize();
    setProgress(.02, 'Loading type');
    try {
      await Promise.race([
        Promise.all(['400 20px "Newsreader"', 'italic 400 20px "Newsreader"', '500 20px "Newsreader"', '400 20px "Inter"', '500 20px "Inter"', '400 20px "IBM Plex Mono"', '500 20px "IBM Plex Mono"'].map(f => document.fonts.load(f))),
        new Promise(r => setTimeout(r, 4000)),
      ]);
    } catch (e) { }
    // 3D models from models.json (packed into the page), before any scene builds
    if (Object.keys(MODELS).length) { setProgress(.04, 'Loading models'); try { await loadModels(); } catch (e) { console.error('models', e); D.buildErrors.push('models: ' + (e && e.message || e)); } }
    // ticks
    const ticks = document.getElementById('ticks');
    defs.forEach((d, i) => { const b = document.createElement('button'); b.setAttribute('aria-label', `Scene ${i + 1}: ${d.name}`); b.title = d.name; b.addEventListener('click', ev => { ev.stopPropagation(); go(i); }); ticks.appendChild(b); ui.ticks.push(b); });
    // build
    for (let i = 0; i < defs.length; i++) {
      const d = defs[i];
      setProgress(.05 + .6 * i / defs.length, `Building scene ${i + 1} of ${defs.length}: ${d.name}`);
      await nextFrame();
      buildingId = String(d.id);
      let inst;
      try { inst = d.build(kit); if (!inst || !inst.scene) throw new Error('build() returned no scene'); }
      catch (e) { console.error(`scene ${d.id} build`, e); D.buildErrors.push(d.id); inst = stubScene(d, kit); }
      buildingId = null;
      const R = { d, inst, i, cam: new THREE.PerspectiveCamera(45, V.aspect, .05, 4000), panels: [...document.querySelectorAll(`.panel[data-scene="${d.id}"]`)] };
      R.s = makeState(R); R.beats = parseBeats(d);
      runs.push(R);
      try { inst.resize && inst.resize(V); } catch (e) { }
    }
    // warm up
    for (let i = 0; i < runs.length; i++) {
      setProgress(.65 + .33 * i / runs.length, `Warming up scene ${i + 1} of ${runs.length}`);
      await nextFrame();
      try { warm(runs[i]); } catch (e) { console.error('warm', i + 1, e); }
    }
    // the transition and post shaders once
    try { D.cur = 0; D.prev = runs.length > 1 ? 1 : -1; D.tr = .5; stepScene(runs[0], 'cur', 0); if (D.prev >= 0) stepScene(runs[1], 'prev', 0); render(); } catch (e) { console.error(e); }
    D.cur = -1; D.prev = -1; D.tr = null;
    for (const R of runs) { R.s.t = 0; R.s.tLast = 0; }
    setProgress(1, 'Ready');
    window.FILM.ready = true;
    requestAnimationFrame(loop);
    const L = document.getElementById('loader');
    if (TESTING) return;
    if (AU.allowed()) { start(true); return; }
    L.classList.add('ready');
    document.getElementById('go-snd').addEventListener('click', () => start(true));
    document.getElementById('go-mute').addEventListener('click', () => start(false));
    try { document.getElementById('go-snd').focus(); } catch (e) { }
  } catch (e) {
    console.error(e);
    const st = document.querySelector('#loader .st'); st.textContent = 'This film needs WebGL 2, which this browser could not start.'; st.classList.add('err');
  }
}

window.FILM = {
  ready: false,
  get count() { return runs.length || defs.length; },
  get durations() { return (runs.length ? runs.map(r => r.d) : defs).map(d => d.duration ?? 8); },
  scene: () => D.cur + 1, time: () => D.cur >= 0 ? runs[D.cur].s.t : 0,
  seek(i, t = 0) {
    if (!D.started) { D.started = true; const Lo = document.getElementById('loader'); Lo.style.transition = 'none'; Lo.classList.add('gone'); Lo.style.display = 'none'; document.getElementById('ui').style.transition = 'none'; document.getElementById('ui').classList.add('on'); }
    D.paused = true;
    if (D.cur !== i - 1) go(i - 1, { instant: true, t });
    else { if (D.prev >= 0) { const P = runs[D.prev]; try { P.inst.leave && P.inst.leave(); } catch (e) { } hideBeats(P); } D.prev = -1; D.tr = null; }
    const R = runs[D.cur]; R.s.t = t; R.s.tLast = t;
    D.seeking = true; try { stepScene(R, 'cur', 0); render(); updateOverlay(); } finally { D.seeking = false; }
  },
  // seekCut(i, p): freeze the cut INTO scene i at progress p (0..1), for shooting transitions
  seekCut(i, p = .5) {
    FILM.seek(i - 1, (runs[i - 2].d.duration ?? 8) - .2);
    go(i - 1); D.paused = true;
    const P = runs[D.prev], C = runs[D.cur], dur = D.trDur;
    D.tr = p; C.s.t = p * dur; C.s.tLast = C.s.t; P.s.t += p * dur; P.s.tLast = P.s.t;
    D.seeking = true; try { stepScene(P, 'prev', 0); stepScene(C, 'cur', 0); render(); updateOverlay(); } finally { D.seeking = false; }
  },
  play() { D.paused = false; }, pause() { D.paused = true; },
  next, back, go: i => go(i - 1), auto: on => setAuto(on !== false),
  audioRunning: () => AU.running(),
  state: () => ({ scene: D.cur + 1, t: D.cur >= 0 ? runs[D.cur].s.t : 0, transition: D.tr, paused: D.paused, w: V.rw, h: V.rh, mobile: Q.mobile, hdr: HDR, ms: TESTING ? 0 : D.ms, calls: D.calls, errors: [...D.errors], buildErrors: D.buildErrors }),
};
boot();
