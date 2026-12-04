import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readGlb } from '../tools/glb-read.mjs';
import { headShapeFrame } from '../tools/build-head-shapes.mjs';

const require = createRequire(import.meta.url);
const { LIBRARY } = require('../js/library.js');
const { HEAD_SHAPES } = require('../js/head-shapes-data.js');
const { headShapePoints } = require('../js/head-shape.js');
const { STAGE_SIZE_WIDEN } = require('../js/stage-size.js');

const MAX_DATA_BYTES = 120 * 1024;
const MIN_POINTS = 100;
const HOLE_RADIUS = .08;     // × width: the circle round the stem's axis the rays go through
const HOLE_GRID = 5;
const HOLE_MIN_HIT = .8;
/* kinds whose model has a hole at its middle today: Task 2 of the arrangement plan fixes them */
const HOLED = new Set(['tulip_yellow', 'tulip_lilac']);

const kinds = Object.keys(LIBRARY.flowers);

test('every flower kind of the library has a head shape', () => {
  for (const kind of kinds) {
    const s = HEAD_SHAPES[kind];
    assert.ok(s, `${kind} has a shape`);
    assert.ok(s.width > 0, `${kind} width`);
    assert.equal(s.points.length % 3, 0, `${kind} points are x,y,z`);
    assert.ok(s.points.length / 3 >= MIN_POINTS, `${kind} has ${s.points.length / 3} points`);
  }
});

test('head-shapes-data.js stays under 120 KB', () => {
  const size = statSync(fileURLToPath(new URL('../js/head-shapes-data.js', import.meta.url))).size;
  assert.ok(size < MAX_DATA_BYTES, `${size} bytes`);
});

test('headShapePoints places a shape like the stage does', () => {
  const shape = { width: 2, points: [1, 0, 0, -1, 0, 0] };
  const up = headShapePoints({ head: { x: 10, y: 20, z: 0 }, dir: { x: 0, y: 1, z: 0 }, size: 2, filler: false }, shape);
  assert.ok(Math.abs(up[0].x - (10 + STAGE_SIZE_WIDEN)) < 1e-9 && Math.abs(up[1].x - (10 - STAGE_SIZE_WIDEN)) < 1e-9);
  assert.ok(up.every(p => Math.abs(p.y - 20) < 1e-9 && Math.abs(p.z) < 1e-9));
  const side = headShapePoints({ head: { x: 10, y: 20, z: 0 }, dir: { x: 1, y: 0, z: 0 }, size: 2, filler: false }, shape);
  assert.ok(Math.abs(side[0].x - 10) < 1e-9 && Math.abs(side[0].y - (20 - STAGE_SIZE_WIDEN)) < 1e-9 && Math.abs(side[0].z) < 1e-9);
});

/* a ray straight down at (x, z): does it meet a triangle (seen from above) */
function hitsDown(frame, x, z) {
  const { points, triangles } = frame;
  return triangles.some(([a, b, c]) => {
    const A = points[a], B = points[b], C = points[c];
    const d = (B[0] - A[0]) * (C[2] - A[2]) - (C[0] - A[0]) * (B[2] - A[2]);
    if (Math.abs(d) < 1e-12) return false;
    const u = ((x - A[0]) * (C[2] - A[2]) - (C[0] - A[0]) * (z - A[2])) / d;
    const v = ((B[0] - A[0]) * (z - A[2]) - (x - A[0]) * (B[2] - A[2])) / d;
    return u >= 0 && v >= 0 && u + v <= 1;
  });
}

function holeShare(frame) {
  const r = HOLE_RADIUS * frame.width, rays = [];
  for (let i = 0; i < HOLE_GRID; i++) for (let j = 0; j < HOLE_GRID; j++) {
    const x = (i / (HOLE_GRID - 1) * 2 - 1) * r, z = (j / (HOLE_GRID - 1) * 2 - 1) * r;
    if (Math.hypot(x, z) <= r) rays.push([x, z]);
  }
  return rays.filter(([x, z]) => hitsDown(frame, x, z)).length / rays.length;
}

for (const kind of kinds.filter(k => !LIBRARY.flowers[k].filler)) {
  test(`no flower model has a hole at its middle seen along its stem: ${kind}`,
    HOLED.has(kind) ? { todo: 'Task 2' } : {}, async () => {
      const glb = await readGlb(fileURLToPath(new URL(`../assets/flowers/mesh/${kind}-mid.glb`, import.meta.url)));
      const share = holeShare(headShapeFrame(glb, false));
      assert.ok(share >= HOLE_MIN_HIT, `${kind}: ${(share * 100).toFixed(0)} % of the rays hit`);
    });
}
