// Builds a WebGL-stage bouquet in node the way index.html does with the spiral on: spiral-spike.js, the dome and
// wrap-geom code, then paper-sheets.js and stem-swirl.js (skipped when BARE is set), then spiralSpikePatch().
// The address is SPIRAL_SEARCH (default '?spiral=1'), read once on the first require.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const repo = path.join(__dirname, '..', '..');
const g = globalThis;
const js = f => require(path.join(repo, 'js', f));

g.location = { search: process.env.SPIRAL_SEARCH ?? '?spiral=1' };
g.window = g;
js('spiral-spike.js');
Object.assign(g, js('head-shapes-data.js'), js('head-shape.js'), js('stage-size.js'), js('head-pose.js'));
const dome = js('dome-pack.js');
g.domePackHeads = dome.domePackHeads;
/* a classic script, as the page loads it: its own calls (wrapGeomPaperShape → wrapGeomShapeOf …) then go through the
   globals the overlays replace. Required as a module they went to its module-local functions, and the paper was built
   on the cone the page no longer uses */
vm.runInThisContext(fs.readFileSync(path.join(repo, 'js', 'wrap-geom.js'), 'utf8'), { filename: 'js/wrap-geom.js' });
// its constants are top-level consts of the script, which tests read off globalThis: mirror them, as they are.
for (const k of ['WRAP_GEOM', 'WRAP_GEOM_TIE_R', 'WRAP_GEOM_STEM_BOTTOM', 'WRAP_GEOM_PAPER_BOTTOM', 'WRAP_GEOM_UV_U', 'WRAP_GEOM_UV_V']) {
  g[k] = vm.runInThisContext(k);
}
if (!process.env.BARE) {
  js('paper-sheets.js');
  js('stem-swirl.js');
}
g.spiralSpikePatch();

const { LIBRARY } = js('library.js');
const { SHOP } = js('shop.js');
const { applyShop } = js('catalog.js');
const { domeHeadSize } = js('dome.js');
const kinds = applyShop(LIBRARY, SHOP).kinds;

function stageFor(preset) {
  const items = typeof preset === 'number' ? SHOP.presets[preset].items : preset.items;
  let id = 0;
  const stems = Object.entries(items).flatMap(([kind, n]) => Array.from({ length: n }, () => ({ id: ++id, kind, rot: 0, manual: false })));
  const size = k => domeHeadSize(k) * .75;
  const scaleOf = s => g.headPoseScale(s.id);
  const packed = dome.domePack(stems, kinds, { headSize: size, scaleOf }).stems;
  const R = dome.domePackRadius(packed, kinds, k => domeHeadSize(k), scaleOf);
  const heads = g.headPoseApply(g.domePackHeads(packed, kinds, R, size, scaleOf), 1);
  const seated = g.wrapGeomSeatGreens(heads, R);
  const paper = g.wrapGeomPaper(seated, R);
  const segs = g.wrapGeomStems(seated, R, g.WRAP_GEOM_STEM_BOTTOM * R);
  const mesh = g.spiralSpikeStemMesh ? g.spiralSpikeStemMesh(segs) : null;
  return { heads, R, seated, paper, segs, mesh };
}

module.exports = { stageFor, SHOP };
