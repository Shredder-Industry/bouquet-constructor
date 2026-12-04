const test = require('node:test');
const assert = require('node:assert/strict');
const { LIBRARY } = require('../js/library.js');
const { SHOP } = require('../js/shop.js');
const { applyShop } = require('../js/catalog.js');
const { camVisibleShares, camFrontHalf, camFacing, camProject } = require('../js/camera.js');
const { createScene3d } = require('../js/scene3d.js');
const { domeHeadSize } = require('../js/dome.js');

const catalog = applyShop(LIBRARY, SHOP);
const scene3d = createScene3d({ ...catalog, library: LIBRARY });
const kinds = Object.keys(catalog.kinds);
const stems = n => Array.from({ length: n }, (_, i) => ({ id: i + 1, kind: kinds[i % kinds.length], rot: (i * 7) % 30, manual: false }));
/* a preset's stems, one per flower in its items */
const stemsOf = p => Object.entries(p.items).flatMap(([kind, n]) => Array.from({ length: n }, () => kind))
  .map((kind, i) => ({ id: i + 1, kind, rot: (i * 7) % 30, manual: false }));
const baseState = { gifts: {}, wrap: 'kraft', ribbon: 'sage', seed: 3, view: 'side' };
const isFiller = s => Boolean(catalog.kinds[s.kind].filler);

/* the visibility rule (stage 3 spec, "Плотный букет"): from above every flower head at least `top`; from the side there is no
   rule — the back row and the bottom hide, as in a real bouquet. Greenery does not count here (its own rule below) */
function assertVisibility(list, { top }) {
  const flowers = list.filter(s => !isFiller(s));
  const heads = flowers.map(s => ({ ...scene3d.toView(s, 'top', list), r: scene3d.headSize(s.kind) / 2, aspect: scene3d.drawnAspect(s, 'top') }));
  const shares = camVisibleShares(heads);
  flowers.forEach((s, i) => assert.ok(shares[i] >= top, `top: ${s.kind} #${s.id} seen ${shares[i]}, needs ${top}`));
}

test('createScene3d offers everything app.js uses from createScene', () => {
  for (const name of ['arrange', 'settle', 'render', 'headBoxes', 'toView', 'extents', 'headSize', 'drag', 'nudge', 'lean', 'fromLegacy'])
    assert.equal(typeof scene3d[name], 'function', name);
  for (const name of ['BIND', 'BOUNDS', 'GIFT_SLOTS']) assert.ok(scene3d[name], name);
});

test('arrange is repeatable and keeps hand-placed stems where they were', () => {
  const input = [...stems(10), { id: 99, kind: 'rose_red', rot: 0, manual: true, az: 100, tilt: 30 }];
  const a = scene3d.arrange(input, 5);
  assert.deepEqual(a, scene3d.arrange(input, 5));
  assert.deepEqual([a.at(-1).az, a.at(-1).tilt], [100, 30]);
  assert.ok(a.every(s => Number.isFinite(s.az) && Number.isFinite(s.tilt)));
  assert.ok(a.every(s => s.screen === undefined && s.x === undefined), 'screen places are not stored in the state');
});

/* the 51-stem mix of the stage 3 plan */
const MIX51 = Object.entries({ rose_red: 15, rose_white: 15, hydrangea_blue: 6, rose_spray: 10, peony_pink: 5 })
  .flatMap(([kind, n]) => Array.from({ length: n }, () => kind)).map((kind, i) => ({ id: i + 1, kind, rot: (i * 7) % 30, manual: false }));

for (const p of catalog.presets) {
  test(`preset "${p.name}": top: every flower head is at least 35% seen`, () => {
    assertVisibility(scene3d.arrange(stemsOf(p), 1), { top: .35 });
  });
}

test('51 stems: top: every flower head is at least 35% seen', () => {
  assertVisibility(scene3d.arrange(MIX51, 3), { top: .35 });
});

test('arranging 51 stems takes under 100 ms', () => {
  scene3d.arrange(stems(51), 4);   // warm up the JIT
  const t = process.hrtime.bigint();
  scene3d.arrange(stems(51), 3);
  assert.ok(Number(process.hrtime.bigint() - t) / 1e6 < 100);
});

test('one drag step with 25 stems settles in under 4 ms', () => {
  const s = scene3d.arrange(stems(25), 2), p = scene3d.toView(s[0], 'side', s);
  scene3d.drag(s, s[0].id, p.x + 4, p.y, 'side');   // warm up
  const t = process.hrtime.bigint();
  scene3d.drag(s, s[0].id, p.x + 8, p.y, 'side');
  assert.ok(Number(process.hrtime.bigint() - t) / 1e6 < 4);
});

test('drag marks the stem manual and moves it under the finger', () => {
  const s = scene3d.arrange(stems(7), 1), p = scene3d.toView(s[0], 'top', s);
  const out = scene3d.drag(s, s[0].id, p.x + 20, p.y, 'top'), moved = out.find(x => x.id === s[0].id);
  assert.equal(moved.manual, true);
  assert.ok(Math.abs(scene3d.toView(moved, 'top', out).x - (p.x + 20)) < 1.5);
});

test('nudge moves the stem a step on screen without settling the others', () => {
  const s = scene3d.arrange(stems(7), 1), p = scene3d.toView(s[0], 'top', s);
  const out = scene3d.nudge(s, s[0].id, 6, 0, 'top');
  assert.ok(Math.abs(scene3d.toView(out[0], 'top', out).x - (p.x + 6)) < 1.5);
  assert.equal(out[0].manual, true);
  assert.deepEqual(out.slice(1), s.slice(1));
});

test('a bud on the far side of the dome stays there when nudged or dragged in the side view', () => {
  const s = scene3d.arrange(stems(51), 3), back = s.filter(t => camFacing(t, 'side') < -.1);
  assert.ok(back.length > 0, 'the 51-stem dome has buds on its far side');
  const gap = (a, b) => Math.hypot(a.az - b.az, a.tilt - b.tilt);
  for (const t of back) {
    const still = scene3d.nudge(s, t.id, 0, 0, 'side').find(x => x.id === t.id);
    assert.ok(gap(still, t) < 1, `${t.kind} #${t.id} moved by a zero nudge: ${t.az},${t.tilt} → ${still.az},${still.tilt}`);
    const step = scene3d.nudge(s, t.id, 1, 0, 'side').find(x => x.id === t.id);
    assert.ok(camFacing(step, 'side') < 0, `${t.kind} #${t.id} jumped to the front`);
    const p = scene3d.toView(t, 'side', s), dragged = scene3d.drag(s, t.id, p.x + 1, p.y, 'side').find(x => x.id === t.id);
    assert.ok(camFacing(dragged, 'side') < 0, `${t.kind} #${t.id} dragged through to the front`);
  }
});

/* one flower in or out changes the bouquet as it stands (app.js uses insert/remove for the + and − buttons) */
/* buds the customer sees move: further than a quarter of their head from above. Angles are no measure since a flower in
   or out changes the dome's radius and every stem leans a little to keep its head in place (scene3d keptInPlan) */
const moved = (before, after) => before.filter(b => {
  const a = after.find(x => x.id === b.id);
  if (!a) return false;
  const p = scene3d.toView(b, 'top', before), q = scene3d.toView(a, 'top', after);
  return Math.hypot(p.x - q.x, p.y - q.y) > scene3d.headSize(b.kind) / 4;
});

test('insert puts a new flower (as app.js makes it, flat x/y) at the rim and leaves most of the dome as it was', () => {
  const s = scene3d.arrange(stems(15), 2), fresh = { id: 99, kind: 'rose_red', x: 200, y: 200, rot: 3, manual: false };
  const out = scene3d.insert(s, fresh), added = out.find(x => x.id === 99);
  assert.equal(out.length, 16);
  assert.ok(Number.isFinite(added.az) && Number.isFinite(added.tilt) && added.x === undefined);
  assert.ok(added.tilt >= Math.max(...s.map(x => x.tilt)) - 15, `at the rim: tilt ${added.tilt}`);
  assert.ok(moved(s, out).length <= 6, `${moved(s, out).length} buds moved`);
  assert.deepEqual(scene3d.insert([], fresh).map(x => x.id), [99]);
});

test('remove takes one flower out; only the buds around the gap move', () => {
  const s = scene3d.arrange(stems(15), 2), out = scene3d.remove(s, s[3].id);
  assert.equal(out.length, 14);
  assert.ok(!out.some(x => x.id === s[3].id));
  assert.ok(out.every(x => x.x === undefined && x.y === undefined && Number.isFinite(x.az) && Number.isFinite(x.tilt)), 'stems stay in 3D shape');
  assert.ok(moved(s, out).length <= 6, `${moved(s, out).length} buds moved`);
  assert.deepEqual(scene3d.remove([s[0]], s[0].id), []);
});

test('stems without az/tilt (old saves, v1 links) are converted, not drawn at the origin', () => {
  const out = scene3d.fromLegacy([{ id: 1, kind: 'rose_red', x: 260, y: 200, lift: 0, rot: 0, manual: true },
    ...stems(4).map(s => ({ ...s, id: s.id + 1, x: 200, y: 200 }))]);
  assert.ok(out.every(s => Number.isFinite(s.az) && Number.isFinite(s.tilt)));
  assert.equal(out[0].manual, true);
  assert.ok(scene3d.toView(out[0], 'side', out).x > 200, 'a bud right of centre stays on the right');
});

test('a bouquet already in 3D passes fromLegacy unchanged (the florist sees the customer layout, not a re-settled one)', () => {
  const s = scene3d.arrange(stems(15), 6);
  assert.deepEqual(scene3d.fromLegacy(s), s);
});

test('lean says which side of the binding a bud stands on', () => {
  assert.ok(scene3d.lean({ id: 1, kind: 'rose_red', az: 0, tilt: 40 }) > 0);
  assert.ok(scene3d.lean({ id: 1, kind: 'rose_red', az: 180, tilt: 40 }) < 0);
});

test('render draws one head per stem in both views', () => {
  const s = scene3d.arrange(stems(9), 4);
  for (const view of ['side', 'top']) {
    const { markup } = scene3d.render({ ...baseState, view, stems: s }, null);
    assert.equal((markup.match(/class="head"/g) || []).length, 9, view);
  }
});

test('3D heads are v2 sprites: side view mixes shots by angle, top view shows top shots for flowers', () => {
  const s = scene3d.arrange(stems(15), 2);
  const side = scene3d.render({ ...baseState, view: 'side', stems: s }, null).markup;
  assert.match(side, /assets\/flowers\/v2\/\w+_(side|q34)\.webp/);
  const top = scene3d.render({ ...baseState, view: 'top', stems: s }, null).markup;
  const flowerSrcs = [...top.matchAll(/flowers\/v2\/(\w+?)_(side|q34|top)\.webp/g)].filter(m => !catalog.kinds[m[1]].filler);
  assert.ok(flowerSrcs.length && flowerSrcs.every(m => m[2] === 'top'));
});

test('from above a 3D head covers exactly its model disc: its petals, not its box, are the model size', () => {
  const s = scene3d.arrange([{ id: 1, kind: 'rose_red', rot: 0 }], 1);
  const m = scene3d.render({ ...baseState, view: 'top', stems: s }, null).markup.match(/flowers\/v2\/\w+_top\.webp"[^>]*width="([\d.]+)"/);
  const v = catalog.kinds.rose_red.views.top;
  assert.ok(m && Math.abs(Number(m[1]) * v.w * Math.sqrt(v.fill) - scene3d.headSize('rose_red')) < .2, m && m[1]);
  const box = scene3d.headBoxes(s, 'top')[0];
  assert.ok(Math.abs(box.width - scene3d.headSize('rose_red')) < 1e-9);
});

test('a kind without v2 views falls back to the old drawing in 3D', () => {
  const kinds = { ...catalog.kinds, rose_red: { ...catalog.kinds.rose_red, views: undefined } };
  const sc = createScene3d({ ...catalog, kinds, library: LIBRARY }), s = sc.arrange([{ id: 1, kind: 'rose_red', rot: 0 }], 1);
  for (const view of ['side', 'top'])
    assert.doesNotMatch(sc.render({ ...baseState, view, stems: s }, null).markup, /flowers\/v2\//);
});

test('from the side visibility is measured in the shape of the shot drawn', () => {
  const s = scene3d.arrange([{ id: 1, kind: 'rose_red', rot: 0 }], 1)[0];
  const v = catalog.kinds.rose_red.views[scene3d.shotOf(s, 'side')];
  assert.ok(Math.abs(scene3d.drawnAspect(s, 'side') - v.h / v.w) < 1e-9);
  assert.equal(scene3d.drawnAspect(s, 'top'), 1);
});

test('a sprig of greenery is sized by its length, not by its narrow width', () => {
  const s = scene3d.arrange([{ id: 1, kind: 'rose_red', rot: 0 }, { id: 2, kind: 'eucalyptus', rot: 0 }], 1);
  const v = catalog.kinds.eucalyptus.views.side;
  const m = scene3d.render({ ...baseState, view: 'top', stems: s }, null).markup.match(/eucalyptus_side\.webp"[^>]*width="([\d.]+)"/);
  assert.ok(m && Number(m[1]) * Math.max(v.w, v.h) <= scene3d.headSize('eucalyptus') * 1.6 + .2, m && m[1]);
});

test('3D heads take their size from centimetres, a shop override included; the flat stage keeps its old sizes', () => {
  const { domeHeadSize } = require('../js/dome.js');
  for (const k of kinds) assert.equal(scene3d.headSize(k), domeHeadSize(catalog.kinds[k]), k);
  const shop = applyShop(LIBRARY, { ...SHOP, sizes: { sunflower: { head: 20 } } });
  assert.ok(createScene3d({ ...shop, library: LIBRARY }).headSize('sunflower') > scene3d.headSize('sunflower'));
  const { createScene } = require('../js/scene.js');
  assert.ok(Math.abs(createScene({ ...catalog, library: LIBRARY }).headSize('sunflower') - 37.4) < .01);
});

const { domeHead: headAt, domeRadius: radiusFor, domeDir, DOME_CAP } = require('../js/dome.js');
const radiusOf = list => radiusFor(list.filter(s => !isFiller(s)).map(s => scene3d.headSize(s.kind)));
for (const p of catalog.presets) test(`preset "${p.name}": the dome is round, not a flat cap`, () => {
  const s = scene3d.arrange(stemsOf(p), 1), flowers = s.filter(x => !isFiller(x)), R = radiusOf(s);
  const H = flowers.map(x => headAt(x, catalog.kinds[x.kind], R));
  const height = Math.max(...H.map(h => h.y)) - Math.min(...H.map(h => h.y));
  const width = 2 * Math.max(...H.map(h => Math.hypot(h.x, h.z)));
  assert.ok(height / width >= .15, `height/width ${(height / width).toFixed(2)}`);
  // the dome is a tall cap: a bouquet of 13 flowers or more reaches down its sides (a small one is gathered tighter)
  if (flowers.length >= 13) assert.ok(Math.max(...flowers.map(x => x.tilt)) >= 70, `max tilt ${Math.max(...flowers.map(x => x.tilt))}`);
});

test('toView and lean take the bouquet to know its dome; alone a stem still gets a finite place', () => {
  const s = scene3d.arrange(stems(9), 2);
  const p = scene3d.toView(s[0], 'side', s), q = scene3d.toView(s[0], 'side');
  assert.ok([p.x, p.y, q.x, q.y].every(Number.isFinite));
  assert.ok(Math.abs(scene3d.lean(s[0], s) - (p.x - 200)) < 1e-9);
});

test('a bouquet of one flower or of greenery only gets a dome, never NaN', () => {
  for (const list of [[{ id: 1, kind: 'rose_red', rot: 0 }], [{ id: 1, kind: 'eucalyptus', rot: 0 }, { id: 2, kind: 'lavender', rot: 0 }]]) {
    const s = scene3d.arrange(list, 1);
    assert.ok(s.every(x => Number.isFinite(x.az) && Number.isFinite(x.tilt)));
    assert.doesNotMatch(scene3d.render({ ...baseState, view: 'side', stems: s }, null).markup, /NaN/);
  }
});

/* from above, in plan: heads are columns (js/physics.js), so plan distances are what the customer sees as gaps */
function planHeads(list) {
  const R = radiusOf(list);
  return list.filter(s => !isFiller(s)).map(s => ({ ...headAt(s, catalog.kinds[s.kind], R), r: scene3d.headSize(s.kind) / 2, s }));
}
for (const p of catalog.presets) test(`preset "${p.name}": from above no flower stands apart, the centre is not empty`, () => {
  const H = planHeads(scene3d.arrange(stemsOf(p), 1));
  if (H.length < 2) return;
  for (const a of H) {
    const gap = Math.min(...H.filter(b => b !== a).map(b => Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r));
    assert.ok(gap <= .15 * a.r, `${a.s.kind} #${a.s.id}: ${gap.toFixed(1)} apart`);
  }
  const rMin = Math.min(...H.map(h => h.r));
  assert.ok(H.some(h => Math.hypot(h.x, h.z) < h.r + .5 * rMin), 'something covers the middle');
});

/* share of the bouquet's inner plan (80% of its reach) not covered by any flower's disc: paper showing between heads */
function openShare(list) {
  const H = planHeads(list), reach = Math.max(...H.map(h => Math.hypot(h.x, h.z))) * .8;
  let all = 0, open = 0;
  for (let x = -reach; x <= reach; x += 2) for (let z = -reach; z <= reach; z += 2) {
    if (Math.hypot(x, z) > reach) continue;
    all++;
    if (!H.some(h => Math.hypot(x - h.x, z - h.z) < h.r)) open++;
  }
  return open / all;
}
for (const p of catalog.presets) test(`preset "${p.name}": from above the heads close up, at most 2% of paper shows inside`, () => {
  const share = openShare(scene3d.arrange(stemsOf(p), 1));
  assert.ok(share <= .02, `${(share * 100).toFixed(1)}% open`);
});
test('51 stems: from above the heads close up, at most 2% of paper shows inside', () => {
  const share = openShare(scene3d.arrange(MIX51, 3));
  assert.ok(share <= .02, `${(share * 100).toFixed(1)}% open`);
});

/* greenery (paid for, in most presets) shows: each sprig at least 30% seen from above, and from the side on the front half of
   the dome (the back of a round bouquet hides, greenery as much as flowers), among all heads */
for (const p of catalog.presets.filter(q => Object.keys(q.items).some(k => catalog.kinds[k].filler))) {
  test(`preset "${p.name}": greenery sprigs are at least 30% seen in both views`, () => {
    const list = scene3d.arrange(stemsOf(p), 1);
    for (const view of ['top', 'side']) {
      const heads = list.map(s => ({ ...scene3d.toView(s, view, list), r: scene3d.headSize(s.kind) / 2, aspect: scene3d.drawnAspect(s, view) }));
      const shares = camVisibleShares(heads);
      list.forEach((s, i) => {
        if (!isFiller(s) || (view === 'side' && !camFrontHalf(s))) return;
        assert.ok(shares[i] >= .3, `${view}: ${s.kind} #${s.id} seen ${shares[i]}`);
      });
    }
  });
}

test('a v2 link with stems leaning up to 75° opens and settles', () => {
  const { encodeBouquet, decodeBouquet } = require('../js/share.js');
  const old = MIX51.slice(0, 15).map((s, i) => ({ ...s, az: (i * 47) % 360, tilt: 60 + i, manual: false }));
  const back = decodeBouquet(encodeBouquet({ ...baseState, nextId: 16, card: { on: false, text: '' }, stems: old }));
  const settled = scene3d.settle(scene3d.fromLegacy(back.stems));
  const count = l => l.reduce((m, s) => ({ ...m, [s.kind]: (m[s.kind] || 0) + 1 }), {});
  assert.deepEqual(count(settled), count(old));
  assert.ok(settled.every(s => Number.isFinite(s.az) && s.tilt <= 88));
});

/* the top edge on screen of each drawn sprite (the head's translate, its sprite's rotate and image box), by kind */
function spriteTops(markup) {
  const heads = [...markup.matchAll(/<g class="head" data-id="(\d+)" transform="translate\(([-\d.]+) ([-\d.]+)\)">[\s\S]*?rotate\(([-\d.]+)\)"><image href="[^"]*\/(\w+?)_(?:side|q34|top)\.webp" x="([-\d.]+)" y="([-\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)];
  return heads.map(m => {
    const [tx, ty, rot, , x, y, w, h] = [m[2], m[3], m[4], m[5], m[6], m[7], m[8], m[9]].map(Number), a = rot * Math.PI / 180;
    const ys = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([px, py]) => ty + px * Math.sin(a) + py * Math.cos(a));
    return { kind: m[5], top: Math.min(...ys) };
  });
}
const SPRIG_RISE = 30;   // scene units a spiky sprig may rise over the flowers' top (a daisy head is about 49)
for (const p of catalog.presets.filter(q => Object.keys(q.items).some(k => catalog.kinds[k].filler))) {
  test(`preset "${p.name}": greenery peeks out from under the flowers, never above the dome`, () => {
    const tops = spriteTops(scene3d.render({ ...baseState, view: 'side', stems: scene3d.arrange(stemsOf(p), 1) }, null).markup);
    const flowerTop = Math.min(...tops.filter(t => !catalog.kinds[t.kind].filler).map(t => t.top));
    const green = tops.filter(t => catalog.kinds[t.kind].filler);
    assert.ok(green.length, 'greenery drawn');
    /* lavender's spikes (a sprig wider than its head, cm.spray) stand a little over small flowers, as real ones do */
    const rise = g => (catalog.kinds[g.kind].cm && catalog.kinds[g.kind].cm.spray ? SPRIG_RISE : 0);
    for (const g of green) assert.ok(g.top >= flowerTop - rise(g), `${g.kind} top ${g.top.toFixed(0)} above the flowers' ${flowerTop.toFixed(0)}`);
  });
}

/* a bouquet built flower by flower with the + button (app.js insert), and one taken apart with − */
function builtUp(n) {
  let s = [];
  for (let i = 0; i < n; i++) s = scene3d.insert(s, { id: i + 1, kind: kinds.filter(k => !catalog.kinds[k].filler)[i % 6], x: 200, y: 200, rot: (i * 7) % 30, manual: false });
  return s;
}
test('built up with + to 20 flowers, the bouquet stays closed from above', () => {
  for (const n of [8, 12, 20]) {
    const share = openShare(builtUp(n));
    assert.ok(share <= .06, `${n} flowers: ${(share * 100).toFixed(1)}% open`);
  }
});
test('taken apart with − from 20 to 11 flowers, the bouquet stays closed from above', () => {
  let s = builtUp(20);
  for (let i = 0; i < 9; i++) s = scene3d.remove(s, s[(i * 5) % s.length].id);
  const share = openShare(s);
  assert.ok(share <= .06, `${(share * 100).toFixed(1)}% open`);
});

/* ---------- stage 3: the bouquet in a photo wrap ---------- */
const tender = catalog.presets.find(p => p.name === 'Нежный');
const wrapped = (over = {}) => ({ ...baseState, wrap: 'white', ribbon: 'sage', stems: scene3d.arrange(stemsOf(tender), 1), ...over });
const firstHead = (markup, ids) => Math.min(...ids.map(id => markup.indexOf(`<g class="head" data-id="${id}"`)).filter(i => i >= 0));
const idsOf = (stemList, filler) => stemList.filter(s => isFiller(s) === filler).map(s => s.id);
/* the opening drawn from the side, read off the lip clip: M x cy L … A rx ry */
function openingOf(markup) {
  const m = markup.match(/class="wrap-lip"[^>]*clip-path="url\(#([\w-]+)\)"/), clip = m && markup.match(new RegExp(`<clipPath id="${m[1]}"><path d="M[-\\d.]+ ([-\\d.]+)L[-\\d.]+ [-\\d.]+A([-\\d.]+) ([-\\d.]+)`));
  return clip && { cy: +clip[1], rx: +clip[2], ry: +clip[3] };
}

test('side: layers go back paper → flowers → lip → greenery at the front → bow', () => {
  const state = wrapped(), m = scene3d.render(state, null).markup, D = Math.PI / 180;
  const back = m.indexOf('class="wrap-back"'), lip = m.indexOf('class="wrap-lip"'), bow = m.indexOf('class="wrap-bow"');
  const frontGreens = state.stems.filter(s => isFiller(s) && Math.sin(s.tilt * D) * Math.sin(s.az * D) >= 0).map(s => s.id);
  const flower = firstHead(m, idsOf(state.stems, false)), green = firstHead(m, frontGreens);
  assert.ok(back >= 0 && back < flower && flower < lip && lip < green && green < bow, JSON.stringify({ back, flower, lip, green, bow }));
  assert.match(m, /assets\/wraps\/v2\/white_\w+_side\.webp/);
});

test('top: paper → greenery → flowers, no lip, no bow', () => {
  const state = wrapped({ view: 'top' }), m = scene3d.render(state, null).markup;
  const back = m.indexOf('class="wrap-back"');
  assert.ok(back >= 0 && back < firstHead(m, idsOf(state.stems, true)) && firstHead(m, idsOf(state.stems, true)) < firstHead(m, idsOf(state.stems, false)));
  assert.doesNotMatch(m, /wrap-lip|wrap-bow/);
  assert.match(m, /assets\/wraps\/v2\/white_\w+_top\.webp/);
});

test('wrap none in 3D draws the old stems and bow, no wrap photos', () => {
  const m = scene3d.render(wrapped({ wrap: 'none' }), null).markup;
  assert.doesNotMatch(m, /assets\/wraps\/v2\/|wrap-back|wrap-lip/);
  assert.match(m, /bow-knot/);
});

test('the flat stage never draws wrap photos', () => {
  const { createScene } = require('../js/scene.js');
  const flat = createScene({ ...catalog, library: LIBRARY });
  const m = flat.render({ ...baseState, wrap: 'white', stems: flat.arrange(stemsOf(tender), 1) }, null).markup;
  assert.doesNotMatch(m, /assets\/wraps\/v2\/|assets\/ribbons\/v2\//);
});

test('changing the ribbon swaps only the bow photo', () => {
  scene3d.render(wrapped(), null);   // the same wrap and size drawn before: no old photo fading out
  const a = scene3d.render(wrapped({ ribbon: 'sage' }), null).markup, b = scene3d.render(wrapped({ ribbon: 'wine' }), null).markup;
  assert.match(a, /assets\/ribbons\/v2\/sage\.webp/);
  assert.match(b, /assets\/ribbons\/v2\/wine\.webp/);
  // each bow photo has its own proportions and knot, so its box differs; everything else stays
  const noBow = m => m.replace(/<image class="wrap-bow"[^>]*>/g, '');
  assert.equal(noBow(a), noBow(b));
});

test('the frame box covers the paper and the heads', () => {
  const state = wrapped(), m = scene3d.render(state, null).markup;
  const r = m.match(/<rect class="wrap-box" x="([-\d.]+)" y="([-\d.]+)" width="([\d.]+)" height="([\d.]+)" fill="none"/);
  assert.ok(r, 'wrap-box drawn');
  const [x, y, w, h] = r.slice(1).map(Number), xs = state.stems.map(s => scene3d.toView(s, 'side', state.stems).x);
  assert.ok(x <= Math.min(...xs) && x + w >= Math.max(...xs) && h > 0 && Number.isFinite(y));
});

test('gifts stand by the paper, not in front of its middle', () => {
  const m = scene3d.render(wrapped({ gifts: { bear_small: 1 } }), null).markup;
  const o = openingOf(m), gift = m.match(/<g pointer-events="none"><g transform="translate\(([-\d.]+) /), centre = 200;
  assert.ok(o && gift, 'opening and gift found');
  assert.ok(Math.abs(+gift[1] - centre) > o.rx * .5, `gift at ${gift[1]}, opening half-width ${o.rx}`);
});

test('the cap rises above the back paper edge from the side', () => {
  const state = wrapped(), m = scene3d.render(state, null).markup, o = openingOf(m);
  const tops = state.stems.filter(s => !isFiller(s)).map(s => scene3d.toView(s, 'side', state.stems).y - scene3d.headSize(s.kind) / 2);
  assert.ok(Math.min(...tops) < o.cy - o.ry, `top of the cap ${Math.min(...tops).toFixed(0)}, back edge ${(o.cy - o.ry).toFixed(0)}`);
});

test('while a bud is dragged the paper keeps its size; after a size change the old photo fades out', () => {
  const scene = createScene3d({ ...catalog, library: LIBRARY });
  const big = { ...baseState, wrap: 'kraft', ribbon: 'jute', stems: scene.arrange(MIX51, 3) };
  const small = { ...big, stems: scene.arrange(stemsOf(tender), 1) };
  const size = m => m.match(/wraps\/v2\/kraft_(\w+?)_side\.webp/)[1];
  const first = size(scene.render(big, null).markup);
  assert.equal(size(scene.render(small, null, { dragging: true }).markup), first);
  const after = scene.render(small, null).markup;
  assert.notEqual(size(after), first);
  assert.match(after, /class="wrap-out"/);
});

test('side: greenery at the back of the dome is drawn by depth among the flowers, under the front edge; front sprigs over it', () => {
  const state = wrapped(), m = scene3d.render(state, null).markup, lip = m.indexOf('class="wrap-lip"');
  const at = s => m.indexOf(`<g class="head" data-id="${s.id}"`), D = Math.PI / 180;
  const front = s => Math.sin(s.tilt * D) * Math.sin(s.az * D) >= 0, depth = s => scene3d.toView(s, 'side', state.stems).z;
  const greens = state.stems.filter(isFiller), flowers = state.stems.filter(s => !isFiller(s));
  assert.ok(greens.some(s => !front(s)) && greens.some(front), 'the preset has sprigs at the back and at the front');
  for (const g of greens) {
    if (front(g)) { assert.ok(at(g) > lip, `front sprig #${g.id} over the front edge`); continue; }
    assert.ok(at(g) < lip, `back sprig #${g.id} under the front edge`);
    for (const f of flowers.filter(f => depth(f) > depth(g))) assert.ok(at(f) > at(g), `nearer flower #${f.id} drawn over back sprig #${g.id}`);
  }
});

/* the WebGL stage lays the bouquet out in a steeper dome: 68° instead of 88° */
const steep = createScene3d({ ...catalog, library: LIBRARY }, { tiltMax: 68 });
const maxTilt = (list, filler) => Math.max(...list.filter(s => isFiller(s) === filler).map(s => s.tilt));

for (const p of catalog.presets) {
  test(`tiltMax 68: preset "${p.name}" arranges with no flower leaning past 68°`, () => {
    const out = steep.arrange(stemsOf(p), 1);
    assert.ok(maxTilt(out, false) <= 68 + 1e-9, `flowers ${maxTilt(out, false)}`);
    if (out.some(isFiller)) assert.ok(maxTilt(out, true) <= 74 + 1e-9, `greenery ${maxTilt(out, true)}`);
  });
}

test('tiltMax 68: 51 stems — from above every flower head is at least 35% seen', () => {
  const list = steep.arrange(MIX51, 3);
  const heads = list.map(s => ({ ...steep.toView(s, 'top', list), r: steep.headSize(s.kind) / 2, aspect: steep.drawnAspect(s, 'top') }));
  const shares = camVisibleShares(heads);
  list.forEach((s, i) => { if (!isFiller(s)) assert.ok(shares[i] >= .35, `${s.kind} #${s.id} seen ${shares[i]}`); });
});

test('steepen keeps order and neighbours, only scales the lean', () => {
  const green = catalog.kinds.lavender ? 'lavender' : kinds.find(k => catalog.kinds[k].filler);
  const list = [{ id: 1, kind: 'rose_red', rot: 0, manual: true, az: 10, tilt: 0 }, { id: 2, kind: 'rose_white', rot: 3, manual: false, az: 120, tilt: 40 },
    { id: 3, kind: 'rose_red', rot: 5, manual: false, az: 200, tilt: 88 }, { id: 4, kind: green, rot: 0, manual: false, az: 300, tilt: 88 }];
  const out = steep.steepen(list);
  assert.deepEqual(out.map(s => s.tilt), [0, 30.9, 68, 68]);
  assert.deepEqual(out.map(({ tilt, ...rest }) => rest), list.map(({ tilt, ...rest }) => rest));
  const calm = list.map(s => (s.tilt > 60 ? { ...s, tilt: 60 } : s));
  assert.equal(steep.steepen(calm), calm);
});

test('a v2 link from ?engine=3d opens steeper, not re-arranged', () => {
  const old = scene3d.arrange(stems(25), 3);
  assert.ok(maxTilt(old, false) > 68, 'the old dome leans past 68°');
  assert.deepEqual(steep.fromLegacy(old), steep.steepen(old));
});

test('a v1 flat link opens in the 68° dome', () => {
  const flat = stems(15).map((s, i) => ({ ...s, x: 200 + (i % 5) * 25 - 50, y: 205 + Math.floor(i / 5) * 25 - 25, lift: 0 }));
  const out = steep.fromLegacy(flat);
  assert.ok(out.every(s => Number.isFinite(s.az) && Number.isFinite(s.tilt)));
  assert.ok(maxTilt(out, false) <= 68 + 1e-9);
});

/* one fixed case, not a rule: dragTo is settle(list, id), and its local settle (60 rounds, only near heads free) can leave small
   overlaps elsewhere (measured over 105 drags at 68°: 64 left some, median ~2.6 units, worst 32). Tracked for the WebGL drag check */
test('dragTo: a bud dropped into the 25-stem dome at seed 3 — capped at 68°, neighbours make room, no overlap past PHYS_PEN', () => {
  const s = steep.arrange(stems(25), 3), id = s[5].id;
  const out = steep.dragTo(s, id, 120, 80), bud = out.find(t => t.id === id);
  assert.deepEqual([bud.az, bud.tilt, bud.manual], [120, 68, true]);
  assert.ok(out.some((t, i) => t.id !== id && (t.az !== s[i].az || t.tilt !== s[i].tilt)), 'someone made room');
  const R = radiusFor(out.filter(t => !isFiller(t)).map(t => steep.headSize(t.kind)), DOME_CAP * 68 / 88);
  const flowers = out.filter(t => !isFiller(t)).map(t => ({ ...headAt(t, catalog.kinds[t.kind], R), r: steep.headSize(t.kind) / 2 }));
  for (let i = 0; i < flowers.length; i++) for (let j = i + 1; j < flowers.length; j++) {
    const a = flowers[i], b = flowers[j], gap = Math.hypot(a.x - b.x, a.z - b.z);
    assert.ok(gap >= a.r + b.r - 2 * .3 * Math.min(a.r, b.r) - 1, `#${i} and #${j} overlap, gap ${gap}`);
  }
});

test('without opts the scene is as before', () => {
  /* a snapshot of arrange(stems(25), 3) taken before tiltMax existed */
  const before = [[184.9, 36.9], [50.4, 8.7], [113.2, 34], [73.8, 30.8], [152.3, 18.1], [321.9, 88], [332, 30.2], [250.9, 25.6], [33.7, 28.9], [14.2, 41.5],
    [218.8, 73.6], [145.8, 40.3], [90.5, 59.7], [348.4, 88], [96, 88], [233.3, 88], [352.9, 66.4], [293.5, 55.8], [271.6, 80.3], [246.8, 88], [14.8, 88],
    [126.8, 87.9], [165.2, 88], [48.5, 88], [191.6, 71.7]];
  /* the snapshot is about the options, not the sizes: gypsophila keeps the size it had then (no cm.spray yet) */
  const { spray, ...gypCm } = catalog.kinds.gypsophila.cm;
  const then = { ...catalog, kinds: { ...catalog.kinds, gypsophila: { ...catalog.kinds.gypsophila, cm: gypCm } } };
  const out = createScene3d({ ...then, library: LIBRARY }).arrange(stems(25), 3);
  assert.deepEqual(out.map(s => [s.az, s.tilt]), before);
});

test(`layout3d gives the scene's own radius and head places`, () => {
  const list = steep.arrange(stems(25), 3), lay = steep.layout3d(list);
  const flowerSizes = list.filter(s => !isFiller(s)).map(s => steep.headSize(s.kind));
  assert.equal(lay.R, radiusFor(flowerSizes, DOME_CAP * 68 / 88));
  assert.equal(lay.heads.length, list.length);
  lay.heads.forEach((h, i) => {
    const s = list[i], kind = catalog.kinds[s.kind];
    assert.equal(h.id, s.id);
    assert.equal(h.kind, s.kind);
    assert.deepEqual(h.head, headAt(s, kind, lay.R));
    assert.deepEqual(h.dir, domeDir(s.az, s.tilt));
    assert.equal(h.size, steep.headSize(s.kind));
    assert.equal(h.filler, Boolean(kind.filler));
  });
  /* the same R is what toView projects with */
  const p = steep.toView(list[0], 'side', list), q = camProject(lay.heads[0].head, 'side');
  assert.ok(Math.abs(p.x - q.x) < 1e-9 && Math.abs(p.y - q.y) < 1e-9);
});

test('headPow reaches the layout: a hydrangea is drawn by its centimetres', () => {
  const s = createScene3d({ ...catalog, library: LIBRARY }, { tiltMax: 68, headPow: 1 });
  const { heads } = s.layout3d(s.arrange([{ id: 1, kind: 'hydrangea_blue', rot: 0, manual: false }], 1));
  assert.ok(Math.abs(heads[0].size - 86 * 18 / 7) < 1e-9);
});

test('without headPow the 3D layout keeps the softened sizes', () => {
  const s = createScene3d({ ...catalog, library: LIBRARY }, { tiltMax: 68 });
  const { heads } = s.layout3d(s.arrange(stemsOf(catalog.presets[0]), 1));
  heads.forEach(h => assert.equal(h.size, domeHeadSize(catalog.kinds[h.kind])));
});

test('steepen keeps greenery within tiltMax + 6', () => {
  const s = createScene3d({ ...catalog, library: LIBRARY }, { tiltMax: 68 });
  const out = s.steepen([{ id: 1, kind: 'rose_red', az: 0, tilt: 70, rot: 0, manual: false },
    { id: 2, kind: 'eucalyptus', az: 90, tilt: 88, rot: 0, manual: false }]);
  assert.ok(out.find(x => x.id === 2).tilt <= 74, `${out.find(x => x.id === 2).tilt}`);
});

test('spreadSettle: after ten drops on 51 roses no two heads sink past the physics allowance', () => {
  const s = createScene3d({ ...catalog, library: LIBRARY }, { tiltMax: 68, headPow: 1, spreadSettle: true });
  let seed = 7;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  let st = s.arrange(Array.from({ length: 51 }, (_, i) => ({ id: i + 1, kind: 'rose_red', rot: 0, manual: false })), 1);
  for (let k = 0; k < 10; k++) {
    const b = st[Math.floor(rnd() * st.length)];
    st = s.settle(s.dragTo(st, b.id, (b.az + 40 * (rnd() - .5) + 360) % 360, Math.max(0, Math.min(68, b.tilt + 20 * (rnd() - .5)))), b.id);
  }
  const H = s.layout3d(st).heads;
  let worst = 0;
  for (let i = 0; i < H.length; i++) for (let j = i + 1; j < H.length; j++) {
    const a = H[i], b = H[j], d = Math.hypot(a.head.x - b.head.x, a.head.y - b.head.y, a.head.z - b.head.z);
    worst = Math.max(worst, 1 - d / ((a.size + b.size) / 2));
  }
  assert.ok(worst <= .32, `worst overlap ${worst.toFixed(3)}`);
});
