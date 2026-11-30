# The engine

The engine ships with this skill in `template/` (`engine.js`, about 900 lines, plus `boot.js`). Scaffold a film
with `scripts/new-film.mjs` and build on it; do not write an engine from this file. This file explains how the
engine works and why, so you can use the kit, write scenes against the contract, and fix or extend the engine
well. When this file and `template/engine.js` disagree, the code is right; fix this file.

The design was first read from "The Longest Second" (one HTML file, about 390 KB, one `<script
type="module">`), whose engine is the first ~650 lines plus a boot block at the end, with the scenes between.

## The template's files

- `film.json`: the title and loader words, the palette overrides, the meter (`clock: { format: 'seconds' |
  'year' | 'count', decimals, unit, warmAbove }`) and the shared copy (`copy`: every text the story reuses;
  each key becomes `k.<KEY>`).
- `meta.json`: one row per scene (`f`, `id`, `name`, `label`, `clock`, `duration`, `title`, `small`,
  `enterWith`, …). A scene with no file in `scenes/` plays as a stub built from its row.
- `scenes/NN-name.js`: one `defineScene({...})` per file. Keep its metadata the same as its `meta.json` row.
- `build.mjs` joins `const STORY = <film.json>`, `engine.js`, the scenes and `boot.js` into one HTML file in
  `dist/`. `--only 4,9 --out dist/test.html` builds just those scenes and stubs the rest.
- `shots.mjs` shoots contact sheets through `window.FILM` (`--both`, `--nocap`, `--cuts`; see `verify.md`).
- `models.json`, `models/`, `scripts/models.mjs`, `scripts/prep_model.py`: 3D models from open libraries or
  Blender scripts, packed into the page by `build.mjs` and used through `k.model` (see `models.md`). The
  template imports GLTFLoader from jsDelivr through an import map only when a film has models.

Of the deck's upgrades (`upgrades.md`), the template has AgX as a per-scene option (`post.agx`) beside ACES.
It does not yet have dithering, the quality ladder with hysteresis, or parking. Add them to the template if a
film needs them.

## File layout

```
<title>…</title>
<style>  html:not(.lit) body > * { visibility:hidden }  </style>   ← gate: nothing shows until the module ran
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=…">
<style>  tokens, #gl canvas, #ui overlay, #loader  </style>
<canvas id="gl" aria-label="<title>, an interactive 3D film">
<div id="ui">  #clock  #tr (auto, sound, help)  #text (#title, #small)  #layer (per-scene DOM)  #nav (back, ticks, next)  #help </div>
<div id="loader">  kicker, title, progress bar, "Play with sound" / "Play without sound" </div>
<script type="module">
  import * as THREE from 'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.182.0/three.module.min.js';
  document.documentElement.classList.add('lit');
  // engine: helpers, quality, renderer, post chain, kit, director, ui, input, test hooks
  // shared copy (the question, its words and tokens, the answer)
  // audio (generative WebAudio)
  // ---- scenes/01-….js ----  { defineScene({...}) }
  // ...
  // ---- scenes/14-….js ----  { defineScene({...}) }
  // boot: build every scene, warm up, sound gate, start
</script>
```

The `// ---- scenes/NN-name.js ----` headers and the one-block-per-scene layout show the source was kept as
separate files and joined into one script for publishing. Do the same: `engine.js`, `scenes/NN-*.js`, `boot.js`,
and a tiny build step that concatenates them into the HTML template. Each scene file is wrapped in `{ … }` so
its names stay local.

## Small helpers (top of the engine)

`clamp`, `lerp`, `seg(t, a, b)` (0→1 as t goes from a to b, clamped), `smooth` (smoothstep), an `ease` table
(in/out/inOut at powers 2, 3, 5, outExpo, inExpo, outBack) and a seeded `rng(seed)` (mulberry32). Scenes
choreograph almost everything as `ease.x(seg(t, start, end))`. Seeded randomness keeps layouts identical on every
visit. (Two small exceptions in the source: `k.points` twinkle seeds use `Math.random()` and run on the global
time, and the last scene's camera drifts on the wall clock.)

## Quality

```
Q.mobile = ?q=low || (pointer: coarse) || max(innerWidth, innerHeight) < 820
Q.budget = mobile ? 1.05e6 : 2.9e6        // pixels drawn per frame, not the CSS size
Q.n(count, floor=.42)                     // scale a particle count down on mobile
TESTING  = navigator.webdriver || ?test   // switches off adaptive resolution
CALM     = prefers-reduced-motion         // smaller transition warp, no nudge animation
```

`resize()` picks a render scale `min(dpr, sqrt(budget / cssPixels)) * Q.scale`, never below 0.5, and
re-creates the render targets. In `tick()`, a running average of frame time drops `Q.scale` by 18 % when it stays
above 28 ms for 90 frames. This is adaptive resolution: the film stays smooth and gets softer on weak devices.

## Renderer and post chain

- `WebGLRenderer({ antialias:false, alpha:false, depth:false, stencil:false })`, no tone mapping, linear
  output, `autoClear` and `info.autoReset` off. All colour work happens in the final pass.
- HDR render targets (`HalfFloatType`) when the float colour extension exists, else 8-bit.
- Two scene targets `rtA`, `rtB` with 4× MSAA on desktop and none on mobile, a mix target, and a bloom pyramid
  of 5 levels (4 on mobile), each half the size of the last.
- One full-screen triangle and a `fsMat(fragmentShader, uniforms)` helper. `pass(material, target)` draws it.

Per frame:

1. **Draw** the current scene into `rtA`. During a transition, draw the previous scene into `rtA` and the new one
   into `rtB`. Before each scene draw, set `U.px` (pixels per world unit at distance 1) from that scene's camera
   fov, so point sizes in world units stay right even while two scenes with different fovs are drawn.
2. **Mix** (only when needed): crossfade A→B with weight `smooth(seg(tr, .22, .78))`, so the first and last
   fifth of a transition show one scene only. Both are sampled through a radial zoom blur (10 jittered taps toward
   the centre) whose strength peaks mid-transition at `sin(π·tr)^1.5`, plus any `s.fx.warp` the scene asks for.
   At that peak, exposure also rises 18 % and chromatic aberration by 0.05. This is the "push through".
3. **Bloom**: a 4-tap prefilter with a soft knee above the threshold, 5-tap downsamples (centre ×4 plus four
   diagonals), then 8-tap upsamples added back up the pyramid at gain 0.95. Final strength is
   `bloom / levels × 2.2`.
4. **Final**: chromatic aberration growing toward the edges, edge softness (on by default on desktop, always off
   on mobile), bloom added, exposure and tint, vignette, ACES tone map, saturation, gamma, film grain (re-seeded
   24 times a second, weaker on highlights), fade to black.

Colours are clamped to 48 in the mix and final passes and to 24 in the bloom prefilter. This stops single hot
pixels (fireflies) and NaN blow-outs from spreading through the bloom.

Every scene can set its own `post` defaults; `s.fx` can change them per frame. The director blends the previous
and next scene's `fx` with the same mix weight, so the look changes smoothly too.

```
FX0 = { bloom:.55, threshold:1, exposure:1, vignette:.7, grain:.055, ca:.012, edge:.8, warp:0, fade:0, sat:1, grainFreeze:0 }
```

## The kit (what scenes are given)

The kit is the only API a scene may use, apart from `THREE` itself. Keep it small and document each helper in
one comment line, because scene authors (often other agents) work from those comments.

| helper | what it does |
|---|---|
| `k.points(n, o)` | soft glowing points in one draw call. Edit `pos`, `size`, `color` (rgba) arrays, then `commit()`. Size is in world units, with optional twinkle. Additive by default. |
| `k.thread(curve or points, o)` | a glowing tube along a curve, with a pulse of light; `uniforms.uHead` 0→1 moves it |
| `k.text.mesh(str, o)` | a text plane from a 2D canvas; `o.height` is the world height of one line; `setText()` redraws |
| `k.text.labels(words, o)` | many camera-facing words in one draw call from one texture atlas; per-word position, height and colour |
| `k.text.glyphAtlas(chars)` | a monospace glyph grid for shaders (streams of numbers) |
| `k.glsl.hash`, `k.glsl.snoise` | GLSL snippets to paste into shaders |
| `k.ui.panel(html)` | a full-screen div for one scene's own controls, shown only while that scene is on screen |
| `k.ui.interacted()` | tells the director the viewer played with the scene |
| `k.ui.project(v, cam)` | world position to CSS pixels, for DOM that follows a 3D point |
| `k.ray(e)` | a raycaster set from the event the director passes to `pointer(e)` (it needs `e.nx`, `e.ny`, `e.camera`; a raw DOM event will not work) |
| `k.audio.fx(name, o)`, `k.audio.set('intensity', x)`, `k.audio.freeze(on)` | one-shot sounds, a live control for the score, and a cut of the bed for a frozen moment |
| `k.clamp`, `k.lerp`, `k.seg`, `k.smooth`, `k.ease`, `k.rng`, `k.FONT` | the small helpers and font stacks |
| `k.text.canvas`, `k.text.texture` | draw text into a 2D canvas; wrap a canvas as an sRGB texture |
| `k.PAL` | the palette as hex numbers |
| `k.Q`, `k.U`, `k.V` | quality, shared uniforms (`time`, `px`, `res`, `aspect`), viewport |
| `k.shared` | builders one scene defines and later scenes reuse (the room, the phone, the globe, token chips) |
| shared copy | `k.QUESTION`, `k.WORDS`, `k.TOKENS`, `k.FIRST_WORD`, `k.ANSWER`, `k.ANSWER_WORDS`: the story's text, defined once |

Most `k.shared` builders are attached at the top level of their scene file (`kit.shared = kit.shared || {}`),
so they exist as soon as the script loads, before any `build()` runs. Only builders installed inside a `build()`
(the bedroom, phone and chat in the source) depend on build order.

Light is mostly made, not computed: additive points, glowing threads, emissive surfaces pushed into HDR so the
bloom catches them. Lit materials appear where a real object needs to read (the bedroom, the phone, the racks).

## The scene contract

```js
{
defineScene({
  id: 3, name: 'The sea floor', label: 'THE SEA FLOOR',  // label shows under the clock (illustrative values)
  clock: [0.004, 0.071], clockAt: .4,                    // the clock eases (io2) from clockAt to duration, 3 decimals
  duration: 11, cueAt: 9.5,                              // autoplay length (default 8); when "next" pulses (default duration - 1.5)
  scale: 14,                                             // world size, sets how far the camera pushes on enter/exit
  title: 'Then as light, through a glass thread on the ocean floor.', small: 'About 200,000 km every second.', titleAt: 1.4,
  // or text: [{ at, until?, title, small?, smallAt?, pos?: 'bl'|'c'|'tl'|'br', per? }, …] for several beats
  textPos: 'bl',
  post: { bloom: .7, vignette: .75 },
  interactive: false,       // true: pointer events go to the scene, and a tap no longer means "next"
  ownEnter: false, ownExit: true, noParallax: false, enterDur: 1.7, enterWarp: 1,
  enterWith: 'push',        // how this scene is entered: 'push' | 'handoff' | 'match' | 'pullback' (see the director)
  clockStopped: false,      // true: clock shown warm and still; 'auto': stopped unless the scene sets s.ui.clock
  hideClock: false,         // true: clock hidden except while the scene sets s.ui.clock
  scrim: 1,
  build(k) {                // runs once at load, behind the loader
    const scene = new THREE.Scene();
    // … make everything now; never allocate in update()
    return {
      scene, dom,                              // dom: from k.ui.panel(), optional
      enter() {}, leave() {},                  // reset per visit
      update(t, s) {},                         // t = seconds since the scene began
      camera(t, cam, s) {},                    // place the camera; fov resets to 45 each frame
      pointer(e) {},                           // interactive scenes: e.type down|move|up|tap|wheel, e.nx, e.ny, e.dx, e.dy, e.dz
      resize(V) {},
    };
  },
});
}
```

The state `s` passed to `update` and `camera`:

- `s.t`, `s.dt`, `s.active`, `s.aspect`, `s.portrait`, `s.auto`, `s.pointer` (smoothed), `s.n` (scene number),
  `s.w` (this scene's weight in the current mix)
- `s.enter` (0→1 while arriving), `s.exit` (0→1 while leaving)
- `s.fx`: this frame's post settings, reset to the scene's `post` every frame
- `s.ui.label`, `s.ui.clock`, `s.ui.stopped`, `s.ui.scrim`: per-frame overrides of the overlay
- `s.crossed(time)`: true only on the frame the time passes `time`, and never while seeking. Use it for one-shot
  sounds and events, so jumping around does not fire them.

The rule that makes everything else work: **a scene's picture is a function of `t`**. Do not keep state that
only grows by frames. The film can then be scrubbed, re-entered, tested at any moment and warmed up at load.
Where a scene needs real-time state (a drag, a typed line), keep it in `enter()`-reset variables and let `t`
still drive the rest.

## The director

- Holds `cur`, `prev`, `t`, `tPrev`, `tr` (transition 0→1), `auto`, `paused`, `interacted`.
- `go(i)`: calls the new scene's `enter()`, starts a transition (`enterDur`, default 1.7 s), and cues the score.
  The old scene keeps updating through the transition (its own `t` keeps running), and its `leave()` runs when
  the transition ends. If `go()` is called mid-transition, the older outgoing scene gets `leave()` at once and is
  dropped.
- On exit the director pushes the camera forward along its view direction by up to `0.8 × scale` (`in3(exit)`)
  and widens the fov by up to 14° (`exit²`). On enter, the new camera starts `0.8 × scale` behind its resting
  place, 14° wider, and slows forward into place (`out3`). A scene with `ownEnter`/`ownExit` does its own. With
  the zoom-blur crossfade on top, the cut feels like flying through into the next place. That is `push`.
- The incoming scene's `enterWith` picks the cut. The others change only the camera moves and the mix pass:
  - `handoff`: the old scene still pushes forward, toward the thing it hands off. The new scene opens out of
    that spot as a soft growing circle, with no push of its own and a light blur. The old scene names the spot
    by setting `s.handoff = k.ui.handoff(screen.position, cam)` during its exit (`s.exit > 0`). That gives
    `[x, y]` in 0..1 screen space, y down, and is safe inside `camera()`. Default: the centre.
  - `match`: no push, no blur, a straight crossfade. The two scenes put the same shape (a chip, a glowing
    rectangle, a sphere) in the same spot and the same size at the cut. Compose both ends for it.
  - Every cut's camera moves are sized by the scene's `scale`. A scene that opens on a close-up (a terminal a
    metre away) needs a small `scale`, or the entry push flies through the subject.
  - `pullback`: the reverse of `push`. The old scene backs away as it fades, and the new scene starts pushed in
    and eases back out to its resting place. For "and now see the bigger picture".
- During a transition the old scene's text lingers for the first 30 %. Scene panels fade out over the first 30 %
  and fade in over the last 40 %.
- Non-interactive scenes get a small mouse parallax (the camera turns a little toward the pointer).
- The "next" button pulses from `cueAt` (or `duration - 1.5`), and at once on interactive scenes. Its label says
  "click or press space" or "tap anywhere" for the first two advances, then "next".
- Autoplay (`A` key or `FILM.auto(true)`) moves on after `duration`. The AUTO button only appears while it is on,
  and pressing it turns autoplay off.
- Text beats: the title is split into word spans that rise and un-blur one after another (`per` = 0.11 s apart).
  `*word*` marks the one warm italic word. The small line follows. `until` fades a beat out.
- `update` and `camera` share one try/catch. A scene that throws is still drawn every frame, the error is logged
  once, and `camera()` is skipped on frames where `update` threw. A scene that fails to `build`, or was never
  defined, is replaced with a stub.

## Input

Click or tap = next. A horizontal swipe = next or back. Keys: → space Enter PageDown, ← PageUp, `A`, `F`
(fullscreen), `M` (sound), `?`. Typing in an input never triggers them. Interactive scenes receive the pointer
events instead. `pointer-events: none` on the whole overlay except the buttons and the live scene panel.

## Boot

1. `resize()`, then wait for the web fonts (`document.fonts.load` for each weight, at most 4 s), because text is
   drawn into canvases.
2. Build each scene with a progress step ("Building scene 3 of 14: The sea floor"), yielding a frame between each.
3. Warm up: with seeking on (so `crossed` never fires, and without calling `enter()`), draw each scene at three
   moments (90 %, 45 %, start), `renderer.compile`, upload every texture, and run the transition shader once.
   Without this, the first visit to each scene stutters while shaders compile.
4. Initialise audio. If the browser already lets the page play sound, start at once. Otherwise (the usual case)
   show "Play with sound" and "Play without sound", because browsers block sound until a click.
5. On start: fade the loader, fade in the overlay, enter scene 1, cue the score, focus the canvas, and ignore
   input for 600 ms so the click on "Play" does not also skip scene 1.

## Test hooks

```js
window.FILM = {
  ready, scene, time, count,
  seek(i, t),            // jump to scene i at t seconds and hold (paused)
  seekCut(i, p),         // freeze the cut INTO scene i at progress p (0..1): seek scene i-1 near its end, go(i),
                         // set the transition to p, step both scenes and render. For shooting the cuts.
  play(), pause(), next(), back(), go(i), auto(on),
  audioRunning(),
  state(),               // { scene, t, transition, paused, w, h, mobile, hdr, ms, calls, errors: [scene numbers that threw] }
};
```

The source has no way to read each scene's duration from outside. Add one (for example `durations: defs.map(d =>
d.duration ?? 8)`) so tests can pick moments without hard-coding them.

```js
// the last scene, which plays the viewer's own typed line, adds:
window.FILM_TYPE(text)   // reveal the input at once and run it with this text
```

See `verify.md` for how they are used.
