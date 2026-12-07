# Florist's Workshop, Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A second catalogue mode, «мастерская», where flowers are picked from buckets on a shelf by tap or drag and fly into the 3D bouquet; plus a transparent-stage option, and the Vverx look (sky behind the bouquet) on the demo.

**Architecture:** Pure helpers in a new classic script `js/workshop.js` (mode switch, shelf model, gesture and flight maths, shelf HTML). `js/app.js` keeps all bouquet state and calls them: in workshop mode `renderCatalog` writes the shelf into `#catalog`, and the bucket pointer handlers call the existing `setCount`. The 3D stage gets one generic option, `transparent`. Phase 2 (presets, gifts, paper, card shelves) is a separate plan.

**Tech Stack:** Static site, classic scripts sharing one global scope, three.js ES module for the stage, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-07-florist-workshop-design.md`

## Global Constraints

- No build step, no new dependencies. New classic scripts follow `js/sheet.js`: IIFE, helpers exported on `root` and through `module.exports` in Node.
- No new top-level `const/let/function` name may clash with another page script (`tests/scripts.test.js` checks it).
- `SHOP.catalogue: 'workshop' | 'list'`, default `'list'`; `?catalogue=` overrides it. Sana's default look and behaviour must not change.
- Tasks 1–7 are built on `feat/workshop`, branched from `main`, with no Vverx files. Task 8 is on `demo/vverx` only.
- Test baseline: `npm test` → 656 pass / 3 known failures (wrap-geom, scene3d greenery). After every task: same 3 failures, nothing else.
- Before every commit: a fresh screenshot (for anything visible) and the test numbers go to the user; commit only after their «да».
- Text in the UI is Russian; code, comments and commits in English.
- Limits, warnings, undo and `MAX_STEMS` (201) behave exactly as in the list.
- Note: a branch `claude/refactor-app-split-16387c` exists; if it lands in `main` first, rebase and move the `app.js` edits to wherever `renderCatalog` and the panel click handler went.

## Review Focus

1. **The bouquet is full (201 stems):** tapping or dropping a bucket adds nothing, no flower flies, the buckets show as unavailable and the existing «Максимум» banner shows. → test in Task 2 (`canAdd`), check in Task 5.
2. **A drag that ends anywhere but the stage** (outside, `pointercancel`, a second finger, the page scrolling): the lifted flower goes back, no change, no stray ghost left in the page. → test in Task 3 (`dropTarget`), check in Task 6.
3. **Fast repeated taps** (10 in a second): 10 flowers are added, every flying copy is removed when it lands, no ghosts pile up. → check in Task 5 (count of `.ws-fly` after 2 s is 0).
4. **A kind with no photo** (`flowerThumb` returns null): the bucket draws the same drawn head the list uses, and the flight uses that drawing. → test in Task 2.
5. **Reduced motion and keyboard:** with `prefers-reduced-motion` no flight, the head just appears; Enter/Space on a focused bucket adds one, its «−» removes one. → test in Task 4 (`flightPlan` returns `null`), check in Task 5.

---

### Task 0: Branch

- [ ] **Step 1:** From the repo, create a worktree on a new branch from `main` (superpowers:using-git-worktrees): branch `feat/workshop`.
- [ ] **Step 2:** Copy the spec, its mockup `docs/superpowers/specs/assets/2026-12-07-workshop-directions.html` and this plan from `demo/vverx`'s working tree into the new worktree.
- [ ] **Step 3:** Run `npm test`. Expected: 656 pass, 3 fail (the known ones).
- [ ] **Step 4:** Commit `docs: florist's workshop design and phase 1 plan` (docs only; no screenshot needed, still ask).

### Task 1: Catalogue mode switch

**Files:**
- Create: `js/workshop.js`
- Modify: `index.html` (add `<script src="js/workshop.js"></script>` right before `js/sheet.js`)
- Test: `tests/workshop.test.js`

**Interfaces:**
- Produces: `catalogueMode(search: string, shop: object) => 'workshop' | 'list'`

- [ ] **Step 1: Write the failing tests**

```js
const { catalogueMode } = require('../js/workshop.js');
test('the shop picks the mode, list by default', () => {
  assert.equal(catalogueMode('', {}), 'list');
  assert.equal(catalogueMode('', { catalogue: 'workshop' }), 'workshop');
});
test('?catalogue= overrides the shop; unknown values are ignored', () => {
  assert.equal(catalogueMode('?catalogue=workshop', {}), 'workshop');
  assert.equal(catalogueMode('?catalogue=list', { catalogue: 'workshop' }), 'list');
  assert.equal(catalogueMode('?catalogue=zzz', { catalogue: 'workshop' }), 'workshop');
  assert.equal(catalogueMode('', { catalogue: 'zzz' }), 'list');
});
```

- [ ] **Step 2:** `node --test tests/workshop.test.js` → FAIL (module not found).
- [ ] **Step 3:** Create `js/workshop.js` as an IIFE like `js/sheet.js`; implement `catalogueMode`. Add the script tag.
- [ ] **Step 4:** `npm test` → workshop tests pass; `scripts.test.js` passes (no name clash); 3 known failures only.
- [ ] **Step 5:** Commit `feat: catalogue mode switch for the workshop` (after the user's yes).

### Task 2: Shelf model and bucket markup

**Files:** Modify `js/workshop.js`; Test `tests/workshop.test.js`

**Interfaces:**
- Consumes: `flowerGroup(item)`, `FLOWER_GROUPS` (js/catalog.js, globals on the page; pass them in for Node tests).
- Produces:
  - `shelfSections(kinds: object, countOf: (kind) => number, groups: {key,label}[], groupOf: (item) => string, canAdd: boolean) => {key, label, items: {kind, name, price, n, canAdd}[]}[]` — sections in `groups` order, kinds inside in `kinds` order, empty sections dropped.
  - `bucketHtml(item, art: string, priceText: string) => string` — one bucket: a `<button type="button" class="ws-bucket" data-kind=… aria-label="Добавить: <name>">` holding `art` three times in a `.ws-pail`, the name, the price; when `n > 0` a badge `.ws-badge` with the count and a separate `<button class="ws-minus" data-kind=… data-d="-1" aria-label="Убрать один: <name>">`; `disabled` when `!canAdd`. Names escaped.

- [ ] **Step 1: Write the failing tests**

```js
const KINDS = { rose_red:{name:'Роза красная',price:900,type:'rose'}, euc:{name:'Эвкалипт',price:800,filler:true},
                peony:{name:'Пион',price:1500,type:'peony'}, rose_cream:{name:'Роза кремовая',price:850,type:'rose'} };
const { FLOWER_GROUPS, flowerGroup } = require('../js/catalog.js');
test('kinds are grouped in the filter order, empty groups dropped', () => {
  const s = shelfSections(KINDS, k => (k === 'rose_red' ? 9 : 0), FLOWER_GROUPS, flowerGroup, true);
  assert.deepEqual(s.map(x => x.key), ['roses', 'lush', 'green']);
  assert.deepEqual(s[0].items.map(i => [i.kind, i.n]), [['rose_red', 9], ['rose_cream', 0]]);
});
test('a full bouquet marks every bucket unavailable', () => {
  const s = shelfSections(KINDS, () => 0, FLOWER_GROUPS, flowerGroup, false);
  assert.ok(s.every(x => x.items.every(i => i.canAdd === false)));
});
test('a bucket shows a badge and a minus only when the kind is in the bouquet', () => {
  const on = bucketHtml({kind:'rose_red', name:'Роза <b>', price:900, n:9, canAdd:true}, '<img>', '900 ₸');
  assert.match(on, /class="ws-badge"[^>]*>9</); assert.match(on, /data-d="-1"/); assert.match(on, /Роза &lt;b&gt;/);
  const off = bucketHtml({kind:'rose_red', name:'Роза', price:900, n:0, canAdd:false}, '<img>', '900 ₸');
  assert.doesNotMatch(off, /ws-badge|ws-minus/); assert.match(off, /disabled/);
});
test('a kind with no photo still gets its drawn head as art', () => {
  assert.match(bucketHtml({kind:'x', name:'X', price:1, n:0, canAdd:true}, '<svg id="drawn"></svg>', '1 ₸'), /id="drawn"/);
});
```

- [ ] **Step 2:** run → FAIL. **Step 3:** implement both. **Step 4:** `npm test` → pass (3 known failures).
- [ ] **Step 5:** Commit `feat: workshop shelf model and bucket markup` (after yes).

### Task 3: Bucket gestures

**Files:** Modify `js/workshop.js`; Test `tests/workshop.test.js`

**Interfaces:**
- Produces:
  - `WORKSHOP = Object.freeze({ LIFT_PX: 12, TAP_PX: 6, LONG_PRESS_MS: 500, FLY_MS: 450 })`
  - `bucketGesture(dx: number, dy: number) => 'pending' | 'lift' | 'scroll'` (dy < 0 is up): `'lift'` once the finger has moved up more than `LIFT_PX` and more up than sideways; `'scroll'` once it has moved more than `TAP_PX` mostly sideways or downward; else `'pending'` (a tap if released then).
  - `dropTarget(point: {x,y}, stageRect: {left,top,right,bottom}) => 'stage' | 'none'`

- [ ] **Step 1: Write the failing tests**

```js
test('a small move is still a tap', () => assert.equal(bucketGesture(3, -4), 'pending'));
test('a move up lifts the flower', () => assert.equal(bucketGesture(4, -14), 'lift'));
test('a sideways move scrolls the shelf', () => assert.equal(bucketGesture(10, -3), 'scroll'));
test('a diagonal that is more sideways than up scrolls', () => assert.equal(bucketGesture(15, -13), 'scroll'));
test('a move down scrolls (pulls the sheet), never lifts', () => assert.equal(bucketGesture(0, 20), 'scroll'));
test('only a release over the stage counts', () => {
  const r = {left:0, top:0, right:375, bottom:400};
  assert.equal(dropTarget({x:180, y:200}, r), 'stage');
  assert.equal(dropTarget({x:180, y:401}, r), 'none');
  assert.equal(dropTarget({x:-1, y:200}, r), 'none');
});
```

- [ ] **Step 2–4:** fail → implement → `npm test` pass.
- [ ] **Step 5:** Commit `feat: bucket tap, lift and scroll gestures` (after yes).

### Task 4: Flight path

**Files:** Modify `js/workshop.js`; Test `tests/workshop.test.js`

**Interfaces:**
- Produces: `flightPlan(from: {x,y}, to: {x,y}, reduced: boolean) => null | { ms: number, at: (t: number) => {x, y, scale, opacity} }` — `null` when `reduced`. `at(0)` is `from` at scale 1 opacity 1; `at(1)` is `to` at scale `.35`, opacity 0; the path is a quadratic arc whose apex lies above both ends by `max(60, .25 × distance)` px; opacity stays 1 until `t = .7`. `ms = WORKSHOP.FLY_MS`.
- Also produces: `stageLanding(rect) => {x, y}` — the point the flower flies to: horizontal centre, 40 % down the stage.

- [ ] **Step 1: Write the failing tests**

```js
const P = flightPlan({x:100, y:700}, {x:200, y:300}, false);
test('the flight starts at the bucket and ends at the bouquet', () => {
  assert.deepEqual(P.at(0), {x:100, y:700, scale:1, opacity:1});
  const end = P.at(1); assert.equal(end.x, 200); assert.equal(end.y, 300); assert.equal(end.scale, .35); assert.equal(end.opacity, 0);
});
test('the flight arcs above both ends', () => assert.ok(Math.min(...[.3,.5,.7].map(t => P.at(t).y)) < 300));
test('the flower stays opaque until late in the flight', () => assert.equal(P.at(.6).opacity, 1));
test('reduced motion: no flight', () => assert.equal(flightPlan({x:0,y:0}, {x:1,y:1}, true), null));
test('the landing point is the stage centre, 40% down', () =>
  assert.deepEqual(stageLanding({left:0, top:100, width:400, height:500}), {x:200, y:300}));
```

- [ ] **Step 2–4:** fail → implement → pass.
- [ ] **Step 5:** Commit `feat: flight path from bucket to bouquet` (after yes).

### Task 5: The shelf on the page: tap, minus, long press, fly-in

**Files:**
- Modify: `js/app.js` (`renderCatalog` ~line 262, panel click handler ~line 470, init), `index.html` (link `css/workshop.css` after `css/boutique.css`)
- Create: `css/workshop.css` (generic, neutral look: uses the page's `--acc`, `--surface`, `--line` tokens; every rule scoped under `html[data-catalogue="workshop"]`)

**Interfaces:**
- Consumes: Tasks 1–4; `setCount(kind, delta)`, `setCountTo(kind, text)`, `preview(kind)`, `rub()`, `countOf()`, `MAX_STEMS`, `KINDS` in app.js.
- Produces: `document.documentElement.dataset.catalogue` set to the mode at start; `flyFrom(bucketEl: Element, kind: string)` inside app.js (Task 6 reuses it).

- [ ] **Step 1:** At start, `const CATALOGUE = catalogueMode(location.search, SHOP)`; set `html[data-catalogue]`.
- [ ] **Step 2:** In `renderCatalog`, when `CATALOGUE === 'workshop'`: write `shelfSections(...)` as sections into `#catalog` — each a `.ws-section` with a small label and a horizontal row `.ws-row` of `bucketHtml(item, preview(kind), rub(price))`. The filter chips stay and scroll the row to their section instead of filtering («В букете» keeps filtering to the picked buckets). On desktop (≥ 960 px) each section's buckets wrap into a grid in the right column instead of a sideways row. Buckets show a visible focus ring; text no smaller than the list's. List mode untouched.
- [ ] **Step 3:** Tap on a `.ws-bucket` (click with no lift, or Enter/Space) → `setCount(kind, +1)` and, if a stem was added, `flyFrom(bucket, kind)`. A click on `.ws-minus` → `setCount(kind, -1)` (it must not also add). Disabled buckets do nothing.
- [ ] **Step 4:** `flyFrom`: clone the bucket's first art element into a fixed `.ws-fly` on `<body>` at the bucket's rect; run `flightPlan(from, stageLanding(stageRect), reduced)` with `requestAnimationFrame` (transform/opacity only); remove the element at the end. `null` plan → nothing to fly.
- [ ] **Step 5:** Long press (`WORKSHOP.LONG_PRESS_MS` without a lift or scroll) on a bucket opens a small popover over it with the list's stepper (− typed count +, wired to `setCount` / `setCountTo`); Escape or a tap outside closes it.
- [ ] **Step 6: Check in the browser** (`?catalogue=workshop`, phone 375×812 and desktop): buckets in sections; tap adds and a copy flies into the bouquet and the head grows; «−» removes; Enter on a focused bucket adds; 10 quick taps add 10 and `document.querySelectorAll('.ws-fly').length === 0` 2 s later; with reduced motion emulated nothing flies; at 201 stems buckets are disabled and the banner shows; `?catalogue=list` and no parameter look exactly as before (compare screenshots with `main`).
- [ ] **Step 7:** `npm test` → 3 known failures only.
- [ ] **Step 8:** Show screenshots (phone and desktop, list and workshop) and numbers; commit `feat: workshop flower shelf with tap and fly-in` after yes.

### Task 6: Drag from a bucket into the bouquet

**Files:** Modify `js/app.js`, `css/workshop.css`

**Interfaces:**
- Consumes: `bucketGesture`, `dropTarget`, `flyFrom` (Task 5), `setCount`.

- [ ] **Step 1:** Pointer handlers on `#catalog` for `.ws-bucket`: on `pointerdown` remember the start; on `pointermove` classify with `bucketGesture`. `'scroll'` → let the row scroll and forget the gesture. `'lift'` → `setPointerCapture`, `preventDefault`, show a `.ws-drag` copy of the art under the finger (transform only), mark the stage as a drop zone (`.stage.ws-over` while over it).
- [ ] **Step 2:** On `pointerup`: `dropTarget(point, stageRect) === 'stage'` → `setCount(kind, +1)`, the copy shrinks into the bouquet (reuse `flightPlan` from the drop point to `stageLanding`). Otherwise the copy glides back to the bucket and is removed. `pointercancel`, a second pointer, or `lostpointercapture` → same as a miss. The sheet must not move during a lift (`sheetPullsPanel` already ignores upward moves; check).
- [ ] **Step 3: Check in the browser** (phone emulation with touch and desktop mouse): drag up from a bucket onto the bouquet adds one; drop on the shelf or outside adds nothing and leaves no `.ws-drag` / `.ws-fly`; a sideways swipe on the row scrolls it; rotating the bouquet on the stage and tapping a head to select it work as before.
- [ ] **Step 4:** `npm test` → 3 known failures only.
- [ ] **Step 5:** Screenshots (mid-drag, after drop) and numbers; commit `feat: drag flowers from the shelf into the bouquet` after yes.

### Task 7: Workshop sheet height and transparent stage option

**Files:**
- Modify: `js/sheet.js`, `js/stage3d/world.js`, `js/stage3d/stage.js`, `js/app.js`
- Test: `tests/sheet.test.js`, new `tests/world-clear.test.mjs`

**Interfaces:**
- Produces:
  - `SHEET.SHELF_H: 236` (px: handle, tabs, chips and one bucket row; settle the exact value on a 375×812 screen) and `sheetHeights(viewH, barH, half?: number)` — when `half` is given it replaces the `HALF_SHARE` height, still clamped between peek and full. `initSheet({…, half})` passes it through.
  - `stageClear(transparent: boolean) => {color: string, alpha: number}` exported from `world.js`; `createWorld(canvas, level, {transparent} = {})` builds the renderer with `alpha: transparent` and calls `setClearColor(color, alpha)`. `createStage3d(opts)` reads `opts.transparent`.
  - App: `initSheet({…, half: CATALOGUE === 'workshop' ? SHEET.SHELF_H : undefined})`; `createStage3d({…, transparent: Boolean(SHOP.stage && SHOP.stage.transparent)})`.

- [ ] **Step 1: Write the failing tests**

```js
// tests/sheet.test.js
test('the workshop opens the sheet one shelf high', () => {
  assert.deepEqual(sheetHeights(844, 76, 236), { peek: 92, half: 236, full: 672 });
  assert.equal(sheetHeights(400, 76, 900).half, sheetHeights(400, 76).full);   // clamped to full
});
// tests/world-clear.test.mjs
import { stageClear } from '../js/stage3d/world.js';
test('the stage clears to its flat tone, or to nothing when transparent', () => {
  assert.deepEqual(stageClear(false), { color: '#f3eee9', alpha: 1 });
  assert.deepEqual(stageClear(true),  { color: '#f3eee9', alpha: 0 });
});
```

(If importing `world.js` in Node fails on the `three` import, move `BACKGROUND` and `stageClear` into a tiny `js/stage3d/clear.js` that `world.js` imports, and test that file.)

- [ ] **Step 2–4:** fail → implement → `npm test` → 3 known failures only. Existing sheet test values (`peek 92, half 380, full 672`) unchanged.
- [ ] **Step 5: Check in the browser:** workshop on a phone opens with the bouquet over most of the screen and one bucket row; list mode opens at «half» as before; with a temporary `SHOP.stage = {transparent:true}` set in the console before load (or a `?` debug flag of the builder's choosing, removed after), the stage shows the page background through the canvas, shadows still visible.
- [ ] **Step 6:** Screenshots and numbers; commit `feat: workshop sheet height and transparent stage option` after yes.
- [ ] **Step 7:** Push `feat/workshop`, open a PR to `main` (title `feat: florist's workshop catalogue mode (phase 1)`, body: what it adds, `?catalogue=workshop` to try, Sana default unchanged, test numbers). After merge: wait for Pages and give the user the link.

### Task 8: Vverx look on the demo (branch `demo/vverx`)

**Files:** Modify `js/shop-vverx.js`, `css/vverx.css`

- [ ] **Step 1:** After Task 7's PR is merged: on `demo/vverx`, `git merge main`. `npm test` → 3 known failures only.
- [ ] **Step 2:** `js/shop-vverx.js`: `catalogue: 'workshop'`, `stage: { transparent: true }`.
- [ ] **Step 3:** `css/vverx.css` (CSS only, no new markup or JS):
  - `.stage` background: the splash sky (`assets/splash/vverx/sky-tall.webp` on phones, `sky-wide-1600.webp` wider), so the splash's departure lands on the same sky.
  - A few light petals rising slowly behind the canvas (pseudo-elements on `.stage`, transform-only animation, off under reduced motion).
  - Phone: the copper «Vverx» script (Mr Dafoe, the splash's copper gradient) small at the top of the stage; desktop: the header's `h1` in the same script instead of spaced caps.
  - Shelf: translucent cream glass (`backdrop-filter`), buckets, badges and minus in caramel `#99531F` / plum `#2B0B1D`.
- [ ] **Step 4: Check in the browser** (`http://localhost:8000/?splash=1`, phone and desktop): splash → «Собрать букет» → the builder on the same sky with no visible seam; flowers fly in over the sky; 60 fps is kept on the stage (FPS overlay) with the petals on.
- [ ] **Step 5:** `npm test`; screenshots of splash → builder on phone and desktop and numbers; commit `feat: Vverx workshop look on the sky` after yes. Do not push to public Pages (demo stays private).
