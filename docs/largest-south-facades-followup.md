# Completing the admissible southern sweep

The follow-up covers 282 previously unstyled footprints in [-4,-13]: 276 from the standard wall-position sweep and six recovered by testing intermediate offsets. Together with the first 96, 378 unique mapped outlines now have an estimated recessed wall. Nothing about the source outlines, roofs, roads, utilities, palette or building use changed.

| Cell | Before this batch | After | Still missing |
|---|---:|---:|---:|
| [-4,-13] | 178/573 | 460/573 | 113 |
| [-5,-13] | 98/148 | 100/148 | 48 |
| [-4,-12] | 92/231 | 97/231 | 134 |
| [-3,-13] | 3/65 | 8/65 | 57 |

All four remain BLOCKED. Crossing footprints are counted in each intersected cell, never twice as unique buildings. The first batch’s [-4,-14] row stays at 8/15. No verifiable change to identity, street access, height or all-side fidelity is implied.

Of the 113 held buildings: 57 have no wall long enough for a 0.58 m half-band under the unchanged width rule. Fifteen had no safe position among 81 offsets per edge including the endpoints 0.10 and 0.90; this is a finite search, not a proof about every possible offset. Thirty-eight intersect 43 rendered road surfaces at positive area. Three original outlines have 5, 5 and 6 vertices, outside this kernel. No blocker was waived. `tests/dense-block-largest-south-rest-receipt.json` records their IDs and evidence.

Geometry: +361 opaque panels, +5,776 net triangles and +375,808 packed bytes. The native runs isolated each of the 282 source IDs on its respective stage: camera and draw counts matched and each changed 35,378–85,904 of 120,000 pixels by more than 10 intensity levels. Cameras are local geometry witnesses, not street-access evidence.

Run `node tests/dense-block-largest-south-rest.mjs --installed` for the standard cohort and append `--tail` for the fine sweep. For per-source native images, run `python tests/dense-block-largest-south-rest-native.py /tmp/uttara-south --range 0:12` in half-open slices through 276; use `--tail --all` for the six extra. For provenance, standard controls have the other 275 standard pins and the first 96 active; fine-sweep controls additionally have the other five fine-sweep pins active. The release ledger check is `node tests/dense-block-largest-south-rest-ledger.mjs FIRST_96_LEDGER FINAL_LEDGER --both`. This independently reconciles all 1,008 cells, including unchanged examples, summary classification and triangle deltas.
