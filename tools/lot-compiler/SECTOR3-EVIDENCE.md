# Uptown proof: Uttara Model Town, Sector 3

This is an offline map-geometry control for #84. Unlike the earlier Road 10 pilot near Mirpur DOHS, this crop is inside **Sector 3 of Uttara Residential Model Town, Phase 1**. Neither pilot measures a cadastral plot, installs estimates, edits existing buildings or roads, or changes Pages.

## Locality and provenance

[RAJUK WPLRS Sector 3 public plan](https://wplrs.rajuk.gov.bd/wplrs/MapViewer.aspx?mapcode=5_3) visually corroborates the lake and bridge on its west, wide arterial at its east, northerly and southerly arterial connections, and internal lanes. [A publisher's named locality map](https://btibd.com/wp-content/uploads/2024/08/pacifica-475137.pdf#page=6) corroborates the named Rabindra Sarani, Jasimuddin Avenue, highway, and Sector 3 road frame; it is a schematic, not a survey. The pinned WPLRS rights notice is “All rights reserved.” No plot records, plot identifiers, people, images, or digitized RAJUK geometry are in these test assets. Exact measured geometry comes from the permitted existing ODbL atlas, not from registering pixels to coordinates. Preserve © OpenStreetMap contributors attribution and [ODbL data terms](https://www.openstreetmap.org/copyright).

Reference site commit `c0b8c1097c548704ac3cfc1333cf5331a578364b`; raw world SHA-256 `4a8905eb73d510743220a513326040977dbab321e04bd6e67b61910bc7154cdc`; compiler input freeze source SHA-256 `637d7d05f31e3b56460c6219fc26de86c2d695435a3f8a28b9eee1fa9c3c3975`. `sector3-frame.receipt.json` lists five exact ground anchors (northwest 266684839; northeast 3485895976; southwest 266658995; southeast 266848135; central lake approach 266878866). The road-cell freeze independently records the four pinned enclosure junctions Road 5×8, Road 5×6, Road 7×6 and Road 7×8 with exact ground node and segment IDs. The crop centered at (1844.85, 125.275) local metres uses a fixed centroid window and presets 3/5/7.5 katha without reading each footprint size. Two immutable pre-outcome selections and exact fixture SHA pins are included.

## Results

- Full 200m × 200m crop: 12 observations, 8 geometrically feasible lot estimates (five 201 m² and three 335 m²) and 4 holds (3 crop boundary, 1 competing frontage). Existing source geometry is still present; independent hypothetical overlap accounting checks 57 retained visible structures, 22 ground and 2 elevated emitted asphalt polygons against every estimated lot and inset shell. At each layer 192 road and 456 retained-neighbor comparisons plus 28 equal-layer pair checks yield zero positive overlaps. Six pre-existing original road/retained overlap pairs remain.
- Cropped proof control: north edge at 126.05 local metres, crossing the now-unproven component; identical 11 ground and 2 elevated source pavement rows and seven observations from the full crop. 0 estimates and all seven crop-boundary holds. Five of those same observations had an estimate in the full crop. All 44 visible structures remain unchanged. The independently reconstructed 4,040.581 m² central full component does not touch the outer rectangle; its corresponding smaller component touches the new crop boundary. No road was moved, relabeled, or drawn to fake closure.
- Not proven: current cadastral ownership/perimeters, full rail/airport coverage, real mesh appearance/stability, or any production clearance or installation. No remote writes, release, or Pages changes are required by this offline check.

## Offline repeat

Python 3 + Shapely 2.1.2. From a temporary unpacking directory containing the compressed fixtures, their preregistration JSONs, checksum file and pair-verifier, point `tools` to the existing directory containing `lot_compiler.py` and `verify_fixture_outputs.py`:

```sh
for variant in closed open; do gzip -dc "sector3-$variant.fixture.json.gz" > "sector3-$variant.fixture.json"; done
sha256sum -c sector3-fixtures.sha256
for variant in closed open; do
  python "$tools/lot_compiler.py" "sector3-$variant.fixture.json" --output "sector3-$variant.receipt.json"
done
python verify_sector_pair.py --verifier-dir "$tools"
```

No network, full PBF, renderer, WPLRS snapshot, local path outside the chosen files, or UI session is used by this repeat.
