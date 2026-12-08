# Uttara world structure

The geographic extract is the source of truth for road centrelines, mapped building outlines and water. A labelled sector point is not a surveyed polygon. Distinguish tagged height and width from modelling defaults. Keep base coordinates immutable and store game overrides by source ID. Do not infer a turn or junction merely because two ways cross in plan, especially when an OSM bridge or layer tag says otherwise.

Mapped ways are broken at shared OpenStreetMap nodes, not at every visually crossing line. The tile exporter further splits each centreline edge at 256 m boundaries. Its stable piece ID is the source segment ID, edge ordinal and split ordinal. Geometry remains editable; multiple pieces can share road art without sharing identity. Building footprints retain separate IDs; each outline is stored once in an owner tile. Overlapping cells carry conservative bounding-box references to that owner so the streamer can keep cross-tile pieces visible without duplicating geometry. Water, green areas, waterways, sector labels and landmarks are included alongside road tags. The optional fourth export argument applies an override file from the viewer to every piece of the matching road segment. World chunks are suitable for streaming or baking into an engine. Their millimetre rounding is for file consistency, not claimed survey precision.

```sh
node tools/check.mjs
node tools/export-tiles.mjs site/data/world.json /tmp/uttara-tiles.json 256
python3 -m http.server 8000 --directory site
```

The 3D viewer renders roads and architecture as geometry, with only the original three PixPal maps (base colour, emission and material attributes). GTA-inspired lighting can establish the direction; it does not make the blockout equivalent to GTA 6 assets. Real elevation, surveyed lanes, building facades, transport AI, authored interiors and traffic simulation are separate production passes.

One suggested growth order: lock map extent and topology; build one reference intersection and bridge with measured dimensions; establish reusable sidewalk/shop/median kits and street-level memory budgets; add elevation and GameObject/Entities import; validate expansion against the same graph, snaps and collider tests.
