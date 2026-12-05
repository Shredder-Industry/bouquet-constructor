/* Reads a GLB's geometry for tools: every mesh's positions with its node's matrix applied, and its triangles.
   Handles what tools/build-flower-meshes.mjs writes: uncompressed, one bufferView per accessor, float positions.
   Usage: const {positions, triangles, bloomCutY, photoTip} = await readGlb('assets/flowers/mesh/rose_red-mid.glb') */
import { readFile } from 'node:fs/promises';

const JSON_CHUNK = 0x4E4F534A, BIN_CHUNK = 0x004E4942, GLB_MAGIC = 0x46546C67, HEADER = 12, CHUNK_HEADER = 8;
const FLOAT = 5126, UINT8 = 5121, UINT16 = 5123, UINT32 = 5125;
const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const TYPES = { [FLOAT]: Float32Array, [UINT8]: Uint8Array, [UINT16]: Uint16Array, [UINT32]: Uint32Array };

function splitChunks(buf) {
  if (buf.readUInt32LE(0) !== GLB_MAGIC) throw new Error('not a GLB file');
  let json = null, bin = null;
  for (let at = HEADER; at < buf.length;) {
    const len = buf.readUInt32LE(at), type = buf.readUInt32LE(at + 4);
    const body = buf.subarray(at + CHUNK_HEADER, at + CHUNK_HEADER + len);
    if (type === JSON_CHUNK) json = JSON.parse(body.toString('utf8'));
    else if (type === BIN_CHUNK) bin = body;
    at += CHUNK_HEADER + len;
  }
  if (!json || !bin) throw new Error('GLB without a JSON or a binary chunk');
  return { json, bin };
}

function readAccessor(json, bin, index) {
  const acc = json.accessors[index], view = json.bufferViews[acc.bufferView];
  if (view.byteStride) throw new Error(`accessor ${index}: interleaved buffers are not handled`);
  const Type = TYPES[acc.componentType];
  if (!Type) throw new Error(`accessor ${index}: component type ${acc.componentType} is not handled`);
  const at = (view.byteOffset || 0) + (acc.byteOffset || 0), n = acc.count * COMPONENTS[acc.type];
  return new Type(bin.buffer.slice(bin.byteOffset + at, bin.byteOffset + at + n * Type.BYTES_PER_ELEMENT));
}

/* column-major 4x4 of a node: its own matrix, or translation · rotation (quaternion) · scale */
function nodeMatrix(n) {
  if (n.matrix) return n.matrix.slice();
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], [tx, ty, tz] = n.translation || [0, 0, 0];
  return [
    (1 - 2 * (y * y + z * z)) * sx, (2 * (x * y + z * w)) * sx, (2 * (x * z - y * w)) * sx, 0,
    (2 * (x * y - z * w)) * sy, (1 - 2 * (x * x + z * z)) * sy, (2 * (y * z + x * w)) * sy, 0,
    (2 * (x * z + y * w)) * sz, (2 * (y * z - x * w)) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ];
}

const multiply = (a, b) => Array.from({ length: 16 }, (_, i) => {
  const c = i % 4, r = Math.floor(i / 4);   // column r of the result, row c
  return [0, 1, 2, 3].reduce((s, k) => s + a[k * 4 + c] * b[r * 4 + k], 0);
});

function* meshNodes(json, indices, parent) {
  for (const i of indices) {
    const node = json.nodes[i], world = multiply(parent, nodeMatrix(node));
    if (node.mesh !== undefined) yield { mesh: json.meshes[node.mesh], world };
    if (node.children) yield* meshNodes(json, node.children, world);
  }
}

const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

/** @param {string} file @returns {Promise<{positions: Float32Array, triangles: Uint32Array, bloomCutY: number|null, photoTip: number|null}>} photoTip: asset.extras.photoTip (compress-glb --tip) */
export async function readGlb(file) {
  const { json, bin } = splitChunks(await readFile(file));
  const roots = json.scenes[json.scene ?? 0].nodes;
  const positions = [], triangles = [];
  for (const { mesh, world: m } of meshNodes(json, roots, IDENTITY)) {
    for (const prim of mesh.primitives) {
      const base = positions.length / 3, p = readAccessor(json, bin, prim.attributes.POSITION);
      for (let i = 0; i < p.length; i += 3) {
        positions.push(
          m[0] * p[i] + m[4] * p[i + 1] + m[8] * p[i + 2] + m[12],
          m[1] * p[i] + m[5] * p[i + 1] + m[9] * p[i + 2] + m[13],
          m[2] * p[i] + m[6] * p[i + 1] + m[10] * p[i + 2] + m[14]);
      }
      const idx = prim.indices === undefined ? Array.from({ length: p.length / 3 }, (_, i) => i) : readAccessor(json, bin, prim.indices);
      for (const i of idx) triangles.push(base + i);
    }
  }
  const cut = json.asset?.extras?.bloomCut?.y;
  return { positions: Float32Array.from(positions), triangles: Uint32Array.from(triangles), bloomCutY: Number.isFinite(cut) ? cut : null,
    photoTip: Number.isFinite(json.asset?.extras?.photoTip) ? json.asset.extras.photoTip : null };
}
