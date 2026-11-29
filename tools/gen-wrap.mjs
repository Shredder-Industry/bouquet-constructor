/* Generate wrap paper and ribbon bow photos with fal.ai Seedream 5.5 (text-to-image).
   Paper sheets come back opaque and square (they fill the drawn wrap shapes); bows come back as transparent PNG cutouts.

   Usage (the key stays in .env.local, never in the repo):
     node --env-file=.env.local tools/gen-wrap.mjs OUT_DIR key [key ...]
   Keys: see JOBS below. Writes OUT_DIR/<key>.png. Each image is a paid request. */

import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const MODEL = 'bytedance/seedream/v5.5/text-to-image';
const QUEUE = 'https://queue.fal.run/';
const MEDIA_HOST = /^https:\/\/([a-z0-9-]+\.)*fal\.media\//;
const POLL_MS = 3000, MAX_WAIT_MS = 180_000;

const LIGHT = 'soft diffuse daylight from the top left, realistic studio product photo, high detail';
const SHEET = desc => ({
  prompt: `${desc}, a large flat sheet filling the whole frame edge to edge, seen straight on, gentle natural creases and soft folds, `
    + `subtle paper fibres visible, even exposure with no hard shadows, ${LIGHT}`,
  background: 'opaque', size: { width: 1024, height: 1024 },
});
const BOW = desc => ({
  prompt: `a single neat florist bow tied from ${desc}, two loops and two ribbon tails hanging straight down, front view, `
    + `centred with empty space around it, isolated, ${LIGHT}`,
  background: 'transparent', size: { width: 1024, height: 1024 },
});

const JOBS = {
  kraft_sheet: SHEET('brown kraft wrapping paper used by florists'),
  white_sheet: SHEET('matte off-white florist wrapping paper'),
  powder_sheet: SHEET('soft dusty pink felt florist wrapping sheet'),
  graphite_sheet: SHEET('matte dark graphite grey florist wrapping paper'),
  satin_bow: BOW('glossy white satin ribbon'),
  wine_bow: BOW('deep burgundy satin ribbon'),
  sage_bow: BOW('muted sage green satin ribbon'),
  jute_bow: BOW('natural jute twine ribbon'),
};

const key = process.env.FAL_KEY;
const [outDir, ...wanted] = process.argv.slice(2);

async function fal(url, init = {}) {
  const resp = await fetch(url, { ...init, headers: { authorization: `Key ${key}`, 'content-type': 'application/json', ...(init.headers || {}) } });
  const body = await resp.json().catch(() => null);
  if (!resp.ok) throw new Error(`fal ${resp.status}: ${JSON.stringify(body).slice(0, 300)}`);
  return body;
}

async function generate(name) {
  const job = JOBS[name];
  const sub = await fal(`${QUEUE}${MODEL}`, { method: 'POST', body: JSON.stringify({
    prompt: job.prompt, image_size: job.size, num_images: 1, output_format: 'png', background: job.background,
  }) });
  const start = Date.now();
  for (;;) {
    if (Date.now() - start > MAX_WAIT_MS) throw new Error(`${name}: timed out`);
    await new Promise(r => setTimeout(r, POLL_MS));
    const { status } = await fal(sub.status_url);
    if (status === 'COMPLETED') break;
    if (status !== 'IN_QUEUE' && status !== 'IN_PROGRESS') throw new Error(`${name}: status ${status}`);
  }
  const url = (await fal(sub.response_url)).images?.[0]?.url || '';
  if (!MEDIA_HOST.test(url)) throw new Error(`${name}: unexpected image url`);
  const img = await fetch(url);
  if (!img.ok) throw new Error(`${name}: download ${img.status}`);
  await writeFile(join(outDir, `${name}.png`), Buffer.from(await img.arrayBuffer()));
  console.log(`${name}: ok`);
}

if (!key) { console.error('FAL_KEY is not set: add it to .env.local and run with node --env-file=.env.local'); process.exit(1); }
const unknown = wanted.filter(n => !JOBS[n]);
if (!outDir || !wanted.length || unknown.length) {
  console.error(`usage: node --env-file=.env.local tools/gen-wrap.mjs OUT_DIR key [...]\nkeys: ${Object.keys(JOBS).join(', ')}`
    + (unknown.length ? `\nunknown: ${unknown.join(', ')}` : ''));
  process.exit(1);
}
await mkdir(outDir, { recursive: true });
const results = await Promise.allSettled(wanted.map(generate));
results.forEach((r, i) => { if (r.status === 'rejected') console.error(`${wanted[i]}: ${r.reason.message}`); });
process.exit(results.some(r => r.status === 'rejected') ? 1 : 0);
