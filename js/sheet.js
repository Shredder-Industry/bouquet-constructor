/* The phone builder's catalogue panel (docs/superpowers/specs/2026-12-04-mobile-sheet-design.md): the bouquet fills the
   screen above it, the panel slides between three heights — peek (handle and tabs), half (the default: the bouquet keeps
   about two thirds), full (a strip of the bouquet stays on top). Heights are without the order bar under the panel.
   Pure helpers on top; initSheet wires them to the page. Classic script in an IIFE (helpers private,
   tests/scripts.test.js); module.exports in Node tests. */

(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports && typeof window === 'undefined';

  const SHEET = Object.freeze({
    PEEK_H: 92,        // handle 20 + tabs 48 + air, px
    HALF_SHARE: .30,   // × the screen height: the bouquet keeps about two thirds (variant A, 2026-12-09)
    HALF_MIN: 220,     // px: a short phone still shows the tabs, the filter chips and a row at the default height
    FULL_GAP: 96,      // the bouquet strip left above the full panel, px
    SHELF_H: 340,      // the workshop's default: handle, tabs, chips and one whole row of buckets on a 375 px phone, px
    FLICK_V: .5,       // px/ms: a release faster than this moves one position on
  });
  const ORDER = ['peek', 'half', 'full'];

  /** @param {number} viewH the screen height @param {number} barH the order bar's height
   * @param {number} [halfH] the default height instead of HALF_SHARE of the screen (the workshop's one shelf row)
   * @returns {{peek: number, half: number, full: number}} the panel's heights, px, peek <= half <= full */
  function sheetHeights(viewH, barH, halfH) {
    const peek = SHEET.PEEK_H;
    const full = Math.max(peek, Math.round(viewH - SHEET.FULL_GAP - barH));
    const share = Math.max(SHEET.HALF_MIN, viewH * SHEET.HALF_SHARE);
    const half = Math.min(full, Math.max(peek, Math.round(halfH === undefined ? share : halfH)));
    return { peek, half, full };
  }

  /** @param {number} h the panel's height at release @param {number} v its speed, px/ms, > 0 while it grows
   * @param {{peek: number, half: number, full: number}} heights @returns {'peek'|'half'|'full'} */
  function sheetSnap(h, v, heights) {
    let i = 0;
    ORDER.forEach((pos, j) => { if (Math.abs(heights[pos] - h) < Math.abs(heights[ORDER[i]] - h)) i = j; });
    if (Math.abs(v) > SHEET.FLICK_V) i = Math.min(ORDER.length - 1, Math.max(0, i + Math.sign(v)));
    return ORDER[i];
  }

  /** @param {'peek'|'half'|'full'} pos where the panel is @param {string} [prev] where it was before
   * @returns {'peek'|'half'|'full'} where a tap on the handle sends it: peek → half → full → half → peek */
  function sheetTapNext(pos, prev) {
    if (pos === 'peek') return 'half';
    if (pos === 'full') return 'half';
    return prev === 'full' ? 'peek' : 'full';
  }

  const DRAG_START_PX = 6;     // a smaller move is a tap (a tab, a «+»), not a drag
  const SPEED_WINDOW_MS = 80;  // the release speed is measured over the last moves of the finger

  /** @param {{t: number, h: number}[]} samples the panel's height over time @param {number} now the release time, ms
   * @returns {number} px/ms over the samples younger than SPEED_WINDOW_MS; 0 when the finger stood still */
  function sheetReleaseSpeed(samples, now) {
    const recent = samples.filter(s => now - s.t < SPEED_WINDOW_MS);
    if (recent.length < 2) return 0;
    const first = recent[0], last = recent[recent.length - 1];
    return last.t > first.t ? (last.h - first.h) / (last.t - first.t) : 0;
  }

  /** @param {number} dx @param {number} dy the finger's move since it touched the list, px (dy > 0: down)
   * @returns {boolean} whether the move pulls the panel down rather than scrolling the list or a sideways row */
  const sheetPullsPanel = (dx, dy) => dy > 0 && dy > Math.abs(dx);

  const GLIDE_MS = 280;                              // the snap to a place after a drag or a tap on the handle
  const GLIDE_EASE = 'cubic-bezier(.22,1,.36,1)';    // the atelier look's --ease: quick off the mark, soft landing
  const LABELS = { peek: 'свёрнута', half: 'наполовину', full: 'открыта' };
  /**
   * Wires the panel to the page on phones (< 960 px); does nothing wider.
   * @param {{panel: HTMLElement, handle: HTMLElement, grips: HTMLElement[], bar: HTMLElement, half?: number}} els
   *   half: the default height instead of HALF_SHARE of the screen (js/workshop.js: one shelf row)
   * @returns {{set: (pos: 'peek'|'half'|'full') => void, get: () => string, refresh: () => void}}
   */
  function initSheet({ panel, handle, grips, bar, half }) {
    const phone = matchMedia('(max-width:959px)');
    const html = document.documentElement;
    let pos = 'half', prev = 'half', heights = null, drag = null;

    const measure = () => {
      /* the whole screen, as 100dvh in the CSS: the keyboard and a pinch zoom only shrink the visible area */
      heights = sheetHeights(innerHeight, bar.offsetHeight, half);
    };
    const apply = () => {
      if (!phone.matches) { html.style.removeProperty('--sheet-h'); return; }
      html.style.setProperty('--sheet-h', `${heights[pos]}px`);
      panel.dataset.sheet = pos;
      handle.setAttribute('aria-label', `Панель каталога: ${LABELS[pos]}`);
    };
    const settle = next => { if (next !== pos) { prev = pos; pos = next; } apply(); };

    /* the panel moves only by transform: changing its height every frame laid out the whole catalogue in it each frame
       (the drag and the snap after it stuttered on phones). While it moves it is as tall as when full and slid down by
       the rest, so its top edge is where the height would put it; the height is set for real once, when it stops */
    const offsetFor = h => heights.full - h;
    const slide = h => { panel.style.transform = `translate3d(0, ${offsetFor(h)}px, 0)`; };
    const lift = h => { panel.style.height = `${heights.full}px`; slide(h); };
    const land = () => { panel.style.removeProperty('height'); panel.style.removeProperty('transform'); };
    let glide = null;
    const stopGlide = () => { if (glide) { glide.cancel(); glide = null; land(); } };
    const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    /* to its new place from height fromH: the page under it (the stage's size, the labels) takes the new place at once,
       the panel glides there on the compositor and only then gets its real height */
    function glideTo(next, fromH) {
      stopGlide();
      settle(next);
      const toH = heights[pos];
      const still = !phone.matches || fromH === toH || reducedMotion() || typeof panel.animate !== 'function'
        || document.body.classList.contains('ordering');   // the order form: the panel is not a sheet there
      if (still) { land(); return; }
      lift(fromH);
      const run = panel.animate(
        [{ transform: `translate3d(0, ${offsetFor(fromH)}px, 0)` }, { transform: `translate3d(0, ${offsetFor(toH)}px, 0)` }],
        { duration: GLIDE_MS, easing: GLIDE_EASE });
      glide = run;
      slide(toH);   // where it rests under the animation, so nothing jumps between its end and the landing
      run.finished.then(() => { if (glide === run) { glide = null; land(); } }, () => {});
    }
    const set = next => glideTo(next, heights[pos]);
    const refresh = () => { stopGlide(); measure(); apply(); };

    /* the visible tab's list: a drag down on it moves the panel only while the list is scrolled to its top */
    /* …but not on a sideways row (the filter chips) */
    const listAt = target => (target.closest('.chips') ? null : target.closest('.tabpanel'));
    function down(ev) {
      if (!phone.matches || ev.button > 0 || (drag && drag.moving)) return;   // a second finger does not take over a drag
      const onGrip = grips.some(g => g.contains(ev.target));
      const list = listAt(ev.target);
      if (!onGrip && !(list && list.scrollTop <= 0)) return;
      drag = { x0: ev.clientX, y0: ev.clientY, h0: heights[pos], onGrip, id: ev.pointerId, moving: false, samples: [] };
    }
    function move(ev) {
      if (!drag || ev.pointerId !== drag.id) return;
      const dy = drag.y0 - ev.clientY;                     // > 0: the finger goes up, the panel grows
      if (!drag.moving) {
        if (Math.abs(dy) < DRAG_START_PX) return;
        if (!drag.onGrip && !sheetPullsPanel(ev.clientX - drag.x0, -dy)) { drag = null; return; }   // the list's own scroll
        drag.moving = true;
        stopGlide();
        lift(drag.h0);
        try { panel.setPointerCapture(ev.pointerId); } catch (_) { /* the pointer may already be gone */ }
      }
      ev.preventDefault();
      const h = Math.min(heights.full, Math.max(heights.peek, drag.h0 + dy));
      slide(h);
      const now = performance.now();
      drag.samples = [...drag.samples.filter(s => now - s.t < SPEED_WINDOW_MS), { t: now, h }];
    }
    function up(ev) {
      if (!drag || ev.pointerId !== drag.id) return;
      const { moving, samples } = drag;
      drag = null;
      if (!moving) return;
      const last = samples[samples.length - 1];
      const v = sheetReleaseSpeed(samples, performance.now());
      glideTo(sheetSnap(last.h, v, heights), last.h);
      suppressClick = true;
      /* only the click that ends this drag: a later keyboard or VoiceOver activation fires no pointerdown to reset it */
      setTimeout(() => { suppressClick = false; }, CLICK_AFTER_DRAG_MS);
    }
    /* the click that ends a drag on a tab must not switch the tab */
    const CLICK_AFTER_DRAG_MS = 350;
    let suppressClick = false;
    panel.addEventListener('click', ev => { if (suppressClick) { ev.stopPropagation(); ev.preventDefault(); suppressClick = false; } }, true);
    panel.addEventListener('pointerdown', ev => { suppressClick = false; down(ev); });
    panel.addEventListener('pointermove', move, { passive: false });
    /* Safari starts its own scroll (and cancels the pointer) unless the touch is claimed on its first move: a finger
       going down on a list already at its top belongs to the panel */
    panel.addEventListener('touchmove', ev => {
      if (!drag || drag.onGrip) return;
      const t = ev.touches[0];
      if (drag.moving || sheetPullsPanel(t.clientX - drag.x0, t.clientY - drag.y0)) ev.preventDefault();
    }, { passive: false });
    panel.addEventListener('pointerup', up);
    panel.addEventListener('pointercancel', up);
    handle.addEventListener('click', () => set(sheetTapNext(pos, prev)));

    addEventListener('resize', refresh);
    phone.addEventListener('change', refresh);
    refresh();
    return { set, get: () => pos, refresh };
  }

  root.initSheet = initSheet;
  root.sheetReleaseSpeed = sheetReleaseSpeed;
  root.sheetPullsPanel = sheetPullsPanel;
  root.SHEET = SHEET;
  root.sheetHeights = sheetHeights;
  root.sheetSnap = sheetSnap;
  root.sheetTapNext = sheetTapNext;
  if (inNode) module.exports = { SHEET, sheetHeights, sheetSnap, sheetTapNext, sheetReleaseSpeed, sheetPullsPanel };
})(typeof window !== 'undefined' ? window : globalThis);
