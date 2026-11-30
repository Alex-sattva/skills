#!/usr/bin/env node
// Copy the interactive-film template into a new folder.
//   node <skill>/scripts/new-film.mjs <folder>
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.resolve(here, '..', 'template');
const dest = process.argv[2];
if (!dest) { console.error('Usage: node new-film.mjs <folder>'); process.exit(1); }
const target = path.resolve(dest);
if (fs.existsSync(target) && fs.readdirSync(target).length) { console.error(`${target} exists and is not empty. Pick an empty folder.`); process.exit(1); }
const skip = new Set(['node_modules', 'dist', 'assets-src', '.DS_Store']);
fs.cpSync(src, target, { recursive: true, filter: p => !skip.has(path.basename(p)) && !path.basename(p).startsWith('shots-') && path.basename(p) !== 'shots' });
console.log(`Created ${target}
Next:
  cd ${dest}
  edit film.json (title, palette, clock, shared copy) and meta.json (one row per scene)
  npm i -D playwright && npx playwright install chromium     # once, for the shots
  node build.mjs && node shots.mjs --both`);
