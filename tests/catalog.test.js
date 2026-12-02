const test = require('node:test');
const assert = require('node:assert/strict');
const { applyShop, flowerGroup, FLOWER_GROUPS } = require('../js/catalog.js');

const library = {
  flowers: { rose_red: { name: 'Роза красная', type: 'rose', cm: { head: 7, height: 50 } }, daisy: { name: 'Ромашка', type: 'daisy' } },
  wraps: { kraft: { name: 'Крафт' }, none: { name: 'Без упаковки' } },
  ribbons: { sage: { name: 'Шалфей' }, wine: { name: 'Бордо' } },
  gifts: { bear_small: { name: 'Мишка, 25 см' } },
};
const shop = {
  flowers: { rose_red: 1100, peony_blue: 900 },
  wraps: { kraft: 1250, none: 0 },
  ribbons: ['sage'],
  gifts: {},
  presets: [
    { name: 'Классика', wrap: 'kraft', ribbon: 'sage', items: { rose_red: 11 } },
    { name: 'Ромашки', wrap: 'kraft', ribbon: 'sage', items: { daisy: 7 } },
    { name: 'С мишкой', wrap: 'kraft', ribbon: 'sage', items: { rose_red: 5 }, gifts: { bear_small: 1 } },
    { name: 'Бордо', wrap: 'kraft', ribbon: 'wine', items: { rose_red: 5 } },
  ],
};

test('applyShop keeps only stocked items and attaches shop prices', () => {
  const c = applyShop(library, shop);
  assert.deepEqual(Object.keys(c.kinds), ['rose_red']);
  assert.equal(c.kinds.rose_red.price, 1100);
  assert.equal(c.kinds.rose_red.type, 'rose');
  assert.equal(c.wraps.none.price, 0);
  assert.deepEqual(Object.keys(c.ribbons), ['sage']);
  assert.deepEqual(c.gifts, {});
});

test('applyShop ignores shop keys missing from the library', () => {
  assert.equal(applyShop(library, shop).kinds.peony_blue, undefined);
});

test('applyShop drops presets that use unavailable items, gifts or ribbons', () => {
  assert.deepEqual(applyShop(library, shop).presets.map(p => p.name), ['Классика']);
});

test('applyShop does not mutate its inputs', () => {
  const before = JSON.stringify([library, shop]);
  applyShop(library, shop);
  assert.equal(JSON.stringify([library, shop]), before);
});

test('applyShop does not treat inherited names like toString as stocked items', () => {
  const crafted = { ...shop, presets: [{ name: 'Подделка', wrap: 'kraft', ribbon: 'sage', items: { toString: 3 } }] };
  assert.deepEqual(applyShop(library, crafted).presets, []);
});

test('flowerGroup sorts flowers into catalog filters by type, greenery first', () => {
  assert.equal(flowerGroup({ type: 'rose' }), 'roses');
  assert.equal(flowerGroup({ type: 'peony' }), 'lush');
  assert.equal(flowerGroup({ type: 'tulip' }), 'tulips');
  assert.equal(flowerGroup({ type: 'daisy' }), 'field');
  assert.equal(flowerGroup({ type: 'eucalyptus', filler: true }), 'green');
  assert.equal(flowerGroup({ type: 'orchid' }), 'other');
});

test('every filter group has a label', () => {
  for (const g of FLOWER_GROUPS) assert.ok(g.key && g.label, JSON.stringify(g));
});

test('shop sizes override library sizes field by field', () => {
  const c = applyShop(library, { ...shop, sizes: { rose_red: { height: 60 } } });
  assert.deepEqual(c.kinds.rose_red.cm, { head: 7, height: 60 });
});

test('without shop sizes the library sizes pass through', () => {
  assert.deepEqual(applyShop(library, shop).kinds.rose_red.cm, { head: 7, height: 50 });
});

test('shop sizes that are not sane cm numbers are ignored and reported', () => {
  const sizes = { rose_red: { head: '8', height: -5 } };
  const c = applyShop(library, { ...shop, sizes });
  assert.deepEqual(c.kinds.rose_red.cm, { head: 7, height: 50 });
  assert.equal(c.problems.length, 2);
  assert.match(c.problems[0], /rose_red\.head/);
  assert.match(c.problems[1], /rose_red\.height/);
});

test('shop sizes out of range or with unknown fields are reported, good fields still apply', () => {
  const c = applyShop(library, { ...shop, sizes: { rose_red: { head: 500, height: 60, width: 3 } } });
  assert.deepEqual(c.kinds.rose_red.cm, { head: 7, height: 60 });
  assert.equal(c.problems.length, 2);
});

test('shop sizes for flowers the shop does not sell are reported', () => {
  const c = applyShop(library, { ...shop, sizes: { tulip_black: { head: 4 } } });
  assert.match(c.problems.join(), /tulip_black/);
});

test('a shop sizes entry that is not an object is reported', () => {
  const c = applyShop(library, { ...shop, sizes: { rose_red: 8 } });
  assert.deepEqual(c.kinds.rose_red.cm, { head: 7, height: 50 });
  assert.equal(c.problems.length, 1);
});

test('valid shop config has no problems', () => {
  assert.deepEqual(applyShop(library, { ...shop, sizes: { rose_red: { head: 8 } } }).problems, []);
});

test('a flower card shows the new side photo; an item without one keeps its old photo or none', () => {
  const { flowerThumb } = require('../js/catalog.js');
  const { LIBRARY } = require('../js/library.js');
  for (const [k, f] of Object.entries(LIBRARY.flowers)) assert.equal(flowerThumb(f), `assets/flowers/v2/${k}_side.webp`, k);
  assert.equal(flowerThumb({ photo: { src: 'assets/flowers/x.png' } }), 'assets/flowers/x.png');
  assert.equal(flowerThumb({}), null);
});
