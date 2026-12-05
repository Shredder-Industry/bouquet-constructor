/* Flower sprites for the 3D bouquet: assets/flowers/fal/ (raw 1024 px PNG from tools/gen-flowers-fal.mjs, not in git)
   → assets/flowers/v2/<kind>_{side,q34,top}.webp (cropped square round the cutout, 512 px), and the head of each picture,
   measured from its alpha channel (tools/flower-measure.js), written into the FLOWER_VIEWS block of js/library.js.
   The side shot of each kind is the one chosen in fal/picks.txt ("kind=file").
   With kind arguments only those kinds are cropped and only their FLOWER_VIEWS entries are rewritten (the others are kept
   as they are); a kind without a picks.txt line takes <kind>_side.png, and a kind not in the library yet is taken for greenery.

   Usage: npm run prep:flowers [kind ...]   (needs `npm install` for sharp; the site itself loads none of this) */

import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import sharp from 'sharp';

const require = createRequire(import.meta.url);
const { measureBloom, squareCrop, viewMode, namingFile, discFill } = require('./flower-measure.js');
const { LIBRARY } = require('../js/library.js');

const SRC = 'assets/flowers/fal', OUT = 'assets/flowers/v2', LIBRARY_FILE = 'js/library.js';
const SPRITE = 512;
const WEBP = { quality: 80, alphaQuality: 90, effort: 6 };
const BUDGET = 6 * 1024 * 1024;   // spec: all 16 kinds × 3 shots at most ~6 MB
const SHOTS = ['side', 'q34', 'top'];
const BEGIN = '/* FLOWER_VIEWS:begin (tools/prep-flowers.mjs) */', END = '/* FLOWER_VIEWS:end */';
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };

async function picks() {
  const text = await readFile(join(SRC, 'picks.txt'), 'utf8');
  return Object.fromEntries(text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => l.split('=').map(s => s.trim())));
}

const flowerOf = kind => LIBRARY.flowers[kind] || { filler: true };

/* picks.txt may be absent when kinds are named: they then take their own <kind>_side.png */
async function picksFor(named) {
  if (!named.length) return picks();
  return existsSync(join(SRC, 'picks.txt')) ? picks() : {};
}

function sourceOf(kind, shot, chosen, named) {
  if (shot !== 'side') return join(SRC, `${kind}_${shot}.png`);
  if (chosen[kind]) return join(SRC, chosen[kind]);
  if (!named) throw new Error(`${SRC}/picks.txt: no side shot chosen for ${kind}`);
  return join(SRC, `${kind}_side.png`);
}

/* RGBA pixels of a square picture, the alpha channel on its own */
async function rgba(input, size) {
  const data = await input.ensureAlpha().raw().toBuffer();
  return { data, alpha: Uint8Array.from({ length: size * size }, (_, i) => data[i * 4 + 3]) };
}

/** one shot: crop, scale, save as WebP, measure the bloom on the saved size @returns {Promise<{view, bytes}>} */
async function prepShot(kind, shot, file) {
  if (!existsSync(file)) throw new Error(`missing ${file}`);
  const { width, height } = await sharp(file).metadata();
  if (width !== height) throw new Error(`${file}: ${width}×${height}, expected a square picture`);
  const full = await rgba(sharp(file), width);
  const crop = squareCrop(full.alpha, width);
  const pad = Math.max(0, -crop.left, -crop.top, crop.left + crop.side - width, crop.top + crop.side - width);
  const padded = await sharp(full.data, { raw: { width, height, channels: 4 } })
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: CLEAR }).raw().toBuffer();
  const raw = { width: width + 2 * pad, height: height + 2 * pad, channels: 4 };
  const sprite = sharp(padded, { raw }).extract({ left: crop.left + pad, top: crop.top + pad, width: crop.side, height: crop.side })
    .resize(SPRITE, SPRITE);
  const small = await rgba(sprite, SPRITE);
  const out = join(OUT, `${kind}_${shot}.webp`);
  await sharp(small.data, { raw: { width: SPRITE, height: SPRITE, channels: 4 } }).webp(WEBP).toFile(out);
  const box = measureBloom(small.alpha, SPRITE, viewMode(shot, flowerOf(kind))), m = { ...box, fill: discFill(small.alpha, SPRITE, box) };
  return { view: { src: out.replace(/\\/g, '/'), ...m }, bytes: (await stat(out)).size };
}

const literal = v => `{src:'${v.src}', cx:${v.cx}, cy:${v.cy}, w:${v.w}, h:${v.h}, fill:${v.fill}}`;
function viewsBlock(views) {
  const lines = Object.entries(views).map(([kind, shots]) =>
    `  ${kind}: {\n${SHOTS.map(s => `    ${s}: ${literal(shots[s])},`).join('\n')}\n  },`);
  return `${BEGIN}\nconst FLOWER_VIEWS = {\n${lines.join('\n')}\n};\n${END}`;
}

/* only the text between the markers changes; no markers → stop, never append to the file */
async function writeViews(views) {
  const text = await readFile(LIBRARY_FILE, 'utf8');
  const from = text.indexOf(BEGIN), to = text.indexOf(END);
  if (from < 0 || to < from) throw new Error(`${LIBRARY_FILE}: FLOWER_VIEWS markers not found`);
  await writeFile(LIBRARY_FILE, text.slice(0, from) + viewsBlock(views) + text.slice(to + END.length));
}

/* the FLOWER_VIEWS the library file holds now, read from its block (a kind may be there before it is in the library) */
async function currentViews() {
  const text = await readFile(LIBRARY_FILE, 'utf8');
  const from = text.indexOf(BEGIN), to = text.indexOf(END);
  if (from < 0 || to < from) throw new Error(`${LIBRARY_FILE}: FLOWER_VIEWS markers not found`);
  return new Function(`${text.slice(from, to)}; return FLOWER_VIEWS;`)();
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const named = process.argv.slice(2);
  const chosen = await picksFor(named);
  const views = named.length ? await currentViews() : {};
  let total = 0;
  for (const kind of named.length ? named : Object.keys(LIBRARY.flowers)) {
    views[kind] = {};
    for (const shot of SHOTS) {
      const file = sourceOf(kind, shot, chosen, named.length > 0);
      const { view, bytes } = await namingFile(file, () => prepShot(kind, shot, file));
      views[kind][shot] = view;
      total += bytes;
    }
    console.log(kind, SHOTS.map(s => `${s} w=${views[kind][s].w} h=${views[kind][s].h}`).join(' · '));
  }
  await writeViews(views);
  console.log(`total ${named.length ? 'of the named kinds ' : ''}${(total / 1024 / 1024).toFixed(2)} MB of ${(BUDGET / 1024 / 1024).toFixed(0)} MB`);
  if (total > BUDGET) throw new Error('over the budget: lower WEBP.quality or SPRITE');
}

main().catch(err => { console.error(err.message); process.exitCode = 1; });
