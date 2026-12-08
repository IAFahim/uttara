# Priority Uttara block [3,-1]

Exact base `ab0f0208622bad4601a4104e4d57721172504cf6`. Screened all 116 unstyled source outlines. Ninety-nine are bounded opaque replacements that pass production admission and independent padded separating-axis tests against actual nearby roads, water/channel meshes, neighbors, utility lines, poles and props. The whole outlines also pass the independent rendered road/water intersection test. This is geometry-backed animation/map style, not a surveyed present-day elevation, use or public access.

| Cell | Before | After | Modeled style |
|---|---:|---:|---|
| `[3,-1]` | 106/222 | 205/222 | BLOCKED: 17 remain |
| `[3,-2]` | 90/209 | 93/209 | BLOCKED: 116 remain |
| `[3,0]` | 151/202 | 155/202 | BLOCKED: 47 remain |
| `[4,-1]` | 74/202 | 84/202 | BLOCKED: 118 remain |
| `[4,0]` | 150/190 | 151/190 | BLOCKED: 39 remain |

The other 1,003 rows are unchanged in the isolated batch. No new cell is declared completely modeled. The adjacent independent `[2,-2]` scope shares just the already-modeled `w1082057951` footprint with `[3,-1]`; neither touches it. Its admitted sources differ but also contribute to `[3,-2]`. When `[2,-2]` is applied first, `[3,-2]` is instead 97→100/209 (109 remaining); this batch has the same +3 effect there, with the first-plain-mass example already removed by that sibling. Use the sequential prior ledger to validate both batches when integrated together.

These 17 holds remain:

- Fourteen actual positive overlaps with class-estimated rendered road ribbons, between 0.007605 and 38.154138 square meters, with the exact IDs and measured areas in the admissions fixture. No claimed conflict with a surveyed width or actual centerline.
- Two original six-point rings, `w1082057979` and `w502553751`, outside the standard wall guard.
- `w502283581` has no accepted standard placement. All 28 edge/offset trials fail; the recorded first obstructions are mapped neighbors `w467781769`, `w467781684`, `w1082057945`, and the rendered road ribbon `w496413368:4881225562:4881226373`.

No road, water, footprint, original wall boundary, roof, shadow or texture is moved. The two old coplanar triangles on each selected wall are absent. Every new interior seam has exactly two opposing incidences, the original four outer seams and projected wall area are unchanged, and the maximum depth is 0.16 m into the same mapped outline. Added 197 closed opaque panels, 3,152 triangles, 7,088 vertices and 217,376 packed bytes in two existing chunks without added draws or index promotion. Each paired native capture keeps identical poses and draw counts; camera views are evidence of visible models only.

Integration imports/spreads `denseBlock3N1` and fingerprints `data/dense-block-3-n1.js`. Run `node tests/dense-block-3-n1.mjs --installed`, `node tests/dense-block-3-n1-ledger.mjs <after> [exact-prior]`, and `python tests/dense-block-3-n1-native.py /tmp/uttara-priority-3-n1-native --all`.
