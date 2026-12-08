# Three opaque mapped-side wall estimates

Source baseline: `d3904e9137ef414ea83d6bcb8641ea34b4ce48e5`. These are optional modeled surfaces on the published OpenStreetMap envelope, not current photographs, an elevation survey, addresses, an occupancy estimate or accessibility advice.

| Cell requested | OSM footprint | Only source edge treated | 14 m viewing strip, minimum separating-axis margin |
|---|---|---|---:|
| `[-15,-13]` | `w593598873` | West/opposite edge | 9.48 m |
| `[-5,10]` | `w507890230` | North-facing edge | 24.46 m |
| `[-3,-6]` | `w502253561` | West-facing edge | 32.63 m |

For the first and third buildings, the existing estimated road ribbon interferes with the southeast/east-side wall. The project makes no claim that the road centerline crosses either building, that the represented road width is surveyed, or that the non-street-facing treatment is a public way. No road, width, building footprint, height or ground-level access changed. The north-side wall in the second row has no mapped nearby connection to the road network.

The treatment cuts three horizontal 0.18 m-deep by 0.34 m-high opaque brick/plaster relief courses into a 6.30 m subsection of an existing blank wall, using the existing three PixPal textures. The two entire source wall triangles are removed; the same four unsplit boundary edges remain. There is no adjoining-plane overlay, projected feature, door, window, lit interior, roof treatment, sidewalk or gate. The nine undecorated cavity backs are opaque. All other geometry and casts are unchanged.

Gates: exact 4-point source pin, anonymous building=yes record, unchanged estimated height, no attached shop/reference/placed study or preceding facade; wholly contained convex wall pocket. A 14 m mapped-geometry view strip and pocket must have positive margin from nearby building masses, both projected detail LODs, source and rendered road ribbon with padding, corner fills and triangulated water. Source utility data were checked against the aperture/view envelopes. Native verification uses low orbital poses, not claims about a camera on public property.

Run `node tests/inland-wall.mjs` in the leaf and `python tests/inland-wall-native.py /tmp/uttara-inland-native` for the disposable EGL comparison. The native witness passes the project's original textures/evidence and the real renderer; it exercises one placed wall per view. The geometry test also accepts `--installed` in a normal build and `--ledger <generated> --before <without-this-batch>` to compare the exact 1,008 cell rows on a given integration base. A production integration must add this module to the audit input fingerprint. Ready in this document means estimated visual styling only; all individual-fidelity flags stay blocked.
