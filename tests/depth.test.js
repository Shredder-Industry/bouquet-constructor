const test = require('node:test');
const assert = require('node:assert/strict');
const { depthStyle, stemCurve } = require('../js/depth.js');

test('deepest bud is 8% smaller and 10% darker, front bud unchanged', () => {
  assert.deepEqual(depthStyle(1), { scale: .92, brightness: .9 });
  assert.deepEqual(depthStyle(0), { scale: 1, brightness: 1 });
});

test('depth outside 0..1 is clamped', () => {
  assert.deepEqual(depthStyle(5), depthStyle(1));
  assert.deepEqual(depthStyle(-1), depthStyle(0));
  assert.deepEqual(depthStyle(NaN), depthStyle(0));
});

test('stems run straight to the binding and fan out below it', () => {
  const c = stemCurve({ x: 300, y: 150 }, { x: 200, y: 400 });
  assert.equal(c.bindX, 205);
  assert.deepEqual(c.ctrl, { x: 252.5, y: 275 });
  assert.equal(c.endX, 185);   // below the tie the stems cross over and stay a tight bundle
});

test('a thicker bundle keeps more of the offset at the binding', () => {
  const c = stemCurve({ x: 300, y: 150 }, { x: 200, y: 400 }, .1);
  assert.equal(c.bindX, 210);
  assert.equal(c.endX, 190);
});
