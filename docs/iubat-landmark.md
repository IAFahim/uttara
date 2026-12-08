# IUBAT academic building · reference model

The model matches the named OpenStreetMap footprint `w490287434`, not a nearby campus building. The exact shape, identity, and outline are prerequisites before the mesh loads. Its height is a visual estimate derived from façade bands. The historical OpenStreetMap six-storey tag remains in the map data and is shown as such.

The [university's aerial image](https://iubat.edu/wp-content/uploads/2023/10/figure9.jpg) and [alumni aerial](https://alumni.iubat.ac.bd/assets/img/about-iubat.jpg) distinguish the asymmetrical wings, deep offset entrance, orange diagonal wall, and rooftop solar groups. No reference photos are bundled. Behind the photographed fronts the model remains plain instead of inventing another façade.

Two reviewers independently identified the main academic building from two unlabeled views after photo comparison; neither named it before research. Their shared feedback on orange-and-ivory contrast and simplified roof arrays produced the current four visible fields. The model does not claim surveyed roof or building height, exact solar panel counts, or a complete campus scene.

`node tools/check-iubat-study.mjs` verifies exact footprint matching, unchanged source data, roof containment, positions, and stable geometry. Native paired scenes are available through `tests/renderer-capture.py --scene study-campus-front` and `--scene study-campus-oblique`.
