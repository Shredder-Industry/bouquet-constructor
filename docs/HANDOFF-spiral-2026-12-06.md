# Handoff: spiral spike, 201 roses (2026-12-06)

**Resume phrase:** `спираль-201`

New session: say «спираль-201, загрузи последнюю версию и продолжай по docs/HANDOFF-spiral-2026-12-06.md».
Do `git pull` on `main` first, then read this file and docs/research/2026-12-06-rose-bouquets-by-count.md.

## What is in main now
- **Spike `?spiral=1`** (js/spiral-spike.js, throwaway, active only with the query flag): florist spiral layout, phyllotaxis
  seeding, contact by the visible bloom (sepals ignored, `sepal .6`), density `dens .93`, no dark bed (`bed 0`),
  dome and paper by flower count (tables `DOME_BY_COUNT`, `PAPER_LIFT_BY_COUNT`, `PAPER_AIR_BY_COUNT`), heads look along the dome normal.
- **Real changes outside the spike:**
  - stem limit 51 → 201 (js/app.js, js/realistic.js); `DOME_R_MAX` 400 → 760 (js/dome.js)
  - share link v3: 5 bytes a stem, 201 roses ≈ 1.9k characters; v1 and v2 links still decode (js/share.js)
  - camera keeps real scale: `stageSizeRealScale` in js/stage-size.js, used by js/stage3d/stage.js `fitDistance`
    (a bouquet smaller than 51 roses stands back, never below 40 % of the frame)
  - `mixSwaps` in js/dome-pack.js keeps its crowd sums incrementally: identical result, ~3.6× faster at 201
  - paper hooks in js/wrap-geom.js (`lift`, `air` by count) and a bed hook in js/stage3d/wrap.js (both inert without the spike)
- Research and shots: docs/research/2026-12-06-rose-bouquets-by-count.md, docs/research/shots-2026-12-06/ (9, 25, 51, 101, 201; side and top).

## State of the checks
`npm test`: 588 pass, 5 fail. The 5 failures are the same as before this work (baseline 585 pass / 5 fail):
`51 stems pack in under 50 ms`, `kinds are mixed…`, `no greenery out of the side…`, `nothing pokes through…`, `seating never lifts a sprig…`.
Spike contact: 0 visible cuts for 9 to 201 roses (`node cut-check.js`, scratchpad script, not in the repo).

## Next steps, in order
1. **Speed at 201 stems:** spike layout ≈ 1.1 s for heads (`depthInto` ≈ 0.5 s) + ≈ 0.56 s domePack. Cache head points between rounds,
   skip non-bloom points early, cap the rounds. A Verlet near-list was tried and reverted (little gain).
2. **Kinds clump** on 9 and 25 roses (cream on one side): the old failing test `kinds are mixed`.
3. **Gaps:** 2–3 green gaps in the centre of a 201-rose bouquet seen from the top.
4. **Tests for the new code:** add 201-stem cases for layout, scene3d (<100 ms limit) and physics; `stageSizeRealScale` is covered.
5. Decide what leaves the spike: move the count tables and spacing into the real layout (js/dome-pack.js, js/wrap-geom.js),
   then delete js/spiral-spike.js and its hooks.
6. Review the 5 old failures; decide which are real and which are stale expectations.

## Rules for this project (from the owner)
- Reply in Russian; commits in English, Conventional Commits, no Co-Authored-By.
- Push, PR and merge only with the owner's consent. No bare `git stash`. Sub-agents never kill the dev server.
- **fal is paid:** say the price first, wait for «да». Never print `FAL_KEY`. Never click «Показать вживую» (starts a paid generation).
- Merge is not deploy: production deploys and DB migrations only after an explicit «да».
- Git identity is not configured on the machine: ask before committing.
- The owner's bouquet backups are in the browser's localStorage: `spike-backup-state` (the sunflower preset), `spike-backup-state-2` (51 roses).
- Dev server: `http://localhost:8000/index.html?engine=webgl&splash=0&spiral=1`.

## Check scripts (tools/spiral-checks/)
Run from the repo root, plain node, no install.
- `SEPAL=.6 node tools/spiral-checks/cut-check.js .93 201` — do heads cut into each other, and the k-th nearest neighbours.
  Expected now: `cutting >2%: 0`, inner k-th neighbours ≈ 0.70–1.04 for 201 roses (51 roses: ≈ 0.68–1.04).
- `node tools/spiral-checks/perf.js spiral 51,101,201` — layout time (`app` = the real app path, `spiral` = the spike).
  Baseline at 201: domePack ≈ 0.56 s, spike heads ≈ 1.1 s. Use it for next step 1 (speed).
