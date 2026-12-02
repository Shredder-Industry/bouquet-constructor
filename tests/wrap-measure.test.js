const test = require('node:test');
const assert = require('node:assert/strict');
const { alphaBox, alphaOutline, toShares } = require('../tools/wrap-measure.js');

/* tiny alpha pictures drawn in the test, w × h, 255 where filled */
const blank = (w, h) => new Uint8Array(w * h);
function rect(a, w, x0, y0, x1, y1, v = 255) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) a[y * w + x] = v;
}
function disc(a, w, h, cx, cy, r) {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.hypot(x - cx, y - cy) <= r) a[y * w + x] = 255;
}

test('alphaBox: the box of the opaque pixels, in pixels', () => {
  const a = blank(100, 100);
  rect(a, 100, 30, 40, 39, 59);
  assert.deepEqual(alphaBox(a, 100, 100), { x: 30, y: 40, w: 10, h: 20 });
});

test('alphaBox: a faint haze under the cut does not count', () => {
  const a = blank(100, 100);
  rect(a, 100, 0, 0, 99, 99, 10);
  rect(a, 100, 30, 40, 39, 59);
  assert.deepEqual(alphaBox(a, 100, 100), { x: 30, y: 40, w: 10, h: 20 });
});

test('alphaBox: an empty picture is an error, not a zero box', () => {
  assert.throws(() => alphaBox(blank(50, 40), 50, 40), /empty alpha/);
});

test('alphaOutline: a disc gives 20 points round it, clockwise on screen, as shares of the picture', () => {
  const w = 200, h = 100, a = blank(w, h);
  disc(a, w, h, 100, 50, 40);
  const pts = alphaOutline(a, w, h);
  assert.equal(pts.length, 20);
  for (const [x, y] of pts) {
    const d = Math.hypot(x * w - 100, y * h - 50);
    assert.ok(Math.abs(d - 40) <= 40 * .03 + 1, `point at ${d.toFixed(1)} from the centre`);
  }
  // clockwise on screen (y down): the shoelace sum is positive
  const area = pts.reduce((s, [x, y], i) => { const [nx, ny] = pts[(i + 1) % pts.length]; return s + (x * w * ny * h - nx * w * y * h); }, 0);
  assert.ok(area > 0, `area ${area}`);
});

test('alphaOutline: an empty picture is an error', () => {
  assert.throws(() => alphaOutline(blank(20, 20), 20, 20), /empty alpha/);
});

test('toShares: pixels to shares of the picture', () => {
  assert.deepEqual(toShares({ x: 50, y: 20, w: 100, h: 40 }, 200, 80), { x: .25, y: .25, w: .5, h: .5 });
});
