# Ink: how a 3D scene becomes a drawn panel

All of it lives in `src/ink.js` (the passes) and `src/kit.js` (materials and builders).

## The pipeline

1. **Light pass.** The scene renders with its own Lambert or Basic materials into a half-float target.
   Green holds how lit the surface is. Blue is green times (1 − accent). So the accent mask is
   `1 − blue/green`, and it comes free with the same draw. Shadows come from one directional key light with
   a hard shadow map (PCF), because crisp shadow shapes hatch well.
2. **Normal pass.** The same scene with a normal material swapped onto every visible mesh: view-space normal
   in RGB, and 1/depth in alpha. Cut-out cards get a version that keeps their map and alphaTest, so their
   outline follows the drawn edge (see `layers.md`). 1/depth is used because it is linear across a flat plane in screen space. So the outline test
   (the Laplacian of 1/depth) ignores floors and the sea, and fires only at real silhouettes and steps.
3. **Composite** (one full-screen shader), in this order:
   - **Tone.** The light value, gamma-shaped, pushed to paper by depth fog, nudged by `look.tone`.
   - **Hatching by band.** Above about 0.75 light it is clean paper. Then one stroke family, then a second
     crossing it, then a third, then solid ink below about 0.15. Each stroke family is screen-space parallel
     lines, 5–6 CSS px apart, with a slow wander, its own weight per stroke, and breaks in the lighter bands.
   - **Stroke direction.** Floors, the sea and the sky (view normal facing up, or the sky) take horizontal
     strokes, like an engraving. Everything else is diagonal. This one rule does a lot of the "drawn" feel.
   - **Outlines.** Breaks in 1/depth, normal breaks, and accent boundaries, sampled at a slightly jittered
     radius so the line wobbles. Fog fades them.
   - **Accent fill.** The accent replaces paper under the mask. Strokes over it are a dark red-black.
   - **Light rays.** Paper-white spokes from a screen point that bleach the hatching (`look.rays`).
     `look.rayDepth` limits them to things behind a subject, so a figure stays a silhouette against the
     light.
   - **Panel frame.** Paper outside a rectangle, with a wobbly ink border (`panel.frame` in `content.js`).
   - **Boil.** The stroke pattern jumps a few pixels eight times a second, like redrawn animation frames. It
     is seeded from `t`, so test shots are stable.
   - Paper grain, a faint vignette, film grain.
4. **Wipe.** Between panels, both composites render to targets, and an ink-bleed edge sweeps across: a
   noisy diagonal front with a dark rim. It plays left to right going forward, and right to left going back.

## Materials and tone

- `k.mat(tone, { accent, flat, side })`: a lit surface. `tone` 0.9 is near-white paper when lit, 0.6 is mid
  grey, and 0.3 is dark cloth. `flat: true` gives faceted shading, so every facet gets an outline (use it for
  rocks).
- `k.flat(tone, { accent })`: unlit. Use it for skies, glowing things, beams, window slits, and the sun disc.
- `k.setTone(material, tone, accent)` changes it later without allocating anything.
- The sky: `k.sky(scene, { top, horizon, accentTop, accentHorizon })`, then `.set(...)` every frame and
  `.follow(cam)` in `camera()`. A storm is `top .16, horizon .6`, which comes out black at the top and
  struck with horizontal lines at the horizon. A dawn is `top .94, accent 1`, a flat accent sky.
- Never set a colour any other way. A raw `new Color('#ff0000')` breaks the accent encoding.

## The look knobs (returned by a scene's `look(t, s)`)

| key | default | what it does |
|---|---|---|
| `fog` | none | `[near, far, amount]`: things fade toward paper with depth. Mist, distance, atmosphere |
| `tone` | 0 | −0.1 makes the panel darker and heavier, +0.1 lighter |
| `hatch` | 1 | Stroke spacing scale. 1.3 is coarser, 0.8 finer |
| `weight` | 1 | Stroke weight |
| `edge` | 1.4 | Outline radius in CSS px. Use 1.6 for close-ups, 1.2 for busy wide shots |
| `rays` | none | `[x, y, amount, spokes]`, with x and y from 0 to 1 from the top left. Use `s.project(vec3)` to aim at a 3D point |
| `rayDepth` | 0 | Rays only bleach what is farther than this |

## Composition with primitives

Prefer drawn figures (`k.figureCard`, see `layers.md`). The 3D `figure()` is one lathe from hem to hood, with a cape bulge, a hood whose point falls down the
back, a back fold, and two sleeves. `hand()` is capsules on a sleeve. They look right only if you frame them
the way a comic artist would:

- **From behind** (the figure faces −z, so put the camera at +z). The hood and cape carry it.
- **In silhouette** against something bright: a lit lens, rays, an accent sky. Use tone 0.3 or lower, and
  set `rayDepth` so the rays don't bleach the figure.
- **Small in the frame**, high on a stair or far on a shore. The shape reads, the detail doesn't matter.
- **The hand close up** for the touch beat, entering from the edge of the frame, gripping something hard
  and simple (a wheel, a handle, a rope).
- **Never a face.** Never a full figure lit from the front, close to the camera.
- Strong shapes beat detail: a striped tower, a circle of sun, a spiral stair seen from below, a round lens
  in brass bands. Pick one big shape per panel.
- Big areas of solid ink (a roof, the night sky, a silhouette) make the hatched areas sing. Every panel
  should have some clean paper, some hatching, and some solid black.

## Failures we hit, and their fixes

- **The whole frame is mid-grey hatching ("pencil sketch").** The tones are too even and the bands too
  soft. Light the key subject brightly, darken the rest, keep the bands narrow, and use horizontal strokes
  on level surfaces.
- **A big circle or dome in the sky.** The sky sphere was too close, so its edges fell under the "sky
  depth" threshold (view depth = distance × cos θ). The kit's sky is 2500 units with the threshold at 900.
  Cameras need `far` of at least 3000.
- **A room seen from outside on phones.** The camera backed out through a BackSide wall. Inside rooms, widen
  `fov` with `k.fitFov(f, s.aspect, .95)` instead of moving the camera back.
- **A "ball head" figure.** A separate sphere on a cone reads as a peg doll. Keep the hood part of the
  same silhouette.
- **A lens or object reads as a blob.** Add a few structural lines (bands, posts, a rim) in a darker tone.
  Outlines need edges to grab.
- **Everything is red.** The accent is on too many surfaces. Take it back to one or two things.
- **Sky turns into scribbles.** Keep sky tones either clearly dark (black at the top) or clearly light. The
  midtones in between are where the noise shows.
