# Which Uttara blocks have real 3D buildings?

[Read the READY/BLOCKED list](../site/data/city-building-status.txt) or [download the detailed block ledger](../site/data/city-building-coverage.json). Each row identifies a 256 m map cell by its signed east/north grid coordinates, the same `tile` keys as [the source audit](../site/data/block-audit.json). This is the mapped rectangular study area, including 18 OSM sector centres and neighbouring context, not surveyed parcel coverage or an official administrative boundary.

**A footprint, a modelled façade and a verified building are different things.** All 67,067 footprint pieces have non-flat 3D geometry with walls and a roof. Not all those buildings have a modelled façade, and no block is a verified replica from every angle. Empty cells stay empty rather than being filled with guessed buildings.

| Result on the 7 December 2026 OSM extract | Count |
|---|---:|
| Cells checked / cells intersecting a mapped building | 1,008 / 801 |
| Cells with no mapped building / of those, cells with a mapped road | 207 / 83 |
| Cells with at least one modelled façade or placed photo study | 705 |
| Cells where **every intersecting footprint** has at least one modelled façade component or placed photo study | 45 |
| Individually verified, all-angle blocks | 0 |
| Source OSM features / compiled footprint pieces / unnamed pieces | 67,066 / 67,067 / 66,821 |

Each piece appears **once** in this mutually exclusive breakdown:

| Best available structure on the real footprint | Pieces |
|---|---:|
| Placed photo-led building model | 2 |
| Other close-detail 3D façade geometry | 31,582 |
| Modelled parapet but no close-detail façade geometry | 29,701 |
| Ordinary 3D mass without either of those additions | 5,780 |

The two placed studies are [IUBAT](../site/iubat-study.js) and [Shanto-Mariam](../site/landmarks/smuct.js). They have matching OSM features and architectural references, not surveyed heights or photographs covering every side. Uttara University's footprint links to a separate study; the ledger does **not** count it as an in-map reconstruction. Other detached studies and fact references are also excluded. The residential generator produces regionally informed *estimates*, not the actual named façades of its neighbours. See [the architectural precedents](uttara-residential-bd.md).

### Read a block

- `geometry`: **READY** when at least one mapped footprint overlaps the cell and every overlapping footprint passed the actual mesh check. **BLOCKED: no mapped footprints** means the source provides no footprint there, not that the ground is vacant. A new georeferenced footprint or a surveyed update unblocks this.
- `style`: **READY** only if **each** footprint intersecting the cell emits at least one real façade component at close detail or has a placed photo-led model. Parapets, flat colours and shader window patterns alone do not count. **BLOCKED: modeled facade missing** means one or more footprints lack that geometry. When a suitable ground-facing edge or adequate clearance is missing, don't invent a neighbouring road, storefront or balcony; use verified building-specific references or a compatible non-projecting detail.
- `individualFidelity`: **BLOCKED** even where style passes, until the building identities, elevations, dimensions and relevant angles have independent evidence. Whole-city accuracy cannot be inferred from a prototype or a roof.
- `intersects` counts a cross-boundary footprint in every cell with positive polygon area. `anchored` instead counts each piece only once, using a deterministic point inside its buildable polygon, outside courtyards. `sourceOwners` counts one canonical record per OSM feature, even when its geometry is split. `examples` provides a real compiled feature ID for each observed class in that cell. Those examples are pointers, not photographs.
- Source height counts apply to owned pieces: 66,910 type estimates, 153 estimates from storeys, and four tagged heights (not measurements by this project). Three contradictory source records are tracked independently.

### Reproduce

Use Node 20+ in the repository root, without Blender, credentials or a browser:

```sh
node tools/check-city-buildings.mjs --self-test
node tools/check-city-buildings.mjs --out site/data/city-building-coverage.json
node tools/check-city-buildings.mjs --verify site/data/city-building-coverage.json
node tools/check-city-buildings.mjs --lines
node tools/block-status-text.mjs --verify
```

The `--out` command writes every cell along with source, audit, street-evidence and renderer hashes; it does not alter the world. The `--verify` command compares the committed report byte for byte, without writing. The last command prints one READY/BLOCKED style line per cell. For a clean worktree check against another checkout, pass `--repo PATH`; all inspected modules and data come from that tree.

The check builds the production spatial index and exercises the same roof mesh, exact study matchers, road choice, neighbouring-building clearance and close-detail façade emitter as the viewer, rather than inventing an ideal street edge for tests. It verifies actual triangles, finite geometry, positive box dimensions, index bounds and elevation range. It counts a parapet only if the real building mesh emits roof triangles at more than one height. Polygon clipping, including holes, independently reproduces all 1,008 source overlap counts. Tests cover a courtyard, a concavity, a shared boundary, reversed rings, negative coordinates, degenerate or invalid input, and the rule that a parapet alone cannot pass the façade gate. The audit fails closed on stale map hashes or unreconciled geometry. It tests per-building geometry at applicable close detail; the viewer limits nearby detail per frame. This is not a GPU frame-rate, rendered-pixel, collision, terrain-elevation or visual-recognition test.
