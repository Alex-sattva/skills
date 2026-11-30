# Checking the film

A film of fourteen scenes is too long to check by watching it after every change. The engine exposes
`window.FILM` so a headless browser can jump straight to any moment.

## What the engine does for tests

- `navigator.webdriver` (true under Playwright) or `?test` sets `TESTING`, which switches off adaptive
  resolution, so screenshots are stable.
- `FILM.seek(scene, t)` starts the film silently if needed, hides the loader, jumps to the moment and pauses.
  `s.crossed()` is false while seeking, so no one-shot sounds or events fire.
- `FILM.state()` returns `{ scene, t, w, h, mobile, hdr, ms, calls, errors }`. `errors` lists scenes whose
  `update` threw. `calls` counts the scene draw calls of the last frame (both scenes during a transition, post
  passes not included). `ms` is the smoothed frame time, but only outside test mode: under `TESTING` it stays 0.
- `?q=low` forces the mobile quality path on a desktop.
- A 390×844 window alone does **not** switch to mobile quality: the test is `max(width, height) < 820` or a coarse
  pointer. For the phone pass, load `?test&q=low`, or use a Playwright device profile with `hasTouch` and
  `isMobile`, so the shots show what phones really get (no MSAA, fewer bloom levels, no edge softness, smaller
  counts, "tap anywhere").

## The look gate

Fifteen scenes written in parallel come back as fifteen looks, and a one-line style rule does not stop it. So
before any scene is handed out:

1. Build two scenes fully, yourself: the human place (usually scene 1) and the hardest abstract scene (the one
   most likely to end up as grey boxes or thin lines in a void).
2. Shoot both, desktop and phone, and lay them beside the reference sheet (or the frames the user agreed in
   the story step). Show the user and agree them. Fix what they don't like now, while it is two scenes.
3. Move what the two share into `k.shared` look helpers that the other scenes must use: the sky, the dust,
   the light rig, the materials (glass, screen, cabinet, paper), the glow sizes, and the palette in use.
4. Give every scene agent those two frames as the standard to match, and the helper names.

## The contact sheet

`node shots.mjs --both` shoots every scene at three moments, after the line has landed (`early`, about 4.5 s
or a third in), the middle and just before the end, at two sizes: 1440×900 desktop, and 390×844 phone in
portrait on the mobile path (`?test&q=low`). It prints `FILM.state()` errors (they must be `[]`) and writes
one contact sheet per size. `--scenes 3,4` shoots only some, `--times early,mid,end` or numbers picks moments,
`--nocap` hides the captions, and `--cuts --at .3,.55` freezes the cut into each scene with
`FILM.seekCut(i, p)`. Set `BROWSER_EXE` and `BROWSER_ARGS` to use a browser you already have.

Measure frame time in a separate run without `?test`, on a real or throttled device.

Read both contact sheets and look hard. Check:

- Nothing is black or flat. Every frame has a gradient sky or a glow.
- The line of copy never covers the subject, on the phone too.
- The phone layout is composed, not a cropped desktop frame (cameras widen the fov in portrait).
- `errors` is empty, and the draw-call count per scene is sane. Most scenes are built from a handful of instanced
  or batched draws, so a scene with hundreds of calls has probably skipped instancing somewhere.

## The picture checks

A contact sheet that looks fine can still fail the story. Every one of these slipped past a sheet that the
building agents had passed. Check them on purpose:

1. **The blind caption test.** Shoot the mid frame of every scene with captions hidden:
   `node shots.mjs --both --times mid --nocap --out shots-nocap`. Give only those frames to a fresh agent
   (`opus`) that has not seen the beat sheet or the lines. Ask it: "For each scene, write the one plain sentence
   this picture is saying, and name the one thing it shows." Then compare its sentences with the real lines.
   A scene whose guess misses the idea fails, and so does one where it names a different hero. Don't ask
   yourself instead: the agent that wrote the line will always read it into the picture. Also check the hero
   fills at least a third of the frame.
2. **The carried thing.** In the shots, point at it scene by scene, in full or as its stand-in. Also count the
   scenes where it is printed in full: more than the beat sheet marks is a failure too. Its absence is a failure unless the beat
   sheet says so.
3. **Phone versus desktop.** Lay each phone frame next to its desktop frame. The phone frame must be
   recomposed (subject re-centred, widened, rearranged into a column), not the desktop frame cropped. Fail a
   scene whose subject runs off the edge or whose words are too small to read.
4. **The cuts.** Freeze each cut at about 30 % and 55 % with `FILM.seekCut(i, p)` and shoot it. Check it is the
   cut the beat sheet asked for, and that a `match` really lines up and a `handoff` opens out of the thing it
   names.
5. **One style.** Look at the sheet as a whole. A scene that looks like it belongs to another film fails.
6. **Type.** Run the check at the end of `references/type.md` on every frame: at most four type styles, at most
   about twenty words outside the line, no letter-spaced capitals, no bracketed sources, no instructions.

## The fresh review

Then give the beat sheet, the story checks and the contact sheets (with and without captions) to a fresh
reviewer, an `opus` agent that has not seen your reasoning. Ask it to compare each scene against its row and say
what fails, worst first. Fix what it confirms. Your own review is anchored on what you meant to build.

Then ask the user to play it once end to end with sound, on a real phone too. You can't hear it or hold
the phone, so don't call it done until they have.

## Publish

It is one HTML file, published with the Artifact tool where that exists, or simply opened in a browser and shared
as a file or on any static host. three.js comes from cdnjs at an exact version. Fonts come from Google Fonts.
Everything else is inline. The original is about 390 KB, far below the Artifact tool's 16 MB limit.
