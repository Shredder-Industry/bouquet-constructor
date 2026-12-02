const test = require('node:test');
const assert = require('node:assert/strict');
const { LIBRARY } = require('../js/library.js');
const { SHOP } = require('../js/shop.js');
const { applyShop } = require('../js/catalog.js');
const { createScene3d } = require('../js/scene3d.js');
const { wrapGeomPaper, wrapGeomStems, wrapGeomBow, wrapGeomPaperRadius, WRAP_GEOM } = require('../js/wrap-geom.js');

const catalog = applyShop(LIBRARY, SHOP);
const scene = createScene3d({ ...catalog, library: LIBRARY }, { tiltMax: 68 });
const kinds = Object.keys(catalog.kinds);
const stems = Array.from({ length: 25 }, (_, i) => ({ id: i + 1, kind: kinds[i % kinds.length], rot: (i * 7) % 30, manual: false }));
const { R, heads } = scene.layout3d(scene.arrange(stems, 3));
const paper = wrapGeomPaper(heads, R);
/* the highest paper vertex among those `keep(x, z)` accepts */
const maxY = (parts, keep) => Math.max(...parts.flatMap(p => {
  const ys = [];
  for (let i = 0; i < p.positions.length; i += 3) if (keep(p.positions[i], p.positions[i + 2])) ys.push(p.positions[i + 1]);
  return ys;
}));

test('every flower head is inside the paper cone', () => {
  const radiusAt = wrapGeomPaperRadius(heads, R);
  const inside = heads.filter(h => !h.filler && h.head.y > WRAP_GEOM.TIE_Y * R && h.head.y < radiusAt.topY);
  assert.ok(inside.length > 5, 'the bouquet has heads below the paper edge');
  for (const h of inside)
    assert.ok(radiusAt(h.head.y) >= Math.hypot(h.head.x, h.head.z) + h.size / 2, `${h.kind} #${h.id} sticks out of the paper`);
});

test('the edge is high at the back and low at the front', () => {
  /* the edge slopes smoothly round the cone, so just past the sides (z = 0) back and front are close: compare along the
     view axis, the strip within .1 R of x = 0 */
  const onAxis = x => Math.abs(x) < .1 * R;
  assert.ok(maxY(paper, (x, z) => onAxis(x) && z < 0) - maxY(paper, (x, z) => onAxis(x) && z > 0) >= .4 * R);
});

test('paper, stems and bow have no NaN and valid indices', () => {
  const stemParts = wrapGeomStems(heads, R);
  const bow = wrapGeomBow(R);
  assert.equal(stemParts.length, heads.length * 2);
  assert.equal(bow.length, 6);
  for (const part of [...paper, ...bow]) {
    assert.ok(part.positions.every(Number.isFinite));
    assert.ok(part.indices.length > 0 && part.indices.length % 3 === 0);
    assert.ok(part.indices.every(i => i < part.positions.length / 3));
  }
  for (const p of paper) assert.equal(p.uvs.length / 2, p.positions.length / 3);
  for (const s of stemParts) {
    assert.ok([...Object.values(s.from), ...Object.values(s.to), s.width].every(Number.isFinite));
  }
});

test('stems meet at the tie', () => {
  const parts = wrapGeomStems(heads, R);
  for (let i = 0; i < parts.length; i += 2)
    assert.ok(Math.abs(parts[i].to.y - WRAP_GEOM.TIE_Y * R) <= 1, `stem ${i / 2}`);
});
