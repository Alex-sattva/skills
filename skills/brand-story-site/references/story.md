# Story: the format and the beat sheet

## The shape

Every site in this format follows the same arc. Change the world, keep the shape.

1. **Loader.** Shows the brand name and a real progress bar while scenes build and warm up.
2. **Age gate** (if needed). "Are you of legal drinking age?" The click on Yes is also the gesture that
   unlocks sound. Without a gate, the loader shows "Enter with sound / Enter without sound".
3. **Title card.** "The <Brand> Experience" in the display font, over a quiet establishing shot.
4. **The world** (2–3 panels). A lonely place, a figure, something missing. Keep it wide, calm and mostly
   dark.
5. **The approach** (2–3 panels). The figure goes toward the thing that will change it: a climb, a walk,
   a door.
6. **The touch beat** (1 panel). The viewer does the decisive action by holding and dragging: turning,
   pulling, opening, reaching. The light, or the accent, arrives here.
7. **The reveal** (1–2 panels). The products appear, lit by that light.
8. **The choice** (1 panel). The viewer picks a product. From here, captions branch by product.
9. **The transformation** (1 panel). The figure tastes, smells or wears it. The accent takes over the
   frame.
10. **The climax** (1 panel). The world itself changes: a storm breaks, walls lift away, the sky turns the
    accent colour.
11. **The end** (1 panel). One short line ("The long evening is *yours*."), then "Explore the collection"
    and "Watch again".

That makes 10–16 panels, each 6–10 seconds: about two to three minutes in all. A panel's `dur` is how long
autoplay waits before moving on. With a voiceover, it is at least the clip's length plus a second.

## Copy rules

- One or two sentences per panel, in present tense, in third person, about a single figure: "She climbs.
  Two hundred steps, one breath at a *time*."
- Exactly one `*keyword*` per caption. It is shown in the accent colour. Pick the word that carries the
  feeling, not the brand name.
- Concrete things only: steps, a lens, salt, a storm. No marketing adjectives ("premium", "crafted",
  "elevated").
- Name the product's flavours only after the choice, and only in that product's branch.
- Don't put the brand name in the story. It belongs on the title card, the bottle labels and the
  Collection page.
- Claims about a real product (ingredients, strength, origin, awards) come from the client. Never invent
  them. For the demo, invented is fine.

## The touch beat

- Give the hint chip a short verb phrase: "Hold & move", "Drag to open", "Pull".
- The panel plays to `holdAt` and waits. Dragging fills `s.touch` from 0 to 1, and the scene draws
  everything from `s.touch`: the crank angle, how far the door is open, how much light there is. At 1 the
  panel goes on, and a `flare` sound plays.
- Next, space or scroll fills it with a scripted take over about 1.8 seconds. Nobody gets stuck.
- Use one, at most two, of these beats. More than that turns the story into a chore.

## The choice

- Put up one button per product, plus the 3D bottles as tap targets. The panel waits at `holdAt`. Next
  picks the middle product.
- In `content.js`, a caption can be an object keyed by product id. Every panel after the choice can branch
  that way. Scenes read `s.choice` to change the picture, for example which bottle rises.
- Keep the branches the same length, so timing and layout don't jump.

## Beat sheet template

Agree this table with the user before writing any code.

| # | id | scene · shot | s | caption (one *keyword*) | what we see | touch / choice |
|---|---|---|---|---|---|---|

## The demo's beat sheet (Morrow)

| # | id | scene · shot | s | caption | what we see | touch / choice |
|---|---|---|---|---|---|---|
| 1 | title | sea · title | 7 | (title card) | Misty sea from high up: drawn mist bands and clouds in layers, drifting | |
| 2 | storm | sea · wide | 8 | Out past the last chart, a storm has swallowed the *light*. | Low over the waves, the striped tower, layered cloud cards, a grassy rock sliding past. Comic frame | |
| 3 | keeper | shore · back | 8 | For three nights the keeper has watched the tower stay *dark*. | Drawn hooded figure from behind, her hood breaking out over a comic frame; the tower beyond | |
| 4 | climb | stairs · up | 8 | She climbs. Two hundred steps, one breath at a *time*. | Straight up an open-well spiral stair, a tiny figure with a red lantern | |
| 5 | cold | lamp · cold | 8 | At the top, the great lens sits cold. Something has to *turn*. | Dark lamp room, the banded lens, her silhouette at the edge | |
| 6 | reach | lamp · reach | 9 | She takes the crank in both hands, and *pulls*. | Close-up: an arm and a hand on the crank wheel. The lens turns red as you drag | hold & move |
| 7 | flare | lamp · flare | 7 | The lens wakes. Light *pours* out over the water. | Low angle, the red lens, white rays, beams sweeping | |
| 8 | sill | lamp · sill | 8 | On the sill, three bottles catch the *glow*. | Three backlit bottles, red labels | |
| 9 | choose | lamp · choice | 8 | One of them is *yours*. Choose. | The three bottles in a row. The chosen one rises and turns | choice |
| 10 | drink | lamp · drink | 10 | She drinks. (flavours by product) | Her drawn silhouette, arm raised, lifts as red ribbons spiral around her | |
| 11 | break | sea · dawn | 10 | The storm *breaks*. The whole sea turns to morning. | Clouds part and lift, the sky turns red, the sun, the beam | |
| 12 | end | sea · end | 8 | The long evening is *yours*. | Calm red sea, wide. Then Explore the collection | |
