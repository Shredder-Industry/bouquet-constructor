# Handoff: spiral spike, other flower kinds (2026-12-06, evening)

**Resume phrase:** `спираль-виды`

New session (any account): say «спираль-виды: загрузи последнюю версию и продолжай по docs/HANDOFF-spiral-2026-12-06.md».

```bash
git clone https://github.com/Shredder-Industry/bouquet-constructor.git   # only if there is no copy yet
git -C bouquet-constructor checkout main && git -C bouquet-constructor pull
```

Then read this file, docs/research/2026-12-06-flower-kinds.md and docs/research/2026-12-06-rose-bouquets-by-count.md.
Dev server: `PORT=8000 node tools/dev-server.js` in the repo. The push needs GitHub access to Shredder-Industry/bouquet-constructor.

## Start here: where we stopped
We stopped right after the research on other flower kinds. The research is written and pushed; the owner has seen only a
short summary of it, not the profile table, and **has not approved it**. No code for the kind profiles exists yet.

First actions of the new session:
1. Read docs/research/2026-12-06-flower-kinds.md.
2. Tell the owner, in Russian, the findings per kind and the `KIND_PROFILE` table in plain words.
3. Ask for «да» (or corrections) and which kind to start with; suggested: tulips. Write no code before that.

Limits of the research: photos were judged from search thumbnails, mostly front views; the multipliers in the table are
estimates, not measurements, and have to be tuned on the stand.

## What is done
- **Spike `?spiral=1`** (js/spiral-spike.js, throwaway, active only with the query flag): florist spiral layout, phyllotaxis
  seeding, contact by the visible bloom (`sepal .6`, `dens .87`), dome and paper by flower count.
- Since the previous handoff: paper stands off the outline (no dark dot); stem tail from the stem's length (`stem`, 0 = auto);
  paper is a low collar for every kind; inside of the paper lit down to the blooms' base; sepals and leaves only under roses;
  stand of the ready bouquets (`?stand=N&view=side|top`, tools/spiral-checks/stand.html).
- **Research on other flower kinds** (tulip, peony, hydrangea, sunflower, daisy, chrysanthemum, spray rose, greenery,
  lavender, mixed) with a proposed `KIND_PROFILE` table: docs/research/2026-12-06-flower-kinds.md. Not implemented.
- Real changes outside the spike (earlier): stem limit 201, share link v3, real-scale camera, faster `mixSwaps`.

## State of the checks
`npm test`: 604 pass, 3 fail (`no greenery out of the side…`, `nothing pokes through…`, `seating never lifts a sprig…`),
old failures from before this work.

## Next steps, in order
Dome, density, `sepal .6` and `grow 1.15` were tuned on a 7 cm rose and are still applied to every kind.
1. Show the owner the profile table from the research and get «да».
2. **Tulips** as a loose bunch: more upright, uneven height, their own wide leaves (3 of the 9 ready bouquets).
3. **Peony** (strong dome) and **hydrangea** (balls at one height; give it its own `type`).
4. **Sunflower and daisy:** loose spacing, own leaves, paper edge lower.
5. **Greenery in mixed bouquets:** at the rim and in gaps, rising .1–.3 head over the dome.
Check each step on the stand, side and top, before and after.

Still open from before: speed at 201 stems, gaps in the centre of 201 seen from the top, the cut-check numbers below,
201-stem tests, moving the spike into the real layout, the 3 old failures.

## Rules for this project (from the owner)
- Reply in Russian; commits in English, Conventional Commits, no Co-Authored-By.
- Push, PR and merge only with the owner's consent. No bare `git stash`. Sub-agents never kill the dev server.
- **fal is paid:** say the price first, wait for «да». Never print `FAL_KEY`. Never click «Показать вживую» (starts a paid generation).
- Merge is not deploy: production deploys and DB migrations only after an explicit «да».
- Git identity may be unset on the machine: ask before committing. Used so far:
  `git -c user.name="Akezhan Shyngys" -c user.email="shyngysaa@Akezhans-MacBook-Air.local" commit`.
- Before any commit show the latest result (screenshot and numbers) and wait for «да».
- A push to `main` publishes GitHub Pages (https://shredder-industry.github.io/bouquet-constructor/): say so before pushing.
- The owner's bouquet backups are in the browser's localStorage: `spike-backup-state` (the sunflower preset), `spike-backup-state-2` (51 roses).
- Dev server: `http://localhost:8000/index.html?engine=webgl&splash=0&spiral=1`.

## Check scripts (tools/spiral-checks/)
Run from the repo root, plain node, no install.
- `SEPAL=.6 node tools/spiral-checks/cut-check.js .87 201` — do heads cut into each other, and the k-th nearest neighbours.
  Now (2026-12-06, dens .87): `cutting >2%: 587`, worst 38 % of a width. The older note «0 cuts» no longer reproduces:
  the previous commit 0748ad6 gives the same numbers. Not investigated yet.
- `node tools/spiral-checks/perf.js spiral 51,101,201` — layout time (`app` = the real app path, `spiral` = the spike).
  Last run at 201: domePack ≈ 0.22 s, spike heads ≈ 0.37 s.

- `node tools/spiral-checks/gaps.js 201` — holes between blooms seen from above.
- `node tools/spiral-checks/paper-gap.js 9,25,51,101,201` — how the paper hugs the rim.
- Stand of the 9 ready bouquets: `http://localhost:8000/tools/spiral-checks/stand.html` (the tab must be in front, or the
  frames stay empty). One bouquet: `index.html?engine=webgl&splash=0&spiral=1&stand=3&view=top`.
