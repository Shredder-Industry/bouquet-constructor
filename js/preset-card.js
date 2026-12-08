/* The picture on a ready-bouquet card (js/app.js, «Готовые»): the bouquet itself, shot on a clear background from the
   3D stage (tools/preset-shots.html → npm run prep:presets → assets/presets/<id>.webp, sizes in js/preset-shots.js).
   A bouquet without a shot yet keeps the round flower photos. Classic script, see js/order.js. */

const PRESET_SHOT_DIR = 'assets/presets';
const escAttr = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** @param {{id?: string}} preset @param {Object<string, {w: number, h: number}>} shots @returns {string|null} */
function presetShot(preset, shots) {
  const size = preset.id && Object.hasOwn(shots, preset.id) ? shots[preset.id] : null;
  if (!size) return null;
  return `<img class="cshot-img" src="${PRESET_SHOT_DIR}/${escAttr(preset.id)}.webp" alt="" loading="lazy"`
    + ` width="${Number(size.w)}" height="${Number(size.h)}">`;
}

if (typeof module !== 'undefined') module.exports = { presetShot };
