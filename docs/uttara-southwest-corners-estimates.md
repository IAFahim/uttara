# Southwest exact corner witnesses

This optional follow-up to the verified southwest pair adds 22 bounded opaque masonry estimates: 20 unchanged quadrilaterals and two specifically pinned irregular source footprints. No named or verified architectural use, actual openings or access are asserted. No map, road, water, roof, height, or palette texture was edited.

| Cell | Modeled façades / mapped buildings | Result |
| --- | --- | --- |
| −15,−6 | 10 → 23/23 | READY for estimated style |
| −14,−4 | 4 → 13/13 | READY for estimated style |
| −13,−4 | 2 → 5/24 | BLOCKED, 19 façades remain |

The three cross-cell effects are positive overlap of the three respective source footprints, not duplicates in the citywide count. All 1,005 other coverage rows are unchanged.

The 15-vertex `w1342841851` (308.11 m²) and 12-vertex `w988088325` (527.68 m²) fail the ordinary global half-plane kernel. Their exact original ring and orientation are required. Independently clipped triangles prove full 0.6478 m² internal backing and no common area with the next 2 m outside, for edge 0, fraction 0.5, 3.16 m backed width, and 0.205 m backed depth. No other edge, position, ID, ring, depth, or width is enabled by these two exceptions. The existing separate 2 m road, channel, water, and neighboring-building guards still apply. The 30–36-vertex cluster in −13,−5 is outside this leaf.

`node tests/dense-block-sw-corners.mjs [pair-only-ledger optional-ledger]` checks exact outlines, rejects malformed source geometry without throwing, verifies intact seams, and can compare all 1,008 rows. `python3 tests/dense-block-sw-corners-native.py <pair-only-tree> <results-dir>` pairs identical native cameras. All 22 walls produce 358–1,690 changed pixels. The two exact corners produce 1,518 and 1,690, with unchanged draw calls and 32 additional triangles each. This attests to visibly submitted geometry, not a survey, recognized building identity, or physical accessibility of the camera.
