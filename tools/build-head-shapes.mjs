/* Builds js/head-shapes-data.js: for every flower kind a sparse outline of its real model (assets/flowers/mesh/<kind>-mid.glb),
   in the frame the stage draws the head in. Later stages lay the dome out and shrink-wrap the paper on these points.
   headShapeFrame repeats what js/stage3d/heads.js measure + prepare do to a model, and finds each flower's own axis
   (tools/bloom-axis.mjs): the stage turns it onto the stem, so the outline is written in that turned frame.
   Usage: node tools/build-head-shapes.mjs [extraGreeneryKind ...]
   Extra kinds are greenery whose model exists but whose library entry does not yet (leaf_pitt before it is in the catalogue). */
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readGlb } from './glb-read.mjs';
import { bloomAxis } from './bloom-axis.mjs';

const require = createRequire(import.meta.url);
const { BLOOM_CUT_SHARE, photoTipOf } = require('../js/bloom-cut.js');
const { LIBRARY } = require('../js/library.js');

const OUT = fileURLToPath(new URL('../js/head-shapes-data.js', import.meta.url));
const MODEL_LEVEL = 'mid';
const ANGLE_BINS = 24, HEIGHT_BINS = 12;
const MIN_OUTLINE = 100, MAX_HEIGHT_BINS = 96;
const DECIMALS = 3;
/* axes set by eye where the search is fooled, each checked from four sides in docs/mockups/axis-probe.html: rose_cream is
   open on one side only, its axis tips ~40° back; the flat discs (sunflower, chrysanthemum) face along the direction their petals spread least (their disc's normal) */
const tiltBack = deg => [0, Math.cos(deg * Math.PI / 180), -Math.sin(deg * Math.PI / 180)];
export const AXIS_BY_EYE = { rose_cream: tiltBack(40),
  sunflower: [-.018, .966, -.258], chrysanthemum: [0, .875, -.485] };
const NO_CUT_SLACK = .03;   // × the height: without a bloom cut, vertices below the cut minus this are dropped

/* the model's vertices turned back by the photo's tip about X (heads.js measure's `tip`; photoTipOf: 3/4 unless the file says) */
function tipped(positions, tip) {
  const c = Math.cos(-tip), s = Math.sin(-tip), out = [];
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    out.push([x, c * y - s * z, s * y + c * z]);
  }
  return out;
}

function boxOf(points) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const p of points) for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], p[a]); max[a] = Math.max(max[a], p[a]); }
  return { min, max };
}

/**
 * @param {{positions: Float32Array, triangles: Uint32Array, bloomCutY: number|null, photoTip?: number|null}} glb readGlb's
 * @param {boolean} filler greenery: kept whole, its middle (not the bloom's) on the head's place
 * @param {number[]|null} byEye the bloom's unit axis set by eye (AXIS_BY_EYE), else found by tools/bloom-axis.mjs
 * @returns {{points: number[][], width: number, triangles: number[][]}} the model's vertices with the bloom's (greenery's
 *   sprig's) pivot at 0, triangles as index triples into points, width = the bloom box's wider side
 */
export function headShapeFrame(glb, filler, byEye = null) {
  const tippedAll = tipped(glb.positions, photoTipOf({ photoTip: glb.photoTip ?? undefined })), whole = boxOf(tippedAll);
  const height = whole.max[1] - whole.min[1];
  const cut = glb.bloomCutY ?? whole.max[1] - height * BLOOM_CUT_SHARE;
  const inBloom = tippedAll.map(p => p[1] >= cut);
  /* greenery is a sprig kept whole on +Y; a flower's bloom axis is turned onto +Y */
  const axis = filler ? [0, 1, 0] : byEye ? byEye.map(v => v / Math.hypot(...byEye)) : bloomAxis(tippedAll.filter((_, i) => inBloom[i]));
  const all = tippedAll.map(p => alignToUp(p, axis));
  const bloom = boxOf(all.filter((_, i) => inBloom[i]));
  const centre = bloom.min.map((v, a) => (v + bloom.max[a]) / 2);
  const pivot = filler ? [centre[0], (centre[1] + bloom.min[1]) / 2, centre[2]] : centre;
  const floor = filler || glb.bloomCutY !== null ? -Infinity : cut - height * NO_CUT_SLACK;
  const remap = new Map(), points = [];
  all.forEach((p, i) => {
    if (tippedAll[i][1] < floor) return;
    remap.set(i, points.length);
    points.push([p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2]]);
  });
  const triangles = [];
  for (let t = 0; t < glb.triangles.length; t += 3) {
    const tri = [glb.triangles[t], glb.triangles[t + 1], glb.triangles[t + 2]].map(i => remap.get(i));
    if (tri.every(i => i !== undefined)) triangles.push(tri);
  }
  const width = Math.max(bloom.max[0] - bloom.min[0], bloom.max[2] - bloom.min[2]) || 1;
  return { points, width, triangles, axis };
}

/* p turned by the shortest rotation that takes the unit vector a onto +Y (THREE.Quaternion.setFromUnitVectors(a, UP)) */
export function alignToUp(p, a) {
  const k = [a[2], 0, -a[0]], s = Math.hypot(k[0], k[2]), c = a[1];   // axis a × UP, sin and cos of the angle
  if (s < 1e-9) return c > 0 ? p.slice() : [p[0], -p[1], -p[2]];
  const u = [k[0] / s, 0, k[2] / s], d = u[0] * p[0] + u[2] * p[2];
  const cr = [u[1] * p[2] - u[2] * p[1], u[2] * p[0] - u[0] * p[2], u[0] * p[1] - u[1] * p[0]];
  return [0, 1, 2].map(i => p[i] * c + cr[i] * s + u[i] * d * (1 - c));   // Rodrigues
}

/* the outline: the farthest point from the Y axis in each of ANGLE_BINS × heightBins cells, plus the highest and lowest point */
function outlineWith(points, heightBins) {
  const { min, max } = boxOf(points), span = max[1] - min[1] || 1;
  const cells = new Map();
  for (const p of points) {
    const r = Math.hypot(p[0], p[2]);
    const a = Math.min(ANGLE_BINS - 1, Math.floor((Math.atan2(p[2], p[0]) + Math.PI) / (2 * Math.PI) * ANGLE_BINS));
    const h = Math.min(heightBins - 1, Math.floor((p[1] - min[1]) / span * heightBins));
    const key = h * ANGLE_BINS + a, had = cells.get(key);
    if (!had || r > had.r) cells.set(key, { r, p });
  }
  const top = points.reduce((b, p) => (p[1] > b[1] ? p : b)), bottom = points.reduce((b, p) => (p[1] < b[1] ? p : b));
  return [...new Set([...[...cells.values()].map(c => c.p), top, bottom])];
}

/* HEIGHT_BINS bins, doubled while a thin sprig (lavender) leaves too few cells filled to outline it */
export function headShapeOutline(points) {
  let bins = HEIGHT_BINS, out = outlineWith(points, bins);
  while (out.length < MIN_OUTLINE && bins < MAX_HEIGHT_BINS) out = outlineWith(points, bins *= 2);
  return out;
}

const flat = points => points.flatMap(p => p.map(v => Number(v.toFixed(DECIMALS))));

async function main() {
  const shapes = {};
  const extra = process.argv.slice(2).filter(kind => !LIBRARY.flowers[kind]).map(kind => [kind, { filler: true }]);
  for (const [kind, flower] of [...Object.entries(LIBRARY.flowers), ...extra]) {
    const glb = await readGlb(fileURLToPath(new URL(`../assets/flowers/mesh/${kind}-${MODEL_LEVEL}.glb`, import.meta.url)));
    const frame = headShapeFrame(glb, Boolean(flower.filler), AXIS_BY_EYE[kind] ?? null);
    shapes[kind] = { width: Number(frame.width.toFixed(DECIMALS)), axis: frame.axis.map(v => Number(v.toFixed(4))), points: flat(headShapeOutline(frame.points)) };
  }
  const body = Object.entries(shapes).map(([k, s]) => `  ${k}: {width: ${s.width}, axis: [${s.axis.join(',')}], points: [${s.points.join(',')}]},`).join('\n');
  await writeFile(OUT, `/* Generated by tools/build-head-shapes.mjs from assets/flowers/mesh/<kind>-${MODEL_LEVEL}.glb: do not edit.
   Per flower kind a sparse outline of its model in the stage's head frame (js/stage3d/heads.js: tipped back, the bloom's
   centre at 0, +Y along the stem's head): flat x,y,z, and the width the stage scales it by. axis: the bloom's own axis in the
   tipped-back model (tools/bloom-axis.mjs), which the stage turns onto the stem. Classic script; module.exports in Node. */
const HEAD_SHAPES = {
${body}
};

if (typeof module !== 'undefined') module.exports = { HEAD_SHAPES };
`);
  console.log(`wrote ${OUT}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
