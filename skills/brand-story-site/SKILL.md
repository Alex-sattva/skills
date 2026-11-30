---
name: brand-story-site
description: Builds a brand story website as a real, deployable project (Vite + three.js). A short illustrated story, told like a motion comic and drawn in ink by code, ends on the product and hands off to a Collection page. It has a loader, an optional age gate, a title card, 10–16 panels with caption boxes, one hold-and-move beat, one product choice that branches the story, a climax, and then the products, how to serve them, the brand story and a footer. Use when the user wants a cinematic or illustrated brand site, a product launch microsite, a storytelling landing page for a drink, food, fragrance or other consumer product, a "motion comic" or graphic-novel website, an "experience" site like the ones creative studios build, or "a site like Santioni Spirits". Not for ordinary marketing pages, online shops with carts, or single-file explainers (use interactive-film for those).
---

# Brand story site

A brand website that opens with a short illustrated story and ends on the product. The viewer moves through
10–16 panels. Each panel is a live 3D scene drawn as a black-ink comic on paper, with one accent colour. Each
panel has a narration box, and one keyword in the box is in the accent colour. Along the way the viewer does
two things: they hold and drag to make one moment happen, and they choose a product, which changes the next
lines of the story. After the climax, the site hands over to a plain Collection page with the products, how to
serve them, the brand story and a footer.

The format comes from sites like santionispirits.com (Active Theory). This skill copies the format, not that
site. Its story, art, fonts and code are all original.

`template/` is a working starter with an invented drinks brand, Morrow. Its 12 panels follow a lighthouse
keeper who climbs a dark tower, turns the great lens back on, chooses one of three bottles, and watches the
storm break into a red dawn.

## How to build one

1. **Story first, no code.** Read `references/story.md`. Agree three things with the user: the brand, the
   palette (paper, ink and one accent), and the beat sheet (one row per panel: id, scene, shot, seconds,
   caption, what we see, any touch or choice). Ask before inventing facts about a real product. For a big
   site, also agree three or four key frames, as rough sketches, before building.
2. **Scaffold.** Run `node <this skill>/scripts/new-site.mjs <folder> [--name <pkg-name>]`. Then run
   `npm install`, and `npx playwright install chromium` once for the checks.
3. **Content.** Put everything brand-specific in `src/content.js`: brand, palette, fonts, age gate, products,
   panels, Collection copy and footer. Change the Google Fonts link in `index.html` to match.
4. **Scenes.** Read `references/ink.md`, `references/layers.md` and `references/scenes.md`. Write one file per
   place in `src/scenes/`. Mix solid 3D with flat drawn layers (2.5D): drawn cards for people, clouds, mist
   and foreground at stepped depths, with a slow camera drift for parallax, plus a comic frame in the world
   that the subject breaks out of.
   For props with real shape (a lamp, a chair, a boat, a tool), download a free model instead of building it
   from primitives: `npm run model -- find "<thing>"`, then `get` cleans it up in Blender and records its
   licence and credit (`references/models.md`). Only CC0, CC-BY and the client's own models are allowed.
   Several panels can share one scene through `shot`. Build the first scene, check it, then write the rest.
   Scenes are independent, so a large site can give one agent per scene. Use `opus`, because the picture
   is the result. Give each agent the scene contract, the kit, its beat sheet rows and this skill's ink rules.
5. **Sound and voice.** By default, sound is a generative ambience with no files and captions only
   (`references/captions-sound.md`). A recorded or text-to-speech voice is optional. Never pay for
   text-to-speech or image generation without asking the user first and stating a dollar cap.
6. **Collection page and age gate.** Read `references/collection.md`. Keep the age gate on for alcohol,
   tobacco, cannabis, betting or anything else with an age limit.
7. **Check.** Run `npm run build && npm run verify`, then Read both contact sheets and look hard
   (`references/verify-deploy.md`). There must be zero errors at both sizes. Also drive the real flow once
   in a browser, without `?test`: gate, autoplay, drag, choice, end, Collection.
8. **Deploy** only when the user asks. The site builds to static files in `dist/`. Hosting and domain steps
   are in `references/verify-deploy.md`.

## Rules that make it work

- **Ink, not grey 3D.** The look comes from the composite pass: clean paper where the light hits, then one
  stroke direction, then two, then three, then solid ink. Outlines come from depth and normal breaks.
  Make colours only through `k.mat` / `k.flat` (tone, plus an accent from 0 to 1). Never use colour in a
  material. If a frame looks like a grey render, the tones are too even. Push them toward paper and toward
  black.
- **One accent colour, used rarely.** Spend it on a few things: the product's label, the light, the climax.
  When everything is red, nothing is.
- **Draw people, don't model them.** Use a drawn card (`k.figureCard`, or your own Path2D drawer), seen from
  behind or in silhouette, hatched by the same ink pass. Use the 3D `k.figure` / `k.hand` only when tiny or
  close-up. Never show a face.
- **The picture is a function of `t`.** Every position, fade and camera move is a closed-form window on `t`
  (`k.ease.io2(k.seg(t, 2, 6))`). Nothing accumulates from frame to frame. This is what makes seek, back,
  warm-up and the contact sheets work.
- **One or two sentences per panel.** Present tense and concrete, with one `*keyword*`. Read aloud, the whole
  story lasts two to three minutes.
- **The touch and choice beats wait, but never trap.** The panel holds at `holdAt` until the viewer acts.
  Pressing next completes the beat with a scripted take.
- **Phones are first class.** Compose every shot for portrait too: widen the lens and stay inside rooms.
  Never show a "rotate your device" wall.
- **Original work.** Never copy a real brand's copy, art, fonts, logo or code, including the brand that
  inspired the request. Use the client's real assets only when they supply them. Downloaded models
  are fine when their licence allows commercial use and changes, and the footer credits them.

## References

- `references/story.md`: the format, the beat sheet template and the demo's beat sheet, copy rules, and the
  touch, choice and branching beats.
- `references/ink.md`: the render pipeline, materials and tone, the look knobs, composition with primitives,
  and the failures to watch for.
- `references/layers.md`: 2.5D. Cards or 3D, drawing on cards, drawn figures, depth and parallax, the world
  frame and break-out, portrait.
- `references/models.md`: free 3D models from Poly Haven, Sketchfab and others, licences, the Blender
  clean-up, `k.model` and its parts, animated models, and credits.
- `references/scenes.md`: project layout, the `content.js` fields, the scene contract, the kit, the director,
  input, and the test hooks.
- `references/captions-sound.md`: caption boxes, the voiceover slot and its timestamp format, and the
  generative ambience.
- `references/collection.md`: the Collection page, product stills, the age gate, the footer, and meta tags.
- `references/verify-deploy.md`: the checks, what to look for in the sheets, performance, and deploying.
