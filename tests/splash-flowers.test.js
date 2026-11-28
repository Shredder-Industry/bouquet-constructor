const test = require('node:test');
const assert = require('node:assert/strict');
const { FLOWER_MODELS, flowerSvg, petalRings } = require('../js/splash-flowers.js');

const delays = svg => [...svg.matchAll(/--o:([\d.]+)/g)].map(m => Number(m[1]));

test('there are several distinct flower models', () => {
  assert.ok(FLOWER_MODELS.length >= 4);
  assert.equal(new Set(FLOWER_MODELS).size, FLOWER_MODELS.length);
});

for (const model of FLOWER_MODELS) {
  test(`${model}: a centred svg full of petals that open with the scroll`, () => {
    const svg = flowerSvg(model, 'f1');
    assert.match(svg, /^<svg[^>]+viewBox="-50 -50 100 100"/);
    assert.ok((svg.match(/class="sp-fpetal"/g) || []).length >= 6, 'enough petals');
    const o = delays(svg);
    assert.ok(o.every(v => v >= 0 && v < 1), 'opening delays stay inside 0..1');
    assert.equal(Math.min(...o), 0, 'the outer ring starts opening right away');
  });
}

test('gradient ids carry the flower id, so two flowers on a page do not clash', () => {
  const a = flowerSvg('rose', 'a'), b = flowerSvg('rose', 'b');
  assert.match(a, /id="a-/);
  assert.match(b, /id="b-/);
  assert.doesNotMatch(b, /id="a-/);
});

test('outer rings open before inner ones, like a real flower', () => {
  const rings = petalRings('peony');
  for (let i = 1; i < rings.length; i++) {
    assert.ok(rings[i].delay > rings[i - 1].delay, `ring ${i} opens later`);
    assert.ok(rings[i].radius < rings[i - 1].radius, `ring ${i} is smaller`);
  }
});

test('light from the top left: petals turned to it are highlighted, the opposite ones shaded', () => {
  const svg = flowerSvg('anemone', 'l');
  assert.match(svg, /class="sp-flit"/);
  assert.match(svg, /class="sp-fdark"/);
  assert.match(svg, /class="sp-fdrop"/, 'the flower casts a soft shadow');
});

test('turning the flower keeps the light where it is', () => {
  assert.notEqual(flowerSvg('anemone', 'l', 0), flowerSvg('anemone', 'l', 90));
});

test('an unknown model fails loudly', () => {
  assert.throws(() => flowerSvg('cactus', 'x'), /cactus/);
});
