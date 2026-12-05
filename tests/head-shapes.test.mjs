import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readGlb } from '../tools/glb-read.mjs';
import { headShapeFrame } from '../tools/build-head-shapes.mjs';

const require = createRequire(import.meta.url);
const { LIBRARY } = require('../js/library.js');
const { BLOOM_PLUG_KINDS } = require('../js/bloom-cut.js');
const { HEAD_SHAPES } = require('../js/head-shapes-data.js');
const { headShapePoints } = require('../js/head-shape.js');
const { STAGE_SIZE_WIDEN } = require('../js/stage-size.js');

const MAX_DATA_BYTES = 120 * 1024;
const MIN_POINTS = 100;
const HOLE_RADIUS = .08;     // × width: the circle round the stem's axis the rays go through (kinds without the plug)
const HOLE_RADIUS_PLUG = .3; // × width: the wider circle for the plug kinds (tulips), top and 3/4
const TIP_DEG = 45;
const HOLE_GRID = 5;
const HOLE_MIN_HIT = .8;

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

function holeShare(frame, radius = HOLE_RADIUS) {
  const r = radius * frame.width, rays = [];
  for (let i = 0; i < HOLE_GRID; i++) for (let j = 0; j < HOLE_GRID; j++) {
    const x = (i / (HOLE_GRID - 1) * 2 - 1) * r, z = (j / (HOLE_GRID - 1) * 2 - 1) * r;
    if (Math.hypot(x, z) <= r) rays.push([x, z]);
  }
  return rays.filter(([x, z]) => hitsDown(frame, x, z)).length / rays.length;
}

/* the frame's points turned about X (a bloom tipped towards the camera) */
function tippedFrame(frame, deg) {
  const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
  return { ...frame, points: frame.points.map(([x, y, z]) => [x, y * c - z * s, y * s + z * c]) };
}

for (const kind of kinds.filter(k => !LIBRARY.flowers[k].filler)) {
  test(`no flower model has a hole seen from above or at 3/4: ${kind}`, async () => {
    const glb = await readGlb(fileURLToPath(new URL(`../assets/flowers/mesh/${kind}-mid.glb`, import.meta.url)));
    const frame = headShapeFrame(glb, false);
    const wide = BLOOM_PLUG_KINDS.includes(kind);
    const views = wide ? [['top', frame], ['q34', tippedFrame(frame, TIP_DEG)]] : [['top', frame]];
    for (const [name, f] of views) {
      const share = holeShare(f, wide ? HOLE_RADIUS_PLUG : HOLE_RADIUS);
      assert.ok(share >= HOLE_MIN_HIT, `${kind} ${name}: ${(share * 100).toFixed(0)} % of the rays hit`);
    }
  });
}

test('headShapePoints turns a shape by head.twist round its own axis before laying it along the stem', () => {
  const shape = { width: 2, points: [1, 0, 0] };
  const p = headShapePoints({ head: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 1, z: 0 }, size: 2, filler: false, twist: Math.PI / 2 }, shape)[0];
  // three's setFromAxisAngle(UP, +90°) takes +X to −Z
  assert.ok(Math.abs(p.x) < 1e-9 && Math.abs(p.z + STAGE_SIZE_WIDEN) < 1e-9);
});
