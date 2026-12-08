# Southwestern low-gap cells: 38 modeled exterior envelopes

Baseline: exact frozen tree `4a1328c7f1367db6a10060054516edc1cacbc15f`. Thirty-eight anonymous OSM envelopes gain 76 inward opaque masonry recesses and 1,216 triangles. They do not gain doors, windows, storefronts, signs, a claim of public access, or a surveyed likeness. Roads, water, original footprints, roofs, heights, shadows and all three palette textures remain unchanged. The existing 2 m outward and 0.205 m inward guards remain intact. No accepted source outline overlaps drawn roadway, water, channel, or another mapped footprint.

The only six-sided exceptions are exact signed source rings, an exact original wall, and one pinned offset, never a generic shape admission. Their full inward strip was independently clipped against their actual triangulated outlines:

| Source | Edge | Offset | Minimum signed inward cross product |
| --- | ---: | ---: | ---: |
| `w593597488` | 0 | .81 | 3.1457 m² |
| `w1443465044` | 0 | .54 | 17.0330 m² |
| `w593589350` | 1 | .216 | 3.3192 m² |
| `w593590553` | 0 | .414 | 2.7477 m² |

The 14 modeled-ready rows are `[-17,-8]`, `[-16,-13]`, `[-16,-12]`, `[-16,-11]`, `[-15,-12]`, `[-15,-11]`, `[-15,-10]`, `[-15,-9]`, `[-15,-8]`, `[-15,-7]`, `[-14,-10]`, `[-14,-9]`, `[-14,-5]`, and `[-14,-3]`.

| Still blocked | Modeled before | Modeled after |
| --- | ---: | ---: |
| `[-18,-8]` | 0/3 | 2/3 |
| `[-18,-7]` | 41/113 | 43/113 |
| `[-18,-6]` | 0/3 | 2/3 |
| `[-17,-7]` | 6/68 | 7/68 |
| `[-16,-7]` | 6/22 | 7/22 |
| `[-15,-6]` | 5/23 | 6/23 |
| `[-14,-4]` | 1/13 | 4/13 |
| `[-13,-14]` | 6/9 | 8/9 |

The remaining southwestern targets are deliberate holds. `w592311084` is a 0.51 m² mapped triangle with maximum eligible half-width 0.408 m, below the unchanged 0.58 m limit. `w592310878` is a 0.255 m² mapped triangle; its long sides have only about 0.10 m of backing, and the short side cannot admit the minimum width. `w593587260` overlaps 7.11844 m² of the rendered `w593590549:5662585710:5662585704` pavement. This is a map/model alignment issue, not a statement about the current road or permitted building use. The earlier two water conflicts and the restaurant-attached mapped shell stay unchanged.

Exactly 22 ledger rows change and 986 do not. The city increases from 80 to 94 modeled-ready rows; no row becomes individually verified. `node tests/dense-block-sw-lowgaps.mjs` runs exact source, geometry, and topology checks; adding frozen and candidate ledger JSON paths verifies all physical coverage changes and historical holds. `python3 tests/dense-block-sw-lowgaps-native.py BASE_CHECKOUT OUTPUT` verifies 640×400 native orbit pairs with one new wall active at a time. All four six-sided cases and the quadrilateral offset case `w593589333` were individually visible, with 1,556 to 1,623 changed pixels, the same cameras and draw counts, and +32 triangles each. These measurements establish orbit visibility only, not physical public access or appearance.
