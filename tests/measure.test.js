const test = require('node:test');
const assert = require('node:assert/strict');
const { bouquetSizeCm } = require('../js/measure.js');

const rose = { cm: { head: 7, height: 50 } }, euc = { cm: { head: 5, height: 50 } }, sun = { cm: { head: 12, height: 55 } };

test('classic 11 roses in wrap come out about 30 cm wide and 50 cm tall', () => {
  assert.deepEqual(bouquetSizeCm([...Array(11).fill(rose), ...Array(4).fill(euc)], 286, 7 / 86.4, 40), { height: 50, diameter: 30 });
});

test('the tallest flower sets the height', () => {
  assert.equal(bouquetSizeCm([rose, sun], 200, .081, 0).height, 55);
});

test('flowers without sizes are skipped, no NaN', () => {
  assert.deepEqual(bouquetSizeCm([rose, {}], 100, .081, 0), { height: 50, diameter: 10 });
});

test('empty or unsized bouquet has no size', () => {
  assert.equal(bouquetSizeCm([], 0, .081, 40), null);
  assert.equal(bouquetSizeCm([{}], 100, .081, 40), null);
});

test('never rounds down to zero', () => {
  assert.equal(bouquetSizeCm([rose], 10, .081, 0).diameter, 5);
});
