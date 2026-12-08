# Priority block −18,7: verified exterior-wall estimates

Comparison base: tree `2c95ac30e29c506f8c34031990f5d59b7bd6ab87` with the earlier −17,7 batch installed. Its four naturally crossing façade estimates count in the baseline (36/69) and have not been rebuilt. All 33 remaining footprints were checked. Twenty-nine more accept opaque masonry panels, including the exact six-edge outline `w593326851` at edge 1 / t = .758. This uses the same half-plane and 2-metre local clearance tests as the previous eligible outlines. The minimum signed half-plane witness is 2.70631 m². No panel asserts measured appearance, a window, an entrance, a shop, or public access.

−18,7 goes from 36/69 to 65/69 modeled façades. Other 1,007 audit rows are unchanged. The global net is 29 façades, 57 opaque panels, no openings and 912 triangles. Four already mapped footprints still overlap the pavement rendered for the same way `w593328736`, segment `5660572286:5660572233`. That estimate is 5.5 m wide; none of the mapped centerline enters these footprints. Better width/edge or footprint evidence is needed before making corrections.

| Withheld building | Existing rendered intersection m² | Distance from mapped centerline m |
| --- | ---: | ---: |
| w593326759 | 11.61193 | 0.89715 |
| w593326818 | 0.01383 | 2.67258 |
| w593326833 | 8.11554 | 0.52134 |
| w593326847 | 3.94307 | 1.44349 |

`node tests/dense-block-18-7.mjs [frozen-ledger updated-ledger]` checks geometry, the exact notch and malformed controls, old overlap retention, held pavement conflicts, and optional ledger equality. `python3 tests/dense-block-18-7-native.py <frozen-tree> <results-dir>` compares the actual renderer with and without each estimate. Cameras, baseline texture bytes and draw counts are matched. Each isolated new wall is visibly different in a tested orbit and adds exactly 16 or 32 triangles.
