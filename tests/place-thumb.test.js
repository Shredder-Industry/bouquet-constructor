const test = require('node:test');
const assert = require('node:assert/strict');
const { THUMB_DOTS, thumbPlan, thumbSvg, kindColor } = require('../js/place-thumb.js');

const kinds = {
  rose_red: { name: 'Роза красная', pal: { base: '#B3122E' }, cm: { head: 7 } },
  peony_pink: { name: 'Пион розовый', pal: { base: '#E57CA1' }, cm: { head: 12 } },
  tulip_yellow: { name: 'Тюльпан жёлтый', pal: { base: '#F0BE2C' }, cm: { head: 4 } },
  sunflower: { name: 'Подсолнух', type: 'sunflower', cm: { head: 12 } },
  daisy: { name: 'Ромашка', type: 'daisy', cm: { head: 4 } },
  eucalyptus: { name: 'Эвкалипт', filler: true, cm: { head: 5 } },
};
const stems = list => list.flatMap(([kind, n]) => Array.from({ length: n }, () => ({ kind })));
const ranksOf = (plan, kind) => plan.map((d, i) => (d.kind === kind ? i : -1)).filter(i => i >= 0);
const radius = i => Math.hypot(THUMB_DOTS[i].x, THUMB_DOTS[i].y);

test('the pattern has 19 dots ranked from the middle out', () => {
  assert.equal(THUMB_DOTS.length, 19);
  for (let i = 1; i < THUMB_DOTS.length; i++) assert.ok(radius(i) >= radius(i - 1) - 1e-9);
});

test('the selected kind takes dots by its share of the flowers, greenery left out', () => {
  const plan = thumbPlan(kinds, stems([['rose_red', 10], ['peony_pink', 9], ['eucalyptus', 20]]), 'rose_red', 'centre');
  assert.equal(plan.length, 19);
  assert.equal(ranksOf(plan, 'rose_red').length, 10);
  assert.equal(ranksOf(plan, 'peony_pink').length, 9);
  assert.equal(ranksOf(plan, 'eucalyptus').length, 0);
});

test('centre puts the selected kind on the first ranks, edge on the last', () => {
  const s = stems([['rose_red', 5], ['peony_pink', 14]]);
  assert.deepEqual(ranksOf(thumbPlan(kinds, s, 'rose_red', 'centre'), 'rose_red'), [0, 1, 2, 3, 4]);
  assert.deepEqual(ranksOf(thumbPlan(kinds, s, 'rose_red', 'edge'), 'rose_red'), [14, 15, 16, 17, 18]);
});

test('ring keeps the selected kind off the middle dot and off the outer ring', () => {
  const ranks = ranksOf(thumbPlan(kinds, stems([['rose_red', 6], ['peony_pink', 13]]), 'rose_red', 'ring'), 'rose_red');
  assert.equal(ranks.length, 6);
  assert.ok(ranks.every(i => i >= 1 && i <= 6), `ring dots ${ranks}`);
});

test('mix spreads the selected kind over both rings', () => {
  const ranks = ranksOf(thumbPlan(kinds, stems([['rose_red', 6], ['peony_pink', 13]]), 'rose_red', 'mix'), 'rose_red');
  assert.equal(ranks.length, 6);
  assert.ok(ranks.some(i => i <= 6) && ranks.some(i => i >= 7), `mix dots ${ranks}`);
});

test('side keeps the selected kind on one side: every dot left of the middle', () => {
  const ranks = ranksOf(thumbPlan(kinds, stems([['rose_red', 6], ['peony_pink', 13]]), 'rose_red', 'side'), 'rose_red');
  assert.equal(ranks.length, 6);
  assert.ok(ranks.every(i => THUMB_DOTS[i].x <= 1e-9), `side dots ${ranks}`);
});

test('auto: the biggest kind in the middle, a smaller kind round it', () => {
  const s = stems([['rose_red', 7], ['peony_pink', 3]]);
  assert.ok(ranksOf(thumbPlan(kinds, s, 'peony_pink', 'auto'), 'peony_pink').includes(0));
  assert.ok(!ranksOf(thumbPlan(kinds, s, 'rose_red', 'auto'), 'rose_red').includes(0));
});

test('three kinds: the others share what is left by their share, each keeps a dot', () => {
  const plan = thumbPlan(kinds, stems([['rose_red', 1], ['peony_pink', 30], ['tulip_yellow', 1]]), 'rose_red', 'centre');
  assert.equal(ranksOf(plan, 'rose_red').length, 1);
  assert.equal(ranksOf(plan, 'tulip_yellow').length, 1);
  assert.equal(ranksOf(plan, 'peony_pink').length, 17);
});

test('kinds without a palette still get their own colour', () => {
  assert.equal(kindColor(kinds.rose_red), '#B3122E');
  assert.match(kindColor(kinds.sunflower), /^#[0-9A-F]{6}$/i);
  assert.match(kindColor(kinds.daisy), /^#[0-9A-F]{6}$/i);
  assert.notEqual(kindColor(kinds.sunflower), kindColor(kinds.daisy));
});

test('the svg has the paper circle in the wrap colour and 19 outlined dots; no paper without a wrap', () => {
  const plan = thumbPlan(kinds, stems([['rose_red', 5], ['peony_pink', 14]]), 'rose_red', 'centre');
  const svg = thumbSvg(plan, '#C8A276');
  assert.match(svg, /^<svg[^>]*aria-hidden="true"/);
  assert.match(svg, /fill="#C8A276"/);
  assert.equal((svg.match(/<circle/g) || []).length, 20);
  assert.equal((thumbSvg(plan, null).match(/<circle/g) || []).length, 19);
  assert.equal((svg.match(/fill="#B3122E"/g) || []).length, 5);
});
