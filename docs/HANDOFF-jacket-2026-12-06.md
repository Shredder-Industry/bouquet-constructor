# Handoff: snug paper («куртка») and the peony cavity (2026-12-06, night)

**Resume phrase:** `куртка`

New session (any account): say «куртка: загрузи последнюю версию и продолжай по docs/HANDOFF-jacket-2026-12-06.md».

```bash
git clone https://github.com/Shredder-Industry/bouquet-constructor.git   # only if there is no copy yet
git -C bouquet-constructor checkout main && git -C bouquet-constructor pull
```

Read this file, docs/research/2026-12-06-bouquet-method.md (the rules and numbers) and the older docs/HANDOFF-spiral-2026-12-06.md
(project rules, still valid). Dev server that always serves the latest files: `python3 tools/nocache-server.py` (port 8001).
The push needs GitHub access to Shredder-Industry/bouquet-constructor.

## The owner's paper rules («куртка»), settled 2026-12-06
1. From above the paper is always a circle; only its size follows the count.
2. Snug, like a jacket of the right size: squeeze the flowers, never the paper.
3. The edge sits a little below the heads; the flowers stand wholly above the paper.
4. The side is a straight cone from the tie to the edge.
5. Every kind is packed tight. 6. The dome stays per kind.
7. Greenery may hang over the edge but never cuts a flower or the paper.

## Start here: where we stopped
The owner looks at stand 4 «Мишка и пионы» (`?engine=webgl&splash=0&stand=4&view=side`, tilt the camera down and zoom, the
oblique view) and says: «никаких изменений почему до сих пор столько пространства?». They see a wide paper bowl with a dark
empty cavity under and around the peonies. **This is not fixed yet.**

What is known (stage numbers, R = 137.6):
- Five peonies at r .68–.79 R, y .76–.81 R, size 1.1–1.26 R, drawn extent r 1.32–1.38 R. Low drooping petals of the leaning
  heads sit at y .38–.43, r ~1.35.
- The edge and the rim trade off with the peony `BLOOM_BASE` (js/spiral-spike.js):

  | base | edge | rim |
  |---|---|---|
  | .25 | .29 | 1.35 |
  | .35 (now) | .34 | 1.45 |
  | .5 | .5 | 1.66 |

  A low edge shows the cavity in oblique views; a high edge makes the paper wide.
- Last experiment (uncommitted in this push, in the code): bigger peony leaves in `KIND_LEAVES.peony` (`count: 'every'`,
  leaf len .75, width .26, rise .6) to fill the cavity with the kind's own greenery. **Not yet looked at on the stage.**

First actions of the new session:
1. Open stand 4 on port 8001, check the version (SHA-1 of the served js equals `shasum` of the disk file, `performance`
   transferSize > 0), view top, side and the oblique view.
2. Judge whether the new peony leaves fill the cavity. If not: choose `BLOOM_BASE.peony` between .25 and .35 and/or squeeze the
   rim heads (flowers, not paper), or show the owner an A/B of two options and ask.
3. Check the other peony bouquets: stand 0 («Нежный»), and monobouquets `?items=peony_pink:9`.
4. Reshoot the grids (`.playwright-mcp/kinds.js`, `all.js`, `few.js`) and show the owner before the next commit.
5. Update the peony line in docs/research/2026-12-06-bouquet-method.md if the base or the leaves change.

## What is done (all in this push)
- `wrapGeomConeShape` (js/wrap-geom.js): straight cone, edge at the lowest bloom's base, rim fitted to the petals and the
  points just under the edge, with a hair of room. `?spiral=0` shows the old layout.
- Every kind packed tight (`dens 1`, `jit 0`); kinds with a leaf ring (hydrangea, sunflower) are packed by their bloom
  (`PACK_SHARE`, `SPIRAL_SPIKE_LEAF_RING`); `SPIRAL_SPIKE_PETAL`, `SPIRAL_SPIKE_BLOOM_BASE`.
- Mixed bouquets: `mixedPlan` (sizes over 2.2× apart: big heads round the middle, small ones in rings against them) and
  `hiddenUnder` (a small head never hides under a big bloom).
- Heads recentred on the bouquet by their drawn points. Tests updated (kinds centre on the bouquet's mean; peony leaves test
  exempts peony).
- The temporary `window.__cone` debug hook is removed.

## State of the checks
`npm test`: 608 pass, 3 fail (the same old failures: `nothing pokes through…`, `no greenery out of the side…`,
`seating never lifts a sprig…`). `node --test tests/spiral-spike.test.js`: 15 of 15 pass.

## Rules for this project (from the owner)
- Reply in Russian; commits in English, Conventional Commits, no Co-Authored-By.
- Push, PR and merge only with the owner's consent; a push to main publishes GitHub Pages, say so first. No bare `git stash`.
  Sub-agents never kill the dev server.
- **fal is paid:** say the price first, wait for «да». Never print `FAL_KEY`. Never click «Показать вживую».
- Merge is not deploy. Before any commit show the latest result (screenshot and numbers) and wait for «да».
- Always check that the browser shows the latest version (port 8001, hash equals the disk, loaded from the network) and say so.
- Commit identity: `git -c user.name="Akezhan Shyngys" -c user.email="shyngysaa@Akezhans-MacBook-Air.local" commit`.
