/* Generate the Vverx shelf's paper rolls and ribbon spools with fal.ai Seedream (docs/superpowers/specs/2026-12-08-vverx-shelf-design.md,
   step 2): one roll per wrap, one spool per ribbon, all in one studio look on a transparent background, so the shelf shows
   the florist's own stock instead of colour swatches. Picked variants go to assets/shelf/ after the user has seen them.

   Usage (the key stays in .env.local, never in the repo):
     node --env-file=.env.local tools/gen-shelf-props.mjs OUT_DIR [roll|spool|<name> ...]
   Writes OUT_DIR/<job>_<n>.png. Each image is a paid request. */

import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { falRun, falAll } from './fal-queue.mjs';

const MODEL = 'bytedance/seedream/v5.5/text-to-image';
const VARIANTS = 2;
const SIZE = { width: 1024, height: 1024 };

/* one look for every prop: a florist's stock photographed like a product, warm soft light, nothing else in the frame */
const LOOK = 'photorealistic studio product photo, soft warm diffused light from the upper left, gentle contact shadow, '
  + 'three-quarter view from slightly above, centred, fills most of the frame, isolated on a transparent background, '
  + 'no table, no hands, no text, no logo, no other objects';

const roll = paper => `a single florist's roll of ${paper}, the roll standing upright on its end, `
  + `a short length of the sheet unrolled and gently curling forward at the bottom, ${LOOK}`;
const spool = ribbon => `a single spool of ${ribbon} wound neatly on a natural light wood spool lying on its side, `
  + `a loose end of the ribbon falling in a soft curl in front of it, ${LOOK}`;

/* colours from the catalogue (js/library.js wraps.front, ribbons.color) */
const JOBS = {
  roll_kraft: roll('natural brown kraft wrapping paper (#C8A276) with a matte fibrous texture'),
  roll_white: roll('matte white florist wrapping paper (#F5F3EF), smooth, slightly translucent at the edge'),
  roll_powder: roll('dusty powder pink felt wrapping material (#EBC9C7), soft and thick'),
  roll_graphite: roll('graphite dark grey matte wrapping paper (#43484E)'),
  spool_satin: spool('off-white satin ribbon (#F7F4EE) with a soft sheen'),
  spool_wine: spool('deep burgundy wine satin ribbon (#7A1F33) with a soft sheen'),
  spool_sage: spool('muted sage green satin ribbon (#8DA58F)'),
  spool_jute: spool('natural jute twine ribbon (#B99868), rough woven fibres'),
};

async function main() {
  const [out, ...picks] = process.argv.slice(2);
  const key = process.env.FAL_KEY;
  if (!out || !key) throw new Error('usage: node --env-file=.env.local tools/gen-shelf-props.mjs OUT_DIR [roll|spool|<name> ...] (needs FAL_KEY)');
  await mkdir(out, { recursive: true });
  const names = Object.keys(JOBS).filter(n => !picks.length || picks.some(p => n.startsWith(p)));
  const ok = await falAll(names.map(name => async () => {
    const imgs = await falRun(key, MODEL, { prompt: JOBS[name], image_size: SIZE, num_images: VARIANTS, output_format: 'png',
      background: 'transparent' }, name);
    await Promise.all(imgs.map((buf, i) => writeFile(join(out, `${name}_${i + 1}.png`), buf)));
    console.log(`${name}: ${imgs.length} image(s)`);
  }));
  if (!ok) process.exitCode = 1;
}

main().catch(e => { console.error(e.message); process.exitCode = 1; });
