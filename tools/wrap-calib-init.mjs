/* First guesses of every chosen wrap and ribbon photo's opening, tie and knot (tools/wrap-measure.js guess*), written into
   assets/{wraps,ribbons}/fal/calib.json for tools/wrap-calibrate.html to check by eye. Entries already there are kept:
   a corrected marker is never overwritten. Usage: node tools/wrap-calib-init.mjs */

import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import sharp from 'sharp';

const require = createRequire(import.meta.url);
const { guessSide, guessTop, guessKnot } = require('./wrap-measure.js');

async function picks(dir) {
  const text = await readFile(join(dir, 'picks.txt'), 'utf8');
  return Object.fromEntries(text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => l.split('=').map(s => s.trim())));
}

async function alphaOf(file) {
  const { data, info } = await sharp(file).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  return [data, info.width, info.height];
}

for (const dir of ['assets/wraps/fal', 'assets/ribbons/fal']) {
  const out = join(dir, 'calib.json');
  const calib = existsSync(out) ? JSON.parse(await readFile(out, 'utf8')) : {};
  for (const [name, file] of Object.entries(await picks(dir))) {
    if (calib[name]) continue;
    const a = await alphaOf(join(dir, file));
    calib[name] = name.endsWith('_side') ? guessSide(...a) : name.endsWith('_top') ? guessTop(...a) : guessKnot(...a);
  }
  await writeFile(out, JSON.stringify(calib, null, 2) + '\n');
  console.log(out, Object.keys(calib).length);
}
