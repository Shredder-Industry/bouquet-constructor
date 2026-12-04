/* The phone builder's catalogue panel (docs/superpowers/specs/2026-12-04-mobile-sheet-design.md): the bouquet fills the
   screen above it, the panel slides between three heights — peek (handle and tabs), half (the default: the bouquet keeps
   the top ~55%), full (a strip of the bouquet stays on top). Heights are without the order bar under the panel.
   Pure helpers on top; initSheet wires them to the page. Classic script in an IIFE (helpers private,
   tests/scripts.test.js); module.exports in Node tests. */

(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports && typeof window === 'undefined';

  const SHEET = Object.freeze({
    PEEK_H: 92,        // handle 20 + tabs 48 + air, px
    HALF_SHARE: .45,   // × the screen height
    FULL_GAP: 96,      // the bouquet strip left above the full panel, px
    FLICK_V: .5,       // px/ms: a release faster than this moves one position on
  });
  const ORDER = ['peek', 'half', 'full'];

  /** @param {number} viewH the screen height @param {number} barH the order bar's height
   * @returns {{peek: number, half: number, full: number}} the panel's heights, px, peek <= half <= full */
  function sheetHeights(viewH, barH) {
    const peek = SHEET.PEEK_H;
    const full = Math.max(peek, Math.round(viewH - SHEET.FULL_GAP - barH));
    const half = Math.min(full, Math.max(peek, Math.round(viewH * SHEET.HALF_SHARE)));
    return { peek, half, full };
  }

  /** @param {number} h the panel's height at release @param {number} v its speed, px/ms, > 0 while it grows
   * @param {{peek: number, half: number, full: number}} heights @returns {'peek'|'half'|'full'} */
  function sheetSnap(h, v, heights) {
    let i = 0;
    ORDER.forEach((pos, j) => { if (Math.abs(heights[pos] - h) < Math.abs(heights[ORDER[i]] - h)) i = j; });
    if (Math.abs(v) > SHEET.FLICK_V) i = Math.min(ORDER.length - 1, Math.max(0, i + Math.sign(v)));
    return ORDER[i];
  }

  /** @param {'peek'|'half'|'full'} pos where the panel is @param {string} [prev] where it was before
   * @returns {'peek'|'half'|'full'} where a tap on the handle sends it: peek → half → full → half → peek */
  function sheetTapNext(pos, prev) {
    if (pos === 'peek') return 'half';
    if (pos === 'full') return 'half';
    return prev === 'full' ? 'peek' : 'full';
  }

  root.SHEET = SHEET;
  root.sheetHeights = sheetHeights;
  root.sheetSnap = sheetSnap;
  root.sheetTapNext = sheetTapNext;
  if (inNode) module.exports = { SHEET, sheetHeights, sheetSnap, sheetTapNext };
})(typeof window !== 'undefined' ? window : globalThis);
