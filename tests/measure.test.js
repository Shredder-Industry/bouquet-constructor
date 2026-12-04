const test = require('node:test');
const assert = require('node:assert/strict');
const { bouquetSizeCm } = require('../js/measure.js');

const rose = { cm: { head: 7, height: 50 } }, sun = { cm: { head: 12, height: 55 } };
const euc = { filler: true, cm: { head: 5, height: 50 } }, lavender = { filler: true, cm: { head: 2, height: 40 } };
const WRAP_CM = 40 * 7 / 86.4;   // the wrap reaches 40 scene units past the flowers, a rose head is 86.4 units

test('classic 11 roses with eucalyptus in wrap come out about 30 cm wide and 50 cm tall', () => {
  assert.deepEqual(bouquetSizeCm([...Array(11).fill(rose), ...Array(4).fill(euc)], WRAP_CM), { height: 50, diameter: 30 });
});

test('big heads make a wider bouquet than small ones of the same count', () => {
  assert.ok(bouquetSizeCm(Array(3).fill(sun), 0).diameter > bouquetSizeCm(Array(3).fill(rose), 0).diameter);
});

test('the tallest flower sets the height', () => {
  assert.deepEqual(bouquetSizeCm([rose, sun], 0), { height: 55, diameter: 20 });
});

test('flowers without sizes are skipped, no NaN', () => {
  assert.deepEqual(bouquetSizeCm([rose, {}], 0), { height: 50, diameter: 10 });
});

test('greenery alone still has a size', () => {
  assert.deepEqual(bouquetSizeCm([euc, euc, euc], 0), { height: 50, diameter: 10 });
});

test('empty or unsized bouquet has no size', () => {
  assert.equal(bouquetSizeCm([], WRAP_CM), null);
  assert.equal(bouquetSizeCm([{}], WRAP_CM), null);
});

test('never rounds down to zero', () => {
  assert.equal(bouquetSizeCm([lavender], 0).diameter, 5);
});

test('a sprig wider than the flowers (lavender, cm.spray) widens the promised rim', () => {
  const daisy = { cm: { head: 4, height: 40 } }, sprig = { filler: true, cm: { head: 2, height: 40, spray: 5 } };
  const flowers = Array(9).fill(daisy);
  assert.equal(bouquetSizeCm(flowers, 0).diameter, 10);
  assert.equal(bouquetSizeCm([...flowers, sprig], 0).diameter, 15);
  assert.equal(bouquetSizeCm([...Array(11).fill(rose), sprig], 0).diameter, bouquetSizeCm(Array(11).fill(rose), 0).diameter);
});
