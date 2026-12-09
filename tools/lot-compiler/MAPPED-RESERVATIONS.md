# What the lot compiler excludes

This offline test feeds six real **mapped** polygons to the existing lot compiler. The test moves a synthetic closed street cell and a three-katha observation around each polygon, not the other way round. Its roads, observations and example lots do **not** represent actual infrastructure or proposed construction. No inputs to the live map or coverage ledgers change.

| Projected mask | Versioned OpenStreetMap source | Effect being tested |
| --- | --- | --- |
| Hazrat Shahjalal International Airport | [Aerodrome, v20](https://api.openstreetmap.org/api/0.6/way/622496483/20.json) | Excludes lots and removes mapped area from ground blocks |
| Diabari depot | [Railway land use, v6](https://api.openstreetmap.org/api/0.6/way/595190033/6.json) | Excludes lots and removes mapped area from ground blocks |
| Uttara North, Center, South metro station buildings | [North v10](https://api.openstreetmap.org/api/0.6/way/1014196019/10.json), [Center v6](https://api.openstreetmap.org/api/0.6/way/1014126002/6.json), [South v11](https://api.openstreetmap.org/api/0.6/way/1014195292/11.json) | Exclude building projections without splitting the ground-road block |
| Airport railway station building | [Station v5](https://api.openstreetmap.org/api/0.6/way/32561594/5.json) | Building-projection mask only, not railway land or evidence of elevation |

At each site a lot and shell that would overlap the mapped mask are held. A disjoint control at the same site still generates unchanged shapes. Four more probes put the observation **outside** a station but the proposed lot and shell partly **inside**, so an anchor-only check would be insufficient. All ten conflicting probes must preserve the original rather than silently dropping the observation.

The fixture includes the normalized WGS84 and clipped local-metre geometries, ordered source node/version/coordinate digests, response digests and source dates. It is pinned by SHA-256 and contains no editor records or images. The airport perimeter is clipped at the atlas boundary. The station projections do not establish supports, clearances or interstation width. The MRT route and mainline railway right-of-way have no validated continuous area here; the test does not certify any land as clear of unmapped infrastructure, change the production compiler's coverage contract, or count a building as verified.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), consistent with the atlas data terms. Run `bash tools/lot-compiler/verify.sh` with the repository's pinned Shapely version. The test requires no network, Unity or renderer.
