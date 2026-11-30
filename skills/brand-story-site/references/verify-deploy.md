# Verify and deploy

## The automated check

```
npm run build && npm run verify            # both sizes, every panel at 55% of its length, a mid-wipe frame, Collection top and bottom
npm run verify -- --desk --panels 5,6 --times 1,3,5   # just a few panels and moments
```

- It needs a Chromium. Install one once with `npx playwright install chromium`, or point at one you
  already have: `BROWSER_EXE=/path/to/chrome`.
- With a real GPU, pass `BROWSER_ARGS="--use-angle=metal --enable-gpu --ignore-gpu-blocklist"` on macOS,
  or `"--use-gl=angle --enable-gpu"` elsewhere. With no GPU, the default args use SwiftShader. That is
  slower, but it renders.
- It prints `errors=[]` per size plus any console errors, and writes `shots/sheet-desk.png` and
  `shots/sheet-phone.png`. A non-zero exit means something errored.

## What to look for in the sheets

Read both sheets and judge them like a comic page, not a render:

- **Does every panel have three values?** Clean paper, hatching, and solid ink. All-grey means the tones
  are too even.
- **Is the subject the biggest, clearest shape?** And is the caption clear of it, on both sizes?
- **Are the people only shapes?** From behind, in silhouette, or small, with no visible primitive
  seams.
- **Is the accent rare?** One or two things per panel, then the whole frame at the climax.
- **Phone framing:** does each panel look composed in portrait? Is no camera outside a room, and is no
  subject cropped?
- **The wipe frame:** is the edge one ragged ink line, with no speckles or islands?
- **Collection:** are the stills, the grid and the footer clean at both sizes?

Fix, rebuild and re-run, usually three or four rounds. For motion, check close times with
`--times 3,3.5,4,4.5`.

## The real flow, once, without `?test`

Open the built site (`npm run preview`) in a browser, or drive it with Playwright. Check the loader, the
gate (Yes and No), the title, keys, scroll and swipe, the drag beat (it must finish), the choice (a click on
a button and a tap on a 3D bottle), the branched caption, the end buttons, the Collection page, the sound
toggle, and Back. Listen once with sound. The headless checks can't hear.

## Performance

- The pixel budget is about 2.6 MP on desktop and 1.4 MP on phones (`BUDGET` in `main.js`), at most 2× the
  device pixel ratio. The ink is line art, so too low a resolution blurs the strokes. Lower the budget before
  you lower the stroke quality.
- Each panel costs two scene renders and one full-screen pass. During a wipe, double that. Keep the shadow
  map at 2048 or less, the sea under 150×150 segments, and instance anything repeated.
- Everything is built and warmed at load, behind the progress bar, so the first visit to a panel doesn't
  stutter.
- The canvas stops drawing on the Collection page.

## Deploy

The build is static files in `dist/`, with relative paths (`base: './'`), so any static host works:
Vercel, Netlify, Cloudflare Pages, GitHub Pages, or an S3 or R2 bucket behind a CDN.

- Ask before deploying, and before touching the client's DNS. Both are outward-facing.
- **Vercel and Netlify:** the build command is `npm run build` and the output folder is `dist`.
- **GitHub Pages:** push `dist/` to a `gh-pages` branch, or use the Pages Action with `dist/` as the
  artifact.
- **Custom domain:** add the domain in the host's dashboard, then create the CNAME or A records it asks for
  at the registrar.
- Cache `assets/*` long (the file names are hashed), and `index.html` short.
