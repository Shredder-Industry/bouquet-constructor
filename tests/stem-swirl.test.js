// The live stems (js/stem-swirl.js) on the spiral stage: the twist under the tie by the stem count, the stalks' own
// thickness and level cut, rose thorn stubs and eucalyptus nodes.
const test = require('node:test');
const assert = require('node:assert');
const { stageFor, SHOP } = require('./helpers/spiral-stage');

const g = globalThis;
const EPS = 1e-6;
const ROSE_STEM = 3.4;
const SPRIG_SHARE = .6;   // a stalk of greenery of no known kind, × a rose's
/* × a rose's stalk, the values the owner approved on 2026-12-07 */
const THICK = { rose: 1, peony: 1.2, sunflower: 1.75, tulip: 1.25, gerbera: 1.05, chrysanthemum: .85, carnation: .75,
  daisy: .6, lavender: .45, gypsophila: .6, eucalyptus: .7 };
const PRESETS = SHOP.presets.map((_, i) => i);

const byStem = segs => segs.reduce((m, s) => m.set(s.stem, [...(m.get(s.stem) || []), s]), new Map());

test('lean grows with the count, 8° at 5 stems to 22° at 51', () => {
  const lean = g.stemSwirlLeanDeg;
  assert.strictEqual(lean(5), 8);
  assert.strictEqual(lean(51), 22);
  assert.strictEqual(lean(201), 22);
  assert.strictEqual(lean(1), 8);
  assert.ok(Math.abs(lean(15) - 14.6) < .05, `15 stems: ${lean(15)}`);
  for (let n = 6; n <= 51; n++) assert.ok(lean(n) >= lean(n - 1), `${n} stems`);
});

test('every stem leans the same way round the bunch', () => {
  for (const i of PRESETS) {
    const { segs } = stageFor(i);
    byStem(segs).forEach((list, stem) => {
      const low = list.filter(s => s.low), at = low[0].from, toe = low[low.length - 1].to;
      assert.ok(at.x * toe.z - at.z * toe.x > 0, `preset ${i} stem ${stem}`);
    });
  }
});

test('every foot is cut at one height', () => {
  for (const i of PRESETS) {
    const { segs, R } = stageFor(i);
    for (const s of segs.filter(x => x.foot)) assert.ok(Math.abs(s.to.y - g.WRAP_GEOM_STEM_BOTTOM * R) < EPS, `preset ${i} stem ${s.stem}`);
  }
});

test('each kind has its own thickness', () => {
  for (const i of PRESETS) {
    const { segs } = stageFor(i);
    for (const s of segs.filter(x => x.type in THICK)) assert.ok(Math.abs(s.width - ROSE_STEM * THICK[s.type]) < EPS, `preset ${i} ${s.type}`);
  }
});

test('an unknown kind gets a flower or a sprig stalk', () => {
  const { seated, R } = stageFor(0);
  const unknown = seated.map(h => ({ ...h, kind: 'mystery_blue', type: undefined }));
  const segs = g.wrapGeomStems(unknown, R, g.WRAP_GEOM_STEM_BOTTOM * R);
  for (const s of segs) {
    const want = unknown[s.stem].filler ? ROSE_STEM * SPRIG_SHARE : ROSE_STEM;
    assert.ok(Math.abs(s.width - want) < EPS, `stem ${s.stem}: ${s.width}`);
  }
});

test('thorns only on roses, nodes only on eucalyptus, all under the tie', () => {
  for (const i of PRESETS) {
    const { segs, R } = stageFor(i);
    const parts = g.stemDetailParts(segs, R);
    for (const p of parts) {
      assert.strictEqual(p.type, p.part === 'thorn' ? 'rose' : 'eucalyptus', `preset ${i} ${p.part}`);
      assert.ok(p.at.y < g.WRAP_GEOM.TIE_Y * R, `preset ${i} ${p.part} over the tie`);
    }
    byStem(segs).forEach((list, stem) => {
      if (list[0].type !== 'rose') return;
      const n = parts.filter(p => p.stem === stem && p.part === 'thorn').length;
      assert.ok(n >= 3 && n <= 5, `preset ${i} rose ${stem}: ${n} thorns`);
    });
  }
});

test('one stem and 201 stems build without NaN', () => {
  for (const n of [1, 201]) {
    const { segs, mesh } = stageFor({ items: { rose_red: n } });
    for (const s of segs) assert.ok([s.from, s.to].every(p => [p.x, p.y, p.z].every(Number.isFinite)), `${n} stems`);
    for (const m of mesh) assert.ok(Array.from(m.positions).every(Number.isFinite), `${n} stems: mesh`);
  }
});
