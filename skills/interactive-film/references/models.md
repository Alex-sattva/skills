# Art: drawn in code, open models, or made in Blender

Every film picks where its objects come from, in the story step, and says so in the style line. Ask the user
when the request doesn't say. Three sources, and a film can mix them scene by scene:

| Source | What it is | Best for | Cost |
|---|---|---|---|
| **Drawn in code** (default) | three.js primitives, points, threads and shaders written in the scene | the machine's insides, light, data, anything abstract; the "light is made" look | nothing; smallest file |
| **Open models** | free models from Poly Haven or Sketchfab, cleaned up in Blender | real things that must look real: a lamp, a chair, a boat, a phone, a statue | a download; 0.1–3 MB each; a credit |
| **Made in Blender** | Claude writes a Blender Python script that builds the object (bevels, subdivision, booleans, proper materials), then the same clean-up | a specific object no library has (a 1965 terminal, the product), more real than primitives | Blender on this machine; no credit needed |

Needs Blender (`$BLENDER`, `blender` on the PATH, or the usual install folder) for the last two. Without it,
stay with code. The film works without any models.

## The commands

Run them in the film folder.

```
node scripts/models.mjs find "oil lamp"                       # Poly Haven and Sketchfab, usable licences only
node scripts/models.mjs get polyhaven:vintage_oil_lamp --as lamp --height .5 --look real     # keeps textures
node scripts/models.mjs get polyhaven:vintage_oil_lamp --as lamp --height .5                 # shape only, smaller
SKETCHFAB_TOKEN=… node scripts/models.mjs get sketchfab:<uid> --as boat --height 4
node scripts/models.mjs get blender:models-src/terminal.py --as terminal --height .9 --look real
node scripts/models.mjs get file:~/Downloads/kenney_boat.glb --as boat --licence CC0 --author Kenney --link <page> --title Boat
node scripts/models.mjs list | check
```

`get` runs Blender without a window (`scripts/prep_model.py`): it imports the model (or runs the `.py` script
in an empty scene), drops lights and cameras, bakes a pose if asked (`--pose Walk:12`, or `--keep-anim`),
joins the parts into one mesh, decimates to about `--tris` triangles, keeps textures scaled to `--textures`
pixels with `--look real` (default 1024; use 512 for small props) or strips them, sets the origin at the bottom
centre, scales to `--height` metres, and writes `models/<as>.glb` plus an entry in `models.json`. It prints the
part names (material names) for `k.model`'s `parts`.

`build.mjs` packs every model in `models.json` into the one HTML file as base64, so the film stays one file. It
warns above 8 MB of models: keep the whole film under about 10 MB.

## A Blender-made model

Write the script in `models-src/<name>.py`. It runs inside Blender with `bpy` available, in an empty scene, and
should only build objects and materials (no camera, no render). Model in real units, with the object standing
on the ground facing −Y. Use bevel modifiers on every hard edge (it is what makes a box read as a made thing),
shade smooth, and give each part its own named material (Principled BSDF: base colour, roughness, metallic,
emission for screens). Then `get blender:models-src/<name>.py --as <name> --look real`. Look at it in one
scene before using it in more.

## Using a model in a scene

```js
const t = k.model('terminal', { look: 'real', parts: { screen: { gain: 1.6, color: k.PAL.cool } } });
t.position.set(0, 0, 0); scene.add(t);
```

- `look: 'real'`: the model's own materials and textures, lit by a soft studio environment (`env`, default .5).
  The scene still needs a key light for direction. Watch the exposure: light materials blow out fast.
- `look: 'tone'`: one plain material in the film's palette (`color`), so it sits next to code-drawn objects.
- `look: 'glow'`: the machine look, a near-black body with glowing edges (`color`, `gain` above 1 blooms).
- `parts`: per material name, a different `look`, `color`, a glow (`gain`), or `hide`.
- `model.part(name)` returns that part's materials, to animate from `t`. `model.pose(clip, t)` poses a rigged
  model at time t of one clip, a pure function of t.

Keep one look per film unless the story asks for the contrast (real things in the human scenes, glow for the
machine). Mixed looks without a reason is the "several films" failure.

## Licences and credits

A film shown publicly is commercial use. Only **CC0**, **CC-BY** (credited), **client** (the client owns it) and
**original** (made for this film in Blender) are accepted. The script refuses non-commercial, no-derivatives
(Blender changes the model), share-alike and editorial licences. Never type a licence the model's page doesn't
say. The help card lists a credit for every model that isn't the client's or original. The Sketchfab token
belongs to the user: ask for it (with `request_secret` when that tool exists) and pass it as an environment
variable for one command; never write it to a file.
