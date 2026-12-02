const test = require('node:test');
const assert = require('node:assert/strict');
const { WRAP_MATERIALS, WRAP_SIZES, wrapPrompt, ribbonPrompt } = require('../tools/wrap-prompts.js');
const { LIBRARY } = require('../js/library.js');

test('a material for every wrap in the library but "none", four sizes by flower count', () => {
  assert.deepEqual(Object.keys(WRAP_MATERIALS).sort(), Object.keys(LIBRARY.wraps).filter(k => k !== 'none').sort());
  assert.deepEqual(WRAP_SIZES, { s: 9, m: 21, l: 35, xl: 51 });
});

test('kraft from the side: empty kraft wrap at 40°, dense and matte, no bow', () => {
  const p = wrapPrompt('kraft', 'm', 'side');
  for (const word of ['kraft', 'empty', 'no flowers', '40 degrees', 'transparent background']) assert.match(p, new RegExp(word, 'i'), word);
  for (const word of ['translucent', 'see-through', 'bow']) assert.doesNotMatch(p, new RegExp(word, 'i'), word);
});

test('felt is dense and matte too, never see-through', () => {
  assert.doesNotMatch(wrapPrompt('powder', 's', 'side'), /translucent|see-through/i);
  assert.match(wrapPrompt('powder', 's', 'side'), /felt/i);
});

test('white matte paper from above: thin and translucent, looking straight down', () => {
  const p = wrapPrompt('white', 'xl', 'top');
  assert.match(p, /directly above/i);
  assert.match(p, /translucent/i);
});

test('the sizes say how many flowers the wrap is for', () => {
  assert.match(wrapPrompt('graphite', 's', 'side'), /\b9 flowers/);
  assert.match(wrapPrompt('graphite', 'xl', 'side'), /\b51 flowers/);
});

test('a ribbon bow photo: jute is matte twine, satin shines', () => {
  assert.match(ribbonPrompt('jute'), /jute twine/i);
  assert.doesNotMatch(ribbonPrompt('jute'), /satin/i);
  assert.match(ribbonPrompt('satin'), /satin/i);
  assert.match(ribbonPrompt('wine'), /transparent background/i);
});

test('an unknown wrap, size, view or ribbon is an error', () => {
  assert.throws(() => wrapPrompt('foil', 'm', 'side'));
  assert.throws(() => wrapPrompt('kraft', 'xxl', 'side'));
  assert.throws(() => wrapPrompt('kraft', 'm', 'q34'));
  assert.throws(() => ribbonPrompt('lace'));
});

test('the sizes differ in shape, not only in the flower count: s about as wide as tall, xl about twice as wide as tall, opening wide open', () => {
  assert.match(wrapPrompt('powder', 's', 'side'), /about as wide as it is tall/);
  assert.match(wrapPrompt('powder', 'xl', 'side'), /about twice as wide as it is tall/);
  assert.match(wrapPrompt('powder', 'm', 'side'), /looks down into the wide open mouth/);
  assert.match(wrapPrompt('powder', 'l', 'top'), /solid floor of paper/);
});
