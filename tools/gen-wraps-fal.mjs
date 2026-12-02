/* Generate the 3D bouquet's wrap and ribbon photos with fal.ai Seedream 5.5 as transparent PNG (prompts: tools/wrap-prompts.js).
   Usage (the key stays in .env.local, never in the repo):
     node --env-file=.env.local tools/gen-wraps-fal.mjs wraps OUT_DIR [--variants=2] wrap:size:view [...]
     node --env-file=.env.local tools/gen-wraps-fal.mjs ribbons OUT_DIR [--variants=2] ribbon [...]
   Writes OUT_DIR/<wrap>_<size>_<view>_v<n>.png or OUT_DIR/<ribbon>_v<n>.png. Each image is a paid request.
   Choose by hand into OUT_DIR/picks.txt, then mark the opening on tools/wrap-calibrate.html and run npm run prep:wraps. */

import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { falRun, falAll } from './fal-queue.mjs';

const require = createRequire(import.meta.url);
const { wrapPrompt, ribbonPrompt } = require('./wrap-prompts.js');

const MODEL = 'bytedance/seedream/v5.5/text-to-image';
const SIZE = { width: 1024, height: 1024 };
const MAX_VARIANTS = 2;
const key = process.env.FAL_KEY;

/* one paid request per item, `variants` images in it */
function job(prompt, name, outDir, variants) {
  return async () => {
    const imgs = await falRun(key, MODEL, { prompt, image_size: SIZE, num_images: variants, output_format: 'png', background: 'transparent' }, name);
    await Promise.all(imgs.map((img, i) => writeFile(join(outDir, `${name}_v${i + 1}.png`), img)));
    console.log('done', name, imgs.length);
  };
}

async function main() {
  const argv = process.argv.slice(2), flag = argv.find(a => a.startsWith('--variants='));
  const [mode, outDir, ...items] = argv.filter(a => a !== flag);
  const variants = flag ? Number(flag.split('=')[1]) : 1;
  if (!key) throw new Error('FAL_KEY is not set: run with --env-file=.env.local');
  if (!Number.isInteger(variants) || variants < 1 || variants > MAX_VARIANTS) throw new Error(`--variants: 1..${MAX_VARIANTS}`);
  if (!outDir || !items.length || !['wraps', 'ribbons'].includes(mode)) throw new Error('usage: see the comment at the top of this file');
  // build every prompt first: an unknown key stops the run before anything is paid for
  const jobs = items.map(item => {
    if (mode === 'ribbons') return job(ribbonPrompt(item), item, outDir, variants);
    const [wrap, size, view] = item.split(':');
    return job(wrapPrompt(wrap, size, view), `${wrap}_${size}_${view}`, outDir, variants);
  });
  await mkdir(outDir, { recursive: true });
  if (!await falAll(jobs)) process.exitCode = 1;
}

main().catch(err => { console.error(err.message); process.exitCode = 1; });
