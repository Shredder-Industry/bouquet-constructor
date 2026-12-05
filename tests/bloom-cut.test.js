const test = require('node:test');
const assert = require('node:assert/strict');
const { bloomCutY, bloomCutKeep, bloomDropIslands, bloomCutShare, bloomUprightRotation, photoTipOf, BLOOM_UPRIGHT_KINDS,
  BLOOM_CUT_SHARE, BLOOM_CUT_TIP } = require('../js/bloom-cut.js');

test('the cut is 42% down from the top', () => {
  assert.equal(BLOOM_CUT_SHARE, .42);
  assert.equal(bloomCutY([0, 100]), 58);
});

test('a triangle with one corner above the cut is kept', () => {
  assert.deepEqual([...bloomCutKeep([0, 1, 2, 3, 4, 5], [0, 0, 60, 0, 0, 10], 58)], [0, 1, 2]);
});

test('a share cuts that far down: a bud cut at its neck', () => assert.equal(bloomCutY([0, 100], .75), 25));

/* the tulips are closed buds from an upright side photo (assets/flowers/fal/tulip_*_detail.png): the bud reaches down to its
   neck, the stem stub the lowest tenth, so they are cut there, every other kind at the shared 42 % */
test('the tulip buds are cut at their necks, every other kind at BLOOM_CUT_SHARE', () => {
  assert.equal(bloomCutShare('tulip_yellow'), .9);
  assert.equal(bloomCutShare('tulip_lilac'), .9);
  assert.equal(bloomCutShare('rose_red'), BLOOM_CUT_SHARE);
});

test('the upright kinds are the two tulips, both library kinds', () => {
  assert.deepEqual([...BLOOM_UPRIGHT_KINDS].sort(), ['tulip_lilac', 'tulip_yellow']);
  const { LIBRARY } = require('../js/library.js');
  for (const k of BLOOM_UPRIGHT_KINDS) assert.ok(LIBRARY.flowers[k], `${k} is a library kind`);
});

/* q ⊗ v ⊗ q⁻¹ for a unit quaternion [x, y, z, w] */
function turn([x, y, z, w], [px, py, pz]) {
  const ix = w * px + y * pz - z * py, iy = w * py + z * px - x * pz, iz = w * pz + x * py - y * px, iw = -x * px - y * py - z * pz;
  return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x];
}
test('an upright model is turned forward by the photo tip, so the stage tipping it back by BLOOM_CUT_TIP sets it upright', () => {
  const node = [Math.SQRT1_2, 0, 0, Math.SQRT1_2];               // fal's Y-up turn
  const up = turn(node, [0, 0, -1]);                              // the model's up in the scene, as shipped
  const turned = turn(bloomUprightRotation(node), [0, 0, -1]);
  const back = turn([Math.sin(-BLOOM_CUT_TIP / 2), 0, 0, Math.cos(-BLOOM_CUT_TIP / 2)], turned);
  for (let a = 0; a < 3; a++) assert.ok(Math.abs(back[a] - up[a]) < 1e-9, `axis ${a}: ${back} vs ${up}`);
  assert.ok(Math.abs(turned[2] - up[2]) > .1, 'turned forward, not left as it was');
});

test('build-flower-meshes passes --upright and the cut share for the upright kinds', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../tools/build-flower-meshes.mjs'), 'utf8');
  assert.match(src, /BLOOM_UPRIGHT_KINDS\.includes\(kind\) \? \['--upright'\] : \[\]/);
  assert.match(src, /'--bloom-share', String\(bloomCutShare\(kind\)\)/);
});

test('a triangle island wholly under the cut is dropped; one joined to the bloom by a shared position stays', () => {
  // bloom triangle 0-1-2 above cutY=0; stub triangle 3-4-5 below, vertex 3 at the same position as vertex 2 (split seam);
  // loose triangle 6-7-8 below, touching nothing
  const xs = [0, 1, 0, 0, 1, 0, 5, 6, 5], ys = [1, 1, 0.5, 0.5, -1, -1, -1, -1, -2], zs = [0, 0, 1, 1, 1, 0, 5, 5, 6];
  const kept = bloomDropIslands([0, 1, 2, 3, 4, 5, 6, 7, 8], xs, ys, zs, 0);
  assert.deepEqual([...kept], [0, 1, 2, 3, 4, 5]);
});

test('a model without a mark is tipped back the 3/4 photo\'s 35 degrees', () => {
  assert.equal(photoTipOf(undefined), BLOOM_CUT_TIP);
  assert.equal(photoTipOf({}), BLOOM_CUT_TIP);
  assert.equal(photoTipOf({ bloomCut: { y: 1 } }), BLOOM_CUT_TIP);
});

test('a model made from a side photo is not tipped', () => {
  assert.equal(photoTipOf({ photoTip: 0 }), 0);
});

test('a broken mark falls back to 35 degrees', () => {
  assert.equal(photoTipOf({ photoTip: 'x' }), BLOOM_CUT_TIP);
  assert.equal(photoTipOf({ photoTip: NaN }), BLOOM_CUT_TIP);
});
