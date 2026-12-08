const test = require('node:test');
const assert = require('node:assert/strict');
const { catalogueMode } = require('../js/workshop.js');

test('the shop picks the catalogue mode, list by default', () => {
  assert.equal(catalogueMode('', {}), 'list');
  assert.equal(catalogueMode('', { catalogue: 'workshop' }), 'workshop');
});

test('?catalogue= overrides the shop; unknown values are ignored', () => {
  assert.equal(catalogueMode('?catalogue=workshop', {}), 'workshop');
  assert.equal(catalogueMode('?catalogue=list', { catalogue: 'workshop' }), 'list');
  assert.equal(catalogueMode('?catalogue=zzz', { catalogue: 'workshop' }), 'workshop');
  assert.equal(catalogueMode('', { catalogue: 'zzz' }), 'list');
});

const { shelfSections, bucketHtml, shelfOrder, orderCta, opensCount, swatchHtml } = require('../js/workshop.js');
const { FLOWER_GROUPS, flowerGroup } = require('../js/catalog.js');
const SHELF_KINDS = {
  rose_red: { name: 'Роза красная', price: 900, type: 'rose' },
  euc: { name: 'Эвкалипт', price: 800, filler: true },
  peony: { name: 'Пион', price: 1500, type: 'peony' },
  rose_cream: { name: 'Роза кремовая', price: 850, type: 'rose' },
};

test('kinds are grouped in the filter order, empty groups dropped', () => {
  const s = shelfSections(SHELF_KINDS, k => (k === 'rose_red' ? 9 : 0), FLOWER_GROUPS, flowerGroup, true);
  assert.deepEqual(s.map(x => x.key), ['roses', 'lush', 'green']);
  assert.equal(s[0].label, 'Розы');
  assert.deepEqual(s[0].items.map(i => [i.kind, i.n]), [['rose_red', 9], ['rose_cream', 0]]);
  assert.deepEqual(s[0].items[0], { kind: 'rose_red', name: 'Роза красная', price: 900, n: 9, canAdd: true });
});

test('a full bouquet marks every bucket unavailable', () => {
  const s = shelfSections(SHELF_KINDS, () => 0, FLOWER_GROUPS, flowerGroup, false);
  assert.ok(s.every(x => x.items.every(i => i.canAdd === false)));
});

test('a picked bucket shows its count on the paper tag, no badge, no minus', () => {
  const h = bucketHtml({ kind: 'rose_red', name: 'Роза <b>', price: 900, n: 25, canAdd: true }, '<i></i>', '900 ₸');
  assert.match(h, /class="ws-tag"[^]*Роза &lt;b&gt;[^]*900 ₸[^]*× 25/);
  assert.doesNotMatch(h, /ws-badge|ws-minus/);
});

test('an unpicked bucket has no count and can be disabled', () => {
  const off = bucketHtml({ kind: 'daisy', name: 'Ромашка', price: 500, n: 0, canAdd: false }, '', '500 ₸');
  assert.doesNotMatch(off, /×/);
  assert.match(off, /disabled/);
});

test('the shelf runs compositions, the flower groups, then wrap, ribbon, gifts, card', () =>
  assert.deepEqual(shelfOrder([{ key: 'roses' }, { key: 'green' }]), ['compositions', 'roses', 'green', 'wrap', 'ribbon', 'gifts', 'card']));

test('a kind with no photo still gets its drawn head as art', () => {
  assert.match(bucketHtml({ kind: 'x', name: 'X', price: 1, n: 0, canAdd: true }, '<svg id="drawn"></svg>', '1 ₸'), /id="drawn"/);
});

const { bucketGesture, dropTarget, flightPlan, stageLanding, WORKSHOP } = require('../js/workshop.js');

test('the workshop timings and distances are the plan\'s', () => {
  assert.deepEqual({ ...WORKSHOP }, { LIFT_PX: 12, TAP_PX: 6, LONG_PRESS_MS: 500, FLY_MS: 450 });
});
test('a small move is still a tap', () => assert.equal(bucketGesture(3, -4), 'pending'));
test('a move up lifts the flower', () => assert.equal(bucketGesture(4, -14), 'lift'));
test('a sideways move scrolls the shelf', () => assert.equal(bucketGesture(10, -3), 'scroll'));
test('a diagonal that is more sideways than up scrolls', () => assert.equal(bucketGesture(15, -13), 'scroll'));
test('a move down scrolls (pulls the sheet), never lifts', () => assert.equal(bucketGesture(0, 20), 'scroll'));
test('only a release over the stage counts', () => {
  const r = { left: 0, top: 0, right: 375, bottom: 400 };
  assert.equal(dropTarget({ x: 180, y: 200 }, r), 'stage');
  assert.equal(dropTarget({ x: 180, y: 401 }, r), 'none');
  assert.equal(dropTarget({ x: -1, y: 200 }, r), 'none');
});

const FLIGHT = flightPlan({ x: 100, y: 700 }, { x: 200, y: 300 }, false);
test('the flight starts at the bucket and ends at the bouquet', () => {
  assert.equal(FLIGHT.ms, 450);
  assert.deepEqual(FLIGHT.at(0), { x: 100, y: 700, scale: 1, opacity: 1 });
  const end = FLIGHT.at(1);
  assert.equal(end.x, 200); assert.equal(end.y, 300); assert.equal(end.scale, .35); assert.equal(end.opacity, 0);
});
test('the flight arcs above both ends', () => assert.ok(Math.min(...[.3, .5, .7].map(t => FLIGHT.at(t).y)) < 300));
test('the flower stays opaque until late in the flight', () => assert.equal(FLIGHT.at(.6).opacity, 1));
test('reduced motion: no flight', () => assert.equal(flightPlan({ x: 0, y: 0 }, { x: 1, y: 1 }, true), null));
test('the landing point is the stage centre, 40% down', () =>
  assert.deepEqual(stageLanding({ left: 0, top: 100, width: 400, height: 500 }), { x: 200, y: 300 }));

test('the order button waits for flowers', () => assert.deepEqual(orderCta(true), {text:'Добавьте цветы', disabled:true}));
test('the order button names WhatsApp', () => assert.deepEqual(orderCta(false), {text:'Заказать в WhatsApp', disabled:false}));

test('a key on a bucket opens its count: minus, the menu key or Shift+Enter', () => {
  assert.equal(opensCount({key: '-'}), true);
  assert.equal(opensCount({key: 'ContextMenu'}), true);
  assert.equal(opensCount({key: 'Enter', shiftKey: true}), true);
  assert.equal(opensCount({key: 'Enter'}), false);
  assert.equal(opensCount({key: ' '}), false);
});

test('a paper or ribbon with a picture shows the picture, without one its colour swatch', () => {
  assert.equal(swatchHtml('assets/shelf/roll-kraft.webp', 'background:#C8A276'),
    '<img class="sw-art" src="assets/shelf/roll-kraft.webp" alt="" width="96" height="96" loading="lazy">');
  assert.equal(swatchHtml(undefined, 'background:#C8A276'), '<i style="background:#C8A276"></i>');
});
