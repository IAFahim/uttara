# Ashulia: offset recess on an existing mapped side

The centered opening on the 7.513 m side of [mapped way 593240034](https://www.openstreetmap.org/way/593240034) remains rejected. Its sight corridor intersects neighboring `w593240036`; the [V13 single-gap audit](uttara-single-gap-v13.md) measured 0.163 m² of overlap. The reconstructed version from public V16 (`4dac125`) preserves the verified strategy: search geometrically admissible subsections in 0.20 m steps at the original 2.34 m opening width. The first acceptable center is 0.80 m off center, 2.957 m along the edge. No clearance threshold or source coordinate changes. The replacement removes the original wall's triangles and preserves its four unsplit perimeter seams, other walls, height, footprint, roof, shadow and road.

Three rays from the padded subsection end on the same [mapped service-lane way](https://www.openstreetmap.org/way/593240032) segment, about 25.459 m from the selected center. The guard adds 0.19 m on each side plus a separate minimum gap of 0.18 m. It checks neighboring footprint masses, projections at overlapping heights, and padded source/rendered pavement and corners. It also protects the wall's full thickness and immediate outward band. Independent checks found 0.270 m beyond padding to the obstructing footprint and 0.230 m to the closest of 267 neighboring projected detail parts. Three ray-verified openings are inset 0.22 m. A new obstacle inserted behind the wall, blocking its sightline, or reported with malformed dimensions prevents placement; a high overhead test obstacle is not mistaken for a collision.

The source has `building=yes` and a type-estimated height; the lane has no verified access or curb survey. The receipt is `style-estimate`, basis `mapped-offset-side-estimate`. This places low-detail regional glazing on an existing mapped side with a clear modeled lane sightline. It does not claim a photographed elevation, doorway, public access, use, or actual stories. No reference imagery is shipped, and the three existing palette textures are unchanged.

Against the generated V16 baseline, only `[-16,12]` changes: six of seven modeled façades becomes seven of seven, style READY. Individual fidelity remains BLOCKED. Adds 48 triangles, 108 vertices and 3,312 packed bytes, with no index promotion or draw chunk.

On the integrated branch, run `node tests/ashulia-subsection.mjs --installed`. For the isolated change on V16, append `--ledger PATH` with the regenerated report to compare all 1,008 cells against the immutable V16 census. Use the prior checkout's `site` directory as `V16_SITE` for the paired render:

```sh
python3 tests/renderer-capture.py /tmp/ashulia-before --site "$V16_SITE" --scenes-json tests/ashulia-subsection-scenes.json --street-evidence site/data/street-evidence.json --width 560 --height 360
python3 tests/renderer-capture.py /tmp/ashulia-after --scenes-json tests/ashulia-subsection-scenes.json --street-evidence site/data/street-evidence.json --width 560 --height 360
python3 tests/ashulia-subsection-native.py /tmp/ashulia-before /tmp/ashulia-after
```
