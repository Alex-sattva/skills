# Techniques

These are the moves "The Longest Second" uses again and again, grouped by the problem they solve. Each names the
scene where it appears, so you can picture it. You don't have that film's source, and you must not copy it:
the moves are what carry over.

## Choreography

- **Everything is a window on t.** `ease.io3(seg(t, 2.6, 4.0))` drives fades, morphs, camera moves and post.
  Put the key moments in named constants at the top of the scene (`T_SEND = 6.1`, `T_FREEZE = 7.6`).
- **Stagger by index.** `seg(t, 2.6 + i * .075, 4.0 + i * .075)` makes 15 chips leave one after another (scene 5).
- **Freeze a moment.** `tf = min(t, T_FREEZE)` stops the content and the scene's own camera. Add
  `s.fx.grainFreeze = 1` (the film grain stops too), a little less saturation, and `k.audio.freeze(true)` (the
  music cuts out). Only the director's exit push and the mouse parallax still move. It reads as time stopping
  (scene 1).
- **Derive cue times from the physics.** The radio wave's radius is `C·age³`, so the moment it reaches the mast is
  `T0 + cbrt(distance / C)`. The flare and its ping fire exactly then (scene 2).
- **Bake hard motion into a lookup table.** The fall through 126 floors integrates a speed curve once at build,
  normalised so the total is exactly 126, and stores each floor's crossing time. Position, speed, the ticks on
  each floor and the landing bell all read the same table (scene 8). The hyperlapse does the same for "loops
  completed", and bisects the top speed so the total is exactly 212 words (scene 11).
- **One number drives the look.** "Understanding" (scene 8) sets blur, spread, size, brightness and line opacity
  together. "Storm" (scene 11) sets bloom, warp, chromatic aberration, spark count and the music's intensity.
- **Swap worlds by distance, not time.** A 620-unit trip from the chip back to the phone passes four zones
  (building, sea floor, air, phone), each with a smoothstep window on distance travelled (scene 10).

## Cameras

- Camera paths are closed-form functions of `t` and `s.portrait`: no integration, so seeking works.
- **Blend two framings.** Slerp the direction between a wide and a close view, interpolate distance in log space
  (`exp(lerp(log dWide, log dClose, e))`), and frame the subject off-centre with a look offset (scene 1).
- **Keyframe splines.** 12 keys of time, position, look target and fov, joined by cubic Hermite curves with
  tangents from the neighbouring keys (scene 2).
- **Zero velocity at the joins.** Choose eases that start and end flat, and bleed speed away with
  `exp(-(t - T0) / TAU)` so the camera never jerks between phases (scene 3).
- **Scene-owned exits.** With `ownExit: true` a scene uses `s.exit` to fly into the next scene's opening place
  instead of the director's standard push: the globe dives into the bedroom's dot (scene 12 → 13), the aisle
  plunges into a glowing rack slot (scene 4). A scene can also just read `s.exit` on top of the standard push:
  the dice scene forces "Start" and looks at it, so scene 10 can begin there.
- **Portrait is designed, not cropped.** Each scene has portrait offsets and fov. When the screen is narrower
  than a reference aspect, widen the fov with `tan()` so the stage still fits.
- **A little life.** A slow sine wander on yaw and pitch, and a small mouse parallax from the director.

## Light and glow

- **Glow is additive points.** `k.points` holds thousands of soft lights in one draw call: dust, cities, rack
  LEDs, halos, sparks. Moving lights are just the last few entries of the same buffer, rewritten each frame.
- **Push colours above 1.** `color.setScalar(3)`, `toneMapped: false`, additive blending, depth test off, then a
  bloom threshold of 0.9–0.95 so only the intended things bloom.
- **Layer with renderOrder, not depth.** Backdrop −10, rings 0, bars 1, cable 2, column 3, pulses 4, sparks 5,
  phone 6, ribbon 8. No sorting problems, predictable stacking.
- **Never a flat black frame.** Every scene starts with a gradient sky: an inside-out sphere drawn at the far plane
  (`gl_Position = p.xyww`) with a horizon or directional glow, re-centred on the camera.
- **Trade exposure against emissive gain.** As the camera nears the phone, exposure falls while the screen's gain
  rises, and the bloom threshold follows the gain, so the screen blooms into the next scene without clipping
  (scenes 1, 13). A bright flash that settles over two seconds opens big reveals (scene 12).
- **Fog by hand.** Each shader mixes toward its own fog colour by `1 - exp(-distance·k)`, tinted warm near the
  travelling pulse.

## Many things in one draw call

- **Instancing with the animation in the shader.** Per-instance attributes carry seed, delay, brightness and
  speed. The shader does the motion from one time uniform. Examples: 24 radio wave shells, 66 attention arcs,
  60 number columns, 126 glass floors, 5,200 probability bars, 3,000 globe arcs.
- **Hash the phase.** The hyperlapse hashes `floor(uPhase)` per bar, so thousands of bars change height every
  loop with no CPU work.
- **Do the data on the GPU.** The temperature slider re-shapes 5,200 bars by changing two uniforms; the softmax
  is mirrored in JS so labels and picks agree with the picture (scene 9).
- **Text along a path.** Bake a spline into a float texture of arc-length samples, and let the vertex shader
  place each word's quad along it. The 212-word answer is one draw call (scene 11).
- **One mesh, many materials.** The data-centre aisle is one hand-built tunnel with a "part" attribute that picks
  the shading branch: floor, racks, ceiling, cable (scene 4).

## Procedural worlds (no assets)

- **Shade big planes instead of modelling.** The campus is a ground plane whose fragment shader draws halls,
  roads, fences and light pools from signed distance functions (scene 4).
- **Fake reflections analytically.** The polished aisle floor reflects the view ray and shades the rack wall where
  it lands, twice and offset for blur (scene 4).
- **Endless by period.** The rack pattern repeats every 1,024 racks (819.2 units), so the camera wraps its z there
  and the aisle never ends.
- **Same function in JS and GLSL.** Terrain height and rack ids exist in both, so objects placed by the CPU sit
  exactly on surfaces shaded by the GPU (scenes 3, 4).
- **Morph instead of cutting.** The sea floor curls onto a sphere in the vertex shader, and the planet appears
  under it (scene 3).
- **Data typed from memory.** The land mask is 45 rows of 4-degree latitude spans, typed in by hand, rasterised
  to a small texture and blurred. About 300 cities are listed by latitude, longitude and weight.
- **Inject effects into standard materials.** `onBeforeCompile` adds the radio wave's hairlines to every lit
  surface in the room, with a shared `customProgramCacheKey` so they share one program (scene 1).
- **Crisp lines at any distance.** `fwidth()` keeps grid lines one pixel wide and fades them before they alias.

## Text in 3D

- Draw text into a 2D canvas and use it as a texture. Lay screens out in fixed units (1024 wide) and scale with
  `setTransform`, so phones can use a smaller texture with the same layout.
- Redraw only on change: cache a key (the typed letters, a rounded percentage) and skip the redraw when it matches.
- Many labels: `k.text.labels` with per-label position, height, colour and alpha. Fade labels by distance, and
  mask them away from the clock corner (scene 6).
- A scrolling chat thread is one tall canvas under a second canvas of fixed chrome, composited in the shader
  (scene 13).

## Interaction

- **Guided, then free.** Every touchable scene runs a script that tells the story untouched. The first real input
  copies the scripted state into the user's state and takes over smoothly (`take()` in scene 6), and calls
  `k.ui.interacted()`. `enter()` resets it all for the next visit.
- **Crossfade selections through zero.** Old selection fades out in the first half, new one fades in in the
  second (state `{ a, b, m }`), so highlights never overlap (scene 7).
- **Hit-test in screen space.** Project each word's centre and extent with `k.ui.project`, and accept the nearest
  within 24 px (scene 7).
- **DOM controls in a scene panel.** A real `<input type="range">` or text field, with scoped CSS, from
  `k.ui.panel(html)`. Stop key events from reaching the film while typing. On phones, move the panel up when the
  keyboard opens and do not autofocus.
- **Interactive time runs on the wall clock.** When the viewer's own run plays (scene 14), use `performance.now()`
  for it, since the film's clock may be paused.

## Speed

- Build everything at load, hidden at opacity 0 or with `frustumCulled = false`, so the warm-up frame compiles it.
  Pool what an interactive run might show (36 chips, 36 columns, 96 arcs) and toggle visibility later.
- No allocation per frame: reuse vectors and option objects.
- Write to the DOM only when a value really changed (cache the last value per slot).
- Scale counts with `k.Q.n(count)`, canvas sizes and mesh detail with `k.Q.mobile`, and cull distant instances in
  the vertex shader.

## Continuity

- Pick each cut in the beat sheet, and build both sides of it. A `handoff` needs a screen or window in the old
  scene that the camera can fly toward, and the new scene composed as what is "inside" it. A `match` needs both
  scenes to put the same shape in the same place at the cut: check it with a shot of each side at the cut.

- When two scenes share a place, the second starts exactly where the first ended: scene 2 redraws scene 1's
  frozen phone, and starts its light, exposure and camera at scene 1's last values before easing away.
- Reuse builders through `k.shared` so a later scene is mostly data and choreography, not new shaders.
- Hand-authored data drives both the picture and its labels (the attention matrix, rows summing to 100; the word
  clusters; the pick script), so the picture is literally the data.

## More from the deck

- **Log-scale rides.** Camera distance `= exp(spline(t))`, with separate splines for offset, yaw, pitch, roll and fov
  on the same keys. Past a distance threshold, keep the camera at the origin and move the world instead, so floats do
  not lose precision at 10^14. Swap scenery by distance (room, landscape, Earth, Moon, stars).
- **Rescale the world instead of flying.** For 1.5^30, each domino is scaled by `exp(ln 1.5 × (i − focus))`, so
  the domino in focus is always about one unit tall and the camera barely moves.
- **Scale-honest materials.** Specify surface detail in real units (metres), so the same domino reads as wood at
  1 cm and concrete at 1 km.
- **Detail by pixel size.** Pass `uPx` (world units per pixel) to every procedural shader. Fade details by it, cull
  shapes under a few pixels, and collapse tiny shapes to their average colour.
- **Self-similar zooms.** An infinite dive through posters that each hold the next one, cycling 12 shaders, with a
  velocity-driven log-polar zoom blur. Calendars nested inside each hour of a calendar.
- **Exact distance-field text.** Compute a true signed distance field for a word once (in JS, or with a GPU jump flood),
  then reuse it for extruded 3D letters, liquid relief and particles that assemble the word.
- **Population as a pure function.** `sheetAt(cell)` says whether a sheet of paper exists in a grid cell and where.
  80,000 instances come from `gl_InstanceID` with no CPU buffers, and the same function places ribbons, light pools
  and point splats, so they always agree.
- **Two worlds, one camera, a scissor split.** The same geometry drawn twice with different uniform sets, each into
  its side of a draggable divider.
- **Cheap planar reflections.** Render the scene again from a camera mirrored across the water plane, at half
  resolution.
