# Southwest cell [-17,-7]: mapped façade estimates

The 68 intersecting footprint records are unchanged. Nine already had a rendered façade. Of the other 59, the 58 named in `site/data/dense-block-m17-m7.js` received an opaque masonry panel or pair keyed to an unchanged polygon and edge. No doorway, shop, address, access, measured height, or surveyed appearance is asserted. All 58 are anonymous type-estimated footprints. Existing roof, props, shadows, roads, and three palette textures remain unchanged.

| Intersected cell | Before | After | Missing |
|---|---:|---:|---:|
| [-17,-7] | 9/68 | 67/68 | 1 |
| [-18,-7] | 43/113 | 54/113 | 59 |

On base tree `69533693a875c7dae55d4c32d310bd324fee108e` these are the only changed cells of 1,008. Eleven source polygons straddle the two cells. 58 unique estimates add 114 panels, 1,824 net triangles, no openings and no survey claims. Neither cell crosses the modeled-façade readiness threshold.

**Held:** `w592311043` intersects the rendered road `w592299338:5653383513:2428929863` by 0.67608 m². Its centerline stays outside (minimum distance 2.10519 m); the 5.5 m width is a class estimate, not surveyed. An authoritative edge/width or corrected footprint resolving the overlap would permit reassessment. This is not evidence that the real structures collide.

**Checks:** `node tests/dense-block-m17-m7.mjs` verifies source footprints, padded exterior geometry including neighbors and utility evidence, mesh welding, and unchanged roofs, shadows, and props. Pass the isolated baseline and candidate coverage JSON files as two more arguments to compare all 1,008 rows. `python tests/dense-block-m17-m7-native.py /tmp/uttara-sw-render --all` exercises the real renderer on every admitted ID; the two captures use the same camera and isolate just that building's change. All 58 views changed 53,479–85,904 pixels above a 10/255 channel threshold at 400 × 300, with identical draw counts. The 1.74 m diagnostic camera is not a mapped public viewpoint.
