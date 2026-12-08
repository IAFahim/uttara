# Building heights and rooftop evidence

A mapped footprint tells us where an outline exists, not what is on the roof. `heightSource: "height"` denotes a source OSM height tag accepted for visualization, not a surveyed height. For a height tag accompanied by a usable level count of at least two, the compiler accepts a broad inclusive 1.8–8.0 metres per level plausibility band. At most this detects contradictions between two source tags. It is not a construction code or a validation of building condition. Only contradictory pairs get a `heightReview` with the original tag text, parsed metres, level count, and reason. Those three records render at the same 3.1 m/level display scale used for other level-only estimates. Unpaired height tags and single-level structures are not filtered by this rule. Neither raw tags nor source geometry are overwritten.

| OSM way | Raw supplied tags | Visual fallback |
| --- | --- | --- |
| [350986462](https://www.openstreetmap.org/way/350986462) | 6 m / 5 levels | 15.5 m display estimate |
| [444145118](https://www.openstreetmap.org/way/444145118) | 260 m / 8 levels | 24.8 m display estimate; no assumption about whether the 260 was intended as feet, a decimal, or another value |
| [499025854](https://www.openstreetmap.org/way/499025854) | 5 m / 5 levels | 15.5 m display estimate |

## Named reference checks

- **Grand ZamZam Tower, Sonargaon Janapath, Sector 13.** [The executive director's venue profile](https://rafyhossain.com/ventures/zamzam-tower) describes the ground floor plus numbered Levels 1–13, three basement levels, and an open-air rooftop. The headline 17-floor count incorporates the basements, so it is not 17 visible storeys. The [National Board of Revenue's retail record](https://nbr.gov.bd/frontend_controllers/efd_controller/index/uploads/news-media/IMG_20221005_0001.pdf) corroborates plots 23 and 25 on that street. The local source supplies a POI, not an authenticated footprint tied to those plots. A nearby polygon is not enough to place a building-specific roof.
- **BGMEA Complex, Avenue 06, Block H-1, Sector 17.** [BGMEA's published address](https://www.bgmea.com.bd/circular/1754), [2020 report](https://download.bgmea.com.bd/BGMEA%20Sustainability%20Report%202020.pdf#page=25), and [building statement](https://www.bgmea.com.bd/page/BGMEA_Complex_wins_ESSAB_Safety_Excellence_Award_2024_for_fire_safety_standards) support the identity, 13-storey description, and existence of a rooftop pool. These facts are for the specifically named OSM footprint [875683199](https://www.openstreetmap.org/way/875683199), not adjoining buildings. Pool position, dimensions, and surveyed height were not established.
- **RAJUK apartments, Sector 18.** [RAJUK publishes block-specific plans](https://rajuk.gov.bd/pages/static-pages/6922de63933eb65569e1a4fe) and [describes status by cohort](https://rajuk.gov.bd/pages/projects/6922d97adbfbab28ce04d069). Plans are not proof of every current footprint or evidence for other Uttara blocks. Match actual building numbers before placing any rooftop form.

Photo references guide artistic decisions only; they are not imported as textures. Other roofs remain explicitly unmeasured. The regional archive preserves an explicit tag allowlist without rooftop descriptors; this is not a claim that no such tags exist in upstream OSM.
