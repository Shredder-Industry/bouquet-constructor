/* Builds assets/flowers/mesh/leaf_pitt-{high,mid,low}.glb: the «Листья (питтоспорум)» sprig, drawn by code.
   A port of docs/mockups/pose-spike.html (leafTexture / leafGeometry / sprigGeometry) without three.js and canvas:
   the texture is an SVG string rasterised by sharp, the GLB is written by hand (JSON + BIN chunks, readable by tools/glb-read.mjs).
   The sprig stands on +Y with its root at the origin, like the eucalyptus models the stage keeps whole (heads.js prepare).
   Usage: node tools/build-leaf-sprig.mjs */
import { writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const OUT_DIR = fileURLToPath(new URL('../assets/flowers/mesh/', import.meta.url));
const LEVELS = {
  low: { segX: 2, segY: 5, tex: 64 },
  mid: { segX: 4, segY: 10, tex: 128 },
  high: { segX: 6, segY: 14, tex: 256 },
};
const TEX_ASPECT = 2;            // the texture is twice as tall as wide
const DRAW_W = 128, DRAW_H = 256;   // the coordinates the leaf is drawn in, whatever the pixel size
const OUTLINE_STEPS = 44;
const LEAF_WIDTH = .5, LEAF_LENGTH = 1;
const CUP = .9, CURL = .22;      // z = x²·CUP − y²·CURL: cupped across, curled back towards the tip
const SPRIG_LEAVES = 4;
const GOLDEN_TURN = 2.4;         // rad between leaves
const STEM_RISE = .45;           // the top leaf starts this high on the short stem
const SPREAD_LOW = 60, SPREAD_DROP = 50;   // deg a leaf leans from upright: lowest 60, top 10
const SIZE_LOW = .9, SIZE_DROP = .25;
const ALPHA_CUTOFF = .5, ROUGHNESS = .45;

const GLB_MAGIC = 0x46546C67, JSON_CHUNK = 0x4E4F534A, BIN_CHUNK = 0x004E4942;
const FLOAT = 5126, UINT16 = 5123, ARRAY_BUFFER = 34962, ELEMENT_ARRAY_BUFFER = 34963;
const CLAMP = 33071, LINEAR = 9729, LINEAR_MIPMAP_LINEAR = 9987;

/* the leaf's outline: half-width as a share of the width, at v along the length (0 base, 1 tip) */
const halfWidth = v => DRAW_W * .46 * Math.pow(Math.sin(Math.PI * Math.pow(v, .85)), .9);

export function leafSvg(texW) {
  const left = [], right = [];
  for (let i = 0; i <= OUTLINE_STEPS; i++) {
    const w = halfWidth(i / OUTLINE_STEPS) * (i % 2 ? .94 : 1), y = DRAW_H - i / OUTLINE_STEPS * DRAW_H;
    right.push([DRAW_W / 2 + w, y]);
    left.push([DRAW_W / 2 - w, y]);
  }
  const outline = [...right, ...left.reverse()].map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
  const veins = [];
  for (let k = 1; k < 9; k++) {
    const y = DRAW_H - k * DRAW_H / 9.5;
    veins.push(`M${DRAW_W / 2} ${y.toFixed(2)}Q${DRAW_W / 2 + 22} ${(y - 14).toFixed(2)} ${DRAW_W - 6} ${(y - 30).toFixed(2)}`,
      `M${DRAW_W / 2} ${y.toFixed(2)}Q${DRAW_W / 2 - 22} ${(y - 14).toFixed(2)} 6 ${(y - 30).toFixed(2)}`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${texW}" height="${texW * TEX_ASPECT}" viewBox="0 0 ${DRAW_W} ${DRAW_H}">
<defs>
<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${DRAW_W}" y2="0">
<stop offset="0" stop-color="#24481f"/><stop offset=".5" stop-color="#3f6e32"/><stop offset="1" stop-color="#2a5224"/>
</linearGradient>
<clipPath id="c"><polygon points="${outline}"/></clipPath>
</defs>
<polygon points="${outline}" fill="url(#g)"/>
<g clip-path="url(#c)" fill="none">
<path d="M${DRAW_W / 2} ${DRAW_H}L${DRAW_W / 2} 4" stroke="rgba(170,200,130,.55)" stroke-width="3"/>
<path d="${veins.join('')}" stroke="rgba(150,185,115,.35)" stroke-width="1.4"/>
</g>
</svg>`;
}

/* one leaf: length 1 along +Y from its base, width .5, top face +Z; positions and uvs (glTF: v from the image's top) */
function leafMesh(segX, segY) {
  const positions = [], uvs = [], indices = [], row = segX + 1;
  for (let iy = 0; iy <= segY; iy++) {
    for (let ix = 0; ix <= segX; ix++) {
      const x = ix / segX * LEAF_WIDTH - LEAF_WIDTH / 2, y = LEAF_LENGTH - iy / segY * LEAF_LENGTH;
      positions.push([x, y, x * x * CUP - y * y * CURL]);
      uvs.push([ix / segX, iy / segY]);
    }
  }
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = ix + row * iy, b = a + row, c = a + 1 + row, d = a + 1;
      indices.push(a, b, d, b, c, d);
    }
  }
  return { positions, uvs, indices };
}

const rotX = ([x, y, z], t) => [x, y * Math.cos(t) - z * Math.sin(t), y * Math.sin(t) + z * Math.cos(t)];
const rotY = ([x, y, z], t) => [x * Math.cos(t) + z * Math.sin(t), y, -x * Math.sin(t) + z * Math.cos(t)];

/* SPRIG_LEAVES leaves round a short stem, merged into one mesh: positions, normals, uvs, indices */
export function sprigMesh(segX, segY) {
  const positions = [], uvs = [], indices = [];
  for (let i = 0; i < SPRIG_LEAVES; i++) {
    const k = i / (SPRIG_LEAVES - 1), size = SIZE_LOW - SIZE_DROP * k;
    const lean = (SPREAD_LOW - SPREAD_DROP * k) * Math.PI / 180, leaf = leafMesh(segX, segY), base = positions.length;
    for (const p of leaf.positions) {
      const [x, y, z] = rotY(rotX(p.map(v => v * size), lean), i * GOLDEN_TURN);
      positions.push([x, y + STEM_RISE * k, z]);
    }
    uvs.push(...leaf.uvs);
    indices.push(...leaf.indices.map(n => n + base));
  }
  return { positions, normals: vertexNormals(positions, indices), uvs, indices };
}

/* area-weighted vertex normals, as three.js computeVertexNormals */
function vertexNormals(positions, indices) {
  const normals = positions.map(() => [0, 0, 0]);
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t], indices[t + 1], indices[t + 2]].map(i => positions[i]);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const i of [indices[t], indices[t + 1], indices[t + 2]]) for (let q = 0; q < 3; q++) normals[i][q] += n[q];
  }
  return normals.map(n => { const l = Math.hypot(...n) || 1; return n.map(v => v / l); });
}

const padTo4 = (buf, fill) => (buf.length % 4 ? Buffer.concat([buf, Buffer.alloc(4 - (buf.length % 4), fill)]) : buf);

/** @returns {Buffer} a GLB: one node, one mesh, one PNG texture, a MASK double-sided material */
export function glbOf(mesh, png) {
  const pos = Buffer.from(Float32Array.from(mesh.positions.flat()).buffer);
  const nor = Buffer.from(Float32Array.from(mesh.normals.flat()).buffer);
  const uv = Buffer.from(Float32Array.from(mesh.uvs.flat()).buffer);
  const idx = padTo4(Buffer.from(Uint16Array.from(mesh.indices).buffer), 0);
  const chunks = [pos, nor, uv, idx, padTo4(png, 0)];
  const views = [], at = { n: 0 };
  chunks.forEach((c, i) => {
    views.push({ buffer: 0, byteOffset: at.n, byteLength: i === 3 ? mesh.indices.length * 2 : i === 4 ? png.length : c.length,
      ...(i < 3 ? { target: ARRAY_BUFFER } : i === 3 ? { target: ELEMENT_ARRAY_BUFFER } : {}) });
    at.n += c.length;
  });
  const min = [0, 1, 2].map(a => Math.min(...mesh.positions.map(p => p[a]))), max = [0, 1, 2].map(a => Math.max(...mesh.positions.map(p => p[a])));
  const json = {
    asset: { version: '2.0', generator: 'tools/build-leaf-sprig.mjs' },
    scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: 'leaf_pitt' }],
    meshes: [{ name: 'leaf_pitt', primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 }] }],
    materials: [{ name: 'leaf', alphaMode: 'MASK', alphaCutoff: ALPHA_CUTOFF, doubleSided: true,
      pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: ROUGHNESS } }],
    textures: [{ sampler: 0, source: 0 }],
    samplers: [{ magFilter: LINEAR, minFilter: LINEAR_MIPMAP_LINEAR, wrapS: CLAMP, wrapT: CLAMP }],
    images: [{ bufferView: 4, mimeType: 'image/png', name: 'leaf' }],
    accessors: [
      { bufferView: 0, componentType: FLOAT, count: mesh.positions.length, type: 'VEC3', min, max },
      { bufferView: 1, componentType: FLOAT, count: mesh.positions.length, type: 'VEC3' },
      { bufferView: 2, componentType: FLOAT, count: mesh.uvs.length, type: 'VEC2' },
      { bufferView: 3, componentType: UINT16, count: mesh.indices.length, type: 'SCALAR' },
    ],
    bufferViews: views,
    buffers: [{ byteLength: at.n }],
  };
  const jsonBuf = padTo4(Buffer.from(JSON.stringify(json), 'utf8'), 0x20), bin = Buffer.concat(chunks);
  const head = Buffer.alloc(12 + 8);
  head.writeUInt32LE(GLB_MAGIC, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + jsonBuf.length + 8 + bin.length, 8);
  head.writeUInt32LE(jsonBuf.length, 12); head.writeUInt32LE(JSON_CHUNK, 16);
  const binHead = Buffer.alloc(8);
  binHead.writeUInt32LE(bin.length, 0); binHead.writeUInt32LE(BIN_CHUNK, 4);
  return Buffer.concat([head, jsonBuf, binHead, bin]);
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  for (const [level, { segX, segY, tex }] of Object.entries(LEVELS)) {
    const mesh = sprigMesh(segX, segY);
    const png = await sharp(Buffer.from(leafSvg(tex))).png({ compressionLevel: 9 }).toBuffer();
    const glb = glbOf(mesh, png), out = `${OUT_DIR}leaf_pitt-${level}.glb`;
    await writeFile(out, glb);
    console.log(`${out}: ${(glb.length / 1024).toFixed(1)} KB, ${mesh.indices.length / 3} triangles, texture ${tex}×${tex * TEX_ASPECT}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
