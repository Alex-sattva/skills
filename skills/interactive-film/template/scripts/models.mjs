#!/usr/bin/env node
// 3D models for the film: search free ones, download, clean up in Blender, or build one from a Blender script.
// Run from the film folder.
//
//   node scripts/models.mjs find "oil lamp" [--source polyhaven|sketchfab] [--limit 12]
//   node scripts/models.mjs get polyhaven:vintage_oil_lamp --as lamp --height .42 --look real   (keeps textures)
//   node scripts/models.mjs get polyhaven:vintage_oil_lamp --as lamp --height .42               (shape only)
//   node scripts/models.mjs get sketchfab:<uid> --as boat --height 4 --pose Idle:12             (needs SKETCHFAB_TOKEN)
//   node scripts/models.mjs get blender:models-src/terminal.py --as terminal --look real        (Claude-made in Blender)
//   node scripts/models.mjs get file:./downloads/boat.glb --as boat --licence CC0 --author "Name" --link <url> --title "Boat"
//   node scripts/models.mjs list | check
//
// Output: models/<as>.glb and one entry in models.json, the only record of which models the film uses and where they
// came from. build.mjs packs every listed model into the one HTML file, and the help card lists their credits.
// Raw downloads go to assets-src/<as>/ (ignored by git).
//
// Licences: CC0, CC-BY (credited in the help card), "client" (the client owns it) and "original" (built for this
// film from a Blender script). Non-commercial, no-derivatives, share-alike and editorial models are refused.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync, spawnSync } from 'node:child_process'; import { pathToFileURL } from 'node:url';

const site = process.cwd();
const REG = path.join(site, 'models.json');
const UA = { 'User-Agent': 'brand-story-site-model-fetch/1.0' };
const ALLOWED = ['CC0', 'CC-BY', 'client', 'original'];
const LICENCE_LINKS = { 'CC0': 'https://creativecommons.org/publicdomain/zero/1.0/', 'CC-BY': 'https://creativecommons.org/licenses/by/4.0/' };

const [cmd, ...rest] = process.argv.slice(2);
const pos = [], opt = {};
for (let i = 0; i < rest.length; i++) {
  if (rest[i].startsWith('--')) { const k = rest[i].slice(2); const v = rest[i + 1]; if (v === undefined || v.startsWith('--')) opt[k] = true; else { opt[k] = v; i++; } }
  else pos.push(rest[i]);
}
const die = m => { console.error(m); process.exit(1); };
const readReg = () => fs.existsSync(REG) ? JSON.parse(fs.readFileSync(REG, 'utf8')) : [];
const writeReg = r => fs.writeFileSync(REG, JSON.stringify(r, null, 2) + '\n');
async function json(url, headers = {}) {
  const r = await fetch(url, { headers: { ...UA, ...headers } });
  if (!r.ok) die(`${r.status} ${r.statusText} from ${url}`);
  return r.json();
}
async function save(url, file, headers = {}) {
  const r = await fetch(url, { headers: { ...UA, ...headers } });
  if (!r.ok) die(`${r.status} ${r.statusText} downloading ${url}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  return file;
}
// Sketchfab labels → our short names. Anything not listed is refused.
function normLicence(label = '') {
  const l = label.toLowerCase().trim();
  if (l === 'cc0' || l.includes('cc0') || l.includes('public domain')) return 'CC0';
  if (l === 'cc-by' || l === 'cc by' || l === 'cc attribution' || l === 'cc-by-4.0' || l === 'cc-by-3.0') return 'CC-BY';
  if (l === 'client') return 'client';
  if (l === 'original') return 'original';
  return null;
}

// ---- find -------------------------------------------------------------------
async function find() {
  const q = pos.join(' ').trim(); if (!q) die('find needs some words, e.g. find "oil lamp"');
  const words = q.toLowerCase().split(/\s+/), limit = +(opt.limit ?? 12), src = opt.source ?? 'all';
  if (src === 'all' || src === 'polyhaven') {
    const all = await json('https://api.polyhaven.com/assets?t=models');
    const hits = Object.entries(all).map(([id, a]) => {
      const hay = [id, a.name, ...(a.tags || []), ...(a.categories || [])].join(' ').toLowerCase();
      return { id, a, score: words.filter(w => hay.includes(w)).length };
    }).filter(h => h.score).sort((x, y) => y.score - x.score || (x.a.polycount ?? 0) - (y.a.polycount ?? 0)).slice(0, limit);
    console.log(`\nPoly Haven (all CC0, no key needed): ${hits.length} match${hits.length === 1 ? '' : 'es'}`);
    for (const { id, a } of hits) console.log(`  polyhaven:${id}  "${a.name}" by ${Object.keys(a.authors || {}).join(', ')}  ${a.polycount ?? '?'} tris  https://polyhaven.com/a/${id}`);
  }
  if (src === 'all' || src === 'sketchfab') {
    const d = await json(`https://api.sketchfab.com/v3/search?type=models&downloadable=true&count=24&q=${encodeURIComponent(q)}`);
    const ok = [], refused = {};
    for (const m of d.results || []) {
      const lic = normLicence(m.license?.label);
      if (lic) ok.push({ m, lic }); else refused[m.license?.label ?? 'unknown'] = (refused[m.license?.label ?? 'unknown'] ?? 0) + 1;
    }
    console.log(`\nSketchfab (downloading needs SKETCHFAB_TOKEN): ${ok.length} usable`);
    for (const { m, lic } of ok.slice(0, limit)) console.log(`  sketchfab:${m.uid}  "${m.name}" by ${m.user?.displayName}  ${lic}  ${m.faceCount ?? '?'} tris  ${m.viewerUrl}`);
    const skipped = Object.entries(refused).map(([k, v]) => `${v} ${k}`).join(', ');
    if (skipped) console.log(`  skipped for licence: ${skipped}`);
  }
  console.log('\nLook at a model on its page before using it. Prefer models whose detail is in the shape, not painted in a texture.');
}

// ---- get --------------------------------------------------------------------
function blenderPath() {
  const c = [process.env.BLENDER, 'blender', '/Applications/Blender.app/Contents/MacOS/Blender', 'C:\\Program Files\\Blender Foundation\\Blender\\blender.exe'].filter(Boolean);
  for (const b of c) { const r = spawnSync(b, ['--version'], { encoding: 'utf8' }); if (r.status === 0) return b; }
  return null;
}
function findFile(dir, exts) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { const f = findFile(p, exts); if (f) return f; }
    else if (exts.includes(path.extname(e.name).toLowerCase())) return p;
  }
  return null;
}
async function get() {
  const spec = pos[0]; if (!spec) die('get needs a source, e.g. get polyhaven:vintage_oil_lamp --as lamp');
  const as = opt.as; if (!as || !/^[a-z0-9-]+$/.test(as)) die('get needs --as <name> (lowercase letters, digits, dashes)');
  const [source, ...idParts] = spec.split(':'); const id = idParts.join(':');
  const raw = path.join(site, 'assets-src', as);
  fs.rmSync(raw, { recursive: true, force: true }); fs.mkdirSync(raw, { recursive: true });
  let input, credit;

  if (source === 'polyhaven') {
    const info = await json(`https://api.polyhaven.com/info/${id}`);
    if (info.type !== 2) die(`polyhaven:${id} is not a model`);
    const files = await json(`https://api.polyhaven.com/files/${id}`);
    const res = files.gltf?.['1k'] ? '1k' : Object.keys(files.gltf || {})[0];
    const g = files.gltf?.[res]?.gltf; if (!g) die(`no glTF download for polyhaven:${id}`);
    input = await save(g.url, path.join(raw, path.basename(new URL(g.url).pathname)));
    // geometry only: the .bin buffers. Textures are skipped, the ink never reads them.
    // the .bin buffers always; the textures only for the realistic look
    for (const [rel, f] of Object.entries(g.include || {})) if (rel.endsWith('.bin') || opt.look === 'real') await save(f.url, path.join(raw, rel));
    credit = { title: info.name, author: Object.keys(info.authors || {}).join(', '), licence: 'CC0', source: 'Poly Haven', link: `https://polyhaven.com/a/${id}` };
  } else if (source === 'sketchfab') {
    const token = process.env.SKETCHFAB_TOKEN; if (!token) die('Sketchfab downloads need SKETCHFAB_TOKEN (sketchfab.com → Settings → Password & API).');
    const m = await json(`https://api.sketchfab.com/v3/models/${id}`);
    const lic = normLicence(m.license?.label);
    if (!lic) die(`sketchfab:${id} is "${m.license?.label}". Only CC0 and CC Attribution can be used on a commercial site.`);
    const d = await json(`https://api.sketchfab.com/v3/models/${id}/download`, { Authorization: `Token ${token}` });
    if (d.glb?.url) input = await save(d.glb.url, path.join(raw, 'model.glb'));
    else if (d.gltf?.url) {
      const zip = await save(d.gltf.url, path.join(raw, 'model.zip'));
      execFileSync('unzip', ['-q', '-o', zip, '-d', raw]);
      input = findFile(raw, ['.gltf', '.glb']);
    }
    if (!input) die(`no glTF in the Sketchfab download for ${id}`);
    credit = { title: m.name, author: m.user?.displayName ?? m.user?.username, licence: lic, source: 'Sketchfab', link: m.viewerUrl };
  } else if (source === 'blender') {
    const f = path.resolve(id); if (!fs.existsSync(f) || !f.endsWith('.py')) die(`blender: needs a .py Blender script, got ${f}`);
    input = path.join(raw, path.basename(f)); fs.copyFileSync(f, input);
    credit = { title: opt.title ?? as, author: opt.author ?? 'made for this film', licence: 'original', source: 'Blender script', link: null };
  } else if (source === 'file' || source === 'url') {
    const lic = normLicence(opt.licence ?? '');
    if (!lic) die(`--licence must be one of ${ALLOWED.join(', ')} (got "${opt.licence ?? ''}"). Check the licence on the model's page first.`);
    if (lic !== 'client' && !(opt.author && opt.link)) die('a downloaded model needs --author and --link (its page), for the credit.');
    if (source === 'file') {
      const f = path.resolve(id); if (!fs.existsSync(f)) die(`no file ${f}`);
      if (f.endsWith('.zip')) { execFileSync('unzip', ['-q', '-o', f, '-d', raw]); input = findFile(raw, ['.glb', '.gltf', '.fbx', '.obj', '.blend']); }
      else if (f.endsWith('.gltf')) { fs.cpSync(path.dirname(f), raw, { recursive: true }); input = path.join(raw, path.basename(f)); }
      else { input = path.join(raw, path.basename(f)); fs.copyFileSync(f, input); }
    } else {
      input = await save(id, path.join(raw, path.basename(new URL(id).pathname) || 'model.glb'));
      if (input.endsWith('.zip')) { execFileSync('unzip', ['-q', '-o', input, '-d', raw]); input = findFile(raw, ['.glb', '.gltf', '.fbx', '.obj', '.blend']); }
    }
    if (!input) die('no model file (.glb .gltf .fbx .obj .blend) found');
    credit = { title: opt.title ?? as, author: opt.author ?? 'client', licence: lic, source: opt.source ?? (lic === 'client' ? 'Client' : new URL(opt.link).hostname), link: opt.link ?? null };
  } else die(`unknown source "${source}". Use polyhaven:, sketchfab:, blender:, file: or url:`);

  const blender = blenderPath();
  if (!blender) die('Blender was not found. Install it from blender.org, or set BLENDER to its path. (The film works without models.)');
  const out = path.join(site, 'models', `${as}.glb`);
  const args = ['-b', '--factory-startup', '-P', path.join(site, 'scripts/prep_model.py'), '--', input, out, '--tris', String(opt.tris ?? 12000)];
  if (opt.height) args.push('--height', String(opt.height));
  if (opt.pose) args.push('--pose', String(opt.pose));
  if (opt['keep-anim']) args.push('--keep-anim');
  if (opt.look === 'real') args.push('--textures', String(opt.textures ?? 1024));
  const r = spawnSync(blender, args, { encoding: 'utf8', maxBuffer: 64 << 20 });
  const line = (r.stdout || '').split('\n').find(l => l.startsWith('PREP_RESULT '));
  if (!line) die(`Blender failed:\n${(r.stdout || '').split('\n').slice(-25).join('\n')}\n${r.stderr || ''}`);
  const res = JSON.parse(line.slice(12));
  const reg = readReg().filter(e => e.id !== as);
  reg.push({ id: as, file: `models/${as}.glb`, look: opt.look === 'real' ? 'real' : 'shape', ...credit, licenceLink: LICENCE_LINKS[credit.licence] ?? null,
    materials: res.materials, size: res.size_m, tris: res.tris, animations: res.animations });
  writeReg(reg);
  console.log(`models/${as}.glb  ${(res.bytes / 1024).toFixed(0)} KB, ${res.tris} tris (from ${res.tris_before}), ${res.size_m.width} × ${res.size_m.depth} × ${res.size_m.height} m`);
  console.log(`parts (material names, for kit.model's parts): ${res.materials.join(', ')}`);
  if (res.animations.length) console.log(`animations: ${res.animations.join(', ')}`);
  console.log(`credit: "${credit.title}" by ${credit.author}, ${credit.licence}, ${credit.source}`);
}

// ---- list / check -----------------------------------------------------------
function list() {
  const reg = readReg(); if (!reg.length) return console.log('No models yet.');
  for (const e of reg) console.log(`${e.id.padEnd(14)} ${e.file.padEnd(26)} "${e.title}" by ${e.author} · ${e.licence} · ${e.source}`);
}
export function checkModels(dir = site) {
  const file = path.join(dir, 'models.json'), problems = [];
  const reg = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
  for (const e of reg) {
    if (!ALLOWED.includes(e.licence)) problems.push(`${e.id}: licence "${e.licence}" is not allowed`);
    if (!['client', 'original'].includes(e.licence) && !(e.author && e.link)) problems.push(`${e.id}: missing author or link for the credit`);
    if (!fs.existsSync(path.join(dir, e.file))) problems.push(`${e.id}: ${e.file} is missing`);
  }
  return { count: reg.length, problems };
}
function check() {
  const { count, problems } = checkModels();
  if (problems.length) die(problems.join('\n'));
  console.log(`models ok (${count})`);
}

const cmds = { find, get, list, check };
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (!cmds[cmd]) die('usage: node scripts/models.mjs find "<words>" | get <source:id> --as <name> [...] | list | check');
  await cmds[cmd]();
}
