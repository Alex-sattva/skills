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

1. **Story first, no code.** Pick the one concrete thing to follow and the meter. Write the beat sheet (one row
   per scene: name, label, meter range, seconds, the line, the small line, what we see, the touch). Read
   `references/story.md` for the shape and a worked beat sheet. Agree it with the user. For a big film, sketch
   three or four key frames and agree those too before building.
2. **Engine, with stub scenes.** Build the engine from `references/engine.md`: quality, HDR renderer, post chain,
   kit, director, overlay, input, test hooks, boot. Every scene starts as a stub (a drifting cloud of points and its
   line of copy), so the whole film runs end to end on day one. Get the transitions, text beats, clock and nav right
   here, once.
3. **Scenes against the contract.** Keep the source as `engine.js`, `scenes/NN-name.js`, `boot.js`, joined by a
   small build script into one HTML file. Each scene uses only the kit and `THREE`. Scenes are independent, so they
   can be written in parallel, one agent per scene (use `opus`, since the picture is the result). Give each agent
   the scene contract, the kit's comments, its beat sheet row, and the names of any `k.shared` builders it must
   define or reuse. Attach shared builders at the top level of
   their scene file, so build order does not matter.
4. **Sound.** One bed per scene plus a few named one-shots (`references/sound.md`).
5. **Check.** Contact sheets of every scene at three moments, on desktop and on the phone path (`?test&q=low`),
   through `window.FILM.seek` (`references/verify.md`). `FILM.state().errors` must be empty. Then watch it once
   with sound.
6. **Publish** with the Artifact tool when it is available (load `artifact-design` first). Without it, write the
   HTML file, open it in a browser, and give the user its path. Either way: three.js from cdnjs at an exact
   version, fonts from Google Fonts, everything else inline, so the one file works anywhere.

## Rules that make it work

- **A scene's picture is a function of `t`.** Cameras, fades and layouts are closed-form windows on `t`
  (`ease.io3(seg(t, a, b))`). This is what lets the film be scrubbed, re-entered, warmed up and tested. Use
  `s.crossed(time)` for one-shot events and sounds.
- **One sentence per scene**, plain enough for a twelve-year-old, with at most one warm italic `*word*`. Facts are
  rounded and sourced.
- **A tiny fixed palette**: near-black ink, warm paper text, one warm accent (outgoing, the question, the
  emphasis) and one cool accent (returning, the machine). Light is mostly made, not computed: additive glowing
  points and threads pushed above 1, caught by bloom.
- **Every cut is the same move.** The camera pushes forward through the old scene while a radial zoom blur
  crossfades into the new one, whose camera keeps moving forward and slows into place. Scenes that share a place
  hand over exactly (the next starts where the last ended).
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
- `references/engine.md`: file layout, quality, render and post chain, kit, scene contract, director, input, boot,
  test hooks.
- `references/techniques.md`: choreography, cameras, glow, instancing, procedural worlds, text in 3D, interaction,
  speed, continuity.
- `references/deck.md`: deck mode: beats, speaker notes, presenter tools, named transitions, the recap scene, offline
  packaging.
- `references/upgrades.md`: engine improvements from the deck: dithering, AgX, quality with hysteresis, parking,
  GPU text, headless tests.
- `references/sound.md`: the generative score, and the deck's pre-rendered sound bank.
- `references/verify.md`: contact sheets through `window.FILM`, and publishing.
