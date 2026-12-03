import test from 'node:test';
import assert from 'node:assert/strict';
import { lookOfWrap, lookOfRibbon } from '../js/stage3d/look-keys.js';

const wraps = { kraft: { front: '#C8A276' }, white: { front: '#F5F3EF' }, none: { name: 'Без упаковки' } };
const ribbons = { satin: { color: '#F7F4EE' }, jute: { color: '#B99868', matte: true } };

test('a wrap look takes its colour from the catalogue', () => assert.equal(lookOfWrap('kraft', wraps).color, '#C8A276'));
test('no wrap draws no paper', () => assert.equal(lookOfWrap('none', wraps), null));
test('an unknown wrap falls back to white', () => assert.equal(lookOfWrap('gold', wraps).key, 'white'));
test('jute is matte, satin is not', () => {
  assert.equal(lookOfRibbon('jute', ribbons).matte, true);
  assert.equal(lookOfRibbon('satin', ribbons).matte, false);
});
test('an unknown ribbon falls back to the first', () => assert.equal(lookOfRibbon('lace', ribbons).key, 'satin'));
