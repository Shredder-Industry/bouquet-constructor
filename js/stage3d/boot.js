/* Loads the WebGL stage only for ?engine=webgl; the other modes never fetch three.js. Says how it went with an event:
   'stage3d-ready' (window.stage3d holds createStage3d) or 'stage3d-failed' (js/app.js shows its error screen, whose
   «Попробовать снова» reloads the page: a browser keeps a failed module download for the page's life, three.js
   included, so only a reload fetches them anew). */
async function loadStage() {
  try {
    const { createStage3d } = await import('./stage.js');
    window.stage3d = { createStage3d };
    document.dispatchEvent(new Event('stage3d-ready'));
  } catch (err) {
    console.error('stage3d: failed to load the WebGL stage', err);
    window.stage3dFailed = true;
    document.dispatchEvent(new Event('stage3d-failed'));
  }
}

if (new URLSearchParams(location.search).get('engine') === 'webgl') await loadStage();
