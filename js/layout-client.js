/* The page's side of js/layout-worker.js: the bouquet's layout worked out off the page's thread. createLayoutWorker
   hands each worker the page's own classic scripts up to js/scene3d.js, so its layouts are the page's own; null where
   there is no worker (an old browser, a page without those scripts): the app then lays out on its own thread as before.
   One worker per scene, so the stage's layout never waits behind the size pill's. A worker that fails (a script did
   not load, an error in a layout) rejects every call from then on, and the app falls back the same way.
   Classic script in an IIFE (tests/scripts.test.js). */

(function (root) {
  const WORKER_URL = 'js/layout-worker.js';

  /* one worker laying out with one scene's options; null when it cannot start */
  function startOne(scripts, name, options) {
    let worker;
    try { worker = new Worker(WORKER_URL + root.location.search); } catch (err) { return null; }
    const calls = new Map();
    let nextId = 1, broken = null;
    const fail = err => {
      if (broken) return;
      broken = err;
      console.warn(`layout worker (${name}): laying out on the page instead`, err);
      calls.forEach(call => call.reject(err));
      calls.clear();
      worker.terminate();
    };
    worker.onmessage = ({ data }) => {
      if (data.type === 'failed') return fail(new Error(data.message));
      if (data.type === 'ready') return;
      const call = calls.get(data.id);
      if (!call) return;
      calls.delete(data.id);
      if (data.error) fail(new Error(data.error)); else call.resolve(data.layout);
    };
    worker.onerror = e => { e.preventDefault(); fail(new Error(e.message || 'the layout worker failed')); };
    worker.postMessage({ type: 'init', scripts, scenes: { [name]: options } });
    return (stems, opts) => {
      if (broken) return Promise.reject(broken);
      const id = nextId++;
      return new Promise((resolve, reject) => {
        calls.set(id, { resolve, reject });
        worker.postMessage({ id, scene: name, stems, opts });
      });
    };
  }

  /**
   * @param {{[name: string]: object}} scenes createScene3d options by name, the scenes the page lays out with
   * @returns {{layout: (scene: string, stems: object[], opts: object) => Promise<object>}|null} layout: scene's layout3d
   */
  function createLayoutWorker(scenes) {
    if (typeof Worker !== 'function' || typeof document === 'undefined') return null;
    const scripts = [...document.querySelectorAll('script[src]')]
      .filter(s => !s.type || s.type === 'text/javascript').map(s => s.src);
    const upto = scripts.findIndex(src => /\/js\/scene3d\.js(\?|$)/.test(src));
    if (upto < 0) return null;
    const workers = new Map();
    for (const [name, options] of Object.entries(scenes)) {
      const one = startOne(scripts.slice(0, upto + 1), name, options);
      if (!one) return null;
      workers.set(name, one);
    }
    return {
      layout(scene, stems, opts) {
        const one = workers.get(scene);
        return one ? one(stems, opts) : Promise.reject(new Error(`no layout worker for ${scene}`));
      },
    };
  }

  root.createLayoutWorker = createLayoutWorker;
})(typeof window !== 'undefined' ? window : globalThis);
