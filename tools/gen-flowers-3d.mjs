/* Realism trial (spike): 3D flower heads from the 3/4 photos (assets/flowers/fal/<kind>_q34.png) through fal image-to-3D.
   Usage (the key stays in .env.local, never in the repo):
     node --env-file=.env.local tools/gen-flowers-3d.mjs OUT_DIR trellis|hunyuan kind [kind ...]
   Writes OUT_DIR/<kind>_<model>.glb. Each model is a paid request: trellis $0.02, hunyuan (Normal, 40k faces) $0.525. */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { falResult, falDownload, falAll } from './fal-queue.mjs';

const MODELS = {
  trellis: {
    id: 'fal-ai/trellis',
    input: img => ({ image_url: img, mesh_simplify: 0.97, texture_size: 1024 }),
    glb: r => r.model_mesh && r.model_mesh.url,
  },
  hunyuan: {
    id: 'fal-ai/hunyuan3d-v3/image-to-3d',
    input: img => ({ input_image_url: img, generate_type: 'Normal', face_count: 40000 }),
    glb: r => (r.model_glb && r.model_glb.url) || (r.model_urls && r.model_urls.glb && r.model_urls.glb.url),
  },
};
const MAX_WAIT_MS = 600_000;   // 3D jobs run longer than photo edits

const [outDir, modelName, ...kinds] = process.argv.slice(2);
const key = process.env.FAL_KEY;
const model = MODELS[modelName];
if (!key) throw new Error('FAL_KEY is missing: run with --env-file=.env.local');
if (!outDir || !model || !kinds.length) throw new Error('usage: gen-flowers-3d.mjs OUT_DIR trellis|hunyuan kind [kind ...]');
if (!kinds.every(k => /^[a-z_]+$/.test(k))) throw new Error('kinds are lowercase keys like rose_red');

await mkdir(outDir, { recursive: true });
const ok = await falAll(kinds.map(kind => async () => {
  const label = `${kind} ${modelName}`;
  const img = `data:image/png;base64,${(await readFile(`assets/flowers/fal/${kind}_q34.png`)).toString('base64')}`;
  const result = await falResult(key, model.id, model.input(img), label, MAX_WAIT_MS);
  const url = model.glb(result);
  if (!url) throw new Error(`${label}: no glb in ${JSON.stringify(result).slice(0, 300)}`);
  const file = `${outDir}/${kind}_${modelName}.glb`;
  await writeFile(file, await falDownload(url, label));
  console.log('done', file);
}));
process.exit(ok ? 0 : 1);
