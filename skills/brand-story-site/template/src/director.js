// ============================================================================
// director.js — plays the panels. Owns time, transitions, captions, the touch and choice beats, input,
// the progress line and the test hooks. Scenes only ever see (t, s); the picture is a function of those.
// ============================================================================
import * as THREE from 'three';
import { clamp, seg, ease } from './kit.js';

const TR = .95;                 // seconds for the ink-bleed wipe between panels
const WORD_START = .55, WORD_GAP = .075;

export function createDirector({ ink, scenes, panels, products, audio, voice, ui }) {
  const D = { cur: -1, prev: -1, tr: null, trDir: 0, auto: true, paused: false, choice: null, choiceAt: 0, aspect: 1, active: true, errors: [], lockUntil: 0 };
  const tmp = new THREE.Vector3(), proj = [0, 0];
  const runs = panels.map((p, i) => {
    const inst = scenes[p.scene];
    if (!inst) throw new Error(`panel "${p.id}" names scene "${p.scene}", which is not in src/scenes/index.js`);
    const R = { p, i, inst, cam: new THREE.PerspectiveCamera(45, 1, .05, 6000), cap: null, words: [], dur: p.dur ?? 8 };
    const s = R.s = {
      t: 0, tPrev: 0, shot: p.shot, portrait: false, aspect: 1, choice: null, choiceT: 99, touch: 0, touchDone: false, autoTouch: false,
      offset: i * 10, products,
      crossed: x => s.tPrev < x && s.t >= x,
      project(v) { tmp.copy(v).project(R.cam); proj[0] = (tmp.x + 1) / 2; proj[1] = (1 - tmp.y) / 2; return proj; },
    };
    return R;
  });

  // ---- drawing ------------------------------------------------------------
  function frameFor(p) {
    if (!p.frame) return null;
    if (D.aspect < .9) return [.035, .075, .965, .925];
    return p.frame;
  }
  function draw(R, target) {
    const s = R.s, cam = R.cam;
    s.portrait = D.aspect < .9; s.aspect = D.aspect; s.choice = D.choice;
    s.choiceT = D.choice ? (R.p.choice ? s.t - D.choiceAt : 99) : 0;
    cam.aspect = D.aspect; cam.fov = 45; cam.up.set(0, 1, 0);
    R.inst.update(s.t, s);
    R.inst.camera(s.t, cam, s);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const look = R.inst.look ? R.inst.look(s.t, s) : {};
    look.frame = frameFor(R.p); look.frameOn = 1;
    look.seed = Math.floor(s.t * 8) % 97 + R.i * 101;
    ink.draw(R.inst.scene, cam, look, target);
  }
  function render() {
    if (D.cur < 0) return;
    if (D.tr !== null && D.prev >= 0) {
      draw(runs[D.prev], ink.outA); draw(runs[D.cur], ink.outB);
      ink.drawWipe(ease.io2(clamp(D.tr)), D.trDir);
    } else draw(runs[D.cur], null);
  }

  // ---- captions -----------------------------------------------------------
  function captionText(p) {
    const c = p.caption; if (!c) return null;
    if (typeof c === 'string') return c;
    return c[D.choice] ?? c[products[0].id] ?? Object.values(c)[0];
  }
  function voKey(p) { return typeof p.caption === 'object' && p.caption ? `${p.id}-${D.choice ?? products[0].id}` : p.id; }
  function buildCaption(R) {
    if (R.cap) R.cap.remove();
    R.cap = null; R.words = []; R.vo = null; R.timing = null;
    const text = captionText(R.p); if (!text) return;
    const el = document.createElement('div'); el.className = `cap ${R.p.pos || 'bl'}`;
    const line = document.createElement('p');
    for (const raw of text.split(/(\*[^*]+\*)/)) {
      if (!raw) continue;
      const key = raw.startsWith('*');
      for (const w of (key ? raw.slice(1, -1) : raw).split(/(\s+)/)) {
        if (!w) continue;
        if (/^\s+$/.test(w)) { line.appendChild(document.createTextNode(' ')); continue; }
        const sp = document.createElement('span'); sp.textContent = w; if (key) sp.className = 'key';
        line.appendChild(sp); R.words.push(sp);
      }
    }
    el.appendChild(line); ui.captions.appendChild(el); R.cap = el;
    const t = voice.timing(voKey(R.p));
    if (t) R.timing = t.words.filter(w => w.type === 'word').map(w => w.start);
  }
  function updateCaption(R, current) {
    if (!R.cap) return;
    const s = R.s, t = R.vo && !R.vo.paused ? R.vo.currentTime + WORD_START : s.t;
    R.cap.classList.toggle('on', current && s.t > .4);
    for (let i = 0; i < R.words.length; i++) {
      const at = R.timing && R.vo ? WORD_START + (R.timing[i] ?? 99) : WORD_START + i * WORD_GAP;
      R.words[i].classList.toggle('on', t >= at);
    }
  }

  // ---- overlay bits: title, touch hint, choice, end -----------------------
  function updateOverlay() {
    const R = runs[D.cur]; if (!R) return;
    const p = R.p, s = R.s;
    ui.title.classList.toggle('on', !!p.title && s.t > .5 && D.tr === null);
    ui.begin.classList.toggle('on', !!p.title && s.t > 2.2 && D.tr === null);
    const waitingTouch = p.touch && !s.touchDone && s.t >= p.holdAt - .4;
    ui.hint.classList.toggle('on', !!waitingTouch && !s.autoTouch);
    if (p.touch) { ui.hint.style.left = p.touch.at[0] * 100 + '%'; ui.hint.style.top = p.touch.at[1] * 100 + '%'; ui.hint.querySelector('span').textContent = p.touch.hint || 'Hold & move'; }
    ui.choices.classList.toggle('on', !!p.choice && s.t >= p.holdAt - .5 && D.tr === null);
    for (const b of ui.choiceButtons) b.classList.toggle('picked', b.dataset.id === D.choice);
    ui.end.classList.toggle('on', !!p.end && s.t > 2.5 && D.tr === null);
    let done = 0; for (let i = 0; i < runs.length; i++) done += i < D.cur ? 1 : i === D.cur ? clamp(s.t / R.dur) : 0;
    ui.progress.style.transform = `scaleX(${done / runs.length})`;
  }

  // ---- time ---------------------------------------------------------------
  function waiting(R) {
    const p = R.p, s = R.s;
    if (p.touch && !s.touchDone) return p.holdAt;
    if (p.choice && !D.choice) return p.holdAt;
    return Infinity;
  }
  function step(dt) {
    if (D.cur < 0) return;
    const R = runs[D.cur], s = R.s;
    if (!D.paused) {
      const hold = waiting(R);
      s.tPrev = s.t;
      s.t = s.t < hold ? Math.min(s.t + dt, hold) : hold === Infinity ? s.t + dt : s.t;
      if (s.autoTouch && !s.touchDone) s.touch = Math.min(1, s.touch + dt / 1.8);
      if (R.p.touch && !s.touchDone && s.touch >= 1) { s.touchDone = true; audio.fx('flare'); }
      if (D.tr !== null) {
        D.tr += dt / TR; const P = runs[D.prev]; P.s.tPrev = P.s.t; P.s.t += dt;
        if (D.tr >= 1) endTransition();
      }
      if (D.auto && !R.p.end && s.t >= R.dur && D.tr === null) next();
    }
    for (const r of runs) if (r.cap) updateCaption(r, r === R);
    updateOverlay();
  }
  function endTransition() {
    D.tr = null;
    const P = runs[D.prev]; D.prev = -1;
    if (P && P.cap) { const el = P.cap; P.cap = null; P.words = []; setTimeout(() => el.remove(), 700); }
  }

  // ---- navigation ---------------------------------------------------------
  function enter(R) {
    const s = R.s;
    s.t = 0; s.tPrev = 0; s.touch = 0; s.touchDone = false; s.autoTouch = false;
    if (R.p.choice) D.choice = null;
    buildCaption(R);
    R.dur = R.p.dur ?? 8;
    R.vo = voice.enabled ? audio.voice(voice.url(voKey(R.p))) : null;
    if (R.vo) R.vo.addEventListener('loadedmetadata', () => { R.dur = Math.max(R.p.dur ?? 8, R.vo.duration + 1.2); }, { once: true });
    audio.set(R.p.sound);
  }
  function go(i, o = {}) {
    if (i < 0 || i >= runs.length || i === D.cur) return;
    const from = D.cur;
    if (D.tr !== null) endTransition();
    D.cur = i;
    enter(runs[i]);
    if (o.instant || from < 0) { D.prev = -1; D.tr = null; if (from >= 0 && runs[from].cap) { runs[from].cap.remove(); runs[from].cap = null; } }
    else { D.prev = from; D.tr = 0; D.trDir = i < from ? 1 : 0; audio.fx('turn'); }
  }
  function next() {
    const R = runs[D.cur]; if (!R || performance.now() < D.lockUntil) return;
    if (D.tr !== null) return;
    const s = R.s;
    if (R.p.touch && !s.touchDone) { if (s.t >= R.p.holdAt - .4) s.autoTouch = true; else s.t = R.p.holdAt - .4; return; }
    if (R.p.choice && !D.choice) { if (s.t >= R.p.holdAt - .5) choose(products[Math.floor(products.length / 2)].id); else s.t = R.p.holdAt - .5; return; }
    if (R.p.end) return;
    go(D.cur + 1);
  }
  function back() { if (D.tr !== null || performance.now() < D.lockUntil) return; go(D.cur - 1); }
  function choose(id) {
    const R = runs[D.cur]; if (!R || !R.p.choice) return;
    D.choice = id; D.choiceAt = R.s.t; audio.fx('pick');
    D.lockUntil = performance.now() + 400;
  }

  // ---- input --------------------------------------------------------------
  let down = null, wheelAcc = 0, wheelLock = 0;
  function onDown(e) {
    if (!D.active) return;
    down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), drag: false };
    const R = runs[D.cur];
    if (R && R.p.touch && !R.s.touchDone && R.s.t >= R.p.holdAt - .4) { down.drag = true; try { e.target.setPointerCapture(e.pointerId); } catch (x) { } }
    if (R && R.inst.pointer) R.inst.pointer({ type: 'down', x: e.clientX, y: e.clientY }, R.s);
  }
  function onMove(e) {
    if (!down || !down.drag) return;
    const R = runs[D.cur], dx = e.clientX - down.lx, dy = e.clientY - down.ly; down.lx = e.clientX; down.ly = e.clientY;
    const axis = R.p.touch.axis || 'any';
    const d = axis === 'x' ? Math.abs(dx) : axis === 'y' ? Math.abs(dy) : Math.hypot(dx, dy);
    const before = R.s.touch;
    R.s.touch = Math.min(1, R.s.touch + d / (Math.min(innerWidth, innerHeight) * 1.4));
    if (Math.floor(before * 8) !== Math.floor(R.s.touch * 8)) audio.fx('tick');
    if (R.inst.pointer) R.inst.pointer({ type: 'move', x: e.clientX, y: e.clientY, dx, dy }, R.s);
  }
  function onUp(e) {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y, dt = performance.now() - down.t, wasDrag = down.drag; down = null;
    const R = runs[D.cur]; if (!R) return;
    if (wasDrag) return;
    if (Math.hypot(dx, dy) < 12 && dt < 500) {
      if (R.p.choice && !D.choice && R.inst.hits) {
        let best = null, bd = 80;
        for (const h of R.inst.hits) {
          h.obj.getWorldPosition(tmp); if (h.offset) tmp.add(h.offset);
          const p = R.s.project(tmp), d = Math.hypot(p[0] * innerWidth - e.clientX, p[1] * innerHeight - e.clientY);
          if (d < bd) { bd = d; best = h.id; }
        }
        if (best) { choose(best); return; }
      }
      if (e.pointerType === 'mouse' || !R.p.choice) next();
      return;
    }
    if (Math.abs(dy) > 50 && Math.abs(dy) > Math.abs(dx)) dy < 0 ? next() : back();
    else if (Math.abs(dx) > 60) dx < 0 ? next() : back();
  }
  function onWheel(e) {
    if (!D.active) return;
    const now = performance.now(); if (now < wheelLock) return;
    wheelAcc += e.deltaY;
    if (Math.abs(wheelAcc) > 70) { wheelAcc > 0 ? next() : back(); wheelAcc = 0; wheelLock = now + 1100; }
  }
  function onKey(e) {
    if (!D.active || e.metaKey || e.ctrlKey || e.altKey) return;
    if ([' ', 'ArrowRight', 'ArrowDown', 'PageDown', 'Enter'].includes(e.key)) { e.preventDefault(); next(); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); back(); }
  }
  ui.stage.addEventListener('pointerdown', onDown);
  addEventListener('pointermove', onMove);
  addEventListener('pointerup', onUp);
  addEventListener('pointercancel', () => { down = null; });
  ui.stage.addEventListener('wheel', onWheel, { passive: true });
  addEventListener('keydown', onKey);
  for (const b of ui.choiceButtons) b.addEventListener('click', ev => { ev.stopPropagation(); choose(b.dataset.id); });
  ui.next.addEventListener('click', ev => { ev.stopPropagation(); next(); });
  ui.back.addEventListener('click', ev => { ev.stopPropagation(); back(); });

  return {
    runs, D, step, render, go, next, back, choose,
    setAspect(a) { D.aspect = a; },
    setActive(on) { D.active = on; },
    // warm up: draw every panel once so shaders, shadows and geometry are ready before the story starts
    warm(i) { const R = runs[i]; R.s.t = R.dur * .5; draw(R, ink.outA); R.s.t = 0; },
    // test hook: jump to panel i (0-based) at time t, without a transition
    seek(i, t = 0, o = {}) {
      D.paused = true;
      if (o.choice !== undefined) D.choice = o.choice;
      if (D.cur !== i) go(i, { instant: true });
      const R = runs[D.cur], s = R.s;
      if (o.choice !== undefined) D.choice = o.choice;
      if (R.p.choice && D.choice) D.choiceAt = Math.max(0, t - (o.choiceAge ?? 1.5));
      s.t = t; s.tPrev = t;
      if (R.p.touch) { s.touch = o.touch ?? (t > R.p.holdAt ? 1 : 0); s.touchDone = s.touch >= 1; }
      step(0); render();
    },
  };
}
