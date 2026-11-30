// ============================================================================
// audio.js — sound made live in the browser, no files. One ambience bed that morphs between presets per panel
// (wind, sea swell, a low drone, a room tone), a few one-shots, and an optional voiceover track per panel.
// ============================================================================

// Ambience presets: gains for each layer and the drone's pitch. Panels pick one with `sound`.
const PRESETS = {
  storm: { wind: .5, sea: .55, drone: .14, room: 0, f: 55, bright: 900 },
  wind: { wind: .42, sea: .35, drone: .1, room: 0, f: 55, bright: 700 },
  room: { wind: .12, sea: .08, drone: .16, room: .3, f: 49, bright: 500 },
  swell: { wind: .1, sea: .1, drone: .34, room: .2, f: 65.4, bright: 1800 },
  calm: { wind: .08, sea: .3, drone: .2, room: 0, f: 73.4, bright: 1200 },
  still: { wind: 0, sea: 0, drone: .12, room: .1, f: 55, bright: 600 },
};

export function createAudio() {
  let ctx = null, master = null, bed = null, noise = null, on = false, vo = null, duck = 1;

  function noiseBuffer() {
    const b = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = b.getChannelData(0);
    let last = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + .02 * w) / 1.02; d[i] = w * .5 + last * 3; }
    return b;
  }
  function loop(node) { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.loopStart = Math.random(); s.connect(node); s.start(); return s; }

  function build() {
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    noise = noiseBuffer();
    const g = n => { const x = ctx.createGain(); x.gain.value = 0; x.connect(n); return x; };
    bed = {};
    // wind: band-passed noise whose centre wanders
    bed.wind = g(master); const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.Q.value = 1.4; wf.frequency.value = 500; wf.connect(bed.wind); loop(wf);
    const wl = ctx.createOscillator(); wl.frequency.value = .07; const wlg = ctx.createGain(); wlg.gain.value = 260; wl.connect(wlg); wlg.connect(wf.frequency); wl.start();
    // sea: low-passed noise with a slow swell
    bed.sea = g(master); const sf = ctx.createBiquadFilter(); sf.type = 'lowpass'; sf.frequency.value = 420; const sg = ctx.createGain(); sg.gain.value = .6; sf.connect(sg); sg.connect(bed.sea); loop(sf);
    const sl = ctx.createOscillator(); sl.frequency.value = .11; const slg = ctx.createGain(); slg.gain.value = .45; sl.connect(slg); slg.connect(sg.gain); sl.start();
    // drone: two detuned saws and a fifth through a low-pass
    bed.drone = g(master); bed.bright = ctx.createBiquadFilter(); bed.bright.type = 'lowpass'; bed.bright.frequency.value = 800; bed.bright.connect(bed.drone);
    bed.osc = [1, 1.006, 1.5].map((m, i) => { const o = ctx.createOscillator(); o.type = i === 2 ? 'triangle' : 'sawtooth'; o.frequency.value = 55 * m; const og = ctx.createGain(); og.gain.value = i === 2 ? .25 : .18; o.connect(og); og.connect(bed.bright); o.start(); o.userData = m; return o; });
    // room: a narrow hum
    bed.room = g(master); const rf = ctx.createBiquadFilter(); rf.type = 'bandpass'; rf.Q.value = 12; rf.frequency.value = 180; rf.connect(bed.room); loop(rf);
  }

  return {
    async start(withSound) {
      if (ctx) return;
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); build(); await ctx.resume(); } catch (e) { ctx = null; return; }
      on = !!withSound; master.gain.setTargetAtTime(on ? .7 : 0, ctx.currentTime, .4);
    },
    running: () => !!ctx && on,
    toggle() { if (!ctx) return false; on = !on; master.gain.setTargetAtTime(on ? .7 : 0, ctx.currentTime, .25); if (vo) vo.muted = !on; return on; },
    // Morph the bed to a preset over a couple of seconds.
    set(name) {
      if (!ctx) return; const p = PRESETS[name] || PRESETS.still, t = ctx.currentTime;
      for (const k of ['wind', 'sea', 'drone', 'room']) bed[k].gain.setTargetAtTime(p[k] * duck, t, 1.2);
      bed.bright.frequency.setTargetAtTime(p.bright, t, 1.5);
      for (const o of bed.osc) o.frequency.setTargetAtTime(p.f * o.userData, t, 2);
      bed.preset = name;
    },
    // One-shots: turn (page), pick (choice), flare (light), tick (touch progress).
    fx(name) {
      if (!ctx || !on) return; const t = ctx.currentTime;
      const env = (node, a, d, peak = .5) => { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); node.connect(g); g.connect(master); return g; };
      if (name === 'turn') { const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.setValueAtTime(800, t); f.frequency.exponentialRampToValueAtTime(3000, t + .35); const s = ctx.createBufferSource(); s.buffer = noise; s.connect(f); env(f, .05, .4, .18); s.start(t, Math.random()); s.stop(t + .6); }
      if (name === 'pick' || name === 'tick') { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = name === 'pick' ? 659.3 : 1318.5; env(o, .005, name === 'pick' ? 1.6 : .15, name === 'pick' ? .25 : .05); o.start(t); o.stop(t + 2); }
      if (name === 'flare') { [1, 1.5, 2, 3].forEach((m, i) => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 130.8 * m; env(o, 1.2, 4, .12 / (i + 1)); o.start(t); o.stop(t + 6); }); }
    },
    // Voiceover: plays a file, ducks the bed, returns the element so captions can follow its clock.
    voice(url) {
      if (vo) { vo.pause(); vo = null; }
      if (!url) { duck = 1; if (bed?.preset) this.set(bed.preset); return null; }
      vo = new Audio(url); vo.muted = !on; vo.play().catch(() => {});
      duck = .45; if (bed?.preset) this.set(bed.preset);
      return vo;
    },
  };
}
