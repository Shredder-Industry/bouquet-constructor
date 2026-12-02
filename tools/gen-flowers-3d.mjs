/* 3D flower heads from the 3/4 photos (assets/flowers/fal/<kind>_q34.png) through fal Hunyuan3D image-to-3D (Normal, 40k faces,
   $0.525 per model). Usage (the key stays in .env.local, never in the repo):
     node --env-file=.env.local tools/gen-flowers-3d.mjs OUT_DIR kind [kind ...] [--photo=SUFFIX]
   The input is assets/flowers/fal/<kind>_<SUFFIX>.png (default q34, the 3/4 photo).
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

const args = process.argv.slice(2);
const photoArg = args.find(a => a.startsWith('--photo='));
const photo = photoArg ? photoArg.slice('--photo='.length) : 'q34';
const [outDir, ...kinds] = args.filter(a => a !== photoArg);
const key = process.env.FAL_KEY;
if (!key) throw new Error('FAL_KEY is missing: run with --env-file=.env.local');
if (!outDir || !kinds.length) throw new Error('usage: gen-flowers-3d.mjs OUT_DIR kind [kind ...]');
if (!kinds.every(k => /^[a-z_]+$/.test(k))) throw new Error('kinds are lowercase keys like rose_red');
if (!/^[a-z0-9_]+$/.test(photo)) throw new Error('--photo is a suffix like q34 or s55_1');
const photoFile = kind => `assets/flowers/fal/${kind}_${photo}.png`;
for (const k of kinds) if (!await exists(photoFile(k))) throw new Error(`no photo ${photoFile(k)}`);

async function one(kind) {
  const label = `${kind} hunyuan`, file = `${outDir}/${kind}.glb`, reqFile = `${outDir}/${kind}.request.json`;
  if (await exists(file)) { console.log('have', file); return; }
  let sub;
  if (await exists(reqFile)) {
    sub = JSON.parse(await readFile(reqFile, 'utf8'));
    if (sub.photo !== photo) {
      throw new Error(`${label}: ${reqFile} was submitted with photo '${sub.photo}', this run uses '${photo}'; rerun with --photo=${sub.photo} or delete the request file`);
    }
    console.log('resuming', label, sub.request_id);
  } else {
    const img = `data:image/png;base64,${(await readFile(photoFile(kind))).toString('base64')}`;
    sub = await falSubmit(key, MODEL_ID, input(img));
    console.log('submitted', label, sub.request_id);   // paid: the id is out before anything else can fail
    sub = { ...sub, photo };
    try { await writeFile(reqFile, JSON.stringify(sub)); } catch (err) {
      console.error(`could not save ${reqFile}; recover by hand with:`, JSON.stringify(sub));
      throw err;
    }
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
