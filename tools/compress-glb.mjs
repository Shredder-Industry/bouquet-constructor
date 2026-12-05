/* Realism trial (spike): shrink a GLB's textures for the web — every embedded image re-encoded as a JPEG at most
   SIZE px wide (base colour only, no alpha needed), the binary chunk rebuilt. Geometry is kept as it is.
   With --match photo.png the texture's colours are moved onto the photo's: per channel, its mean and spread
   (image-to-3D models come out brighter and more saturated than the photo they were made from).
   With --tris N every triangle mesh is simplified to about N triangles (meshoptimizer; texture seams kept) and the
   vertices no triangle uses are dropped: a bouquet of 25 heads at 40k triangles each was too much for a phone.
   With --bloom the model is cut to its bloom first (js/bloom-cut.js: the top share of its height, tipped back from the
   3/4 photo): the stem and leaves the stage never shows leave the file, and the triangles budget goes to the bloom alone.
   The file is marked asset.extras.bloomCut = {y: the cut's height}, so the stage does not cut it again. One mesh node (as fal's GLBs come).
   With --tip DEG the model was made from a photo tipped DEG degrees (0: a side photo) instead of the 3/4 one: --bloom
   tips it back by that much, and the file is marked asset.extras.photoTip (radians) so the stage tips it the same.
   (Cropping the texture to the bloom was tried: fal's atlas scatters the bloom's charts over the whole texture.)
   --bloom-share S cuts at that share instead (js/bloom-cut.js bloomCutShare); every --bloom cut drops the groups of
   triangles that do not reach the cut (loose bits).
   With --upright (a model made from an upright side photo, BLOOM_UPRIGHT_KINDS) the mesh node is first turned forward by
   the 3/4 photo's tip, so the stage and the cut tipping it back set it upright.
   --lift L brightens the matched texture by L (the photo's own shading plus the stage's light darkened a yellow to mustard).
   --sharpen SIGMA and --quality Q override the unsharp mask after shrinking and the JPEG quality (the tulips' fine veins
   went soapy at the defaults).
   With --stub-paint (after --bloom) the stem stub's green at the bottom of the bloom is painted the bud's own dark colour
   (tools/stub-paint.mjs: from above it showed as a green dot between the tulips' petal tips).
   Usage: node tools/compress-glb.mjs SIZE in.glb out.glb [--match photo.png [--lift L]] [--tris N] [--bloom [--bloom-share S]] [--upright] [--tip DEG]
     [--sharpen SIGMA] [--quality Q] [--stub-paint] */
import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { stubTriangles, paintTriangles } from './stub-paint.mjs';
import { MeshoptSimplifier } from 'meshoptimizer';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { bloomCutY, bloomCutKeep, bloomDropIslands, bloomUprightRotation, photoTipOf, BLOOM_CUT_SHARE } = require('../js/bloom-cut.js');
const SHARPEN_SIGMA = .6;   // compress-glb --sharpen overrides it

const JSON_CHUNK = 0x4E4F534A, BIN_CHUNK = 0x004E4942, ALIGN = 4, QUALITY = 84;   // --quality overrides it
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

/* each triangle mesh down to about `tris` triangles; returns new bytes for the bufferViews it changed.
   cut: primitive → its bloom's triangles (--bloom); such a primitive is always rewritten, simplified or not */
async function simplifyMeshes(json, bin, tris, cut = new Map()) {
  await MeshoptSimplifier.ready;
  const replaced = new Map();
  for (const prim of json.meshes.flatMap(m => m.primitives)) {
    if ((prim.mode ?? TRIANGLES) !== TRIANGLES || prim.indices === undefined) continue;
    const pos = readAccessor(json, bin, prim.attributes.POSITION);
    const idx = cut.get(prim) || Uint32Array.from(readAccessor(json, bin, prim.indices));
    const over = tris && idx.length / 3 > tris;
    if (!over && !cut.has(prim)) continue;
    const kept = over ? MeshoptSimplifier.simplify(idx, pos, 3, tris * 3, SIMPLIFY_ERROR, [])[0] : idx;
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

/* q: a node's rotation quaternion [x, y, z, w]; p: a point. Returns the rotated point */
function rotate([x, y, z, w], [px, py, pz]) {
  const ix = w * px + y * pz - z * py, iy = w * py + z * px - x * pz, iz = w * pz + x * py - y * px, iw = -x * px - y * py - z * pz;
  return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x];
}

/* every primitive's bloom triangles: heights measured as the stage measures them (the node's turn, then tipped back) */
function bloomTriangles(json, bin, share, tip) {
  const meshNodes = json.nodes.filter(n => n.mesh !== undefined);
  if (meshNodes.length !== 1 || meshNodes[0].children || meshNodes[0].matrix || meshNodes[0].scale || meshNodes[0].translation) {
    throw new Error('--bloom: expected one mesh node with at most a rotation (as fal\'s GLBs come)');
  }
  const q = meshNodes[0].rotation || [0, 0, 0, 1], c = Math.cos(-tip), s = Math.sin(-tip);
  const prims = json.meshes[meshNodes[0].mesh].primitives.filter(p => (p.mode ?? TRIANGLES) === TRIANGLES && p.indices !== undefined);
  const tippedOf = new Map(prims.map(p => {
    const pos = readAccessor(json, bin, p.attributes.POSITION), n = pos.length / 3;
    const xs = new Float32Array(n), ys = new Float32Array(n), zs = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const [x, y, z] = rotate(q, [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]);
      xs[i] = x; ys[i] = y * c - z * s; zs[i] = y * s + z * c;   // the tip: a turn round X
    }
    return [p, { xs, ys, zs }];
  }));
  const join = axis => Float32Array.from([...tippedOf.values()].flatMap(t => [...t[axis]]));
  const cutY = bloomCutY(join('ys'), share);
  return { cutY, ysOf: new Map(prims.map(p => [p, tippedOf.get(p).ys])), keep: new Map(prims.map(p => {
    const { xs, ys, zs } = tippedOf.get(p);
    const kept = bloomCutKeep(readAccessor(json, bin, p.indices), ys, cutY);
    return [p, bloomDropIslands(kept, xs, ys, zs, cutY)];   // loose bits go
  })) };
}

/* rgb → the colour the stage shows: the texture's match to the photo and its lift (identity without --match) */
async function matchedLook(json, bin, photo, lift) {
  if (!photo) return rgb => rgb;
  const view = json.bufferViews[json.images[0].bufferView], at = view.byteOffset || 0;
  const { a, b } = matchLinear(await colourStats(bin.subarray(at, at + view.byteLength)), photo);
  return rgb => rgb.map((v, c) => Math.max(0, Math.min(255, (a[c] * v + b[c]) * lift)));
}

/* the stub's triangles and colour (tools/stub-paint.mjs), sampled on the source texture; one image, as fal's GLBs come */
async function findStub(json, bin, cut, look) {
  if (!cut.ysOf || json.images?.length !== 1) throw new Error('--stub-paint: needs --bloom and one texture');
  const view = json.bufferViews[json.images[0].bufferView], at = view.byteOffset || 0;
  const { data, info } = await sharp(bin.subarray(at, at + view.byteLength)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const sample = (u, v) => {
    const x = Math.min(info.width - 1, Math.max(0, Math.floor(u * info.width))), y = Math.min(info.height - 1, Math.max(0, Math.floor(v * info.height)));
    const o = (y * info.width + x) * 3;
    return [data[o], data[o + 1], data[o + 2]];
  };
  const found = [...cut.keep].map(([p, kept]) => stubTriangles(kept, cut.ysOf.get(p), readAccessor(json, bin, p.attributes.TEXCOORD_0), sample, { look }));
  const fill = found.find(f => f.fill)?.fill;
  if (!fill) throw new Error('--stub-paint: no bud colour at the bottom of the bloom');
  return { tris: found.flatMap(f => f.tris), fill };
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

async function compress(size, src, dst, { matchPhoto, lift = 1, tris, bloom, share, upright, sigma = SHARPEN_SIGMA, quality = QUALITY, stubPaint, tipDeg = null }) {
  const photo = matchPhoto ? await colourStats(await readFile(matchPhoto)) : null;
  const { json, bin } = parse(await readFile(src));
  if (upright) {
    json.nodes = json.nodes.map(n => (n.mesh === undefined ? n : { ...n, rotation: bloomUprightRotation(n.rotation || [0, 0, 0, 1]) }));
  }
  const mark = tipDeg === null ? {} : { photoTip: tipDeg * Math.PI / 180 };   // tipDeg: --tip, null for a 3/4 photo (no mark)
  const cut = bloom ? bloomTriangles(json, bin, share, photoTipOf(mark)) : { keep: new Map() };
  const stub = stubPaint ? await findStub(json, bin, cut, await matchedLook(json, bin, photo, lift)) : null;   // before simplifying: it reads the source's uv
  const replaced = tris || bloom ? await simplifyMeshes(json, bin, tris, cut.keep) : new Map();
  const imageViews = new Map((json.images || []).map((img, i) => [img.bufferView, i]));
  /* the cut's height goes with the mark: the stage measures the bloom's box above it, as for an uncut model (the kept
     triangles that cross the cut reach below it, and a box over every vertex would sit the head higher) */
  if (bloom) json.asset = { ...json.asset, extras: { ...(json.asset.extras || {}), bloomCut: { y: cut.cutY } } };
  /* the stage tips the model by the same photo (js/bloom-cut.js photoTipOf) */
  if (tipDeg !== null) json.asset = { ...json.asset, extras: { ...(json.asset.extras || {}), ...mark } };
  const parts = [];
  let offset = 0;
  for (const [i, view] of json.bufferViews.entries()) {
    let data = replaced.get(i) || bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
    if (imageViews.has(i)) {
      /* a light unsharp mask after shrinking 4096 → SIZE: the petals' veins and edges survive the averaging */
      let img = sharp(data).resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true }).sharpen({ sigma })
        .flatten({ background: '#ffffff' });
      if (photo) {
        const { a, b } = matchLinear(await colourStats(data), photo);
        img = img.linear(a.map(v => v * lift), b.map(v => v * lift));
      }
      if (stub) {   // painted in the matched colours (its fill is one)
        const { data: raw, info } = await img.raw().toBuffer({ resolveWithObject: true });
        img = sharp(paintTriangles(raw, info.width, info.height, info.channels, stub.tris, stub.fill),
          { raw: { width: info.width, height: info.height, channels: info.channels } });
      }
      data = await img.jpeg({ quality, mozjpeg: true }).toBuffer();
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

const { values, positionals } = parseArgs({ allowPositionals: true, options: { match: { type: 'string' }, lift: { type: 'string' }, tris: { type: 'string' }, bloom: { type: 'boolean' }, 'bloom-share': { type: 'string' },
  upright: { type: 'boolean' }, sharpen: { type: 'string' }, quality: { type: 'string' },
  'stub-paint': { type: 'boolean' }, tip: { type: 'string' } } });
const [sizeArg, src, dst] = positionals;
const size = Number(sizeArg), tris = values.tris === undefined ? 0 : Number(values.tris);
const share = values['bloom-share'] === undefined ? BLOOM_CUT_SHARE : Number(values['bloom-share']);
if (!(size >= 64 && size <= 4096) || !src || !dst || positionals.length !== 3 || !(tris === 0 || (Number.isInteger(tris) && tris >= 100))
  || !(share > 0 && share < 1)) {
  throw new Error('usage: compress-glb.mjs SIZE in.glb out.glb [--match photo.png] [--tris N] [--bloom [--bloom-share S]] [--upright] [--tip DEG]');
}
const lift = values.lift === undefined ? 1 : Number(values.lift);
if (!(lift > 0 && lift <= 2)) throw new Error('--lift: a number in (0, 2]');
const sigma = values.sharpen === undefined ? SHARPEN_SIGMA : Number(values.sharpen);
if (!(sigma >= .3 && sigma <= 3)) throw new Error('--sharpen: a sigma in [0.3, 3]');
const quality = values.quality === undefined ? QUALITY : Number(values.quality);
if (!(Number.isInteger(quality) && quality >= 50 && quality <= 100)) throw new Error('--quality: an integer in [50, 100]');
const tipDeg = values.tip === undefined ? null : Number(values.tip);
if (tipDeg !== null && (values.tip.trim() === '' || !Number.isFinite(tipDeg))) throw new Error('--tip is degrees, like 0 or 35');
const bytes = await compress(size, src, dst, { matchPhoto: values.match, lift, tris, bloom: Boolean(values.bloom), share, upright: Boolean(values.upright),
  sigma, quality, stubPaint: Boolean(values['stub-paint']), tipDeg });
process.stdout.write(`${dst} ${(bytes / 1048576).toFixed(2)} MB\n`);
