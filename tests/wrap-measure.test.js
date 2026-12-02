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

const { guessSide, guessTop, guessKnot } = require('../tools/wrap-measure.js');

/* a wrap seen from the side, drawn as a funnel: a wide top band, narrowing to a neck, a short stub below */
function funnel(w, h) {
  const a = blank(w, h);
  for (let y = 10; y < 90; y++) {
    const half = y < 50 ? 40 : 40 - (y - 50) * .85;   // wide down to y 50, then narrowing to the neck at y ≈ 86
    rect(a, w, Math.round(50 - half), y, Math.round(50 + half), y);
  }
  return a;
}

test('guessSide: the tie is at the neck, the opening an oval across the top, as shares of the picture', () => {
  const g = guessSide(funnel(100, 100), 100, 100);
  assert.ok(Math.abs(g.tie.x - .5) < .02 && g.tie.y > .8 && g.tie.y < .9, `tie ${JSON.stringify(g.tie)}`);
  assert.ok(Math.abs(g.open.cx - .5) < .02, `cx ${g.open.cx}`);
  assert.ok(g.open.cy > .1 && g.open.cy < .5, `cy ${g.open.cy}`);
  assert.ok(g.open.rx > .25 && g.open.rx < .41, `rx ${g.open.rx}`);
  assert.ok(g.open.ry > 0 && g.open.ry < g.open.rx, `ry ${g.open.ry}`);
});

test('guessTop: the opening is a circle round the middle of the paper', () => {
  const w = 120, h = 100, a = blank(w, h);
  disc(a, w, h, 60, 50, 40);
  const g = guessTop(a, w, h);
  assert.ok(Math.abs(g.open.cx - .5) < .02 && Math.abs(g.open.cy - .5) < .02);
  assert.ok(g.open.r > 0 && g.open.r < .4 * 80 / 120 + .01, `r ${g.open.r}`);
});

test('guessKnot: the knot of a bow sits on its middle, in its upper part', () => {
  const a = blank(100, 100);
  rect(a, 100, 20, 20, 79, 79);
  const g = guessKnot(a, 100, 100);
  assert.ok(Math.abs(g.knot.x - .5) < .02 && g.knot.y > .2 && g.knot.y < .5, JSON.stringify(g));
});
