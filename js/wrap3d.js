/* Where the wrap photo lies under the 3D bouquet (stage 3): the flower heads keep their size (js/dome.js domeHeadSize),
   the photo is scaled and moved so that its opening (js/library.js WRAP_VIEWS, marked on tools/wrap-calibrate.html) sits on
   the rim of the cap. From the side the photo is drawn twice: whole behind the flowers, and its front edge — the paper
   below the front half of the opening — over them. The size s…xl follows the dome; the drawn opening is always the rim ×
   WRAP3D_MARGIN, so at a size step only the picture changes. Pure functions. Classic script, see js/order.js. */

const WRAP3D_MARGIN = 1.08;      // the drawn opening's half-width for the rim's radius: the paper stands just outside the cap
const WRAP3D_FLOOR = .7;         // the paper never shrinks below this share of the smallest size's own rim
const WRAP3D_RIM_PAST = .7;      // the rim lies this share of the biggest head's radius past the outermost head centres
const WRAP3D_OUTER = .85;        // heads this far out (share of the outermost) make the rim's ring, its height
const WRAP3D_ROSE = 86;          // a size's own rim: a dome of that many roses (js/dome.js: a 7 cm rose is 86 units)
const WRAP3D_BOW = .34;          // the bow's width for the photo's width

const wrap3dDomeRadius = typeof domeRadius === 'function' ? domeRadius : require('./dome.js').domeRadius;
const wrap3dCap = typeof DOME_CAP === 'number' ? DOME_CAP : require('./dome.js').DOME_CAP;
const wrap3dProject = typeof camProject === 'function' ? camProject : require('./camera.js').camProject;
const wrap3dElev = typeof CAM_ELEV === 'number' ? CAM_ELEV : require('./camera.js').CAM_ELEV;
const WRAP3D_RAD = Math.PI / 180;
const wrap3dF1 = v => v.toFixed(1);

/** the rim a size of the wrap is made for: a dome of `flowers` roses @returns {number} scene units */
function wrap3dNominalRim(flowers) {
  const R = wrap3dDomeRadius(Array(flowers).fill(WRAP3D_ROSE));
  return R * Math.sin(wrap3dCap * WRAP3D_RAD) + WRAP3D_RIM_PAST * WRAP3D_ROSE / 2;
}

/**
 * The cap's rim on screen: its centre (the ring of outer heads, over the binding) and its radius in plan.
 * @param {Array<{x: number, y: number, z: number, r: number}>} heads flower heads round the binding (js/dome.js domeHead)
 * @param {'side'|'top'} view @returns {{cx: number, cy: number, r: number} | null} null without flowers
 */
function wrap3dRim(heads, view) {
  if (!heads.length) return null;
  const reach = Math.max(...heads.map(h => Math.hypot(h.x, h.z)));
  const ring = heads.filter(h => Math.hypot(h.x, h.z) >= reach * WRAP3D_OUTER);
  const y = ring.reduce((s, h) => s + h.y, 0) / ring.length;
  const c = wrap3dProject({ x: 0, y, z: 0 }, view);
  return { cx: c.x, cy: c.y, r: reach + WRAP3D_RIM_PAST * Math.max(...heads.map(h => h.r)) };
}

/**
 * @param {{sizes: Array<{key: string, flowers: number}>}} views a wrap's photos (js/library.js WRAP_VIEWS)
 * @param {number} rimR the rim's radius; not a number (no flowers) → the smallest size
 * @param {string|null} keep the size drawn now, kept while a bud is dragged (the paper must not flicker)
 * @returns {string} the size's key
 */
function wrap3dPick(views, rimR, keep) {
  if (keep && views.sizes.some(s => s.key === keep)) return keep;
  if (!(rimR > 0)) return views.sizes[0].key;
  const off = s => Math.abs(Math.log(rimR / wrap3dNominalRim(s.flowers)));
  return views.sizes.reduce((best, s) => (off(s) < off(best) ? s : best)).key;
}

/**
 * Where the photo of a size lies, in scene units.
 * @param {object} views @param {string} sizeKey @param {'side'|'top'} view
 * @param {{cx: number, cy: number, r: number} | null} rim null (no flowers): the smallest paper over the binding
 * @returns {{href: string, x: number, y: number, width: number, height: number, lip: string|null, tie: {x, y}|null,
 *   outline: Array<[number, number]>, box: {x, y, width, height}, open: {cx, cy, rx, ry} | {cx, cy, r}, sink: number}}
 *   open: the drawn opening; sink: how far the paper is raised round a
 *   dome smaller than its floor, so the dome sits deeper in it (0 normally)
 */
function wrap3dPlace(views, sizeKey, view, rim) {
  const size = views.sizes.find(s => s.key === sizeKey) || views.sizes[0], v = size[view];
  const floor = WRAP3D_FLOOR * wrap3dNominalRim(views.sizes[0].flowers);
  const at = rim || { ...(c => ({ cx: c.x, cy: c.y }))(wrap3dProject({ x: 0, y: 0, z: 0 }, view)), r: floor };
  const r = Math.max(at.r, floor);
  const width = r * WRAP3D_MARGIN / (view === 'side' ? v.open.rx : v.open.r), height = width * v.h / v.w;
  const ry = view === 'side' ? v.open.ry * height : 0;
  const sink = view === 'side' && r > at.r ? Math.max(0, (ry - at.r * Math.sin(wrap3dElev * WRAP3D_RAD)) / 2) : 0;
  const cy = at.cy - sink, x = at.cx - v.open.cx * width, y = cy - v.open.cy * height;
  const outline = v.outline.map(([px, py]) => [x + px * width, y + py * height]);
  const xs = outline.map(p => p[0]), ys = outline.map(p => p[1]);
  const box = { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
  let lip = null, tie = null;
  if (view === 'side') {
    const rx = v.open.rx * width, cx = at.cx, f = wrap3dF1;
    lip = `M${f(x)} ${f(cy)}L${f(cx - rx)} ${f(cy)}A${f(rx)} ${f(ry)} 0 0 0 ${f(cx + rx)} ${f(cy)}`
      + `L${f(x + width)} ${f(cy)}L${f(x + width)} ${f(y + height)}L${f(x)} ${f(y + height)}Z`;
    tie = { x: x + v.tie.x * width, y: y + v.tie.y * height };
  }
  const open = view === 'side' ? { cx: at.cx, cy, rx: v.open.rx * width, ry } : { cx: at.cx, cy, r: v.open.r * width };
  return { href: v.src, x, y, width, height, lip, tie, outline, box, open, sink };
}

/**
 * The bow photo, its knot on the paper's tie, sized with the paper.
 * @param {{src: string, w: number, h: number, knot: {x: number, y: number}}} ribbon a ribbon's photo (js/library.js RIBBON_VIEWS)
 * @param {{tie: {x, y}, width: number}} place the side view's wrap3dPlace
 * @returns {{href: string, x: number, y: number, width: number, height: number}}
 */
function wrap3dBow(ribbon, place) {
  const width = place.width * WRAP3D_BOW, height = width * ribbon.h / ribbon.w;
  return { href: ribbon.src, x: place.tie.x - ribbon.knot.x * width, y: place.tie.y - ribbon.knot.y * height, width, height };
}

if (typeof module !== 'undefined') module.exports = { WRAP3D_MARGIN, WRAP3D_FLOOR, wrap3dNominalRim, wrap3dRim, wrap3dPick, wrap3dPlace, wrap3dBow };
