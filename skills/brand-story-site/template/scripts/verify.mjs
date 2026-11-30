// npm run build && npm run verify [-- --phone|--desk] [--panels 2,5] [--times mid|2,5] [--out shots] [--dist dist]
// Serves dist/, opens ?test, seeks every panel through window.SITE, screenshots it at desktop 1440x900 and
// phone 390x844, screenshots the Collection page, writes one contact sheet per size, and prints every
// console error. Exits 1 if anything errored.
//
// Needs a Chromium for Playwright: `npx playwright install chromium` once. Or point at one you have:
//   BROWSER_EXE=/path/to/chrome BROWSER_ARGS="--use-angle=metal --enable-gpu --ignore-gpu-blocklist" npm run verify
// Headless Chromium without a GPU falls back to SwiftShader: slower, but it renders.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from 'playwright';
import { checkModels } from './models.mjs';

const dir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] ?? true); };
const dist = path.resolve(dir, arg('dist', 'dist'));
const has = k => process.argv.includes('--' + k);
const out = path.resolve(dir, arg('out', 'shots'));
if (!fs.existsSync(path.join(dist, 'index.html'))) { console.error('No dist/ build. Run `npm run build` first.'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
// every downloaded model must have an allowed licence, a credit and its file (see scripts/models.mjs)
const models = checkModels(dir);
if (models.problems.length) { console.error('models:\n  ' + models.problems.join('\n  ')); process.exit(1); }

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary' };
let sheetHtml = '';
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/__sheet') { res.writeHead(200, { 'content-type': TYPES['.html'] }); return res.end(sheetHtml); }
  if (url.startsWith('/__shots/')) { const f = path.join(out, path.basename(url)); res.writeHead(200, { 'content-type': 'image/png' }); return res.end(fs.readFileSync(f)); }
  const f = path.join(dist, url === '/' ? 'index.html' : url);
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
});
await new Promise(r => server.listen(0, r));
const base = `http://localhost:${server.address().port}`;

const args = process.env.BROWSER_ARGS ? process.env.BROWSER_ARGS.split(/\s+/).filter(Boolean) : ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ headless: true, executablePath: process.env.BROWSER_EXE || undefined, args });
const sizes = has('phone') ? ['phone'] : has('desk') ? ['desk'] : ['desk', 'phone'];
let failed = false;

for (const size of sizes) {
  const phone = size === 'phone';
  const page = await browser.newPage({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone });
  const logs = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', e => logs.push('[pageerror] ' + e.message));
  await page.goto(`${base}/?test`);
  try { await page.waitForFunction(() => window.SITE && window.SITE.ready, null, { timeout: 180000 }); }
  catch (e) { console.log(`${size}: never became ready`); console.log(logs.join('\n')); failed = true; await page.close(); continue; }
  const info = await page.evaluate(() => ({ panels: SITE.panels, products: SITE.products }));
  const list = arg('panels', null) ? String(arg('panels')).split(',').map(Number) : info.panels.map((_, i) => i + 1);
  const bad = list.filter(i => !info.panels[i - 1]);
  if (bad.length) { console.error(`--panels ${bad.join(',')}: there are only ${info.panels.length} panels`); process.exit(1); }
  const choiceAt = info.panels.findIndex(q => q.choice) + 1;   // 0 when the story has no choice panel
  const files = [];
  for (const i of list) {
    const p = info.panels[i - 1];
    const times = String(arg('times', 'mid')).split(',').map(x => x === 'mid' ? p.dur * .55 : x === 'end' ? p.dur - .4 : Number(x));
    for (const t of times) {
      // a chosen product from the choice panel on; the touch beat shown half done
      const opts = { choice: choiceAt > 0 && i >= choiceAt ? info.products[0] : null };
      if (p.touch) opts.touch = t >= p.holdAt ? .6 : 0;
      await page.evaluate(([i, t, o]) => SITE.seek(i, t, o), [i, t, opts]);
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      const f = `${size}-${String(i).padStart(2, '0')}-${p.id}-${t.toFixed(1)}.png`;
      await page.screenshot({ path: path.join(out, f) }); files.push({ f, label: `${i} ${p.id} @ ${t.toFixed(1)}s` });
    }
  }
  if (!arg('panels', null)) {
    // one frame in the middle of the ink-bleed wipe between panels 2 and 3
    await page.evaluate(() => { SITE.seek(2, 6); SITE.next(); SITE.step(.45); });
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    const fw = `${size}-wipe.png`;
    await page.screenshot({ path: path.join(out, fw) }); files.push({ f: fw, label: 'wipe 2 -> 3' });
    await page.evaluate(() => SITE.collection());
    await page.waitForTimeout(300);
    const f = `${size}-collection.png`;
    await page.screenshot({ path: path.join(out, f) }); files.push({ f, label: 'collection (top)' });
    await page.evaluate(() => { const c = document.querySelector('#collection'); c.scrollTop = c.scrollHeight; });
    await page.waitForTimeout(200);
    const f2 = `${size}-collection-end.png`;
    await page.screenshot({ path: path.join(out, f2) }); files.push({ f: f2, label: 'collection (bottom)' });
  }
  const st = await page.evaluate(() => SITE.state());
  console.log(`${size}: errors=${JSON.stringify(st.errors)} canvas=${st.w}x${st.h}`);
  if (logs.length) console.log(logs.slice(0, 40).join('\n'));
  if (st.errors.length || logs.some(l => l.startsWith('[error]') || l.startsWith('[pageerror]'))) failed = true;
  await page.close();
  const perRow = phone ? 6 : 3, w = phone ? 195 : 480;
  sheetHtml = `<body style="margin:0;background:#222;color:#ccc;font:12px monospace"><div style="display:grid;grid-template-columns:repeat(${perRow},${w}px);gap:4px;padding:4px">${files.map(x => `<div><img src="/__shots/${x.f}" style="width:${w}px;display:block"><div>${x.label}</div></div>`).join('')}</div></body>`;
  const sp = await browser.newPage({ viewport: { width: perRow * (w + 4) + 4, height: 400 } });
  await sp.goto(`${base}/__sheet`); await sp.waitForLoadState('networkidle');
  const sheet = path.join(out, `sheet-${size}.png`);
  await sp.screenshot({ path: sheet, fullPage: true }); await sp.close();
  console.log('sheet:', sheet);
}
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
