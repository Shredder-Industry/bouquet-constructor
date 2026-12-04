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
 *   null: no paper («Без упаковки»). A catalogue wrap without a style of its own keeps its colour in the plain white
 *   paper's style; a key not in the catalogue (an old link) draws the first styled wrap the shop sells */
export function lookOfWrap(key, wraps) {
  if (key === NO_WRAP) return null;
  if (wraps[key]?.front) return { key, color: wraps[key].front, ...(WRAP_STYLE[key] || WRAP_STYLE[FALLBACK_WRAP]) };
  const styled = Object.keys(wraps).find(k => WRAP_STYLE[k] && wraps[k].front);
  const any = styled || Object.keys(wraps).find(k => wraps[k].front);
  return any ? { key: any, color: wraps[any].front, ...(WRAP_STYLE[any] || WRAP_STYLE[FALLBACK_WRAP]) } : null;
}

/** @param {string} key a ribbons key @param {object} ribbons the catalogue's ribbons
 * @returns {{key: string, color: string, matte: boolean}} an unknown key gets the catalogue's first ribbon */
export function lookOfRibbon(key, ribbons) {
  const known = ribbons[key] ? key : Object.keys(ribbons)[0];
  return { key: known, color: ribbons[known].color, matte: Boolean(ribbons[known].matte) };
}
