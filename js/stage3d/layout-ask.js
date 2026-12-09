/* The stage's layouts asked off the page's thread (js/layout-client.js): one at a time, the answer kept until the stage
   takes it, the page's own thread when the bouquet is needed at once or the worker fails. Pure, no three import: tests
   read it (tests/layout-ask.test.mjs). */

/**
 * @param {(stems: object[]) => object} layoutOf the layout on this thread
 * @param {((stems: object[]) => Promise<object>)|null|undefined} layoutAsync the same layout off it
 * @param {() => void} onAnswer called when an answer comes (or the worker failed): the stage looks again
 * @returns {{layoutFor: (stems: object[], wrapped: boolean, at?: {first?: boolean, now?: boolean}) => object|null,
 *   asking: () => boolean}} layoutFor: the layout for these stems, or null while it is on its way. first (the first
 *   bouquet: it appears at once) and now (a view's flight, a snapshot: the latest bouquet at once) lay out on this thread
 */
export function createLayoutAsk(layoutOf, layoutAsync, onAnswer) {
  let offThread = layoutAsync || null;
  /* asking: {stems, wrapped} on its way; arrived: its answer, {stems, wrapped, layout} */
  let asking = null, arrived = null;

  function ask(stems, wrapped) {
    const call = asking = { stems, wrapped };
    offThread(stems).then(layout => {
      if (asking !== call) return;   // laid out on this thread meanwhile
      asking = null;
      arrived = { stems, wrapped, layout };
      onAnswer();
    }, err => {
      console.warn('stage3d: laying the bouquet out on this thread', err);
      offThread = null;
      if (asking !== call) return;
      asking = null;
      onAnswer();
    });
  }

  function layoutFor(stems, wrapped, { first = false, now = false } = {}) {
    const got = arrived;
    arrived = null;
    if (got && got.stems === stems && got.wrapped === wrapped) return got.layout;
    if (first || now || !offThread) { asking = null; return layoutOf(stems); }
    /* one at a time: a newer bouquet waits for the answer on its way, then is asked for */
    if (!asking) ask(stems, wrapped);
    return null;
  }

  return { layoutFor, asking: () => asking !== null };
}
