/* What the WebGL stage clears to: its flat warm tone, or nothing at all when the shop shows its own backdrop behind the
   bouquet (SHOP.stage.transparent). Apart from world.js so Node tests can read it without three.js. */

export const BACKGROUND = '#f3eee9';

/** @param {boolean} transparent @returns {{color: string, alpha: number}} */
export const stageClear = transparent => ({ color: BACKGROUND, alpha: transparent ? 0 : 1 });
