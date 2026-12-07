/* SPIKE (?tune=1): a point on the bouquet's tie the owner drags to show where the bouquet should stand in the frame
   (2026-12-07: «в любом букете можно заглянуть под букет, опусти сам букет вниз»). Dragged down, the bouquet follows
   it down the frame; the readout says by how much, × R. Nothing is saved: the value is read off the label. */
export const viewTuneWanted = () => new URLSearchParams(location.search).get('tune') === '1';

const DOT_PX = 22;

/** @param {{unitsPerPixel: () => number, R: () => number, onLift: (lift: number) => void}} o
 * lift: how far the bouquet is moved down the frame, in scene units
 * @returns {{place: (x: number, y: number, shown: boolean) => void, lift: () => number, dispose: () => void}} */
export function createViewTune({ unitsPerPixel, R, onLift }) {
  const dot = document.createElement('div');
  dot.style.cssText = `position:fixed;z-index:10000;width:${DOT_PX}px;height:${DOT_PX}px;margin:-${DOT_PX / 2}px 0 0 -${DOT_PX / 2}px;`
    + 'border-radius:50%;background:#e0245e;border:3px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.35);cursor:ns-resize;'
    + 'touch-action:none;display:none';
  const label = document.createElement('div');
  label.style.cssText = 'position:fixed;z-index:10000;padding:3px 8px;border-radius:8px;background:rgba(255,255,255,.95);'
    + 'font:13px/1.4 system-ui,sans-serif;color:#222;box-shadow:0 1px 6px rgba(0,0,0,.2);pointer-events:none;display:none;'
    + 'white-space:nowrap';
  document.body.append(dot, label);

  let lift = 0, grab = null;
  const text = () => {
    const k = R() ? lift / R() : 0;
    return Math.abs(k) < .005 ? 'Тяните точку вниз' : `Букет ${k > 0 ? 'ниже' : 'выше'} на ${Math.abs(k).toFixed(2)} R`;
  };
  dot.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    dot.setPointerCapture(e.pointerId);
    grab = { id: e.pointerId, y0: e.clientY, lift0: lift, upp: unitsPerPixel() };
  });
  dot.addEventListener('pointermove', e => {
    if (!grab || e.pointerId !== grab.id) return;
    lift = grab.lift0 + (e.clientY - grab.y0) * grab.upp;
    onLift(lift);
  });
  const end = e => { if (grab && e.pointerId === grab.id) grab = null; };
  dot.addEventListener('pointerup', end);
  dot.addEventListener('pointercancel', end);

  return {
    /* where the tie is on screen this frame; while dragged the dot stays under the finger */
    place(x, y, shown) {
      dot.style.display = label.style.display = shown ? 'block' : 'none';
      if (!shown) return;
      dot.style.left = `${x}px`;
      dot.style.top = `${y}px`;
      label.style.left = `${x + DOT_PX}px`;
      label.style.top = `${y - 12}px`;
      label.textContent = text();
    },
    lift: () => lift,
    dispose: () => { dot.remove(); label.remove(); },
  };
}
