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

double[][] shell = [[-2,-2],[6,-2],[6,6],[-2,6]], quad = [[0,0],[4,0],[4,4],[0,4]];
double[][] pocket = [[-1,-1],[5,-1],[5,5],[3.5,5],[3.5,4],[3,3],[2.5,4],[2.5,5],[-1,5]];
foreach (var hole in new[] { pocket, pocket.Reverse().ToArray() })
{
    CheckDesign(quad, hole, true);
    CheckDesign(quad.Select(p => new[]{p[0],p[1]-.1}).ToArray(), hole, true);
    CheckDesign(quad.Select(p => new[]{p[0],p[1]+.1}).ToArray(), hole, true);
}
CheckDesign(quad, pocket.Select(p => p[0]==3 ? new[]{3d,0d} : p).ToArray(), true);
CheckDesign(quad, [[-1,-1],[5,-1],[5,5],[-1,5]], false);
CheckDesign(quad, [[-1,-1],[4,-1],[4,5],[-1,5]], false);
CheckDesign(quad, [[-1,-1],[5,-1],[5,5],[3,4],[-1,5]], false);
CheckDesign(quad, [[1,1],[3,1],[3,3],[1,3]], true);
Console.WriteLine("Designer courtyard: aligned positive-area notch rejected; courtyard and shared-wall contact allowed");

void CheckDesign(double[][] ring, double[][] hole, bool collision)
{
    var world = JsonSerializer.SerializeToElement(new { buildings = new[] { new { id="fixture", pts=shell, holes=new[] {hole} } } });
    try { DistrictSnapshot.CheckDesignFootprints(world, [("annex",ring,Box.Of(ring))]); }
    catch (InvalidDataException e) when (collision && e.Message == "Designer lot annex overlaps mapped building fixture") { return; }
    if (collision) throw new InvalidOperationException("Missed positive-area designer lot overlap");
}

static void Expect(ContextFeature[] rows, params string[] ids)
{
    if (!rows.Select(row => row.Id).SequenceEqual(ids))
        throw new InvalidOperationException("Context selection mismatch: got " + string.Join(", ", rows.Select(row => row.Id)));
}
