# Recessed street windows for clearance-limited footprints

This is a **style estimate**, not a measured window, residence or entry. Its construction vocabulary comes from the [Uttara housing precedent notes](uttara-residential-bd.md): a shaded opening through brick jambs, with a concrete head and sill. The recess is 0.13–0.22 m deep; its splayed reveals and glazing sit on the **inside** of a single real exterior edge. No photo, new texture, rooftop marking, balcony, sign, new height or ground footprint is used.

**Rollout on the exact PR #8 tree `b7bb03adf4d36d3e897a6b6fb9166fae4f59c5d8`:** twelve previously blank mapped masses complete the modeled-façade condition in eleven 256 m blocks. The two adjacent blocks `[-5,-1]` and `[-5,0]` use `w1450322932` and `w1127330969`. None is an independently surveyed façade. The release allowlist is a shortlist, not a bypass: reject an ID if eligibility or the old façade result changes.

| Newly completed style cell | New source ways |
|---|---|
| [-18,2] | w587809868 |
| [-17,10] | w593240078 |
| [-14,12] | w593250932, w593250933 |
| [-13,6] | w593266879 |
| [-6,-14] | w445344789 |
| [-5,-1] | w1450322932 |
| [-5,0] | w1127330969 |
| [-3,-1] | w1127330973 |
| [-2,-8] | w986663086 |
| [15,-10] | w989168128 |
| [17,-11] | w1039988272 |

All twelve replacements together add 36 inward openings, **576 triangles and 1,296 vertices** net of their original twelve wall quads. These are geometric counts; the production GPU packing is 28 bytes per vertex and 2 or 4 bytes per index depending on group size. An independent scan found 5,172 admissible blank masses in 598 overlapping cells. Applying the whole set to permanent geometry would complete the **same eleven** blocks but add 248,176 triangles and 558,396 vertices. Do not put that whole set into the always-resident meshes by default. The figures are measured counts, not a frame-time benchmark.

**Sparse-first V10** (`f14585f`): two pilot source ways (`w587809868`, `w986663086`) already have prior sparse projected detail. Skip them. The remaining ten masses complete **nine** style cells: all table rows except `[-18,2]` and `[-2,-8]`. That gives 39 of 801 occupied blocks ready for modeled façades, **762 still missing**. At full scope there are 5,160 potential admissions across 591 blocks, still only nine additional completions. The bounded default adds 30 openings, 480 triangles, 1,080 vertices. The affected pilot groups measured 1,311,526 → 1,344,646 packed main-mesh buffer bytes (+30,240 vertex; +2,880 index; **33,120 B total**), with all these groups remaining below the 32-bit threshold. Shadows and draw-call counts were unchanged. A 400×272 native EGL comparison at the real road points for `w1450322932`, `w1127330969` and `w593250932` showed differences in both street and roof views (817, 24,650 and 792 street pixels changing by more than 10 on at least one channel). This proves projected visibility on those frames, not likeness to a site photo.

**Integration.** Beginning with ordinary `geometry`, keep roofs, shadows and the base shell path. For each building with `hasInsetPilot(o.id)` and the Bangladesh-style toggle enabled, call `insetFront(model,o,{context:true,shops,priorParts})` with the real prior close-detail parts count, including earlier admitted families. Cache the result per model/style revision, not per camera. Inside `geometry` supply `insetMesh(mesh,plan,onApplied)` to the original outer-wall loop and to `renderParapet`; it forwards every unselected wall and all roof operations. Keep the normal building replacement/study precedence. The wrapper **replaces** the selected ordinary wall call, never draws a patch over it. Its receipt reports actual emitted openings and triangles. Ledger logic should count a receipt as modeled estimated façade geometry, not invent a box count or count a mere admission. Protect all PR #8 output other than these wall replacements; preserve source hashes, bounds, original palette, identity, roof and other elevations. Rollback the pilot if a structural or native rendered check fails.

For a later near-only rollout of the other admissions, leave ordinary far geometry alone and swap one full mesh owner at a time, never draw both the old and the cut wall together. Sort candidates by quantized distance and stable source ID, cache two distance thresholds (enter/exit), and evict the replaced alternative. A hard bound of 64 simultaneous replacement **walls** would add at most 3,072 triangles and 6,912 vertices net on this snapshot, not including duplicate whole-group buffers or draw-call overhead. A chunk cache without its own measured byte cap does not establish that bound. This is a proposed LOD path, not implemented or benchmarked here.

`node tests/inset-bd.mjs` scans all 67,067 records. For every admission it checks the outward normal and triangle winding, exact area covered on the wall, the absence of any front-plane triangle covering an opening, positive triangles, inward depth and footprint/height bounds. Welded patch edges have two opposite incidents except for the **four original unsplit perimeter edges**. The twelve actual shell/roof tests additionally confirm each seam is closed above the original open ground perimeter and retain roof vertices exactly. Geometries with holes, uncertain classifications, named/retail/reference buildings, conflicts, unproven street exposure, obstruction, prior detail, or unsuitable size/height abstain. A feature with no mapped footprint remains missing. This does not certify built materials, storey count, flat numbering, views behind trees, current field condition, mobile frame time, or unseen sides.

For a clean V10 comparison: run `node tests/inset-bd.mjs --baseline PATH_TO_V10_CHECKOUT`. The test independently triangulates cross-boundary footprints, counts each prior missing polygon once per cell, and checks all 1,008 counts against the frozen V10 ledger fixture and exact world hash rather than trusting the generated candidate ledger. The same test on PR #8 measures the pre-sparse upper bound.

**Sector 18 follow-up:** the pilot adds `w988076685` with the same eligibility and mesh rules. The sparse-first active pilot now totals eleven walls, 33 openings, 528 additional triangles and 1,188 additional vertices. There is still no new completed block: `[-10,-4]` moves from 14/16 to 15/16. See [the exact road checks and native receipts](uttara-remaining-sparse-geometry.md).
