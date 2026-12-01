const test = require('node:test');
const assert = require('node:assert/strict');
const { measureBloom, squareCrop, viewMode, namingFile, discFill } = require('../tools/flower-measure.js');

/* tiny alpha pictures drawn in the test: a size × size square, 255 where filled */
const blank = size => Object.assign(new Uint8Array(size * size), { size });
function disc(a, cx, cy, r) {
  for (let y = 0; y < a.size; y++) for (let x = 0; x < a.size; x++) if (Math.hypot(x - cx, y - cy) <= r) a[y * a.size + x] = 255;
}
function rect(a, x0, y0, x1, y1) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) a[y * a.size + x] = 255;
}

test('side head: a wide bloom on a thin stem is measured down to the stem', () => {
  const a = blank(100); disc(a, 50, 30, 20); rect(a, 48, 50, 52, 95);
  const m = measureBloom(a, 100, 'head');
  assert.ok(Math.abs(m.cx - .5) < .02 && Math.abs(m.w - .41) < .03 && m.cy < .35 && m.h < .45, JSON.stringify(m));
});

test('side head: leaves wider than the bloom under its neck are left out', () => {
  const a = blank(100); disc(a, 50, 30, 20); rect(a, 40, 45, 60, 55); rect(a, 15, 56, 85, 64); rect(a, 48, 56, 52, 95);
  const m = measureBloom(a, 100, 'head');
  assert.ok(Math.abs(m.w - .41) < .03 && m.h < .5, JSON.stringify(m));
});

test('whole: the same picture is measured to its full height', () => {
  const a = blank(100); disc(a, 50, 30, 20); rect(a, 48, 50, 52, 95);
  assert.ok(measureBloom(a, 100, 'whole').h > .8);
});

test('a cutout that never narrows (a ball of gypsophila) is measured whole', () => {
  const a = blank(100); disc(a, 50, 50, 40);
  const m = measureBloom(a, 100, 'head');
  assert.ok(m.h > .78 && m.w > .78 && m.w <= 1 && m.cx > 0 && m.cy > 0, JSON.stringify(m));
});

test('an empty cutout is an error, never w = 0', () => {
  assert.throws(() => measureBloom(blank(50), 50, 'head'), /empty cutout/);
});

test('squareCrop is a square around the cutout with a margin', () => {
  const a = blank(200); rect(a, 20, 40, 60, 160);
  const c = squareCrop(a, 200);
  assert.ok(c.side >= 120 && c.left <= 20 && c.top <= 40 && c.left + c.side >= 61 && c.top + c.side >= 161, JSON.stringify(c));
});

test('greenery and the top shot are measured whole, a flower from the side or at 3/4 by its head', () => {
  assert.equal(viewMode('side', { filler: true }), 'whole');
  assert.equal(viewMode('q34', {}), 'head');
  assert.equal(viewMode('q34', { filler: true }), 'whole');
  assert.equal(viewMode('top', {}), 'whole');
  assert.equal(viewMode('side', {}), 'head');
});

test('a failure while preparing one picture names that picture', async () => {
  await assert.rejects(namingFile('assets/flowers/fal/rose_cream_q34.png', async () => measureBloom(blank(10), 10, 'head')),
    /rose_cream_q34\.png: empty cutout/);
  assert.equal(await namingFile('x.png', async () => 7), 7);
});

test('discFill: how much of the head box (as an ellipse) the cutout really covers', () => {
  const full = blank(100); disc(full, 50, 50, 40);
  assert.ok(discFill(full, 100, { cx: .5, cy: .5, w: .81, h: .81 }) > .97);
  const ring = blank(100); disc(ring, 50, 50, 40);
  for (let y = 0; y < 100; y++) for (let x = 0; x < 100; x++) if (Math.hypot(x - 50, y - 50) < 20) ring[y * 100 + x] = 0;
  const f = discFill(ring, 100, { cx: .5, cy: .5, w: .81, h: .81 });
  assert.ok(f > .7 && f < .8, String(f));
});
