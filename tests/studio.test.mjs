import test from 'node:test';
import assert from 'node:assert/strict';
import { studioGradient, contactAlpha, contactPixels, STUDIO } from '../js/stage3d/studio.js';

test('the contact texture carries the shadow in its green channel, as three alphaMap reads it', () => {
  const side = 5, px = contactPixels(side), at = (x, y) => (y * side + x) * 4;
  assert.equal(px[at(2, 2) + 1], 255);   // centre: full
  assert.equal(px[at(0, 2) + 1], 0);     // rim: none
  assert.equal(px[at(0, 0) + 1], 0);     // corner, past the rim: none
  assert.equal(px[at(0, 0) + 3], 255);
});

test('the studio sweep runs from the top colour to the floor colour', () => {
  const px = studioGradient('#f6f1ec', '#e9e1d8', 4);
  assert.equal(px.length, 16);
  assert.deepEqual([...px.slice(0, 4)], [246, 241, 236, 255]);
  assert.deepEqual([...px.slice(12, 16)], [233, 225, 216, 255]);
});

test('the sweep keeps the spec colours by default', () => {
  assert.equal(STUDIO.TOP, '#f6f1ec');
  assert.equal(STUDIO.FLOOR, '#e9e1d8');
  assert.equal(studioGradient(STUDIO.TOP, STUDIO.FLOOR).length, 256 * 4);
});

test('the contact shadow is full at the centre and gone at its rim and beyond', () => {
  assert.equal(contactAlpha(0), 1);
  assert.equal(contactAlpha(1), 0);
  assert.equal(contactAlpha(2), 0);
  const mid = contactAlpha(.5);
  assert.ok(mid > .4 && mid < .6, `mid ${mid}`);
});
