const test = require('node:test');
const assert = require('node:assert/strict');
const { LIBRARY } = require('../js/library.js');
const { SHOP } = require('../js/shop.js');
const { applyShop } = require('../js/catalog.js');
const { createScene3d } = require('../js/scene3d.js');
const { WRAP_GEOM } = require('../js/wrap-geom.js');
const { stageSizeOf, STAGE_SIZE_CM_PER_UNIT } = require('../js/stage-size.js');

/* the WebGL stage's layout: js/app.js WEBGL_TILT_MAX, WEBGL_HEAD_POW */
const catalog = applyShop(LIBRARY, SHOP);
const { kinds } = catalog;
const scene = createScene3d({ ...catalog, library: LIBRARY }, { tiltMax: 68, headPow: 1 });
const stemsOf = list => list.map((kind, i) => ({ id: i + 1, kind, rot: 0, manual: false }));
const presetKinds = p => Object.entries(p.items).flatMap(([kind, n]) => Array.from({ length: n }, () => kind));
const layoutOf = list => scene.layout3d(scene.arrange(stemsOf(list), 1));
const preset = name => catalog.presets.find(p => p.name === name);

const tieOf = L => WRAP_GEOM.TIE_Y * L.R;
const tailShare = (L, sz) => (tieOf(L) - sz.footY) / (sz.topY - tieOf(L));

test("a daisy bouquet's tail is .6 of its height over the tie", () => {
  const L = layoutOf(Array.from({ length: 5 }, () => 'daisy'));
  assert.ok(Math.abs(tailShare(L, stageSizeOf(L, kinds, 0)) - .6) < 1e-9);
});

test("roses with one daisy take the daisy's .6", () => {
  const L = layoutOf([...Array.from({ length: 6 }, () => 'rose_red'), 'daisy']);
  assert.ok(Math.abs(tailShare(L, stageSizeOf(L, kinds, 0)) - .6) < 1e-9);
});

test('roses alone keep the long .85 tail', () => {
  const L = layoutOf(Array.from({ length: 6 }, () => 'rose_red'));
  assert.ok(Math.abs(tailShare(L, stageSizeOf(L, kinds, 0)) - .85) < 1e-9);
});

test("the pill's height is the drawn height", () => {
  const L = layoutOf(presetKinds(preset('Нежный'))), sz = stageSizeOf(L, kinds, 0);
  const drawn = (sz.topY - sz.footY) * STAGE_SIZE_CM_PER_UNIT;
  assert.ok(Math.abs(sz.heightCm - drawn) <= 2.5 + 1e-9, `${sz.heightCm} vs ${drawn}`);
});

test('a 51-stem bouquet is taller than a 5-stem one', () => {
  const many = stageSizeOf(layoutOf(Array.from({ length: 51 }, () => 'hydrangea_blue')), kinds, 0);
  const few = stageSizeOf(layoutOf(Array.from({ length: 5 }, () => 'hydrangea_blue')), kinds, 0);
  assert.ok(many.heightCm > few.heightCm, `${many.heightCm} vs ${few.heightCm}`);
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

test('no wrap: the diameter has no paper margin', () => {
  const L = layoutOf(presetKinds(preset('Нежный')));
  const bare = stageSizeOf(L, kinds, 0), wrapped = stageSizeOf(L, kinds, 5);
  assert.ok(Math.abs(bare.diameterExactCm - 2 * bare.reach * STAGE_SIZE_CM_PER_UNIT) < 1e-9);
  assert.ok(Math.abs(wrapped.diameterExactCm - bare.diameterExactCm - 10) < 1e-9);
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

const { stageSizeShot } = require('../js/stage-size.js');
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

/* review of feat/stage-wow: one rose framed to its own size, pinched in from above, put the camera inside its bloom
   (R 60, target y −20.2, top of the heads 102.8: the old floor 2R = 120 left the camera at 99.8) */
test('pinching in from above stops outside the top of the bloom, a near plane clear of it', () => {
  const { stageSizeMinDistance } = require('../js/stage-size.js');
  const R = 60, targetY = -20.2, topY = 102.8, near = R * .05;
  const d = stageSizeMinDistance(R, topY, targetY);
  assert.ok(targetY + d - near > topY, `camera at ${targetY + d}, near plane at ${targetY + d - near}, bloom top ${topY}`);
  assert.equal(stageSizeMinDistance(R, -50, 0), R * 2);   // a low bouquet keeps the old floor
  assert.equal(stageSizeMinDistance(R, null, 0), R * 2);  // no size yet
});

/* the bouquet is framed to its own size (docs/superpowers/specs/2026-12-07-stage-wow-design.md): real scale is gone */
test('real scale is gone: no camera multiplier for a small bouquet', () => {
  const sizes = require('../js/stage-size.js');
  assert.equal(sizes.stageSizeRealScale, undefined);
  assert.equal(sizes.STAGE_SIZE_REF_R, undefined);
});
