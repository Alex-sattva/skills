# Deck mode: a 3D talk a presenter drives

The second source, "The Last Boring Slide", uses the same idea for a live talk. A person on stage clicks through 13
slides. Each slide is a real-time 3D scene with a few steps ("beats"), and each beat has a speaker note. It opens as
a deliberately dull PowerPoint ("The Future of AI", Arial, a bulleted agenda) that then breaks into 3D. It ends on a
stock "Any questions?" slide that types "What do you want?" and tilts by one degree.

Use deck mode when a person will talk over it. Use film mode (the rest of this skill) when the viewer watches alone.
Most of the engine is shared. This file covers what changes.

## What changes from film mode

| | film | deck |
|---|---|---|
| who moves it on | the viewer (space, tap) | the presenter (clicker, keys) |
| the story's words | one caption line per scene, on screen | spoken from speaker notes; the slide shows only big text |
| time inside a scene | seconds since the scene began (`t`) | per-beat progress (`p[beat]`, 0 → 1) |
| going back | re-enters the previous scene | rewinds the beat smoothly, or plays the transition backwards |
| corner meter | a clock | a page number |
| network | three.js from cdnjs, Google Fonts | everything inlined: three.js, fonts, thumbnails (works on venue wifi) |

## Beats

A slide declares its beats and one note per beat:

```js
{ id: 'boat', title: 'Anchor', enterWith: 'fold',
  hud: { color: '#fff', font: 'monoMed' },         // color/font can be functions of state, so the page number stays readable
  beats: [ { dur: 4, delay: 2.2, hold: 2.5, page: '233' }, { dur: 6, hold: 3.5, page: '610' }, … ],
  notes: [ 'This is how most of us forecast…', 'Psychologists call it anchoring…', … ],
  create(i) { … return { update(s), render(dt, s), pointer?, enter?, portal? } } }
```

- Each beat's progress `p[b]` climbs at `dt / dur` once its `delay` has passed. Earlier beats catch up three times
  faster. A beat the presenter stepped back from falls at 2.4× speed. So going back rewinds the animation smoothly
  instead of snapping.
- `p` is a running state, not a pure function of time. To jump to a moment, the engine replays the beats at a fixed
  1/60 s step. That is deterministic, so tests still work.
- Slides read helpers on the state: `s.at(b)` (seconds into beat b), `s.k(b, t0, t1, ease)` (an eased 0 → 1 ramp
  between two seconds inside beat b), `s.since(b)`, `s.dir` (+1 forward, −1 back), `s.dt`, `s.enter`, `s.exit`.
- `hold` is how long autoplay waits after a beat finishes. The presenter normally ignores it.
- Navigation rules worth copying: a click during a transition speeds it up 3.5× and queues the next step, so fast
  clicking never drops input. "Back" at a slide's first beat plays that slide's entry transition in reverse at 0.55×
  speed and lands on the previous slide's last beat with all its beats complete.

## Presenter tools

- **Notes panel** (`N`): the current beat's note, elapsed time (starting at the first click), and "slide 4/13 –
  beat 2/3". Notes carry stage directions in brackets: "(Say it flatly. Let the slide be boring. Wait.)"
- **Speaker window**: `window.open` a plain page that mirrors the notes and timer. Key presses in it are forwarded to
  the deck, so the presenter can drive from the laptop screen while the projector shows the slides.
- **Overview grid**: thumbnails of every slide to jump to. Bake the thumbnails headlessly and embed them as JPEGs.
- **Deep links**: the URL hash follows every step (`#questions-3`, via `history.replaceState`), and opening a link
  starts there. Rehearsing slide 9 no longer means clicking through 8.
- **Black screen** (`B` or `.`), an idle cursor that hides after 2.2 s, fullscreen, a help card.
- Keys in the source: → ↓ space PageDown Enter = next; ← ↑ PageUp Backspace = back; Home and End; `N` notes,
  `P` speaker window, `O` overview, `A` autoplay, `M` sound, `F` fullscreen, `B` or `.` black, `?` help. Key repeat
  is ignored, so holding a clicker button does not skip slides.

## Transitions as a named set

Each slide names how it enters (`enterWith: 'fade' | 'portal-in' | 'portal-out' | 'fold' | 'wash' | 'flaps' |
'slam' | 'daybreak' | 'line' | 'tear'`). A transition is `{ dur, create(ctx) → { render({ A, B, p, out, a, b }) } }`,
where A and B are the two slides drawn to offscreen targets. Some are real simulations, not dissolves: "tear" rips
slide A in half like paper with fibres and flying scraps; "line" squeezes A into a vibrating thread that B grows out
of. A slide can supply its own geometry (`portal.in()` returns four screen corners), so the camera flies into a
specific picture inside the next scene. Each transition name also picks a matching sound. "Slam" has an impact
moment that the next slide uses to shake its paper.

## The recap scene

The engine keeps the last rendered frame of every slide as a texture (`i.snapshots[id]`). The second-to-last slide
hangs all of them as framed pictures along an exponential curve and rides back down it: "That was the whole talk,
on one curve." It falls back to the embedded thumbnails when a slide was skipped.

## Packaging

The deck is built from source modules with a bundler (esbuild) into one HTML file of about 5 MB. three.js is
inlined with its MIT licence comment, nine fonts are base64 `@font-face` data, and thumbnails are base64 JPEGs. Use
this when the talk must work offline. Watch the 16 MB Artifact limit.
