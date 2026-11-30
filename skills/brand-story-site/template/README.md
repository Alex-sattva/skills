# Brand story site

A brand website that opens with an illustrated story, drawn in ink by code, then hands off to a
Collection page. Built with Vite and three.js. The demo brand, Morrow, is invented. Replace it.

```
npm install
npm run dev                         # http://localhost:5173  (?test skips the gate and pauses time)
npm run build                       # static site in dist/
npx playwright install chromium     # once
npm run verify                      # contact sheets of every panel at desktop and phone sizes, in shots/
```

- `src/content.js` holds everything brand-specific: brand, palette, fonts, age gate, products, the panels,
  the Collection copy, and voiceover.
- `src/scenes/` holds one file per place. Each scene is drawn from `(t, s)` alone.
- `public/vo/` is an optional voiceover. See the README there.
- `npm run model -- find "oil lamp"` searches free 3D models (Poly Haven, Sketchfab), and
  `npm run model -- get polyhaven:<id> --as <name> --height <m>` downloads one, cleans it up in Blender and
  records its credit in `src/models.json`. The Collection footer prints the credits. Needs Blender.

Keys: space or → for next, ← for back, M for sound. Scroll and swipe work too. A drag performs the
hold-and-move beat.
