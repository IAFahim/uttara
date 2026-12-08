# East closure wave through eight existing façade gaps

Baseline regional tree `85b477eddbb2ffab66158900eb8b9c53529d4821`. The repeated source audit of 125 x≥−8 rows with one through eight unstyled intersections found 525 distinct underlying building outlines. Of those, 238 individually pass the unchanged opaque kernel plus its independent padded witness. Only 28 populate the full set of newly closable rows; the remaining 210 are in mixed-blocked rows and are deliberately not presented as full closures.

The 287 actual holds remain in the per-source receipt: 125 positive-area whole-outline road/channel/water mesh conflicts, 85 nonstandard source shapes, 52 named/attached/referenced sources, 22 incompatible source tags/heights, and three failed conservative access/view/pocket screens. These are geometry/source conditions, not an assertion about legal clearance, present occupation, measured road widths or a new building survey. No roads, parcels, possible crossing topology, water, footprints, roof geometry, shadows or texture sources are altered to admit anything.

| Cell | Before | After | Modeled style |
|---|---:|---:|---|
| `[-2,1]` | 7/14 | 14/14 | READY |
| `[-1,-7]` | 0/5 | 5/5 | READY |
| `[1,-1]` | 0/6 | 6/6 | READY |
| `[7,-12]` | 6/11 | 11/11 | READY |
| `[7,-11]` | 3/9 | 9/9 | READY |
| `[-1,1]` | 11/77 | 14/77 | BLOCKED |
| `[0,-1]` | 3/42 | 4/42 | BLOCKED |
| `[1,0]` | 41/137 | 43/137 | BLOCKED |
| `[2,-1]` | 73/157 | 74/157 | BLOCKED |

Each pin removes the two original triangles from the admitted existing wall and restores the geometric boundary with bounded opaque relief; none inserts a window, door, storefront, roof treatment, or an outward object. The 28 native before/after pairs keep the paired pose and draw count exactly, with 51,742–85,904 strong difference pixels and no public-access claim from the diagnostic ground view. The batch adds 52 opaque panels, 832 triangles, 1,856 vertices and 56,960 packed bytes across six existing building chunks; no index-width promotion. Independent footprint clipping, ownership anchors and full before/after grid comparison prove exactly these nine cells change and individual fidelity remains unverified.

Validate with `node tests/dense-block-east-extended.mjs --installed`, `node tests/dense-block-east-extended-ledger.mjs <after> [exact_prior]` and `python tests/dense-block-east-extended-native.py /tmp/uttara-east-extended-native --all`. The fixture `tests/dense-block-east-extended-admissions.json` identifies all 525 source decisions. Production integration only imports and fingerprints the new appendix.
