/* Realism trial (spike): shrink a GLB's textures for the web — every embedded image re-encoded as a JPEG at most
   SIZE px wide (base colour only, no alpha needed), the binary chunk rebuilt. Geometry is kept as it is.
   Usage: node tools/compress-glb.mjs SIZE in.glb out.glb [in.glb out.glb ...] */
import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const JSON_CHUNK = 0x4E4F534A, BIN_CHUNK = 0x004E4942, ALIGN = 4, QUALITY = 84;
const pad = (n, to = ALIGN) => Math.ceil(n / to) * to;

function parse(buf) {
  if (buf.readUInt32LE(0) !== 0x46546C67) throw new Error('not a GLB');
  const jsonLen = buf.readUInt32LE(12);
  if (buf.readUInt32LE(16) !== JSON_CHUNK) throw new Error('first chunk is not JSON');
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const binAt = 20 + jsonLen, binLen = buf.readUInt32LE(binAt);
  if (buf.readUInt32LE(binAt + 4) !== BIN_CHUNK) throw new Error('second chunk is not BIN');
  return { json, bin: buf.subarray(binAt + 8, binAt + 8 + binLen) };
}

async function compress(size, src, dst) {
  const { json, bin } = parse(await readFile(src));
  const imageViews = new Map((json.images || []).map((img, i) => [img.bufferView, i]));
  const parts = [];
  let offset = 0;
  for (const [i, view] of json.bufferViews.entries()) {
    let data = bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
    if (imageViews.has(i)) {
      data = await sharp(data).resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' })
        .jpeg({ quality: QUALITY, mozjpeg: true }).toBuffer();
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

const [sizeArg, ...files] = process.argv.slice(2);
const size = Number(sizeArg);
if (!(size >= 64 && size <= 4096) || !files.length || files.length % 2) throw new Error('usage: compress-glb.mjs SIZE in.glb out.glb [in out ...]');
for (let i = 0; i < files.length; i += 2) {
  const bytes = await compress(size, files[i], files[i + 1]);
  process.stdout.write(`${files[i + 1]} ${(bytes / 1048576).toFixed(2)} MB\n`);
}
