# Uttara Open World

A modular street-scale 3D blockout of Uttara Model Town, Dhaka. Real mapped road and footprint geometry is kept separate from generated materials and art. Never interpret estimated widths, heights, or missing sectors as survey facts.

## Branches

- `main`: integrated, reviewed working map.
- `work/geodata`: reproducible extraction, geographic data and attribution.
- `work/renderer`: terrain, roads, buildings, interaction and rendering.
- `work/modular-assets`: original palette maps and reusable urban geometry.
- `work/map-shell`: integrated controls, 2D fallback and map catalog.

Keep independent branches, inspect diffs and conserve stable geographic identifiers. Keep the supplied palette textures in authorized private sharing only. Do not include credentials, private data, or hosted-site identity in the code repo.

Map data derives from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), licensed under ODbL. Art and code are separate from the map database.

## Run and verify

Node.js 20+ and a static file server are sufficient. There is no dependency installation for the viewer.

```sh
node tools/check.mjs
node tools/smoke-shell.mjs
python3 -m http.server 8000 --directory site
```

The source data cover a roughly 9 × 7 km Uttara study area with all 18 mapped sector centres, not 18 verified administrative boundaries. Source IDs and shared source road nodes connect the geography; building heights, road widths without measurements, bridge profiles and the flat ground plane are blockout approximations. The 3D explorer is not a collision-checked game build.

Export modular tiles with `node tools/export-tiles.mjs site/data/world.json uttara-tiles.json 256`. You can append an exported surface-overrides file to apply authored mud, asphalt or concrete by source segment. See [production structure](docs/production-map.md), the [art kit](docs/modular-assets.md) and [data provenance](data/README.md).

The archive is a Git bundle, not a flattened source ZIP. Clone with `git clone uttara-open-world.bundle uttara-open-world`; see feature histories with `git branch -a`.
