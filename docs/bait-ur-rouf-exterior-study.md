# Bait Ur Rouf Mosque: exterior study

[Open the three-dimensional study](../site/bait-study/index.html). The virtual model uses original solid geometry and the existing PixPal base, emission and attribute files. No reference photograph, drawing, person, signage, tenant, or additional texture is reproduced in the repository. The public-facing southern elevation is the most closely modeled view.

## Evidence and interpretation

| Source | Supports | Does not establish |
|---|---|---|
| [Marina Tabassum Architects](https://marinatabassumarchitects.com/bait-ur-rouf-jame-mosque/) | The named Faidabad project, 2012 completion, the outer 75 ft square with a 25 ft brick wall, 13° internal rotation, and a curved volume within the square. | Georeferenced wall corners or current road/platform survey. |
| [Architect’s south elevation and roof plan, reproduced by Divisare](https://divisare.com/projects/320757-marina-tabassum-rajesh-vora-sandro-di-carlo-darsa-hasan-saifuddin-chandan-bait-ur-rouf-mosque) | Six real south apertures; the two large porous side fields; raised treads; the concentric rooftop elements and four rotated square upstands. | Exact brick tint, every aperture count/position, rear finishes, executable structural drawings. |
| [Aga Khan Trust for Culture street photo and award record](https://the.akdn/en/how-we-work/our-agencies/aga-khan-trust-culture/akaa/bait-ur-rouf-mosque), [independent on-site review](https://www.archnet.org/publications/10692) | A separate photograph of the front/west corner corroborates the brick lattice, open narrow rectangular entrances, plain silhouette without minaret or dome, and stepped raised platform. | A current survey of elevations, indoor organization or exact orientation of the OSM outline. |
| [OpenStreetMap way 502017413](https://www.openstreetmap.org/way/502017413) | Exact identity in the source extract. Its original tags include `building=mosque` and `name:en=Bait Ur Rouf Mosque`. | Confirmation that the mapped ring includes the full exterior and stairs. |

The model uses the architect’s 22.86 m nominal square and 7.62 m nominal brick wall. The 0.70 m study plinth, proportions of the visible roof elements, brick tints, opening depths, and individual roof perforations are modeled estimates. Roof geometry preserves the published organization instead of using a generic dome. The quiet north and east walls and the dark set-back fill beyond the openings are explicitly study context, not reconstructed rear façades or an interior floor plan.

## Registration is blocked

The exact four-node OSM ring projects to `[[3613,1986.9],[3608,2006.4],[3627.1,2010.8],[3632.1,1991.3]]` local metres. Its opposing edge lengths are approximately **19.60 m and 20.13 m**, materially smaller than the 22.86 m owner dimension. [Archnet’s map link](https://www.archnet.org/sites/15120) places the named project near the northern side of that footprint, not at its centroid (roughly 10.9 m apart). That marker helps verify identity, not the corners. The same snapshot gives the type-derived building height as 9.3 m, without measured height or storeys. Its outline and neighboring roads are not edited here. A georeferenced outer-wall/platform outline aligned to independently measured street geometry is required before replacing the map’s mass; a nearest fit or unverified scaling is not proof.

Block `[14,7]` therefore still has **106 of 191 intersecting mapped footprint pieces** without modeled façades in the tested V9 build, including this one pending registration. The other pieces must not inherit this monument’s architecture.

## Verify offline

```sh
node tests/landmarks/bait-rouf.mjs
python tests/uu-native.py /tmp/bait-render --study bait-study
```

The first command checks exact identity, all three texture hashes, source-map vs design dimensions, open portals, bounding geometry and all camera frusta. The native check renders three distinct unlabeled views from the same JavaScript model and shader, repeats each to require identical pixels, and reverses the triangle submission order to detect visual depth fights. Independent photographs support the identity and visible forms; neither these checks nor our look comparison represent a blind recognition study.
