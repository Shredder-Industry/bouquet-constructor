/* Florist bow at the binding, drawn as a flat ribbon folded into shape: two long loops pinched at the knot, showing
   their darker inner side through the opening, a knot wrapped round the middle, and two tails that twist once
   (the ribbon's back shows below the twist) and end in a dovetail cut. On bare stems the ribbon also wraps the bundle.
   Shaded for the scene light from the top left (js/light.js); satin gets a sheen, matte ribbons (jute) do not.
   Drawn around the knot at (0, 0). Pure string builder. Classic script, see js/order.js. */

const bowShade = typeof shade === 'function' ? shade : require('./wrap.js').shade;

const BOW_TAILS = [{ side: 1, len: 54, drift: 2 }, { side: -1, len: 48, drift: -1 }];   // uneven, as tied by hand
const BOW_TWIST_AT = .42;    // share of a tail's length where it turns over
const BOW_BAND_H = 7;        // ribbon width where it wraps the stems

/* a gradient follows its shape's own box, so inside scale(-1 1) it would mirror and light the right half from the top right.
   Each gradient comes in two: left as given, right (id + "R") with x flipped back, so both halves are lit from the top left */
const bowGrad = (id, from, to, x2, y2) => [['', 0, x2], ['R', 1, 1 - x2]].map(([suffix, x1, xEnd]) =>
  `<linearGradient id="${id}${suffix}" x1="${x1}" y1="0" x2="${xEnd}" y2="${y2}">`
  + `<stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`).join('');
const sideOf = side => side < 0 ? 'R' : '';
const bowLine = (d, color, opacity, width, cls = '') => `<path${cls ? ` class="${cls}"` : ''} d="${d}" fill="none" stroke="${color}"`
  + ` stroke-opacity="${opacity}" stroke-width="${width}" stroke-linecap="round"/>`;

/* one loop, drawn on the left and mirrored: wide at its far end where the ribbon turns, narrow where the knot pinches it */
const BOW_LOOP_D = 'M-4 -4C-14 -14 -34 -20 -45 -15C-51 -11 -51 -2 -45 3C-34 8 -14 7 -4 4Z';
function bowLoop(side, c, satin) {
  const dark = bowShade(c, -.5);
  return `<g class="bow-loop" transform="scale(${side} 1)">`
    + `<path d="${BOW_LOOP_D}" fill="url(#bowLoop${sideOf(side)})"/>`
    // the opening is only a thin dark crescent along the top: a flat ribbon, not a puffed tube
    + `<path d="M-9 -5C-19 -12 -35 -16 -43 -12C-37 -10 -22 -7 -9 -2Z" fill="url(#bowInside${sideOf(side)})"/>`
    + `<path d="${BOW_LOOP_D}" fill="url(#bowPinch)"/>`                                 // in shade where the knot squeezes it
    + bowLine('M-46 -14C-49 -8 -48 -1 -44 3', dark, .3, 1.3)                          // where the ribbon turns over at the far end
    + bowLine('M-5 -4C-10 -8 -14 -10 -18 -11', dark, .4, .9, 'bow-crease')           // pinched into the knot
    + bowLine('M-5 3C-10 4 -15 4 -20 3', dark, .35, .9, 'bow-crease')
    + bowLine('M-6 0C-12 -2 -18 -3 -24 -3', dark, .2, .7, 'bow-crease')
    + (satin ? bowLine('M-14 -12C-22 -16 -34 -19 -43 -15', '#fff', .45, 1.6, 'bow-sheen')
      + bowLine('M-16 5C-26 6 -36 5 -43 1', '#fff', .16, 1.1, 'bow-sheen') : '')
    + '</g>';
}

/* a tail falls from the knot, turns over once (narrow at the twist), shows its back below and ends in a V cut */
function bowTail({ side, len, drift }, satin) {
  const d = drift, t = Math.round(len * BOW_TWIST_AT), ex = -12 - d;
  const tx = Math.round((-6 - d * .4) * 10) / 10, at = v => Math.round(v * 10) / 10;   // at: no float noise in the path
  const [txL, txR] = [at(tx - .8), at(tx + .8)];
  const front = `M-5 4C-6 ${Math.round(t * .5)} ${at(tx - 3)} ${t - 5} ${txL} ${t}L${txR} ${t}C${at(tx + 3)} ${t - 6} 3 ${Math.round(t * .5)} 3 4Z`;
  const back = `M${txL} ${t}C${at(tx - 4)} ${t + 8} ${ex - 5} ${len - 14} ${ex - 5} ${len}L${ex} ${len - 6}L${ex + 4} ${len + 2}`
    + `C${ex + 4} ${len - 14} ${at(tx + 4)} ${t + 8} ${txR} ${t}Z`;
  return `<g class="bow-tail" transform="scale(${side} 1)">`
    + `<path d="${back}" fill="url(#bowTailBack${sideOf(side)})"/><path d="${front}" fill="url(#bowTail${sideOf(side)})"/>`
    + (satin ? bowLine(`M-2 8C-3 ${Math.round(t * .5)} ${tx} ${t - 8} ${tx} ${t - 2}`, '#fff', .3, 1.2, 'bow-sheen') : '')
    + '</g>';
}

/* the ribbon round the bare bundle: a band curving with the round bundle, lit on top, in shade underneath */
function bowBand(width, c) {
  const h = Math.round(width / 2 * 10) / 10, top = -BOW_BAND_H / 2, bot = BOW_BAND_H / 2;
  return `<g class="bow-band"><path d="M${-h} ${top}Q0 ${top + 3} ${h} ${top}L${h} ${bot}Q0 ${bot + 3} ${-h} ${bot}Z" fill="url(#bowBand)"/>`
    + bowLine(`M${-h} ${top + .6}Q0 ${top + 3.6} ${h} ${top + .6}`, bowShade(c, .5), .5, .8)
    + bowLine(`M${-h} ${bot}Q0 ${bot + 3} ${h} ${bot}`, bowShade(c, -.5), .4, .8) + '</g>';
}

/**
 * @param {{color: string, matte?: boolean}} rb ribbon from js/library.js
 * @param {number} [band] width of the bare bundle the ribbon wraps; 0 = no band (over a wrap)
 * @returns {string} SVG fragment centred on the knot; band and tails first, so the loops and knot sit over them
 */
function bowSvg(rb, band = 0) {
  const c = rb.color, satin = !rb.matte;
  const defs = '<defs>'
    + bowGrad('bowLoop', bowShade(c, .28), bowShade(c, -.22), 1, 1)
    + bowGrad('bowInside', bowShade(c, -.5), bowShade(c, -.22), 1, 1)
    + bowGrad('bowTail', bowShade(c, .12), bowShade(c, -.3), .3, 1)
    + bowGrad('bowTailBack', bowShade(c, -.18), bowShade(c, -.42), .3, 1)
    + bowGrad('bowKnot', bowShade(c, .25), bowShade(c, -.35), 1, .6)
    // the loop's own box: the knot is at its right edge, also inside the mirrored loop, so one gradient serves both
    + `<linearGradient id="bowPinch" x1="1" y1="0" x2="0.45" y2="0"><stop offset="0" stop-color="${bowShade(c, -.6)}" stop-opacity=".55"/>`
    + `<stop offset="1" stop-color="${bowShade(c, -.6)}" stop-opacity="0"/></linearGradient>`
    + `<linearGradient id="bowBand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${bowShade(c, .15)}"/>`
    + `<stop offset="1" stop-color="${bowShade(c, -.35)}"/></linearGradient></defs>`;
  const dark = bowShade(c, -.45);
  // .bow-tails swings as one (js/motion.js); each tail keeps its own mirror transform inside
  return defs + (band > 0 ? bowBand(band, c) : '')
    + `<g class="bow-tails">${BOW_TAILS.map(t => bowTail(t, satin)).join('')}</g>` + bowLoop(1, c, satin) + bowLoop(-1, c, satin)
    + '<g class="bow-knot"><path d="M-6 -7C-2 -8.5 2 -8.5 6 -7C7.5 -2 7.5 3 6 7C2 8.5 -2 8.5 -6 7C-7.5 3 -7.5 -2 -6 -7Z" fill="url(#bowKnot)"/>'
    + bowLine('M-3 -7C-4 -2 -4 3 -3 7.5M2.5 -7C3.5 -2 3.5 3 2.5 7.5', dark, .35, .9)
    + (satin ? bowLine('M-4 -5.5C-1 -6.5 2 -6.5 4 -5.5', '#fff', .4, 1.1, 'bow-sheen') : '') + '</g>';
}

if (typeof module !== 'undefined') module.exports = { bowSvg };
