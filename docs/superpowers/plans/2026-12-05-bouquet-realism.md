# Living Bouquet (poses, leaves, paper round flowers, shadow, tulips) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the WebGL bouquet believable: each head turned and leaning its own way (smoothly with its neighbours), sizes
varied inside the packing, a «Листья (питтоспорум)» greenery kind, paper shaped by the flowers only, the shadow straight
under the standing bouquet, tulips without holes.

**Architecture:** Poses are a new pure classic-script module `js/head-pose.js` applied to `layout3d`'s heads in
`js/scene3d.js`; the per-stem size enters `js/dome-pack.js` through a new `scaleOf` option. The paper
(`js/wrap-geom.js`) is built from flower points only, and a new pure `wrapGeomSeatGreens` lifts or shortens sprigs that
would stand out of the paper's side. The leaf sprig is a procedural GLB built by a Node tool, so the stage loads it like
any other kind. The tulip fix is a wider plug plus dropping detached islands in `js/bloom-cut.js`, then a rebuild.

**Tech Stack:** plain JS (classic IIFE scripts + ES modules in `js/stage3d/`), three.js (vendored), Node `node:test`,
sharp + meshoptimizer for asset tools.

**Spec:** `docs/superpowers/specs/2026-12-05-bouquet-realism-design.md`

## Global Constraints

- Stem state and link format v2 / `localStorage` unchanged: `{id, kind, rot, manual, az, tilt}`; `rot` ∈ [-2, 2]. The new twist comes from `id`, not `rot`.
- Deterministic: twist, size, sink from the stem `id`; the tilt field from the bouquet's `seed` (changes on «Перемешать»).
- Layout + paper for 51 stems ≤ 50 ms in Node (`domePack`) and paper ≤ 20 ms; iPhone ≥ 45 fps (checked by the user).
- «Nothing sticks out» checks use model points (`js/head-shapes-data.js`) for flowers and greenery, with poses applied.
- Global names carry their module's prefix (`tests/scripts.test.js`): `HEAD_POSE_*`, `headPose*`, `WRAP_GEOM_*`, `wrapGeom*`.
- WebGL only; the SVG stage is dead code — do not touch it.
- No fal calls. No push / PR update without the user's «да». Subagents never `pkill` dev servers.
- Leaf price: `leaf_pitt: 600` ₸ in `js/shop.js`.
- `LAYOUT_VERSION` 2 → 3 (old saves and links are re-laid; the site is not launched).
- Commits in English, conventional (`feat:`, `fix:`, `test:` …), as in the repo.

## Review Focus

1. A bouquet of one flower: pose must leave it facing straight up (polar 0 → no lean), size factor still applied, no NaN.
2. «Без упаковки»: `wrapGeomSeatGreens` must not run — sprigs keep their packed places and sizes.
3. A bouquet of greenery only (incl. only leaves): paper still built from the sprigs; seating is a no-op; no NaN.
4. Drag + drop (`dropSwap`) and add/remove after poses: heads still don't overlap more than PEN with their *scaled* sizes.
5. Many leaves (15 on 5 roses): they all get a gap or the collar, none poke through the paper's side.

Each line has its test in the owning task (Tasks 2, 5, 5, 3, 6).

---

### Task 1: Tulips without holes

**Files:**
- Modify: `js/bloom-cut.js` (`BLOOM_PLUG_RADIUS`, new `bloomDropIslands`)
- Modify: `tools/compress-glb.mjs` (call `bloomDropIslands` after `bloomCutKeep` when `--bloom`)
- Modify: `tests/bloom-cut.test.js`, `tests/head-shapes.test.mjs`
- Rebuild: `assets/flowers/mesh/tulip_{yellow,lilac}-{high,mid,low}.glb`, `js/head-shapes-data.js`

**Interfaces:**
- Produces: `bloomDropIslands(indices: ArrayLike<number>, xs, ys, zs: ArrayLike<number>, cutY: number) => Uint32Array` —
  keeps only connected triangle groups that have at least one vertex at or above `cutY`. Vertices are joined by position
  (quantised to 1e-5 of the model's height), not by index (fal models split vertices on UV seams).

- [ ] **Step 1: Write the failing tests**

In `tests/bloom-cut.test.js`:
```js
test('the plug covers the cup floor: BLOOM_PLUG_RADIUS is between .3 and .5 of the bloom width', () => {
  assert.ok(BLOOM_PLUG_RADIUS >= .3 && BLOOM_PLUG_RADIUS <= .5);
});
test('a triangle island wholly under the cut is dropped; one joined to the bloom by a shared position stays', () => {
  // bloom triangle 0-1-2 above cutY=0; stub triangle 3-4-5 below, vertex 3 at the same position as vertex 2 (split seam);
  // loose triangle 6-7-8 below, touching nothing
  const xs = [0,1,0, 0,1,0,  5,6,5], ys = [1,1,0.5, 0.5,-1,-1, -1,-1,-2], zs = [0,0,1, 1,1,0, 5,5,6];
  const kept = bloomDropIslands([0,1,2, 3,4,5, 6,7,8], xs, ys, zs, 0);
  assert.deepEqual([...kept], [0,1,2, 3,4,5]);
});
```
In `tests/head-shapes.test.mjs` replace the centre-only hole test: `HOLE_RADIUS = .3` (× width), and run `holeShare` on
two frames per non-filler kind — straight down (as now) and tipped 45° about X (rotate the frame's points before casting).
```js
test(`no flower model has a hole seen from above or at 3/4: ${kind}`, async () => {
  const frame = headShapeFrame(glb, false);
  for (const [name, f] of [['top', frame], ['q34', tippedFrame(frame, 45)]]) {
    const share = holeShare(f);
    assert.ok(share >= HOLE_MIN_HIT, `${kind} ${name}: ${(share * 100).toFixed(0)} % of the rays hit`);
  }
});
```
(`HOLE_MIN_HIT` stays .8; add `tippedFrame(frame, deg)` returning `{...frame, points: rotatedAboutX}`.)

- [ ] **Step 2: Run to verify they fail**

Run: `node --test tests/bloom-cut.test.js tests/head-shapes.test.mjs`
Expected: FAIL — `bloomDropIslands` not a function; plug radius .12; both tulips fail the new hole test (≈85 % / 92 %).
If any *non-tulip* kind fails the 3/4 or top test, stop and report the kind and share to the controller — do not loosen.

- [ ] **Step 3: Implement** — set `BLOOM_PLUG_RADIUS = .4`; write `bloomDropIslands` (union-find over welded positions);
  in `tools/compress-glb.mjs` apply it to the kept indices of every primitive when `--bloom` is given; export it.

- [ ] **Step 4: Rebuild the tulips and the shapes**

Run: `node tools/build-flower-meshes.mjs tulip_yellow tulip_lilac && node tools/build-head-shapes.mjs`
Expected: 6 GLBs written, sizes within ±20 % of the old ones; `js/head-shapes-data.js` rewritten, < 120 KB.
If the hole test still fails at .4, try `.5`; if it still fails, lower `BLOOM_CUT_SHARE` for the plug kinds only is NOT in
scope — report to the controller.

- [ ] **Step 5: Run the tests**

Run: `npm test`
Expected: PASS (all; the two timing tests may fail only under load — rerun them alone).

- [ ] **Step 6: Commit**
```bash
git add js/bloom-cut.js tools/compress-glb.mjs tests/bloom-cut.test.js tests/head-shapes.test.mjs assets/flowers/mesh/tulip_* js/head-shapes-data.js
git commit -m "fix: tulips have no hole round the cup floor; loose bits under the cup are dropped"
```

---

### Task 2: Head poses (twist, lean field, size, sink)

**Files:**
- Create: `js/head-pose.js` (classic IIFE, `module.exports` in Node; add `<script>` to `index.html` before `js/scene3d.js`)
- Modify: `js/head-shape.js` (`headShapePoints` honours `head.twist`)
- Modify: `js/stage3d/heads.js` (`headMatrix` uses `h.twist` when it is a number, else `rot × TWIST_PER_ROT`)
- Test: `tests/head-pose.test.js`, `tests/head-shapes.test.mjs`

**Interfaces:**
- Produces (all pure):
  - `HEAD_POSE_TILT = 5` (deg), `HEAD_POSE_WAVES = 3`, `HEAD_POSE_FREQ = 1.5`, `HEAD_POSE_FADE = 35` (deg polar where the
    lean reaches full), `HEAD_POSE_SIZE = .1`, `HEAD_POSE_SINK = .04`
  - `headPoseTwist(id: number) => number` radians in [0, 2π)
  - `headPoseScale(id: number) => number` in [1 − SIZE, 1 + SIZE]
  - `headPoseSink(id: number) => number` share of head size in [0, SINK]
  - `headPoseApply(heads: Head[], seed: number) => Head[]` — new objects; every head gets `twist`; flowers also get the
    lean (dir) and the inward sink (head moved by `−dir0 × size × headPoseSink(id)`); greenery keeps `head` and `dir`.
    `Head = {id, kind, head:{x,y,z}, dir:{x,y,z}, size, filler}` (domePackHeads' shape).
- The lean algorithm is the spike's `fieldAt` + `poseHead` (`docs/mockups/pose-spike.html` lines 280–319) without three.js:
  WAVES plane waves with random unit `w`, `e` and phase from a seeded rng of `seed * 7919 + 17`; field
  `f(u) = Σ e·sin(FREQ·π·(w·u) + phase)`; tangent part `t` of `f` at `dir0`; any downward part of `t` mirrored upward;
  angle `TILT × min(1, polar/FADE) × min(1, |t|/1.2)`.
- Hash: one shared helper `rand(id, salt)` (mulberry32 of `(id * 2654435761 + salt * 40503) | 0`), salts 1 twist, 4 sink, 5 size.

- [ ] **Step 1: Write the failing tests** (`tests/head-pose.test.js`, using `scene.layout3d` heads of `BOUQUETS['51 микс']`
  and `{rose_red: 51}` from `tests/bouquets.js`)
```js
test('same id, same twist / scale / sink; twists cover the full turn', () => {
  assert.equal(headPoseTwist(7), headPoseTwist(7));
  const t = Array.from({ length: 200 }, (_, i) => headPoseTwist(i + 1));
  assert.ok(Math.min(...t) < .3 && Math.max(...t) > 2 * Math.PI - .3);
  for (let i = 1; i <= 200; i++) {
    assert.ok(Math.abs(headPoseScale(i) - 1) <= HEAD_POSE_SIZE + 1e-12);
    assert.ok(headPoseSink(i) >= 0 && headPoseSink(i) <= HEAD_POSE_SINK);
  }
});
test('lean is at most HEAD_POSE_TILT and zero at the top', () => { /* angle(dir, dir0) ≤ 5° + 1e-6; polar(head) < 2° → ≤ .3° */ });
test('neighbours agree: in ≥ 90 % of touching flower pairs with both leans ≥ 1°, the leans point within 60° of each other', () => {
  // touching: |headA − headB| ≤ 1.1 × (sizeA + sizeB) / 2; lean = unit tangent of (dir − dir0) — on 51 roses, seeds 1–3
});
test('rim heads never face lower than they did: dir.y ≥ dir0.y · cos(TILT) − 1e-9', () => {});
test('heads only sink inward: |head| ≤ |head0| and |head0| − |head| ≤ HEAD_POSE_SINK × size', () => {});
test('greenery keeps head and dir; every head gets a twist', () => {});
test('another seed, another lean field; the same seed, the same poses', () => {});
test('one flower: faces straight up, no NaN', () => { /* Review Focus 1 */ });
```
In `tests/head-shapes.test.mjs`:
```js
test('headShapePoints turns a shape by head.twist round its own axis before laying it along the stem', () => {
  const shape = { width: 2, points: [1, 0, 0] };
  const p = headShapePoints({ head: {x:0,y:0,z:0}, dir: {x:0,y:1,z:0}, size: 2, filler: false, twist: Math.PI / 2 }, shape)[0];
  // three's setFromAxisAngle(UP, +90°) takes +X to −Z
  assert.ok(Math.abs(p.x) < 1e-9 && Math.abs(p.z + STAGE_SIZE_WIDEN) < 1e-9);
});
```

- [ ] **Step 2: Run to verify they fail** — `node --test tests/head-pose.test.js tests/head-shapes.test.mjs` → FAIL (module missing; twist ignored).

- [ ] **Step 3: Implement** `js/head-pose.js`; in `headShapePoints` compose `turnFromUp(dir) × axisAngle(Y, twist || 0)`;
  in `heads.js` `headMatrix(h, rot, model)` use `Number.isFinite(h.twist) ? h.twist : (rot || 0) * TWIST_PER_ROT`.

- [ ] **Step 4: Run** `npm test` → PASS (scripts.test.js accepts the new globals' prefixes).

- [ ] **Step 5: Commit** — `feat: head poses — each head turned its own way, leaning gently with its neighbours`

---

### Task 3: Per-stem size inside the packing

**Files:**
- Modify: `js/dome-pack.js`
- Test: `tests/dome-pack.test.js`

**Interfaces:**
- Consumes: `headPoseScale(id)` (Task 2) — only in tests; `dome-pack.js` takes a function and stays independent.
- Produces:
  - `domePack(stems, kinds, opts)` — new `opts.scaleOf?: (stem) => number` (default `() => 1`); every size the packing uses
    (`sizeOf`, `radius`, `body`) is `headSize(kind) × scaleOf(stem)`.
  - `domePackHeads(stems, kinds, R, headSize, scaleOf = () => 1)` — `size` and `biggest` scaled.
  - `domePackRadius(stems, kinds, headSize = …, scaleOf = () => 1)`.

- [ ] **Step 1: Write the failing tests** — with `scaleOf = s => kinds[s.kind].filler ? 1 : headPoseScale(s.id)`:
```js
test('scaleOf: heads overlap at most by PEN with their own sizes (51 roses, 51 микс, seeds 1–3)', () => {});
test('scaleOf: no flower further than its own width from its nearest neighbour (no holes)', () => {});
test('scaleOf: domePackHeads gives each head its scaled size; domePackRadius grows with the scaled area', () => {});
test('scaleOf after an edit: dropSwap / insert / remove keep overlaps ≤ PEN with scaled sizes', () => { /* Review Focus 4, via domePack opts.from */ });
```
- [ ] **Step 2: Run** `node --test tests/dome-pack.test.js` → FAIL (sizes unscaled: overlap > PEN).
- [ ] **Step 3: Implement** the option; default behaviour byte-for-byte unchanged (existing tests untouched).
- [ ] **Step 4: Run** `npm test` → PASS; `51 stems pack in under 50 ms` still passes alone.
- [ ] **Step 5: Commit** — `feat: the dome packs each head at its own size`

---

### Task 4: Poses on the stage

**Files:**
- Modify: `js/scene3d.js` (`pack`, `layout3d`, `LAYOUT_VERSION = 3`; globals list gains `headPoseApply, headPoseScale`)
- Modify: `js/app.js` (`layoutOf` at line ~162 and `stageSizeOf(SCENE.layout3d(...))` at line ~374 pass the options)
- Test: `tests/scene3d.test.js`, `tests/webgl-default.test.js` if it pins `layoutOf`

**Interfaces:**
- Consumes: `headPoseApply`, `headPoseScale` (Task 2); `domePack`/`domePackHeads`/`domePackRadius` with `scaleOf` (Task 3).
- Produces: `layout3d(stems, opts = {})` with `opts = {seed?: number = 1, wrapped?: boolean = true}` →
  `{R, heads}` — heads posed (Task 2) and, when `wrapped`, seated (Task 5 adds the seating; here only the option is threaded).
  `scaleOf = s => kinds[s.kind].filler ? 1 : headPoseScale(s.id)` is used by `pack`, `layout3d` and `dropSwap`'s radius.
- `app.js`: `layoutOf: stems => SCENE.layout3d(stems, {seed: state.seed, wrapped: state.wrap !== 'none'})`, same options at
  the `stageSizeOf` call.

- [ ] **Step 1: Write the failing tests** (`tests/scene3d.test.js`)
```js
test('layout3d poses the heads: every head has a twist; the same stems and seed give the same heads', () => {});
test('layout3d: «Перемешать» (seed+1) changes leans but not twists or sizes', () => {});
test('LAYOUT_VERSION is 3', () => assert.equal(scene.LAYOUT_VERSION, 3));
```
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** the wiring.
- [ ] **Step 4: Run** `npm test` → PASS. The existing paper tests in `tests/wrap-geom.test.js` («nothing pokes through»,
  «no bare stem above the edge») now run on posed heads and must still pass; if one fails, fix the cause (not the test)
  or report.
- [ ] **Step 5: Commit** — `feat: the stage draws the posed heads; old layouts are re-laid`

---

### Task 5: Paper round the flowers only; greenery seated over the edge

**Files:**
- Modify: `js/wrap-geom.js` (`wrapGeomPaperShape`, new `wrapGeomSeatGreens`; drop `WRAP_GEOM_COLLAR_DIP`/`COLLAR_SINK` logic)
- Modify: `js/scene3d.js` (`layout3d` calls `wrapGeomSeatGreens` after posing when `opts.wrapped`)
- Test: `tests/wrap-geom.test.js`

**Interfaces:**
- Consumes: posed heads from `layout3d` (Task 4).
- Produces:
  - `wrapGeomPaperShape(heads, R)` → `{radiusAt, edgeAt, tieY}`: radius from flower points only; a bouquet of greenery only
    keeps today's branch (outline from sprigs below the edge). `collar` is removed from the result.
  - `WRAP_GEOM_GREEN_SINK = .04` (× R): how deep under the edge a sprig point may stand outside the paper.
  - `WRAP_GEOM_SEAT_LIFT = .6` (× sprig size): the most a sprig is lifted; `WRAP_GEOM_SEAT_MIN = .5`: the smallest size factor.
  - `wrapGeomSeatGreens(heads, R) => Head[]` — new objects. For each sprig: `depth` = max over its points `p` with
    `hypot(p.x, p.z) > radiusAt(p.y, a)` of `edgeAt(a) − GREEN_SINK·R − p.y`. If `depth > 0`: move `head.y` up by
    `min(depth, SEAT_LIFT × size)`; if points still poke, shrink `size` by ×.9 steps (not below `SEAT_MIN` of the
    original) until none do. Flowers untouched. No flowers → returns `heads` unchanged.

- [ ] **Step 1: Write the failing tests** (replace the three collar tests at lines 198–235)
```js
test('the paper ignores greenery: its radius with the sprigs equals without them (± .005 R), every BOUQUETS bouquet, seeds 1–3', () => {});
test('no greenery out of the side: after seating no sprig point lies outside the paper deeper than GREEN_SINK under the edge, BOUQUETS × seeds 1–3', () => {});
test('seating moves sprigs up or shortens them, never down and never larger; flowers untouched', () => {});
test('greenery only: paper finite, seating is a no-op', () => { /* Review Focus 3 */ });
test('without a wrap layout3d does not seat: sprigs keep their packed places and sizes', () => { /* Review Focus 2, layout3d(stems, {wrapped:false}) */ });
```
Keep and still pass: «nothing pokes through» (flower points only now), «no bare stem above the edge», «the paper hugs»,
«51 mixed: paper built in under 20 ms» (seating included in the timing).
- [ ] **Step 2: Run** `node --test tests/wrap-geom.test.js` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` → PASS.
- [ ] **Step 5: Commit** — `feat: the paper wraps the flowers only; greenery stands over its edge, never out of its side`

---

### Task 6: «Листья (питтоспорум)» kind

**Files:**
- Create: `tools/build-leaf-sprig.mjs` — writes `assets/flowers/mesh/leaf_pitt-{high,mid,low}.glb`
- Create: `tools/leaf-shots.html` — renders the sprig GLB (three.js, transparent background) in the three shots and saves
  `assets/flowers/fal/leaf_pitt_{side,q34,top}.png` (1024 px) via download links
- Modify: `js/library.js` (kind `leaf_pitt`, after `gypsophila`), `js/shop.js` (`leaf_pitt: 600` in the greenery row),
  `tools/prep-flowers.mjs` (optional kind arguments, see Step 4)
- Generated: `js/head-shapes-data.js`, `assets/flowers/v2/leaf_pitt_*.webp`, FLOWER_VIEWS block in `js/library.js`
- Test: `tests/leaf-sprig.test.mjs`, existing `tests/library.test.js`, `tests/head-shapes.test.mjs`, `tests/dome-pack.test.js`

**Interfaces:**
- Library entry: `leaf_pitt: {name:'Листья (питтоспорум)', type:'eucalyptus', tier:2, filler:true, cm:{head:5, height:45, tail:.85}, views:FLOWER_VIEWS.leaf_pitt}`
  (`type:'eucalyptus'` so the dead SVG drawing still has an art for it).
- Sprig geometry = the spike's `sprigGeometry` (pose-spike.html lines 169–206): 4 leaves, golden-angle turn, lower ones
  spread; leaf texture = the spike's `leafTexture` drawn as an SVG string and rasterised by sharp (no canvas in Node).
  Per level: plane segments `low 2×5 / mid 4×10 / high 6×14`, texture `64×128 / 128×256 / 256×512`; material
  `alphaMode: MASK, alphaCutoff .5, doubleSided`. GLB written by hand (JSON + BIN chunks), readable by `tools/glb-read.mjs`.

- [ ] **Step 1: Write the failing tests** (`tests/leaf-sprig.test.mjs`)
```js
test('the leaf sprig GLB exists at every level and reads back with triangles, uvs and one texture', async () => {});
test('the sprig has more triangles at high than at low', async () => {});
```
and in `tests/dome-pack.test.js`:
```js
test('15 leaves on 5 roses: every sprig is in a gap or the collar, none poke through the paper after seating', () => { /* Review Focus 5 */ });
test('no leaves ordered, none on the stage: layout3d heads contain leaf_pitt only when the stems do', () => {});
```
- [ ] **Step 2: Run** → FAIL (no GLB, no kind; `library.test.js` fails on missing shots once the kind is added).
- [ ] **Step 3: Implement** `tools/build-leaf-sprig.mjs`; run `node tools/build-leaf-sprig.mjs && node tools/build-head-shapes.mjs`.
- [ ] **Step 4: Card shots (controller does this step, in the built-in browser)** — serve the worktree, open
  `tools/leaf-shots.html`, save the three PNGs into `assets/flowers/fal/`, then run
  `node tools/prep-flowers.mjs leaf_pitt` (writes `assets/flowers/v2/leaf_pitt_*.webp` and the FLOWER_VIEWS entry).
  `assets/flowers/fal/` is git-ignored and only partly present in the worktree, and `prep-flowers` today processes every
  kind and needs `fal/picks.txt`: the builder first adds kind arguments to `tools/prep-flowers.mjs` (only the named
  kinds are cropped and only their FLOWER_VIEWS entries rewritten; a kind without a `picks.txt` line uses its
  `_side.png`). Check the side shot by eye.
- [ ] **Step 5: Add the library entry and the price; run** `npm test` → PASS (library: three shots on disk; head shapes: every kind; sprite budget ≤ 6 MB).
- [ ] **Step 6: Commit** — `feat: «Листья (питтоспорум)» — a greenery kind with a procedural sprig, 600 ₸ a sprig`
  (`assets/flowers/fal/` PNGs are not in git — check `.gitignore` and add only what the other kinds commit).

---

### Task 7: The shadow straight under the bouquet

**Files:**
- Create: `js/stage3d/sun.js` (ES module, no three import): `SUN_TILT_DEG = 8`, `SUN_TURN_DEG = 135`,
  `sunPosition(R: number) => {x, y, z}` at distance `4R`, `SUN_TILT_DEG` from the vertical, turned `SUN_TURN_DEG` from +X
  towards +Z (light from the back-left, so the side camera sees a soft shadow in front at the stems' feet)
- Modify: `js/stage3d/world.js` (`fit` uses `sunPosition(R)`; shadow box fit stays; `PCFSoftShadowMap` allowed if it
  costs < 1 ms on desktop — builder's call)
- Test: `tests/sun.test.mjs`

**Interfaces:**
- Produces: `sunPosition(R)`; `shadowOffset(R, topY, floorY) => number` = horizontal distance from the axis of the shadow
  of the point `(0, topY, 0)` on the floor.

- [ ] **Step 1: Write the failing tests**
```js
test('the sun is nearly overhead: 5° ≤ angle from vertical ≤ 12°', () => {});
test('the heads' shadow falls under the bouquet: shadowOffset(R, 1.2R, −4R) ≤ .8 R', () => {});
```
- [ ] **Step 2: Run** `node --test tests/sun.test.mjs` → FAIL.
- [ ] **Step 3: Implement**; world.js imports `./sun.js`.
- [ ] **Step 4: Verify in the browser** (controller or builder with the built-in browser): open the app with a preset,
  views «Сбоку» and «Сверху»; screenshot shows the shadow round the stems' feet, not off to one side. `npm test` → PASS.
- [ ] **Step 5: Commit** — `feat: the bouquet stands on the table with its shadow right under it`

---

### Task 8: Whole-branch check and hand-over

- [ ] **Step 1:** `npm test` — all pass (timing tests rerun alone if they fail under load; report both runs).
- [ ] **Step 2:** In the built-in browser: «51 красная роза», «Нежный», «Мишка и пионы» + 3 leaves, a tulip bouquet —
  screenshots side and top; no holes, no paper bulges round greenery, leaves only where ordered, shadow under the bouquet.
- [ ] **Step 3:** Final whole-branch review (subagent), fix CRITICAL/HIGH.
- [ ] **Step 4:** Ask the user before `git push` (PR #25). Ask the user to check fps on iPhone (≥ 45 on 51 stems, rotating).
- [ ] **Step 5:** Offer to update `~/Desktop/Dev Settings/PROJECTS.md`.
