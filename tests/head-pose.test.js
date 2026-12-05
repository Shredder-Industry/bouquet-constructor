const test = require('node:test');
const assert = require('node:assert/strict');
const { LIBRARY } = require('../js/library.js');
const { SHOP } = require('../js/shop.js');
const { applyShop } = require('../js/catalog.js');
const { createScene3d } = require('../js/scene3d.js');
const { BOUQUETS, stemsOf } = require('./bouquets.js');
const { HEAD_POSE_TILT, HEAD_POSE_SIZE, HEAD_POSE_SINK, headPoseTwist, headPoseScale, headPoseSink, headPoseApply } =
  require('../js/head-pose.js');

const catalog = applyShop(LIBRARY, SHOP);
const scene = createScene3d({ ...catalog, library: LIBRARY }, { tiltMax: 68 });
/* the unposed heads: the packing's own, which layout3d now poses itself */
const { domePackHeads, domePackRadius } = require('../js/dome-pack.js');
const { domeHeadSize } = require('../js/dome.js');
const sizeOfKind = k => domeHeadSize(k, 1), scaleOf = s => (catalog.kinds[s.kind].filler ? 1 : headPoseScale(s.id));
const heads0 = (items, seed) => {
  const list = scene.arrange(stemsOf(items), seed), R = domePackRadius(list, catalog.kinds, sizeOfKind, scaleOf);
  return domePackHeads(list, catalog.kinds, R, sizeOfKind, scaleOf);
};

const len = v => Math.hypot(v.x, v.y, v.z);
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const unit = v => { const l = len(v) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
const angleDeg = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(unit(a), unit(b))))) * 180 / Math.PI;
const polarDeg = p => angleDeg(p, { x: 0, y: 1, z: 0 });
const pairOf = (items, seed) => { const a = heads0(items, seed); return [a, headPoseApply(a, seed)]; };

test('same id, same twist / scale / sink; twists cover the full turn', () => {
  assert.equal(headPoseTwist(7), headPoseTwist(7));
  const t = Array.from({ length: 200 }, (_, i) => headPoseTwist(i + 1));
  assert.ok(Math.min(...t) < .3 && Math.max(...t) > 2 * Math.PI - .3);
  assert.ok(t.every(x => x >= 0 && x < 2 * Math.PI));
  for (let i = 1; i <= 200; i++) {
    assert.ok(Math.abs(headPoseScale(i) - 1) <= HEAD_POSE_SIZE + 1e-12);
    assert.ok(headPoseSink(i) >= 0 && headPoseSink(i) <= HEAD_POSE_SINK);
  }
});

test('lean is at most HEAD_POSE_TILT and zero at the top', () => {
  for (const seed of [1, 2, 3]) {
    const [a, b] = pairOf(BOUQUETS['51 микс'], seed);
    a.forEach((h0, i) => {
      const lean = angleDeg(h0.dir, b[i].dir);
      assert.ok(lean <= HEAD_POSE_TILT + 1e-6, `lean ${lean}`);
      if (polarDeg(h0.head) < 2) assert.ok(lean <= .3, `top lean ${lean}`);
    });
  }
});

/* touching flower pairs of 51 roses with their lean vectors (dir − dir0), seeds 1–3 */
function touchingLeans(seed, minLean) {
  const [a, b] = pairOf({ rose_red: 51 }, seed);
  const lean = b.map((h, i) => ({ deg: angleDeg(h.dir, a[i].dir), vec: sub(h.dir, a[i].dir) }));
  const pairs = [];
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
    if (a[i].filler || a[j].filler) continue;
    if (len(sub(a[i].head, a[j].head)) > 1.1 * (a[i].size + a[j].size) / 2) continue;
    if (lean[i].deg < minLean || lean[j].deg < minLean) continue;
    pairs.push(angleDeg(lean[i].vec, lean[j].vec));
  }
  return pairs;
}

test('neighbours agree: on average over seeds 1–3, ≥ 80 % of touching pairs (both leans ≥ 1°) lean within 60° of each other', () => {
  const shares = [1, 2, 3].map(seed => { const p = touchingLeans(seed, 1); assert.ok(p.length > 20); return p.filter(x => x <= 60).length / p.length; });
  const mean = shares.reduce((x, y) => x + y) / shares.length;
  assert.ok(mean >= .8, `mean ${mean}, per seed ${shares}`);
});

test('no neighbours turned away from each other: no touching pair with both leans ≥ 3° leans more than 120° apart', () => {
  for (const seed of [1, 2, 3]) {
    const p = touchingLeans(seed, 3);
    assert.ok(p.length > 10, `seed ${seed}: ${p.length} pairs`);
    assert.deepEqual(p.filter(x => x > 120), [], `seed ${seed}`);
  }
});

test('rim heads never face lower than they did: dir.y ≥ dir0.y · cos(TILT) − 1e-9', () => {
  for (const seed of [1, 2, 3]) {
    const [a, b] = pairOf(BOUQUETS['51 микс'], seed);
    a.forEach((h0, i) => {
      if (h0.filler) return;
      assert.ok(unit(b[i].dir).y >= unit(h0.dir).y * Math.cos(HEAD_POSE_TILT * Math.PI / 180) - 1e-9);
    });
  }
});

test('heads only sink inward: |head| ≤ |head0| and |head0| − |head| ≤ HEAD_POSE_SINK × size', () => {
  const [a, b] = pairOf(BOUQUETS['51 микс'], 2);
  a.forEach((h0, i) => {
    if (h0.filler) return;
    const d = len(h0.head) - len(b[i].head);
    assert.ok(d >= -1e-9 && d <= HEAD_POSE_SINK * h0.size + 1e-9, `sink ${d}`);
  });
});

test('greenery keeps head and dir; every head gets a twist', () => {
  const [a, b] = pairOf(BOUQUETS['51 микс'], 1);
  assert.ok(a.some(h => h.filler));
  a.forEach((h0, i) => {
    assert.ok(Number.isFinite(b[i].twist) && b[i].id === h0.id && b[i].size === h0.size);
    if (h0.filler) { assert.deepEqual(b[i].head, h0.head); assert.deepEqual(b[i].dir, h0.dir); }
  });
  assert.ok(a.every(h => h.twist === undefined), 'input is not mutated');
});

test('another seed, another lean field; the same seed, the same poses', () => {
  const a = heads0(BOUQUETS['51 микс'], 1);
  assert.deepEqual(headPoseApply(a, 1), headPoseApply(a, 1));
  const x = headPoseApply(a, 1), y = headPoseApply(a, 2);
  assert.ok(x.some((h, i) => angleDeg(h.dir, y[i].dir) > .5));
});

test('one flower: faces straight up, no NaN', () => {
  const heads = [{ id: 1, kind: 'rose_red', head: { x: 0, y: 100, z: 0 }, dir: { x: 0, y: 1, z: 0 }, size: 20, filler: false }];
  const [h] = headPoseApply(heads, 1);
  assert.ok([h.head.x, h.head.y, h.head.z, h.dir.x, h.dir.y, h.dir.z, h.twist].every(Number.isFinite));
  assert.ok(h.dir.y > .9999 && Math.abs(h.dir.x) < 1e-3 && Math.abs(h.dir.z) < 1e-3);
});
