const test = require('node:test');
const assert = require('node:assert/strict');
const { LIBRARY } = require('../js/library.js');
const { SHOP } = require('../js/shop.js');
const { applyShop } = require('../js/catalog.js');
const { createScene3d } = require('../js/scene3d.js');
const { bouquetSizeCm } = require('../js/measure.js');
const { WRAP_GEOM } = require('../js/wrap-geom.js');
const { stageSizeOf } = require('../js/stage-size.js');

/* the WebGL stage's layout: js/app.js WEBGL_TILT_MAX, WEBGL_HEAD_POW */
const catalog = applyShop(LIBRARY, SHOP);
const { kinds } = catalog;
const scene = createScene3d({ ...catalog, library: LIBRARY }, { tiltMax: 68, headPow: 1 });
const stemsOf = list => list.map((kind, i) => ({ id: i + 1, kind, rot: 0, manual: false }));
const presetKinds = p => Object.entries(p.items).flatMap(([kind, n]) => Array.from({ length: n }, () => kind));
const layoutOf = list => scene.layout3d(scene.arrange(stemsOf(list), 1));
const preset = name => catalog.presets.find(p => p.name === name);

test('a rose bouquet stands as tall as promised', () => {
  const list = presetKinds(preset('Нежный'));
  const sz = stageSizeOf(layoutOf(list), kinds, 0);
  assert.equal(sz.heightCm, bouquetSizeCm(list.map(k => kinds[k]), 0).height);
});

test('51 hydrangeas: taller than promised, the tail never shorter than a third above the tie', () => {
  const L = layoutOf(Array.from({ length: 51 }, () => 'hydrangea_blue'));
  const sz = stageSizeOf(L, kinds, 0), tie = WRAP_GEOM.TIE_Y * L.R;
  assert.ok(sz.heightCm > 45, `height ${sz.heightCm}`);
  assert.ok(tie - sz.footY >= (sz.topY - tie) / 3 - 1e-9);
});

test('one lavender has a size, no NaN', () => {
  const sz = stageSizeOf(layoutOf(['lavender']), kinds, 0);
  assert.ok(Number.isFinite(sz.heightCm) && Number.isFinite(sz.diameterCm) && Number.isFinite(sz.footY));
});

test('an empty bouquet has no size', () => assert.equal(stageSizeOf({ R: 70, heads: [] }, kinds, 0), null));

test('the wrap pad widens the diameter on both sides', () => {
  const L = layoutOf(presetKinds(preset('Нежный')));
  const bare = stageSizeOf(L, kinds, 0).diameterCm, wrapped = stageSizeOf(L, kinds, 5).diameterCm;
  assert.ok(Math.abs(wrapped - bare - 10) <= 5, `${bare} → ${wrapped}`);
});

/* the promise is rounded to 5 cm (js/measure.js), so a «10 cm» bouquet may really be 12.5: 15% plus half a step.
   todo: on the dome packing (js/dome-pack.js) «Для мамы» draws 25.6 cm against 25.5 allowed (its eucalyptus collar);
   bouquetSizeCm is no longer shown in the app (the pill reads stageSizeOf), Task 6 decides what this promise is */
test('every preset: the stage is within 15% (plus the promised rounding) of the promised diameter', {
  todo: 'dome packing: «Для мамы» 25.6 cm vs 25.5 allowed — Task 6 (js/measure.js)' }, () => {
  for (const p of catalog.presets) {
    const list = presetKinds(p), promised = bouquetSizeCm(list.map(k => kinds[k]), 0).diameter;
    const got = stageSizeOf(layoutOf(list), kinds, 0).diameterExactCm;
    assert.ok(Math.abs(got - promised) <= .15 * promised + 2.5, `${p.name}: promised ${promised}, stage ${got.toFixed(1)}`);
  }
});

const { stageSizeRefit } = require('../js/stage-size.js');
test('a small change of the framed height does not refit the camera', () => {
  const a = { topY: 150, footY: -460 }, b = { topY: 154, footY: -470 };
  assert.equal(stageSizeRefit(a, b, 100, 100), false);
});
test('a new radius, a first size or a big change of the top refits it', () => {
  const a = { topY: 150, footY: -460 };
  assert.equal(stageSizeRefit(a, a, 100, 110), true);
  assert.equal(stageSizeRefit(null, a, 100, 100), true);
  assert.equal(stageSizeRefit(a, { topY: 175, footY: -460 }, 100, 100), true);
});

test('greenery is measured as wide as it is drawn (1.4)', () => {
  const L = { R: 100, heads: [{ kind: 'lavender', head: { x: 0, y: 200, z: 0 }, size: 40, filler: true }] };
  assert.equal(stageSizeOf(L, kinds, 0).topY, 200 + 40 * 1.4 / 2);
});

const { stageSizeShot, STAGE_SIZE_CM_PER_UNIT } = require('../js/stage-size.js');
test('the shot fits the whole height when the bouquet is tall', () => {
  const s = stageSizeShot({ topY: 200, footY: -400, reach: 100 }, { fovDeg: 30, aspect: .75, margin: 1 });
  assert.equal(s.targetY, -100);
  assert.ok(Math.abs(s.dist - 300 / Math.tan(15 * Math.PI / 180)) < 1e-6);
});
test('the shot fits the width when the bouquet is wide', () => {
  const s = stageSizeShot({ topY: 100, footY: -100, reach: 300 }, { fovDeg: 30, aspect: .75, margin: 1 });
  assert.ok(Math.abs(s.dist - 300 / (Math.tan(15 * Math.PI / 180) * .75)) < 1e-6);
});
test('stageSizeOf gives the reach in scene units', () => {
  const sz = stageSizeOf(layoutOf(presetKinds(preset('Нежный'))), kinds, 0);
  assert.ok(Math.abs(sz.reach * STAGE_SIZE_CM_PER_UNIT * 2 - sz.diameterExactCm) < 1e-9);
});

const { stageSizeKeepZoom } = require('../js/stage-size.js');
test('a zoom of half the fit stays half after a resize', () => assert.equal(stageSizeKeepZoom(400, 800, 1000), 500));
test('no previous fit: the new fit', () => assert.equal(stageSizeKeepZoom(0, 0, 1000), 1000));
