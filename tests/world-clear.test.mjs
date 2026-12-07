import test from 'node:test';
import assert from 'node:assert/strict';
import { stageClear } from '../js/stage3d/clear.js';

test('the stage clears to its flat tone, or to nothing when transparent', () => {
  assert.deepEqual(stageClear(false), { color: '#f3eee9', alpha: 1 });
  assert.deepEqual(stageClear(true), { color: '#f3eee9', alpha: 0 });
});
