# Dense priority block [-11,-12], west pass

An independent review of all 388 intersecting footprints on exact tree `69533693a875c7dae55d4c32d310bd324fee108e` found 72 façades already modeled and 316 still missing. This isolated west pass inserts opaque closed masonry relief in 88 anonymously mapped envelopes with selected wall centers west of local x = −2700 m. All reliefs, backings and direct native camera witnesses are inside the focal map cell. The original source footprint, roof, height, roads, water, shop evidence and utilities remain unchanged. No surveyed appearance, use, doors, windows or public street access is inferred.

| Status | Cell | Modeled intersecting footprints |
|---|---|---:|
| BLOCKED | [-11,-12] | 72 → 160 of 388 |
| BLOCKED | [-12,-12] | 31 → 33 of 64 |
| BLOCKED | [-11,-13] | 148 → 149 of 387 |
| BLOCKED | [-11,-11] | 25 → 30 of 58 |

Four changed source anchors are outside the focal cell: one in [-12,-12] and three in [-11,-11]. The corresponding reliefs are inside [-11,-12]; only source-footprint accounting crosses those boundaries. All 1,004 other ledger rows are identical, including the separately prioritized [-10,-12]. The source remains a real mapped block, not an accurate façade inventory.

The ID census separates the 228 remaining focal gaps. The east remainder has 124 candidates that passed this screening stage but are not released by this pass. Nine other footprints have safe sampled bands only beyond the focal cell. Twenty-three are conservatively held for pre-existing rendered road contact with the whole source footprint, even though some local walls would be clear. The 25 shape holds are sixteen five-vertex, eight six-vertex and one eight-vertex source polygons. The other 47 are blocked by the ordinary clearance band at every otherwise admissible sampled offset: 41 by neighboring outlines alone, four by neighboring outlines plus roads, and two by those plus modeled neighbor parts. The census records exact neighboring source IDs for those failures. This evidence comes from the original wall policy at one-percent offsets; it does not rule out a future separately proven model.

No new pin relaxes the existing road, water, width, footprint or neighbor checks. Each accepted whole owner envelope and protected relief/backing plus 2 m forward band has zero positive mapped road, water or channel contact, including widened surface-road triangles in the protected band. The proof verifies unchanged unaffected wall and roof triangles, props and shadows, utility points and lines, the filled inset surface and triangulation, and the three original palette texture hashes. No photo is added. The mesh change is 170 filled panels, zero openings, 2,720 net triangles and 6,096 net vertices.

Run `node tests/dense-block-priority-11-12-west.mjs --installed` to verify exact mesh behavior; omit `--installed` to verify source clearance before pin registration. Run `node tests/dense-block-priority-11-12-west-ledger.mjs AFTER [BEFORE]` for the exact four-row delta. The real paired local-camera check is `python tests/dense-block-priority-11-12-west-native.py OUTPUT --all`. It uses short EGL sessions to bound memory, and requires identical camera pose and draw calls, exactly the expected triangle delta, and a visible pixel change for every added wall.

All 88 local pairs passed, with 42,008–85,904 changed pixels (receipt in the test fixture).
