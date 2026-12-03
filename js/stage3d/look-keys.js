/* Which paper and ribbon the WebGL stage draws for a catalogue key (js/library.js wraps / ribbons). Pure, no three.js:
   the colours come from the catalogue, the rest of a material from WRAP_STYLE (values tried on the stage 2 wrap trial).
   One paper shape for every wrap; colour, grain, roughness, sheen and a little bump tell them apart. */

/* tex: the grain drawn in js/stage3d/looks.js; glow: a little of the paper's own colour — the front of the cone faces
   away from the sun, and without it white paper reads grey and graphite black */
export const WRAP_STYLE = {
  kraft: { tex: 'kraft', roughness: .95, bump: .3, glow: .22 },
  white: { tex: 'white', roughness: .9, bump: .1, glow: .3 },
  powder: { tex: 'felt', roughness: 1, bump: .12, glow: .22, sheen: .5 },
  graphite: { tex: 'graphite', roughness: .78, bump: .15, glow: .3 },
};
const FALLBACK_WRAP = 'white';
const NO_WRAP = 'none';

/** @param {string} key a wraps key @param {object} wraps the catalogue's wraps
 * @returns {{key: string, color: string, tex: string, roughness: number, bump: number, glow: number, sheen?: number}|null}
 *   null: no paper («Без упаковки»). A key the stage has no style for (an old link) draws white paper */
export function lookOfWrap(key, wraps) {
  if (key === NO_WRAP) return null;
  const known = WRAP_STYLE[key] && wraps[key] ? key : FALLBACK_WRAP;
  return { key: known, color: wraps[known].front, ...WRAP_STYLE[known] };
}

/** @param {string} key a ribbons key @param {object} ribbons the catalogue's ribbons
 * @returns {{key: string, color: string, matte: boolean}} an unknown key gets the catalogue's first ribbon */
export function lookOfRibbon(key, ribbons) {
  const known = ribbons[key] ? key : Object.keys(ribbons)[0];
  return { key: known, color: ribbons[known].color, matte: Boolean(ribbons[known].matte) };
}
