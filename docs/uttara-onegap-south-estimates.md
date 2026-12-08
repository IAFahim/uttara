# Southern and central one-gap façade estimates

The selected mapped records remain at their exact original footprints, heights, and roof geometry. Five anonymous quadrilaterals receive the existing deepened opaque brick-and-plaster detail. Every selected wall passes the unchanged 2 m exterior inspection and 0.205 m inward check; independent clipping also finds no positive paved-road, water, or channel intrusion into any of their full mapped footprints. The ten opaque recesses add 160 triangles without depicting windows, doors, shops, public paths, verified building use, or surveyed likeness.

| Cell | Modeled after | Source |
| --- | ---: | --- |
| `[-17,-14]` | 1/1, READY | `w1044403369` |
| `[-16,-14]` | 1/1, READY | The same shell's 2.487 m² positive border overlap |
| `[-17,-12]` | 1/1, READY | `w610766388`, including 38.356 m² of its original footprint and the selected west wall |
| `[-16,-12]` | 8/13, BLOCKED | The same `w610766388` shell also brings this row from 7/13 to 8/13 |
| `[-13,1]` | 1/1, READY | `w587803032` |
| `[-13,3]` | 1/1, READY | `w587803034` |
| `[-12,-1]` | 3/3, READY | `w502028508` |

The other 1,001 rows are identical, and the number of individually verified buildings remains unchanged. Two requested cells are intentionally held and unchanged:

- **`[-14,-13]`:** the renderer's `w918354865` water surface overlaps all 48.03 m² of `w593587325`.
- **`[-13,-8]`:** the renderer's `w1021034084` water surface overlaps all 270.25 m² of `w593589543`.

All four midpoint bands are entirely over modeled water in both holds and every one of 801 tested offsets per edge is rejected by the unchanged opaque guard. These are map/renderer alignment conflicts, not claims about actual site use; dated location/shoreline or ground verification is needed. This patch does not move any outline or hide it behind a new detail.

## Winding correction without visible-attribute changes

The positive source ring of `w1044403369` exposed the same four reversed perimeter seams on the previously installed positive rings `w991212453`, `w1007189626`, `w1127348347`, and `w1433253497`. The existing ground-edge direction check for windows now also applies to positive-ring opaque walls. It reorders the 34 added triangles where needed to match the original ground edge, without changing any vertex attributes or the existing window or clockwise output. All 479 previously installed negative-ring meshes plus the four new negative-ring meshes are byte-equivalent to the frozen pre-correction test meshes. All five corrected walls restore the original perimeter seams; 510 indexed signed-normal checks pass. Coverage and triangle counts are identical before and after the winding-only correction.

Run `node tests/onegap-south.mjs FROZEN_LEDGER CANDIDATE_LEDGER` for all 1,008-row checks and actual paved/water geometry, or omit the input paths for the building-level checks. Run `node tests/dense-wall-winding.mjs` for the frozen SHA-256, perimeter and normal tests. Passing `--pre=PATH` with a pre-correction checkout that already contains the five new pins additionally compares every affected index and vertex directly. The sorted 483-mesh negative fingerprint and five positive attribute fingerprints were captured from that pre-correction version.

`python3 tests/onegap-south-native.py BASE_CHECKOUT OUTPUT` reproduces positive visibility for every new wall. Isolated EGL orbit pairs report 1,528 changed pixels each for `w1044403369` and `w610766388`, and 1,632 each for `w587803032`, `w587803034`, and `w502028508` at 640×400. Each uses the same camera and draw-call count as its immutable baseline and submits 32 more triangles. These are tested orbit viewpoints, not evidence of public visibility or survey precision.
