const test = require('node:test');
const assert = require('node:assert/strict');
const { packRadius, spiralRadii, bedSprigs, relaxHeads, visibleShare, nearHeads, relaxBounds } = require('../js/layout.js');

test('packRadius grows with the total head area, not just the count', () => {
  const small = packRadius([34, 34, 34, 34, 34]);
  const big = packRadius([80, 80, 80, 80, 80]);
  assert.ok(big > small * 2, `${big} vs ${small}`);
  assert.ok(packRadius([72, 72, 72, 72, 72, 72, 72, 72, 72, 72, 72]) > packRadius([72, 72, 72]));
});

test('packRadius stays inside its limits', () => {
  assert.equal(packRadius([]), 30);
  assert.equal(packRadius(Array(200).fill(96)), 150);
});

test('spiralRadii puts the first heads in the centre and the last at the rim', () => {
  const r = spiralRadii([80, 72, 72, 38]);
  assert.equal(r.length, 4);
  assert.ok(r.every((v, i) => i === 0 || v > r[i - 1]), 'radii increase');
  assert.ok(r[0] > 0 && r.at(-1) <= 1);
});

test('bedSprigs is deterministic and spreads sprigs around the whole circle', () => {
  const a = bedSprigs(100, 3), b = bedSprigs(100, 3);
  assert.deepEqual(a, b);
  assert.ok(a.length >= 4 && a.length <= 9, `sparse bed, got ${a.length}`);
  const angles = a.map(s => s.angle).sort((x, y) => x - y);
  const widestGap = Math.max(...angles.map((v, i) => (angles[(i + 1) % angles.length] - v + 360) % 360));
  assert.ok(widestGap < 120, `no side left bare, widest gap ${widestGap}`);
});

/* a dome laid out the way js/app.js arranges it: spiral, squashed sideways view, centre lifted */
function dome(sizes, seed = 1) {
  const rx = packRadius(sizes), ry = rx * .62, radii = spiralRadii(sizes), golden = Math.PI * (3 - Math.sqrt(5));
  return sizes.map((d, i) => {
    const rad = radii[i], th = i * golden + seed, lift = Math.max(0, 1 - rad * rad) * 36;
    return { x: 200 + rad * Math.cos(th) * rx, y: 205 + rad * Math.sin(th) * ry - lift, r: d / 2, mass: d * d };
  });
}
// where heads may settle: wider than the base canvas, the stage frame zooms out for a big bouquet (js/frame.js)
const BOUNDS = { x0: -40, x1: 440, y0: -10, y1: 345 };
const worstVisible = heads => Math.min(...heads.map((_, i) => visibleShare(heads, i)));

test('visibleShare: a head alone is fully visible, one hidden under a bigger head in front is not', () => {
  assert.equal(visibleShare([{ x: 0, y: 0, r: 10 }], 0), 1);
  assert.ok(visibleShare([{ x: 0, y: 0, r: 10 }, { x: 0, y: 1, r: 20 }], 0) < .05);   // the larger y is drawn in front
  assert.equal(visibleShare([{ x: 0, y: 1, r: 20 }, { x: 0, y: 0, r: 10 }], 0), 1);   // the one in front is never covered
});

test('two heads on the same spot are pushed apart until they only overlap a little', () => {
  const out = relaxHeads([{ x: 200, y: 200, r: 30, mass: 1 }, { x: 200, y: 200, r: 30, mass: 1 }], { bounds: BOUNDS });
  assert.ok(Math.hypot(out[0].x - out[1].x, out[0].y - out[1].y) >= 60 * .75 - .5);
});

test('a fixed head (the one just dropped) stays put, its neighbour moves away', () => {
  const out = relaxHeads([{ x: 200, y: 200, r: 30, mass: 1, fixed: true }, { x: 205, y: 200, r: 30, mass: 1 }], { bounds: BOUNDS });
  assert.deepEqual([out[0].x, out[0].y], [200, 200]);
  assert.ok(out[1].x > 240);
});

test('a heavy head moves less than a light one', () => {
  const out = relaxHeads([{ x: 200, y: 200, r: 30, mass: 144 }, { x: 210, y: 200, r: 30, mass: 16 }], { bounds: BOUNDS });
  assert.ok(Math.abs(out[0].x - 200) < Math.abs(out[1].x - 210) / 3);
});

test('heads stay inside the bounds', () => {
  const out = relaxHeads([{ x: -35, y: 200, r: 30, mass: 1 }, { x: -35, y: 200, r: 30, mass: 1 }], { bounds: BOUNDS });
  assert.ok(out.every(h => h.x >= BOUNDS.x0 && h.x <= BOUNDS.x1 && h.y >= BOUNDS.y0 && h.y <= BOUNDS.y1));
});

test('relaxing is deterministic and leaves its input untouched', () => {
  const heads = dome(Array(11).fill(86)), before = JSON.stringify(heads);
  assert.deepEqual(relaxHeads(heads, { bounds: BOUNDS }), relaxHeads(heads, { bounds: BOUNDS }));
  assert.equal(JSON.stringify(heads), before);
});

test('no bud is hidden: in an everyday bouquet every head shows at least half of itself', () => {
  for (const sizes of [Array(11).fill(86), [115, 96, 96, 86, 86, 86, 86, 86, 46, 46, 41, 41, 67]]) {
    const heads = dome(sizes);
    assert.ok(worstVisible(heads) < .5, 'the plain spiral does hide some buds');
    assert.ok(worstVisible(relaxHeads(heads, { bounds: BOUNDS })) >= .5);
  }
});

test('even the largest bouquet (51 roses) shows at least half of every bud', () => {
  const out = relaxHeads(dome(Array(51).fill(86)), { bounds: relaxBounds(Array(51).fill(86)) });
  assert.ok(worstVisible(out) >= .5, String(worstVisible(out)));
});

test('a small bud next to a big one is not swallowed: the overlap is measured on the smaller bud', () => {
  const out = relaxHeads([{ x: 200, y: 200, r: 17, mass: 1 }, { x: 210, y: 205, r: 48, mass: 144 }], { bounds: BOUNDS });
  assert.ok(visibleShare(out, 0) >= .7, String(visibleShare(out, 0)));
});

test('a big mixed bouquet (peonies, hydrangeas, roses, small flowers) shows at least half of every bud', () => {
  const sizes = Array.from({ length: 51 }, (_, i) => [86, 115, 96, 91, 46, 41][i % 6]);
  const out = relaxHeads(dome(sizes), { bounds: relaxBounds(sizes) });
  assert.ok(worstVisible(out) >= .5, String(worstVisible(out)));
});

test('nearHeads: only the buds touching the dropped one make room, so a drop never shakes the whole bouquet', () => {
  const heads = [{ x: 0, y: 0, r: 40 }, { x: 70, y: 0, r: 40 }, { x: 300, y: 0, r: 40 }, { x: 0, y: 120, r: 40 }];
  assert.deepEqual(nearHeads(heads, 0), [0, 1, 3]);
});

test('a bud dropped into a full 51-stem bouquet moves only its neighbours, and not far', () => {
  const sizes = Array.from({ length: 51 }, (_, i) => [86, 115, 96, 91, 46, 41][i % 6]);
  const settled = relaxHeads(dome(sizes), { bounds: BOUNDS });
  const dropped = settled.map((h, i) => (i === 7 ? { ...h, x: settled[0].x, y: settled[0].y } : h));   // onto the centre bud
  const free = new Set(nearHeads(dropped, 7));
  const out = relaxHeads(dropped.map((h, i) => ({ ...h, fixed: i === 7 || !free.has(i) })), { bounds: BOUNDS });
  const shifts = out.map((h, i) => Math.hypot(h.x - dropped[i].x, h.y - dropped[i].y));
  assert.ok(shifts.filter(d => d > 0).length <= 12, String(shifts.filter(d => d > 0).length));
  assert.ok(Math.max(...shifts) < 120, String(Math.max(...shifts)));
});

test('relaxBounds: an everyday bouquet keeps the canvas dome, a big one gets room in proportion to its flowers', () => {
  assert.deepEqual(relaxBounds(Array(11).fill(86)), { x0: 10, x1: 390, y0: -10, y1: 345 });
  const big = relaxBounds(Array(51).fill(86));
  assert.ok(big.x0 < -100 && big.x1 > 500, JSON.stringify(big));
  assert.equal(big.y1, 345);   // never lower than the front of the wrap
});

test('a heavy 51-stem bouquet of peonies, hydrangeas and roses shows at least half of every bud', () => {
  const S = { rose: 86, peony: 96, hyd: 115, chrys: 91, tulip: 46, gyps: 34, euc: 67 };
  const sizes = [...Array(15).fill('rose'), ...Array(8).fill('peony'), ...Array(7).fill('hyd'), ...Array(7).fill('chrys'),
    ...Array(8).fill('tulip'), ...Array(3).fill('gyps'), ...Array(3).fill('euc')].map(k => S[k]);
  const out = relaxHeads(dome(sizes), { bounds: relaxBounds(sizes) });
  assert.ok(worstVisible(out) >= .5, String(worstVisible(out)));
});
