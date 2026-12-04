/* The phone builder's catalogue panel (docs/superpowers/specs/2026-12-04-mobile-sheet-design.md): the bouquet fills the
   screen above it, the panel slides between three heights — peek (handle and tabs), half (the default: the bouquet keeps
   the top ~55%), full (a strip of the bouquet stays on top). Heights are without the order bar under the panel.
   Pure helpers on top; initSheet wires them to the page. Classic script in an IIFE (helpers private,
   tests/scripts.test.js); module.exports in Node tests. */

(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports && typeof window === 'undefined';

  const SHEET = Object.freeze({
    PEEK_H: 92,        // handle 20 + tabs 48 + air, px
    HALF_SHARE: .45,   // × the screen height
    FULL_GAP: 96,      // the bouquet strip left above the full panel, px
    FLICK_V: .5,       // px/ms: a release faster than this moves one position on
  });
  const ORDER = ['peek', 'half', 'full'];

  /** @param {number} viewH the screen height @param {number} barH the order bar's height
   * @returns {{peek: number, half: number, full: number}} the panel's heights, px, peek <= half <= full */
  function sheetHeights(viewH, barH) {
    const peek = SHEET.PEEK_H;
    const full = Math.max(peek, Math.round(viewH - SHEET.FULL_GAP - barH));
    const half = Math.min(full, Math.max(peek, Math.round(viewH * SHEET.HALF_SHARE)));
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

  const LABELS = { peek: 'свёрнута', half: 'наполовину', full: 'открыта' };
  const DRAG_START_PX = 6;     // a smaller move is a tap (a tab, a «+»), not a drag
  const SPEED_WINDOW_MS = 80;  // the release speed is measured over the last moves of the finger

  /**
   * Wires the panel to the page on phones (< 960 px); does nothing wider.
   * @param {{panel: HTMLElement, handle: HTMLElement, grips: HTMLElement[], bar: HTMLElement}} els
   * @returns {{set: (pos: 'peek'|'half'|'full') => void, get: () => string, refresh: () => void}}
   */
  function initSheet({ panel, handle, grips, bar }) {
    const phone = matchMedia('(max-width:959px)');
    const html = document.documentElement;
    let pos = 'half', prev = 'half', heights = null, drag = null;

    const measure = () => {
      const viewH = (window.visualViewport && visualViewport.height) || innerHeight;
      heights = sheetHeights(viewH, bar.offsetHeight);
    };
    const apply = () => {
      if (!phone.matches) { html.style.removeProperty('--sheet-h'); return; }
      html.style.setProperty('--sheet-h', `${heights[pos]}px`);
      panel.dataset.sheet = pos;
      handle.setAttribute('aria-label', `Панель каталога: ${LABELS[pos]}`);
    };
    const set = next => { if (next !== pos) { prev = pos; pos = next; } apply(); };
    const refresh = () => { measure(); apply(); };

    /* the visible tab's list: a drag down on it moves the panel only while the list is scrolled to its top */
    const listAt = target => target.closest('.tabpanel');
    function down(ev) {
      if (!phone.matches || ev.button > 0) return;
      const onGrip = grips.some(g => g.contains(ev.target));
      const list = listAt(ev.target);
      if (!onGrip && !(list && list.scrollTop <= 0)) return;
      drag = { y0: ev.clientY, h0: heights[pos], onGrip, id: ev.pointerId, moving: false, samples: [] };
    }
    function move(ev) {
      if (!drag || ev.pointerId !== drag.id) return;
      const dy = drag.y0 - ev.clientY;                     // > 0: the finger goes up, the panel grows
      if (!drag.moving) {
        if (Math.abs(dy) < DRAG_START_PX) return;
        if (!drag.onGrip && dy > 0) { drag = null; return; }   // up on the list is the list's own scroll
        drag.moving = true;
        html.classList.add('sheet-dragging');
        try { panel.setPointerCapture(ev.pointerId); } catch (_) { /* the pointer may already be gone */ }
      }
      ev.preventDefault();
      const h = Math.min(heights.full, Math.max(heights.peek, drag.h0 + dy));
      panel.style.height = `${h}px`;
      const now = performance.now();
      drag.samples = [...drag.samples.filter(s => now - s.t < SPEED_WINDOW_MS), { t: now, h }];
    }
    function up(ev) {
      if (!drag || ev.pointerId !== drag.id) return;
      const { moving, samples } = drag;
      drag = null;
      if (!moving) return;
      html.classList.remove('sheet-dragging');
      const first = samples[0], last = samples[samples.length - 1];
      const dt = last.t - first.t;
      const v = dt > 0 ? (last.h - first.h) / dt : 0;
      panel.style.removeProperty('height');
      set(sheetSnap(last.h, v, heights));
      suppressClick = true;
    }
    /* the click that ends a drag on a tab must not switch the tab */
    let suppressClick = false;
    panel.addEventListener('click', ev => { if (suppressClick) { ev.stopPropagation(); ev.preventDefault(); suppressClick = false; } }, true);
    panel.addEventListener('pointerdown', ev => { suppressClick = false; down(ev); });
    panel.addEventListener('pointermove', move, { passive: false });
    /* Safari starts its own scroll (and cancels the pointer) unless the touch is claimed on its first move: a finger
       going down on a list already at its top belongs to the panel */
    panel.addEventListener('touchmove', ev => {
      if (!drag || drag.onGrip) return;
      if (drag.moving || ev.touches[0].clientY > drag.y0) ev.preventDefault();
    }, { passive: false });
    panel.addEventListener('pointerup', up);
    panel.addEventListener('pointercancel', up);
    handle.addEventListener('click', () => set(sheetTapNext(pos, prev)));

    addEventListener('resize', refresh);
    if (window.visualViewport) visualViewport.addEventListener('resize', refresh);
    phone.addEventListener('change', refresh);
    refresh();
    return { set, get: () => pos, refresh };
  }

  root.initSheet = initSheet;
  root.SHEET = SHEET;
  root.sheetHeights = sheetHeights;
  root.sheetSnap = sheetSnap;
  root.sheetTapNext = sheetTapNext;
  if (inNode) module.exports = { SHEET, sheetHeights, sheetSnap, sheetTapNext };
})(typeof window !== 'undefined' ? window : globalThis);
