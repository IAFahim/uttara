# North-west coverage: three more blocks with modeled style

- **READY modeled style `[-17,2]`:** 17→22/22, five new estimates.
- **READY modeled style `[-17,4]`:** 2→4/4, two new estimates, including a small single panel.
- **READY modeled style `[-17,11]`:** 0→2/2, both original footprints now with an estimated wall.
- **BLOCKED `[-17,1]`:** 10→11/37, one intersecting footprint shared with `[-17,2]`, 26 still lack façades.
- **BLOCKED `[-16,2]`:** 10→11/15, another intersecting footprint shared with `[-17,2]`, four still lack façades.

The nine exact anonymous, independent OSM outlines get opaque brick infill recessed into a single original wall, using the [existing local architectural vocabulary](uttara-residential-bd.md). There is no inferred use, doorway, sign, tenant or public access. Geometry remains in the mapped building envelope and source height. Seventeen opaque panels add 272 triangles and 608 vertices without modifying another wall, roof, shadow, map source or palette texture. Each pin retains the stock two-metre clear band, checked against actual roads, channels, water, and both renderer levels of neighbouring projecting detail. Existing roads, roofs, poles, lines and other features are unchanged.

The original 5.5 m estimated road widths already touch two original mapped outlines: approximately 0.705 m² on `w587809916` and 7.231 m² on `w587809887`. The unchanged raw centerlines do not cross these outlines (minimum separation ~2.393 and 1.414 m respectively). No rendered or padded pavement intersects either new relief or its protected exterior band. This is not a road survey, and no asphalt/body contact with the untouched side is removed or hidden.

Two remaining northern one-gap blocks do not use these pins: `[-17,5]` (38/39) has an unsupported 10-vertex concave footprint, and `[-15,5]` (50/51) has a tiny four-corner footprint with no safe passing wall using the unchanged clear-band or road-window method. Sampling every original edge at each integer percentage from 10 to 90 passed neither. This batch does not waive those guards. The western/southern water holds are outside this batch.

`node tests/dense-block-northwest-gaps.mjs` checks output through the actual renderer builder, winding and independent road/water clearance for all nine. `node tests/dense-block-northwest-gaps-ledger.mjs AFTER BEFORE` verifies five changed rows and 1,003 unchanged from tree `4a1328c7f1367db6a10060054516edc1cacbc15f`. `python tests/dense-block-northwest-gaps-native.py /tmp/northwest-gaps-native` compares 18 real native GLES captures. The close-up diagnostic cameras are 1.64 m outside each modified wall; those positions are not claims of public access or typical street views.
