# Road 15 headless fixture

Three deterministic game quads derived from the shipped Sector 3 road frame, plus one synthetic exclusion probe inside the mapped Road 15 asphalt corridor. The quads are game subdivisions, not surveyed parcels or building footprints. Their centimetres are integer storage precision, not geospatial accuracy. `road15.provenance.json` records source IDs, projection, conversion and attribution. `road15.solve.input.json` uses an example palette, not surveyed building types.

The source map data is © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). No image, texture, Quad WFC code, or renderer is included.

From repository root with the .NET 10 SDK:

```sh
dotnet build tools/Uttara.Cli -c Release
dotnet tools/Uttara.Cli/bin/Release/net10.0/Uttara.Cli.dll replay tests/fixtures/uttara-blocks/road15.replay.json
dotnet tools/Uttara.Cli/bin/Release/net10.0/Uttara.Cli.dll solve tests/fixtures/uttara-blocks/road15.solve.input.json
```

Replay exercises grow, stack, exclusion, supported and unsupported removal, and exact history. Solve assigns compatible variants to that final occupancy and does not generate a full city or change the occupied cells.
