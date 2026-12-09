# Road clearance acceptance

Use Node 24 and Python with Shapely 2.1.2. From the proposed checkout, point at a clean, separate checkout of the last uncorrected world:

```sh
git worktree add --detach ../uttara-before-roads c0b8c1097c548704ac3cfc1333cf5331a578364b
python -m pip install shapely==2.1.2
python tests/rendered-road-clearance.py --self-test
python tests/rendered-road-clearance.py --reference-site ../uttara-before-roads/site --cases road-witnesses.json
```

The last command fails when it finds a regression. Do not substitute `--report-only` in CI. The Python oracle uses GEOS, independently of the runtime's clipping algorithm. It reads the actual indexed positions, converted to Float32 just as for GPU upload, and checks that concatenating individual roads gives the same triangles as the draw groups. It includes every road class and all drawn junction caps, bridge surfaces, walls, piers and rails. Polygon interiors exclude courtyards. Boundary contact is not an area overlap; any positive intersection area fails. Vertical segments entering a solid fail separately. All 67,067 mapped footprints and the effective rendered footprints are checked. The normal city profile, landmark replacement and wall decorators must also emit at least one nondegenerate raised wall at every footprint. This guards against silently dropping buildings, not against blank façades. This is an overhead projection test: it does not claim two stacked objects occupy the same height.

The frozen reference has 7,866 road IDs, 7,725 non-tunnel rendered ways, 13,054 colliding pairs, and 24.750245 m² of source overlap between Road 10 and building 1284. Missing a road does not cure an overlap. Against this reference the oracle also checks:

- At 1284, cross-sections normal to Road 10 at ≤0.25 m intervals: at least one 2.7 m motor lane (3 mm measurement tolerance) and 1.49 m clear to the mapped/effective building. These are acceptance margins, not surveyed widths.
- Each previously continuous road still admits a contiguous lane along its length. Erode the surface by half a lane (up to 2.7 m for motor traffic or 0.9 m for paths; 15 mm allowance), then require the same connected component to span the source alignment including both endpoints. A sideways correction is allowed inside a local corridor of 1.5 nominal road widths plus the lane radius. The report separates cases where a viable route demonstrably existed inside the old surface outside mapped solids. It also exposes erasures, gaps and disconnected roadway fragments. A tube test is not a claim about actual drivability or traffic rules.
- At shared OSM nodes and matching end elevations, previously connected branches still meet through the actual incident surfaces within a local junction window. A 4 mm seam tolerance handles Float32 tessellation. Disconnected fragments and sideways shifts are not exempt.
- The source file, effective footprint signature and source road inventory may not change silently. More than 0.05 m² of unexplained pavement removal beyond 15 m from all buildings fails. An otherwise harmless centerline shift is *reported*, not failed on its own.

The historical cut test has a different purpose. `tests/game-footprint-estimates.mjs` checks the original contact, retained area, mesh, and 0.1 m clearance against actual pre-correction triangles, then separately checks corrected road draws against both footprints. Reproduce the historic subset with:

```sh
node tests/freeze-v81-pavement.mjs ../uttara-before-roads/site | cmp - tests/fixtures/c0b8-footprint-obstacles.json
```
