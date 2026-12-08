# Dense cell [-16,4]: six pinned exterior wall estimates

The frozen baseline maps ten buildings with positive footprint area in this cell. Four already have modeled façades. The six remaining unnamed OSM quadrilaterals receive small inward Bangladesh brick-and-plaster reliefs: 11 opaque recesses, 176 additional triangles, no openings. This changes no mapped outlines, roads, heights, roofs, shadows, utilities, textures, or previously modeled building. No exact likeness, measured façade, entrance, or usage is inferred.

The same 0.205 m inward inspection and 2 m exterior corridor are used for all six. The production corridor tests road surfaces and source ribbons, water and channels, neighboring footprints, and projected low- and high-detail parts. Alternate walls on the two closest building pairs are deliberately rejected:

| Rejected edge | Mapped neighbor | Footprint intersection with the bounded inspection band |
| --- | --- | ---: |
| `w587696344` north | `w587696345` | 2.8558 m² |
| `w587696345` south | `w587696344` | 3.4701 m² |
| `w587696346` north | `w587696347` | 2.0763 m² |
| `w587696347` south | `w587696346` | 2.3829 m² |

The participating east edges keep the full original clearances. `w587696349` also intersects `[-16,5]` and has 5.44821 m² of positive footprint overlap inside `[-16,4]`. Its approved south wall and the complete padded inward relief remain on the `[-16,4]` side of the boundary.

- **READY modeled `[-16,4]`:** 10/10, up from 4/10.
- **BLOCKED modeled `[-16,5]`:** 14/69, up from 13/69; 55 mapped structures still lack modeled façades.
- The remaining 1,006 coverage rows stay exactly unchanged. Individual likeness remains unverified.

`node tests/dense-block-16-4.mjs` verifies the six source rings, outward exclusions, welded geometry, obstacle witnesses, and previous results in the block. Pass the frozen lattice and regenerated single-leaf coverage ledgers to check all 1,008 rows. `python3 tests/dense-block-16-4-native.py BASE_CHECKOUT OUTPUT` reconstructs two native EGL orbit pairs with only one new wall active at a time. At 640×400, `w587696344` yields 992 pixels differing by more than ten in at least one color channel, with 16 extra triangles and 19 draw calls. `w587696349` yields 2,961 changed pixels, 32 extra triangles, and 18 draw calls. Those are both positive visibility results, not just geometry submissions. Each baseline has the same camera and draw-call count. These are orbit views, not claims of visibility or access from a public street.
