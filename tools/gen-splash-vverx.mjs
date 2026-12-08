/* Generate the Vverx Flowers splash pictures with fal.ai Seedream: a warm sky backdrop (wide and tall) and the two peonies of
   their logo (white, magenta) cut out on a transparent background. Picked variants are prepared for the page by tools/prep-splash-vverx.mjs.

   Usage (the key stays in .env.local, never in the repo):
     node --env-file=.env.local tools/gen-splash-vverx.mjs OUT_DIR [sky|peony|band ...]
   Writes OUT_DIR/<job>_<n>.png. Each image is a paid request. */

import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { falRun, falAll } from './fal-queue.mjs';

const MODEL = 'bytedance/seedream/v5.5/text-to-image';
const VARIANTS = 2;

/* their palette: plum #2B0B1D, caramel #99531F, cream #F5F0EB; the sky runs plum at the top into peach and cream below */
const SKY = 'dreamy soft sky full of fluffy clouds at golden hour, warm cream and peach clouds glowing with soft light, '
  + 'the sky deepens to dusty rose and muted plum at the very top, gentle caramel haze near the bottom, '
  + 'airy, romantic, editorial fashion campaign backdrop, smooth and calm, no birds, no sun disc, no text, no people, '
  + 'large empty calm area in the centre';

/* the peonies of their logo: a white cluster with a bud (top-left corner of the frame), a magenta one (bottom-right) */
const PEONY = 'lush realistic peony flowers with a few dark green leaves, painterly fine-art botanical look, soft warm light, '
  + 'rich petal detail, isolated on a transparent background, no vase, no shadow, no text';
const PEONY_WHITE = `two fully open creamy white peonies with pale yellow centres and one small round green bud, ${PEONY}`;
const PEONY_MAGENTA = `two fully open deep magenta fuchsia peonies with ruffled petals and a half-open bud, ${PEONY}`;

/* the band of flowers along the foot of the screen that the logo rises out of, in the logo's colours */
const BAND = 'a lush dense horizontal border of flowers running along the whole width of the image: creamy white peonies, '
  + 'deep magenta fuchsia peonies, blush pink and soft peach garden roses, a few buds and dark green leaves, '
  + 'seen from the front at eye level, blooms of different heights so the top edge is uneven and airy, bottom edge full, '
  + 'painterly realistic fine-art look, soft warm golden light, isolated on a transparent background, no vase, no text';

const JOBS = {
  sky_wide: { prompt: SKY, size: { width: 2048, height: 1152 } },
  sky_tall: { prompt: SKY, size: { width: 1152, height: 2048 } },
  peony_white: { prompt: PEONY_WHITE, size: { width: 1536, height: 1536 }, transparent: true },
  peony_magenta: { prompt: PEONY_MAGENTA, size: { width: 1536, height: 1536 }, transparent: true },
  band: { prompt: BAND, size: { width: 2560, height: 1024 }, transparent: true },
};

async function main() {
  const [out, ...picks] = process.argv.slice(2);
  const key = process.env.FAL_KEY;
  if (!out || !key) throw new Error('usage: node --env-file=.env.local tools/gen-splash-vverx.mjs OUT_DIR [sky|peony|band ...] (needs FAL_KEY)');
  await mkdir(out, { recursive: true });
  const names = Object.keys(JOBS).filter(n => !picks.length || picks.some(p => n.startsWith(p)));
  const ok = await falAll(names.map(name => async () => {
    const { prompt, size, transparent } = JOBS[name];
    const imgs = await falRun(key, MODEL, { prompt, image_size: size, num_images: VARIANTS, output_format: 'png',
      ...(transparent ? { background: 'transparent' } : {}) }, name);
    await Promise.all(imgs.map((buf, i) => writeFile(join(out, `${name}_${i + 1}.png`), buf)));
    console.log(`${name}: ${imgs.length} image(s)`);
  }));
  if (!ok) process.exitCode = 1;
}

main().catch(e => { console.error(e.message); process.exitCode = 1; });
