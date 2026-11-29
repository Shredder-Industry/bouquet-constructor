const test = require('node:test');
const assert = require('node:assert/strict');
const { lightBucket, lightFilterId, headShadow, lightDefs, groundShadow } = require('../js/light.js');

test('each bud uses the filter of the nearest weight group', () => {
  assert.equal(lightBucket(7), 8);
  assert.equal(lightBucket(1), 2);
  assert.equal(lightBucket(40), 18);
  assert.equal(lightBucket(NaN), 5);   // no size counts as 6 cm
  assert.equal(lightFilterId(12), 'lit12');
});

test('shadow size follows the bud, its darkness is capped', () => {
  assert.deepEqual(headShadow(18), { blur: 11.9, dx: 10, dy: 18.2, opacity: .55 });
  assert.deepEqual(headShadow(2), { blur: 3.1, dx: 2, dy: 3.8, opacity: .38 });
});

test('a bigger bud casts a wider and longer shadow', () => {
  assert.ok(headShadow(12).blur > headShadow(4).blur);
  assert.ok(headShadow(12).dy > headShadow(4).dy);
});

test('defs hold one lit filter per weight group plus the ground blur, all lit from the top left', () => {
  const defs = lightDefs();
  for (const id of ['lit2', 'lit5', 'lit8', 'lit12', 'lit18', 'groundBlur']) assert.match(defs, new RegExp(`id="${id}"`));
  assert.match(defs, /azimuth="225"/);
  assert.equal(defs.match(/<filter/g).length, 6);
});

test('the ground shadow is marked so the stage frame can skip it', () => {
  const g = groundShadow(210, 488);
  assert.match(g, /class="ground"/);
  assert.match(g, /cx="210"/);
});
