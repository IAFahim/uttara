# Shallow frontage estimates for narrow mapped buildings

This module adds real mesh relief to some small shapes where the current city renderer emits no façade, without claiming the original building has these features. The usable frontage receives projecting concrete lintels, inset backing, shallow jambs, sills and metal grilles. A compact opening at ground level is a framing motif, not a documented entrance or shop. The palette samples are unchanged. No balconies, logo, facade photo, rooftop equipment or inferred use is added. The restraint follows the separate [Uttara housing precedent notes](uttara-residential-bd.md), including their distinction between constructed and design evidence.

Use `emitInferredShallowFrontage(model,building,{context:true,shops,detailed,existingParts},emitBox)` **only as fallback**. If named, non-housing, reference-led, photo-placed, elevated, or shop-linked, it abstains. An outward-facing edge from the actual source ring needs an eligible, ground-level mapped roadway. Alongside midpoint and ends, the full facade band is checked against all nearby road centerlines and their nominal widths, including rounded display routes; the existing neighbour clearance and an additional check against re-entrant segments of the same building prevent party-wall or self intersection. Faces are selected deterministically. A broad edge with plenty of room belongs to the existing façade family and is rejected here. The decorative depth never exceeds 0.37 m or the verified clearance less a tolerance. This is clearance against the map and the road-width model, not surveyed parcel boundaries. Underlying heights and outlines remain unchanged. Count the returned parts as estimated parts.

On exact V8 base `4473ba92ab86c7bb18652b63dde4c5ca9a0e3ffd`, 28,623 footprint pieces already had façades or placed models. Of the 38,444 other pieces, this fallback admits **1,929**; **36,515** still have no façade. It contributes 67,366 bounded solids, at most 110 per building. 1,664 admitted buildings have a frontage narrower than 4 m; 453 have at most 0.59 m of clearance, with overlap. Frontage centres occupy 352 audit-grid cells. A frontage centre is not the polygon intersection used by the full city ledger; this count does not mean 352 completed blocks.

| Example 256 m frontage cell | Newly admitted pieces | Example building | Clear depth for example |
|---|---:|---|---:|
| 12,10 | 38 | `w506420627` | 0.188 m |
| 12,9 | 34 | `w1031512634` | 1.600 m, narrowed to 0.370 m by width family |
| 12,11 | 31 | `w506620187` | 0.283 m |
| 0,11 | 24 | `w501924940` | 1.600 m, narrowed to 0.370 m by width family |
| 12,7 | 24 | `w1323700775` | 0.091 m |

Run `node tests/shallow-bd.mjs` on the candidate branch to compare against the V8 geometry on all 67,067 records. Append `--by-block` for every recovered frontage cell and a reproducible feature/road example. This checks clearance, narrow dimensions, camera-independent LOD, index/mesh finiteness, original map hash, exclusion of existing facades and placed studies, and sample rejection of party walls, private roads, skew road encroachment, flyovers and unpaved footways. It does not verify resident recognition or unseen elevations.


`node tests/shallow-bd-clearance.mjs` independently projects each emitted box into the ground plane. It clips the actual oriented rectangle against local source polygons, subtracting courtyards, and computes the minimum distance to each nearby continuous source and display-road centreline segment. On this snapshot no accepted box has positive-area overlap with its own or neighbouring source footprints, or penetrates a nominal road half-width. The previous candidate failed on a second crossing road beside `w506620602`. The repaired gate rejects that case without assuming the sampled frontage road is the only one nearby. This test does not certify survey clearance, separate intersection-junction meshes, or an unmodelled road width.
