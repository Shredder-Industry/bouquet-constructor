import test from 'node:test';
import assert from 'node:assert/strict';
import { relayoutNeeded, relayoutWrapped } from '../js/stage3d/relayout.js';

const stems = [{ id: 1 }];

test('the same stems and the same wrapped flag need no new layout', () => {
  assert.equal(relayoutNeeded({ stems, wrapped: true }, stems, true), false);
});

test('a first bouquet and new stems lay out', () => {
  assert.equal(relayoutNeeded(null, stems, true), true);
  assert.equal(relayoutNeeded({ stems, wrapped: true }, [...stems], true), true);
});

test('wrap <-> «Без упаковки» on the same stems lays out again', () => {
  const was = { stems, wrapped: true };
  assert.equal(relayoutNeeded(was, stems, relayoutWrapped(was.wrapped, { wrap: 'none' })), true);
  const bare = { stems, wrapped: false };
  assert.equal(relayoutNeeded(bare, stems, relayoutWrapped(bare.wrapped, { wrap: 'kraft' })), true);
});

test('another paper of the same kind, or a look without a wrap, does not', () => {
  const was = { stems, wrapped: true };
  assert.equal(relayoutNeeded(was, stems, relayoutWrapped(true, { wrap: 'powder' })), false);
  assert.equal(relayoutNeeded(was, stems, relayoutWrapped(true, {})), false);
  assert.equal(relayoutWrapped(undefined, {}), true);
});
