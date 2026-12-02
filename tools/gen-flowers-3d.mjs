/* 3D flower heads from the 3/4 photos (assets/flowers/fal/<kind>_q34.png) through fal Hunyuan3D image-to-3D (Normal, 40k faces,
   $0.525 per model). Usage (the key stays in .env.local, never in the repo):
     node --env-file=.env.local tools/gen-flowers-3d.mjs OUT_DIR kind [kind ...]
   Writes OUT_DIR/<kind>.glb, one kind at a time. Resumable: right after a job is submitted its request info is saved to
   OUT_DIR/<kind>.request.json; a rerun polls that request instead of submitting (and paying) again, and the file goes
   once the model is downloaded. A kind that fails is reported and never resubmitted by this script. */

import { mkdir, readFile, writeFile, rm, access } from 'node:fs/promises';
import { falSubmit, falWait, falDownload } from './fal-queue.mjs';

const MODEL_ID = 'fal-ai/hunyuan3d-v3/image-to-3d';
const input = img => ({ input_image_url: img, generate_type: 'Normal', face_count: 40000 });
const glbUrl = r => (r.model_glb && r.model_glb.url) || (r.model_urls && r.model_urls.glb && r.model_urls.glb.url);
const MAX_WAIT_MS = 600_000;   // 3D jobs run longer than photo edits

const exists = f => access(f).then(() => true, () => false);

const [outDir, ...kinds] = process.argv.slice(2);
const key = process.env.FAL_KEY;
if (!key) throw new Error('FAL_KEY is missing: run with --env-file=.env.local');
if (!outDir || !kinds.length) throw new Error('usage: gen-flowers-3d.mjs OUT_DIR kind [kind ...]');
if (!kinds.every(k => /^[a-z_]+$/.test(k))) throw new Error('kinds are lowercase keys like rose_red');

async function one(kind) {
  const label = `${kind} hunyuan`, file = `${outDir}/${kind}.glb`, reqFile = `${outDir}/${kind}.request.json`;
  if (await exists(file)) { console.log('have', file); return; }
  let sub;
  if (await exists(reqFile)) {
    sub = JSON.parse(await readFile(reqFile, 'utf8'));
    console.log('resuming', label, sub.request_id);
  } else {
    const img = `data:image/png;base64,${(await readFile(`assets/flowers/fal/${kind}_q34.png`)).toString('base64')}`;
    sub = await falSubmit(key, MODEL_ID, input(img));
    await writeFile(reqFile, JSON.stringify(sub));
    console.log('submitted', label, sub.request_id);
  }
  const result = await falWait(key, sub, label, MAX_WAIT_MS);
  const url = glbUrl(result);
  if (!url) throw new Error(`${label}: no glb in ${JSON.stringify(result).slice(0, 300)}`);
  await writeFile(file, await falDownload(url, label));
  await rm(reqFile);
  console.log('done', file);
}

await mkdir(outDir, { recursive: true });
let ok = true;
for (const kind of kinds) {
  try { await one(kind); } catch (err) { ok = false; console.error('FAILED', kind, err.message); }
}
process.exit(ok ? 0 : 1);
