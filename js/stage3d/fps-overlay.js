/* A small readout over the stage for phone checks, only with ?engine=webgl&fps=1: quality level, frames drawn per second,
   stems and triangles. A DOM element, not WebGL; it never asks the stage to draw (rendering stays on demand). */
const REFRESH_MS = 500;   // the text changes at most twice a second
const FPS_SPAN_MS = 1000; // frames counted over the last second
const CLEAR_BOTTOM_PX = 48; // above the stems chip at the canvas bottom
const IDLE_MS = 500;      // no frame drawn for this long: the stage is idle, no rate to show

export const fpsOverlayWanted = () => new URLSearchParams(location.search).get('fps') === '1';

/** @param {{canvas: HTMLCanvasElement, read: () => {level: string|null, stems: number, triangles: number}}} o
 * @returns {{frame: (now: number) => void, dispose: () => void}} frame(now) is called for every frame actually drawn */
export function createFpsOverlay({ canvas, read }) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;z-index:50;pointer-events:none;margin:0;padding:4px 7px;border-radius:6px;' +
    'font:12px/1.35 ui-monospace,Menlo,monospace;color:#fff;background:rgba(0,0,0,.6);white-space:pre';
  document.body.appendChild(el);
  let times = [];   // timestamps of drawn frames in the last FPS_SPAN_MS

  function refresh() {
    const now = performance.now();
    times = times.filter(t => now - t <= FPS_SPAN_MS);
    const live = times.length > 1 && now - times[times.length - 1] <= IDLE_MS;
    const fps = live ? Math.round((times.length - 1) * 1000 / (times[times.length - 1] - times[0])) : '—';
    const { level, stems, triangles } = read();
    const r = canvas.getBoundingClientRect();
    el.style.left = `${Math.round(r.left + 6)}px`;
    el.textContent = `${level ?? '—'} · ${fps} fps\n${stems} stems · ${Math.round(triangles / 1000)}k tris`;
    el.style.top = `${Math.round(r.bottom - el.offsetHeight - CLEAR_BOTTOM_PX)}px`;
  }
  refresh();
  const timer = setInterval(refresh, REFRESH_MS);
  return {
    frame: now => { times.push(now); },
    dispose: () => { clearInterval(timer); el.remove(); },
  };
}
