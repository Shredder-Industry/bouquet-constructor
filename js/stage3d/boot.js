/* Loads the WebGL stage only for ?engine=webgl; the other modes never fetch three.js. Says how it went with an event:
   'stage3d-ready' (window.stage3d holds createStage3d) or 'stage3d-failed' (js/app.js shows its error screen).
   window.stage3dRetry() tries again with a fresh URL, so a module that failed to download is fetched anew. */
let tries = 0;
async function loadStage() {
  try {
    const { createStage3d } = await import(tries ? `./stage.js?retry=${tries}` : './stage.js');
    window.stage3d = { createStage3d };
    document.dispatchEvent(new Event('stage3d-ready'));
  } catch (err) {
    console.error('stage3d: failed to load the WebGL stage', err);
    window.stage3dFailed = true;
    document.dispatchEvent(new Event('stage3d-failed'));
  }
}

if (new URLSearchParams(location.search).get('engine') === 'webgl') {
  window.stage3dRetry = () => { tries++; window.stage3dFailed = false; return loadStage(); };
  await loadStage();
}
