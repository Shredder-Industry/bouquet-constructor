const test = require('node:test');
const assert = require('node:assert/strict');
const { GIFT_ART } = require('../js/gift-art.js');
const { LIBRARY } = require('../js/library.js');

const gifts = Object.entries(LIBRARY.gifts);
const draw = g => GIFT_ART[g.draw](g.pal || {});
/* every y coordinate in path data and in cy / y attributes */
const ysOf = svg => [
  ...[...svg.matchAll(/ d="([^"]+)"/g)].flatMap(m => [...m[1].matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)].map(p => Number(p[2]))),
  ...[...svg.matchAll(/ (?:cy|y)="(-?[\d.]+)"/g)].map(m => Number(m[1])),
];

test('every gift in the library has a drawing that is valid SVG markup', () => {
  for (const [key, g] of gifts) {
    assert.equal(typeof GIFT_ART[g.draw], 'function', key);
    const svg = draw(g);
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/, key);
    assert.equal((svg.match(/<g\b/g) || []).length, (svg.match(/<\/g>/g) || []).length, key + ': groups closed');
  }
});

test('gifts stand on the ground at y = 0 and keep the size the stage slots expect', () => {
  for (const [key, g] of gifts) {
    const ys = ysOf(draw(g));
    assert.ok(Math.max(...ys) <= 3, key + ' does not sink below the ground: ' + Math.max(...ys));
    const height = -Math.min(...ys);
    assert.ok(height >= 30 && height <= 100, key + ' height ' + height);   // a stack of macarons is the smallest
  }
});

test('gifts are shaded, not flat: each has gradients lit from the top left', () => {
  for (const [key, g] of gifts) assert.match(draw(g), /<(radial|linear)Gradient /, key);
});

test('plush toys have fur; two bears of different colours do not share gradient ids', () => {
  for (const [key, g] of gifts.filter(([, g]) => g.group === 'toy')) assert.match(draw(g), /<filter id="[^"]*fur/i, key);
  // giftSoft is the one shared blur, the same everywhere on purpose
  const ids = g => new Set([...draw(g).matchAll(/ id="([^"]+)"/g)].map(m => m[1]).filter(id => id !== 'giftSoft'));
  const small = ids(LIBRARY.gifts.bear_small), big = ids(LIBRARY.gifts.bear_big);
  assert.equal([...small].filter(id => big.has(id)).length, 0);
});

test('scope: the same gift drawn in two places (stage, gift list) shares no ids, and every reference stays inside its drawing', () => {
  // a gradient found first inside the hidden gift list (display: none) left the gift on the stage unpainted
  for (const [key, g] of gifts) {
    const a = GIFT_ART[g.draw](g.pal || {}, 'stage-'), b = GIFT_ART[g.draw](g.pal || {}, 'list-');
    const idsA = [...a.matchAll(/ id="([^"]+)"/g)].map(m => m[1]), idsB = new Set([...b.matchAll(/ id="([^"]+)"/g)].map(m => m[1]));
    assert.equal(idsA.filter(id => idsB.has(id)).length, 0, key);
    for (const ref of a.matchAll(/url\(#([^)]+)\)/g)) assert.ok(idsA.includes(ref[1]), key + ' refers to ' + ref[1] + ' outside itself');
  }
});

test('the same gift drawn twice is identical (the stage redraws it on every change)', () => {
  for (const [, g] of gifts) assert.equal(draw(g), draw(g));
});
