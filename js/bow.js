/* Florist bow at the binding: two loops showing their inner side, a pleated knot and two tails hanging down
   with a dovetail cut. Shaded for the scene light from the top left (js/light.js); satin gets a sheen, matte ribbons
   (jute) do not. Drawn around the knot at (0, 0). Pure string builder. Classic script, see js/order.js. */

const bowShade = typeof shade === 'function' ? shade : require('./wrap.js').shade;

const BOW_TAILS = [{ side: 1, len: 54, drift: 2 }, { side: -1, len: 48, drift: -1 }];   // uneven, as tied by hand

/* a gradient follows its shape's own box, so inside scale(-1 1) it would mirror and light the right half from the top right.
   Each gradient comes in two: left as given, right (id + "R") with x flipped back, so both halves are lit from the top left */
const bowGrad = (id, from, to, x2, y2) => [['', 0, x2], ['R', 1, 1 - x2]].map(([suffix, x1, xEnd]) =>
  `<linearGradient id="${id}${suffix}" x1="${x1}" y1="0" x2="${xEnd}" y2="${y2}">`
  + `<stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`).join('');
const sideOf = side => side < 0 ? 'R' : '';

function bowLoop(side, c, satin) {
  return `<g class="bow-loop" transform="scale(${side} 1)">`
    + `<path d="M-4 -2C-12 -24 -40 -30 -43 -10C-45 4 -26 12 -4 5Z" fill="url(#bowLoop${sideOf(side)})"/>`
    + `<path d="M-9 -2C-16 -14 -31 -17 -33 -8C-34 -1 -22 3 -9 1Z" fill="url(#bowInside${sideOf(side)})"/>`   // the loop's inner side
    + (satin ? '<path class="bow-sheen" d="M-8 -9C-16 -21 -34 -24 -39 -12" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2" stroke-linecap="round"/>' : '')
    + `<path d="M-6 3C-18 8 -32 6 -40 -2" fill="none" stroke="${bowShade(c, -.45)}" stroke-opacity=".35" stroke-width="1.2"/></g>`;
}

/* a tail falls from the knot and ends in a V cut; drift shifts its end sideways */
function bowTail({ side, len, drift }, satin) {
  const d = drift;
  return `<g class="bow-tail" transform="scale(${side} 1)">`
    + `<path d="M-4 4C-7 20 ${-11 - d} ${len - 16} ${-14 - d} ${len}L${-8 - d} ${len - 6}L${-5 - d} ${len + 3}C${-2 - d} ${len - 14} 1 20 2 5Z" fill="url(#bowTail${sideOf(side)})"/>`
    + (satin ? `<path class="bow-sheen" d="M-2 8C-4 22 ${-7 - d} ${len - 14} ${-9 - d} ${len - 5}" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="1.4"/>` : '')
    + '</g>';
}

/**
 * @param {{color: string, matte?: boolean}} rb ribbon from js/library.js
 * @returns {string} SVG fragment centred on the knot; tails first, so the loops and knot sit over them
 */
function bowSvg(rb) {
  const c = rb.color, satin = !rb.matte;
  const defs = '<defs>'
    + bowGrad('bowLoop', bowShade(c, .28), bowShade(c, -.22), 1, 1)
    + bowGrad('bowInside', bowShade(c, -.45), bowShade(c, -.2), 1, 1)
    + bowGrad('bowTail', bowShade(c, .12), bowShade(c, -.3), .3, 1)
    + bowGrad('bowKnot', bowShade(c, .2), bowShade(c, -.3), 1, .6) + '</defs>';
  // .bow-tails swings as one (js/motion.js); each tail keeps its own mirror transform inside
  return defs + `<g class="bow-tails">${BOW_TAILS.map(t => bowTail(t, satin)).join('')}</g>` + bowLoop(1, c, satin) + bowLoop(-1, c, satin)
    + '<g class="bow-knot"><rect x="-7" y="-8" width="14" height="15" rx="4" fill="url(#bowKnot)"/>'
    + `<path d="M-3 -7C-4 -2 -4 2 -3 6M2 -7C3 -2 3 2 2 6" fill="none" stroke="${bowShade(c, -.4)}" stroke-opacity=".35" stroke-width="1"/></g>`;
}

if (typeof module !== 'undefined') module.exports = { bowSvg };
