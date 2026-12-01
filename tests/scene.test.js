const test = require('node:test');
const assert = require('node:assert/strict');
const { LIBRARY } = require('../js/library.js');
const { SHOP } = require('../js/shop.js');
const { applyShop } = require('../js/catalog.js');
const { nearHeads, relaxOverlap } = require('../js/layout.js');
const { createScene } = require('../js/scene.js');

const catalog = applyShop(LIBRARY, SHOP);
const scene = createScene({ ...catalog, library: LIBRARY });
const kinds = Object.keys(catalog.kinds);
const stems = n => Array.from({ length: n }, (_, i) => ({ id: i + 1, kind: kinds[i % kinds.length], x: 200, y: 200, rot: (i * 7) % 30, manual: false }));
const isFiller = s => Boolean(catalog.kinds[s.kind].filler);

test('arrange keeps every stem and only moves the ones not placed by hand', () => {
  const input = [...stems(10), { id: 99, kind: 'rose_red', x: 61, y: 77, rot: 0, manual: true }];
  const out = scene.arrange(input, 5);
  assert.deepEqual(out.map(s => s.id), input.map(s => s.id));
  assert.deepEqual([out.at(-1).x, out.at(-1).y], [61, 77]);
  for (const s of out) {
    assert.ok(s.x >= scene.BOUNDS.x0 - 200 && s.x <= scene.BOUNDS.x1 + 200, `x ${s.x}`);
    assert.ok(Number.isInteger(s.x) && Number.isInteger(s.y), `whole units ${s.x}, ${s.y}`);
  }
});

test('arrange is repeatable for the same seed', () => {
  assert.deepEqual(scene.arrange(stems(15), 8), scene.arrange(stems(15), 8));
});

/* relaxHeads measures each bud at the size it is drawn where it stands (scene.drawnRadius), with depth read against the
   bouquet's height before it settled; flat blooms are ellipses (scene.bloomAspect: y stretched by 1 / the pair's average
   aspect) and a lifted bud is measured with its lift taken off. Measured here against the settled height, and rounded to
   whole units, two buds may come out a few per cent closer than the rule */
const SETTLE_SLACK = .95;
test('settle leaves no two flower heads overlapping after arranging 51 stems', () => {
  const out = scene.arrange(stems(51), 3);
  const sizes = out.map(s => scene.headSize(s.kind)), overlap = relaxOverlap(sizes);
  const radius = scene.drawnRadius(out, out.map(s => ({ r: scene.headSize(s.kind) / 2 })));
  for (let i = 0; i < out.length; i++) {
    for (let j = i + 1; j < out.length; j++) {
      if (isFiller(out[i]) || isFiller(out[j])) continue;
      const ri = radius(i, out[i].x, out[i].y), rj = radius(j, out[j].x, out[j].y);
      const k = (scene.bloomAspect(out[i].kind) + scene.bloomAspect(out[j].kind)) / 2;
      const d = Math.hypot(out[i].x - out[j].x, (out[j].y + (out[j].lift || 0) - out[i].y - (out[i].lift || 0)) / k);
      assert.ok(d >= (ri + rj - 2 * overlap * Math.min(ri, rj)) * SETTLE_SLACK, `stems ${out[i].id} and ${out[j].id}: ${d.toFixed(1)}`);
    }
  }
});

test('settle keeps hand-placed buds where they were put', () => {
  const input = [...stems(12), { id: 50, kind: 'rose_red', x: 200, y: 205, rot: 0, manual: true }];
  const out = scene.settle(input);
  assert.deepEqual([out.at(-1).x, out.at(-1).y], [200, 205]);
  assert.ok(out.slice(0, -1).some((s, i) => s.x !== input[i].x || s.y !== input[i].y), 'the others make room');
});

test('settle after a drop keeps the dropped bud and moves only its neighbours', () => {
  const settled = scene.arrange(stems(25), 4);
  const target = settled.find(s => !isFiller(s));
  const dropped = settled.map(s => s.id === target.id ? { ...s, x: s.x + 20, y: s.y + 10, manual: true } : s);
  const out = scene.settle(dropped, target.id);
  const idx = dropped.findIndex(s => s.id === target.id);
  const near = new Set(nearHeads(dropped.map(s => ({ x: s.x, y: s.y, r: scene.headSize(s.kind) / 2 })), idx));
  assert.deepEqual(out[idx], dropped[idx]);
  out.forEach((s, i) => { if (!near.has(i)) assert.deepEqual(s, dropped[i], `stem ${s.id} is not a neighbour`); });
});

/* adding or removing one flower must not re-arrange the whole dome: re-arranging sent ~15 of 49 buds flying 40+ units
   across it, every one of them gliding (and repainting the stage) for half a second */
const moves = (before, after) => after.filter(s => before.some(b => b.id === s.id)).map(s => {
  const b = before.find(o => o.id === s.id); return Math.hypot(s.x - b.x, s.y - b.y);
});

test('insert adds a flower at the edge; only its neighbours make room, none jumps across the dome', () => {
  const settled = scene.arrange(stems(40), 6);
  const added = { id: 500, kind: 'rose_red', x: 200, y: 200, rot: 0, manual: false };
  const out = scene.insert(settled, added);
  assert.equal(out.length, 41);
  assert.ok(out.some(s => s.id === 500));
  const d = moves(settled, out), all = moves(settled, scene.arrange([...settled, added], 6));
  assert.ok(d.filter(x => x >= 10).length <= 6, 'few buds move visibly: ' + d.filter(x => x >= 10).length);
  assert.ok(Math.max(...d) < 40, 'none jumps across: ' + Math.max(...d).toFixed(0));
  assert.ok(all.filter(x => x >= 10).length > 20, 'where re-arranging moved most of them');
  // the new bud is not tucked under its neighbours: they made room for it
  const sizes = out.map(s => scene.headSize(s.kind)), overlap = relaxOverlap(sizes);
  const radius = scene.drawnRadius(out, out.map(s => ({ r: scene.headSize(s.kind) / 2 })));
  const i = out.findIndex(s => s.id === 500);
  out.forEach((o, j) => {
    if (j === i || isFiller(o)) return;
    const ri = radius(i, out[i].x, out[i].y), rj = radius(j, o.x, o.y);
    const k = (scene.bloomAspect(out[i].kind) + scene.bloomAspect(o.kind)) / 2;
    const d = Math.hypot(out[i].x - o.x, (o.y + (o.lift || 0) - out[i].y - (out[i].lift || 0)) / k);
    assert.ok(d >= (ri + rj - 2 * overlap * Math.min(ri, rj)) * SETTLE_SLACK, `new bud on stem ${o.id}: ${d.toFixed(1)}`);
  });
});

test('insert into an empty bouquet places the first flower', () => {
  const out = scene.insert([], { id: 1, kind: 'rose_red', x: 0, y: 0, rot: 0, manual: false });
  assert.equal(out.length, 1);
  assert.ok(Number.isFinite(out[0].x) && Number.isFinite(out[0].y));
});

test('remove takes one flower out; its neighbours close the gap, the rest stay where they are', () => {
  const settled = scene.arrange(stems(40), 6);
  const gone = settled.find(s => !isFiller(s) && (s.lift || 0) > 10);   // one from inside the dome
  const out = scene.remove(settled, gone.id);
  assert.equal(out.length, 39);
  assert.ok(!out.some(s => s.id === gone.id));
  const d = moves(settled, out);
  assert.ok(d.filter(x => x >= 10).length <= 8, 'only the neighbours move visibly: ' + d.filter(x => x >= 10).length);
  assert.ok(d.some(x => x >= 5), 'and they do close in');
  assert.ok(Math.max(...d) < 40, 'none jumps across: ' + Math.max(...d).toFixed(0));
  assert.ok(out.every(s => !('near' in s)), 'no working marks left on the stems');
});

test('top view coordinates convert back to the side layout', () => {
  const s = { x: 180, y: 190, lift: 12 };
  const v = scene.toView(s, 'top');
  const back = scene.fromView(v.x, v.y, s, 'top');
  assert.ok(Math.abs(back.x - s.x) < 1e-9 && Math.abs(back.y - s.y) < 1e-9);
  assert.deepEqual(scene.toView(s, 'side'), { x: 180, y: 190 });
  assert.deepEqual(scene.fromView(180, 190, s, 'side'), { x: 180, y: 190 });
});

test('extents span the stems, an empty bouquet gets a default box', () => {
  assert.deepEqual(scene.extents([]), { minX: 140, maxX: 260, minY: 170, maxY: 250 });
  assert.deepEqual(scene.extents([{ x: 100, y: 50 }, { x: 300, y: 250 }]), { minX: 100, maxX: 300, minY: 50, maxY: 250 });
});

/* ---------- drawing ---------- */
const baseState = n => ({ stems: scene.arrange(stems(n), 3), gifts: {}, wrap: 'kraft', ribbon: 'sage', seed: 3, view: 'side' });
const headCount = markup => (markup.match(/class="head"/g) || []).length;

for (const view of ['side', 'top']) {
  test(`${view} view draws one head per stem, so the picture matches the order`, () => {
    for (const n of [0, 1, 5, 25, 51]) {
      const out = scene.render({ ...baseState(n), view }, null);
      assert.equal(headCount(out.markup), n, `${n} stems`);
    }
  });
}

test('render gives the full frame and the label of each view', () => {
  assert.deepEqual(scene.render(baseState(3), null).base, { w: 400, h: 510 });
  assert.deepEqual(scene.render({ ...baseState(3), view: 'top' }, null).base, { w: 400, h: scene.TOP_H });
  assert.equal(scene.render(baseState(3), null).label, 'Букет, вид сбоку');
  assert.equal(scene.render({ ...baseState(3), view: 'top' }, null).label, 'Букет, вид сверху');
});

test('the side view draws the bouquet\'s shadow on the table only when there are flowers', () => {
  assert.match(scene.render(baseState(5), null).markup, /class="ground"/);
  assert.doesNotMatch(scene.render(baseState(0), null).markup, /class="ground"/);
});

test('the selected bud gets the dashed ring', () => {
  for (const view of ['side', 'top']) {
    const state = { ...baseState(5), view };
    const rings = markup => (markup.match(/<circle[^>]*stroke-dasharray/g) || []).length;
    assert.equal(rings(scene.render(state, state.stems[2].id).markup), 1, view);
    assert.equal(rings(scene.render(state, null).markup), 0, view);
  }
});

test('a wrapped bouquet draws the bow below its binding', () => {
  assert.match(scene.render(baseState(5), null).markup, /class="bow"/);
});

test('the wrap is drawn unless the bouquet goes without one', () => {
  const withWrap = scene.render(baseState(5), null).markup;
  const bare = scene.render({ ...baseState(5), wrap: 'none' }, null).markup;
  assert.ok(withWrap.length > bare.length);
});

test('gifts appear next to the bouquet, with a badge for more than one', () => {
  const out = scene.render({ ...baseState(3), gifts: { bear_small: 2 } }, null).markup;
  assert.match(out, /×2/);
});

test('head boxes are centred on each head and bigger from above', () => {
  const state = baseState(4);
  const side = scene.headBoxes(state.stems, 'side'), top = scene.headBoxes(state.stems, 'top');
  assert.equal(side.length, 4);
  side.forEach((b, i) => {
    assert.ok(Math.abs(b.x + b.width / 2 - state.stems[i].x) < 1e-9);
    assert.ok(Math.abs(b.y + b.height / 2 - state.stems[i].y) < 1e-9);
    assert.ok(top[i].width > b.width);
  });
});

test('deeper buds are drawn smaller and darker, greenery is not', () => {
  const out = scene.render(baseState(15), null).markup;
  assert.match(out, /style="filter:brightness\(0\.9\d*\)"/);
});

test('open roses and peonies settle as flat ellipses, tulips as tall cups, greenery as round', () => {
  assert.equal(scene.bloomAspect('rose_red'), .62);
  assert.equal(scene.bloomAspect('peony_pink'), .62);
  assert.equal(scene.bloomAspect('tulip_yellow'), 1.2);
  assert.equal(scene.bloomAspect('eucalyptus'), 1);
});

test('a bare bouquet shows its stems shaded under the heads; a wrap hides them', () => {
  assert.match(scene.render({ ...baseState(5), wrap: 'none' }, null).markup, /filter="url\(#stemShade\)"/);
  assert.doesNotMatch(scene.render(baseState(5), null).markup, /filter="url\(#stemShade\)"/);
});

test('side-view gifts stand beside the bouquet sized to it; from above they take the corner slots', () => {
  const state = { ...baseState(11), gifts: { bear_small: 1 } };
  const side = scene.render(state, null).markup, top = scene.render({ ...state, view: 'top' }, null).markup;
  const slot = scene.GIFT_SLOTS.side[0], corner = scene.GIFT_SLOTS.top[0];
  assert.match(side, /id="stage-side-bear_small-/, 'ids scoped to the side stage');
  assert.doesNotMatch(side, new RegExp(`translate\\(${slot.x} ${slot.y}\\)`), 'not the fixed slot');
  assert.match(top, new RegExp(`<g transform="translate\\(${corner.x} ${corner.y}\\)"><g transform="scale\\(`));
});

test('a stem with screen coordinates is placed and ordered by them', () => {
  const s = [{ id: 1, kind: 'rose_red', x: 0, y: 0, rot: 0, screen: { side: { x: 150, y: 220, z: 5 }, top: { x: 120, y: 200, z: 1 } } },
             { id: 2, kind: 'rose_red', x: 0, y: 0, rot: 0, screen: { side: { x: 150, y: 210, z: -5 }, top: { x: 130, y: 200, z: 2 } } }];
  assert.deepEqual(scene.toView(s[0], 'top'), { x: 120, y: 200, z: 1 });
  const side = scene.render({ ...baseState(0), view: 'side', stems: s }, null).markup;
  assert.ok(side.indexOf('class="head" data-id="2"') < side.indexOf('class="head" data-id="1"'), 'the deeper stem is drawn first from the side');
  const top = scene.render({ ...baseState(0), view: 'top', stems: s }, null).markup;
  assert.ok(top.indexOf('class="head" data-id="1"') < top.indexOf('class="head" data-id="2"'), 'the lower stem is drawn first from above');
});

test('drag and nudge in the old scene clamp to BOUNDS and mark the stem manual', () => {
  const s = [{ id: 1, kind: 'rose_red', x: 200, y: 200, rot: 0, manual: false }];
  const d = scene.drag(s, 1, 5000, -5000, 'side')[0];
  assert.deepEqual([d.x, d.y, d.manual], [scene.BOUNDS.x1, scene.BOUNDS.y0, true]);
  assert.equal(scene.nudge(s, 1, 6, 0, 'side')[0].x, 206);
  assert.equal(scene.lean({ x: 230 }), 30);
});

test('the flat stage never draws v2 sprites', () => {
  for (const view of ['side', 'top'])
    assert.doesNotMatch(scene.render({ ...baseState(12), view }, null).markup, /flowers\/v2\//);
});
