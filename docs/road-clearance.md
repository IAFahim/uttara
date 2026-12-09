# Street clearance is a rendering estimate

Road centreline coordinates, OSM IDs, junctions, footprint rings, height tags, and the architectural evidence ledger are unchanged. For each short road section the renderer intersects an oriented search strip with actual building polygons, including holes and the original outline of a game-only footprint cut. It fits the mapped lane width in the free space, preferring the original alignment. When one frontage is tight it can move pavement toward the clear side within a bounded local envelope. It aims for a 1.5 m setback on both sides. In genuinely narrow space it first preserves a 2.7 m vehicle lane or 0.9 m walking path if possible, then yields width. Actual roads and sidewalks have not been surveyed. Changing the lookup material does not change clearance.

The final mesh is cut against occupied shapes with a 12 mm numerical guard, including junction surfaces and flyover geometry, before Float32 upload. This is a visual fit, not a new source road or traffic topology. A positive-area-free render alone can hide or disconnect a road and is not a release verdict.

## Two incompatible source cases

Run `python tools/road-grade-evidence.py` (requires GDAL) to print the retained OSM tags from the checked-in regional PBF, verified by SHA-256. Dimensions below measure the pinned local projection.

| Footprint | Roads entirely inside its XY projection | Source evidence and limit |
| --- | --- | --- |
| Uttara South Metro Station, w1014195292 | w1428939530 (~181.8 m); w1428939531 (~180.0 m), opposing one-way two-lane roads | The exact station polygon has `building=train_station` and `layer=3`. Neither road has a layer tag. Relative grade is evidenced, but a layer is not a surveyed minimum height or a column/support plan. |
| Hazrat Shah Jalal International Airport, w143950720 | New Airport Road w143950728 (~103.8 m), w143950731 (~49.5 m), w143950735 (~74.1 m) | The terminal outline has `building=yes`, no mapped clearance; the roads have `highway=service` and `oneway=yes`. The outline alone cannot distinguish a canopy, occupied wall, and drivable undercroft. |

An elevated building can overlap a road in XY without being on the road in 3D. The current zero-projected-overlap requirement does not exempt either location. It is not honest to move an approximately 180 m road onto a neighboring parcel or count a few isolated pavement fragments as a traversable lane. A replacement ground-level footprint or verified alignment would resolve an XY contradiction; retaining a real underpass requires an explicitly separate, elevation-aware physical gate and evidence for its usable clearance. Keep exact projected overlaps visible with that interpretation.
