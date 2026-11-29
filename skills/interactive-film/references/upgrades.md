# Upgrades from the deck engine

"The Last Boring Slide" solves several engine problems better than "The Longest Second". Use these in either mode.

## Picture

- **Dither the final image.** Add triangular noise of ±1/255 in the last pass, re-seeded every frame, and leave pure
  white (all channels above 0.9985) untouched so white text and backgrounds stay clean. This removes the banding that
  dark gradients show on 8-bit screens, which matters for a film that is mostly near-black.
- **AgX tone mapping as an option** beside ACES, chosen per scene. AgX keeps saturated highlights from going flat.
- **Grain shaped by brightness**: strongest in the mid-tones and fading toward black and white, `1 - |luma - .5|`.
- **One grade pass** does chromatic aberration, bloom with optional halation (a red tint on the glow), exposure,
  tone map, contrast, saturation, lift and gain colour grading, vignette, fade to a colour, and grain.
- **Firefly-proof bloom**: on the first downsample only, clamp very hot pixels and compress by brightness
  (`c /= 1 + luma × .12`), so one tiny bright pixel cannot flood the screen.
- **A one-line pass helper**: `gfx.pass(fragmentSource, uniforms, { defines })` on one oversized triangle, with a
  shared shader prelude (`vUv`, `uRes`, `uTime`). Every post effect and every scene-specific pass (zoom blur, depth
  of field, ambient occlusion) is then a few lines.
- **A fixed 1920×1080 design space that extends to the real window edges.** Scale by `min(W/1920, H/1080)` and
  expose the true visible bounds (`x0, x1, y0, y1`). 2D overlays anchor to real edges at any aspect ratio, with no
  bars and fewer portrait branches. (3D framing still needs its own portrait choices.)
- **Text drawn by the GPU** (glyph atlas, one draw call) with reveals that are pure functions of progress:
  `text.show(p, { style: 'rise' | 'blur' | 'type' | 'fade' | 'scatter' | 'drop', by: 'glyph' | 'word' | 'line',
  stagger, q })`, where `q` is the exit progress. The same text object can move into the 3D world (`in3D()`) and glow.
  Trade-off: film mode's DOM caption is sharper and screen readers can read it. Keep the caption in the DOM, and use
  GPU text for words that live inside the scene or must be caught by a transition shader.

## Running

- **Adaptive quality with hysteresis.** Step resolution down quickly (frames over 21 ms for 1.2 s) through a ladder
  (1, 0.84, 0.7, 0.58), and step back up slowly (under 18.5 ms for 5 s, at most three times per level, never during a
  transition). Film mode only ever steps down.
- **Park scenes you are not near.** Tag every render target with the scene that created it. Shrink the targets of
  scenes more than one step away to 2×2 and restore them on entry. Warm the next two scenes lazily while playing.
- **Named transitions** with a queue and reverse playback (see `deck.md`), instead of one fixed cut.
- **Last frame of every scene as a texture**, for recap scenes and thumbnails.
- **Audio stub**: when sound is off, scenes get an object with the same methods doing nothing, so scene code never
  checks for null.
- **Reset temporal effects on jumps.** If a scene accumulates frames over time (temporal anti-aliasing, soft
  shadows), throw the history away when time jumps or runs backwards, so a seek never smears.

## Testing

- **Headless mode**: no animation loop and no input; the test drives every frame. `test.seek(id, beat, seconds)`
  steps the simulation at a fixed 1/60 s and draws one frame. `test.trans(id, p)` draws a transition at an exact
  progress. `test.perf` times the GPU. `window.ready` says boot is done. Keep `preserveDrawingBuffer` on only in
  headless mode, for screenshots. Accumulating effects run 14 frames before a shot so they converge.
- Use the same headless path to bake the thumbnails and the poster frame.

## Sound

See `sound.md`, section "From the deck".
