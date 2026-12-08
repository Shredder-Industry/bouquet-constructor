/* The florist's workshop: the second catalogue mode, where flowers are picked from buckets on a shelf by a tap or a drag
   and fly into the bouquet (docs/superpowers/specs/2026-12-07-florist-workshop-design.md). Pure helpers only: js/app.js
   keeps the bouquet's state and wires these to the page. Classic script in an IIFE (helpers private,
   tests/scripts.test.js); module.exports in Node tests. */

(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports && typeof window === 'undefined';

  const MODES = ['workshop', 'list'];

  /** @param {string} search location.search @param {{catalogue?: string}} shop the shop config
   * @returns {'workshop'|'list'} ?catalogue= when it names a mode, else the shop's, else the list */
  function catalogueMode(search, shop) {
    const asked = new URLSearchParams(search).get('catalogue');
    if (MODES.includes(asked)) return asked;
    return MODES.includes(shop && shop.catalogue) ? shop.catalogue : 'list';
  }

  /**
   * The flower shelf: one section per flower group, in the filters' order; kinds keep the catalogue's order; groups with
   * no kinds are left out.
   * @param {object} kinds the shop's kinds, key → {name, price, …} @param {(kind: string) => number} countOf
   * @param {{key: string, label: string}[]} groups @param {(item: object) => string} groupOf @param {boolean} canAdd
   * @returns {{key: string, label: string, items: {kind: string, name: string, price: number, n: number, canAdd: boolean}[]}[]}
   */
  function shelfSections(kinds, countOf, groups, groupOf, canAdd) {
    const keys = Object.keys(kinds);
    return groups
      .map(g => ({ key: g.key, label: g.label, items: keys.filter(k => groupOf(kinds[k]) === g.key)
        .map(kind => ({ kind, name: kinds[kind].name, price: kinds[kind].price, n: countOf(kind), canAdd })) }))
      .filter(s => s.items.length);
  }

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const PAIL_STEMS = 3;   // heads standing in a bucket

  /** One bucket: a button that adds the kind — the art standing in a pail, and a paper tag on it with the name, the price
   *  and, once the kind is in the bouquet, «× n». Taking one away is a tap on a bud in the bouquet or a long press here.
   * @param {{kind: string, name: string, n: number, canAdd: boolean}} item @param {string} art the kind's picture markup
   * @param {string} priceText @returns {string} */
  function bucketHtml(item, art, priceText) {
    const name = esc(item.name);
    const pail = `<span class="ws-pail">${Array.from({ length: PAIL_STEMS }, () => `<span class="ws-stem">${art}</span>`).join('')}</span>`;
    const count = item.n ? `<i>× ${item.n}</i>` : '';
    return `<div class="ws-bucket-wrap${item.n ? ' on' : ''}">`
      + `<button type="button" class="ws-bucket" data-ws="${item.kind}" aria-label="Добавить: ${name}${item.n ? `, в букете ${item.n}` : ''}. Минус — изменить число"${item.canAdd ? '' : ' disabled'}>`
      + `${pail}<span class="ws-tag"><b>${name}</b><small>${esc(priceText)}</small>${count}</span></button></div>`;
  }

  /** The shelf's sections, left to right: the shop's compositions, the flower groups as shelfSections gives them, then
   *  the paper, the ribbon, the gifts and the card (docs/superpowers/specs/2026-12-08-vverx-shelf-design.md)
   * @param {{key: string}[]} flowerSections @returns {string[]} */
  const shelfOrder = flowerSections => ['compositions', ...flowerSections.map(s => s.key), 'wrap', 'ribbon', 'gifts', 'card'];
  /** What the one order button under the shelf says: it waits for flowers, then names where the order goes.
   *  @param {boolean} empty @returns {{text: string, disabled: boolean}} */
  /** A key on a focused bucket that opens its «− n +» count, the keyboard's long press: minus, the menu key, Shift+Enter.
   *  @param {{key: string, shiftKey?: boolean}} ev @returns {boolean} */
  const opensCount = ev => ev.key === '-' || ev.key === 'ContextMenu' || (ev.key === 'Enter' && Boolean(ev.shiftKey));
  /** A paper or ribbon on the shelf: the shop's picture of it when it has one, else its colour swatch.
   *  @param {string|undefined} src @param {string} style the swatch's inline style @returns {string} */
  const swatchHtml = (src, style) => (src
    ? `<img class="sw-art" src="${src}" alt="" width="96" height="96" loading="lazy">`
    : `<i style="${style}"></i>`);
  const orderCta = empty => (empty ? { text: 'Добавьте цветы', disabled: true } : { text: 'Заказать в WhatsApp', disabled: false });

  const WORKSHOP = Object.freeze({
    LIFT_PX: 12,          // px up, more up than sideways: the flower comes out of its bucket
    TAP_PX: 6,            // px: a smaller move is still a tap
    LONG_PRESS_MS: 500,   // a still finger this long opens the count stepper
    FLY_MS: 450,          // the flight from the bucket into the bouquet
  });

  /** What a finger on a bucket is doing so far.
   * @param {number} dx @param {number} dy its move since it touched, px (dy < 0: up)
   * @returns {'pending'|'lift'|'scroll'} lift: pulled up out of the bucket; scroll: the shelf's row or the sheet moves;
   *   pending: not decided yet (a tap, if the finger lifts now) */
  function bucketGesture(dx, dy) {
    const up = -dy, upward = up > Math.abs(dx);
    if (upward && up > WORKSHOP.LIFT_PX) return 'lift';
    if (!upward && Math.hypot(dx, dy) > WORKSHOP.TAP_PX) return 'scroll';
    return 'pending';
  }

  /** @param {{x: number, y: number}} point where the flower was let go
   * @param {{left: number, top: number, right: number, bottom: number}} stageRect @returns {'stage'|'none'} */
  const dropTarget = (point, stageRect) => (point.x >= stageRect.left && point.x <= stageRect.right
    && point.y >= stageRect.top && point.y <= stageRect.bottom ? 'stage' : 'none');

  /** @param {{left: number, top: number, width: number, height: number}} rect the stage
   * @returns {{x: number, y: number}} where a flower flies to: the middle, 40 % down (the heads stand above the centre) */
  const stageLanding = rect => ({ x: rect.left + rect.width / 2, y: rect.top + rect.height * .4 });

  const FLY_END_SCALE = .35;
  const FLY_FADE_FROM = .7;   // share of the flight: the copy fades out over the last part, as the 3D head grows in
  const FLY_MIN_ARC = 60;     // px the arc rises over the higher end, at least
  const FLY_ARC_SHARE = .25;  // × the distance

  /** The flight of a flower's copy from its bucket into the bouquet: a quadratic arc rising over both ends.
   * @param {{x: number, y: number}} from @param {{x: number, y: number}} to @param {boolean} reduced prefers-reduced-motion
   * @returns {null|{ms: number, at: (t: number) => {x: number, y: number, scale: number, opacity: number}}} null: no flight */
  function flightPlan(from, to, reduced) {
    if (reduced) return null;
    const rise = Math.max(FLY_MIN_ARC, FLY_ARC_SHARE * Math.hypot(to.x - from.x, to.y - from.y));
    const apexY = Math.min(from.y, to.y) - rise;
    // the control point that puts the curve's middle (t = .5) at the apex
    const c = { x: (from.x + to.x) / 2, y: 2 * apexY - (from.y + to.y) / 2 };
    const at = t => {
      const u = 1 - t;
      return {
        x: u * u * from.x + 2 * u * t * c.x + t * t * to.x,
        y: u * u * from.y + 2 * u * t * c.y + t * t * to.y,
        scale: u + t * FLY_END_SCALE,
        opacity: t < FLY_FADE_FROM ? 1 : u / (1 - FLY_FADE_FROM),
      };
    };
    return { ms: WORKSHOP.FLY_MS, at };
  }

  root.catalogueMode = catalogueMode;
  root.shelfSections = shelfSections;
  root.bucketHtml = bucketHtml;
  root.shelfOrder = shelfOrder;
  root.orderCta = orderCta;
  root.opensCount = opensCount;
  root.swatchHtml = swatchHtml;
  root.WORKSHOP = WORKSHOP;
  root.bucketGesture = bucketGesture;
  root.dropTarget = dropTarget;
  root.stageLanding = stageLanding;
  root.flightPlan = flightPlan;
  if (inNode) module.exports = { catalogueMode, shelfSections, bucketHtml, shelfOrder, orderCta, opensCount, swatchHtml, WORKSHOP, bucketGesture, dropTarget, stageLanding, flightPlan };
})(typeof window !== 'undefined' ? window : globalThis);
