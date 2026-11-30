const test = require('node:test');
const assert = require('node:assert/strict');
const { giftLayout, GIFT_BOXES } = require('../js/gift-layout.js');

/* an everyday wrapped bouquet (11 roses) and a big one (49 peonies), as js/app.js describes them */
const everyday = { bind: { x: 200, y: 400 }, top: 110, flowersBottom: 290, halfTop: 150, flowersHalf: 110, wrapped: true };
const big = { bind: { x: 200, y: 520 }, top: -20, flowersBottom: 400, halfTop: 240, flowersHalf: 200, wrapped: true };
const bare = { ...everyday, wrapped: false };
const four = ['bear', 'bunny', 'heartBox', 'berries'].map(draw => ({ draw }));

const boxOf = (p, draw) => {
  const b = GIFT_BOXES[draw], w = b.w * p.scale, h = b.h * p.scale;
  return { x0: p.x - w / 2, x1: p.x + w / 2, y0: p.y - h, y1: p.y };
};
const overlapArea = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));

test('gifts are sized to the bouquet: a front toy stands a third to two fifths as tall, and fits under the flowers', () => {
  for (const scene of [everyday, big]) {
    const [toy] = giftLayout([{ draw: 'bear' }], scene);
    const height = GIFT_BOXES.bear.h * toy.scale, ground = scene.bind.y + 88, bouquet = ground - scene.top;
    assert.ok(height >= bouquet * .28 && height <= bouquet * .45, `toy ${height.toFixed(0)} of ${bouquet}`);
    assert.ok(height <= ground - scene.flowersBottom, 'under the flowers, so it can stand close');
  }
  const small = giftLayout([{ draw: 'bear' }], everyday)[0].scale, large = giftLayout([{ draw: 'bear' }], big)[0].scale;
  assert.ok(large > small, 'a bigger bouquet gets bigger gifts beside it');
});

test('gifts stand on the table beside the bouquet: the front ones in front of its foot, the back ones further out and higher', () => {
  const p = giftLayout(four, everyday);
  const ground = everyday.bind.y + 88;
  assert.ok(p.slice(0, 2).every(g => Math.abs(g.y - ground) <= 12), 'front gifts on the bouquet\'s ground line');
  assert.ok(p.slice(2).every(g => g.y < p[0].y - 10), 'back gifts stand further back, so higher up');
  assert.ok(p[0].x < 200 && p[1].x > 200 && p[2].x < p[0].x && p[3].x > p[1].x, 'left and right, the back ones further out');
  assert.ok(p[2].scale < p[0].scale, 'farther is a little smaller');
  const bigBear = giftLayout([{ draw: 'bear', scale: 1.3 }], everyday)[0].scale, bear = giftLayout([{ draw: 'bear' }], everyday)[0].scale;
  assert.ok(Math.abs(bigBear / bear - 1.3) < .01, 'a 40 cm bear stays bigger than a 25 cm one');
});

test('no gift covers the flowers, and gifts do not hide each other', () => {
  for (const scene of [everyday, big, bare]) {
    const boxes = giftLayout(four, scene).map((p, i) => boxOf(p, four[i].draw));
    const half = scene.flowersHalf ?? scene.halfTop;
    const flowers = { x0: scene.bind.x - half, x1: scene.bind.x + half, y0: scene.top, y1: scene.flowersBottom };
    boxes.forEach((b, i) => assert.equal(overlapArea(b, flowers), 0, `gift ${i} over the flowers`));
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const smaller = Math.min((boxes[i].x1 - boxes[i].x0) * (boxes[i].y1 - boxes[i].y0), (boxes[j].x1 - boxes[j].x0) * (boxes[j].y1 - boxes[j].y0));
      assert.ok(overlapArea(boxes[i], boxes[j]) <= smaller * .15, `gifts ${i} and ${j} overlap`);
    }
  }
});

test('a gift stands close to the bouquet: before its paper if need be, with no wide gap between them', () => {
  const [left] = giftLayout([{ draw: 'bear' }], big), hw = GIFT_BOXES.bear.w * left.scale / 2;
  const gap = (big.bind.x - left.x - hw) - big.flowersHalf;   // from the gift's inner edge to the flowers' edge
  assert.ok(gap <= 12, 'no gap beside a wide wrapped bouquet: ' + gap.toFixed(0));
});

test('the bow at the tie stays in view: front gifts stand clear of it', () => {
  for (const scene of [everyday, big, bare]) giftLayout(four, scene).slice(0, 2).forEach((p, i) => {
    const hw = GIFT_BOXES[four[i].draw].w * p.scale / 2;
    assert.ok(Math.abs(p.x - scene.bind.x) - hw * .9 >= 55.9, 'gift ' + i + ' over the bow');
  });
});

test('the back gifts are drawn first, so a front gift stands before them', () => {
  const p = giftLayout(four, everyday);
  assert.ok(p[2].order < p[0].order && p[3].order < p[1].order);
});

test('no gifts, no places; more than four keeps four places', () => {
  assert.deepEqual(giftLayout([], everyday), []);
  assert.equal(giftLayout([...four, { draw: 'bar' }], everyday).length, 4);
});
