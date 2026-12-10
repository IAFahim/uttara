using System.Text.Json;

double[][] outline = [[0,0],[8,0],[8,3],[3,3],[3,8],[0,8]];
using var fixture = JsonDocument.Parse("""
{
  "origin":{"lat":23,"lon":90},"metersPerDegree":{"lat":110000,"lon":100000},
  "metadata":{"source":"fixture","sourceTimestamp":"fixture","projection":"fixture","elevation":"fixture","attribution":"fixture","license":"fixture","licenseUrl":"fixture","copyrightUrl":"fixture"},
  "roads":[
    {"id":"touch","pts":[[8,3],[9,4]]},
    {"id":"bbox-only","pts":[[4,4],[7,7]]},
    {"id":"cross","pts":[[-1,1],[9,1]],"bridge":true,"layer":1},
    {"id":"not-closed","pts":[[-1,6],[-1,9],[9,9],[9,1]]},
    {"id":"overlap","pts":[[8,1],[8,2]]}
  ],
  "water":[
    {"id":"district-in-hole","pts":[[-4,-4],[12,-4],[12,12],[-4,12]],"holes":[[[-2,-2],[10,-2],[10,10],[-2,10]]]},
    {"id":"district-touches-hole","pts":[[-4,-4],[12,-4],[12,12],[-4,12]],"holes":[[[-2,-2],[8,-2],[8,8],[-2,8]]]},
    {"id":"contains-district","pts":[[-4,-4],[12,-4],[12,12],[-4,12]],"holes":[[[9,9],[10,9],[10,10],[9,10]]]},
    {"id":"cross","pts":[[-1,1],[9,1],[9,2],[-1,2]]},
    {"id":"outside-tangent","pts":[[8,3],[9,4],[8,4]]}
  ],
  "waterways":[{"id":"within","pts":[[1,1],[1,2]]}],
  "green":[{"id":"within","pts":[[1,1],[2,1],[2,2],[1,2]]},{"id":"bbox-only","pts":[[4,4],[5,4],[5,5],[4,5]]}]
}
""");
var result = DistrictContext.Build(fixture.RootElement, outline);
Expect(result.Roads, "cross", "overlap", "touch");
Expect(result.Water, "contains-district", "cross", "district-touches-hole", "outside-tangent");
Expect(result.Waterways, "within");
Expect(result.Green, "within");
if (!result.Roads[0].Source.GetProperty("bridge").GetBoolean() ||
    result.Roads[0].Source.GetProperty("layer").GetInt32() != 1 ||
    result.Water[2].Source.GetProperty("holes").GetArrayLength() != 1)
    throw new InvalidOperationException("Source geometry or bridge metadata changed");
Console.WriteLine("Context geometry: crossings, point and edge contacts, holes, line not closed, concave bbox exclusion");

static void Expect(ContextFeature[] rows, params string[] ids)
{
    if (!rows.Select(row => row.Id).SequenceEqual(ids))
        throw new InvalidOperationException("Context selection mismatch: got " + string.Join(", ", rows.Select(row => row.Id)));
}
