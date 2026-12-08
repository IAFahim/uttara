# Priority Uttara block [-11,-13], first dense cohort

Exact input `8518d6b0998170f66d9fa744abc9e58ef32f4038` includes the preceding 116-wall central spill. All 236 still-unstyled intersecting source outlines were screened without moving footprints, road edges, water, roof geometry, utilities or props. The 110 staged pins form a compact part of the 146 individually admissible standard faces. They are the nearest 110 to the admitted wall-center minimizing the worst radius in the candidate set (seed `w1019176593`, radius 110.254 m, deterministic tie breaks). The other 36 geometrically admissible pins are frozen as deferred candidates, not marked modeled or native-verified.

| Cell | Before | After | Modeled style |
|---|---:|---:|---|
| `[-11,-13]` | 151/387 | 261/387 | BLOCKED: 126 remain |
| `[-10,-13]` | 68/129 | 71/129 | BLOCKED: 58 remain |

The other 1,006 map rows are unchanged. No newly complete block or exact individual façade is claimed. All 19 original footprints crossing into neighboring `[-11,-12]` are unchanged by this cohort; its five still-unstyled common IDs are listed in the admissions fixture and reserved to the companion lane. There is no new spill into that cell.

Of the remaining 126, 55 intersect actual class-estimated rendered road ribbons over positive whole-outline area (56 pieces, 0.023295–111.864292 square meters each). The receipt records exact source IDs and areas, not surveyed road widths or centerline conflicts. Fourteen have nonstandard original geometry (eleven five-point and three six-point rings). Sixteen fail all 28 unchanged standard/SAT/utility trials. Five are shared-border assignments and 36 are admissible but deferred; no façade is counted for any of those holds.

Every placed solid replaces two original coplanar wall triangles. The source outline, projected face area, original outer seams and roof/shadow/prop geometry remain, with interior seams paired in opposite winding and all additions ≤0.16 m inside the same envelope. No doors, windows, access routes, commercial use or measured elevations are inferred. Added 206 modeled opaque panels, 3,296 triangles, 7,360 vertices and 225,856 packed bytes to one existing group with no extra draws or index promotion. Native pairs use matching geometry-derived positions and draw counts. Those positions establish visible model geometry, not public access.

Integration only imports/spreads `denseBlockM11M13` from `data/dense-block-m11-m13.js` and adds its ledger fingerprint. Run `node tests/dense-block-m11-m13.mjs --installed`, `node tests/dense-block-m11-m13-ledger.mjs <after> [exact-prior]`, and `python tests/dense-block-m11-m13-native.py /tmp/uttara-priority-m11-m13-native --all`.
