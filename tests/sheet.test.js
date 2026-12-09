const test = require('node:test');
const assert = require('node:assert/strict');
const { SHEET, sheetHeights, sheetSnap, sheetTapNext } = require('../js/sheet.js');

const H = sheetHeights(844, 76);

test('an iPhone screen gets the three panel heights from the design', () => {
  /* variant A (docs/superpowers/plans/2026-12-09-screen-variant-a.md): the bouquet keeps about two thirds */
  assert.deepEqual(H, { peek: 92, half: 253, full: 672 });
  assert.equal(SHEET.PEEK_H, 92);
});

test('a short phone keeps room for the tabs, the filter chips and a row at the default height', () => {
  assert.equal(sheetHeights(667, 76).half, 220);
  assert.equal(SHEET.HALF_MIN, 220);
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

const { sheetReleaseSpeed, sheetPullsPanel } = require('../js/sheet.js');
const fs = require('node:fs');

test('holding still before release is not a flick', () => {
  const samples = [{ t: 0, h: 380 }, { t: 40, h: 300 }];
  assert.equal(sheetReleaseSpeed(samples, 1040), 0);
  assert.equal(sheetReleaseSpeed(samples, 50), -2);
  assert.equal(sheetReleaseSpeed([{ t: 0, h: 380 }], 10), 0);
  assert.equal(sheetReleaseSpeed([], 10), 0);
});

test('only a clearly downward move on the list pulls the panel', () => {
  assert.equal(sheetPullsPanel(0, 3), true);
  assert.equal(sheetPullsPanel(5, 1), false);   // sideways swipe on the filter chips
  assert.equal(sheetPullsPanel(-4, 4), false);  // diagonal: not clearly vertical
  assert.equal(sheetPullsPanel(0, -3), false);  // up is the list's own scroll
});

test('panel heights follow the whole screen, not the area left by the keyboard or a pinch zoom', () => {
  assert.doesNotMatch(fs.readFileSync('js/sheet.js', 'utf8'), /visualViewport/);
});

test('the workshop opens the sheet one shelf high', () => {
  assert.deepEqual(sheetHeights(844, 76, 340), { peek: 92, half: 340, full: 672 });
  assert.equal(sheetHeights(400, 76, 900).half, sheetHeights(400, 76).full);   // clamped to full
  assert.equal(sheetHeights(844, 76, 10).half, 92);                           // and to peek
  assert.equal(SHEET.SHELF_H, 340);
});
