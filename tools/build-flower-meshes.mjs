/* Builds assets/flowers/mesh/<kind>-<level>.glb (low, mid, high) for every kind of LIBRARY.flowers from the raw model
   assets/flowers/mesh-src/<kind>.glb (tools/gen-flowers-3d.mjs). Texture size and triangle count per level come from QUALITY
   (js/quality.js); colours are matched to the photo the model was made from (3/4, or PHOTO_OF).
   Optional kind arguments build only those kinds: node tools/build-flower-meshes.mjs lavender eucalyptus.
   Usage: node tools/build-flower-meshes.mjs   (kinds without a raw model are listed and nothing is built) */
import { createRequire } from 'node:module';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { access, mkdir, readFile, stat } from 'node:fs/promises';

const require = createRequire(import.meta.url);
const { LIBRARY } = require('../js/library.js');
const { QUALITY } = require('../js/quality.js');
const { BLOOM_UPRIGHT_KINDS, bloomCutShare } = require('../js/bloom-cut.js');
const run = promisify(execFile);
const LEVELS = ['high', 'mid', 'low'];
const SRC = 'assets/flowers/mesh-src', OUT = 'assets/flowers/mesh', PHOTOS = 'assets/flowers/fal';
const MB = 1048576;
/* triangles of a GLB: the index counts of its triangle primitives */
async function triangles(file) {
  const buf = await readFile(file), json = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'));
  return json.meshes.flatMap(m => m.primitives).reduce((n, p) => n + (p.indices === undefined ? 0 : json.accessors[p.indices].count / 3), 0);
}
/* kinds generated from another photo than the 3/4 one (tools/gen-flowers-3d.mjs --photo=): the colours match that photo.
   The tulips are closed buds from an upright side photo (js/bloom-cut.js BLOOM_UPRIGHT_KINDS, turned by --upright).
   Lavender and eucalyptus are made from their upright side shots (a sprig lying across the 3/4 photo came out as a lump):
   their file is marked untipped (compress-glb.mjs --tip, read by the stage) */
const PHOTO_OF = { tulip_yellow: 'detail', tulip_lilac: 'detail', lavender: 's55_1', eucalyptus: 's55_2' };
const SIDE_TIP_KINDS = ['lavender', 'eucalyptus'];
const SIDE_TIP_DEG = 0;
/* textures brightened after the match (compress-glb --lift): the yellow tulip came out mustard on the stage */
const LIFT_OF = { tulip_yellow: 1.18 };
/* the tulips' fine veins went soapy at a level's own texture size: they get the next size up (capped at the 4096 source),
   a stronger unsharp mask and a lighter JPEG (compress-glb --sharpen, --quality); their stem stub's green is painted over
   (--stub-paint: a green dot between the petal tips from above) */
const SHARP_OF = { tulip_yellow: { texUp: 2, sharpen: 1, quality: 90 }, tulip_lilac: { texUp: 2, sharpen: 1, quality: 90 } };
const TEX_MAX = 4096;
const exists = f => access(f).then(() => true, () => false);

const all = Object.keys(LIBRARY.flowers), asked = process.argv.slice(2);
if (asked.some(k => !all.includes(k))) throw new Error('unknown kind in arguments');
const kinds = asked.length ? asked : all;
const missing = [];
for (const k of kinds) if (!await exists(`${SRC}/${k}.glb`)) missing.push(k);
if (missing.length) {
  console.log(`missing raw models in ${SRC}: ${missing.join(' ')}\nrun: node --env-file=.env.local tools/gen-flowers-3d.mjs ${SRC} ${missing.join(' ')}`);
  process.exit(1);
}

await mkdir(OUT, { recursive: true });
const rows = [];
for (const kind of kinds) {
  const row = { kind };
  for (const level of LEVELS) {
    const sharp = SHARP_OF[kind], dst = `${OUT}/${kind}-${level}.glb`;
    const { tris } = QUALITY[level], tex = Math.min(TEX_MAX, QUALITY[level].tex * (sharp?.texUp || 1));
    // flowers are cut to their bloom (js/bloom-cut.js); greenery is drawn whole, as a sprig
    const bloom = LIBRARY.flowers[kind].filler ? [] : ['--bloom', '--bloom-share', String(bloomCutShare(kind)),
      ...(BLOOM_UPRIGHT_KINDS.includes(kind) ? ['--upright'] : [])];
    await run('node', ['tools/compress-glb.mjs', String(tex), `${SRC}/${kind}.glb`, dst, '--match', `${PHOTOS}/${kind}_${PHOTO_OF[kind] || 'q34'}.png`,
      ...(LIFT_OF[kind] ? ['--lift', String(LIFT_OF[kind])] : []), '--tris', String(tris), ...bloom,
      ...(sharp ? ['--sharpen', String(sharp.sharpen), '--quality', String(sharp.quality), '--stub-paint'] : []),
      ...(SIDE_TIP_KINDS.includes(kind) ? ['--tip', String(SIDE_TIP_DEG)] : [])]);
    row[level] = (await stat(dst)).size / MB;
    row[`${level}Tris`] = await triangles(dst);
  }
  rows.push(row);
  console.log(kind.padEnd(14), LEVELS.map(l => `${l} ${row[l].toFixed(2)} MB ${row[`${l}Tris`]} tris`).join('  '));
}
const total = l => rows.reduce((s, r) => s + r[l], 0);
console.log('total'.padEnd(14), LEVELS.map(l => `${l} ${total(l).toFixed(2)} MB`).join('  '));
