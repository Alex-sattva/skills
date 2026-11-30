#!/usr/bin/env node
// Copy the brand-story-site template into a new folder.
//   node <skill>/scripts/new-site.mjs <folder> [--name <package-name>]
// Then: cd <folder> && npm install && npx playwright install chromium && npm run dev
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.resolve(here, '..', 'template');
const dest = process.argv[2];
if (!dest) { console.error('Usage: node new-site.mjs <folder> [--name <package-name>]'); process.exit(1); }
const target = path.resolve(dest);
if (fs.existsSync(target) && fs.readdirSync(target).length) { console.error(`${target} exists and is not empty. Pick an empty folder.`); process.exit(1); }
const skip = new Set(['node_modules', 'dist', 'shots', 'assets-src', '.DS_Store']);
fs.cpSync(src, target, { recursive: true, filter: p => !skip.has(path.basename(p)) });
const i = process.argv.indexOf('--name');
const name = i > 0 ? process.argv[i + 1] : path.basename(target).toLowerCase().replace(/[^a-z0-9-]+/g, '-');
const pkgPath = path.join(target, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')); pkg.name = name;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
console.log(`Created ${target}
Next:
  cd ${dest}
  npm install
  npx playwright install chromium   # once, for npm run verify
  npm run dev                       # http://localhost:5173  (add ?test to skip the gate and pause time)
Edit src/content.js and src/scenes/ for the new brand.
Free 3D props: npm run model -- find "<thing>"   (needs Blender to clean them up)`);
