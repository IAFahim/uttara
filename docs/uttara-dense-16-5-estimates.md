# Dense cell [-16,5]: 55 source-pinned exterior estimates

The frozen #22 model has 69 positive mapped footprint overlaps, of which 14 already have modeled façades. This batch adds 107 opaque brick-and-plaster recesses to 55 anonymous mapped shells, with no new windows, doors, storefronts, or access claims. It changes no roads, mapped footprints, heights, roofs, shadows, utility data, textures, or previously modeled building. The new relief supplies regional style, not an individual building likeness.

All new façades use the original dense guard: 2 m of exterior corridor and 0.205 m of tested inward backing, including paved road triangles, padded source roads, neighboring outlines and projected details, water, and channels. Unchanged low- and high-detail neighbor projections are both checked.

- The six-point concave `w587696354` uses only its exact ordered source ring, east edge 3 and offset 68%. The inward envelope passes strict signed bounds across all six original edges; the minimum signed cross product is 1.4555 m². Independent clipping of footprint triangles confirms the whole inward rectangle is inside the original and that the outside strip does not re-enter the concavity. No general six-sided relaxation, silhouette change, or road cast is enabled.
- The congested unnamed quadrilateral `w587696356` uses east edge 1 at offset 74%, retaining every original edge and baseline clearance. The same edge’s midpoint trial overlaps `w587696355` by 1.7136 m² and is rejected. The approved offset still uses the full 2 m band; it does not squeeze through the modeled neighbor. An injected water obstruction rejects both special pins.

| Cell | Before | After | Verdict |
| --- | ---: | ---: | --- |
| `[-16,5]` | 14/69 | 69/69 | READY modeled, individually unverified |
| `[-17,5]` | 11/39 | 19/39 | BLOCKED; 20 modeled façades missing |
| `[-16,6]` | 74/152 | 76/152 | BLOCKED; 76 modeled façades missing |

The eight west cell overlaps and two north cell overlaps are all positive area intersections of existing outlines. The other 1,005 ledger rows are identical. This increases the total modeled-ready count by one, with 1,712 additional triangles and no new openings.

`node tests/dense-block-16-5.mjs` runs topology, scope, alternate-collision, and positive footprint proofs; give it the frozen #22 and regenerated single-leaf coverage ledgers as positional arguments to verify all 1,008 rows. `python3 tests/dense-block-16-5-native.py BASE_CHECKOUT OUTPUT` uses one pin at a time and real EGL readback at matched cameras. The `w587696354` east orbit shows 1,631 pixels changing by more than ten in at least one color channel and submits 32 additional triangles. The `w587696356` high east orbit shows 556 such pixels and submits 16 additional triangles. Both match the baseline camera and 20 draw calls. These views establish that the relief is visible from the tested orbit; they do not imply public street visibility, a measured survey, or permission to enter.
