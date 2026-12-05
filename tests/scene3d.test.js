const test = require('node:test');
const assert = require('node:assert/strict');
const { LIBRARY } = require('../js/library.js');
const { SHOP } = require('../js/shop.js');
const { applyShop } = require('../js/catalog.js');
const { camFacing } = require('../js/camera.js');
const { createScene3d } = require('../js/scene3d.js');
const { domeHeadSize } = require('../js/dome.js');
const { DOME_PACK_CAP } = require('../js/dome-pack.js');
const { headPoseApply, headPoseScale } = require('../js/head-pose.js');
const { domePackPetals } = require('../js/dome-pack.js');

const catalog = applyShop(LIBRARY, SHOP);
const scene3d = createScene3d({ ...catalog, library: LIBRARY });
const kinds = Object.keys(catalog.kinds);
const stems = n => Array.from({ length: n }, (_, i) => ({ id: i + 1, kind: kinds[i % kinds.length], rot: (i * 7) % 30, manual: false }));
/* a preset's stems, one per flower in its items */
const stemsOf = p => Object.entries(p.items).flatMap(([kind, n]) => Array.from({ length: n }, () => kind))
  .map((kind, i) => ({ id: i + 1, kind, rot: (i * 7) % 30, manual: false }));
const baseState = { gifts: {}, wrap: 'kraft', ribbon: 'sage', seed: 3, view: 'side' };
const isFiller = s => Boolean(catalog.kinds[s.kind].filler);

test('createScene3d offers everything app.js uses from createScene', () => {
  for (const name of ['arrange', 'insert', 'remove', 'dropSwap', 'dragTo', 'layout3d', 'render', 'headBoxes', 'toView', 'extents', 'headSize', 'drag', 'nudge', 'lean'])
    assert.equal(typeof scene3d[name], 'function', name);
  for (const name of ['BIND', 'BOUNDS', 'GIFT_SLOTS']) assert.ok(scene3d[name], name);
});

/* the 51-stem mix of the stage 3 plan */
const MIX51 = Object.entries({ rose_red: 15, rose_white: 15, hydrangea_blue: 6, rose_spray: 10, peony_pink: 5 })
  .flatMap(([kind, n]) => Array.from({ length: n }, () => kind)).map((kind, i) => ({ id: i + 1, kind, rot: (i * 7) % 30, manual: false }));

test('arranging 51 stems takes under 100 ms', () => {
  scene3d.arrange(stems(51), 4);   // warm up the JIT
  const t = process.hrtime.bigint();
  scene3d.arrange(stems(51), 3);
  assert.ok(Number(process.hrtime.bigint() - t) / 1e6 < 100);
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
  /* the WebGL packing's cap is near flat (js/dome-pack.js DOME_PACK_CAP 30°): from the raised side camera no bud faces
     away, so there is no far side to keep; the rule is checked wherever one does */
  const s = scene3d.arrange(stems(51), 3), back = s.filter(t => camFacing(t, 'side') < 0);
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

const { domeHead: headAt, domeRadius: radiusFor } = require('../js/dome.js');
const radiusOf = list => radiusFor(list.filter(s => !isFiller(s)).map(s => scene3d.headSize(s.kind)));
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

/* CLEANUP PR: the two openShare tests below measure the old SVG dome (radiusOf/headAt, the default tiltMax and head sizes),
   not the dome the WebGL stage draws; the stage's own check is 'the stage from above' further down. Remove with physics.js.
   share of the bouquet's inner plan (80% of its reach) not covered by any flower's disc: paper showing between heads */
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

/* the stage from above: the dome the WebGL stage draws (heads by their centimetres), its heads as discs of their petals
   (size / 2 × domePackPetals). The heads only touch (js/dome-pack.js KISS: they cut through each other before, the user
   2026-12-05), so round heads leave small gaps between three of them (.15 of a head when packed perfectly); no gap inside
   the rim ring may be wider than STAGE_HOLE_MAX of a head */
const stage3d = createScene3d({ ...catalog, library: LIBRARY }, { tiltMax: DOME_PACK_CAP, headPow: 1 });
const STAGE_HOLE_MAX = .6, STAGE_HOLE_STEP = .5;   // × a head's petal diameter; the grid's step, scene units
function stageHole(list) {
  const H = stage3d.layout3d(list).heads.filter(h => !h.filler)
    .map(h => ({ x: h.head.x, z: h.head.z, r: h.size / 2 * domePackPetals(h.kind) }));
  if (H.length < 3) return 0;
  const r = H.reduce((sum, h) => sum + h.r, 0) / H.length, inner = Math.max(...H.map(h => Math.hypot(h.x, h.z))) - r;
  let widest = 0;
  for (let x = -inner; x <= inner; x += STAGE_HOLE_STEP) for (let z = -inner; z <= inner; z += STAGE_HOLE_STEP) {
    if (Math.hypot(x, z) > inner) continue;
    widest = Math.max(widest, Math.min(...H.map(h => Math.hypot(x - h.x, z - h.z) - h.r)));
  }
  return widest / r;   // the empty disc's diameter over a head's
}
for (const p of catalog.presets) test(`preset "${p.name}" on the stage: from above no gap inside wider than ${STAGE_HOLE_MAX} of a head, seeds 1–3`, () => {
  const wide = [1, 2, 3].map(seed => ({ seed, hole: stageHole(stage3d.arrange(stemsOf(p), seed)) }))
    .filter(({ hole }) => hole > STAGE_HOLE_MAX);
  assert.deepEqual(wide.map(({ seed, hole }) => `seed ${seed}: ${hole.toFixed(2)}`), []);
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

test('headPow reaches the layout: a hydrangea is drawn by its centimetres', () => {
  const s = createScene3d({ ...catalog, library: LIBRARY }, { tiltMax: 68, headPow: 1 });
  const { heads } = s.layout3d(s.arrange([{ id: 1, kind: 'hydrangea_blue', rot: 0, manual: false }], 1));
  assert.ok(Math.abs(heads[0].size - 86 * 18 / 7 * headPoseScale(1)) < 1e-9);
});

test('without headPow the 3D layout keeps the softened sizes', () => {
  const s = createScene3d({ ...catalog, library: LIBRARY }, { tiltMax: 68 });
  const { heads } = s.layout3d(s.arrange(stemsOf(catalog.presets[0]), 1));
  /* the flowers: greenery may be shortened where it is seated in the paper (js/wrap-geom.js wrapGeomSeatGreens) */
  heads.filter(h => !h.filler).forEach(h => assert.ok(Math.abs(h.size - domeHeadSize(catalog.kinds[h.kind]) * headPoseScale(h.id)) < 1e-9));
});

/* ---------- the WebGL stage on the dome packing (js/dome-pack.js): a dropped bud swaps places ---------- */
const { domePack, domePackHeads, domePackRadius } = require('../js/dome-pack.js');
const stage = createScene3d({ ...catalog, library: LIBRARY }, { tiltMax: 68, headPow: 1 });
const packSize = k => domeHeadSize(k, 1);
const RAD = Math.PI / 180;
const dirOf = s => ({ x: Math.sin(s.tilt * RAD) * Math.cos(s.az * RAD), y: Math.cos(s.tilt * RAD), z: Math.sin(s.tilt * RAD) * Math.sin(s.az * RAD) });
/* degrees between two stems' directions */
const apart = (a, b) => { const p = dirOf(a), q = dirOf(b); return Math.acos(Math.max(-1, Math.min(1, p.x * q.x + p.y * q.y + p.z * q.z))) / RAD; };
const byId = (list, id) => list.find(s => s.id === id);
const classic = () => stage.arrange(stemsOf(catalog.presets.find(p => p.name === 'Классика')), 1);
/* the bud of the class nearest to a place, the dragged one aside */
const nearestOf = (list, at, filler, skip) => list.filter(s => isFiller(s) === filler && s.id !== skip)
  .reduce((best, s) => (!best || apart(s, at) < apart(best, at) ? s : best), null);

test('dropSwap puts the dropped rose where the nearest rose was and that rose where the dropped one came from', () => {
  const s = classic(), roses = s.filter(x => !isFiller(x));
  const a = roses[0], b = roses.reduce((far, r) => (apart(r, a) > apart(far, a) ? r : far), roses[1]);
  const from = { az: a.az, tilt: a.tilt, manual: a.manual };
  const dragged = stage.dragTo(s, a.id, b.az, b.tilt + .5);
  const out = stage.dropSwap(dragged, a.id, from);
  assert.ok(apart(byId(out, a.id), b) < .2, `the dropped rose is ${apart(byId(out, a.id), b).toFixed(2)}° off its new place`);
  assert.ok(apart(byId(out, b.id), from) < .2, `the swapped rose is ${apart(byId(out, b.id), from).toFixed(2)}° off where the dropped one came from`);
  assert.equal(byId(out, a.id).manual, true);
  assert.equal(byId(out, b.id).manual, true);
  assert.equal(out.length, s.length);
});

test('a rose dropped on a eucalyptus sprig swaps with the nearest rose, not the sprig', () => {
  const s = classic(), a = s.find(x => !isFiller(x));
  const sprigs = s.filter(x => x.kind === 'eucalyptus' && x.tilt <= 68);
  const sprig = sprigs.reduce((best, g) => (apart(nearestOf(s, g, false, a.id), g) < apart(nearestOf(s, best, false, a.id), best) ? g : best));
  const rose = nearestOf(s, sprig, false, a.id);
  const from = { az: a.az, tilt: a.tilt, manual: a.manual };
  const out = stage.dropSwap(stage.dragTo(s, a.id, sprig.az, sprig.tilt), a.id, from);
  assert.ok(apart(byId(out, rose.id), from) < .2, 'the nearest rose took the dropped one\'s place');
  assert.ok(apart(byId(out, a.id), rose) < .2, 'the dropped rose took the nearest rose\'s place');
  assert.ok(apart(byId(out, sprig.id), from) > 1, 'the sprig did not swap');
  assert.equal(byId(out, sprig.id).manual, false);
});

test('dropped where it started — nothing changes', () => {
  const s = classic(), a = s.find(x => !isFiller(x));
  const from = { az: a.az, tilt: a.tilt, manual: a.manual };
  assert.deepEqual(stage.dropSwap(stage.dragTo(s, a.id, a.az + .3, a.tilt), a.id, from), s);
  assert.deepEqual(stage.dropSwap(s, a.id, from), s);
});

test('a bud dropped far from any of its class goes back where it came from', () => {
  const s = stage.arrange([{ id: 1, kind: 'rose_red', rot: 0, manual: false },
    ...[2, 3, 4].map(id => ({ id, kind: 'eucalyptus', rot: 0, manual: false }))], 1);
  const a = s[0], sprig = s.find(x => x.tilt <= 68 && x.id !== a.id) || s[1], from = { az: a.az, tilt: a.tilt, manual: a.manual };
  assert.deepEqual(stage.dropSwap(stage.dragTo(s, a.id, sprig.az, Math.min(68, sprig.tilt)), a.id, from), s);
});

test('dragTo moves only the dragged bud, capped at 68°', () => {
  const s = classic(), id = s[2].id;
  const out = stage.dragTo(s, id, 120, 80);
  assert.deepEqual([byId(out, id).az, byId(out, id).tilt, byId(out, id).manual], [120, 68, true]);
  out.forEach((t, i) => { if (t.id !== id) assert.equal(t, s[i]); });
});

test('insert keeps manual buds where they are', () => {
  const s0 = classic(), roses = s0.filter(x => !isFiller(x));
  let s = stage.dragTo(s0, roses[1].id, roses[1].az + 3, roses[1].tilt);
  s = stage.dragTo(s, roses[4].id, roses[4].az, Math.max(0, roses[4].tilt - 3));
  const out = stage.insert(s, { id: 99, kind: 'rose_red', x: 200, y: 200, rot: 1, manual: false });
  assert.equal(out.length, s.length + 1);
  for (const id of [roses[1].id, roses[4].id]) {
    assert.deepEqual([byId(out, id).az, byId(out, id).tilt, byId(out, id).manual], [byId(s, id).az, byId(s, id).tilt, true]);
  }
  const added = byId(out, 99);
  assert.ok(Number.isFinite(added.az) && Number.isFinite(added.tilt) && added.x === undefined);
  assert.deepEqual(stage.insert([], { id: 5, kind: 'rose_red', rot: 0, manual: false }).map(x => x.id), [5]);
});

test('remove takes the stem out and keeps manual buds where they are', () => {
  const s0 = classic(), roses = s0.filter(x => !isFiller(x));
  const s = stage.dragTo(s0, roses[1].id, roses[1].az + 3, roses[1].tilt);
  const out = stage.remove(s, roses[2].id);
  assert.equal(out.length, s.length - 1);
  assert.ok(!out.some(x => x.id === roses[2].id));
  assert.deepEqual([byId(out, roses[1].id).az, byId(out, roses[1].id).tilt], [byId(s, roses[1].id).az, byId(s, roses[1].id).tilt]);
});

test('layout3d heads come from domePackHeads; in a wrap the greenery is seated over the paper (js/wrap-geom.js)', () => {
  const s = classic(), lay = stage.layout3d(s, { wrapped: false });
  assert.equal(lay.R, domePackRadius(s, catalog.kinds, packSize, scaleOfKind));
  assert.equal(lay.sphere, domePack(s, catalog.kinds, { headSize: packSize, scaleOf: scaleOfKind }).R);
  assert.deepEqual(lay.heads, headPoseApply(domePackHeads(s, catalog.kinds, lay.R, packSize, scaleOfKind), 1));
  const { wrapGeomSeatGreens } = require('../js/wrap-geom.js');
  assert.deepEqual(stage.layout3d(s), { R: lay.R, sphere: lay.sphere, heads: wrapGeomSeatGreens(lay.heads, lay.R) });
  assert.deepEqual(stage.layout3d(s, { wrapped: true }), stage.layout3d(s));
});

test('arrange is the dome packing, hand-placed stems included', () => {
  const s = stemsOf(catalog.presets[0]).map((x, i) => (i === 0 ? { ...x, manual: true, az: 100, tilt: 30 } : x));
  const out = stage.arrange(s, 5);
  assert.deepEqual(out, stage.arrange(s, 5), 'repeatable');
  assert.deepEqual(out.map(x => [x.id, x.az, x.tilt]), domePack(s, catalog.kinds, { headSize: packSize, scaleOf: scaleOfKind, shift: 4 }).stems.map(x => [x.id, x.az, x.tilt]));
  assert.ok(out.every(x => x.manual === false), 'the packing placed every bud: none is hand-placed any more');
  assert.ok(out.every(x => x.screen === undefined && x.x === undefined), 'screen places are not stored in the state');
});

test('an old link is re-laid by the new packing, same kinds and counts', () => {
  const { encodeBouquet, decodeBouquet } = require('../js/share.js');
  const old = MIX51.slice(0, 15).map((s, i) => ({ ...s, az: (i * 47) % 360, tilt: 60 + i, manual: false }));
  const back = decodeBouquet(encodeBouquet({ ...baseState, nextId: 16, card: { on: false, text: '' }, stems: old }));
  assert.notEqual(back.layout, stage.LAYOUT_VERSION);
  const laid = stage.arrange(back.stems, back.seed);
  const count = l => l.reduce((m, s) => ({ ...m, [s.kind]: (m[s.kind] || 0) + 1 }), {});
  assert.deepEqual(count(laid), count(old));
  assert.deepEqual(laid.map(s => [s.az, s.tilt]), domePack(back.stems, catalog.kinds, { headSize: packSize, scaleOf: scaleOfKind, shift: back.seed - 1 }).stems.map(s => [s.az, s.tilt]));
  assert.ok(laid.filter(s => !isFiller(s)).every(s => s.tilt <= 68));
});

test('LAYOUT_VERSION is 4', () => {
  assert.equal(stage.LAYOUT_VERSION, 4);
});

/* ---------- poses on the stage (js/head-pose.js) ---------- */
const scaleOfKind = s => (catalog.kinds[s.kind].filler ? 1 : headPoseScale(s.id));
const angleBetween = (a, b) => Math.acos(Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y + a.z * b.z) / (Math.hypot(a.x, a.y, a.z) * Math.hypot(b.x, b.y, b.z))))) * 180 / Math.PI;

test('layout3d poses the heads: every head has a twist; the same stems and seed give the same heads', () => {
  const s = classic(), a = stage.layout3d(s, { seed: 2, wrapped: false }), b = stage.layout3d(s, { seed: 2, wrapped: false });
  assert.ok(a.heads.length > 0 && a.heads.every(h => Number.isFinite(h.twist)));
  assert.deepEqual(a, b);
  const R = domePackRadius(s, catalog.kinds, packSize, scaleOfKind);
  assert.equal(a.R, R);
  assert.deepEqual(a.heads, headPoseApply(domePackHeads(s, catalog.kinds, R, packSize, scaleOfKind), 2));
});

/* flowers only: in a wrap a seated sprig (js/wrap-geom.js wrapGeomSeatGreens) may be drawn at another length after
   «Перемешать», since the shuffle moves it and its seating changes with it */
test('layout3d: «Перемешать» (seed+1) keeps the flowers\' twists and sizes, and every head looks straight up', () => {
  const s = classic(), a = stage.layout3d(s, { seed: 1 }).heads, b = stage.layout3d(s, { seed: 2 }).heads;
  const flowerLook = hs => hs.filter(h => !h.filler).map(h => [h.id, h.twist, h.size]);
  assert.deepEqual(a.map(h => h.id), b.map(h => h.id));
  assert.deepEqual(flowerLook(a), flowerLook(b));
  for (const h of [...a, ...b].filter(h => !h.filler)) assert.ok(angleBetween(h.dir, { x: 0, y: 1, z: 0 }) < 1e-6, `#${h.id} looks up`);
});

test('an old link with manual buds opens with none manual', () => {
  const { encodeBouquet, decodeBouquet } = require('../js/share.js');
  const old = MIX51.slice(0, 12).map((s, i) => ({ ...s, az: (i * 47) % 360, tilt: 60, manual: i % 3 === 0 }));
  const back = decodeBouquet(encodeBouquet({ ...baseState, nextId: 13, card: { on: false, text: '' }, stems: old }));
  assert.ok(back.stems.some(s => s.manual), 'the link carries hand-placed buds');
  assert.ok(stage.arrange(back.stems, back.seed).every(s => s.manual === false));
});

/* «Перемешать» (js/app.js shuffle) re-arranges with the next seed: another dome, never a quiet no-op */
test('shuffle: another seed lays another dome, the same seed the same one', () => {
  const sunny = stemsOf(catalog.presets.find(p => p.name === 'Солнечный'));
  const one = stage.arrange(sunny, 1), two = stage.arrange(sunny, 2);
  assert.deepEqual(stage.arrange(sunny, 2), two, 'the same seed, the same dome');
  assert.deepEqual(one.map(s => [s.az, s.tilt]), domePack(sunny, catalog.kinds, { headSize: packSize, scaleOf: scaleOfKind }).stems.map(s => [s.az, s.tilt]), 'seed 1 as mixed');
  const R = domePack(sunny, catalog.kinds, { headSize: packSize, scaleOf: scaleOfKind }).R;
  const flowers = one.filter(s => !isFiller(s));
  const moved = flowers.filter(s => apart(s, byId(two, s.id)) * RAD * R > packSize(catalog.kinds[s.kind]) / 2);
  assert.ok(moved.length >= flowers.length / 3, `${moved.length} of ${flowers.length} flowers changed place`);
});
