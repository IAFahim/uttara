# Second dense cohort for priority Uttara [-11,-13]

Exact installed predecessor `df3d90989d0b6d6ca24fce66e8cb9927bb4006dc` contains the first 110 south walls. This wave revalidates all 36 deferred standard source pins and adds the single transferred `w1019072492` pin. Other shared IDs were not touched. The complete transferred wall and its padded outdoor observation band are at least 1.100 m inside the southern cell. Its unchanged footprint overlaps four cells positively (33.854, 97.256, 387.567 and 288.148 m² in cells `[-12,-13]`, `[-12,-12]`, `[-11,-13]` and `[-11,-12]` respectively). Only the centered opaque panel cavity on source edge 1 is new. This is not evidence of access, use, a surveyed road width or a measured current façade.

| Cell | Isolated before → after | Companion-19 first, before → after | Modeled style |
|---|---:|---:|---|
| `[-11,-13]` | 261→298/387 | 262→299/387 | BLOCKED |
| `[-10,-13]` | 71→77/129 | 71→77/129 | BLOCKED |
| `[-12,-13]` | 48→49/81 | 48→49/81 | BLOCKED |
| `[-12,-12]` | 33→34/64 | 34→35/64 | BLOCKED |
| `[-11,-14]` | 34→35/52 | 34→35/52 | BLOCKED |
| `[-11,-12]` | 285→286/388 | 304→305/388 | BLOCKED |

The other 1,002 rows are unchanged by this wave. The isolated 89 holds are the original 55 positive whole-outline rendered road contacts, 14 nonstandard outlines, 16 vetoed padded placements, and four previously assigned shared-border footprints. The separate companion repair `w1019088522` accounts for one of those four, leaving 88 combined holds in the southern cell, not 89. No road, footprint, mapped height, water, utility, roof, texture, or original outer wall seam is altered. New inner seams have two opposite incidences, the two previous coplanar wall triangles are removed, and opaque recesses are bounded within the original wall footprint by 0.16 m with no windows, doors or driveway claims.

All 37 paired native views pass with identical positions and draw counts and 47,721–85,904 strong difference pixels (the transferred southern wall: 85,904 pixels). Added 69 panels, 1,104 triangles, 2,464 vertices and 75,616 packed bytes across two existing building chunks, with no extra draw chunk or index-width promotion. The independent tests verify all modeled/held receipts, exact source-outline clipping, local southern geometry, and unchanged omitted rows. When both lanes ship, the ledger verifier preserves the companion's independent plain-mass exemplar change for `[-11,-12]`.

Integration imports and spreads `denseBlockM11M13Followup` after the first south manifest and fingerprints `data/dense-block-m11-m13-followup.js`. Run `node tests/dense-block-m11-m13-followup.mjs --installed` (also `--with-companion` if the 19-wave is integrated), `node tests/dense-block-m11-m13-followup-ledger.mjs <after> [exact-prior]`, and `python tests/dense-block-m11-m13-followup-native.py /tmp/uttara-priority-m11-m13-followup-native --all`.
