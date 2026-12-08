# Flyover structure and evidence

OpenStreetMap determines which roads are marked as bridges and where their mapped centerlines, widths and shared nodes run. Bridge structure is a separate generated mesh under and along those centerlines. The project uses the existing schematic grade profile (including its ramp joins), not a fabricated route-specific height survey. Plain positive-layer roads without a bridge tag do not get new structure.

The Dhaka Elevated Expressway's [project railway traffic plan](https://www.biffl.org.bd/uploads/images/project/Railway-Traffic-Management-Plan_FDEE-min.pdf#page=6) documents precast I girders on concrete piers or portal frames. Its in-bounds carriageways receive a simplified version of that construction type. [BSS's inauguration account](https://www.bssnews.net/news-flash/111418) identifies the Kalshi project; only the part present in this extract is modeled, with generic viaduct forms rather than a claim about its as-built cross-section. Unnamed bridge objects have a deck, not conjectured supports. No photos, drawings, or extra textures are included.

Illustrative support sites on those two named routes are screened against mapped buildings, water polygons and waterway lines, surface access/road ribbons and modeled lower road grades. A rejected site is omitted. This check cannot certify physical clearance, dimensions, foundations, or unmapped obstacles. No surveyed pier positions, barrier specifications or known engineering capacity are presented.

Run from the repository root:
```
node tests/renderer-flyover.mjs site/data/world.json
python tests/renderer-capture.py /tmp/flyover-native --scenes-json tests/flyover-scenes.json
```

The CLI uses native software GL and actual scene draw calls. It captures the Kalshi east/west/ground-level witnesses plus the Airport Expressway, with the same pose when fed a comparable V3 or V4 checkout using `--site`. Camera captures are review evidence, not street imagery.
