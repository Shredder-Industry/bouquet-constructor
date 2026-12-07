const test = require('node:test');
const assert = require('node:assert/strict');
const { sanitizeBouquet, orderLines, orderTotal, matchingPreset, presetPrice, presetStems } = require('../js/bouquet.js');

const catalog = {
  kinds: {
    rose_red: { name: 'Роза красная', price: 1100 },
    eucalyptus: { name: 'Эвкалипт', price: 750, filler: true },
  },
  wraps: { kraft: { name: 'Крафт', price: 1250 }, none: { name: 'Без упаковки', price: 0 } },
  ribbons: { sage: { name: 'Шалфей' }, wine: { name: 'Бордо' } },
  gifts: { bear_small: { name: 'Мишка, 25 см', price: 4950 } },
};
const limits = { maxStems: 3, giftMax: 2, cardMax: 5, bounds: { x0: 30, x1: 370, y0: 40, y1: 330 } };
const stem = (id, kind, extra = {}) => ({ id, kind, x: 200, y: 200, rot: 0, ...extra });

test('sanitizeBouquet rejects anything without a stems array', () => {
  assert.equal(sanitizeBouquet(null, catalog, limits), null);
  assert.equal(sanitizeBouquet('x', catalog, limits), null);
  assert.equal(sanitizeBouquet({ stems: 'no' }, catalog, limits), null);
});

test('sanitizeBouquet drops unknown flowers and gifts, caps counts and clamps positions', () => {
  const clean = sanitizeBouquet({
    stems: [stem(1, 'rose_red', { x: -500, y: 9999 }), stem(2, 'tulip_blue'), stem(3, 'rose_red'), stem(4, 'eucalyptus'), stem(5, 'rose_red')],
    gifts: { bear_small: 7, unicorn: 1, bad: -1 },
  }, catalog, limits);
  assert.deepEqual(clean.stems.map(s => s.id), [1, 3, 4]);
  assert.deepEqual([clean.stems[0].x, clean.stems[0].y], [30, 330]);
  assert.deepEqual(clean.gifts, { bear_small: 2 });
  assert.equal(clean.nextId, 5);
});

test('sanitizeBouquet falls back to the first wrap and ribbon the shop sells', () => {
  const clean = sanitizeBouquet({ stems: [], wrap: 'silk', ribbon: 'gold' }, catalog, limits);
  assert.equal(clean.wrap, 'kraft');
  assert.equal(clean.ribbon, 'sage');
});

test('sanitizeBouquet cuts the card by code points, never through an emoji', () => {
  const clean = sanitizeBouquet({ stems: [], card: { on: true, text: 'абвг🌹🌹' } }, catalog, limits);
  assert.equal(clean.card.text, 'абвг🌹');
  assert.equal(clean.card.on, true);
});

test('orderLines lists flowers, wrap, ribbon, gifts and card with sums', () => {
  const state = { stems: [stem(1, 'rose_red'), stem(2, 'rose_red'), stem(3, 'eucalyptus')], gifts: { bear_small: 1 },
    wrap: 'kraft', ribbon: 'wine', card: { on: true, text: ' Люблю ' } };
  const lines = orderLines(state, catalog, 500);
  assert.deepEqual(lines.map(l => l.label), ['Роза красная × 2', 'Эвкалипт × 1', 'Упаковка: крафт', 'Лента: бордо',
    'Мишка, 25 см × 1', 'Открытка с текстом']);
  assert.equal(lines.at(-1).note, 'Люблю');
  assert.equal(orderTotal(lines), 2200 + 750 + 1250 + 0 + 4950 + 500);
});

test('orderLines of an empty bouquet has no wrap or ribbon', () => {
  const lines = orderLines({ stems: [], gifts: {}, wrap: 'kraft', ribbon: 'sage', card: { on: false, text: '' } }, catalog, 500);
  assert.deepEqual(lines, []);
});

test('matchingPreset finds the preset with exactly these flowers', () => {
  const presets = [{ name: 'Три розы', items: { rose_red: 3 } }, { name: 'Две и зелень', items: { rose_red: 2, eucalyptus: 1 } }];
  const state = { stems: [stem(1, 'rose_red'), stem(2, 'rose_red'), stem(3, 'eucalyptus')] };
  assert.equal(matchingPreset(state, catalog, presets).name, 'Две и зелень');
  assert.equal(matchingPreset({ stems: [stem(1, 'rose_red')] }, catalog, presets), undefined);
});

test('presetPrice adds flowers, wrap and gifts; presetStems counts stems', () => {
  const p = { wrap: 'kraft', items: { rose_red: 3, eucalyptus: 2 }, gifts: { bear_small: 1 } };
  assert.equal(presetPrice(p, catalog), 3300 + 1500 + 1250 + 4950);
  assert.equal(presetStems(p), 5);
});

test('sanitize keeps az/tilt in range and survives garbage', () => {
  const out = sanitizeBouquet({ stems: [
    { id: 1, kind: 'rose_red', az: 1e9 + 30, tilt: -40 }, { id: 2, kind: 'rose_red', az: 'x', tilt: 20 },
    { id: 3, kind: 'rose_red', az: -90, tilt: 400 } ] }, catalog, limits).stems;
  assert.ok(out[0].az >= 0 && out[0].az < 360, `az ${out[0].az}`);
  assert.equal(out[0].tilt, 0);
  assert.equal(out[1].az, undefined);
  assert.equal(out[1].tilt, undefined);
  assert.deepEqual([out[2].az, out[2].tilt], [270, 75]);
});

test('sanitize keeps layout, drops a negative or non-integer one', () => {
  const layoutOf = layout => sanitizeBouquet({ stems: [], layout }, catalog, limits).layout;
  assert.equal(layoutOf(2), 2);
  assert.equal(layoutOf(0), 0);
  for (const bad of [-1, 1.5, '2', null, undefined, NaN]) assert.equal(layoutOf(bad), 0, String(bad));
});

/* the stepper's typed count (js/app.js): how many of one kind the bouquet ends up with */
const { countTarget } = require('../js/bouquet.js');

test('countTarget: a typed count is kept when it fits', () => {
  assert.equal(countTarget('25', { have: 3, total: 10, max: 201 }), 25);
  assert.equal(countTarget('0', { have: 3, total: 10, max: 201 }), 0);
});

test('countTarget: the bouquet never passes its maximum, other kinds kept', () => {
  assert.equal(countTarget('500', { have: 3, total: 10, max: 201 }), 194);
});

test('countTarget: a fraction or a sign is cleaned; junk keeps the count', () => {
  assert.equal(countTarget('12.7', { have: 3, total: 10, max: 201 }), 12);
  assert.equal(countTarget('-4', { have: 3, total: 10, max: 201 }), 0);
  assert.equal(countTarget('', { have: 3, total: 10, max: 201 }), 3);
  assert.equal(countTarget('abc', { have: 3, total: 10, max: 201 }), 3);
});

/* where a kind stands (the placement chips under a selected bud, js/app.js): only known kinds of the catalog that are
   flowers, only known places; anything else from a link or storage is dropped */
test('sanitizeBouquet keeps a known flower kind on a known place and drops the rest', () => {
  const saved = { stems: [stem(1, 'rose_red')],
    place: { rose_red: 'centre', eucalyptus: 'edge', tulip_ghost: 'ring', __proto__x: 'side' } };
  assert.deepEqual(sanitizeBouquet(saved, catalog, limits).place, { rose_red: 'centre' });
  assert.deepEqual(sanitizeBouquet({ stems: [], place: { rose_red: 'upside-down' } }, catalog, limits).place, {});
  assert.deepEqual(sanitizeBouquet({ stems: [], place: 'centre' }, catalog, limits).place, {});
  assert.deepEqual(sanitizeBouquet({ stems: [] }, catalog, limits).place, {});
});
