const test = require('node:test');
const assert = require('node:assert/strict');
const { lightBucket, lightFilterId, headShadow, lightDefs, groundShadow, litBud } = require('../js/light.js');

test('each bud uses the filter of the nearest weight group', () => {
  assert.equal(lightBucket(7), 8);
  assert.equal(lightBucket(1), 2);
  assert.equal(lightBucket(40), 18);
  assert.equal(lightBucket(NaN), 5);   // no size counts as 6 cm
  assert.equal(lightFilterId(12), 'lit12');
});

test('shadow size follows the bud, its darkness is capped', () => {
  assert.deepEqual(headShadow(18), { blur: 17.85, dx: 10, dy: 18.2, opacity: .6 });
  assert.deepEqual(headShadow(2), { blur: 4.65, dx: 2, dy: 3.8, opacity: .42 });
});

test('a bigger bud casts a wider and longer shadow', () => {
  assert.ok(headShadow(12).blur > headShadow(4).blur);
  assert.ok(headShadow(12).dy > headShadow(4).dy);
});

test('defs hold one shadow filter per weight group plus the ground blur', () => {
  const defs = lightDefs();
  for (const id of ['lit2', 'lit5', 'lit8', 'lit12', 'lit18', 'groundBlur']) assert.match(defs, new RegExp(`id="${id}"`));
  assert.equal(defs.match(/<filter id="lit\d/g).length, 5);
});

test('the ground shadow is marked so the stage frame can skip it', () => {
  const g = groundShadow(210, 488);
  assert.match(g, /class="ground"/);
  assert.match(g, /cx="210"/);
});

test('the photos keep their own studio light: no relief light that rims every bud in dark', () => {
  assert.doesNotMatch(lightDefs(), /feDiffuseLighting|feDistantLight/);
  assert.match(lightDefs(), /<feMergeNode in="SourceGraphic"\/>/);
});

test('seen from above shadows are shorter and lighter', () => {
  assert.equal(lightFilterId(12, true), 'litTop12');
  assert.deepEqual(headShadow(18, true), { blur: 10.71, dx: 4.5, dy: 8.19, opacity: .48 });
  const defs = lightDefs();
  assert.match(defs, /id="litTop2"/);
  assert.match(defs, /id="litTop18"/);
  assert.equal(defs.match(/<filter/g).length, 11);
});

test('the light wraps the leaning bud from outside, so it never turns with the bud', () => {
  const g = litBud('<image/>', 'lit12', 14.5);
  assert.match(g, /^<g filter="url\(#lit12\)"><g class="sway"><g transform="rotate\(14\.5\)"><image\/><\/g><\/g><\/g>$/);
});

test('an upright bud gets no rotate, a bud without light gets no filter, sway stays for both', () => {
  assert.equal(litBud('<image/>', 'lit5', 0), '<g filter="url(#lit5)"><g class="sway"><image/></g></g>');
  assert.equal(litBud('<image/>', null, 0), '<g class="sway"><image/></g>');
});
