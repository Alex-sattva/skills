// node build.mjs                                   -> dist/<slug>.html from film.json, meta.json and every scene file
// node build.mjs --only 4,9 --out dist/test-C.html  -> only scenes 4 and 9 from their files; every other scene is a stub
//   (so another scene's half-written file can never break your test build)
// One HTML file comes out: template.html with film.json's words filled in, and one module script made of
// `const STORY = <film.json>`, engine.js, the scene files in order (or stubs), and boot.js.
import fs from 'fs'; import path from 'path';
const dir = path.dirname(new URL(import.meta.url).pathname);
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const read = f => fs.readFileSync(path.join(dir, f), 'utf8');
const only = arg('only', null) ? arg('only').split(',').map(Number) : null;
const film = JSON.parse(read('film.json'));
const meta = JSON.parse(read('meta.json'));
const files = fs.readdirSync(path.join(dir, 'scenes')).filter(f => /^\d\d-.*\.js$/.test(f)).sort();
const stub = m => { const { f, ...d } = m; return `// ---- stub ${f} ----\n{\ndefineScene({ ...${JSON.stringify(d)}, build(k) { return stubScene(this, k); } });\n}\n`; };
const parts = meta.map(m => {
  const f = files.find(x => x.startsWith(String(m.id).padStart(2, '0') + '-'));
  if (!f || (only && !only.includes(m.id))) return stub(m);
  return read('scenes/' + f);
});
// 3D models (models.json, made by scripts/models.mjs) are packed in as base64, so the film stays one file
const reg = fs.existsSync(path.join(dir, 'models.json')) ? JSON.parse(read('models.json')) : [];
// the same licence rule as scripts/models.mjs: a model with any other licence, or no credit, stops the build
const OK = ['CC0', 'CC-BY', 'client', 'original'];
for (const e of reg) {
  if (!OK.includes(e.licence)) { console.error(`models.json: "${e.id}" has licence "${e.licence}"; only ${OK.join(', ')} can be used`); process.exit(1); }
  if (!['client', 'original'].includes(e.licence) && !(e.author && e.link)) { console.error(`models.json: "${e.id}" needs an author and a link for its credit`); process.exit(1); }
}
const MODELS = {}; let modelBytes = 0;
for (const e of reg) { const b = fs.readFileSync(path.join(dir, e.file)); modelBytes += b.length; MODELS[e.id] = { ...e, b64: b.toString('base64') }; }
if (modelBytes > 8e6) console.warn(`models add ${(modelBytes / 1e6).toFixed(1)} MB: keep the whole film under about 10 MB (decimate harder, or --textures 512)`);
const js = [`const STORY = ${JSON.stringify(film)};`, `const MODELS = ${JSON.stringify(MODELS)};`, read('engine.js'), ...parts, read('boot.js')].join('\n\n');
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fill = { title: esc(film.title), aria: esc(film.aria ?? film.title), kicker: esc(film.kicker ?? 'An interactive film'), blurb: esc(film.blurb ?? ''),
  titleHtml: esc(film.titleHtml ?? film.title).replace(/&lt;(\/?)em&gt;/g, '<$1em>') };
const html = read('template.html').replace(/\{\{(\w+)\}\}/g, (m, k) => fill[k] ?? m).replace('/*__SCRIPT__*/', () => js);
const slug = film.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'film';
const out = path.join(dir, arg('out', `dist/${slug}.html`));
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('built', path.relative(dir, out), (html.length / 1024).toFixed(0) + ' KB', only ? '(only ' + only.join(',') + ')' : '');
