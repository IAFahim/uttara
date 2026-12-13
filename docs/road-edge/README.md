# Road-edge lot preview

Use CITY mode with the query parameter road-edge-lots=1. Off by default; never active in the Sector 3 road-frame Painter. Selected changed buildings are explicitly labeled road-edge lot estimates, not surveys. The default view, source footprints, authored façades and road meshes are preserved.

| Whole-map asphalt audit | Default | Preview |
| --- | ---: | ---: |
| Building footprints | 67,067 | 67,067 |
| Buildings overlapping asphalt, all projected grades | 11,619 | 7,234 |
| Buildings overlapping ground-grade asphalt | 11,351 | 6,957 |
| Buildings crossing a ground-grade centerline | 1,177 | 1,177 |
| Blank masses, excluding parapet-only models | 5,195 | 5,195 |
| Road 10 example w904367954, pavement overlap | 24.75 m² | 0 m² |

The 4,394 proposed rings retain at least 75% of their original area. They are clipped **inside** existing source rings away from the measured road triangle mesh. They do not approximate an official lot boundary and do not replace a documented building. Ground-grade centerline conflicts are held as ambiguous, not removed. No road movement or building was deleted. The raw all-grade projection does not prove physical collision at elevated roads.

The audit compares 102,835 rendered asphalt triangles against the 67,067 building loops with the same intersection threshold. The renderer and picker both consume the same candidate loop; displaced strips no longer pick the old shell. The same native EGL pose below keeps the original asphalt geometry. It is a fixed witness, not browser acceptance, not a claim that the whole map is finished.

![Matched EGL frame: original at left, road-edge estimate at right](road10-matched-before-after.png)

Map data © OpenStreetMap contributors, ODbL.

## Repeat the audit

Use Node.js and Python with NumPy and Shapely 2. Run the same exporter against both arms from this checkout. The default arm is unaffected by the opt-in.

```sh
node docs/road-edge/export.mjs . > /tmp/uttara-default.json
node docs/road-edge/export.mjs . --setbacks > /tmp/uttara-setback.json
python docs/road-edge/overlaps.py /tmp/uttara-default.json
python docs/road-edge/overlaps.py /tmp/uttara-setback.json
```

Positive area means more than 10⁻⁷ m² after Float32 vertex rounding. The ground subset uses an asphalt-triangle ceiling of 0.1101 m, and a centerline hit uses more than 0.006 m of intersection length. These thresholds aid reproducibility and are not survey tolerances.
