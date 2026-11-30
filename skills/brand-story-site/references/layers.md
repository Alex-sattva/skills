# Layers: the 2.5D half

Solid 3D gives real perspective, shadows and light. Flat drawn layers give the hand-drawn look of the best sites
in this format: cut-out clouds, mist bands, rock ledges and drawn people, set at different depths so they slide
past each other as the camera drifts. Use both in the same panel. All the helpers live in `src/layers.js` and
reach scenes as part of `k`.

## Cards or solid 3D?

| Use a drawn card for | Use solid 3D for |
|---|---|
| people (a figure seen from behind, a silhouette, an arm), clouds, mist, smoke, foliage, far skylines, foreground rocks and grass | the product (it must turn and catch light), architecture you move through (stairs, rooms), objects the viewer touches (a crank, a door), the sea and the ground |
| anything that faces the camera and never turns away | anything the camera circles or that turns more than about 25° |
| shapes whose drawing matters more than their volume | shapes whose shadows and perspective matter |

A card is a flat plane. If it turns more than about 25° to the camera, it shows. Keep cameras mostly
square to cards, or turn the card toward the camera (`card.rotation.y`).

## How a card works

`k.card(draw, { w, h, anchor, tone, accent, lit, outline, res })` paints a canvas with `draw(ctx, W, H)` and
puts it on a plane. That plane is alpha-tested at 0.5 and faces +z.

- **Alpha is the shape.** Paint only where the thing is.
- **Grey is tone.** Use `k.inkTone(v)`. The ink pass hatches it like any lit surface: 0.95 is paper, 0.5 is
  two stroke directions, 0.15 is solid ink. Paint shading as tone (gradients, darker folds, a shadow under a
  cape) and the hatching follows your drawing.
- **Black is an ink line.** Use `k.inkTone(0)`. Draw folds, seams and cracks as dark strokes and they come
  out as solid ink lines.
- **The accent is "yellow".** `k.inkAccent(v)` paints `rgb(v, v, 0)`, and the ink pass reads blue 0 as the
  accent mask. Use it for the bottle in a drawn hand or a lantern on a drawn figure.
- If `draw` returns a `Path2D`, that silhouette also gets an ink outline (`outline` is px at 1024 on the long
  side; 0 turns it off). The ink pass also outlines the card where it meets anything behind it.
- **The outline follows the drawn edge, not the rectangle.** The normal pass gives every card its own normal
  material with the card's map and alphaTest (see `ink.js`). If you write a custom card material, keep
  `map` + `alphaTest > 0` on it, or it will outline as a rectangle.
- `lit: true` uses Lambert lighting with a fake rounded normal map, made from the blurred alpha. Light then
  models the card like a pillow, darker on the side away from the key. Unlit (the default) is exactly the
  painted tone, which is usually what you want for figures.
- `tone` multiplies the whole drawing. Use it to push a figure into silhouette against bright light.
- `card.sway(t, amount)` bends the lower part sideways (hems, grass, banners). It is a pure function of `t`.
- Canvases are made once in `build()`. Never redraw a card per frame.

## Drawers that come with the kit

- `k.drawCloud(seed, { puffs, top, bottom })`: comic puffs. Only the outer edge is inked (stroke first, then
  fill), it is shaded darker underneath, with a few puff lines. Use it with `outline: 0`.
- `k.drawMist(seed, { tone })`: a long low hill of mist with only its top edge inked. It has no hard ends.
- `k.drawRocks(seed, { tone, grass })`: a dark ridge rising from the bottom corners, with cracks and
  optional grass.
- `k.drawCloak({ pose: 'stand' | 'drink', light: 'left' | 'right', dark })`: a hooded, cloaked figure from
  behind. It has a cape edge, a hood seam, folds (dark valley, light ridge, ink line), a hem shadow and a rim
  of light on the lit side. `'drink'` raises the right sleeve to the mouth with an accent bottle.
  `k.figureCard({ height, pose, light, dark, tone })` wraps it, feet at the origin.

To draw a new figure or prop, copy `drawCloak`. Use a normalised coordinate helper (`X(x)`, `Y(y)` from −1..1
and 0..1), build the silhouette from `bezierCurveTo` segments, fill a tone gradient, clip to the silhouette,
paint the shadows, then ink the few lines that explain the form. Keep it simple: a strong silhouette with
four or five interior lines reads better than detail. Draw people from behind or in profile, as a
silhouette, or as a hand and sleeve. Never draw a face.

## Depth and parallax

- **Space the layers by distance, roughly doubling.** For example 45, 95, 170, 300 units for clouds, and
  6–20 for foreground. On screen, a layer moves in inverse proportion to its distance. So doubling the
  distance halves its slide, and the layers separate clearly.
- **Size by distance.** Scale far cards up so they still read (the demo's clouds grow by 1.6× per layer).
  Fog in `look.fog` lightens far layers, which gives atmospheric depth for free.
- **Drift the camera sideways, slowly.** `k.drift(t, amp, speed)` returns a pure-function `[dx, dy]` to add to
  the camera position. Use 1–2 units for wide shots, 0.2–0.3 for close shots near a figure. Keep the
  `lookAt` mostly fixed, so far layers stay still and near ones slide.
- **A camera moving forward gives depth parallax too.** Near cards grow and pass the edge of the frame,
  while far ones barely change. Put one card close (a rock ledge, a branch) so it sweeps out of the frame
  near the end of the panel.
- **Check it with close times:** `npm run verify -- --desk --panels 1,2 --times 1,3.5,6`. Near layers should
  move clearly more than far ones between the three frames.

## The comic frame in the world, and the break-out

`k.frame({ seed, weight, rect })` is a paper sheet with a window and a hand-inked border. Call
`frame.place(cam, dist, rect)` at the end of `camera()`, after position, `lookAt` and fov. It sits `dist` in
front of the camera and exactly fills the view.

- Anything **closer than `dist`** draws over the paper and the border. That is the break-out: a hood over
  the top edge, a hand reaching out of the panel.
- Anything **farther** shows only through the window.
- `rect = [x0, y0, x1, y1]` is the window, in screen fractions from the top left. It is redrawn only when
  the rect or the aspect changes.
- **To stage a break-out**, put the subject just in front of the frame (the demo uses the figure at about
  2.8, the frame at 3.6). Set the window's top edge about 0.05–0.1 below where the subject's top lands on
  screen. Let the subject's lower part run off the bottom of the screen, or across the bottom border.
- Don't also set the panel's shader `frame` in `content.js` on a panel that uses a world frame.
- **On portrait phones**, lower the window's top (the demo uses 0.3 against 0.17 on desktop), move the
  camera so the subject sits near the middle, and widen the lens with
  `k.fitFov(f, s.aspect, .7)`.

## Portrait framing

- Cards don't care about aspect. The composition does. In portrait, narrow wide layers by moving the camera
  closer to the subject's x (not by backing off), so the subject stays big.
- Make cloud and mist cards wide enough that a slow drift never shows their ends at either aspect.
- Phones get the same layers and the same parallax. Never drop layers for phones. They are cheap: one
  textured quad each.

## Gotchas

- **A card outlines as a rectangle.** Its material has no `map`, or `alphaTest` is 0. The normal pass then
  can't cut it.
- **A light fringe around a card.** You painted soft (anti-aliased or blurred) alpha. alphaTest cuts at 0.5,
  so keep shapes crisp. Put softness in tone, not in alpha.
- **The figure looks like a pale ghost.** The painted tones are too light. A coat should be painted at
  0.2–0.5, so the hatching has something to bite on, with a rim of light on one side for shape.
- **Mist or rocks show hard vertical ends.** Draw the shape so it rises from the bottom corners, and ink only
  the top edge.
- **Cards disappear at grazing angles, or look thin.** Turn them toward the camera, or use 3D for that
  object.
