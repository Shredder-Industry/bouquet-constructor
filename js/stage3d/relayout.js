/* When the WebGL stage lays the bouquet out again. The layout depends on the stems and on whether there is paper at all
   (greenery is seated over the paper's edge only when wrapped: js/scene3d.js layout3d), so a change of either lays out
   again; a new paper or ribbon of the same kind only swaps materials. Pure, no three import: tests read it. */

/** @param {boolean|undefined} before wrapped as last laid out @param {{wrap?: string}} look @returns {boolean} the look's wrapped
 * flag; a look that says nothing about the wrap keeps the last one */
export function relayoutWrapped(before, look) {
  return look && look.wrap !== undefined ? look.wrap !== 'none' : before ?? true;
}

/** @param {{stems: object[], wrapped: boolean}|null} shown what was laid out last @param {object[]} stems
 * @param {boolean} wrapped @returns {boolean} true when the layout is out of date */
export function relayoutNeeded(shown, stems, wrapped) {
  return !shown || shown.stems !== stems || shown.wrapped !== wrapped;
}
