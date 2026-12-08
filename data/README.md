# Uttara: source and accuracy

**Study window, not an official boundary:** WGS84 west 90.335°, south 23.832°, east 90.423°, north 23.894°. This 8.96 × 6.87 km rectangle includes the mapped centres of all 18 Uttara Model Town sectors, the later western extension, and adjoining neighbourhoods. Counts describe the entire window. [RAJUK's residential project index](https://wplrs.rajuk.gov.bd/wplrs/ProjectList.aspx) and its [phase-three Sector 15 example](https://wplrs.rajuk.gov.bd/wplrs/MapViewer.aspx?mapcode=2_15) are geographic context only. One named OSM residential area is mapped for Sector 9 (way 724157383); the other 17 labels have no imported sector polygon. No Voronoi regions, guessed boundaries, private addresses, satellite imagery, or official parcel outlines were added.

**Snapshot:** [Geofabrik Bangladesh, 2026-12-07](https://download.geofabrik.de/asia/bangladesh/bangladesh-261207.osm.pbf), containing OpenStreetMap data through 21:21:35 UTC. SHA-256 `bd87f8b23684831e4bd2cf726f0ef548027166a7f51fb1181b97019c7a7c9f1e`. The trimmed reference-complete, tag-allowlisted local PBF `uttara-source.osm.pbf` is included for offline builds; its SHA-256 is `2364513b2d9f5ed33619e19666d1b5d0c11191a649ad945b8d420009ccc31df0`. The country file is not required for local use. See [data license](ODbL.md).

| Feature | Coverage |
| --- | --- |
| Roads and paths | 3,572 distinct existing mapped OSM highway ways, split into 7,866 intersection-to-intersection or way-end pieces. About 746 km summed over geometries; includes paths and separately mapped carriageways, not unique drivable corridor length. |
| Road width | 1 segment from an OSM width tag; 470 inferred from lane count; 7,395 from road-class defaults. Map position is not a survey, road width is not a measured carriageway model. |
| Buildings | 67,067 polygon pieces; 7 raw tagged heights, of which 4 are accepted. 153 heights are level-derived (including 3 conflicting height tags), and 66,910 are display defaults, **not measured storey counts**. See [height credibility and reference evidence](height-credibility.md). Holes are preserved where present. |
| Water/green | 292 water polygons, 47 mapped waterway lines, and 62 park/green polygons. No inferred shorelines or seasonal water levels. |
| Grade | 112 road segments tagged as bridges. Layer/bridge/tunnel tags are relative, not measured elevation. No terrain DEM or measured bridge clearances in this dataset. |
| Landmark | Two OSM marketplace nodes ~19 m apart named Zam Zam Tower are grouped into one marker retaining both IDs. The marker does not assert an exact tower footprint or link an invented facade. |

## Rebuild and export

The snapshot was built with Python 3, GDAL CLI 3.10.3, and the versions in `tools/geodata-requirements.txt`. In a venv with `ogr2ogr` installed:

```sh
pip install -r tools/geodata-requirements.txt
python tools/build_world.py
python tools/verify_world.py
python tools/export_geojson.py --layers roads sectors --out uttara-roads.geojson
```

`tools/extract_source.py bangladesh-261207.osm.pbf` reconstructs the regional archive if the country snapshot is available. Its spatial halo locates candidate IDs only; a second pass retrieves complete source ways, relation members, and node references **before** map-window clipping. A module importer or a streaming editor should use stable `id` values, not array positions.

`site/data/world.json` uses local X east, Z north in metres, a WGS84 tangent-scale projection at (90.379 E, 23.863 N). Polygons have unclosed `pts` rings and optional interior `holes`; GeoJSON export closes them. Road IDs include the original OSM way and original junction/end nodes. Edges cropped by the study window can have a null node; position alone is not proof of a junction. Roads on different layers are not connected just because their geometries cross. Changing source OSM topology can change segment IDs; overlays are tied to the source revision. Unity, an external atlas, and an account are not required to compile geographic data.
