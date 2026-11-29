const test = require('node:test');
const assert = require('node:assert/strict');
const { shade, wrapDefs, wrapBackSvg, wrapFrontSvg, wrapTopSvg, wrapBinding } = require('../js/wrap.js');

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
