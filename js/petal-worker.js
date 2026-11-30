/* Draws the petals (js/petal-fall.js) on an OffscreenCanvas handed over by the page, so the page's own thread does no
   petal work. Messages in: start {canvas, w, h, dpr}, lift {px}, leave, resize {w, h}. Out: done, once the last petal
   has left the screen. */
importScripts('petal-fall.js');

const nextFrame = self.requestAnimationFrame
  ? cb => self.requestAnimationFrame(cb)
  : cb => setTimeout(() => cb(performance.now()), 16);
let scene = null, canvas = null, dpr = 1;

const fit = (w, h) => { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); };
const loop = now => {
  if (scene.frame(now)) nextFrame(loop);
  else postMessage({ type: 'done' });
};

self.onmessage = ({ data }) => {
  if (data.type === 'start') {
    ({ canvas, dpr } = data);
    fit(data.w, data.h);
    scene = createPetalScene({ w: data.w, h: data.h, dpr, ctx: canvas.getContext('2d'), makeCanvas: px => new OffscreenCanvas(px, px) });
    nextFrame(loop);
    return;
  }
  if (!scene) return;
  if (data.type === 'lift') scene.setLift(data.px);
  else if (data.type === 'leave') scene.leave();
  else if (data.type === 'resize') { fit(data.w, data.h); scene.resize(data.w, data.h); }
};
