const test = require('node:test');
const assert = require('node:assert/strict');
const { SHOP } = require('../js/shop-vverx.js');
const { LIBRARY } = require('../js/library.js');
const { applyShop } = require('../js/catalog.js');

test('the Vverx shelf has the four Instagram compositions, in order', () =>
  assert.deepEqual(SHOP.presets.map(p => p.name), ['Софи', 'Искусство дарить эмоции', 'Нежность', 'Нежность и красота']));

test('every composition uses only flowers, wraps and ribbons the shop sells', () => {
  for (const p of SHOP.presets) {
    for (const k of Object.keys(p.items)) assert.ok(k in SHOP.flowers, `${p.name}: ${k}`);
    assert.ok(p.wrap in SHOP.wraps, `${p.name}: ${p.wrap}`);
    assert.ok(SHOP.ribbons.includes(p.ribbon), `${p.name}: ${p.ribbon}`);
    assert.match(p.thumb, /^assets\/compositions\/[a-z-]+\.webp$/);
  }
});

test('applyShop keeps all four compositions', () => assert.equal(applyShop(LIBRARY, SHOP).presets.length, 4));
