// The sheet paper (js/paper-sheets.js), on every ready bouquet: no greenery shows on the sheets' face, no sprig stands
// far over the flowers, from above no rim flower stands apart from the rest, and a bunch of greenery alone still builds.
const test = require('node:test');
const assert = require('node:assert');
const { stageFor, SHOP } = require('./helpers/spiral-stage');

const g = globalThis;
const EPS = 1e-6;
const SPRIG_OVER = .45;           // × R: the most a sprig may stand over the flowers' top (owner, 2026-12-07)
const RIM_FROM = .55;             // share of the farthest flower's distance off the axis where the rim starts
/* × R: the widest gap seen from above between a rim flower and its second nearest neighbour (a flower at the rim
   touches one on each side). Now at most .017 R (Детский); with the rim pushed out .15 of a head's size, as before
   the fix of 2026-12-07, .033 on Признание and .044 on Детский */
const APART = .025;
const PRESETS = SHOP.presets.map((_, i) => i);

const pointsOf = h => g.wrapGeomHeadPoints([h]);
const topY = hs => Math.max(...hs.flatMap(pointsOf).map(p => p.y));

test('no greenery point lies outside the outer sheets under their top', () => {
  for (const i of PRESETS) {
    const { seated, R } = stageFor(i);
    for (const s of seated.filter(h => h.filler)) for (const p of pointsOf(s)) {
      const a = Math.atan2(p.z, p.x);
      if (p.y >= g.paperSheetsGeom.topAt(seated, R, a)) continue;
      const r = Math.hypot(p.x, p.z), wall = g.paperSheetsGeom.wallAt(seated, R, p.y, a);
      assert.ok(r <= wall + EPS, `preset ${i} ${s.kind}: point ${(r / R).toFixed(3)} R out, wall ${(wall / R).toFixed(3)} R`);
    }
  }
});

test('no sprig stands more than .45 R over the flowers', () => {
  for (const i of PRESETS) {
    const { seated, R } = stageFor(i);
    const ceiling = topY(seated.filter(h => !h.filler)) + SPRIG_OVER * R + EPS;
    for (const s of seated.filter(h => h.filler)) assert.ok(topY([s]) <= ceiling, `preset ${i} ${s.kind}`);
  }
});

/* the gap seen from above between two blooms: the nearest pair of their points, horizontally */
function gapOf(a, b) {
  const pb = pointsOf(b);
  return Math.min(...pointsOf(a).map(p => Math.min(...pb.map(q => Math.hypot(p.x - q.x, p.z - q.z)))));
}

function widestRimGap(i) {
  const { seated, R } = stageFor(i);
  const flowers = seated.filter(h => !h.filler);
  const rim = Math.max(...flowers.map(h => Math.hypot(h.head.x, h.head.z)));
  const rims = flowers.filter(h => Math.hypot(h.head.x, h.head.z) >= RIM_FROM * rim);
  const secondNearest = h => flowers.filter(o => o !== h).map(o => gapOf(h, o)).sort((a, b) => a - b)[1] ?? 0;
  return Math.max(0, ...rims.map(secondNearest)) / R;
}

test('seen from above no rim rose stands apart', () => {
  for (const i of PRESETS) {
    const gap = widestRimGap(i);
    assert.ok(gap <= APART, `preset ${i}: a rim flower stands ${gap.toFixed(3)} R from its nearest neighbour`);
  }
});

/* seating runs on every frame of a bloom's drag (js/stage3d/stage.js): searched under the sheets' narrow cone first, a
   sprig the valleys then moved anyway took 700 ms on Нежный (the spiral alone: 5 ms) */
const SEAT_BUDGET_MS = 50;
test('seating the greenery stays within a frame budget', () => {
  for (const i of PRESETS) {
    const { heads, R } = stageFor(i);
    const runs = [0, 1, 2].map(() => {
      const fresh = heads.map(h => ({ ...h })), t = process.hrtime.bigint();
      g.wrapGeomSeatGreens(fresh, R);
      return Number(process.hrtime.bigint() - t) / 1e6;
    });
    assert.ok(Math.min(...runs) < SEAT_BUDGET_MS, `preset ${i}: ${Math.min(...runs).toFixed(0)} ms`);
  }
});

/* greenery alone stands at or under the tie: its stems' feet were thrown 10⁸ off the axis and the stem details hung */
const STEM_REACH = 2;   // × R: no stem point lies farther off the axis
for (const items of [{ eucalyptus: 5 }, { lavender: 9 }]) test(`a bunch of greenery only is built as without the sheets: ${Object.keys(items)[0]}`, () => {
  const { paper, segs, R } = stageFor({ items });
  assert.ok(Array.isArray(paper) && paper.length > 0);
  for (const sheet of paper) assert.ok(Array.from(sheet.positions).every(Number.isFinite));
  for (const s of segs) for (const p of [s.from, s.to]) assert.ok(Math.hypot(p.x, p.z) <= STEM_REACH * R, `stem ${s.stem} at ${(Math.hypot(p.x, p.z) / R).toFixed(1)} R`);
});

module.exports = { widestRimGap };
