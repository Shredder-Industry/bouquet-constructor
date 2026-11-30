/* How a bare stem looks on the stage: a round green stalk lit from the top-left, thicker under a heavy head,
   a little thinner above the binding than below it, each copy a touch lighter or darker, cut ends not ruler-straight.
   Pure functions. Classic script, see js/order.js. */

/* stalk colour by flower type: [body, lit side]; greenery has its own, the rest are rose-green */
const STEM_COLORS = {
  rose: ['#3F6B34', '#7FA35E'],
  peony: ['#4A7A3A', '#8DB26A'],
  tulip: ['#5C8F45', '#A6C98A'],
  sunflower: ['#4F7A35', '#93B56C'],
  eucalyptus: ['#5E7069', '#A2B3AA'],
  lavender: ['#5D7350', '#9DB08A'],
  gypsophila: ['#6A8A5A', '#A9C095'],
};
const STEM_DEFAULT_COLORS = ['#46723A', '#87AC66'];
const STEM_MIN_W = 1.5, STEM_MAX_W = 4, STEM_W_BASE = 1.5, STEM_W_PER_CM = .25, STEM_FILLER_W = 1.6;
const STEM_UPPER_SHARE = .82;   // above the binding the stalk is this much of its cut width
const STEM_LIGHT_SHARE = .3, STEM_LIGHT_SHIFT = .28, STEM_LIGHT_OPACITY = .45;   // lit strip: its width and its shift towards the light, of the stalk width
const STEM_SHADE_SPREAD = .16;  // copies of one flower vary this much darker or lighter
const STEM_TAIL_BASE = 92, STEM_TAIL_JITTER = 8;
const STEM_CUT_COLOR = '#C9D6A8';

const stemRand = seed => { const v = Math.sin(seed * 12.9898 + 4.1414) * 43758.5453; return v - Math.floor(v); };
const stemHex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
/** @param {string} c #rrggbb @param {number} f >1 lighter, <1 darker @returns {string} */
function stemTone(c, f) {
  return '#' + stemHex(c).map(v => Math.round(Math.min(255, Math.max(0, f > 1 ? v + (255 - v) * (f - 1) : v * f)))
    .toString(16).padStart(2, '0')).join('');
}
const stemNum = v => (Math.round(v * 10) / 10 + 0).toFixed(1);

const STEM_DEPTH_DIM = .32;   // the deepest stem, behind the bundle, is this much darker
/**
 * @param {{type: string, filler?: boolean, cm?: {head: number}}} kind
 * @param {number} seed the stem id: the same stem always looks the same
 * @param {number} [depth] 0 = front of the bundle, 1 = its back
 * @returns {{width: number, body: string, light: string}}
 */
function stemLook(kind, seed, depth = 0) {
  const cm = (kind.cm && kind.cm.head) || 6;
  const width = kind.filler ? STEM_FILLER_W : Math.min(STEM_MAX_W, Math.max(STEM_MIN_W, STEM_W_BASE + cm * STEM_W_PER_CM));
  const [body, light] = STEM_COLORS[kind.type] || STEM_DEFAULT_COLORS;
  const d = Number.isFinite(depth) ? Math.min(1, Math.max(0, depth)) : 0;
  const f = (1 + (stemRand(seed) - .5) * 2 * STEM_SHADE_SPREAD) * (1 - STEM_DEPTH_DIM * d);
  return { width: Math.round(width * 100) / 100, body: stemTone(body, f), light: stemTone(light, f) };
}

/* half the bundle's thickness at the tie: stems lie side by side there, so it grows with the square root of their count */
const BUNDLE_PER_ROOT = 2.6, BUNDLE_MIN = 2.5, BUNDLE_MAX = 16;
/** @param {number} n stems in the bouquet @returns {number} scene units */
const bundleHalf = n => Math.min(BUNDLE_MAX, Math.max(BUNDLE_MIN, Math.round(BUNDLE_PER_ROOT * Math.sqrt(Math.max(1, n)) * 10) / 10));

/** @param {number} seed @returns {number} how far the cut end reaches below the binding */
const stemTail = seed => Math.round(STEM_TAIL_BASE + (stemRand(seed + 17) - .5) * 2 * STEM_TAIL_JITTER);

/**
 * @param {{id: number, head: {x:number,y:number}, ctrl: {x:number,y:number}, bind: {x:number,y:number}, end: {x:number,y:number}}} g
 * @param {{width: number, body: string, light: string}} look
 * @returns {string} SVG group; the light comes from the top-left, so the lit strip sits on the stalk's left
 */
function stemSvg(g, look) {
  const upper = `M${stemNum(g.head.x)} ${stemNum(g.head.y)}Q${stemNum(g.ctrl.x)} ${stemNum(g.ctrl.y)} ${stemNum(g.bind.x)} ${stemNum(g.bind.y)}`;
  const lower = `M${stemNum(g.bind.x)} ${stemNum(g.bind.y)}L${stemNum(g.end.x)} ${stemNum(g.end.y)}`;
  const wUp = look.width * STEM_UPPER_SHARE, wLow = look.width;
  const lit = (w, d) => `<path d="${d}" transform="translate(${stemNum(-w * STEM_LIGHT_SHIFT)} 0)" fill="none" stroke="${look.light}"`
    + ` stroke-width="${stemNum(Math.max(.5, w * STEM_LIGHT_SHARE))}" stroke-linecap="round" opacity="${STEM_LIGHT_OPACITY}"/>`;
  const body = (w, d) => `<path d="${d}" fill="none" stroke="${look.body}" stroke-width="${stemNum(w)}" stroke-linecap="round"/>`;
  /* the slanted cut shows a pale disc of fresh wood at the end */
  const cut = `<path d="M${stemNum(g.end.x - wLow * .45)} ${stemNum(g.end.y - .6)}L${stemNum(g.end.x + wLow * .45)} ${stemNum(g.end.y + .6)}"`
    + ` stroke="${STEM_CUT_COLOR}" stroke-width="1.1" stroke-linecap="round"/>`;
  return `<g data-stem="${g.id}">${body(wLow, lower)}${body(wUp, upper)}${lit(wLow, lower)}${lit(wUp, upper)}${cut}</g>`;
}

if (typeof module !== 'undefined') module.exports = { stemLook, stemTail, stemSvg, stemTone, bundleHalf };
