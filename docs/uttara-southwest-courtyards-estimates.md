# Southwest courtyard wall estimates

The frozen regional tree `85b477eddbb2ffab66158900eb8b9c53529d4821` had two occupied cells with five to eight remaining façades in x = −18…−13, z ≤ −3. These placements add opaque masonry relief to ten already mapped anonymous building envelopes; they do not document the buildings' appearance, use, doors, public access, or actual street frontage. No map, roofs, roads, heights, or palette textures changed.

| Cell | Distinct intersecting modeled/occupied | Status |
| --- | --- | --- |
| −15,−5 | 2 → 8/8 | READY for estimated style |
| −16,−6 | 7 → 11/13 | BLOCKED by two held pavement conflicts |
| −15,−6 | 6 → 10/23 | BLOCKED by 13 remaining footprints |
| −16,−7 | 7 → 8/22 | BLOCKED by 14 remaining footprints |

Each crossing is positive source footprint area, not doubled source counts. The test independently clips mapped triangulations into the audit cells. The ten estimates add 20 opaque panels and 320 triangles, zero openings, and affect four of the 1,008 ledger rows. This is not a survey-accuracy claim.

Nine quadrilaterals pass the unchanged guard. One exact 10-vertex ring, `w502043005`, is admitted only at edge 9, fraction 0.185. The two complete backing corners (3.16 m wide, 0.205 m inward) pass every mapped edge half-plane by at least 10.54898 m² of signed cross-product margin. The 2 m outside corridor is still subject to the normal road, water, channel, and neighboring wall clearance test. The 10-vertex exception does not admit other IDs, rings, points, or placements.

The renderer's current inferred pavement around `w592299339:2428929909:12865215439` overlaps the complete footprint of `w1443461655` by 1.85160 m². The complete footprint of `w502043066` overlaps three nearby rendered segments (0.31983, 0.30254, 0.96891 m²). These are mutually separate footprint-to-rendered-surface tests, not measurements of road width or evidence that a mapped centerline intersects a building. Both opaque details are withheld pending corroboration of the mapped footprint or pavement geometry.

Run `node tests/dense-block-sw-courtyards.mjs` for exact ring admission, rejection controls, source-envelope, whole-footprint conflict, and welded replacement seams. Passing immutable original and newly generated ledger paths to the same command also checks all ledger rows and summary. The ten independent renderer captures paired identical cameras and draw counts against the unmodified tree: 271–1,690 changed pixels per wall, each with an additional 32 triangles. The two narrower corridors use a closer high orbit because a low orbit is partly or fully occluded; these are no evidence that the public can stand there.
