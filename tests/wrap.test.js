const test = require('node:test');
const assert = require('node:assert/strict');
const { shade, wrapDefs, wrapBackSvg, wrapFrontSvg, wrapTopSvg, wrapBinding, backSheets } = require('../js/wrap.js');
const { groundShadow } = require('../js/light.js');

const kraft = { name: 'Крафт', front: '#C8A276', side: '#B08856', back: '#A07A4B', texture: 'kraft' };
const extents = { minX: 120, maxX: 280, minY: 150, maxY: 260 };
const bind = { x: 200, y: 400 };

test('shade darkens and lightens a hex colour and clamps the result', () => {
  assert.equal(shade('#808080', 0), '#808080');
  assert.equal(shade('#808080', -1), '#000000');
  assert.equal(shade('#808080', 1), '#ffffff');
  assert.equal(shade('#C8A276', -.5), '#64513b');
});

test('wrap layers are valid SVG fragments using the wrap colours', () => {
  const back = wrapBackSvg(kraft, extents, bind), front = wrapFrontSvg(kraft, extents, bind);
  for (const svg of [back, front]) {
    assert.doesNotMatch(svg, /NaN|undefined/);
    assert.match(svg, /<path /);
  }
  assert.match(front, /url\(#wrapTex\)/);
});

test('front sheets gather at the binding below the bouquet', () => {
  const front = wrapFrontSvg(kraft, extents, bind);
  const ys = [...front.matchAll(/[ML]\s*[\d.]+ ([\d.]+)/g)].map(m => Number(m[1]));
  assert.ok(Math.max(...ys) > bind.y, 'front reaches below the binding');
});

test('defs declare the grain filter and shadow once', () => {
  const defs = wrapDefs();
  assert.equal(defs.match(/id="wrapGrain"/g).length, 1);
  assert.equal(defs.match(/id="wrapShadow"/g).length, 1);
});

test('top view wrap is a grained ring of soft sheets around the centre', () => {
  const top = wrapTopSvg(kraft, 150);
  assert.doesNotMatch(top, /NaN|undefined/);
  assert.match(top, /url\(#wrapTex\)/);
  assert.ok(top.match(/<path /g).length >= 10, 'several sheets around the bouquet');
});

const spanOf = svg => { const xs = [...svg.matchAll(/[MLQC ](-?[\d.]+) -?[\d.]+/g)].map(m => Number(m[1])); return Math.max(...xs) - Math.min(...xs); };

test('a heavy bouquet opens the wrap wider than a light one', () => {
  assert.ok(spanOf(wrapBackSvg(kraft, extents, bind, 1)) > spanOf(wrapBackSvg(kraft, extents, bind, 0)) + 10);
  assert.ok(spanOf(wrapFrontSvg(kraft, extents, bind, 1)) > spanOf(wrapFrontSvg(kraft, extents, bind, 0)) + 10);
});

test('without a load argument the wrap is as before', () => {
  const plain = s => s.replace(/wrapClip\d+/g, 'wrapClip');
  assert.equal(plain(wrapBackSvg(kraft, extents, bind)), plain(wrapBackSvg(kraft, extents, bind, 0)));
  assert.equal(plain(wrapFrontSvg(kraft, extents, bind)), plain(wrapFrontSvg(kraft, extents, bind, 0)));
});

const reliefOf = (defs, id) => Number(new RegExp(String.raw`id="${id}"[\s\S]*?surfaceScale="([\d.]+)"`).exec(defs)[1]);

test('paper is lit from the same top-left light as the flowers, each layer crumpled differently', () => {
  const defs = wrapDefs(kraft);
  for (const id of ['paperLitBack', 'paperLitFront', 'paperLitTop']) assert.match(defs, new RegExp(`id="${id}"`));
  assert.equal(defs.match(/azimuth="225"/g).length, 3);
  const seeds = [...defs.matchAll(/<feTurbulence type="turbulence"[^>]*seed="(\d+)"/g)].map(m => m[1]);
  assert.equal(new Set(seeds).size, 3);
});

test('felt is softer than kraft, smooth paper in between', () => {
  const r = t => reliefOf(wrapDefs({ ...kraft, texture: t }), 'paperLitFront');
  assert.ok(r('felt') < r('paper') && r('paper') < r('kraft'));
});

test('every wrap layer uses its paper light', () => {
  assert.match(wrapBackSvg(kraft, extents, bind), /filter="url\(#paperLitBack\)"/);
  assert.match(wrapFrontSvg(kraft, extents, bind), /filter="url\(#paperLitFront\)"/);
  assert.match(wrapTopSvg(kraft, 150), /filter="url\(#paperLitTop\)"/);
});

test('the paper light covers only the sheets, not the oversized grain layer', () => {
  const lit = svg => svg.match(/<g filter="url\(#paperLit\w+\)">[\s\S]*?<\/g>/)[0];
  for (const svg of [wrapBackSvg(kraft, extents, bind), wrapFrontSvg(kraft, extents, bind), wrapTopSvg(kraft, 150)]) {
    assert.doesNotMatch(lit(svg), /<rect/);
    assert.match(lit(svg), /<path /);
  }
});

const ysOf = svg => [...svg.matchAll(/[MLQC ](-?[\d.]+) (-?[\d.]+)/g)].map(m => Number(m[2]));
const wide = { minX: -30, maxX: 430, minY: -10, maxY: 345 };

test('wrapBinding: an everyday bouquet keeps the usual binding, a wide one is tied lower so its cone keeps its shape', () => {
  assert.deepEqual(wrapBinding(extents), { x: 200, y: 400 });
  const b = wrapBinding(wide);
  assert.equal(b.x, 200);
  assert.ok(b.y > 470, String(b.y));
});

test('a wide bouquet\'s front sheets stay a cone, not a flat strip: at least 0.4 as tall as they are wide', () => {
  const front = wrapFrontSvg(kraft, wide, wrapBinding(wide));
  const ys = ysOf(front), height = Math.max(...ys) - Math.min(...ys), width = spanOf(front);
  assert.ok(height >= width * .4, height + ' x ' + width);
});

test('both wrap layers follow a lowered binding (gather and back sheets start below it)', () => {
  const b = { x: 200, y: 500 };
  assert.ok(Math.max(...ysOf(wrapFrontSvg(kraft, wide, b))) >= b.y + 60);
  assert.ok(Math.max(...ysOf(wrapBackSvg(kraft, wide, b))) >= b.y + 38);
});

test('back sheets are folded sheets: each has a corner on top, at uneven heights, as hand-wrapped', () => {
  const sheets = backSheets(extents, bind);
  assert.equal(sheets.length, 6);
  for (const sh of sheets) assert.ok(sh.tip.y < Math.min(sh.shoulderL, sh.shoulderR), 'the corner stands above both shoulders');
  const tips = sheets.map(sh => sh.tip.y);
  assert.ok(Math.max(...tips) - Math.min(...tips) >= 8, 'not one even row');
});

test('weight: a heavy bouquet bends the outer back sheets outwards and lets their corners droop; the middle ones stay', () => {
  const light = backSheets(extents, bind, 0), heavy = backSheets(extents, bind, 1);
  assert.ok(heavy[0].tip.x < light[0].tip.x - 10, 'left corner leans further out');
  assert.ok(heavy.at(-1).tip.x > light.at(-1).tip.x + 10, 'right corner leans further out');
  assert.ok(heavy[0].tip.y > light[0].tip.y + 6, 'outer corners droop');
  const mid = Math.floor(heavy.length / 2);
  assert.ok(Math.abs(heavy[mid].tip.y - light[mid].tip.y) < Math.abs(heavy[0].tip.y - light[0].tip.y), 'middle sheets droop less');
});

test('light: sheets turned towards the top-left light are lighter than those turned away', () => {
  const sheets = backSheets(extents, bind);
  assert.ok(sheets[0].light > 0 && sheets.at(-1).light < 0, sheets.map(s => s.light).join(','));
  assert.ok(sheets.every((sh, i) => i === 0 || sh.light <= sheets[i - 1].light), 'brightness falls from left to right');
});

test('the paper grain is cut to the filled sheets only, not to the lines drawn on them (the grey band above the front edge)', () => {
  for (const svg of [wrapFrontSvg(kraft, extents, bind), wrapBackSvg(kraft, extents, bind)]) {
    const clips = svg.match(/<clipPath[^>]*>[\s\S]*?<\/clipPath>/g);
    assert.ok(clips.length > 0);
    for (const c of clips) assert.doesNotMatch(c, /fill="none"/);
  }
});

test('the front sheets cross in a V with their outer corners raised above the middle', () => {
  const front = wrapFrontSvg(kraft, extents, bind);
  const ys = [...front.matchAll(/<path class="front-edge" d="M(-?[\d.]+) (-?[\d.]+)Q[^"]* (-?[\d.]+) (-?[\d.]+)"/g)];
  assert.equal(ys.length, 2);
  for (const m of ys) assert.ok(Math.abs(Number(m[2]) - Number(m[4])) > 40, 'a slanted edge: ' + m[0]);
});

/* performance: 28 blurred fold groups were re-rendered on every frame the stage moved */
test('folds are soft without a blur filter: layered strokes, light to dark', () => {
  for (const svg of [wrapFrontSvg(kraft, extents, bind), wrapBackSvg(kraft, extents, bind)]) {
    assert.doesNotMatch(svg, /foldSoft/);
    assert.match(svg, /stroke-opacity="0?\.\d+"/);
  }
  assert.doesNotMatch(wrapDefs(kraft), /id="foldSoft"/);
});

test('a wrapped bouquet throws a wider shadow on the table than its bare stems', () => {
  const rx = g => Number(/rx="([\d.]+)"/.exec(g)[1]);
  assert.ok(rx(groundShadow(210, 488, 160)) > rx(groundShadow(210, 488)));
});
