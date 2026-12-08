# Uttara University permanent campus

Open `site/uu-study/` on a static HTTP server. Press View A or B, or drag; neither button changes geometry. The name is behind **Reveal identity**. The studies are two views of the same entry court, not evidence for the rear façade.

**Registration.** [University contact page](https://uttarauniversity.edu.bd/contact-us/) gives 77 Beribadh Road, Turag. [The mapped permanent building](https://www.openstreetmap.org/way/1457692472) is near 23.883931, 90.361360. The 17 source footprint points, stable OSM ID and exact label are checked together, including cyclic start and reversed winding. The former Sector 6 building and annex are excluded. A changed polygon requires revisiting the fit. The documented registration in `toMapPoint` converts local horizontal X,Z to project easting,northing. A projecting entrance canopy and approach are modeled, not surveyed vertices in the OSM ring.

**Photographic scope.** [University front elevation](https://www.uttara.ac.bd/wp-content/uploads/2026/11/uu-campus.jpeg) and [oblique view with right stairwell](https://www.uttara.ac.bd/wp-content/uploads/2026/07/campus-scaled.webp) support a recessed court, an unequal two-/three-strip pair of blue-glazed ivory wings, a two-tier glazed link, slim columns below a projecting coffered canopy, broad stairs, and a mostly blank cheek with a vertical window stack and two differently curved recessed windows. A closer view shows that the steps continue behind the front columns. The model now includes two connected flights and side guards, the full solid canopies with recesses in their undersides, projecting fins and a single entry inside the open dark court. The dark header is modeled without any lettering. The brighter front is also more saturated than the oblique photo; exact paint/glass color cannot be established from either. No image pixels were copied, baked or projected; only the repository's three PixPal maps are sampled.

The southwest-facing court is a fit to the re-entrant corner of the mapped plan, not a surveyed photo pose. The mesh preserves the outer mapped extents, with a recessed central backup wall for open entrance floors. The illustrative height (26.4 m), tread count, grids, material hues, back wall and roof are unmeasured. The university describes a ten-storey building; OSM tags eleven levels. The six visible bands on the pictured wing are a façade rhythm, not an assertion about total floors. The rear remains intentionally plain. No scene props, roof tanks, ornament from other universities, people or user photography are used to suggest recognition.

```
node tests/uu-study.mjs
python3 tests/uu-native.py /tmp/uu-blind
```

The second command compiles the actual study shaders on native EGL/GLES2, loads the three original texture PNGs with nearest sampling, renders the JavaScript mesh and camera at 2×, verifies unclipped nonempty frames and reproducibility, and writes two unlabeled PNGs. Requires Node, Mesa EGL/GLES2, NumPy and Pillow. These are evidence of rendering, not a test of recognition by Dhaka residents.

For engine import, run `node tools/export-zamzam-glb.mjs dist/uttara-university.glb university`. The six modular meshes use nominal dimensions; the footprint ID in metadata is a reference, not an automatic placement.

Independent review: one reviewer recognized the building before searching this packet because they already knew its façade from an earlier photo comparison. Another initially abstained; after the geometry revision, they identified the campus by the university newsletter's named elevation. A fresh reviewer also abstained unaided and matched both revised views to the September 2024 façade photograph. The open level, stair landings and side apertures remain approximations. The model is offered as a study from the exact map entry, not silently substituted for the building's footprint extrusion.
