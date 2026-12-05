import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readGlb } from '../tools/glb-read.mjs';

const require = createRequire(import.meta.url);
const { HEAD_SHAPES } = require('../js/head-shapes-data.js');

const LEVELS = ['low', 'mid', 'high'];
const LEAVES = 4;
const SEGMENTS = { low: [2, 5], mid: [4, 10], high: [6, 14] };   // per leaf: across × along
const TEXTURE = { low: [64, 128], mid: [128, 256], high: [256, 512] };
const BASE_SLACK = .06;   // the cupped leaf's rim dips a little under the root
const file = level => fileURLToPath(new URL(`../assets/flowers/mesh/leaf_pitt-${level}.glb`, import.meta.url));

/* the GLB's JSON chunk, its binary chunk and the texture image's pixel size (PNG header) */
async function parts(level) {
  const buf = await readFile(file(level)), jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const binStart = 20 + jsonLen + 8, view = json.bufferViews[json.images[0].bufferView];
  const png = buf.subarray(binStart + (view.byteOffset || 0), binStart + (view.byteOffset || 0) + view.byteLength);
  return { json, png, size: [png.readUInt32BE(16), png.readUInt32BE(20)] };
}

test('the leaf sprig GLB exists at every level and reads back with triangles, uvs and one texture', async () => {
  for (const level of LEVELS) {
    const { json, png, size } = await parts(level);
    const [sx, sy] = SEGMENTS[level];
    const glb = await readGlb(file(level));
    assert.equal(glb.triangles.length / 3, LEAVES * sx * sy * 2, `${level} triangles`);
    assert.equal(json.images.length, 1, `${level} one texture`);
    assert.equal(json.images[0].mimeType, 'image/png');
    assert.deepEqual([...png.subarray(1, 4)], [0x50, 0x4E, 0x47], `${level} texture is a PNG`);
    assert.deepEqual(size, TEXTURE[level], `${level} texture size`);
    const prim = json.meshes[0].primitives[0];
    assert.ok(prim.attributes.TEXCOORD_0 !== undefined && prim.attributes.NORMAL !== undefined, `${level} uvs and normals`);
    assert.equal(json.accessors[prim.attributes.TEXCOORD_0].count, json.accessors[prim.attributes.POSITION].count);
    const mat = json.materials[0];
    assert.equal(mat.alphaMode, 'MASK');
    assert.equal(mat.alphaCutoff, .5);
    assert.equal(mat.doubleSided, true);
  }
});

test('the sprig stands on +Y with its root at the origin', async () => {
  const { positions } = await readGlb(file('mid'));
  let minY = Infinity, maxY = -Infinity;
  for (let i = 1; i < positions.length; i += 3) { minY = Math.min(minY, positions[i]); maxY = Math.max(maxY, positions[i]); }
  assert.ok(Math.abs(minY) < BASE_SLACK, `lowest point ${minY}`);
  assert.ok(maxY > .5, `highest point ${maxY}`);
});

test('the sprig has more triangles at high than at low', async () => {
  const count = async level => (await readGlb(file(level))).triangles.length / 3;
  const [low, mid, high] = [await count('low'), await count('mid'), await count('high')];
  assert.ok(low < mid && mid < high, `${low} < ${mid} < ${high}`);
});

test('leaf_pitt has a head shape', () => {
  const s = HEAD_SHAPES.leaf_pitt;
  assert.ok(s && s.width > 0 && s.points.length / 3 >= 100);
});
