/* Where gifts stand beside the bouquet in the side view, laid out like a product photo: on the same table, sized to the
   bouquet (a toy about two fifths of its height), the front two at the bouquet's foot, leaning a little over the wrap
   but never over the flowers, the back two further out, higher up and a little smaller, drawn behind the front ones.
   Pure functions. Classic script, see js/order.js. */

/* each drawing's size at scale 1 (js/gift-art.js), standing on y = 0 */
const GIFT_BOXES = {
  bear: { w: 51, h: 72 }, cat: { w: 51, h: 75 }, bunny: { w: 51, h: 97 },
  heartBox: { w: 68, h: 60 }, macarons: { w: 56, h: 38 }, berries: { w: 56, h: 50 }, bar: { w: 32, h: 60 },
};
const GIFT_GROUND_DY = 88;          // the table under the bouquet: its shadow's line below the binding (js/app.js)
const GIFT_TOY_SHARE = .4, GIFT_TOY_H = 80;   // a toy of GIFT_TOY_H units stands this share of the bouquet's height
const GIFT_MIN_SCALE = 1.2, GIFT_MAX_SCALE = 3.4;
const GIFT_BACK = { dy: -30, scale: .86 };    // the back row: further away, so higher up and smaller
const GIFT_LEAN_IN = .4;            // a front gift's centre sits this share of its half-width outside the bouquet's edge
const GIFT_BACK_GAP = .75;          // the back gift starts this share of the front one's half-width past its centre
const GIFT_CLEAR = 4;               // gap kept between a gift and the flowers
const GIFT_BOW_HALF = 56, GIFT_BOW_SHARE = .9;   // the bow's half-width (js/app.js BOW_SCALE); a gift may cover a tenth of its own
const GIFT_ROOM_SHARE = .96;        // a front gift fills this share of the height under the flowers at most
/* the bouquet narrows from its flowers down to the neck: the tie, or the gathered paper just below it */
const GIFT_NECK = { wrapped: { dy: 62, half: 26 }, bare: { dy: 0, half: 14 } };

/**
 * @param {{bind: {x: number, y: number}, top: number, flowersBottom: number, halfTop: number, flowersHalf?: number, wrapped: boolean}} scene
 *   top: the highest drawn point; flowersBottom: where the flowers show down to; halfTop: half the bouquet's width with
 *   its paper; flowersHalf: half the width of the flowers alone (a gift may stand before the paper, not the flowers)
 * @returns {(y: number) => number} half the bouquet's width at height y
 */
function bouquetHalfAt(scene) {
  const neck = GIFT_NECK[scene.wrapped ? 'wrapped' : 'bare'], neckY = scene.bind.y + neck.dy;
  return y => {
    if (y <= scene.flowersBottom) return scene.halfTop;
    if (y >= neckY) return neck.half;
    const t = (y - scene.flowersBottom) / (neckY - scene.flowersBottom);
    return scene.halfTop + (neck.half - scene.halfTop) * t;
  };
}

/**
 * @param {Array<{draw: string, scale?: number}>} gifts in order of importance (the first two stand in front)
 * @param {Parameters<typeof bouquetHalfAt>[0]} scene
 * @returns {Array<{x: number, y: number, scale: number, order: number}>} one per gift, at most four, in the order given;
 *   x, y: where the gift stands on the table; draw them by ascending order (back row first)
 */
function giftLayout(gifts, scene) {
  const ground = scene.bind.y + GIFT_GROUND_DY, halfAt = bouquetHalfAt(scene);
  const base = Math.min(GIFT_MAX_SCALE, Math.max(GIFT_MIN_SCALE, GIFT_TOY_SHARE * (ground - scene.top) / GIFT_TOY_H));
  /* a front gift stands under the flowers, before the bouquet's foot: no taller than the room there, so it can stand close
     instead of being pushed out past the flowers with a gap between */
  const room = (ground - scene.flowersBottom) * GIFT_ROOM_SHARE;
  const sizeOf = (g, k, front) => {
    const b = GIFT_BOXES[g.draw] || GIFT_BOXES.bear, own = g.scale || 1;
    const s = Math.max(GIFT_MIN_SCALE * own, front ? Math.min(base * own, room / b.h) : base * own * k);
    return { s, hw: b.w * s / 2, h: b.h * s };
  };
  /* the gift's centre offset from the bouquet's axis: leaning in over the narrowing foot, but clear of the flowers */
  const offsetFor = (size, y) => {
    const top = y - size.h, lean = halfAt(top + size.h * .3) + size.hw * GIFT_LEAN_IN;
    // it may stand before the paper, never before the flowers
    const flowersHalf = scene.flowersHalf ?? scene.halfTop;
    const clearBow = GIFT_BOW_HALF + size.hw * GIFT_BOW_SHARE;   // and leaves the bow at the tie in view
    return Math.max(clearBow, top < scene.flowersBottom ? Math.max(lean, flowersHalf + size.hw + GIFT_CLEAR) : lean);
  };
  const round1 = v => Math.round(v * 10) / 10;
  const fronts = [];
  return gifts.slice(0, 4).map((g, i) => {
    const side = i % 2 ? 1 : -1, back = i >= 2;
    const size = sizeOf(g, back ? GIFT_BACK.scale : 1, !back), y = back ? ground + GIFT_BACK.dy : ground;
    let off = offsetFor(size, y);
    const front = fronts[i % 2];
    if (back && front) off = Math.max(off, front.off + front.hw * GIFT_BACK_GAP + size.hw);
    if (!back) fronts[i] = { off, hw: size.hw };
    return { x: round1(scene.bind.x + side * off), y: round1(y), scale: Math.round(size.s * 1000) / 1000, order: back ? i - 2 : i + 2 };
  });
}

if (typeof module !== 'undefined') module.exports = { giftLayout, bouquetHalfAt, GIFT_BOXES };
