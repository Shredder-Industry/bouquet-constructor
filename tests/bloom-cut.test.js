const test = require('node:test');
const assert = require('node:assert/strict');
const { bloomCutY, bloomCutKeep, BLOOM_CUT_SHARE } = require('../js/bloom-cut.js');

test('the cut is 42% down from the top', () => {
  assert.equal(BLOOM_CUT_SHARE, .42);
  assert.equal(bloomCutY([0, 100]), 58);
});

test('a triangle with one corner above the cut is kept', () => {
  assert.deepEqual([...bloomCutKeep([0, 1, 2, 3, 4, 5], [0, 0, 60, 0, 0, 10], 58)], [0, 1, 2]);
});

const { photoTipOf, BLOOM_CUT_TIP } = require('../js/bloom-cut.js');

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
