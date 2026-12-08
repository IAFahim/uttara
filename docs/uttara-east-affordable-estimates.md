# Eastern one-to-four-gap closure batch

Exact source tree `4a1328c7f1367db6a10060054516edc1cacbc15f`. The census covered 85 cells with one to four missing modeled façades and 197 unique unstyled outlines. There are 100 outlines individually eligible under the existing opaque kernel plus an independent 0.18 m padded-view check. The 45 pins in this batch cover all 24 fully closable cells. The other 55 eligible outlines are left untouched because their cells still contain a separate blocker.

The 97 original holds are 31 whole-envelope positive-area rendered-road/channel/water conflicts, 32 nonstandard footprints, 18 named/attached/referenced records, and 16 incompatible source-tag or height records. The exact building IDs, cells, measured rendered overlap source IDs and areas, and source/evidence hold categories are retained in `tests/dense-block-east-affordable-admissions.json`. Rendered-width overlap is not evidence of a surveyed infringement. No conflict was repaired or silently widened into acceptance.

All new treatments are bounded solid-backed opaque masonry on an original wall plane, using the three existing palettes. No windows, doors, access instructions, surveyed façades, businesses, or present-use conclusions are fabricated. Whole owner footprints and actual source/rendered road/water bands are independently checked; no source footprint, roof, shade or historical outline changes. Forty-five native before/after pairs use exactly the same diagnostic local pose and show unchanged draw calls. The 8.43 m² envelope `w490302682` uses the real ground camera after it settles from the previous jet-bridge elevation, with a measured 1.74 m eye and two pixel-identical background strips. Neither pose is evidence of public access. The 45 placements add 89 opaque panels, 1,424 triangles, 3,200 vertices and 98,144 packed bytes in 22 existing chunks, with no index promotion.

The independent exact 1,008-row differential recomputes source polygon intersections and ownership anchors. Only the 37 rows below change; individual fidelity remains unverified, and modeled-style READY is not exact geometry or an open-world completion claim.

| Cell | Before | After | Modeled style |
|---|---:|---:|---|
| `[-8,-4]` | 0/1 | 1/1 | READY |
| `[-8,7]` | 0/2 | 2/2 | READY |
| `[-7,-4]` | 0/1 | 1/1 | READY |
| `[-7,9]` | 13/23 | 14/23 | BLOCKED |
| `[-7,10]` | 3/5 | 5/5 | READY |
| `[-7,11]` | 7/31 | 8/31 | BLOCKED |
| `[-7,13]` | 0/1 | 1/1 | READY |
| `[-6,-4]` | 0/2 | 2/2 | READY |
| `[-6,10]` | 0/1 | 1/1 | READY |
| `[-6,11]` | 11/12 | 12/12 | READY |
| `[-1,-8]` | 0/2 | 2/2 | READY |
| `[0,-8]` | 0/1 | 1/1 | READY |
| `[4,-8]` | 25/148 | 26/148 | BLOCKED |
| `[4,-7]` | 17/227 | 19/227 | BLOCKED |
| `[5,-14]` | 0/7 | 1/7 | BLOCKED |
| `[5,-8]` | 12/67 | 13/67 | BLOCKED |
| `[5,-7]` | 5/7 | 7/7 | READY |
| `[6,-14]` | 0/5 | 1/5 | BLOCKED |
| `[6,-13]` | 2/4 | 4/4 | READY |
| `[6,-12]` | 5/7 | 7/7 | READY |
| `[6,-11]` | 1/5 | 2/5 | BLOCKED |
| `[6,-10]` | 0/1 | 1/1 | READY |
| `[6,-8]` | 0/2 | 2/2 | READY |
| `[6,11]` | 2/3 | 3/3 | READY |
| `[7,-13]` | 7/17 | 8/17 | BLOCKED |
| `[7,-11]` | 0/9 | 3/9 | BLOCKED |
| `[7,-10]` | 0/3 | 3/3 | READY |
| `[7,-5]` | 0/4 | 4/4 | READY |
| `[7,11]` | 1/12 | 2/12 | BLOCKED |
| `[8,-13]` | 0/6 | 2/6 | BLOCKED |
| `[8,-11]` | 0/3 | 3/3 | READY |
| `[9,-13]` | 0/4 | 4/4 | READY |
| `[11,-9]` | 0/1 | 1/1 | READY |
| `[13,-13]` | 10/13 | 13/13 | READY |
| `[13,-12]` | 2/8 | 3/8 | BLOCKED |
| `[13,-11]` | 0/2 | 2/2 | READY |
| `[16,-11]` | 17/20 | 20/20 | READY |

Run `node tests/dense-block-east-affordable.mjs --installed`, `node tests/dense-block-east-affordable-ledger.mjs <after> [exact_prior]` and `python tests/dense-block-east-affordable-native.py /tmp/uttara-east-affordable-native-final --all`. Integration adds only the sibling pin-table import and audit input fingerprint.
