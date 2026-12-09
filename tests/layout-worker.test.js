// The layout worker (js/layout-worker.js) lays a bouquet out exactly as the page does: it loads the page's own scripts
// up to js/scene3d.js, as js/layout-client.js hands them over, and patches the spiral where index.html does.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const repo = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
const pageScripts = [...html.matchAll(/<script src="(js\/[^"]+\.js)"><\/script>/g)].map(m => m[1]);
const upto = pageScripts.indexOf('js/scene3d.js');
const SEARCH = '';

/* a classic global scope like the page's or the worker's: window is the global, location.search the page's */
function scope() {
  const g = { location: { search: SEARCH }, console, URLSearchParams, setTimeout, clearTimeout, performance, structuredClone };
  g.self = g; g.window = g; g.globalThis = g;
  return vm.createContext(g);
}
const run = (ctx, file) => vm.runInContext(fs.readFileSync(path.join(repo, file), 'utf8'), ctx, { filename: file });

/* the worker, as a browser runs it: importScripts reads the page's scripts, postMessage hands its answers here */
function startWorker() {
  const ctx = scope(), out = [];
  ctx.importScripts = (...urls) => urls.forEach(u => run(ctx, new URL(u).pathname.slice(1)));
  ctx.postMessage = data => out.push(structuredClone(data));
  run(ctx, 'js/layout-worker.js');
  const send = data => ctx.onmessage({ data: structuredClone(data) });
  const scripts = pageScripts.slice(0, upto + 1).map(s => `http://page.test/${s}`);
  return { out, send, scripts };
}

/* the page: its scripts in its order, spiralSpikePatch() where index.html runs it */
function page() {
  const ctx = scope();
  for (const s of pageScripts.slice(0, upto + 1)) {
    if (s === 'js/scene3d.js') vm.runInContext('spiralSpikePatch()', ctx);
    try { run(ctx, s); } catch (err) { /* the splash wants a document: the page's layout does not need it */ }
  }
  return ctx;
}

const SCENES = { stage: { tiltMax: 68, headPow: 1, headScale: .75 }, size: { tiltMax: 68, headPow: 1 } };

test('the worker says it is ready once the scripts are in', () => {
  const w = startWorker();
  w.send({ type: 'init', scripts: w.scripts, scenes: SCENES });
  assert.deepEqual(w.out, [{ type: 'ready' }]);
});

test("the worker's layout of a bouquet is the page's own, to the last digit", () => {
  const w = startWorker();
  w.send({ type: 'init', scripts: w.scripts, scenes: SCENES });
  const p = page();
  const lay = vm.runInContext(`(() => {
    const C = applyShop(LIBRARY, SHOP), kinds = Object.keys(C.kinds);
    const scenes = ${JSON.stringify(SCENES)};
    const stage = createScene3d({ ...C, library: LIBRARY }, scenes.stage), size = createScene3d({ ...C, library: LIBRARY }, scenes.size);
    const stems = stage.arrange(Array.from({ length: 24 }, (_, i) => ({ id: i + 1, kind: kinds[i % kinds.length], rot: 0, manual: false })), 2);
    const opts = { seed: 2, wrapped: true, place: {} };
    return { stems, opts, stage: stage.layout3d(stems, opts), size: size.layout3d(stems, opts) };
  })()`, p);
  w.send({ id: 1, scene: 'stage', stems: lay.stems, opts: lay.opts });
  w.send({ id: 2, scene: 'size', stems: lay.stems, opts: lay.opts });
  const [, stage, size] = w.out;
  assert.equal(stage.id, 1);
  assert.equal(JSON.stringify(stage.layout), JSON.stringify(lay.stage));
  assert.equal(JSON.stringify(size.layout), JSON.stringify(lay.size));
  assert.ok(stage.layout.heads.length === 24 && stage.layout.paperHeads.length === 24);
});

test('a layout that throws answers with its error; a broken init says it failed', () => {
  const w = startWorker();
  w.send({ type: 'init', scripts: w.scripts, scenes: SCENES });
  w.send({ id: 7, scene: 'nowhere', stems: [], opts: {} });
  assert.equal(w.out[1].id, 7);
  assert.equal(typeof w.out[1].error, 'string');
  const bad = startWorker();
  bad.send({ type: 'init', scripts: [], scenes: SCENES });
  assert.equal(bad.out[0].type, 'failed');
});
