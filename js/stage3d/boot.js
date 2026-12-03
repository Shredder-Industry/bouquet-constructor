/* Loads the WebGL stage only for ?engine=webgl; the other modes never fetch three.js. */
if (new URLSearchParams(location.search).get('engine') === 'webgl') {
  try {
    const { createStage3d } = await import('./stage.js');
    window.stage3d = { createStage3d };
    document.dispatchEvent(new Event('stage3d-ready'));
  } catch (err) {
    console.error('stage3d: failed to load the WebGL stage', err);
  }
}
