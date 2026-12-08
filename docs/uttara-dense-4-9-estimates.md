# Pinned opaque wall estimates in [-4,9]

Baseline exact tree `d62e5475a7f68408bdd98b7cfef82c60753d53b2`. The separate manifest holds 58 ordered anonymous four-point envelopes–never an observed front, window, door, business, street setback, or access. The existing opaque kernel uses the original footprints, verifies the inward pockets and clear wall strips against neighboring masses, both detail densities, actual road bands plus padding, water and channels. No mapped shops, poles/spans, or props conflict with these sites. Footprints, roof, shadows, roads, heights, and all three palette texture files stay unchanged.

| Coverage cell | Before | After | Verdict |
|---|---:|---:|---|
| `[-4,9]` | 70/132 | 128/132 | BLOCKED, four outlines remain |
| `[-4,8]` | 71/122 | 73/122 | BLOCKED, 49 outlines remain |
| `[-3,9]` | 84/181 | 87/181 | BLOCKED, 94 outlines remain |

Held outlines: `w1432500726`, `w502257856`, and `w991188574` are outside the strict standard quadrilateral admission. `w502257874` is a quadrilateral but has only three nominal tenth-to-nine-tenths evenly spaced per-mille trials with positive base clearance, all at the very end of edge 1. Those leave at most 55.679 mm to `w991188568`; the 0.18 m padded check overlaps that neighbor by 0.093–0.143 m². Edge 0 is obstructed by `w991188571`, edge 2 by the modeled 5.5 m residential band `w439459182:4006480269:4370783737`, edge 3 by that band and `w502257875`. The actual renderer ribbon overlaps the owner by 3.070809 m². This is not a claim about surveyed road width or a mapped centerline conflict. None of the four enter this pin table.

All 58 selected walls were individually visible in native before/after camera pairs, 56,202–85,904 strongly changed pixels per case and no extra draw calls. The replacements produce 114 opaque panels and add 1,824 triangles, 4,096 vertices, and 125,632 packed bytes to one existing chunk, with no index promotion. The coverage comparison is exact across all 1,008 cells; only the three above change. Individual building fidelity is still unverified.

Run `node tests/dense-block-4-9.mjs --installed`, `node tests/dense-block-4-9-ledger.mjs <after_coverage.json> [prior_coverage.json]`, and `python tests/dense-block-4-9-native.py /tmp/uttara-block-4-9-native --all`. Production requires only the sibling manifest import and audit fingerprint. Do not loosen the standard admission.
