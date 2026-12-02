/* Wrap and ribbon photos for the 3D bouquet: the chosen raw PNG (assets/{wraps,ribbons}/fal/picks.txt, from
   tools/gen-wraps-fal.mjs, not in git) → cropped WebP in assets/wraps/v2/<wrap>_<size>_<view>.webp and
   assets/ribbons/v2/<ribbon>.webp, with the opening, tie and knot marked on tools/wrap-calibrate.html (fal/calib.json,
   shares of the raw picture) moved onto the crop, and the paper's outline (tools/wrap-measure.js); written into the
   WRAP_VIEWS and RIBBON_VIEWS blocks of js/library.js.
   Usage: npm run prep:wraps   (needs `npm install` for sharp; the site itself loads none of this) */

import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import sharp from 'sharp';

const require = createRequire(import.meta.url);
const { alphaBox, alphaOutline } = require('./wrap-measure.js');
const { WRAP_SIZES } = require('./wrap-prompts.js');

const LIBRARY_FILE = 'js/library.js';
const LONG = 768;                 // the longer side of a saved photo
const PAD = .02;                  // margin kept round the paper, share of its larger side
const WEBP = { quality: 80, alphaQuality: 90, effort: 6 };
const VIEWS = ['side', 'top'];
const r3 = v => Math.round(v * 1000) / 1000;

async function readPicks(dir) {
  const text = await readFile(join(dir, 'picks.txt'), 'utf8');
  return Object.fromEntries(text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => l.split('=').map(s => s.trim())));
}

/** crop a raw photo round its paper, save it, and map shares of the raw picture onto the crop */
async function prepPhoto(file, out) {
  if (!existsSync(file)) throw new Error(`missing ${file}`);
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const alpha = Uint8Array.from({ length: W * H }, (_, i) => data[i * 4 + 3]);
  let b;
  try { b = alphaBox(alpha, W, H); } catch (err) { throw new Error(`${file}: ${err.message}`); }
  const pad = Math.round(Math.max(b.w, b.h) * PAD);
  const left = Math.max(0, b.x - pad), top = Math.max(0, b.y - pad);
  const cw = Math.min(W, b.x + b.w + pad) - left, ch = Math.min(H, b.y + b.h + pad) - top;
  const scale = LONG / Math.max(cw, ch), ow = Math.round(cw * scale), oh = Math.round(ch * scale);
  const img = sharp(data, { raw: { width: W, height: H, channels: 4 } }).extract({ left, top, width: cw, height: ch }).resize(ow, oh);
  const small = await img.clone().raw().toBuffer();
  await img.webp(WEBP).toFile(out);
  const smallAlpha = Uint8Array.from({ length: ow * oh }, (_, i) => small[i * 4 + 3]);
  const x = v => r3((v * W - left) / cw), y = v => r3((v * H - top) / ch);
  return {
    src: out.replace(/\\/g, '/'), w: r3(cw / Math.max(cw, ch)), h: r3(ch / Math.max(cw, ch)),
    x, y, width: v => r3(v * W / cw), height: v => r3(v * H / ch),
    outline: alphaOutline(smallAlpha, ow, oh), bytes: (await stat(out)).size,
  };
}

const json = v => JSON.stringify(v).replace(/"(\w+)":/g, '$1:').replace(/"/g, "'");

async function wraps() {
  const dir = 'assets/wraps/fal', out = 'assets/wraps/v2';
  const picks = await readPicks(dir), calib = JSON.parse(await readFile(join(dir, 'calib.json'), 'utf8'));
  await mkdir(out, { recursive: true });
  const wrapKeys = [...new Set(Object.keys(picks).map(k => k.split('_')[0]))].sort();
  const views = {};
  for (const wrap of wrapKeys) {
    views[wrap] = { sizes: [] };
    for (const [size, flowers] of Object.entries(WRAP_SIZES)) {
      const entry = { key: size, flowers };
      for (const view of VIEWS) {
        const name = `${wrap}_${size}_${view}`, c = calib[name];
        if (!picks[name] || !c) throw new Error(`${name}: no pick or no calibration`);
        const p = await prepPhoto(join(dir, picks[name]), join(out, `${name}.webp`));
        entry[view] = view === 'side'
          ? { src: p.src, w: p.w, h: p.h, open: { cx: p.x(c.open.cx), cy: p.y(c.open.cy), rx: p.width(c.open.rx), ry: p.height(c.open.ry) },
            tie: { x: p.x(c.tie.x), y: p.y(c.tie.y) }, outline: p.outline }
          : { src: p.src, w: p.w, h: p.h, open: { cx: p.x(c.open.cx), cy: p.y(c.open.cy), r: p.width(c.open.r) }, outline: p.outline };
        entry[view].bytes = p.bytes;
      }
      views[wrap].sizes.push(entry);
    }
  }
  return views;
}

async function ribbons() {
  const dir = 'assets/ribbons/fal', out = 'assets/ribbons/v2';
  const picks = await readPicks(dir), calib = JSON.parse(await readFile(join(dir, 'calib.json'), 'utf8'));
  await mkdir(out, { recursive: true });
  const views = {};
  for (const [name, file] of Object.entries(picks)) {
    if (!calib[name]) throw new Error(`${name}: no calibration`);
    const p = await prepPhoto(join(dir, file), join(out, `${name}.webp`));
    views[name] = { src: p.src, w: p.w, h: p.h, knot: { x: p.x(calib[name].knot.x), y: p.y(calib[name].knot.y) } };
  }
  return views;
}

/* only the text between the markers changes; no markers → stop, never append to the file */
function replaceBlock(text, name, body) {
  const begin = `/* ${name}:begin (tools/prep-wraps.mjs) */`, end = `/* ${name}:end */`;
  const from = text.indexOf(begin), to = text.indexOf(end);
  if (from < 0 || to < from) throw new Error(`${LIBRARY_FILE}: ${name} markers not found`);
  return text.slice(0, from) + `${begin}\nconst ${name} = ${body};\n${end}` + text.slice(to + end.length);
}

function wrapBody(views) {
  return '{\n' + Object.entries(views).map(([wrap, { sizes }]) => `  ${wrap}: { sizes: [\n`
    + sizes.map(s => `    { key:'${s.key}', flowers:${s.flowers},\n`
      + VIEWS.map(v => { const { bytes, ...rest } = s[v]; return `      ${v}: ${json(rest)},`; }).join('\n') + '\n    },').join('\n')
    + '\n  ] },').join('\n') + '\n}';
}

async function main() {
  const w = await wraps(), r = await ribbons();
  for (const [wrap, { sizes }] of Object.entries(w)) {
    const kb = sizes.flatMap(s => VIEWS.map(v => s[v].bytes)).reduce((a, b) => a + b, 0) / 1024;
    console.log(wrap, `${kb.toFixed(0)} KB`);
  }
  let text = await readFile(LIBRARY_FILE, 'utf8');
  text = replaceBlock(text, 'WRAP_VIEWS', wrapBody(w));
  text = replaceBlock(text, 'RIBBON_VIEWS', '{\n' + Object.entries(r).map(([k, v]) => `  ${k}: ${json(v)},`).join('\n') + '\n}');
  await writeFile(LIBRARY_FILE, text);
}

main().catch(err => { console.error(err.message); process.exitCode = 1; });
