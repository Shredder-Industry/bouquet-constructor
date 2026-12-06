# Method for each flower kind (2026-12-06)

Built from the owner's complaints and decisions on roses (2026-12-04/05) and tulips (2026-12-06). Every kind goes
through the same list; only the numbers in `KIND_PROFILE` (js/spiral-spike.js) and the kind's own leaves change.
Kind data: [2026-12-06-flower-kinds.md](2026-12-06-flower-kinds.md).

## What the owner asked for (holds for every kind)
1. **Round, centred paper.** Not crooked, not lopsided toward one side (complaint «почему бумага такая кривая»).
   From above the paper is **always a circle** on the tie; only its size changes with the count (the owner, 2026-12-06:
   «бумага всегда должна иметь круглую форму но лишь изменяться в размерах»). So the heads are laid in rings round the
   tie (one head or a small ring of 2–5 in the middle, each next ring as full as it fits, the last spread evenly), big
   flowers of a mixed bouquet in the middle, and the posed bouquet is centred on the tie
   (`roundPlan`, `spiralHeads` in js/spiral-spike.js; the circle in `wrapGeomRadiusOf`).
2. **Paper tight and harmonious, set by the count.** The bouquet must not look empty in a wide cone; the paper hugs
   the flowers closely, small bouquets a tall cone, big ones a collar. Settled with the owner 2026-12-06 («куртка
   нужного размера»):
   - a **straight cone** from the tie to a **level round edge just under the heads**: the flowers stand wholly above
     the paper, which hugs them from below like a collar; no bumps or dents, only light folds;
   - **snug**: the circle is fitted to the packed heads (`wrapGeomConeShape` in js/wrap-geom.js) — to each rim head's
     bloom (`SPIRAL_SPIKE_PETAL`, the bloom's share of the head size) and to the points just under the edge, with a hair
     of clearance; if the flowers don't fit, **squeeze the flowers, never the paper**;
   - **every kind packed tight**, petals touching (`dens 1`, `jit 0` in `KIND_PROFILE`), sunflowers, daisies and tulips
     too; the dome stays per kind and count;
   - a kind whose model carries a ring of its own leaves (hydrangea under the ball, sunflower round the disc) is packed
     and held by its bloom only (`PACK_SHARE`): the ring slides under the neighbours and may hang over the edge;
   - greenery may stick out and hang over the edge, but never cuts a flower or the paper;
   - the edge sits at the lowest bloom's base. For a rose that is above its cup and sepals (the model's bottom .6); a
     peony's ball has no cup, so its base is a quarter up the ball (`BLOOM_BASE`): above that the paper had to hold the
     ball's belly and stood a third of a head clear, lower the stems showed between the balls;
   - mixed bouquets: sizes over 2.2× apart (a sunflower is three daisies on the stage) are laid big heads round the
     middle and the small ones in rings against them (`mixedPlan`), and a small head never hides under a big bloom
     (`hiddenUnder`); nearer sizes (peony and rose) keep the one plan sorted by size, rounder.
3. **No bare stems inside.** Wherever stems show between heads, the kind's own greenery covers them (roses: sepals and
   leaves; tulips: long strap leaves and sheaths). Kinds that stand tight show no gap and need nothing.
4. **Nothing cuts through the paper** — leaves, sprigs, heads.
5. **Nothing cuts through a flower** — a filler (gypsophila, eucalyptus, lavender) never stands in or lies on a bloom;
   it goes to the rim or into a gap, or sinks lower.
6. **Stems detailed:** tapered tubes, own colour per kind, streaks, slanted cut (done for every kind).
7. From the earlier rounds: smooth dome, heads flush with it; rim heads look outward and a little up; from above heads
   stand petal to petal; stems vertical and parallel under the tie; heads 75 % (WEBGL_HEAD_SCALE).

## Steps for one kind
1. Read its row in the kind research: shape (dome or bunch), density, what shows under the heads, paper height.
2. Write `KIND_PROFILE.<type>` with `small` (≤ 25 stems) and `big` (≥ 51); values in between interpolate on log n.
3. Look at monobouquets of 9, 25 and 51 and at the ready bouquets that hold the kind
   (`?stand=x&items=peony_pink:25&wrap=…`), side and top, before and after.
4. Gaps showing stems → add the kind's own leaves, clipped to stay out of blooms and paper.
5. Run `npm test`, `tools/spiral-checks/paper-gap.js`, `perf.js`; check fillers and leaves on the zoomed shots.
6. Show the owner the before/after grid and numbers; commit only after «да».

## Kinds and where to look
| type | ready bouquets (stand N) | notes |
|---|---|---|
| tulip | 3, 5, 7 (stand=3,5,7) | done 2026-12-06, the owner will come back to it |
| peony | 0, 4 | strong dome, tight; two leaves per rim ball fanned outward and a little down (`KIND_LEAVES.peony`, `fan`), filling the hollow between the ball's belly and the paper seen in an oblique view (stand 4); paper the owner's shape, shown by dragging its edge (`?shape=1`): edge +.091 R higher, rim .21 R narrower than the fitted cone (`OWNER_PAPER`), the balls left where they lie (pressed in, they clumped in the middle; `shots-2026-12-06/peony-owner-paper-compare.png`) |
| hydrangea | none — monobouquet only | own `type`, balls at one height, big leaves at 1–3 |
| sunflower | 1 | tight since 2026-12-06, packed by the disc (its leaf ring under the neighbours) |
| daisy (camomile) | 1, 7 | tight since 2026-12-06 |
| daisy (chrysanthemum) | none | like roses, dome a little fuller |
| fillers | all | rim and gaps, .1–.3 head over the dome, never in a bloom |

## Sizes checked against real ones (2026-12-06)
The cap's diameter on the stage against the florists' rule Ø ≈ 1.05 · head · √N (catalogue head sizes, js/library.js).
The drawn heads are 13 % over the catalogue (`grow` 1.15); the paper stands 0.5–1 cm past the cap.

| bouquet | real ≈, cm | cap on the stage, cm |
|---|---|---|
| roses 9 / 25 / 51 / 101 (7 cm) | 22 / 37 / 52 / 74 | 28 / 42 / 57 / 74 |
| peonies 5 / 9 / 25 / 51 (12 cm) | 28 / 38 / 63 / 90 | 32 / 45 / 64 / 86 |
| hydrangea 3 / 7 (18 cm) | 33 / 50 | 42 / 56 |
| tulips 9 / 25 / 51 (4 cm) | 13 / 21 / 30 | 18 / 27 / 37 |
| sunflowers 5 / 15 (12 cm, loose: ×1.3 by the photos) | 36 / 64 | 40 / 60 |
| daisies 15 / 35 (4 cm) | 16 / 25 | 20 / 29 |
| chrysanthemums 15 / 51 (8 cm) | 33 / 60 | 34 / 55 |

From 25 stems on, within ±5 cm. Under that the stage is 4–7 cm wider: the rule is for big counts (9 discs packed tight
are 3.6 heads across, the rule says 3.2). Tulips stand looser by design (leaves show between the cups).

