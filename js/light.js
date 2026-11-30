/* Shadows on the stage: each bud casts a soft shadow away from the scene light (top left), as wide and long as it is
   heavy. SVG filter strings, one per weight group. Pure functions. Classic script, see js/order.js.
   No light is added on the buds themselves: they are studio photos with their own light. An added relief light
   (feDiffuseLighting on the bud's outline) shaded every bud as a smooth dome and rimmed its lower right edge in dark. */

const LIGHT_BUCKETS = [2, 5, 8, 12, 18];   // head cm groups: one filter per group, not one per bud
const LIGHT_DEFAULT_CM = 6;                // a flower without a size counts as a medium bud
/* seen from above the buds lie packed edge to edge: shorter and lighter shadows, or each one covers its neighbour */
const LOOK = {
  side: { prefix: 'lit', blur: 1, offset: 1, opacity: 1 },
  top: { prefix: 'litTop', blur: .6, offset: .45, opacity: .8 },
};
const lookOf = top => top ? LOOK.top : LOOK.side;
const SHADOW_COLOR = '#24160F', SHADOW_MAX_OPACITY = .6;
const SHADOW_SOFTNESS = 1.5, SHADOW_DEPTH = 1.1;   // wide and soft, so it falls on the neighbours instead of hugging the bud's edge
const GROUND = { rx: 88, ry: 8, color: '#2A1C14', opacity: .42, blur: 8 };

const round2 = v => Math.round(v * 100) / 100;

/** @param {number} cm @returns {number} the nearest weight group */
function lightBucket(cm) {
  const c = Number.isFinite(cm) ? cm : LIGHT_DEFAULT_CM;
  return LIGHT_BUCKETS.reduce((best, b) => Math.abs(b - c) < Math.abs(best - c) ? b : best);
}

/** @param {number} cm @param {boolean} [top] seen from above @returns {string} filter id */
const lightFilterId = (cm, top = false) => `${lookOf(top).prefix}${lightBucket(cm)}`;

/**
 * @param {number} cm head diameter
 * @param {boolean} [top] seen from above: shorter, lighter shadow
 * @returns {{blur: number, dx: number, dy: number, opacity: number}} cast away from the light
 */
function headShadow(cm, top = false) {
  const look = lookOf(top);
  return {
    blur: round2((2 + cm * .55) * SHADOW_SOFTNESS * look.blur),
    dx: round2((1 + cm * .5) * look.offset),
    dy: round2((2 + cm * .9) * look.offset),
    opacity: round2(Math.min(SHADOW_MAX_OPACITY, (.36 + cm * .012) * SHADOW_DEPTH) * look.opacity),
  };
}

function litFilter(cm, top) {
  const s = headShadow(cm, top), look = lookOf(top);
  return `<filter id="${look.prefix}${cm}" x="-60%" y="-60%" width="220%" height="220%" color-interpolation-filters="sRGB">`
    + `<feGaussianBlur in="SourceAlpha" stdDeviation="${s.blur}" result="sb"/>`
    + `<feOffset in="sb" dx="${s.dx}" dy="${s.dy}" result="so"/>`
    + `<feFlood flood-color="${SHADOW_COLOR}" flood-opacity="${s.opacity}"/><feComposite in2="so" operator="in" result="shadow"/>`
    + '<feMerge><feMergeNode in="shadow"/><feMergeNode in="SourceGraphic"/></feMerge></filter>';
}

/** @returns {string} filter defs for every weight group in both views (the bow still uses them), the ground shadow
 *  blur and the soft gradient bud shadows are filled with */
function lightDefs() {
  return [false, true].map(top => LIGHT_BUCKETS.map(cm => litFilter(cm, top)).join('')).join('')
    + `<filter id="groundBlur" x="-50%" y="-300%" width="200%" height="700%"><feGaussianBlur stdDeviation="${GROUND.blur}"/></filter>`
    + `<radialGradient id="budShadow"><stop offset="0" stop-color="${SHADOW_COLOR}"/><stop offset=".5" stop-color="${SHADOW_COLOR}" stop-opacity=".7"/>`
    + `<stop offset="1" stop-color="${SHADOW_COLOR}" stop-opacity="0"/></radialGradient>`;
}

/* a bud's shadow as a soft ellipse: as wide as the bud plus the blur it was cast with, flatter seen from the side.
   A blur filter on every bud cast a shadow of its exact outline, but was re-rendered on every frame the stage moved */
const BUD_SHADOW_SPREAD = .9, BUD_SHADOW_FLAT = .72;
/**
 * @param {number} cm head diameter @param {number} r the bud's drawn half-width @param {boolean} [top] seen from above
 * @returns {string} SVG ellipse, drawn under the bud
 */
function budShadow(cm, r, top = false) {
  const s = headShadow(cm, top), rx = r + s.blur * BUD_SHADOW_SPREAD, ry = (top ? r : r * BUD_SHADOW_FLAT) + s.blur * BUD_SHADOW_SPREAD;
  return `<ellipse class="bud-shadow" cx="${s.dx}" cy="${s.dy}" rx="${round2(rx)}" ry="${round2(ry)}" fill="url(#budShadow)"`
    + ` opacity="${s.opacity}" pointer-events="none"/>`;
}

/** soft shadow on the table under the bouquet, as wide as what stands on it (rx); class "ground" keeps it out of the stage frame */
function groundShadow(cx, cy, rx = GROUND.rx) {
  return `<ellipse class="ground" cx="${cx}" cy="${cy}" rx="${rx}" ry="${GROUND.ry}" fill="${GROUND.color}"`
    + ` opacity="${GROUND.opacity}" filter="url(#groundBlur)" pointer-events="none"/>`;
}

/**
 * A bud's layers, outside in: its shadow → sway (js/motion.js rocks it) → lean under its weight → the bud's own art.
 * The shadow sits outside the leaning and swaying groups, so it never turns or rocks with the bud.
 * @param {string} art the bud as drawn, with its own spin and scale
 * @param {string|null} shadow the bud's shadow (budShadow), null for none
 * @param {number} tilt lean in degrees, 0 for upright
 */
function litBud(art, shadow, tilt) {
  const leaning = tilt ? `<g transform="rotate(${tilt})">${art}</g>` : art;
  const body = `<g class="sway">${leaning}</g>`;
  return shadow ? `<g>${shadow}${body}</g>` : body;
}

if (typeof module !== 'undefined') module.exports = { LIGHT_BUCKETS, lightBucket, lightFilterId, headShadow, lightDefs, groundShadow, litBud, budShadow };
