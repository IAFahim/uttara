# Dense cell [-15,4]: ten bounded exterior wall estimates

The frozen source tree `69f397c` has 34 mapped footprint overlaps and 24 already-modeled façades in this cell. Ten existing anonymous shells gain modeled Bangladesh brick-and-plaster exterior recesses on exact pinned walls, without changes to the mapped roads, walls' outer silhouettes, roofs, heights, textures, or features already present. Two opaque recesses per shell, no new openings or business/entrance claims. Their style is a regional estimate, not a verified representation of any individual building.

Eight quadrilaterals use the existing dense corridor, neighbor, and inward bounds unchanged. The two exact concave shells have precisely scoped admission of their existing ring and one allowed edge/offset each: `w587696323` east edge 3 at 85%, and `w587696333` north edge 0 at 72%. The narrower full bands still use the same 2 m exterior and 0.205 m inward inspection. Both inward backing rectangles pass every signed plane of their original six edges and independent triangulated containment; their outward bands do not re-enter the original footprint. The unchanged corridor guard checks mapped roads, neighbors with projected details, water, and channels. Positive-area injected obstructions within both bands are rejected. No other arbitrary six-sided outlines are eligible.

- **READY modeled `[-15,4]`:** 34/34, previously 24/34; no claim of all-angle individual verification.
- **BLOCKED modeled `[-16,4]`:** 4/10, previously 3/10. `w587696343` has 3.11795 m² of positive intersection in the adjoining cell. Six modeled façades remain missing.
- The other 1,006 coverage rows are exactly unchanged. Citywide: +10 estimates, +20 opaque recesses, +320 triangles and zero windows or doors.

Run `node tests/dense-block-15-4.mjs` for targeted shape, directed welds, obstruction, and coverage checks. Passing the frozen source and regenerated single-scope coverage JSON as two positional arguments compares all 1,008 rows. Run `python3 tests/dense-block-15-4-native.py BASE_CHECKOUT OUT_DIR` to reproduce the native terrain views from the exact base and one changed wall at a time. It fixes the scene geometry and camera, checks native draw counts, and measures pixels that differ by more than ten in any color channel.

| Isolated 640×400 views | Street changed pixels | Orbit changed pixels | Submitted triangle delta, each |
| --- | ---: | ---: | ---: |
| `w587696339` east | 618 | 52 | +32 |
| `w587696333` north | 150 | 25 | +32 |
| `w587696323` east | 4 | 38 | +32 |

All six committed camera views show pixels that actually changed, though the `w587696323` street view has only a four-pixel signal. Some additional scouting poses were occluded and proved submission only; those are not included in the test. The visuals do not establish public access or measured likeness.
