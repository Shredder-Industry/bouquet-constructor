/* Vector stems for the intro splash: a vine growing along the edges from each corner, and small floating sprigs.
   Drawn as SVG, so edges stay clean at any size (the generated photo sprigs had cropped, crooked cut-outs). */

const LEAF_TILT = 50;   // degrees between a leaf and its stem
const LEAF_PATH = 'M0 0C3 -5.5 9 -7.5 15 -5.5C19 -3.8 21.5 -1.4 22.5 0C21.5 1.4 19 3.8 15 5.5C9 7.5 3 5.5 0 0Z';   // 22 units long, base at 0,0
const LEAF_TONES = ['#8DA27E', '#7A9170', '#9AAE9F', '#A9B794', '#6E8763', '#B3BE9C'];   // sage, olive and eucalyptus, muted to sit on ivory
const STEM_TONE = '#5F7353';   // a touch browner than the leaves, like a real stem
const BUD_TONES = ['#E8C3BC', '#D9A9A2', '#F1DCD3'];

/** cubic Bézier point; curve = [[x,y] × 4] */
function bezierPoint([p0, p1, p2, p3], t) {
  const u = 1 - t;
  return [0, 1].map(i => u * u * u * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t * t * t * p3[i]);
}
/** direction of the curve at t, in degrees */
function bezierAngle([p0, p1, p2, p3], t) {
  const u = 1 - t;
  const [dx, dy] = [0, 1].map(i => 3 * u * u * (p1[i] - p0[i]) + 6 * u * t * (p2[i] - p1[i]) + 3 * t * t * (p3[i] - p2[i]));
  return Math.atan2(dy, dx) * 180 / Math.PI;
}
/** leaves spread evenly between from..to, alternating sides, shrinking to 45% at the tip (or varying a little with shrink off) */
function leavesAlong(curve, { count, size, from = .08, to = .95, shrink = true }) {
  return Array.from({ length: count }, (_, i) => {
    const t = from + (to - from) * (count === 1 ? 0 : i / (count - 1));
    const [x, y] = bezierPoint(curve, t), side = i % 2 ? -1 : 1;
    const wobble = shrink ? 1 - .55 * t : .82 + ((i * 7) % 5) * .06;   // tips shrink; along an edge leaves just vary
    return { x, y, t, side, angle: bezierAngle(curve, t) + side * LEAF_TILT, size: size * wobble };
  });
}

const vf1 = n => n.toFixed(1);
const vinePathD = ([a, b, c, d]) => `M${a.map(vf1)}C${b.map(vf1)} ${c.map(vf1)} ${d.map(vf1)}`;

const TENDRIL_PATH = 'M0 0C8 -7 18 -3 16 6C14 13 5 11 7 4C8 1 11 1 11 4';
const LEAF_DEFS = '<defs>' + LEAF_TONES.map((c, i) => `<linearGradient id="sp-lg${i}" x1="0" y1="0" x2="0" y2="1">`
  + `<stop offset="0" stop-color="${c}"/><stop offset=".5" stop-color="${c}"/><stop offset=".5" stop-color="${shadeHex(c, -.12)}"/>`
  + `<stop offset="1" stop-color="${shadeHex(c, -.18)}"/></linearGradient>`).join('') + '</defs>';

function shadeHex(hex, k) {
  return '#' + [1, 3, 5].map(i => Math.round(Math.min(255, Math.max(0, parseInt(hex.slice(i, i + 2), 16) * (1 + k))))
    .toString(16).padStart(2, '0')).join('');
}

function leafEl(l, i, at) {
  return `<g transform="translate(${vf1(l.x)} ${vf1(l.y)}) rotate(${vf1(l.angle)}) scale(${(l.size / 22).toFixed(2)})">`
    + `<path class="sp-leaf" d="${LEAF_PATH}" fill="url(#sp-lg${i % LEAF_TONES.length})" style="--a:${at}s"/>`
    + `<path class="sp-leaf sp-rib" d="M1 0H18M6 0L9 -2.6M11 0L14 -2.2M6 0L9 2.6M11 0L14 2.2" style="--a:${at}s"/></g>`;
}

/** one stem with its leaves; delay (s) staggers the drawing so the vine grows from the corner outwards.
    shoots: side branches at these t, tendrils: curls at these t */
function vineBranch(curve, { leaves, size, width, delay, grow, bud, shoots = [], tendrils = [], from, to, shrink }) {
  const at = t => (delay + grow * t).toFixed(2);
  const leafEls = leavesAlong(curve, { count: leaves, size, from, to, shrink }).map((l, i) => leafEl(l, i, at(l.t))).join('');
  const [bx, by] = curve[3];
  const budEl = bud ? `<circle class="sp-bud" cx="${vf1(bx)}" cy="${vf1(by)}" r="${vf1(size * .3)}" fill="${bud}"`
    + ` style="--a:${at(1)}s"/>` : '';
  const shootEls = shoots.map((t, i) => {
    const [x, y] = bezierPoint(curve, t), side = i % 2 ? -1 : 1;
    const a = (bezierAngle(curve, t) + side * 55) * Math.PI / 180, len = size * 3.2;
    const dir = [Math.cos(a), Math.sin(a)], nrm = [-dir[1] * side, dir[0] * side];
    const sub = [[x, y], [x + dir[0] * len * .35, y + dir[1] * len * .35],
      [x + dir[0] * len * .7 + nrm[0] * len * .2, y + dir[1] * len * .7 + nrm[1] * len * .2], [x + dir[0] * len, y + dir[1] * len]];
    return vineBranch(sub, { leaves: 5, size: size * .7, width: width * .55, delay: delay + grow * t, grow: .7,
      bud: BUD_TONES[i % BUD_TONES.length] });
  }).join('');
  const tendrilEls = tendrils.map((t, i) => {
    const [x, y] = bezierPoint(curve, t), side = i % 2 ? 1 : -1;
    return `<path class="sp-stem" d="${TENDRIL_PATH}" pathLength="1" stroke="${STEM_TONE}" stroke-width="${vf1(width * .4)}"`
      + ` transform="translate(${vf1(x)} ${vf1(y)}) rotate(${vf1(bezierAngle(curve, t) + side * 70)}) scale(${(size / 16).toFixed(2)} ${side})"`
      + ` style="--a:${at(t)}s;--g:.8s"/>`;
  }).join('');
  return `<path class="sp-stem" d="${vinePathD(curve)}" pathLength="1" stroke="${STEM_TONE}" stroke-width="${width}"`
    + ` style="--a:${delay.toFixed(2)}s;--g:${grow.toFixed(2)}s"/>` + tendrilEls + shootEls + leafEls + budEl;
}

const VINE_SEGMENT = 9;     // leaf sizes per wave of the stem
const VINE_WAVE = .55;      // how far a wave bows from the edge, in leaf sizes
const VINE_GROW = .55;      // s to draw one wave

/** a wavy stem running along an edge of length len: chained Bézier waves with level tangents, so the joins stay smooth.
    edge(x, y) maps "along, away from the edge" into the box (top edge or left edge) */
function edgeVine(len, leaf, inset, edge, { delay, width, leafShare, shoots }) {
  const seg = leaf * VINE_SEGMENT, n = Math.max(1, Math.round(len / seg)), step = len / n, amp = leaf * VINE_WAVE;
  return Array.from({ length: n }, (_, i) => {
    const y0 = inset + (i % 2 ? amp : 0), y1 = inset + (i % 2 ? 0 : amp), x0 = i * step, x1 = x0 + step;
    const curve = [[x0, y0], [x0 + step * .45, y0], [x1 - step * .45, y1], [x1, y1]].map(([x, y]) => edge(x, y));
    return vineBranch(curve, { leaves: Math.round(VINE_SEGMENT * leafShare), size: leaf, width, delay: delay + i * VINE_GROW,
      grow: VINE_GROW, from: .02, to: .98, shrink: false, shoots: shoots && i % 2 === 0 ? [.5] : [], tendrils: i % 3 === 1 ? [.4] : [] });
  }).join('');
}

/** a vine for the top-left corner of a W×H box (half the screen each way), so the four corners meet in the middle of every edge;
    other corners mirror it with CSS */
function vineSvg(W, H, leaf) {
  const top = (x, y) => [x, y], left = (x, y) => [y, x];
  const curl = [[leaf * .4, leaf * .4], [leaf * 4.5, leaf * 1.6], [leaf * 5, leaf * 4.4], [leaf * 3.2, leaf * 6.4]];
  const outer = { width: 3.2, leafShare: 1.25, shoots: true }, inner = { width: 1.8, leafShare: .7, shoots: false };
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true" fill="none" stroke-linecap="round">${LEAF_DEFS}`
    + edgeVine(W, leaf * .8, leaf * 1.9, top, { ...inner, delay: .5 }) + edgeVine(H, leaf * .8, leaf * 1.9, left, { ...inner, delay: .6 })
    + edgeVine(W, leaf, leaf * .5, top, { ...outer, delay: .15 }) + edgeVine(H, leaf, leaf * .5, left, { ...outer, delay: .25 })
    + vineBranch(curl, { leaves: 10, size: leaf * .9, width: 2.2, delay: .5, grow: 1.1, bud: BUD_TONES[2], tendrils: [.6] })
    + '</svg>';
}

/** a small floating sprig; variant picks its bend */
function sprigSvg(variant) {
  const bend = [[[50, 96], [44, 70], [60, 40], [50, 6]], [[40, 96], [60, 66], [36, 36], [58, 8]], [[56, 96], [40, 72], [64, 44], [44, 10]]];
  const curve = bend[variant % bend.length];
  return `<svg viewBox="0 0 100 100" aria-hidden="true" fill="none" stroke-linecap="round">`
    + LEAF_DEFS + vineBranch(curve, { leaves: 9, size: 14, width: 2.2, shoots: [.45], tendrils: [.3], delay: .6 + variant * .1, grow: 1, bud: variant % 2 ? BUD_TONES[variant % 3] : null })
    + '</svg>';
}

if (typeof module !== 'undefined') module.exports = { bezierPoint, bezierAngle, leavesAlong, vineSvg, sprigSvg };
