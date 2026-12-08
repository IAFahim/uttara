# Diabari: the drawn road surface overlaps the mapped building, not the centreline

**Status:** block `[-8,4]` is still blocked for façade coverage. As of 8 December 2026 we do not have an independently verified current road edge, ground wall or elevation. The visual record below is explicitly dated; it does not identify the owner, claim measured road width, or authorize code to move features. It also applies to the same building in cells `[-8,5]`, `[-7,4]` and `[-7,5]`.

## Exact map witness

[OSM building w1127331091 full geometry](https://api.openstreetmap.org/api/0.6/way/1127331091/full) is one unnamed polygon tagged only `building=yes`. It is still version 1 from 4 January 2023, with no node changes. [OSM road w502023494 full geometry](https://api.openstreetmap.org/api/0.6/way/502023494/full) has just `highway=residential`, no measured road width, lane count, ground elevations or name on the way. The compiler supplied a 5.5 m class-estimate width; its triangles overlap the compiled building by 122.414 m². All four vertices are on one side of the line in the pinned and raw records. The projected right-angle closest point lies within the exact road segment, not its infinite extension past the junction.

| Known map state | Closest distance from mapped footprint to mapped centreline | East-wall midpoint to centreline |
|---|---:|---:|
| Compiler coordinates rounded to a decimetre | 0.412 m | 1.495 m |
| Current exact OSM coordinates checked 8 December 2026 | 0.394 m | 1.474 m |
| OSM August 2024 aligned way and then-current nodes | 0.493 m | 1.582 m |
| OSM January 2023 road at building creation | 0.449 m | 1.538 m |

The [way history](https://www.openstreetmap.org/way/502023494/history) deleted intermediate node [9981572580](https://www.openstreetmap.org/node/9981572580/history) in August 2024, but it was north of the building. Its old road geometry did not cross that polygon. The [2022 road edit](https://www.openstreetmap.org/changeset/125442723), [2023 building edit](https://www.openstreetmap.org/changeset/130880579) and [2024 realignment](https://www.openstreetmap.org/changeset/155829228) all cite Bing aerial imagery. They are one mapped provenance, not three independent surveys. [The long road's south endpoint history](https://www.openstreetmap.org/node/4926248362/history) and [north endpoint history](https://www.openstreetmap.org/node/2398679989/history) supply the versions tested.

## Independent observations at the exact site

The [OpenAerialMap catalogue exact-window query](https://api.openaerialmap.org/meta?bbox=90.36108,23.87420,90.36170,23.87522&limit=10) finds two different acquisitions.

- **Geo-Planning for Advanced Development (GPAD), DNCC_27**, 18–19 September 2023, nominal 0.05 m ground sampling, WGS84 / UTM 46N, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [supplier's drone-survey description](https://gpad.com.bd/gallery) independently names Dhaka North City Corporation. Scene ID `65098777bb0a75000194096e`, [public source GeoTIFF](https://oin-hotosm-temp.s3.us-east-1.amazonaws.com/65098748bb0a75000194096c/0/65098748bb0a75000194096d.tif). One long blue roof of the expected orientation occupies the same west-of-road, east-of-water parcel. The narrow visible road and roof are separate. The drone roof edge and the 2023-mapped footprint edge are materially different by several metres in some places.
- **Maxar 2019 Dhaka Mosaic**, 16 August 2019, 0.3 m imagery, catalogue record `5ebd5bac59a4e6000624f29d`. Private comparison only: **CC BY-NC 4.0**, not an asset or a source of any measurements in this repository. It shows the shoreline to the west and a road on the east of the same strip; there is no corresponding long roof in that acquisition. This independent older scene corroborates the site and historical road, not that the 2023 roof survives now. No assumed as-built height or use follows from either source.

The repeated western water boundary and narrow road alignment between the two acquisitions identify this precise strip independently of its OSM building outline; the only 2023 blue rectangle in the overlapping coordinates confirms the shape being investigated. These are registration context and temporal observations, not precision ground-control points. The RAJUK plan and DMTCL address found nearby are area context only, not exact building or road-width controls.

### 2023 approximate width and clearance

The GPAD-only observations below use a north-up 920×1300 reprojection of WGS84 bounds west 90.3608°, south 23.87395°, east 90.3621°, north 23.87565°. Raster rows are zero-based from the top with approximately 0.144 m east-west per pixel. At each horizontal row, pick the contiguous visible east blue eave and the shoulders of the same narrow visible road. Units are east-west metres (not surveyed cross sections). Each visually picked edge has an allowance of ±3 output pixels (~0.43 m), or ~0.86 m for a difference between two picked edges, **plus unmeasured aerial registration and orthorectification error**. The blue line is an eave, not necessarily the vertical wall at ground level.

| Row / approx. latitude N | Blue eave, west shoulder, east shoulder (image x) | Visible eave to road shoulder | Apparent cleared road width | OSM centreline minus visible track centre | Mapped east shell edge east of visible eave |
|---|---|---:|---:|---:|---:|
| 400 / 23.87512627° | 586, 608, 632 | 3.17 m | 3.45 m | −0.27 m | 2.05 m |
| 600 / 23.87486473° | 557, 579, 598 | 3.17 m | 2.73 m | +0.17 m | 2.79 m |
| 800 / 23.87460319° | 529, 549, 573 | 2.88 m | 3.45 m | +0.04 m | 3.37 m |
| 1000 / 23.87434165° | 500, 522, 549 | 3.17 m | 3.89 m | −0.39 m | 4.11 m |

Using the unrounded source line and the model's nominal width, at these four positions the projected western pavement edge would leave 1.85–1.94 m before the *observed 2023 roof eave*, while that same edge overlaps the *mapped* outline by 0.21–2.16 m at the same positions. The map centreline agrees approximately with the 2023 visible road centre despite a larger nominal road width. That makes a mismatch between the mapped shell and a nominal rendered width a better explanation than a road centreline running through a building. It does **not** prove how much is old tracing, real change, eave overhang or registration error. A blanket width-only fix is not credible: the existing mapped corner is only 0.394 m from the current line, so avoiding overlap everywhere by one symmetric width would require less than 0.79 m, far below the observed road.

**Smallest defensible next candidate:** first verify both ground-level edges and width at multiple stations on the roughly 98 m disputed frontage using contemporary georeferenced imagery or a ground survey. If it shows the same separation, make an evidence-backed visual correction confined to that frontage (shell outline and/or lateral pavement edge if each ground boundary is verified). Keep the two original road node IDs, full source centerline, connections to Avenue 9 and Sonargaon Janapath, and collision/routing paths unchanged unless independently verified source data justifies a separate change. Do not narrow the whole road, invent a deleted building, or promote a detached roof study as block-ready. Until then keep the blocked verdict and lend no new height or façade identity to the shell.

For the reproducible number check, `node tests/diabari-width-witness.mjs` verifies the dated OSM values against the pinned world and the manual GPAD pixel picks, and `node tests/remaining-sparse-geometry.mjs` verifies exact renderer-ribbon triangles. No imagery assets are redistributed.

To regenerate the inspection window privately from the CC BY source, use GDAL with source file `DNCC_27.tif` and select the same precise reprojected bounds:

```sh
gdal_translate -projwin_srs EPSG:4326 -projwin 90.36075 23.87570 90.36215 23.87390 DNCC_27.tif window.tif
gdalwarp -t_srs EPSG:4326 -te 90.3608 23.87395 90.3621 23.87565 -ts 920 1300 -r near -of PNG window.tif inspection.png
```

Do not use the apparent pixel spread as a replacement for an engineering survey. Image credit: Geo-Planning for Advanced Development / OpenAerialMap, `DNCC_27` (2023), CC BY 4.0.
