# Downloaded 3D models and Blender

Primitives are fine for a lighthouse or a table. They look like blocks for anything with real shape: an oil
lamp, a chair, a boat, a hat, a hand tool, a statue. For those, download a free model, clean it up in Blender,
and let the ink pass draw it. The ink reads only shape and light, never the model's colours or textures, so a
model from anywhere ends up in the same drawing as everything else.

Everything here lives in the site project, not the skill: `scripts/models.mjs` (`npm run model`),
`scripts/prep_model.py` (the Blender step), `src/models.json` (the record) and `src/models.js` (`k.model`).

## When to use a model

- **Use one** for props with shape the story leans on: things in hand, furniture, vehicles, tools, the hero
  object of a panel. Also for the product itself when the client sends a 3D file of it (licence `client`).
- **Keep primitives** for big simple forms (towers, rooms, the ground, the sea) and anything the code must
  bend or animate in ways a static mesh can't (the crank, the hem of a cloak).
- **People:** a downloaded figure follows the same framing rules as a drawn one (from behind, in profile,
  small, or hands only). Bake one pose with `--pose`. Drawn cards are still the default for people.
- Keep a site under about 8 models and 1.5 MB of `.glb` in total. Each panel's model loads before the story
  starts.

## Where models come from

| Source | Licence | Key needed | Good for |
|---|---|---|---|
| Poly Haven (`polyhaven:`) | all CC0 | no | high-quality real props: lamps, furniture, tools, statues |
| Sketchfab (`sketchfab:`) | per model; only CC0 and CC-BY are used | `SKETCHFAB_TOKEN` to download (search is free) | the biggest choice: boats, figures, buildings, almost anything |
| Kenney, Quaternius (`file:` after a manual download) | CC0 | no | simple low-poly props, and Quaternius has rigged human figures |
| The client (`file:` with `--licence client`) | theirs | no | the real product, packaging, a real place |

A brand site is commercial. Only **CC0**, **CC-BY** (credit shown in the footer) and **client** are accepted.
The script refuses non-commercial (NC), no-derivatives (ND, because Blender changes the model), share-alike
(SA) and editorial licences. Never get around this by typing a different licence than the model's page says.

The Sketchfab token belongs to the user. Ask them for it (with `request_secret` when that tool exists) and pass
it as an environment variable for the one command. Never write it into a file.

## The commands

Run them in the site folder.

```
npm run model -- find "oil lamp"                        # Poly Haven and Sketchfab, usable licences only
npm run model -- get polyhaven:vintage_oil_lamp --as oil-lamp --height .42 [--tris 12000]
SKETCHFAB_TOKEN=… npm run model -- get sketchfab:<uid> --as boat --height 4
npm run model -- get file:~/Downloads/kenney_boat.glb --as boat --licence CC0 --author Kenney --link https://kenney.nl/assets/watercraft-kit --title "Boat"
npm run model -- get sketchfab:<uid> --as keeper --height 1.75 --pose Idle:24     # bake frame 24 of the "Idle" clip
npm run model -- list
npm run model -- check                                  # also run by npm run verify
```

`get` downloads into `assets-src/<as>/` (ignored by git, never deployed), then runs Blender:

1. imports `.glb`, `.gltf`, `.fbx`, `.obj` or `.blend`
2. drops lights, cameras and empties
3. `--pose ACTION:FRAME` bakes one frame of a rig into the mesh, then drops the rig.
   `--keep-anim` keeps the rig and its clips instead (see "Animated models")
4. applies transforms and decimates to about `--tris` triangles (default 12,000)
5. strips every texture, but keeps the **material names**, so each part can get its own tone
6. puts the origin at the bottom centre and scales the model to `--height` metres
7. writes `public/models/<as>.glb` and adds the credit to `src/models.json`

It prints the size, triangle count and part names. Write the part names down for the scene.

Blender is found as `$BLENDER`, then `blender` on the PATH, then the usual install folders. Without Blender,
`get` stops with a message. The rest of the site works without any models.

Look at the model on its page before using it. Prefer models whose detail is in the geometry. Detail that is
only painted into a texture disappears in ink. Check the cleaned model in one panel before using it in more.

## Using a model in a scene

```js
const oil = k.model('oil-lamp', {
  tone: .34,                                    // every part, unless `parts` says otherwise
  height: .62,                                  // optional: rescale (the file is already sized by --height)
  parts: {                                      // keyed by material name, as `npm run model` printed them
    vintage_oil_lamp_glass: { tone: .9 },
    vintage_oil_lamp_flame: { tone: 1, flat: true },   // flat = unlit, like k.flat
    // some_part: { hide: true }, other_part: { accent: 1 }, thin_part: { side: THREE.DoubleSide }
  },
});
oil.position.set(x, y, z); scene.add(oil);
// in update(t, s):
k.setTone(oil.part('vintage_oil_lamp_flame'), 1, s.lit);    // drive one part's tone or accent from t
```

Every part becomes an ink material (`k.mat` or `k.flat`), with shadows on. The same tone rules apply as for
primitives: push tones toward paper and toward black, and spend the accent rarely. A model whose surfaces are
single-sided (thin cloth, leaves, paper) may need `side: THREE.DoubleSide` on that part.

## Animated models

With `--keep-anim` the rig and clips stay. In a scene, `model.pose('Walk', t)` sets the model to time `t` of
that clip. It is a pure function of `t`, so seek, back and the contact sheets still work. The ink pass draws
skinned meshes in their posed shape. Keep animated models few and small: a rig can't be decimated, so the
file keeps its full triangle count.

## Credits

`src/models.json` is the one record of which models the site uses. The Collection footer prints a credit line
from it for every model that isn't the client's: title (linked to its page), author, licence (linked) and
source. CC-BY requires that credit. CC0 doesn't, but it costs nothing. `npm run verify` fails if any model has
a licence outside the allowed three, lacks an author or link, or is missing its file.
