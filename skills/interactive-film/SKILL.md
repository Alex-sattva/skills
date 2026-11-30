---
name: interactive-film
description: Builds an "interactive film" Artifact — a full-screen, scene-by-scene 3D explainer in one HTML file (three.js, WebGL bloom and grain, generative WebAudio score) that follows one concrete thing through a whole process, one line of copy per scene, a running meter like a clock, a few scenes the viewer can touch, and a quiet ending that hands it to the viewer. Also covers deck mode — the same engine as a 3D slide deck a presenter clicks through during a live talk, with beats, speaker notes, a speaker window and deep links. Use when the user wants an interactive film, a cinematic 3D talk or keynote deck, a cinematic or scrollytelling 3D explainer, "something like The Longest Second", or to show how a system works by following one request, parcel, payment or particle through it. Not for dashboards, ordinary 2D slide decks (use the Slides artifact type), or a single 3D scene without a story.
---

# Interactive film

One HTML file that plays like a short film. The viewer presses space or taps to move through 10–16 scenes. Each
scene is a real-time 3D place with one plain sentence on screen. A meter in the corner (a clock, a distance, a
count) runs across all of them, so the scenes read as one journey. Some scenes can be touched. Sound is made live
in the browser. Nothing is loaded but three.js and three web fonts.

The model is "The Longest Second": a question typed at 3:07 AM, followed from the thumb through radio, a sea
cable, a data centre, tokens, meaning-space, attention, 126 layers and a dice roll, back to the phone, out to
the whole night Earth, and home at 3:08 AM. About 390 KB, one module script, 14 scenes.

## Two modes

- **Film**: the viewer watches alone and moves on with space or a tap. The words are on screen, one line per scene.
  The model is "The Longest Second".
- **Deck**: a presenter clicks through it during a live talk. The words are spoken from speaker notes, and each slide
  has a few beats. The model is "The Last Boring Slide" (`references/deck.md`).

Ask which one if the request does not say. The engine, the scene contract and the techniques are shared. Take the
improvements in `references/upgrades.md` in both modes.

## How to build one

1. **Story first, no code.** Pick the one concrete thing to follow, the meter, the thesis, a one-line style
   rule, and where the objects come from: drawn in code (the default), open models from Poly Haven or Sketchfab,
   or models Claude builds in Blender, or a mix by scene. Ask the user when the request doesn't say; realistic
   objects need one of the last two (`references/models.md`). Write the beat sheet: one row per scene, with the columns in `references/story.md`, including where the
   carried thing is, the hero image and how we get into the scene. Run the story checks there, then agree the
   sheet with the user.
2. **Scaffold from the template.** Run `node <this skill>/scripts/new-film.mjs <folder>`. The template is a
   working engine, not an example: `engine.js` (renderer, post chain, kit, director, the four cuts, overlay,
   input), `boot.js`, `build.mjs`, `shots.mjs`, `template.html`, `film.json` (title, palette, meter, shared
   copy) and `meta.json` (one row per scene). Do not rewrite the engine. Fill `film.json` and `meta.json` from
   the beat sheet, run `node build.mjs`, and every scene plays as a stub from the first minute. Change
   `engine.js` only to fix or extend it, and then improve this skill's template too. `references/engine.md`
   explains it.
3. **Agree the look before anything fans out.** Build two scenes fully, yourself: the human place (usually
   scene 1) and the hardest abstract scene. Shoot them beside the reference sheet, show the user, and agree
   them. Then move what they share into `k.shared` look helpers: the sky, the dust, the materials, the light
   rig, the palette in use. See "The look gate" in `references/verify.md`.
4. **The other scenes, against the contract and the look.** One file per scene in `scenes/NN-name.js`, using
   only the kit, `THREE` and the look helpers. Scenes can be written in parallel. Give each agent a run of
   three or four neighbouring scenes, so one agent builds both sides of each cut. Use `opus`, since the
   picture is the result. Give each agent the scene contract, the kit's comments, its beat sheet rows, the
   agreed frames, and the names of the `k.shared` helpers to reuse. Attach shared builders at the top level of
   their scene file, so build order does not matter.
5. **Sound.** One bed per scene plus a few named one-shots (`references/sound.md`).
6. **Check.** `node shots.mjs --both`, then `--nocap` and `--cuts` (`references/verify.md`).
   `FILM.state().errors` must be empty. Then the picture checks. The main one is a blind caption test: a fresh
   agent sees only the frames with captions hidden and guesses each scene's line, and a scene it can't read
   fails. Last, give the sheets and the beat sheet to a fresh reviewer (`opus`). Then ask the user to watch it
   once with sound, on a real phone too, since you can't.
7. **Publish** with the Artifact tool when it is available (load `artifact-design` first). Without it, open the
   HTML file in a browser and give the user its path. Either way: three.js from cdnjs at an exact version,
   fonts from Google Fonts, everything else inline, so the one file works anywhere.

## Rules that make it work

- **A scene's picture is a function of `t`.** Cameras, fades and layouts are closed-form windows on `t`
  (`ease.io3(seg(t, a, b))`). This is what lets the film be scrubbed, re-entered, warmed up and tested. Use
  `s.crossed(time)` for one-shot events and sounds.
- **One sentence per scene**, plain enough for a twelve-year-old, with at most one warm italic `*word*`. Facts are
  rounded, and their sources live in the help card, not on screen.
- **Two faces, few words.** The serif speaks the lines; Inter carries everything small, in sentence case; mono
  only on a machine's screen inside the scene. One short fact under a line, no instructions, no letter-spaced
  capitals, a wordless nav (`references/type.md`).
- **A tiny fixed palette**: near-black ink, warm paper text, one warm accent (outgoing, the question, the
  emphasis) and one cool accent (returning, the machine). Light is mostly made, not computed: additive glowing
  points and threads pushed above 1, caught by bloom.
- **One signature cut, and other cuts that mean something.** The default cut (`push`) flies forward through
  the old scene while a radial zoom blur crossfades into the new one. Keep it for "going deeper". At least a
  third of the cuts must be something else, chosen in the beat sheet's "how we get here" column: a `handoff`
  (a screen or object in the old scene opens into the new place), a `match` (the same shape in the same spot
  carries across), or a `pullback` (the camera backs out to reveal a bigger place). Scenes that share a place
  hand over exactly (the next starts where the last ended).
- **Follow one thing, present but not printed.** When the story is a journey (a process, a request, a
  history), one thing travels through nearly every scene, so the film reads as one journey and not as a list
  of topics. Show it in full in only a few key scenes and as a simple stand-in (a warm pulse) in the rest.
  When there is no journey (a pitch, separate ideas), use a recurring object that returns a few times, or none.
- **Every scene has one hero image** that explains the line with the words hidden, and fills at least a third
  of the frame. Hold to one visual style, and save the closing image for the end.
- **Never a flat black frame.** Every scene has a gradient sky and some drifting dust for depth.
- **Touchable scenes also play untouched.** A script tells the story. The first real input takes over smoothly.
- **Build everything at load.** Then warm up every scene (draw at three moments, compile, upload textures) behind
  a loader with real progress, so no scene stutters on first visit. When the browser blocks sound (usually), ask
  with two buttons: "Play with sound" and "Play without sound".
- **Phones are a first-class screen.** A pixel budget instead of device pixel ratio, adaptive resolution, smaller
  counts through `Q.n`, and a composed portrait framing for every scene.
- **Keys and accessibility.** Space and arrows, swipe, `A` autoplay, `F` fullscreen, `M` sound, `?` help. The
  canvas has an `aria-label`. `prefers-reduced-motion` softens the transition warp.
- **Original work.** Use the architecture and techniques here, with your own story, scenes and code. Do not copy
  the source film's code, copy or scenes.

## References

- `references/story.md`: the story shape, copy rules, interactive scenes, the beat sheet and the worked example.
- `template/`: the working engine and build, shots and scaffold scripts (start here, via `scripts/new-film.mjs`).
- `references/engine.md`: how the template's engine works: quality, render and post chain, kit, scene contract,
  director and cuts, input, boot, test hooks.
- `references/techniques.md`: choreography, cameras, glow, instancing, procedural worlds, text in 3D, interaction,
  speed, continuity.
- `references/deck.md`: deck mode: beats, speaker notes, presenter tools, named transitions, the recap scene, offline
  packaging.
- `references/upgrades.md`: engine improvements from the deck: dithering, AgX, quality with hysteresis, parking,
  GPU text, headless tests.
- `references/models.md`: the three art sources, the models script, Blender-made models, `k.model` and its
  looks (real, tone, glow), size, licences and credits.
- `references/type.md`: the on-screen type system: two faces, the small line, callouts, labels, and the check.
- `references/sound.md`: the generative score, and the deck's pre-rendered sound bank.
- `references/verify.md`: the look gate, contact sheets through `window.FILM`, the blind caption test and the
  other picture checks, the fresh review, and publishing.
