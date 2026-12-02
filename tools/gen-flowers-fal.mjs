/* Generate flower photos with fal.ai Seedream as transparent PNG cutouts, in one shared light and framing.
   side:   text-to-image, a few variants per flower (and per model, to compare models).
   angles: image edit from a chosen side photo, so the 3/4 and top views show the same bloom; views already on disk are skipped.

   Usage (the key stays in .env.local, never in the repo):
     node --env-file=.env.local tools/gen-flowers-fal.mjs side OUT_DIR key [key ...]
     node --env-file=.env.local tools/gen-flowers-fal.mjs angles OUT_DIR [--variants=2] key=side_file.png [key=side_file.png ...]
   Writes OUT_DIR/<key>_<model>_<n>.png (side) or OUT_DIR/<key>_<view>.png (angles). Each image is a paid request. */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { existsSync } from 'node:fs';

const QUEUE = 'https://queue.fal.run/';
const MEDIA_HOST = /^https:\/\/([a-z0-9-]+\.)*fal\.media\//;
const POLL_MS = 3000, MAX_WAIT_MS = 240_000;
const SIZE = { width: 1024, height: 1024 };

/* text-to-image model: 5.5 returns a transparent background natively (the trial also tried 5.0 Pro: white background only) */
const SIDE_MODELS = {
  s55: { id: 'bytedance/seedream/v5.5/text-to-image', n: 2, transparent: true },
};
const EDIT_MODEL = 'bytedance/seedream/v5.5/edit';

const LIGHT = 'soft diffuse daylight from the top left, gentle natural shadows inside the petals, realistic studio product photo, high detail, botanically accurate';
const BG = transparent => (transparent ? 'isolated on a transparent background' : 'isolated on a plain pure white background');

/* botanical descriptions, keys as in js/library.js: the variety, its real colour and how open the bloom is.
   sprig: greenery and fillers are shown as one sprig, not one bloom */
const FLOWERS = {
  rose_red: { desc: 'deep velvety red hybrid tea rose, Red Naomi variety, half-open bloom with a high spiral centre' },
  rose_cream: { desc: 'cream ivory hybrid tea rose with a warm pale-apricot heart, half-open bloom with a tight spiral centre' },
  rose_powder: { desc: 'dusty powder-pink hybrid tea rose, half-open bloom with a tight spiral centre and velvety outer petals rolling back at the tips' },
  rose_white: { desc: 'pure white hybrid tea rose, Avalanche variety, half-open bloom with a tight spiral centre and a faint green tint at the base' },
  rose_spray: { desc: 'pale pink spray rose: one short branching stem carrying five small open roses and two buds', sprig: true },
  peony_pink: { desc: 'bright pink herbaceous peony, Sarah Bernhardt variety, fully open double bloom with many ruffled petals' },
  peony_white: { desc: 'white herbaceous peony, Duchesse de Nemours variety, fully open double bloom with many ruffled creamy-white petals and a faint warm cream centre' },
  hydrangea_blue: { desc: 'blue mophead hydrangea, one big round dome-shaped flower head made of many small four-petal sky-blue florets' },
  tulip_yellow: { desc: 'bright yellow single tulip, closed egg-shaped cup bloom with smooth satin petals' },
  tulip_lilac: { desc: 'soft lilac purple single tulip, closed egg-shaped cup bloom with smooth satin petals' },
  sunflower: { desc: 'sunflower, golden-yellow ray petals around a large dark brown seed centre' },
  daisy: { desc: 'chamomile daisy (matricaria), white petals around a domed bright yellow centre' },
  chrysanthemum: { desc: 'creamy white chrysanthemum, round full pompon bloom with many thin incurved petals, creamy white with a pale lime-green centre' },
  lavender: { desc: 'lavender: three stems tied together, each with a slender spike of small violet-purple flowers', sprig: true },
  eucalyptus: { desc: 'silver dollar eucalyptus sprig with round flat blue-grey-green coin leaves along a thin stem', sprig: true },
  gypsophila: { desc: "baby's breath (gypsophila) sprig, a cloud of tiny white flowers on fine branching stems", sprig: true },
  eustoma: { desc: 'Eustoma grandiflorum (lisianthus), double ruffled rose-like bloom, pale lilac petals with deeper violet edges' },
};

const FRAME = 'centred, the subject fills only about half of the frame with generous empty space on every side, nothing touching the edges';
const sidePrompt = (f, transparent) => (f.sprig
  ? `a single ${f.desc}, standing upright, seen from the side`
  : `a single ${f.desc}, on a short stem with one or two leaves, seen from the side and slightly above`)
  + `, ${FRAME}, ${LIGHT}, ${BG(transparent)}`;
const VIEWS = {
  /* the first wording gave near side views for the roses and the hydrangea: the camera now stands clearly over the flower */
  q34: 'the camera is raised high and looks down at the flower at a steep 45 degree angle from above, as if standing over a table: the open face of the bloom faces the camera and fills most of the view as a wide oval, its spiral centre clearly visible in the upper middle; the outer side of the bloom shows only as a thin band below; the stem is almost hidden, only a short stub below',
  top: 'seen from directly above, looking straight down into the centre of the bloom, round and symmetrical, no stem visible',
};
const SPRIG_VIEWS = {
  q34: 'with the camera tilted 45 degrees downward, the sprig seen from above at an angle, its tip pointing up and away from the viewer',
  top: 'seen from directly above, looking straight down on the tip of the sprig, its leaves or flowers spreading around it',
};
const anglePrompt = (view, sprig) => `The same ${sprig ? 'sprig' : 'single flower'} as in the reference image: identical variety, colour, `
  + `petal count and petal shape. Show it ${(sprig ? SPRIG_VIEWS : VIEWS)[view]}. Same scale, ${FRAME}, ${LIGHT}, ${BG(true)}`;

const key = process.env.FAL_KEY;

/* GETs (status, result, download) are retried on network errors; a submit is not, a retry could pay twice */
const RETRIES = 3, CONCURRENCY = 4;
async function retry(fn) {
  for (let i = 1; ; i++) {
    try { return await fn(); } catch (err) {
      if (i >= RETRIES || !/fetch failed/.test(err.message)) throw err;
      await new Promise(r => setTimeout(r, POLL_MS * i));
    }
  }
}

async function fal(url, init = {}) {
  if (!init.method) return retry(() => falOnce(url, init));
  return falOnce(url, init);
}

async function falOnce(url, init) {
  const resp = await fetch(url, { ...init, headers: { authorization: `Key ${key}`, 'content-type': 'application/json', ...(init.headers || {}) } });
  const body = await resp.json().catch(() => null);
  if (!resp.ok) throw new Error(`fal ${resp.status}: ${JSON.stringify(body).slice(0, 300)}`);
  return body;
}

/** submit one queue job, wait for it, download every image @returns {Promise<Buffer[]>} */
async function run(model, input, label) {
  const sub = await fal(`${QUEUE}${model}`, { method: 'POST', body: JSON.stringify(input) });
  const start = Date.now();
  for (;;) {
    if (Date.now() - start > MAX_WAIT_MS) throw new Error(`${label}: timed out`);
    await new Promise(r => setTimeout(r, POLL_MS));
    const { status } = await fal(sub.status_url);
    if (status === 'COMPLETED') break;
    if (status !== 'IN_QUEUE' && status !== 'IN_PROGRESS') throw new Error(`${label}: status ${status}`);
  }
  const result = await fal(sub.response_url);
  const urls = (result.images || []).map(i => i.url).filter(u => MEDIA_HOST.test(u));
  if (!urls.length) throw new Error(`${label}: no image in ${JSON.stringify(result).slice(0, 200)}`);
  return Promise.all(urls.map(u => retry(async () => Buffer.from(await (await fetch(u)).arrayBuffer()))));
}

async function side(outDir, keys) {
  const jobs = keys.flatMap(k => Object.entries(SIDE_MODELS).map(([m, cfg]) => async () => {
    const t = cfg.transparent;
    const imgs = await run(cfg.id, { prompt: sidePrompt(FLOWERS[k], t), image_size: SIZE, num_images: cfg.n, output_format: 'png',
      ...(t ? { background: 'transparent' } : {}) }, `${k}/${m}`);
    await Promise.all(imgs.map((b, i) => writeFile(join(outDir, `${k}_${m}_${i + 1}.png`), b)));
    console.log('done', k, m, imgs.length);
  }));
  return jobs;
}

/* variants > 1: that many images per view in one request, saved as <key>_<view>_v<n>.png to choose from by hand
   (copy the chosen one to <key>_<view>.png); a view whose <key>_<view>.png exists is skipped either way */
const MAX_VARIANTS = 2;
async function angles(outDir, pairs, variants = 1) {
  return pairs.flatMap(p => {
    const [k, file] = p.split('=');
    return Object.keys(VIEWS).filter(view => !existsSync(join(outDir, `${k}_${view}.png`))).map(view => async () => {
      const ref = `data:image/png;base64,${(await readFile(file)).toString('base64')}`;
      const imgs = await run(EDIT_MODEL, { prompt: anglePrompt(view, Boolean(FLOWERS[k] && FLOWERS[k].sprig)), image_urls: [ref], image_size: SIZE,
        num_images: variants, output_format: 'png', background: 'transparent' }, `${k}/${view}`);
      const name = i => (variants > 1 ? `${k}_${view}_v${i + 1}.png` : `${k}_${view}.png`);
      await Promise.all(imgs.map((img, i) => writeFile(join(outDir, name(i)), img)));
      console.log('done', k, view, imgs.length);
    });
  });
}

async function main() {
  const argv = process.argv.slice(2), flag = argv.find(a => a.startsWith('--variants='));
  const [mode, outDir, ...args] = argv.filter(a => a !== flag);
  const variants = flag ? Number(flag.split('=')[1]) : 1;
  if (!key) throw new Error('FAL_KEY is not set: run with --env-file=.env.local');
  if (!Number.isInteger(variants) || variants < 1 || variants > MAX_VARIANTS) throw new Error(`--variants: 1..${MAX_VARIANTS}`);
  if (!outDir || !args.length || !['side', 'angles'].includes(mode)) throw new Error('usage: see the comment at the top of this file');
  const unknown = mode === 'side' ? args.filter(k => !FLOWERS[k]) : [];
  if (unknown.length) throw new Error(`unknown flowers: ${unknown.join(', ')}`);
  await mkdir(outDir, { recursive: true });
  const jobs = mode === 'side' ? await side(outDir, args) : await angles(outDir, args, variants);
  /* a few at a time: 32 parallel uploads of 2 MB reference images dropped connections */
  const results = [];
  for (let i = 0; i < jobs.length; i += CONCURRENCY) results.push(...await Promise.allSettled(jobs.slice(i, i + CONCURRENCY).map(j => j())));
  results.filter(r => r.status === 'rejected').forEach(r => console.error('FAILED', r.reason.message));
  if (results.some(r => r.status === 'rejected')) process.exitCode = 1;
}

main().catch(err => { console.error(err.message); process.exitCode = 1; });
