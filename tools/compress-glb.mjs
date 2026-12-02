/* Realism trial (spike): shrink a GLB's textures for the web — every embedded image re-encoded as a JPEG at most
   SIZE px wide (base colour only, no alpha needed), the binary chunk rebuilt. Geometry is kept as it is.
   With --match photo.png the texture's colours are moved onto the photo's: per channel, its mean and spread
   (image-to-3D models come out brighter and more saturated than the photo they were made from).
   With --tris N every triangle mesh is simplified to about N triangles (meshoptimizer; texture seams kept) and the
   vertices no triangle uses are dropped: a bouquet of 25 heads at 40k triangles each was too much for a phone.
   Usage: node tools/compress-glb.mjs SIZE in.glb out.glb [--match photo.png] [--tris N] */
import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { MeshoptSimplifier } from 'meshoptimizer';

const JSON_CHUNK = 0x4E4F534A, BIN_CHUNK = 0x004E4942, ALIGN = 4, QUALITY = 84;
const pad = (n, to = ALIGN) => Math.ceil(n / to) * to;
const GAIN_MIN = .6, GAIN_MAX = 1.6;   // a texture's flat atlas would turn to noise if stretched further
const STATS_SIZE = 256;

/* mean and spread of each channel over the flower's own pixels: no transparent, white (flattened) or black (empty atlas) */
async function colourStats(input) {
  const { data } = await sharp(input).resize(STATS_SIZE, STATS_SIZE, { fit: 'inside' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const sum = [0, 0, 0], sq = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (data[i + 3] < 128 || (r > 245 && g > 245 && b > 245) || (r < 12 && g < 12 && b < 12)) continue;
    [r, g, b].forEach((v, c) => { sum[c] += v; sq[c] += v * v; });
    n++;
  }
  if (!n) throw new Error('no colour pixels to measure');
  return sum.map((v, c) => ({ mean: v / n, sd: Math.sqrt(Math.max(0, sq[c] / n - (v / n) ** 2)) }));
}

/* per channel out = a·in + b, so the texture's mean and spread become the photo's */
function matchLinear(tex, photo) {
  const a = tex.map((t, c) => Math.min(GAIN_MAX, Math.max(GAIN_MIN, t.sd ? photo[c].sd / t.sd : 1)));
  return { a, b: tex.map((t, c) => photo[c].mean - a[c] * t.mean) };
}

const FLOAT = 5126, UINT16 = 5123, UINT32 = 5125, TRIANGLES = 4;
const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const SIMPLIFY_ERROR = .05;   // relative to the mesh's size: the cap that stops it before the target if detail would go

/* an accessor's elements as a typed array (one bufferView each, not interleaved: as fal's GLBs come) */
function readAccessor(json, bin, a) {
  const acc = json.accessors[a], view = json.bufferViews[acc.bufferView];
  if (view.byteStride) throw new Error(`accessor ${a}: interleaved buffers are not handled`);
  const at = (view.byteOffset || 0) + (acc.byteOffset || 0), n = acc.count * COMPONENTS[acc.type];
  const Type = { [FLOAT]: Float32Array, [UINT16]: Uint16Array, [UINT32]: Uint32Array }[acc.componentType];
  if (!Type) throw new Error(`accessor ${a}: component type ${acc.componentType} is not handled`);
  return new Type(bin.buffer.slice(bin.byteOffset + at, bin.byteOffset + at + n * Type.BYTES_PER_ELEMENT));
}

/* each triangle mesh down to about `tris` triangles; returns new bytes for the bufferViews it changed */
async function simplifyMeshes(json, bin, tris) {
  await MeshoptSimplifier.ready;
  const replaced = new Map();
  for (const prim of json.meshes.flatMap(m => m.primitives)) {
    if ((prim.mode ?? TRIANGLES) !== TRIANGLES || prim.indices === undefined) continue;
    const pos = readAccessor(json, bin, prim.attributes.POSITION);
    const idx = Uint32Array.from(readAccessor(json, bin, prim.indices));
    if (idx.length / 3 <= tris) continue;
    const [kept] = MeshoptSimplifier.simplify(idx, pos, 3, tris * 3, SIMPLIFY_ERROR, []);
    /* the vertices still used, renumbered in order */
    const remap = new Int32Array(pos.length / 3).fill(-1);
    let used = 0;
    for (const v of kept) if (remap[v] < 0) remap[v] = used++;
    for (const a of Object.values(prim.attributes)) {
      const acc = json.accessors[a], k = COMPONENTS[acc.type], src = readAccessor(json, bin, a);
      if (replaced.has(acc.bufferView)) throw new Error(`bufferView ${acc.bufferView} is shared`);
      const out = new src.constructor(used * k);
      remap.forEach((to, from) => { if (to >= 0) for (let c = 0; c < k; c++) out[to * k + c] = src[from * k + c]; });
      replaced.set(acc.bufferView, Buffer.from(out.buffer));
      json.accessors[a] = { ...acc, count: used, byteOffset: 0 };
      if (acc.min || acc.max) {
        const min = Array(k).fill(Infinity), max = Array(k).fill(-Infinity);
        for (let i = 0; i < used; i++) for (let c = 0; c < k; c++) { min[c] = Math.min(min[c], out[i * k + c]); max[c] = Math.max(max[c], out[i * k + c]); }
        json.accessors[a] = { ...json.accessors[a], min, max };
      }
    }
    const small = used < 65536, newIdx = small ? Uint16Array.from(kept, v => remap[v]) : Uint32Array.from(kept, v => remap[v]);
    const ia = json.accessors[prim.indices];
    replaced.set(ia.bufferView, Buffer.from(newIdx.buffer));
    json.accessors[prim.indices] = { ...ia, count: newIdx.length, byteOffset: 0, componentType: small ? UINT16 : UINT32 };
  }
  return replaced;
}

function parse(buf) {
  if (buf.readUInt32LE(0) !== 0x46546C67) throw new Error('not a GLB');
  const jsonLen = buf.readUInt32LE(12);
  if (buf.readUInt32LE(16) !== JSON_CHUNK) throw new Error('first chunk is not JSON');
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const binAt = 20 + jsonLen, binLen = buf.readUInt32LE(binAt);
  if (buf.readUInt32LE(binAt + 4) !== BIN_CHUNK) throw new Error('second chunk is not BIN');
  return { json, bin: buf.subarray(binAt + 8, binAt + 8 + binLen) };
}

async function compress(size, src, dst, matchPhoto, tris) {
  const photo = matchPhoto ? await colourStats(await readFile(matchPhoto)) : null;
  const { json, bin } = parse(await readFile(src));
  const replaced = tris ? await simplifyMeshes(json, bin, tris) : new Map();
  const imageViews = new Map((json.images || []).map((img, i) => [img.bufferView, i]));
  const parts = [];
  let offset = 0;
  for (const [i, view] of json.bufferViews.entries()) {
    let data = replaced.get(i) || bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
    if (imageViews.has(i)) {
      let img = sharp(data).resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' });
      if (photo) {
        const { a, b } = matchLinear(await colourStats(data), photo);
        img = img.linear(a, b);
      }
      data = await img.jpeg({ quality: QUALITY, mozjpeg: true }).toBuffer();
      json.images[imageViews.get(i)].mimeType = 'image/jpeg';
    }
    const start = pad(offset);
    parts.push({ start, data });
    json.bufferViews[i] = { ...view, byteOffset: start, byteLength: data.length };
    offset = start + data.length;
  }
  const binOut = Buffer.alloc(pad(offset));
  parts.forEach(p => p.data.copy(binOut, p.start));
  json.buffers = [{ byteLength: binOut.length }];
  const jsonBuf = Buffer.from(JSON.stringify(json));
  const jsonOut = Buffer.concat([jsonBuf, Buffer.alloc(pad(jsonBuf.length) - jsonBuf.length, 0x20)]);
  const header = Buffer.alloc(12), jh = Buffer.alloc(8), bh = Buffer.alloc(8);
  header.writeUInt32LE(0x46546C67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + jsonOut.length + 8 + binOut.length, 8);
  jh.writeUInt32LE(jsonOut.length, 0); jh.writeUInt32LE(JSON_CHUNK, 4);
  bh.writeUInt32LE(binOut.length, 0); bh.writeUInt32LE(BIN_CHUNK, 4);
  const out = Buffer.concat([header, jh, jsonOut, bh, binOut]);
  await writeFile(dst, out);
  return out.length;
}

const { values, positionals } = parseArgs({ allowPositionals: true, options: { match: { type: 'string' }, tris: { type: 'string' } } });
const [sizeArg, src, dst] = positionals;
const size = Number(sizeArg), tris = values.tris === undefined ? 0 : Number(values.tris);
if (!(size >= 64 && size <= 4096) || !src || !dst || positionals.length !== 3 || !(tris === 0 || (Number.isInteger(tris) && tris >= 100))) {
  throw new Error('usage: compress-glb.mjs SIZE in.glb out.glb [--match photo.png] [--tris N]');
}
const bytes = await compress(size, src, dst, values.match, tris);
process.stdout.write(`${dst} ${(bytes / 1048576).toFixed(2)} MB\n`);
