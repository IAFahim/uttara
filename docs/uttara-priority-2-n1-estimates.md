# Priority Uttara block [2,-1]

Exact priority input tree `69533693a875c7dae55d4c32d310bd324fee108e`. All 83 mapped outlines without façades in this cell were evaluated against the source footprints, rendered road and water geometry, neighboring façades and utilities. Sixty-six bounded opaque wall replacements passed the unchanged production and independent conservative SAT checks. These are visibly modeled estimates, not measured elevations, access paths or claims of individual fidelity.

| Cell | Before | After | Modeled style |
|---|---:|---:|---|
| `[2,-1]` | 74/157 | 140/157 | BLOCKED: 17 mapped façades remain |
| `[2,-2]` | 38/109 | 40/109 | BLOCKED: 69 remain |
| `[2,0]` | 60/123 | 61/123 | BLOCKED: 62 remain |
| `[3,-1]` | 102/222 | 106/222 | BLOCKED: 116 remain |

The other 1,004 cells are identical. There is no increase in completed cells. The admissions fixture records the positive overlap area and exact road identity for each of the thirteen whole-envelope road holds (0.280–23.235 square meters per ribbon). The widths are mapped-class estimates, not surveys; no inferred conflict was ignored or presented as reconciled. Three irregular rings remain outside the standard footprint rule: `w502062517`, `w502553745` and `w504665398`. The padded centered placement for `w504665382` fails conservative separation from the concave `w504665398` outline and no screened alternate was admitted. `w502553561` likewise rejected its first wall near `w502553750`; only its independently cleared edge 2 at t=0.20 is installed.

Original coplanar wall triangles are removed. New wall triangles stay inside the original boundary and use ≤0.16 m inset depth; their projected area and original corner seams are unchanged, and every new interior edge has opposite winding and exactly two incident triangles. No openings, roofs, water, road alignment, building masses, shadows or palette textures change. The 121 opaque panels add 1,936 triangles, 4,312 vertices and 132,352 packed bytes in one existing building chunk with no added draw chunk or index-width promotion.

Validate with `node tests/dense-block-2-n1.mjs --installed`, `node tests/dense-block-2-n1-ledger.mjs <after> [exact-prior]` and `python tests/dense-block-2-n1-native.py /tmp/uttara-priority-2-n1-native --all`. The native pairs keep the same local 1.74 m diagnostic pose and draw count; that camera does not establish public access. Integration only imports/spreads `denseBlock2N1` and fingerprints `data/dense-block-2-n1.js`.
