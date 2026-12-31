# Uttara MRT-6 station shells

Uttara North, Center and South were rendered as buildings extending to ground level, cutting off their mapped road approaches. Use the existing station footprints as elevated decks over the same roads. Put the deck supports only where they clear the rendered pavement and neighboring buildings. Do not move the roads or change any source footprints.

[DMTCL route map](https://dmtcl.gov.bd/pages/static-pages/6922ddb2933eb65569e15eb8) confirms the station names. [JICA](https://www.jica.go.jp/magazine/en/article/?id=202210_2f) confirms that Line 6 has elevated stations. The route map does not give deck heights or pier positions. The modeled section is illustrative and does not establish real-world clearances or access.

| Same rendered map | Baseline `fe38e591` | Elevated shells |
| --- | ---: | ---: |
| Named station shells occupying ground-level asphalt | 3 | 0 |
| Buildings whose ground occupancy overlaps ground-grade asphalt | 11,351 | 11,348 |
| Plan-view ground-asphalt intersections (ignoring building elevation) | 11,351 | 11,351 |
| Source building footprints | 67,067 | 67,067 |

All rendered road triangles are unchanged. All 42 pier footprints clear the rendered asphalt and neighboring buildings. The same-camera native EGL panels sample the same local map and original street camera poses. These are not browser, phone, or whole-city zero-overlap acceptance.

![Same road approach at each station before and after](matched.png)

Run the fail-first geometry check from the repository root: `node tests/mrt6-grade.mjs`. The same test run with the exact baseline checkout as its argument fails because the existing station shell starts at ground level.

Map data © OpenStreetMap contributors, ODbL.
