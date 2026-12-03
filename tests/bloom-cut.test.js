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
