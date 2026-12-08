# Two west exterior masonry estimates

These are modeled material recesses in two anonymous OSM building shells, not identified buildings or verified reproductions. The two west walls are lateral to the nearest mapped paved road, and the recessed spots do not assert a door, window, shop, public path, address, or actual measured appearance. All mapped geometry, roof/height data, utility data, and textures are untouched.

| Cell | Mapped shell | Street side excluded | Outer band to drawn road / nearest drawing of building |
| --- | --- | --- | ---: |
| `[-5,-3]` | `w988163008` | Its south corridor to nominal road `w501601060:4923642147:4923642153` crosses mapped `w988163007`. | 18.794 m / 2.770 m |
| `[-5,1]` | `w1127331071` | Its south midpoint lies 0.158 m inside the 5.50 m class-estimated surface of road `w1116249839:9981992727:13147334984`; the OSM centerline itself is 2.592 m away. | 8.335 m / 8.773 m |

The west patch uses the original edge 0 and the unchanged small-wall rule. The full 1.54 m sampling band to 2 m outside the original wall is clear of drawn roads, buildings and water, backed independently by projecting production triangles onto it. All changed vertices are at or inside the mapped footprint; the back is 0.12 m inward. One recess per building, zero openings, +16 triangles and +32 vertices per building. Added obstruction controls demonstrate that a 4 cm mapped sliver or buffered road still rejects a pin. A known rejected side is not made usable by this change.

Run `node tests/exterior-008-071.mjs` or pass the frozen pre-change and regenerated single-change ledger JSON files to compare all 1,008 rows. Only these two cells advance (respectively 17/17 and 20/20 footprints with modeled façades); independently verified likeness remains blocked. In 640×400 native EGL captures using `tests/exterior-008-071-scenes.json`, each changed block submitted 16 more triangles at identical cameras and draw-call counts. The w1127331071 view produced 289 changed street pixels and 12 changed elevated pixels. The first w988163008 pair was occluded. The additional `w988163008-west-side` native orbit shows 16 changed pixels (bounding box x=317–322, y=209–211), same pose and draw count. Its public street camera remains occluded; no public visibility or access is claimed. The painted masonry is a regional style estimate, not a new surveyed frontage.
