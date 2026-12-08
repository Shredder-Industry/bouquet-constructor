/* The workshop shelf on the page: a tap on a bucket adds the flower and a copy of it flies into the bouquet; a flower
   pulled up out of its bucket (any drag with a mouse) and let go over the stage is added too; a long press opens the
   count stepper over the bucket. The maths is in js/workshop.js; the bouquet's state stays in js/app.js, which passes
   its actions in. Browser only. Classic script in an IIFE (tests/scripts.test.js). */

(function (root) {
  if (typeof document === 'undefined') return;

  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const center = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  const RETURN_MS = 260;   // a flower let go off the stage glides back to its bucket

  /** A copy of the bucket's flower picture, fixed over the page at `rect`. */
  function copyOf(bucket, rect, cls) {
    const art = bucket.querySelector('.ws-stem > *');
    const el = document.createElement('div');
    el.className = cls;
    el.setAttribute('aria-hidden', 'true');
    el.style.width = `${rect.width}px`;
    el.style.height = `${rect.height}px`;
    if (art) el.appendChild(art.cloneNode(true));
    document.body.appendChild(el);
    return el;
  }
  const place = (el, p, scale = 1, opacity = 1) => {
    el.style.transform = `translate(${p.x - el.offsetWidth / 2}px,${p.y - el.offsetHeight / 2}px) scale(${scale})`;
    el.style.opacity = String(opacity);
  };

  /** Runs a flight plan (js/workshop.js flightPlan) on `el`, then removes it. */
  function fly(el, plan) {
    const start = performance.now();
    const step = now => {
      const t = Math.min(1, (now - start) / plan.ms);
      const p = plan.at(t);
      place(el, p, p.scale, p.opacity);
      if (t < 1) requestAnimationFrame(step); else el.remove();
    };
    requestAnimationFrame(step);
  }
  /** A straight glide from `from` to `to`, then removes `el`. */
  function glide(el, from, to, ms) {
    const start = performance.now();
    const step = now => {
      const t = Math.min(1, (now - start) / ms), k = 1 - (1 - t) ** 3;
      place(el, { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k });
      if (t < 1) requestAnimationFrame(step); else el.remove();
    };
    requestAnimationFrame(step);
  }

  /** What a redraw of the shelf must not lose: each row's sideways scroll (by its data-group) and which bucket or «−»
   *  had the focus. @param {HTMLElement} shelf @returns {{scroll: Object<string, number>, focus: ?{cls: string, kind: string}}} */
  function shelfSnapshot(shelf) {
    const scroll = {};
    shelf.querySelectorAll('.ws-row[data-group]').forEach(r => { scroll[r.dataset.group] = r.scrollLeft; });
    const a = document.activeElement;
    const focus = a && shelf.contains(a) && a.matches('.ws-bucket, .ws-minus')
      ? { cls: a.classList.contains('ws-minus') ? 'ws-minus' : 'ws-bucket', kind: a.dataset.ws || a.dataset.kind } : null;
    return { scroll, focus };
  }
  /** Puts back what shelfSnapshot kept after the shelf was redrawn. A «−» that is gone (the last one taken out) or a
   *  bucket that is now disabled (a full bouquet) hands the focus to the kind's other button where it can. */
  function shelfRestore(shelf, { scroll, focus }) {
    shelf.querySelectorAll('.ws-row[data-group]').forEach(r => { if (scroll[r.dataset.group]) r.scrollLeft = scroll[r.dataset.group]; });
    if (!focus) return;
    const k = CSS.escape(focus.kind);
    const bucket = shelf.querySelector(`.ws-bucket[data-ws="${k}"]`), minus = shelf.querySelector(`.ws-minus[data-kind="${k}"]`);
    const order = focus.cls === 'ws-minus' ? [minus, bucket] : [bucket, minus];
    order.find(b => b && !b.disabled)?.focus({ preventScroll: true });
  }

  /**
   * @param {{shelf: HTMLElement, panel: HTMLElement, stage: HTMLElement, add: (kind: string) => boolean,
   *          popHtml: (kind: string) => string}} opts
   *   shelf: the element the buckets are rendered into; panel: where the stepper popover lives (its buttons and field
   *   are handled by the panel's own listeners); add: adds one flower, false when it could not (a full bouquet);
   *   popHtml: the stepper markup for a kind
   * @returns {{refresh: () => void, closePop: () => void}} refresh: redraws an open stepper after the bouquet changed;
   *   closePop: closes it (another tab was opened)
   */
  function initWorkshopShelf({ shelf, panel, stage, add, popHtml }) {
    let press = null;          // {id, kind, bucket, x0, y0, mouse, gesture, timer, ghost}
    let swallowClick = false;  // the click a lift or a long press ends with is not a tap
    let pop = null;            // {kind, el}

    const stageRect = () => stage.getBoundingClientRect();
    const landing = () => stageLanding(stageRect());

    function flyFrom(bucket) {
      const plan = flightPlan(center(bucket.querySelector('.ws-pail').getBoundingClientRect()), landing(), reduced());
      if (!plan) return;
      const el = copyOf(bucket, bucket.querySelector('.ws-stem').getBoundingClientRect(), 'ws-fly');
      place(el, plan.at(0));
      fly(el, plan);
    }

    function closePop() {
      if (!pop) return;
      pop.el.remove();
      pop = null;
    }
    function openPop(kind, bucket) {
      closePop();
      const el = document.createElement('div');
      el.className = 'ws-pop';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-label', 'Количество');
      el.innerHTML = popHtml(kind);
      panel.appendChild(el);
      const b = bucket.getBoundingClientRect(), p = panel.getBoundingClientRect();
      el.style.left = `${Math.max(8, Math.min(p.width - el.offsetWidth - 8, b.left - p.left + b.width / 2 - el.offsetWidth / 2))}px`;
      el.style.top = `${Math.max(8, b.top - p.top - el.offsetHeight - 6)}px`;
      pop = { kind, el };
      /* a button, not the number field: a long press must not open the phone's keyboard */
      (el.querySelector('button[data-d="1"]:not(:disabled)') || el.querySelector('button'))?.focus();
    }

    function endPress() {
      if (!press) return;
      clearTimeout(press.timer);
      stage.classList.remove('ws-over');
      press = null;
    }
    function lift(ev) {
      clearTimeout(press.timer);
      press.ghost = copyOf(press.bucket, press.bucket.querySelector('.ws-stem').getBoundingClientRect(), 'ws-drag');
      place(press.ghost, { x: ev.clientX, y: ev.clientY }, 1.15);
      press.gesture = 'lift';
      /* the window's listeners follow the finger anyway; capture only keeps the shelf from scrolling under it */
      try { press.bucket.setPointerCapture(ev.pointerId); } catch { /* the pointer is already gone: pointerup follows */ }
    }
    function letGo(ev, cancelled) {
      const p = press, at = { x: ev.clientX, y: ev.clientY };
      endPress();
      if (!p || p.gesture !== 'lift') return;
      swallowClick = true;
      setTimeout(() => { swallowClick = false; }, 0);
      const home = center(p.bucket.querySelector('.ws-pail').getBoundingClientRect());
      if (!cancelled && dropTarget(at, stageRect()) === 'stage' && add(p.kind)) {
        const plan = flightPlan(at, landing(), reduced());
        if (plan) fly(p.ghost, { ms: plan.ms * .6, at: t => ({ ...plan.at(t), scale: 1.15 * plan.at(t).scale }) });
        else p.ghost.remove();
        return;
      }
      if (reduced()) p.ghost.remove(); else glide(p.ghost, at, home, RETURN_MS);
    }

    shelf.addEventListener('pointerdown', ev => {
      const bucket = ev.target.closest('.ws-bucket');
      if (!bucket || bucket.disabled || press || ev.button > 0) return;
      swallowClick = false;   // a long press that ended without a click (a touch screen's context menu) left it set
      press = { id: ev.pointerId, kind: bucket.dataset.ws, bucket, x0: ev.clientX, y0: ev.clientY,
        mouse: ev.pointerType === 'mouse', gesture: 'pending', ghost: null };
      press.timer = setTimeout(() => {
        if (!press || press.gesture !== 'pending') return;
        const { kind, bucket: b } = press;
        endPress();
        swallowClick = true;
        openPop(kind, b);
      }, WORKSHOP.LONG_PRESS_MS);
    });
    addEventListener('pointermove', ev => {
      if (!press || ev.pointerId !== press.id) return;
      if (press.gesture === 'lift') {
        ev.preventDefault();
        place(press.ghost, { x: ev.clientX, y: ev.clientY }, 1.15);
        stage.classList.toggle('ws-over', dropTarget({ x: ev.clientX, y: ev.clientY }, stageRect()) === 'stage');
        return;
      }
      const dx = ev.clientX - press.x0, dy = ev.clientY - press.y0;
      /* a mouse does not scroll the shelf by dragging: any real move takes the flower out (the stage is beside the shelf) */
      const g = press.mouse ? (Math.hypot(dx, dy) > WORKSHOP.TAP_PX ? 'lift' : 'pending') : bucketGesture(dx, dy);
      if (g === 'lift') lift(ev);
      else if (g === 'scroll') endPress();
    }, { passive: false });
    addEventListener('pointerup', ev => { if (press && ev.pointerId === press.id) letGo(ev, false); });
    addEventListener('pointercancel', ev => { if (press && ev.pointerId === press.id) letGo(ev, true); });
    /* a second finger while one flower is out puts it back */
    addEventListener('pointerdown', ev => { if (press && press.gesture === 'lift' && ev.pointerId !== press.id) letGo(ev, true); }, true);
    shelf.addEventListener('contextmenu', ev => { if (ev.target.closest('.ws-bucket')) ev.preventDefault(); });
    /* the browser's own drag of a photo would cancel the pointer before the flower is lifted */
    shelf.addEventListener('dragstart', ev => { if (ev.target.closest?.('.ws-bucket')) ev.preventDefault(); });

    shelf.addEventListener('click', ev => {
      const bucket = ev.target.closest('.ws-bucket');
      if (!bucket) return;
      if (swallowClick) { swallowClick = false; return; }
      if (add(bucket.dataset.ws)) {
        /* the shelf was redrawn by the add: fly from the bucket as it stands now */
        const now = shelf.querySelector(`.ws-bucket[data-ws="${bucket.dataset.ws}"]`);
        if (now) flyFrom(now);
      }
    });

    /* the keyboard's long press: a key on a focused bucket opens its count, where one can be taken out or typed in */
    shelf.addEventListener('keydown', ev => {
      const bucket = ev.target.closest?.('.ws-bucket');
      if (!bucket || !opensCount(ev)) return;
      ev.preventDefault();
      openPop(bucket.dataset.ws, bucket);
    });
    addEventListener('keydown', ev => { if (pop && ev.key === 'Escape') closePop(); });
    addEventListener('pointerdown', ev => { if (pop && !pop.el.contains(ev.target)) closePop(); });

    return {
      refresh() { if (pop) pop.el.innerHTML = popHtml(pop.kind); },
      closePop,
    };
  }

  root.initWorkshopShelf = initWorkshopShelf;
  root.shelfSnapshot = shelfSnapshot;
  root.shelfRestore = shelfRestore;
})(typeof window !== 'undefined' ? window : globalThis);
