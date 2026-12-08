# Two source footprints spanning five coverage blocks

Baseline exact tree `a58b8b1c99b15ddf236ff452195c6d602b9cc55c`. The unchanged strict opaque guard admits the existing west edge 0 of `w1127330929` and existing south edge 2 of `w502049453`, both centered. Each is a geometry estimate pinned to an anonymous four-vertex source. The model does not assert a façade survey, road access, current use, entrances, glazing, photomatch or individual fidelity. Only the two original wall surfaces are replaced with bounded solid-backed opaque relief; all other surfaces, the roof, shadows, footprint, height, and the three palette files stay unchanged.

| Cell | Before | After | Style |
|---|---:|---:|---|
| `[-7,-2]` | 0/1 | 1/1 | READY |
| `[-7,-1]` | 1/2 | 2/2 | READY |
| `[-9,12]` | 0/1 | 1/1 | READY |
| `[-9,13]` | 0/1 | 1/1 | READY |
| `[-6,-2]` | 5/7 | 6/7 | BLOCKED |

## Retained inferred-road overlap, not reconciled

The rendered 12 m class-estimated trunk band `w340140992:3473468312:6062712749` overlaps the **north side of the source footprint** `w502049453` by 7.114181 m². The mapped centerline length inside the footprint is zero. The existing north and east wall selections are rejected; this batch neither edits nor reconciles any part of that footprint or ribbon. The south treatment independently clears the complete selected wall, rather than treating the original clash as valid frontage.

| South-side witness | Margin from rendered roads | Margin from padded roads |
|---|---:|---:|
| Actual recessed backing | 2.201 m | 2.021 m |
| Full selected south wall and its inward envelope | 1.895 m | 1.715 m |
| Extra 0.18 m padded foreground corridor | 2.138 m | 1.958 m |
| Exact local native camera | 4.080 m | 3.900 m |

The distances are separating-axis margins, not surveyed setbacks. Real native before/after shots use the clear side and not a location assumed to be public; both produce 85,904 strongly changed pixels with exactly unchanged draw counts (26 and 19). The two placements add four opaque panels, 64 triangles and 4,416 packed bytes. The exact 1,008-row comparison changes only the five rows above and leaves geometry and individual fidelity statuses intact.

Validate with `node tests/dense-block-twin-spans.mjs --installed`, `node tests/dense-block-twin-spans-ledger.mjs <after> [exact_prior]` and `python tests/dense-block-twin-spans-native.py /tmp/uttara-twin-spans-native --all`. Integration requires only the sibling manifest and audit fingerprint.
