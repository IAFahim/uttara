# Three more north-west blocks with bounded masonry estimates

- **READY modeled style `[-17,8]`:** 3→17/17.
- **READY modeled style `[-15,1]`:** 7→13/13.
- **READY modeled style `[-14,2]`:** 1→3/3.
- **BLOCKED `[-17,7]`:** 50→52/125, leaving 73.
- **BLOCKED `[-15,2]`:** 20→22/105, leaving 83.

The 22 source footprints are ordinary anonymous quadrilaterals with heights already modeled. Each gets one intact-envelope masonry relief following the [local architectural references](uttara-residential-bd.md), never an inferred doorway, glass window, sign, use, or measured building face. The stock margin, inset backing and two-metre clear band all pass with the unmodified runtime guard. Two pairs cross adjacent blocks and count there by positive footprint overlap; none of these collateral contributions changes the corresponding neighboring anchor count. No original footprint, road, water, roof, shadow, utility evidence, or palette texture changes. The additions contain 43 opaque panels, 688 triangles, and 1,544 vertices.

On two unchanged source shells, the 5.5 m estimated roadway `w593328740:5660572318:5660572286` covers approximately 13.734 m² of `w593326733` and 10.449 m² of `w593326734`. Its raw centerline stays at least approximately 1.043 and 1.230 m outside their outlines, respectively, without crossing. Neither contact intersects the selected new wall relief, backing or its protection band, independently checked against actual rendered and width-buffered roads, neighboring shells and water. This does not correct the existing guessed pavement width or guarantee public access.

The nearby exclusions remain blockers rather than extrapolated estimates: `[-18,8]` has a missing unsupported six-corner footprint; `[-17,1]` has two unsupported six-corner footprints; `[-12,3]` has an unsupported 12-corner footprint. Otherwise-admissible partial rows are not changed in this leaf. No individual façade fidelity is marked ready.

`node tests/dense-block-northwest-closure.mjs` tests emitted geometry, winding, clearance, invariants and controls. `node tests/dense-block-northwest-closure-ledger.mjs AFTER BEFORE` verifies all 1,008 rows against exact tree `85b477eddbb2ffab66158900eb8b9c53529d4821` (five changed). `--legacy` emits a ledger with just this batch removed for historical gates. `python tests/dense-block-northwest-closure-native.py /tmp/northwest-closure-native` checks all 22 paired local close-ups (44 captures) at equal 400×300 camera poses and draw counts.
