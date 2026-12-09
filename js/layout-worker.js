/* The bouquet's layout (js/scene3d.js layout3d) worked out off the page's thread: a tap on «+» laid the dome out on the
   page's own thread, 0.4–0.7 s on a laptop with 44 stems, and nothing moved meanwhile. The page (js/layout-client.js)
   hands this worker its own classic scripts up to js/scene3d.js, in its order, and the scenes it lays out with; this
   worker loads them as the page does (spiralSpikePatch() before js/scene3d.js, as index.html runs it), so a layout here
   is the very one the page would work out. Started with the page's query (the spiral's knobs read location.search).
   Messages in: {type: 'init', scripts: string[], scenes: {[name]: createScene3d options}}, then {id, scene, stems, opts};
   out: {type: 'ready'} or {type: 'failed', message}, then {id, layout} or {id, error}. */

self.window = self;   // the scripts hang their names on window

let scenes = null;

/* a script the layout does not need may want a page (the splash): it fails here alone; a missing one fails the init */
function load(src) {
  try { importScripts(src); } catch (err) { /* not one the layout needs: createScene3d below says if one was */ }
}

function init({ scripts, scenes: options }) {
  for (const src of scripts) {
    if (/\/js\/scene3d\.js(\?|$)/.test(src) && typeof spiralSpikePatch === 'function') spiralSpikePatch();
    load(src);
  }
  const catalog = applyShop(LIBRARY, SHOP);
  scenes = Object.fromEntries(Object.entries(options).map(([name, opts]) => [name, createScene3d({ ...catalog, library: LIBRARY }, opts)]));
}

self.onmessage = ({ data }) => {
  if (data.type === 'init') {
    try {
      init(data);
      postMessage({ type: 'ready' });
    } catch (err) {
      postMessage({ type: 'failed', message: String((err && err.message) || err) });
    }
    return;
  }
  const { id, scene, stems, opts } = data;
  try {
    postMessage({ id, layout: scenes[scene].layout3d(stems, opts) });
  } catch (err) {
    postMessage({ id, error: String((err && err.message) || err) });
  }
};
