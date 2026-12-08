# Road 5 source check: `[-5,-12]` remains blocked

**Current interpretation:** the map now carries a labeled opaque style estimate for this wall. Its observed appearance, function and individual fidelity are still unverified.

The missing feature is [OSM way 1420796802](https://www.openstreetmap.org/way/1420796802), an 11.305 m² mapped footprint in the Mirpur part of the study window. The [current public way record](https://api.openstreetmap.org/api/0.6/way/1420796802.json) is v1 from August 2025 and has only `building=yes`. That is a mapping date, not evidence of the building's age. It supplies neither a name nor an observable use, height or façade.

The local map gives two useful location controls:

- The footprint is 3.758 m from the centerline of [Road 5 way 456169099](https://www.openstreetmap.org/way/456169099). The similarly named Road 05 way 359176497 is a different segment, 86.810 m away. The adjacent parallel Road 04 is 39.968 m from the footprint. These are horizontal geometry distances, not measured curb clearances.
- The footprint lies east of, and 34.831 m outside, [DOHS Playground way 367576233](https://www.openstreetmap.org/way/367576233). The [2019 field survey of playgrounds](https://www.bip.org.bd/admin/uploads/member-publication/2020/MP--d0f8715319.pdf) independently catalogs the public field, and [RAJUK sheet G14-2](https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-rajuk/2024/12/d64086d745b54b5aa2462d15d1f7baa4.pdf) supplies planning/road context. Neither identifies this structure as part of the field, describes its elevations, or gives permission to infer design from nearby structures.

The [KartaView query](https://api.kartaview.org/2.0/photo/?lat=23.8354213&lng=90.3682172&radius=250) and [Commons geosearch](https://commons.wikimedia.org/w/api.php?action=query&format=json&list=geosearch&gscoord=23.8354213%7C90.3682172&gsradius=250&gsnamespace=6&gslimit=10) returned no geotagged records within 250 m. The [Panoramax bounding-box query](https://api.panoramax.xyz/api/search?bbox=90.367,23.835,90.370,23.8365&limit=5) also returned no features. The [OpenAerialMap catalog](https://api.openaerialmap.org/meta?bbox=90.367,23.835,90.370,23.8365&limit=5) returned the 0.30 m Maxar mosaic acquired in August 2019, with item rights listed as CC BY-NC 4.0. Historical overhead imagery is not current frontage evidence and was not used to derive any asset. The [2026 public neighborhood drive](https://www.youtube.com/watch?v=fGdXIZZp7b0) does not identify this building or pin a usable frame by location in its public metadata. These searches do not prove that no photo exists.

A second lead illustrates why proximity is insufficient: a [dated CC BY-SA roadside photo in Birulia](https://commons.wikimedia.org/wiki/File:An_beautiful_White_House.jpg) is about 245 m from `w587809874` in `[-16,1]), but its published camera heading is 229.829°. The target is at a bearing of 32.052°, 162.223° away from that heading. It is not a match for the depicted frontage.

**Disposition:** no source-specific 3D candidate and no renderer or ledger change. To resolve Road 5, use a dated public-facing photograph or an authorized as-built elevation that shows the exact frontage and two visibly co-located controls, such as the correct Road 5 segment and the Road 04/park-side street layout. Do not infer use, design or address from the field or an unrelated image.

Run `node tests/mirpur-road5-evidence.mjs` on the V13/V14 source snapshot to reproduce the Road 5 geometry, untouched façade state, and heading rejection.
