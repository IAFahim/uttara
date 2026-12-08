# Uttara V4 street frontages

Street-facing shops are not a texture or a line of invented store names. This kit turns evidence supplied by the local OpenStreetMap snapshot into visible street-level forms such as separate recessed openings, shutter hoods, blank fascia boards, counters, sills and thresholds. Larger awnings require clear physical space from the renderer. One frontage style could be appropriate on one edge while the other edges remain plain.

[BUET-led field research](https://doi.org/10.1186/s40410-022-00177-y) documents how shops and other uses developed along Uttara's street interface within a planned residential layout. [Artisan's project designers](https://cubeinsidebd.com/artisan-uttara-outlet-2/) give an example of actual retail on Jashimuddin and [Ryans Uttara's designers](https://www.dimension3bd.com/project-details?I=3) describe shop presentation visible from the street. These are references for storefront scale and relationship to the road, not claims that the resulting models reproduce those tenants' present paint, signs, goods, hours or shutters.

## Evidence boundary

- This uses `street-evidence.json` shops only when the ID and exact mapped host footprint agree, the data attachment proves a unique cover or same-source footprint, and an actual street-facing edge fits. An inferred 3D entrance is not precise door or tenant-unit geolocation.
- A recorded `level=0` supports ground placement; a non-ground or underground record cannot generate a street-level shop. If the floor is missing, the point must be close behind the selected front edge to qualify as a representative shopfront. The exposed result remains `mapped-tenant-floor-unknown`. A labelled shop POI does not become a surveyed ground-floor entrance.
- Overlapping points may share a generic narrow bay, not duplicate businesses or invented ownership. The frontend may show an exact recorded OSM name as text; the geometry does not draw any letters, logos, generated Bangla words, false English labels, ambiguous tenant names, posted prices or opening states.
- A source-tagged retail building with no matched tenant may show one anonymous street-facing bay. Offices and generic commercial buildings aren't given bogus individual tenant names; independent uncontained or multiply-covered shops remain map points only. There is no arbitrary frontage on every building along a major corridor.
- The rolled shutter canopy/housing and shallow horizontal seams are geometry, not evidence a specific shop is open or closed. No street obstruction can be inferred from the model. The renderer supplies actual usable outward clearance, and awnings/thresholds stay within it. Prop is capped to five spatial clusters by façade.
- No additional textures. Active storefronts use the same base / emission / attributes palette. Source photos, shop branding and licensing do not get baked into the map.

## API

Feed `architectureProfile(building,{shops:shopsByBuilding.get(building.id),roadClass,roadDistance})`, then call `emitDetail('uttara-facade', …)` on the selected street-facing primary edge. The original front-edge basis and window controls are unchanged; near-road classification alone does not add shops. The additional helper `shopfronts()` returns receipt descriptors with `ifSeen`, `sourceIds` and validated raw name. Use names as plain text only; separate geometric labels from source exact map names.

Run `node tools/check-shopfronts.mjs [street-evidence.json]` after integration. The check exercises candidate attach/reject logic, grade eligibility, exact level handling, duplicate cluster grouping, collision envelopes including clearance and rotation, and source OSM evidence projected into existing footprint edges. A successful edge-projection candidate is still subject to the renderer's measured road gate. If the sidecar is unavailable, the test reports fixture-only rather than claiming mapped storefront coverage.

## V4 acceptance receipt

The dated retail layer contains 900 source POIs. The module accepts 381 admissible attachment candidates in 265 footprints. Of those buildings, 252 can supply a geometry-compatible face; 187 also had an actual fronting road and safe local mesh clearance in the CLI sweep. These are coverage counts for the snapshot and algorithm, not a business directory, tenant/floor survey, or a promise of current operations.

On the mapped Lovely Loungee host (w444134152), a browser-free Mesa EGL capture with the real renderer and fixed camera showed a distinct ground-floor shop module where the same baseline mass had only a façade. The native render changed 6,298 of 144,000 sampled street-view pixels by more than 7 RGB values. The host name is source evidence and the rendered geometry is representative. No paint, door location or tenant logo was validated.
