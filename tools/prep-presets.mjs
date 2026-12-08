/* Card pictures of the ready bouquets: assets/presets/raw/<id>.png (768×1024 shots on a clear background from
   tools/preset-shots.html, not in git) → assets/presets/<id>.webp, trimmed to the bouquet and its shadow, SHOT_H tall,
   and their sizes written into js/preset-shots.js (PRESET_SHOTS), which js/preset-card.js reads.

   Usage: npm run prep:presets   (needs `npm install` for sharp; the site itself loads none of this) */

import { readdir, writeFile, mkdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import sharp from 'sharp';

const require = createRequire(import.meta.url);
const { SHOP } = require('../js/shop.js');

const RAW = 'assets/presets/raw', OUT = 'assets/presets', SHOTS_FILE = 'js/preset-shots.js';
const SHOT_H = 360;            // twice the tallest plate (css/atelier.css .cshot), sharp on a retina phone
const PAD = 8;                 // clear pixels kept round the trimmed bouquet
const WEBP = { quality: 80, alphaQuality: 90, effort: 6 };
const BUDGET = 400 * 1024;     // spec: all the card pictures together

/** one shot: trim the clear margin, scale to SHOT_H, save as WebP @returns {Promise<{w, h, bytes}>} */
async function prepShot(id) {
  const trimmed = await sharp(join(RAW, `${id}.png`)).trim({ threshold: 1 }).toBuffer();
  const out = join(OUT, `${id}.webp`);
  const info = await sharp(trimmed)
    .resize({ height: SHOT_H - 2 * PAD, fit: 'inside' })
    .extend({ top: PAD, bottom: PAD, left: PAD, right: PAD, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp(WEBP).toFile(out);
  return { w: info.width, h: info.height, bytes: (await stat(out)).size };
}

const shotsSource = sizes => `/* Sizes of the ready-bouquet card pictures, assets/presets/<id>.webp. Written by tools/prep-presets.mjs: do not edit */
const PRESET_SHOTS = {
${Object.entries(sizes).map(([id, s]) => `  '${id}': { w: ${s.w}, h: ${s.h} },`).join('\n')}
};

if (typeof module !== 'undefined') module.exports = { PRESET_SHOTS };
`;

async function main() {
  if (!existsSync(RAW)) throw new Error(`no ${RAW}: take the shots in tools/preset-shots.html first`);
  await mkdir(OUT, { recursive: true });
  const ids = SHOP.presets.map(p => p.id).filter(Boolean);
  const raw = (await readdir(RAW)).filter(f => f.endsWith('.png')).map(f => f.slice(0, -4));
  for (const id of raw.filter(f => !ids.includes(f))) console.warn(`skipped ${id}.png: no ready bouquet with this id in js/shop.js`);
  for (const id of ids.filter(i => !raw.includes(i))) console.warn(`no shot for «${id}»: its card keeps the round flower photos`);
  const sizes = {};
  let total = 0;
  for (const id of ids.filter(i => raw.includes(i))) {
    const { w, h, bytes } = await prepShot(id);
    sizes[id] = { w, h };
    total += bytes;
    console.log(`${id}.webp  ${w}×${h}  ${(bytes / 1024).toFixed(1)} KB`);
  }
  await writeFile(SHOTS_FILE, shotsSource(sizes));
  console.log(`${Object.keys(sizes).length} shots, ${(total / 1024).toFixed(1)} KB in all → ${SHOTS_FILE}`);
  if (total > BUDGET) { console.error(`over the ${BUDGET / 1024} KB budget`); process.exitCode = 1; }
}

main().catch(err => { console.error(err.message); process.exitCode = 1; });
