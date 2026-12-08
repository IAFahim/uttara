# Dense cell [-16,6]: 76 source-pinned exterior estimates

The frozen north-close baseline has 152 positive footprint overlaps in this cell, with façades already modeled on 76. The remaining 76 are all anonymous mapped quadrilaterals. They gain 151 opaque Bangladesh brick-and-plaster recesses on exact existing walls: no new windows, doors, frontage claims, added stories, or source geometry changes. The estimates do not establish a building's use, exact likeness, public views, or permission to enter.

All pins use the existing 2 m exterior corridor and 0.205 m tested inward backing. The guard includes projected neighboring details, paved road geometry and source ribbons, water, and channels. Two motivating blocked sides used to verify the same condition independently are:

| Shell and rejected side | What blocks it | Overlap with the tested outside band | Selected alternative |
| --- | --- | ---: | --- |
| `w593266508` south edge 2 | Rendered road piece `w1102458276:5660572714:7311763783` | 6.3200 m² | west edge 3 |
| `w593327558` south edge 2 | Mapped neighboring shell `w593327556` | 4.2734 m² | north edge 0 |

These are overlaps with the proposed inspection strips, not changes to source road or building footprints. No clearance threshold was weakened.

| Cell | Before | After | Verdict |
| --- | ---: | ---: | --- |
| `[-16,6]` | 76/152 | 152/152 | READY modeled, individually unverified |
| `[-17,6]` | 46/126 | 47/126 | BLOCKED; 79 lack modeled façades |
| `[-16,7]` | 41/91 | 45/91 | BLOCKED; 46 lack modeled façades |

The west improvement is the mapped footprint of `w593327251`. The north improvements are `w593266521`, `w593327254`, `w593327492`, and `w593327504`. The other 1,005 rows are identical. There are 2,416 added triangles, and the individually verified count is unchanged.

Run `node tests/dense-block-16-6.mjs` for welded geometry, source, and collision assertions; pass the frozen north-close and single-scope refreshed ledger as two positional arguments to compare all 1,008 rows. `python3 tests/dense-block-16-6-native.py BASE_CHECKOUT OUTPUT` checks two isolated 640×400 native orbit views, restoring the same viewport, pose, and draw-call count. The `w593266470` orbit reports 1,644 changed pixels and 32 extra triangles at 28 draw calls; the closer `w593327558` orbit reports 1,076 changed pixels and 32 extra triangles at 26 draw calls. An earlier lower orbit for the second building had foreground occlusion and proved submission only; it is not included as visibility evidence. Neither orbit establishes a public view or an individual likeness.
