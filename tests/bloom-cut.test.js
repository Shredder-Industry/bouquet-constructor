const test = require('node:test');
const assert = require('node:assert/strict');
const { bloomCutY, bloomCutKeep, bloomDropIslands, bloomPlug, BLOOM_PLUG_KINDS, BLOOM_CUT_SHARE, BLOOM_PLUG_RADIUS, BLOOM_PLUG_DEPTH } = require('../js/bloom-cut.js');

test('the cut is 42% down from the top', () => {
  assert.equal(BLOOM_CUT_SHARE, .42);
  assert.equal(bloomCutY([0, 100]), 58);
});

test('a triangle with one corner above the cut is kept', () => {
  assert.deepEqual([...bloomCutKeep([0, 1, 2, 3, 4, 5], [0, 0, 60, 0, 0, 10], 58)], [0, 1, 2]);
});

/* (the `.concat(0)` in the tests below adds a stem's bottom vertex at height 0, so the model spans 0..60)
   a cup of 4 corners round the axis at the top, the cup's floor (a triangle in the middle) well below the cut, and a far-off leaf */
const CUP = {
  xs: [-10, 10, 0, -1, 1, 0, 40, 50, 45, -1, 1, 0],
  zs: [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1],
  ys: [60, 60, 60, 25, 25, 25, 30, 30, 30, 5, 5, 5],
  indices: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
};

test('the cup\'s floor, below the cut in the middle of the bloom, is kept; a leaf far off the axis and the stem below the plug are not', () => {
  const cutY = bloomCutY(CUP.ys.concat(0));   // 0..60: cut at 34.8
  const plug = bloomPlug(CUP.xs.concat(0), CUP.ys.concat(0), CUP.zs.concat(0), cutY);
  const keep = [...bloomCutKeep(CUP.indices, CUP.ys, cutY, { ...plug, xs: CUP.xs, zs: CUP.zs })];
  assert.deepEqual(keep, [0, 1, 2, 3, 4, 5]);
  assert.deepEqual([...bloomCutKeep(CUP.indices, CUP.ys, cutY)], [0, 1, 2], 'without the plug the floor is gone');
});

test('the plug reaches BLOOM_PLUG_DEPTH of the height below the cut and BLOOM_PLUG_RADIUS of the bloom\'s width round its axis', () => {
  const plug = bloomPlug([-10, 10, 0], [60, 60, 0], [0, 0, 0], 34.8);
  assert.equal(plug.cx, 0);
  assert.ok(Math.abs(plug.radius - 20 * BLOOM_PLUG_RADIUS) < 1e-9);
  assert.ok(Math.abs(plug.floorY - (34.8 - 60 * BLOOM_PLUG_DEPTH)) < 1e-9);
});

test('the plug is opt-in: only the two tulips, every other kind is cut plainly as shipped', () => {
  assert.deepEqual([...BLOOM_PLUG_KINDS].sort(), ['tulip_lilac', 'tulip_yellow']);
  const { LIBRARY } = require('../js/library.js');
  for (const k of BLOOM_PLUG_KINDS) assert.ok(LIBRARY.flowers[k], `${k} is a library kind`);
  assert.ok(!BLOOM_PLUG_KINDS.includes('rose_red') && !BLOOM_PLUG_KINDS.includes('peony_pink'));
});

test('build-flower-meshes passes --bloom-plug for the plug kinds only', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../tools/build-flower-meshes.mjs'), 'utf8');
  assert.match(src, /BLOOM_PLUG_KINDS\.includes\(kind\) \? \['--bloom-plug'\] : \[\]/);
});

test('the plug covers the cup floor: BLOOM_PLUG_RADIUS is between .3 and .5 of the bloom width', () => {
  assert.ok(BLOOM_PLUG_RADIUS >= .3 && BLOOM_PLUG_RADIUS <= .5);
});

test('a triangle island wholly under the cut is dropped; one joined to the bloom by a shared position stays', () => {
  // bloom triangle 0-1-2 above cutY=0; stub triangle 3-4-5 below, vertex 3 at the same position as vertex 2 (split seam);
  // loose triangle 6-7-8 below, touching nothing
  const xs = [0, 1, 0, 0, 1, 0, 5, 6, 5], ys = [1, 1, 0.5, 0.5, -1, -1, -1, -1, -2], zs = [0, 0, 1, 1, 1, 0, 5, 5, 6];
  const kept = bloomDropIslands([0, 1, 2, 3, 4, 5, 6, 7, 8], xs, ys, zs, 0);
  assert.deepEqual([...kept], [0, 1, 2, 3, 4, 5]);
});
