# Far-east 9–16-gap façade closure wave

Exact preflight tree `8f2b64c391025031b701aea20e663cb3c0ea47c5`. Across 29 x≥0 cells with 9–16 missing mapped intersections, conservative screening found 332 distinct unstyled outlines. Of 189 individually eligible ones, these 22 close both fully admissible cells. The 167 individually clear cases inside other, still-blocked cells are deferred; they do not count as completions.

| Cell | Before | After | Modeled style |
|---|---:|---:|---|
| `[0,-6]` | 0/13 | 13/13 | READY |
| `[6,10]` | 5/14 | 14/14 | READY |
| `[0,-5]` | 20/53 | 21/53 | BLOCKED: 32 footprints still lack façades |

The other 1,005 cells are identical to the exact prior ledger. Style-ready increases from 137 to 139. No cell's individual fidelity changed. Of the 143 screened-out sources, 59 intersect actual rendered road, channel or water triangles over positive whole-footprint area; 54 have nonstandard source shapes; 16 are named, attached to authored evidence or referenced; 11 have incompatible source tags or heights; and three fail every conservatively padded placement. These are geometry and source checks, not surveyed clearances or legal access decisions.

Each pin replaces the original two triangles on exactly one existing wall with bounded opaque relief (maximum depth 0.16 m). The old coplanar wall is removed; the original boundary seams remain, all new interior edges are paired with opposite winding, and the projected wall area is unchanged. The new geometry adds neither windows nor doors, commercial uses, outward obstructions or roof treatment. Road alignment, crossings, channel and water contours, footprints, roads, roofs, shadows and all three palette textures are preserved. Twenty-two paired native diagnostic views at 1.74 m had identical before/after pose and draw count, and 50,032–85,904 strong difference pixels. These cameras prove the mapped-wall geometry is visible; they do not establish public access or a matching present-day elevation.

The 43 modeled panels add 688 triangles, 1,544 vertices and 47,360 packed bytes in two already-existing chunks, with no added draw chunk or index-width promotion. The independent ledger checker derives all positive-area cell intersections and ownership anchors, confirms the geometry/class deltas and proves the other rows unchanged by digest.

Run `node tests/dense-block-far-east.mjs --installed`, `node tests/dense-block-far-east-ledger.mjs <after> [exact-prior]`, and `python tests/dense-block-far-east-native.py /tmp/uttara-far-east-native --all`. The admissions fixture records all 332 source decisions. Integration imports/spreads `denseBlockFarEast` into the existing pin table and fingerprints `data/dense-block-far-east.js`.
