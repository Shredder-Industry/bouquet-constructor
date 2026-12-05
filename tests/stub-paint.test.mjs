import test from 'node:test';
import assert from 'node:assert/strict';
import { isGreen, stubTriangles, paintTriangles } from '../tools/stub-paint.mjs';

test('isGreen: a stem green is green, a lilac, a yellow and a grey are not', () => {
  assert.equal(isGreen([80, 120, 60]), true);
  assert.equal(isGreen([200, 170, 210]), false);
  assert.equal(isGreen([235, 170, 35]), false);
  assert.equal(isGreen([120, 125, 120]), false);
});

/* four triangles: two low (one green, one lilac) and two high (one green, one lilac); the texture's left half is green */
const ys = [0, 0, .1, 0, 0, .1, 1, 1, .9, 1, 1, .9];
const uv = [.1, .1, .2, .1, .1, .2, .7, .1, .8, .1, .7, .2, .1, .5, .2, .5, .1, .6, .7, .5, .8, .5, .7, .6];
const indices = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const sample = (u) => (u < .5 ? [70, 130, 60] : [180, 140, 190]);

test('stubTriangles: only the green triangles in the low band, filled with the band\'s other colour darkened', () => {
  const { tris, fill } = stubTriangles(indices, ys, uv, sample, { band: .2, darken: .5 });
  assert.deepEqual(tris, [[[.1, .1], [.2, .1], [.1, .2]]]);
  assert.deepEqual(fill, [90, 70, 95]);
});

test('stubTriangles: an olive that the colour match turns green counts as green', () => {
  const olive = (u) => (u < .5 ? [120, 112, 70] : [180, 140, 190]);
  const matched = rgb => (rgb[0] === 120 ? [72, 95, 14] : rgb);   // the match turns only the olive green
  assert.equal(stubTriangles(indices, ys, uv, olive, { band: .2 }).tris.length, 0);
  assert.equal(stubTriangles(indices, ys, uv, olive, { band: .2, look: matched }).tris.length, 1);
});

test('stubTriangles: no green in the band leaves nothing to paint', () => {
  const { tris } = stubTriangles(indices, ys, uv, () => [180, 140, 190], { band: .2 });
  assert.deepEqual(tris, []);
});

test('paintTriangles paints inside the triangle (and its pad), leaves the rest; the input is untouched', () => {
  const w = 20, h = 20, raw = new Uint8Array(w * h * 3).fill(255);
  const out = paintTriangles(raw, w, h, 3, [[[.1, .1], [.6, .1], [.1, .6]]], [1, 2, 3], 1);
  const at = (x, y) => [...out.subarray((y * w + x) * 3, (y * w + x) * 3 + 3)];
  assert.deepEqual(at(4, 4), [1, 2, 3]);       // inside
  assert.deepEqual(at(18, 18), [255, 255, 255]);   // far outside
  assert.deepEqual(at(1, 2), [1, 2, 3]);       // within the pad of the left edge (x = 2)
  assert.equal(raw[(4 * w + 4) * 3], 255);
});
