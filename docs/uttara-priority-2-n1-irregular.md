# Two exact irregular-footprint estimates in priority Uttara [2,-1]

This follows the 66 standard placements. The isolated integrated-66 baseline tree is `14ec7540b142f36091294d76a55b0d5744cf5ff9`. Only `[2,-1]` changes, from 140/157 to 142/157 style-modeled. It remains BLOCKED with 15 mapped footprints without façades. The shape pass does not release the previous conservative SAT hold `w504665382` or the 13 prior road-ribbon holds.

| Exact source | Accepted wall | Conservative separation to neighboring geometry | To padded/rendered road geometry |
|---|---|---:|---:|
| `w502062517` | edge 3, centered 2.96 m band | 3.500 m | 45.292 m |
| `w504665398` | edge 5, centered 2.96 m band | 1.966 m | 28.661 m |

Each source ring is unchanged in exact coordinate order and point count. Both complete mapped outlines have zero positive-area intersection with actual nearby rendered road, water and channel triangles. The independently recomputed lower-bound distances from the selected band to sampled water/channel geometry are 89.669 m and 137.580 m. Their exterior diagnostic strips remain clear of referenced utilities and both neighboring façade detail levels. The other rejected shape, `w502553745`, has 5.062509 m² and 1.932452 m² intersections with rendered class-estimated road ribbons; it stays held. These are exact map and renderer measurements, not a width or access survey.

Each repair replaces the existing selected wall's two triangles with three closed, opaque bands recessed 0.16 m inside the same envelope, with no additional windows, doors, frontage/use claims, shadows, roofs or textures. The two roofs and side walls remain unchanged, original corner seams remain and every new interior edge has exactly two opposite incidences. Added: 96 triangles, 216 vertices, and 6,624 packed bytes in the existing building group, no index promotion or new draw. All four centered and oblique native A/B views keep the same 1.74 m local pose/draw count, with 23,580–26,790 changed face pixels. A pose is not a public access claim. The three prior irregular placements and two explicitly retained held meshes match their baseline packed geometry/receipt digests.

Integration: import `priority2N1Irregular` from `./data/dense-block-2-n1-irregular.js` in `site/architecture-east-notches.js`; append `...priority2N1Irregular` to the existing `pins` entries. In `same`, replace `r.length===6` with `r.length*2===p.split(',').length`, retaining the finite-point and exact full ordered coordinate equality. Every existing entry still requires six points; an unlisted ID or any different point/order remains ineligible. Fingerprint the new manifest in the production ledger. No additional selection branch or shared renderer changes are needed.

Run `node tests/dense-block-2-n1-irregular.mjs --installed`, `node tests/dense-block-2-n1-irregular-ledger.mjs <after> [exact-prior]`, `node tests/east-notches.mjs --installed`, and `python tests/dense-block-2-n1-irregular-native.py /tmp/uttara-priority-2-n1-irregular-native`.
