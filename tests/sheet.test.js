const test = require('node:test');
const assert = require('node:assert/strict');
const { SHEET, sheetHeights, sheetSnap, sheetTapNext } = require('../js/sheet.js');

const H = sheetHeights(844, 76);

test('an iPhone screen gets the three panel heights from the design', () => {
  assert.deepEqual(H, { peek: 92, half: 380, full: 672 });
  assert.equal(SHEET.PEEK_H, 92);
});

test('a very low screen keeps the heights in order', () => {
  const low = sheetHeights(400, 76);
  assert.equal(low.peek, 92);
  assert.ok(low.half >= low.peek);
  assert.ok(low.full >= low.half);
});

test('a slow release snaps to the nearest position', () => {
  assert.equal(sheetSnap(390, 0, H), 'half');
  assert.equal(sheetSnap(150, 0, H), 'peek');
  assert.equal(sheetSnap(600, 0, H), 'full');
});

test('a flick moves one position in its direction, staying at the edges', () => {
  assert.equal(sheetSnap(400, .8, H), 'full');
  assert.equal(sheetSnap(400, -.8, H), 'peek');
  assert.equal(sheetSnap(660, .8, H), 'full');
  assert.equal(sheetSnap(100, -.8, H), 'peek');
});

test('tapping the handle cycles peek → half → full → half → peek', () => {
  assert.equal(sheetTapNext('peek'), 'half');
  assert.equal(sheetTapNext('half', 'peek'), 'full');
  assert.equal(sheetTapNext('full'), 'half');
  assert.equal(sheetTapNext('half', 'full'), 'peek');
});
