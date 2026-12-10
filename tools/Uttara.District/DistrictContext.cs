using System.Text.Json;

record ContextFeature(string Id, JsonElement Source);
record ContextReference(JsonElement Origin, JsonElement MetersPerDegree, string Source, string SourceTimestamp,
    string Projection, string Elevation, string Attribution, string License, string LicenseUrl, string CopyrightUrl);
record DistrictContext(ContextReference Reference, ContextFeature[] Roads, ContextFeature[] Water,
    ContextFeature[] Waterways, ContextFeature[] Green)
{
    public static DistrictContext Build(JsonElement world, double[][] outline)
    {
        var area = new ContextArea(outline.Select(p => new ContextPoint(Microns(p[0]),Microns(p[1]))).ToArray());
        var meta = world.GetProperty("metadata");
        string Fact(string key) => meta.GetProperty(key).GetString()!;
        var reference = new ContextReference(world.GetProperty("origin"),world.GetProperty("metersPerDegree"),
            Fact("source"),Fact("sourceTimestamp"),Fact("projection"),Fact("elevation"),Fact("attribution"),
            Fact("license"),Fact("licenseUrl"),Fact("copyrightUrl"));
        return new DistrictContext(reference, Read("roads",false), Read("water",true),
            Read("waterways",false), Read("green",true));

        ContextFeature[] Read(string key, bool polygon) => world.GetProperty(key).EnumerateArray()
            .Where(row => area.Intersects(row,polygon)).Select(row => new ContextFeature(row.GetProperty("id").GetString()!,row))
            .OrderBy(row => row.Id,StringComparer.Ordinal).ToArray();
    }

    static long Microns(double value) => checked((long)Math.Round(value*1_000_000d,MidpointRounding.AwayFromZero));
}

readonly record struct ContextPoint(long X, long Z);

sealed class ContextArea(ContextPoint[] outline)
{
    readonly long minX = outline.Min(p => p.X), maxX = outline.Max(p => p.X);
    readonly long minZ = outline.Min(p => p.Z), maxZ = outline.Max(p => p.Z);

    public bool Intersects(JsonElement feature, bool polygon)
    {
        var points = Path(feature.GetProperty("pts"));
        if (points.All(p => p.X < minX) || points.All(p => p.X > maxX) ||
            points.All(p => p.Z < minZ) || points.All(p => p.Z > maxZ)) return false;
        if (Touches(points,polygon)) return true;
        if (!polygon) return false;

        var holes = feature.TryGetProperty("holes",out var h) ? h.EnumerateArray().Select(Path).ToArray() : [];
        if (holes.Any(hole => Touches(hole,true))) return true;
        return Side(points,outline[0]) > 0 && holes.All(hole => Side(hole,outline[0]) < 0);
    }

    static ContextPoint[] Path(JsonElement row) => row.EnumerateArray().Select(p =>
        new ContextPoint(checked((long)(p[0].GetDecimal()*1_000_000m)),checked((long)(p[1].GetDecimal()*1_000_000m)))).ToArray();

    bool Touches(ContextPoint[] points, bool closed)
    {
        if (points.Any(p => Side(outline,p) >= 0)) return true;
        for (var i=closed?0:1; i<points.Length; i++)
        {
            var a=points[i==0?points.Length-1:i-1]; var b=points[i];
            for (int j=0, k=outline.Length-1; j<outline.Length; k=j++)
                if (Meets(a,b,outline[k],outline[j])) return true;
        }
        return false;
    }

    static int Side(ContextPoint[] ring, ContextPoint p)
    {
        var inside=false;
        for (int i=0, j=ring.Length-1; i<ring.Length; j=i++)
        {
            var a=ring[j]; var b=ring[i]; var side=Turn(a,b,p);
            if (side==0 && On(a,b,p)) return 0;
            if ((a.Z>p.Z)!=(b.Z>p.Z) && (b.Z>a.Z ? side>0 : side<0)) inside=!inside;
        }
        return inside?1:-1;
    }

    static bool Meets(ContextPoint a, ContextPoint b, ContextPoint c, ContextPoint d)
    {
        int abc=Turn(a,b,c), abd=Turn(a,b,d), cda=Turn(c,d,a), cdb=Turn(c,d,b);
        return abc*abd<0 && cda*cdb<0 || abc==0 && On(a,b,c) || abd==0 && On(a,b,d)
            || cda==0 && On(c,d,a) || cdb==0 && On(c,d,b);
    }

    static int Turn(ContextPoint a, ContextPoint b, ContextPoint p) =>
        ((Int128)(b.X-a.X)*(p.Z-a.Z)-(Int128)(b.Z-a.Z)*(p.X-a.X)).CompareTo(Int128.Zero);

    static bool On(ContextPoint a, ContextPoint b, ContextPoint p) =>
        p.X>=Math.Min(a.X,b.X) && p.X<=Math.Max(a.X,b.X) && p.Z>=Math.Min(a.Z,b.Z) && p.Z<=Math.Max(a.Z,b.Z);
}
