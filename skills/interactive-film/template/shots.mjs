// node shots.mjs [--file dist/test-C.html] [--scenes 4,9] [--phone] [--both] [--times early,mid,end] [--out shots]
//                [--nocap] (hide captions)  [--cuts --at .3,.55] (freeze the cut into each scene at those progresses)
// Builds nothing: run `node build.mjs` first. Serves dist/, seeks each scene through window.FILM,
// saves screenshots and one contact sheet per size, and prints FILM.state() errors and console errors.
import fs from 'fs'; import path from 'path'; import http from 'http'; import { createRequire } from 'module';
const require = createRequire(import.meta.url);
// Playwright: the project's own `playwright` (npm i -D playwright && npx playwright install chromium), or set
// PLAYWRIGHT_CORE to a playwright-core folder. BROWSER_EXE and BROWSER_ARGS point at a browser you already have.
let pw;
try { pw = require(process.env.PLAYWRIGHT_CORE || 'playwright'); }
catch (e) { console.error('Playwright not found. Run `npm i -D playwright && npx playwright install chromium`, or set PLAYWRIGHT_CORE.'); process.exit(1); }
const EXE = process.env.BROWSER_EXE || undefined;
const ARGS = process.env.BROWSER_ARGS ? process.env.BROWSER_ARGS.split(/\s+/).filter(Boolean) : ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'];
const dir = path.dirname(new URL(import.meta.url).pathname);
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] ?? true); };
const has = k => process.argv.includes('--' + k);
const out = path.join(dir, arg('out', 'shots'));
fs.mkdirSync(out, { recursive: true });
const film = JSON.parse(fs.readFileSync(path.join(dir, 'film.json'), 'utf8'));
const slug = film.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'film';
const html = fs.readFileSync(path.join(dir, arg('file', `dist/${slug}.html`)));
const server = http.createServer((req, res) => {
  if (req.url.startsWith('/img/')) { const f = path.join(out, decodeURIComponent(req.url.slice(5))); res.writeHead(200, { 'content-type': 'image/png' }); return res.end(fs.readFileSync(f)); }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(req.url.startsWith('/sheet') ? sheetHtml : html);
});
let sheetHtml = '';
await new Promise(r => server.listen(0, r));
const port = server.address().port;
const browser = await pw.chromium.launch({ headless: true, executablePath: EXE, args: [...ARGS, '--autoplay-policy=no-user-gesture-required'] });
const sizes = has('both') ? ['desk', 'phone'] : has('phone') ? ['phone'] : ['desk'];
let failed = false;
for (const size of sizes) {
  const phone = size === 'phone';
  const page = await browser.newPage({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const logs = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', e => logs.push('[pageerror] ' + e.message));
  await page.goto(`http://localhost:${port}/${phone ? '?test&q=low' : '?test'}`);
  try { await page.waitForFunction(() => window.FILM && window.FILM.ready, null, { timeout: 90000 }); }
  catch (e) { console.log('FILM never became ready'); console.log(logs.join('\n')); failed = true; await page.close(); continue; }
  const { count, durations } = await page.evaluate(() => ({ count: FILM.count, durations: FILM.durations }));
  const list = arg('scenes', null) ? String(arg('scenes')).split(',').map(Number) : Array.from({ length: count }, (_, i) => i + 1);
  const files = [];
  for (const i of list) {
    const d = durations[i - 1];
    const times = has('cuts') ? (i > 1 ? String(arg('at', '.3,.55')).split(',').map(Number) : [])
      : String(arg('times', 'early,mid,end')).split(',').map(x => x === 'early' ? Math.min(4.5, d * .35) : x === 'mid' ? d / 2 : x === 'end' ? d - .5 : Number(x));
    for (const t of times) {
      // --cuts: freeze the cut INTO scene i at progress t (0..1). --nocap: hide the caption layer.
      await page.evaluate(([i, t, cuts]) => cuts ? FILM.seekCut(i, t) : FILM.seek(i, t), [i, t, has('cuts')]);
      if (has('nocap')) await page.evaluate(() => { document.getElementById('text').style.visibility = 'hidden'; });
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      const f = `${size}-${String(i).padStart(2, '0')}-${t.toFixed(1)}.png`;
      await page.screenshot({ path: path.join(out, f) }); files.push({ f, i, t });
    }
  }
  const st = await page.evaluate(() => FILM.state());
  console.log(`${size}: errors=${JSON.stringify(st.errors)} buildErrors=${JSON.stringify(st.buildErrors)} calls(last)=${st.calls} ${st.w}x${st.h} hdr=${st.hdr}`);
  if (logs.length) console.log(logs.slice(0, 30).join('\n'));
  if (st.errors.length || st.buildErrors.length) failed = true;
  await page.close();
  // contact sheet
  const perRow = phone ? 6 : 3, w = phone ? 195 : 480;
  sheetHtml = `<body style="margin:0;background:#111;color:#bbb;font:12px monospace"><div style="display:grid;grid-template-columns:repeat(${perRow},${w}px);gap:4px;padding:4px">${files.map(x => `<div><img src="/img/${x.f}" style="width:${w}px;display:block"><div>${x.i} @ ${x.t.toFixed(1)}s</div></div>`).join('')}</div></body>`;
  const sp = await browser.newPage({ viewport: { width: perRow * (w + 4) + 4, height: 400 } });
  await sp.goto(`http://localhost:${port}/sheet`); await sp.waitForLoadState('networkidle');
  const sheet = path.join(out, `sheet-${size}${arg('scenes', null) ? '-' + String(arg('scenes')).replace(/,/g, '_') : ''}.png`);
  await sp.screenshot({ path: sheet, fullPage: true }); await sp.close();
  console.log('sheet:', sheet);
}
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
