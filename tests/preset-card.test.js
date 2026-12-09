const test = require('node:test');
const assert = require('node:assert/strict');
const { presetShot } = require('../js/preset-card.js');
const { SHOP } = require('../js/shop.js');

const shots = { gentle: { w: 270, h: 360 } };

test('a ready bouquet with a shot gets its picture, sized and lazy', () => {
  const html = presetShot({ id: 'gentle' }, shots);
  assert.match(html, /src="assets\/presets\/gentle\.webp"/);
  assert.match(html, /width="270"/);
  assert.match(html, /height="360"/);
  assert.match(html, /loading="lazy"/);
  assert.match(html, /alt=""/);
});

test('a ready bouquet without an id keeps the round flower photos', () => {
  assert.equal(presetShot({ name: 'Без id' }, shots), null);
});

test('a ready bouquet whose shot is not taken yet keeps the round flower photos', () => {
  assert.equal(presetShot({ id: 'new-one' }, shots), null);
});

test('an id with markup characters cannot break out of the attribute', () => {
  const html = presetShot({ id: 'a"<b' }, { 'a"<b': { w: 1, h: 1 } });
  assert.ok(!html.includes('"<b'));
  assert.match(html, /a&quot;&lt;b\.webp/);
});

test('every ready bouquet of the shop has its own latin id', () => {
  const ids = SHOP.presets.map(p => p.id);
  assert.ok(ids.every(id => /^[a-z0-9-]+$/.test(id)), ids.join(', '));
  assert.equal(new Set(ids).size, ids.length);
});
