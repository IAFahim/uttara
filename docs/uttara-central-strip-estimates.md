# Central strip: 25 pairs of closed masonry panels

This batch keeps the public OpenStreetMap-derived footprint rings, road alignments, layer flags, water, heights, points of interest and the original three palette maps. It adds two opaque, filled brick relief panels inside one original wall per building. These are regional Bangladesh masonry style estimates for unnamed mapped envelopes, not identified or surveyed façades. No opening, additional floor, shop, branding or entrance is claimed. No source image is bundled.

The scout used exact regional tree `85b477eddbb2ffab66158900eb8b9c53529d4821` and reconciled each 256 m cell against the original renderer. It scanned 81 wall offsets per edge in each of 24 central `x=-12..-9` cells with 2–8 remaining façades, excluding the separately staged central notch and prior closures. A pin must retain the four source vertices in order, pass the unmodified conservative own-wall and nearby building/road/water checks, avoid mapped utility poles and lines and mapped props, and fit its relief, backing and direct native view in the focal cell. An unchanged mesh is used when any production condition fails. Utility availability here means only features present in the source snapshot.

| Focal cell | Source style coverage before → after |
|---|---:|
| [-11,-10] | 5 → 7 of 7 |
| [-11,-4] | 19 → 21 of 21 |
| [-11,4] | 1 → 8 of 8 |
| [-11,5] | 0 → 3 of 3 |
| [-10,-10] | 2 → 5 of 5 |
| [-10,7] | 0 → 3 of 3 |
| [-9,-7] | 0 → 3 of 3 |
| [-9,10] | 0 → 2 of 2 |

Six adjacent intersecting rows improve but are still incomplete: [-12,-4] 17→18/31, [-11,-5] 2→3/4, [-11,3] 3→4/10, [-9,-8] 6→9/40, [-9,7] 1→3/6 and [-8,10] 10→11/28. All 994 other rows are byte-equivalent as JSON records. Four footprints are anchored outside their focal cell: w593598011 in [-11,3], w1443460748 in [-9,7], and w979379779 and w979379780 in [-9,-8]. Only their source outlines cross those boundaries; all four rendered reliefs and local witness positions are inside the focal cells in the table. No block has exact individual-appearance verification.

One pre-existing source/render contact is explicitly retained. At w1229196676, the renderer's 5.5 m class-estimated width of residential way w1099777206:11399339972:4427898830 overlaps the unmodified whole footprint by 10.4529405 m²; the raw centerline is disjoint by at least 1.617304 m. The inset, backing and 2 m forward clearance band are farther away, at least 3.881579 m from that line and more than 0.9515 m beyond the widened width bound. Exact clipping also finds zero area overlap between the new wall's protected band and either rendered or widened pavement. The other 24 whole envelopes have no rendered pavement overlap, and none of the 25 envelopes contacts rendered water or a channel. There is no claim that the width estimate depicts the physical pavement.

Two other blocks had admissible ordinary candidates but are excluded from this bounded patch: [-12,-3] (eight) and [-10,-11] (six). The other fourteen cells have shape/tag/reference restrictions or a sole mapped patch outside their block; the scout, for example, rejected named mosque/university envelopes as ordinary walls, and the 1.18 m² sliver of w992506546 in [-12,-11] had no eligible local relief/witness. This batch does not expand the permitted shape kernel or claim full central-strip completion.

After registering the pins, `node tests/dense-block-central-strip.mjs --installed` verifies exact source and palette hashes, blocked conditions, clearances, unchanged neighboring walls/roof/shadows/props, and the exact filled replacement surface without internal triangle overlap. It accounts for 50 opaque panels, zero openings, 800 net triangles and 1,800 net vertices. The same command without `--installed` is a pre-registration clearance check against the unchanged base. `node tests/dense-block-central-strip-ledger.mjs AFTER [BEFORE]` verifies the 14 changed rows, eight closures and unchanged source. `python tests/dense-block-central-strip-native.py OUTPUT --all` renders and checks each pin on and off in the real renderer with the same local camera pose and draw-call count. The 25 local wall witnesses all showed the intended change (+32 triangles and 59,909–85,904 changed pixels each); they are not claims of public camera or street access.
