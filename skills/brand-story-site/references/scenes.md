# Scenes: project layout, content, the scene contract, the director

## Layout

```
index.html            the DOM shell: stage (canvas, captions, title, hint, choices, end, nav), Collection, top bar, loader, gate
src/content.js        EVERYTHING brand-specific: brand, palette, fonts, age gate, products, panels, collection, voiceover
src/scenes/*.js       one file per place; index.js lists them
src/scenes/common.js  builders shared by this story's scenes (the demo: lighthouse, beam)
src/kit.js            maths, ink materials, lights, sky, figure, hand, bottle, cloud, rock, sea
src/models.js         k.model: downloaded models from src/models.json, with ink materials per part (see models.md)
src/models.json       the record of every downloaded model: file, licence, credit (written by npm run model)
src/layers.js         2.5D: drawn cards, drawers (cloud, mist, rocks, cloak), figureCard, world frame, drift (see layers.md)
src/ink.js            the light + normal passes, the composite and the wipe (see ink.md)
src/director.js       time, transitions, captions, touch and choice beats, input, progress, seek
src/audio.js          generative ambience, one-shots, voiceover playback
src/collection.js     the Collection page markup
src/main.js           boot: renderer, pixel budget, build and warm-up, product stills, age gate, views, window.SITE
src/style.css         paper, ink, accent; captions, top bar, loader, gate, Collection, the portrait layout
scripts/verify.mjs    contact sheets at desktop and phone sizes, plus console errors and the model licence check
scripts/models.mjs    npm run model: find, get (download + Blender clean-up), list, check
scripts/prep_model.py the Blender step: decimate, strip textures, size, origin, export .glb
public/models/        the cleaned .glb files
```

A new site changes `content.js`, `index.html`'s font link, `src/scenes/`, and maybe `common.js`. Touch the
engine files only to fix or improve the engine, and then improve the skill's template too.

## `content.js`

- `brand`: `name`, `full`, `tagline`, `experience` (the two title-card lines), `ageGate` (or `null`),
  `palette` (`paper`, `ink`, `accent`), `fonts` (`display`, `caption`, `body` CSS families), `footer`
  (`email`, `social`, `legal`, `madeBy`, `note`).
- `products`: `id`, `name`, `kind`, `notes`, `size`, `text`, and `shape` (`h`, `r`, `shoulder`, `neck`) for
  `k.bottle`. For a product that isn't a bottle, write a builder in `common.js` and draw the stills with it.
- `panels`: each panel has these fields.
  - `id`
  - `scene` and `shot`
  - `dur`
  - `caption`: a string, or `{productId: string}` to branch on the choice.
  - `pos`: one of `tl`, `tr`, `bl`, `br`, `c`.
  - `frame`, `sound`, `title`, `end`.
  - `touch: {axis, hint, at}` with `holdAt`.
  - `choice: true` with `holdAt`.
- `collection`: `title`, `intro`, `ritualTitle`, `ritual[]`, `storyTitle`, `story`, `cta`.
- `voiceover`: `enabled`, `dir`, `ext`, `timestamps`.

## The scene contract

```js
export default {
  id: 'lamp',
  build(k) {                       // once, at load. Build EVERYTHING here; allocate nothing per frame.
    const scene = new k.THREE.Scene();
    k.lights(scene, { dir: [-6, 5, 7], key: .6, amb: .12, shadow: 6 });
    const sky = k.sky(scene, { top: .16, horizon: .42 });
    // ...meshes made with k.mat / k.flat, k.shadows(obj) on things that cast and catch shadows
    return {
      scene,
      hits: [{ id, obj, offset }],   // optional: 3D tap targets for the choice panel
      update(t, s) { },               // place everything for time t. Pure: same (t, s) -> same picture
      camera(t, cam, s) { },          // set position, lookAt, fov (reset to 45 and up=(0,1,0) each frame); call sky.follow(cam)
      look(t, s) { return { fog: [6, 30, .4], rays: [...s.project(lensPos), .8, 22] }; },  // ink settings
      pointer(e, s) { },              // optional: raw pointer events {type: down|move, x, y, dx, dy}
    };
  },
};
```

What `s` holds:

- `t`, `tPrev`, and `crossed(x)`, which is true on the frame that passes time `x`. Use it for one-shot sounds.
- `shot`, `portrait`, `aspect`, `offset` (which is `i × 10`, useful to de-sync waves between panels), and
  `products`.
- `choice` (a product id or `null`) and `choiceT` (seconds since the choice, on the choice panel).
- `touch` (0..1) and `touchDone`.
- `project(vec3)`, which returns `[x, y]` from 0 to 1 measured from the top left, for the panel's camera.

Several panels share one scene instance. The director calls `update` and `camera` for each panel it draws,
and during a wipe it draws two of them in the same frame. That only works because both are pure functions
of `(t, s)`. Never keep "last frame" state in a scene. Reset any real-time state on the panel's own
`s`.

## The kit (`k`)

These are the helpers every scene gets:

- **Maths:** `THREE`, `clamp`, `lerp`, `seg(t, a, b)`, `smooth`, `ease.{i2, o2, o3, io2, io3}`,
  `rng(seed)`, and `fitFov(fov, aspect, refAspect)`.
- **Ink materials:** `mat`, `flat`, `setTone`.
- **Light and sky:** `lights(scene, {dir, key, amb, shadow, shadowFar, mapSize})` returns `{key, amb}`.
  `shadows(obj, cast, receive)`. `sky(scene, {...})` returns `{mesh, set, follow}`.
- **Builders:** `figure({tone, accent})`, a hooded figure that faces −z, with `.update(t, wind)`.
  `hand({tone, sleeve})`, which reaches −x, with `.setCurl(0..1)`. `bottle(shape)`. `cloud(rand, {size, n,
  tone})`. `rock(rand, size, tone)`. `sea({size, segments, tone})`, with `.update(t, height, chop)`.
- **2.5D layers** (`layers.js`, see `layers.md`):
  - `card(draw, {w, h, anchor, tone, accent, lit, outline, res})` is a drawn cut-out plane, with
    `.sway(t, amount)`.
  - `inkTone(v)` and `inkAccent(v)` are the paint colours.
  - The drawers are `drawCloud(seed)`, `drawMist(seed)`, `drawRocks(seed, {grass})` and
    `drawCloak({pose, light, dark})`.
  - `figureCard({height, pose, light, dark, tone})`.
  - `frame({seed, weight, rect})` with `.place(cam, dist, rect)`.
  - `drift(t, amp, speed)` returns `[dx, dy]`.
- **Downloaded models** (`models.js`, see `models.md`): `model(id, {tone, accent, height, side, parts})`
  returns a group with `.part(materialName)` and `.pose(clip, t)`.
- **Content:** `products`, `palette`.

## The director

Time:

- Each panel's `t` runs from 0. It stops at `holdAt` while a touch or choice is waiting.
- Autoplay moves on when `t` reaches `dur`, except on the end panel.
- Transitions are a 0.95-second wipe. The outgoing panel keeps its time running through the wipe.

Input:

- **Next:** space, →, ↓, PageDown, Enter, scrolling down, swiping up or left, the › button, or a click or
  tap (on panels without a touch beat).
- **Back:** ←, ↑, PageUp, scrolling up, swiping down or right, or the ‹ button.
- **On a touch beat:** a drag fills `s.touch`.
- **On a choice beat:** a tap near a `hits` object picks it.
- **Anywhere:** M toggles sound.

Captions are built when a panel starts, so branched text uses the current choice. The top bar's
Experience and Collection toggle switches views, and the canvas stops drawing while the Collection page is
open.

## Test hooks (`window.SITE`)

`?test` skips the loader and gate, turns off CSS transitions, and pauses time. Then:

- `SITE.seek(i, t, { choice, touch, choiceAge })` jumps to panel `i` (counted from 1) at time `t`.
- `SITE.step(dt)` advances real time.
- `SITE.next()` moves to the next panel.
- `SITE.collection()` opens the Collection page.
- `SITE.state()` returns `{ panel, t, touch, choice, errors, w, h }`.
- `SITE.panels` and `SITE.products` list what exists.
