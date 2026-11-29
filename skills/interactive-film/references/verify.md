# Checking the film

A film of fourteen scenes is too long to check by watching it after every change. The engine exposes
`window.FILM` so a headless browser can jump straight to any moment.

## What the engine does for tests

- `navigator.webdriver` (true under Playwright) or `?test` sets `TESTING`, which switches off adaptive
  resolution, so screenshots are stable.
- `FILM.seek(scene, t)` starts the film silently if needed, hides the loader, jumps to the moment and pauses.
  `s.crossed()` is false while seeking, so no one-shot sounds or events fire.
- `FILM.state()` returns `{ scene, t, w, h, mobile, hdr, ms, calls, errors }`. `errors` lists scenes whose
  `update` threw. `calls` counts the scene draw calls of the last frame (both scenes during a transition, post
  passes not included). `ms` is the smoothed frame time, but only outside test mode: under `TESTING` it stays 0.
- `?q=low` forces the mobile quality path on a desktop.
- A 390×844 window alone does **not** switch to mobile quality: the test is `max(width, height) < 820` or a coarse
  pointer. For the phone pass, load `?test&q=low`, or use a Playwright device profile with `hasTouch` and
  `isMobile`, so the shots show what phones really get (no MSAA, fewer bloom levels, no edge softness, smaller
  counts, "tap anywhere").

## The contact sheet

For each scene, at three moments (just after the title lands, the middle, just before the end), at two sizes
(1440×900 desktop, and 390×844 phone in portrait with the mobile path):

```js
await page.goto(url + (phone ? '?test&q=low' : '?test'));
await page.waitForFunction(() => window.FILM && window.FILM.ready);
const { count, durations } = await page.evaluate(() => ({ count: FILM.count, durations: FILM.durations }));
for (let i = 1; i <= count; i++) {
  const d = durations[i - 1];
  for (const t of [2, d / 2, d - 0.5]) {
    await page.evaluate(([i, t]) => FILM.seek(i, t), [i, t]);
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    await page.screenshot({ path: `shots/${phone ? 'phone' : 'desk'}-${i}-${t}.png` });
  }
}
const st = await page.evaluate(() => FILM.state());   // fail if st.errors.length
```

(`FILM.durations` is the addition suggested in `engine.md`.) Measure frame time in a separate run without
`?test`, on a real or throttled device.

Lay the shots out as one contact sheet image per size and look at it. Check:

- Nothing is black or flat. Every frame has a gradient sky or a glow.
- The line of copy never covers the subject, on the phone too.
- The phone layout is composed, not a cropped desktop frame (cameras widen the fov in portrait).
- `errors` is empty, and the draw-call count per scene is sane. Most scenes are built from a handful of instanced
  or batched draws, so a scene with hundreds of calls has probably skipped instancing somewhere.

Then play it once end to end with sound, by hand, on a real phone, before calling it done.

## Publish

It is one HTML file, published with the Artifact tool where that exists, or simply opened in a browser and shared
as a file or on any static host. three.js comes from cdnjs at an exact version. Fonts come from Google Fonts.
Everything else is inline. The original is about 390 KB, far below the Artifact tool's 16 MB limit.
