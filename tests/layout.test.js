const test = require('node:test');
const assert = require('node:assert/strict');
const { packRadius, spiralRadii, bedSprigs, relaxHeads, visibleShare, nearHeads, relaxBounds, relaxOverlap, interleave, rimSpot } = require('../js/layout.js');

/* a florist's mixed dome: every kind spread evenly over it, one by one, not grouped and not all big ones in the centre */
/* where the spiral puts place i of n (unit disk), as js/app.js lays out a dome */
const GOLD = Math.PI * (3 - Math.sqrt(5));
const spiralAt = (i, n) => ({ x: Math.sqrt((i + .5) / n) * Math.cos(i * GOLD), y: Math.sqrt((i + .5) / n) * Math.sin(i * GOLD) });
/* how far a kind's heads lean to one side: their centre's distance from the dome's centre (0 all round, ~0.7 one side) */
function sideLean(kinds, order, kind) {
  const ps = order.map((idx, i) => (kinds[idx] === kind ? spiralAt(i, kinds.length) : null)).filter(Boolean);
  return Math.hypot(ps.reduce((a, p) => a + p.x, 0) / ps.length, ps.reduce((a, p) => a + p.y, 0) / ps.length);
}

test('interleave spreads every kind all round the dome, not along one arm of the spiral', () => {
  // these mixes piled a kind up on one side when it was only spaced evenly along the spiral (every 5th place is one arm)
  const mixes = [{ h: 5, rp: 6, ch: 4, rs: 4 }, { p: 5, r: 9 }, { h: 3, r: 10, c: 4 }, { a: 15, b: 5, c: 5, d: 3 }, { a: 4, b: 4, c: 4 }];
  for (const mix of mixes) for (const seed of [1, 2, 3]) {
    const kinds = Object.entries(mix).flatMap(([k, c]) => Array(c).fill(k));
    const order = interleave(kinds, seed);
    assert.deepEqual([...order].sort((a, b) => a - b), kinds.map((_, i) => i), 'every head once');
    for (const k of Object.keys(mix)) if (mix[k] >= 3) {
      assert.ok(sideLean(kinds, order, k) <= .35, JSON.stringify(mix) + ' ' + k + ' leans ' + sideLean(kinds, order, k).toFixed(2));
    }
  }
});

/* how far out the big heads sit against the small ones, in plan (lift taken off, squash undone): 1 = evenly mixed */
function bigOut(heads, out) {
  const plan = out.map((h, i) => ({ x: h.x, y: (h.y + (heads[i].lift || 0)) / FLAT, big: heads[i].r > 50 }));
  const cx = plan.reduce((a, h) => a + h.x, 0) / plan.length, cy = plan.reduce((a, h) => a + h.y, 0) / plan.length;
  const mean = list => list.reduce((a, h) => a + Math.hypot(h.x - cx, h.y - cy), 0) / list.length;
  return mean(plan.filter(h => h.big)) / mean(plan.filter(h => !h.big));
}

test('byArea: big heavy heads mixed into the spiral stay mixed, they neither sink into the centre nor drift to the rim', () => {
  // 115-wide hydrangeas (18 cm, weighed as 6.6 roses) mixed into 72-wide roses; one spiral varies a lot, so several
  const opts = { bounds: BOUNDS, gather: { x: 200, y: 190, squash: .62 } };
  const runs = [[20, 4], [12, 3], [30, 5]].flatMap(([n, every]) => [1, 3].map(seed => {
    const sizes = Array.from({ length: n }, (_, i) => (i % every === 1 ? 115 : 72));
    const heads = dome(sizes, seed).map(h => ({ ...h, aspect: FLAT, mass: h.r > 50 ? 18 ** 2 : 7 ** 2 }));
    return [bigOut(heads, relaxHeads(heads, opts)), bigOut(heads, relaxHeads(heads, { ...opts, byArea: true }))];
  }));
  const mean = k => runs.reduce((a, r) => a + r[k], 0) / runs.length;
  runs.forEach(([weight, area]) => assert.ok(area > weight, 'by area further out than by weight: ' + area + ' vs ' + weight));
  assert.ok(mean(1) - mean(0) >= .15, 'by weight they sank in (the bug): ' + mean(0).toFixed(2) + ' vs ' + mean(1).toFixed(2));
  assert.ok(mean(1) >= .9 && mean(1) <= 1.3, 'by area they stay spread over the dome: ' + mean(1).toFixed(2));
});

test('interleave is deterministic, keeps a one-kind bouquet in order and handles an empty one', () => {
  const kinds = ['a', 'b', 'b', 'c', 'a', 'b'];
  assert.deepEqual(interleave(kinds, 4), interleave(kinds, 4));
  assert.deepEqual(interleave(['r', 'r', 'r'], 2), [0, 1, 2]);
  assert.deepEqual(interleave([], 1), []);
});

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
  const out = relaxHeads(dome(Array(51).fill(86)), { bounds: relaxBounds(Array(51).fill(86)), overlap: relaxOverlap(Array(51).fill(86)) });
  assert.ok(worstVisible(out) >= .5, String(worstVisible(out)));
});

test('a small bud next to a big one is not swallowed: the overlap is measured on the smaller bud', () => {
  const out = relaxHeads([{ x: 200, y: 200, r: 17, mass: 1 }, { x: 210, y: 205, r: 48, mass: 144 }], { bounds: BOUNDS });
  assert.ok(visibleShare(out, 0) >= .7, String(visibleShare(out, 0)));
});

test('a big mixed bouquet (peonies, hydrangeas, roses, small flowers) shows at least half of every bud', () => {
  const sizes = Array.from({ length: 51 }, (_, i) => [86, 115, 96, 91, 46, 41][i % 6]);
  const out = relaxHeads(dome(sizes), { bounds: relaxBounds(sizes), overlap: relaxOverlap(sizes) });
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
  assert.ok(big.x0 < 10 && big.x1 > 390 && big.x1 - big.x0 < 500, JSON.stringify(big));   // a dome, not a wide fan
  assert.equal(big.y1, 345);   // never lower than the front of the wrap
});

test('a heavy 51-stem bouquet of peonies, hydrangeas and roses shows at least half of every bud', () => {
  const S = { rose: 86, peony: 96, hyd: 115, chrys: 91, tulip: 46, gyps: 34, euc: 67 };
  const sizes = [...Array(15).fill('rose'), ...Array(8).fill('peony'), ...Array(7).fill('hyd'), ...Array(7).fill('chrys'),
    ...Array(8).fill('tulip'), ...Array(3).fill('gyps'), ...Array(3).fill('euc')].map(k => S[k]);
  const out = relaxHeads(dome(sizes), { bounds: relaxBounds(sizes), overlap: relaxOverlap(sizes) });
  assert.ok(worstVisible(out) >= .5, String(worstVisible(out)));
});

test('a big bouquet settles into a dome whatever the spiral it starts from', () => {
  const S = { rose: 86, cream: 86, peony: 96, hyd: 115, chrys: 91, tulip: 46, gyps: 34, euc: 67 };
  const sizes = Object.entries({ rose: 8, cream: 7, peony: 8, hyd: 7, chrys: 7, tulip: 8, gyps: 3, euc: 3 })
    .flatMap(([k, n]) => Array(n).fill(S[k]));
  for (let seed = 1; seed <= 6; seed++) {
    const out = relaxHeads(dome(sizes, seed), { bounds: relaxBounds(sizes), overlap: relaxOverlap(sizes) });
    const xs = out.map(h => h.x);
    assert.ok(worstVisible(out) >= .45, 'seed ' + seed + ': ' + worstVisible(out));
    assert.ok(Math.max(...xs) - Math.min(...xs) <= 480, 'seed ' + seed + ' width');
  }
});

test('relaxOverlap: everyday bouquets keep the strict quarter, only a big dome lets buds overlap a little more', () => {
  assert.equal(relaxOverlap(Array(13).fill(86)), .25);
  assert.equal(relaxOverlap(Array(51).fill(86)), .3);
});

test('a heavy bouquet starting from the app\'s cramped spiral (biggest in the centre, greenery last, clamped) still settles', () => {
  const S = { rose: 86, cream: 86, peony: 96, hyd: 115, chrys: 91, tulip: 46, gyps: 34, euc: 67 };
  const kinds = Object.entries({ rose: 8, cream: 7, peony: 8, hyd: 7, chrys: 7, tulip: 8, gyps: 3, euc: 3 }).flatMap(([k, n]) => Array(n).fill(k));
  const filler = k => k === 'gyps' || k === 'euc';
  const order = [...kinds].sort((a, b) => (filler(a) - filler(b)) || S[b] - S[a]);
  const sizes = order.map(k => S[k]);
  const clampTo = (v, a, b) => Math.min(b, Math.max(a, v));
  const start = dome(sizes, 2).map(h => ({ ...h, x: clampTo(h.x, 30, 370), y: clampTo(h.y, 40, 330) }));
  const out = relaxHeads(start, { bounds: relaxBounds(sizes), overlap: relaxOverlap(sizes) });
  assert.ok(worstVisible(out) >= .45, String(worstVisible(out)));
});

test('a real heavy 51-stem bouquet that once got stuck (gypsophila under a rose) settles fully', () => {
  // [x, y, head width, head cm] taken from the stage after 120 rounds left buds overlapping
  const stuck = [[265,345,86,7],[-31,227,86,7],[229,-10,86,7],[336,345,86,7],[123,-10,86,7],[197,190,86,7],[-22,167,86,7],[163,345,86,7],[-30,59,86,7],[30,49,86,7],[295,-10,86,7],[-27,287,86,7],[-11,345,86,7],[353,7,86,7],[431,197,86,7],[54,345,96,12],[95,48,96,12],[401,342,96,12],[403,73,96,12],[227,293,96,12],[301,291,96,12],[255,48,96,12],[396,252,96,12],[86,125,115,18],[326,77,115,18],[127,280,115,18],[176,42,115,18],[262,225,115,18],[122,197,115,18],[167,122,115,18],[10,108,91,8],[372,187,91,8],[36,282,91,8],[309,151,91,8],[245,152,91,8],[431,134,91,8],[29,211,91,8],[229,99,46,4],[29,157,46,4],[76,242,46,4],[214,345,46,4],[111,345,46,4],[319,203,46,4],[431,296,46,4],[267,101,46,4],[47,249,34,1],[120,78,34,1],[183,185,34,1],[373,128,67,5],[336,242,67,5],[188,245,67,5]];
  const heads = stuck.map(([x, y, d, cm]) => ({ x, y, r: d / 2, mass: cm * cm })), sizes = heads.map(h => h.r * 2);
  const out = relaxHeads(heads, { bounds: relaxBounds(sizes), overlap: relaxOverlap(sizes) });
  assert.ok(worstVisible(out) >= .45, String(worstVisible(out)));
});

/* how many neighbours a head touches: closer than the allowed touch distance plus a tenth of its radius */
const touching = (heads, i, overlap = .25) => heads.filter((o, j) => j !== i
  && Math.hypot(o.x - heads[i].x, o.y - heads[i].y) <= o.r + heads[i].r - 2 * overlap * Math.min(o.r, heads[i].r) + heads[i].r * .1).length;
const looseRing = n => Array.from({ length: n }, (_, i) => ({ x: 200 + Math.cos(i * 2 * Math.PI / n) * 130, y: 200 + Math.sin(i * 2 * Math.PI / n) * 80, r: 43, mass: 49 }));

test('gather: loose buds of a small bouquet close up until each touches at least two neighbours', () => {
  for (const n of [4, 7, 11]) {
    const out = relaxHeads(looseRing(n), { bounds: BOUNDS, gather: { x: 200, y: 200 } });
    out.forEach((_, i) => assert.ok(touching(out, i) >= 2, n + ' buds, bud ' + i + ' touches ' + touching(out, i)));
    assert.ok(worstVisible(out) >= .5, String(worstVisible(out)));   // close, but still not on top of each other
  }
});

test('gather leaves fixed buds and greenery (pull: false) where they are', () => {
  const heads = [...looseRing(5), { x: 380, y: 200, r: 30, mass: 25, pull: false }, { x: 30, y: 200, r: 43, mass: 49, fixed: true }];
  const out = relaxHeads(heads, { bounds: BOUNDS, gather: { x: 200, y: 200 } });
  assert.deepEqual([out[5].x, out[5].y], [380, 200]);
  assert.deepEqual([out[6].x, out[6].y], [30, 200]);
});

test('without gather nothing pulls the buds together (drops only push neighbours away)', () => {
  const out = relaxHeads(looseRing(7), { bounds: BOUNDS });
  assert.deepEqual(out.map(h => [h.x, h.y]), looseRing(7).map(h => [Math.round(h.x), Math.round(h.y)]));
});

test('gather with a squash closes the buds into a dome wider than it is tall, as seen from the side', () => {
  const out = relaxHeads(looseRing(9), { bounds: BOUNDS, gather: { x: 200, y: 200, squash: .62 } });
  const span = k => Math.max(...out.map(h => h[k])) - Math.min(...out.map(h => h[k]));
  assert.ok(span('x') > span('y') * 1.2, span('x') + ' x ' + span('y'));
  assert.ok(worstVisible(out) >= .5);
});

/* seen from the side a bloom is a flat ellipse, about 0.6 as tall as it is wide: laid out as circles, the rows of a dome
   stood apart with a band of stems showing between them */
const FLAT = .6;
const ellipseGap = (a, b) => Math.hypot(b.x - a.x, (b.y - a.y) / FLAT) / (a.r + b.r);   // < 1: the ellipses overlap

test('aspect: a flat bud above another closes up to their visible height, not their width', () => {
  const pair = [{ x: 200, y: 140, r: 40, mass: 1, aspect: FLAT }, { x: 200, y: 260, r: 40, mass: 1, aspect: FLAT }];
  const out = relaxHeads(pair, { bounds: BOUNDS, gather: { x: 200, y: 200, squash: .62 } });
  const dy = Math.abs(out[1].y - out[0].y);
  assert.ok(dy <= 80 * FLAT + 1, 'no band between the rows: ' + dy);
  assert.ok(dy >= 80 * FLAT * .75 - 1, 'and not on top of each other: ' + dy);
});

test('aspect: side by side the buds keep their full width apart', () => {
  const out = relaxHeads([{ x: 200, y: 200, r: 40, mass: 1, aspect: FLAT }, { x: 201, y: 200, r: 40, mass: 1, aspect: FLAT }], { bounds: BOUNDS });
  assert.ok(Math.abs(out[1].x - out[0].x) >= 60 - 1);
});

test('lift: a bud raised in the dome is kept apart from the front bud by where it stands in plan, not where it shows', () => {
  // the back bud shows 30 higher only because it is lifted 36: in plan it stands on the front one (the top view overlapped)
  const out = relaxHeads([{ x: 200, y: 200, r: 40, mass: 1, aspect: FLAT, lift: 36 }, { x: 200, y: 230, r: 40, mass: 1, aspect: FLAT }],
    { bounds: BOUNDS });
  const planDy = Math.abs((out[1].y) - (out[0].y + 36)) / FLAT;
  assert.ok(planDy >= 80 * .75 - 1, 'apart in plan: ' + planDy);
});

test('visibleShare reads flat buds as ellipses: two touching rows are both fully visible', () => {
  const heads = [{ x: 0, y: 0, r: 40, aspect: FLAT }, { x: 0, y: 48, r: 40, aspect: FLAT }];
  assert.equal(visibleShare(heads, 0), 1);
});

test('a dome of flat buds has no gaps and no bud on top of another', () => {
  for (const n of [7, 11, 15, 25]) {
    const heads = dome(Array(n).fill(86)).map(h => ({ ...h, aspect: FLAT }));
    const out = relaxHeads(heads, { bounds: BOUNDS, gather: { x: 200, y: 190, squash: .62 } });
    const gaps = out.map((h, i) => out.filter((_, j) => j !== i).map(o => ellipseGap(h, o)));
    const touches = gaps.map(g => g.filter(v => v <= 1.02).length), mean = touches.reduce((a, b) => a + b, 0) / n;
    // laid out as circles these domes averaged 1.5 to 3 touching neighbours: rows stood apart
    assert.ok(mean >= 3.3, n + ' buds: closed up, each touches ' + mean.toFixed(2) + ' neighbours on average');
    assert.ok(Math.min(...touches) >= 2, n + ' buds: none left alone, ' + touches);
    const closest = Math.min(...gaps.flat());   // allowed overlap .25, whole-unit rounding takes a little more
    assert.ok(closest >= .72, n + ' buds: none sits on another, closest ' + closest.toFixed(2));
    assert.ok(worstVisible(out) >= .5, n + ' buds: ' + worstVisible(out));
  }
});

/* performance: adding a flower re-settles the whole dome. It always ran all 800 rounds (sub-pixel nudges never stopped,
   the drawn size shifting as buds moved) and measured each bud's size once per pair: ~200 ms per added flower */
test('relaxHeads stops once nothing visibly moves, measuring each bud once per round', () => {
  for (const n of [11, 49]) {
    const heads = dome(Array(n).fill(96)).map(h => ({ ...h, aspect: FLAT }));
    let calls = 0;
    const radius = (i, x) => { calls++; return heads[i].r * (1 - Math.min(1, Math.abs(x - 200) / 150) * .2); };
    const out = relaxHeads(heads, { bounds: BOUNDS, gather: { x: 200, y: 190, squash: .62 }, radius, byArea: true });
    const rounds = calls / n;
    assert.ok(rounds <= 400, n + ' buds: ' + rounds.toFixed(0) + ' rounds of measuring (800 rounds x every pair before)');
    // settling early leaves no bud on another (allowed overlap .25), measured at the size each is drawn
    const drawn = out.map((h, i) => ({ ...h, r: radius(i, h.x) }));
    const closest = Math.min(...drawn.flatMap((h, i) => drawn.slice(i + 1).map(o => ellipseGap(h, o))));
    assert.ok(closest >= .72, n + ' buds: closest ' + closest.toFixed(2));
  }
});

/* adding a flower to a bouquet already arranged: like a florist it goes in at the edge, where the dome has a dent and
   its own kind is scarce; re-arranging the whole dome for one flower sent half the buds flying across it */
const ringAt = (n, R, r, kind) => Array.from({ length: n }, (_, i) => {
  const a = i * 2 * Math.PI / n;
  return { x: 200 + Math.cos(a) * R, y: 200 + Math.sin(a) * R * .62, r, kind, lift: 0, aspect: .62 };
});
const centre = { x: 200, y: 200, squash: .62 };

test('rimSpot: a new bud goes in at the edge of the dome, not on top of the others', () => {
  const heads = [...ringAt(8, 80, 40, 'rose'), { x: 200, y: 200, r: 40, kind: 'rose', lift: 0, aspect: .62 }];
  const spot = rimSpot(heads, 40, 'rose', centre);
  const plan = Math.hypot(spot.x - 200, (spot.y - 200) / .62);
  assert.ok(plan >= 80, 'outside the inner ring: ' + plan.toFixed(0));
  assert.ok(plan <= 80 + 40 + 40, 'but tucked against the rim, not floating: ' + plan.toFixed(0));
});

test('rimSpot: it fills a dent in the dome first', () => {
  const ring = ringAt(12, 90, 30, 'rose').filter((_, i) => i !== 3);   // one bud missing at 90° (the front)
  const spot = rimSpot(ring, 30, 'rose', centre);
  const angle = Math.atan2((spot.y - 200) / .62, spot.x - 200) * 180 / Math.PI;
  assert.ok(Math.abs(angle - 90) <= 25, 'goes into the gap: ' + angle.toFixed(0));
});

test('rimSpot: it goes where its own kind is scarce, so kinds stay mixed', () => {
  const ring = ringAt(12, 90, 30, 'rose').map((h, i) => (i < 4 ? { ...h, kind: 'peony' } : h));   // peonies on the right
  const spot = rimSpot(ring, 30, 'peony', centre);
  assert.ok(spot.x < 200, 'a new peony goes to the left, away from the others: ' + spot.x.toFixed(0));
});

test('rimSpot: the first bud of an empty bouquet goes in the centre', () => {
  const spot = rimSpot([], 40, 'rose', centre);
  assert.deepEqual([Math.round(spot.x), Math.round(spot.y)], [200, 200]);
});

test('radius: buds drawn smaller where they stand (edge, depth) are laid out at that size, so no gap shows between them', () => {
  const pair = [{ x: 150, y: 200, r: 40, mass: 1 }, { x: 260, y: 200, r: 40, mass: 1 }];
  const shrink = (i, x) => 40 * (1 - Math.min(1, Math.abs(x - 200) / 150) * .2);   // like the side view's edge shrink
  const out = relaxHeads(pair, { bounds: BOUNDS, gather: { x: 200, y: 200 }, radius: shrink });
  const drawn = out.map((h, i) => shrink(i, h.x)), d = Math.hypot(out[0].x - out[1].x, out[0].y - out[1].y);
  assert.ok(d <= drawn[0] + drawn[1] - .5 * Math.min(...drawn) + 2, 'they touch as drawn: ' + d + ' vs ' + drawn);
});
