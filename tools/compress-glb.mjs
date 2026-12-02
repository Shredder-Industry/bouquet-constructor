/* Realism trial (spike): shrink a GLB's textures for the web — every embedded image re-encoded as a JPEG at most
   SIZE px wide (base colour only, no alpha needed), the binary chunk rebuilt. Geometry is kept as it is.
   With --match photo.png the texture's colours are moved onto the photo's: per channel, its mean and spread
   (image-to-3D models come out brighter and more saturated than the photo they were made from).
   Usage: node tools/compress-glb.mjs SIZE in.glb out.glb [--match photo.png] */
import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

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

function parse(buf) {
  if (buf.readUInt32LE(0) !== 0x46546C67) throw new Error('not a GLB');
  const jsonLen = buf.readUInt32LE(12);
  if (buf.readUInt32LE(16) !== JSON_CHUNK) throw new Error('first chunk is not JSON');
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const binAt = 20 + jsonLen, binLen = buf.readUInt32LE(binAt);
  if (buf.readUInt32LE(binAt + 4) !== BIN_CHUNK) throw new Error('second chunk is not BIN');
  return { json, bin: buf.subarray(binAt + 8, binAt + 8 + binLen) };
}

async function compress(size, src, dst, matchPhoto) {
  const photo = matchPhoto ? await colourStats(await readFile(matchPhoto)) : null;
  const { json, bin } = parse(await readFile(src));
  const imageViews = new Map((json.images || []).map((img, i) => [img.bufferView, i]));
  const parts = [];
  let offset = 0;
  for (const [i, view] of json.bufferViews.entries()) {
    let data = bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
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

const [sizeArg, src, dst, flag, matchPhoto] = process.argv.slice(2);
const size = Number(sizeArg);
if (!(size >= 64 && size <= 4096) || !src || !dst || (flag && (flag !== '--match' || !matchPhoto))) {
  throw new Error('usage: compress-glb.mjs SIZE in.glb out.glb [--match photo.png]');
}
const bytes = await compress(size, src, dst, matchPhoto);
process.stdout.write(`${dst} ${(bytes / 1048576).toFixed(2)} MB\n`);
