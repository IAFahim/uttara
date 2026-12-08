# Block [4,-1] façade sweep

The frozen baseline had 118 unmodeled mapped façades. This batch admits 83 standard outlines and three exact five- or six-vertex outlines without changing their rings. The extra outline guard binds the original ID, full coordinates and the chosen wall; the wall uses the existing padding, minimum span and recess depth. One standard candidate moved from its first trial wall to a different original edge because the independent padded test rejected the first. No original wall moved in the map.

| Cell | Before | After | Missing |
|---|---:|---:|---:|
| [3,-1] | 205/222 | 206/222 | 16 |
| [4,-2] | 18/68 | 22/68 | 46 |
| [4,-1] | 84/202 | 170/202 | 32 |
| [4,0] | 151/190 | 154/190 | 36 |
| [5,-1] | 57/97 | 62/97 | 35 |

Thirty-two unstyled footprints in [4,-1] are held because their envelopes visibly intersect 36 rendered road surfaces at positive area. The intersections and source roads are recorded by ID. No claim is made about the *actual* road edge, ownership, use, public access or an independently checked all-side elevation. Cross-cell intersections are not extra unique buildings.

All 86 native GLES controls held pose and draw calls fixed and changed 45,625–85,904 pixels by more than ten intensity levels. The controls disable only the tested façade. The three palette images, source footprint and roofs, shadows, roads, wall seams and supporting geometry stay unchanged. Mesh cost: 169 opaque panels, 2,704 net triangles and 186,240 packed bytes across 3 groups.

Run `node tests/dense-block-4-n1.mjs --installed` for geometry and `python tests/dense-block-4-n1-native.py /tmp/uttara-4-n1 --range 0:14` for paired GLES frames. Repeat with half-open slices through 86 or use `--all`. Generate ledgers in the separate before/after trees. `node tests/dense-block-4-n1-ledger.mjs BEFORE AFTER` independently reconciles the affected ownership, overlaps and examples and verifies all other rows. The complete per-source receipt is `tests/dense-block-4-n1-receipt.json`.
