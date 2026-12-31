# Uttara Open World

A modular street-scale 3D blockout of Uttara Model Town, Dhaka. Real mapped road and footprint geometry is kept separate from generated materials and art. Never interpret estimated widths, heights, or missing sectors as survey facts.

## Branches

- `main`: integrated, reviewed working map.
- `work/geodata`: reproducible extraction, geographic data and attribution.
- `work/renderer`: terrain, roads, buildings, interaction and rendering.
- `work/modular-assets`: original palette maps and reusable urban geometry.
- `work/map-shell`: integrated controls, 2D fallback and map catalog.
- `integration/v2`: preserved public V2 publication baseline.

Keep independent branches, inspect diffs and conserve stable geographic identifiers. The three included [PixPal maps](docs/modular-assets.md) are CC0. Do not commit reference photos, credentials, private data, or private preview URLs.

Map data derives from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), licensed under ODbL. Art and code are separate from the map database.

## Run and verify

Node.js 20+ and a static file server are sufficient. There is no dependency installation for the viewer.

```sh
node tools/check.mjs
node tools/smoke-shell.mjs
python3 -m http.server 8000 --directory site
```

The source data cover a roughly 9 × 7 km Uttara study area with all 18 mapped sector centres, not 18 verified administrative boundaries. Source IDs and shared source road nodes connect the geography; building heights, road widths without measurements, bridge profiles and the flat ground plane are blockout approximations. The 3D explorer is not a collision-checked game build.

After starting the server, open [Recessed windows preview](http://localhost:8000/?small-insets=1) to see modeled windows on eligible residential shells, including buildings with roof parapets and footprints up to 465 m². When no street-facing wall qualifies, the preview can add recessed windows on a side with at least 4.5 m of clear space in the modeled footprints. It adds no doors or public access there. Existing façades, roofs, footprints, and the default map stay unchanged. Openings are estimates, not field-verified. Run `node tests/small-inset-preview.mjs` for the matched walls, blocked-yard case, and existing-building controls.

Export modular tiles with `node tools/export-tiles.mjs site/data/world.json uttara-tiles.json 256`. You can append an exported surface-overrides file to apply authored mud, asphalt or concrete by source segment. See [production structure](docs/production-map.md), the [art kit](docs/modular-assets.md) and [data provenance](data/README.md).

Clone with `git clone https://github.com/IAFahim/uttara.git`; see the preserved feature histories with `git branch -a`.

Export the first detached landmark as nine reusable GLB nodes with `node tools/export-zamzam-glb.mjs`. The [study notes](docs/zamzam-landmark-study.md) describe texture channels and which geometry is not surveyed.
