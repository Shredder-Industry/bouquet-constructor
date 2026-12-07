# Florist's workshop: a second catalogue mode

Date: 2026-12-07. Status: draft for approval.

## Intent

Building a bouquet should be a pleasure, not filling in a form. Today the customer leaves the Vverx splash (warm sky,
copper brush script, peonies, rising petals) and lands on a plain cream page with a list of rows and steppers. Nothing
carries over from the splash, and picking flowers feels like editing a spreadsheet.

The workshop replaces the list with a florist's shelf: buckets of flowers you pull into the bouquet by hand. For Vverx
it stands on the splash's sky, so the splash flows straight into the builder. It is for the Vverx pitch first (shown
live on a phone, docs/pitch/vverx-flowers.md), and it stays in the product for every shop.

## Goals

- Picking a flower is a physical gesture: drag it from its bucket into the bouquet, or tap the bucket, and watch it fly
  in and grow there.
- The splash and the builder read as one place for Vverx: same sky, copper script, light petals.
- The workshop is a shop setting: Vverx turns it on, Sana keeps the list until the user switches it with one line.
- The whole builder is the workshop, not half of it: presets, gifts, paper and card get their own shelves.

## Non-goals

- Dropping a flower on an exact spot of the bouquet (decided: later, a separate step if the workshop lands well).
- New flower kinds, real Vverx prices or assortment (after they agree, see memory «vverx-pitch-order»).
- Removing the list mode (later, once both have been compared).
- Changing the order view, WhatsApp message or share link.

## Anti-goals (a failure even if it works)

- Dragging fights rotating the bouquet: a customer who wants to turn the bouquet must never pick up a flower by accident,
  and the other way round.
- Sana's live site changes look or behaviour in list mode.
- It looks like a game or a toy rather than a boutique (no bouncing cartoon effects, no sounds).
- Slower on a phone: the stage stays at today's frame rate with the sky behind it.

## Decided with the user

- Direction: B «Мастерская флориста» on the sky of A «Небо остаётся» (mockups in the brainstorm session).
- The mechanic is shared, in the general constructor; sky, copper script and petals are the Vverx look only.
- Build approach 1: the workshop is a second catalogue mode, switched per shop; the list stays.

## Approaches considered

1. **Workshop as a second mode, switched in the shop config (picked).** A new view over the same bouquet state;
   Vverx on, Sana on the list. Nothing breaks on the main site; both modes can be compared. Cost: two catalogue views
   live side by side until the list is retired.
2. Workshop replaces the list for every shop. Less code in the end, but Sana changes at once with no way back, and the
   list tests must be rewritten up front.
3. Approach 1 plus exact drop placement. The most hands-on, but it reaches into the dome/slot layout and the drag-vs-
   rotate handling we just tuned; several times the work and risk. Deferred.

## How it works today (what this touches)

- `js/app.js` (one IIFE, ~700 lines) owns the state (`stems`, `gifts`, `card`, `wrap`, `ribbon`, `place`), the undo
  toast, and renders each tab as HTML strings: `renderCatalog` / `rowItem` for flowers, gifts, wraps, ribbons, presets.
  `setCount(kind, delta)`, `setGift`, `applyPreset` change the state; `update()` re-arranges and redraws.
- The 3D stage (`js/stage3d/`) is told the new stems and already tweens new heads growing in and removed ones leaving
  (`tween.js`). It clears to a flat `#f3eee9` (`world.js`, `BACKGROUND`).
- `js/sheet.js` is the phone's bottom sheet (peek / half / full) holding the tab panel; `index.html` holds the markup.
- The shop config is the global `SHOP` (`js/shop.js` for Sana, `js/shop-vverx.js` for the demo).

## Design

### Switch

`SHOP.catalogue: 'workshop' | 'list'`, default `'list'`. `js/shop-vverx.js` sets `'workshop'`. A `?catalogue=` query
overrides it for comparing (my call, same pattern as `?intro=`).

### Layout

Phone (the pitch device):

```
┌──────────────────────────┐
│          Vverx           │  shop mark (Vverx: copper script)
│   ·    sky, petals   ·   │  stage, transparent over the shop backdrop
│        ╲ 3D bouquet ╱    │  rotates with a finger as today
│          ╲____╱          │
│ Готовые Цветы Подарки …  │  shelf switcher (today's tabs)
│ [🌹 9] [peony] [hydr.] → │  shelf: buckets scroll sideways
│ 9 900 ₸         Заказать │  order bar, always visible
└──────────────────────────┘
```

The shelf sits in today's bottom sheet; its default height shows one row of buckets, so the bouquet keeps most of the
screen. Desktop: bouquet on the sky on the left as today, the shelf column on the right with buckets in a grid.
(Layout details are my call.)

### Shelves (my call: every tab becomes a shelf)

- **Цветы** — a bucket per kind: a few heads of the kind standing in a pail, the name, the price, a count badge when it
  is in the bouquet. Today's filter chips (Розы, Пионы…) become shelf sections the row scrolls between.
- **Готовые** — preset bouquets standing in a row, each a small picture with its name and price; tap to put it on the
  stage (same as today, with undo).
- **Подарки** — gifts on a small table; tap or drag to add, badge for the count.
- **Оформление** — paper as hanging rolls, ribbons as spools; tap to choose (one at a time, as today).
- **Открытка** — a card on the counter; tap opens today's text field.

### Adding and removing

- **Tap a bucket:** one flower flies from the bucket to the bouquet and grows in.
- **Drag from a bucket:** the flower lifts under the finger; dropping it anywhere over the bouquet adds it (it is placed
  by the layout, not where it was dropped). Dropping elsewhere puts it back with no change.
- **Remove:** a small «−» on the bucket's badge takes one out; long press on a bucket opens a count stepper (– n +) for
  typing large numbers (25 roses). (My call; the list's stepper and typed count stay reachable this way.)
- Limits, warnings («25 — нечётное число…»), undo and the max stem count behave exactly as in the list.

### Drag vs rotate (anti-goal guard)

A drag starts only on a bucket, never on the stage, so rotating is untouched. On the phone the shelf scrolls sideways:
a gesture that moves mostly upward (more than ~12px up, less sideways) is a pick-up; a sideways move is a scroll. The
builder settles exact thresholds on a device.

### Fly-in

A copy of the bucket's flower picture flies along an arc from the bucket to the bouquet centre (~450 ms), shrinks and
fades as the 3D head grows in at its real spot (the stage's existing grow tween). Reduced motion: no flight, the head
appears; the badge updates either way.

### Vverx look (skin only, `css/vverx.css` + `SHOP.splash`)

- The stage canvas is transparent; behind it the splash sky (`assets/splash/vverx/sky-*.webp`) and a few light petals
  rising slowly. Needs one generic engine option: `createStage3d({ transparent: true })` clears with alpha 0. Sana
  keeps its flat background.
- The header on the phone shows the copper «Vverx» script small; on desktop it replaces the spaced-caps name.
- Buckets, badges and buttons in their caramel/plum/cream; shelf on a translucent cream glass.
- The departure from the splash lands on this same sky, so there is no visible seam.

### Accessibility

Buckets are buttons (Enter/Space = add one, with a visible focus ring); the count stepper is reachable by keyboard;
the badge count is announced (`aria-live` as today). Drag is an extra, never the only way. Text sizes keep the
project's minimums.

## Constraints

- Static site, classic scripts plus the three.js module; no build step, no new dependencies.
- `js/shop.js` presets are referenced by the tests; the Vverx config stays in `js/shop-vverx.js`.
- Tests: `npm test`, baseline 656 pass / 3 known failures (wrap-geom, scene3d greenery). The list's tests must stay
  green; the workshop's pure helpers (gesture classification, fly-in path, shelf model) get their own tests.
- The demo stays private (branch `demo/vverx`, not on public Pages) until Vverx agrees. The shared mechanic is merged
  into main through its own PR without the Vverx skin.
- Each step is shown as a screenshot before committing; commit only after the user says yes.

## Settled after the builder check (my calls unless marked)

- **Mockups.** The three directions the user saw are kept in
  `docs/superpowers/specs/assets/2026-12-07-workshop-directions.html` (images are the splash and library assets).
  They fix the flower shelf (B) and the sky look (A). The other shelves (presets, gifts, paper, card) have no mockup:
  the builder shows one screenshot of each before building it out.
- **Order of work.** Phase 1: flower shelf, tap and drag, fly-in, transparent stage with the Vverx sky. Phase 2: the
  other shelves. Each phase ends with a screenshot and the user's yes.
- **Branches.** The shared mechanic is built on a branch from `main` (no Vverx skin) and goes in through its own PR;
  `demo/vverx` then merges `main` and adds the skin. After that PR, `?catalogue=workshop` works on the public Sana site
  as a hidden comparison switch; Sana's default stays the list.
- **Selecting heads on the stage stays as today** in workshop mode: tap selects, drag moves, the selection bar
  («Убрать», «Все N», «Где стоят») keeps working. A drop only counts when the drag began on a bucket, so a tap on the
  stage never adds a flower.
- **Sheet height.** In workshop mode the phone sheet opens one bucket row high by default; the list mode keeps «half».
- **One bucket per catalogue item** (`rose_red`, `rose_cream` are separate buckets), grouped into sections by today's
  filters (`flowerGroup`). No colour picker inside a bucket.

## Left to the builder

- Exact bucket art (stacked library thumbnails in a CSS pail, or generated pails) and sizes.
- Drag thresholds, flight curve and timing, within the feel above.
- How the shelf model is split from `app.js` (a new `js/workshop.js` rendering into the existing tab panels is
  expected; `app.js` exposes the actions it needs).
- How many petals and how the sky is served on desktop vs phone (reuse the splash assets).
