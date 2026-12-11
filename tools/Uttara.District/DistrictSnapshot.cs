using System.Security.Cryptography;
using System.Text.Json;

record SnapshotFloor(string Handle, int LotId, int Level, int VariantId);
record SnapshotBuilding(string Id, string[] Faces, string Classification, JsonElement Source, SnapshotFloor[]? Generated);
record Snapshot(string Frame, string WorldSha256, double[][] Outline, Face[] Faces, SnapshotBuilding[] Buildings, int Retained, int Fitted, int Floors, DistrictContext Context);

static class DistrictSnapshot
{
    const string WorldSha = "4a8905eb73d510743220a513326040977dbab321e04bd6e67b61910bc7154cdc";
    const string PlanSha = "ddab89e656157b5fd821694d4cc3c0d819e3f01193070984c6b9edf9fbccfadc";

    public static District Normalize(District d)
    {
        if (d.Faces is null || d.Masks is null || d.Cells is null ||
            d.Faces.Any(f => f is null) || d.Masks.Any(m => m is null) || d.Cells.Any(c => c is null))
            throw new InvalidDataException("Invalid fitted adapter");
        return d with
        {
            Outline = NormalizeRing(d.Outline),
            Bounds = d.Bounds?.Select(NormalizePoint).ToArray(),
            Faces = d.Faces.Select(f => f with { Boundary = NormalizeRing(f.Boundary) }).ToArray(),
            Masks = d.Masks.Select(m => m with { Points = NormalizeRing(m.Points) ?? throw new InvalidDataException("Missing mask") }).ToArray(),
            Cells = d.Cells.Select(c => c with { Points = NormalizeRing(c.Points) ?? throw new InvalidDataException("Missing lot") }).ToArray()
        };
    }

    public static JsonDocument Open(District d, string worldPath)
    {
        var seal = PlanSeal(d);
        if (seal != PlanSha)
            throw new InvalidDataException("Pinned canonical fitted adapter geometry or associations changed; seal " + seal);
        var world = File.ReadAllBytes(worldPath);
        CheckHash(world, WorldSha, "raw atlas");
        return JsonDocument.Parse(world);
    }

    public static Snapshot Build(JsonElement world, District district, List<Cell> cells, SnapshotFloor[] floors)
    {
        if (district.Bounds is not { Length: 4 } b || district.Outline is not { Length: >= 3 } outline
            || district.Faces.Length != 38 || district.WorldSha256 != WorldSha) throw new InvalidDataException("Invalid pinned road frame");
        var crop = new Box(b[0], b[1], b[2], b[3]);
        var faces = district.Faces.OrderBy(f => f.Id, StringComparer.Ordinal).Select(f =>
        {
            var ring = f.Boundary ?? throw new InvalidDataException("Missing road face");
            return (f.Id, Ring: ring, Box: Box.Of(ring));
        }).ToArray();
        var expected = cells.Where(c => c.Building is not null).ToDictionary(c => c.Handle, StringComparer.Ordinal);
        var fitted = new Dictionary<string,List<SnapshotFloor>>(StringComparer.Ordinal);
        var unique = new HashSet<(string,int)>();
        foreach (var f in floors)
        {
            if (!expected.TryGetValue(f.Handle, out var cell) || f.Level < 0 || f.Level >= cell.Levels || f.LotId <= 0
                || f.VariantId <= 0 || !unique.Add((f.Handle, f.Level)))
                throw new InvalidDataException("Unexpected generated floor");
            if (!fitted.TryGetValue(cell.Building!, out var building)) fitted.Add(cell.Building!, building = []);
            building.Add(f);
        }
        if (unique.Count != expected.Values.Sum(c => c.Levels))
            throw new InvalidDataException("Lost a generated floor: refuse incomplete district output");
        var output = new List<SnapshotBuilding>();
        foreach (var building in world.GetProperty("buildings").EnumerateArray())
        {
            var points = building.GetProperty("pts");
            var box = Bounds(points);
            if (!crop.Near(box, 0)) continue;
            var shell = ReadRing(points);
            var holes = building.TryGetProperty("holes", out var h) ? h.EnumerateArray().Select(ReadRing).ToArray() : [];
            var matches = faces.Where(f => box.Near(f.Box,0) && Intersects(f.Ring,shell,holes)).ToArray();
            if (matches.Length == 0) continue;
            var inside = matches.Length == 1 && shell.All(p => Side(matches[0].Ring,p) >= 0) &&
                !Edges(shell).Any(e => Edges(matches[0].Ring).Any(f => Crosses(e,f)));
            var id = building.GetProperty("id").GetString()!;
            var generated = fitted.GetValueOrDefault(id)?.OrderBy(f => f.Handle,StringComparer.Ordinal).ThenBy(f => f.Level).ToArray();
            output.Add(new SnapshotBuilding(id, matches.Select(f => f.Id).ToArray(),
                inside ? "inside-one-face" : "crosses-face-boundary", building, generated));
        }
        if (output.Count != 640 || output.Select(row => row.Id).Distinct(StringComparer.Ordinal).Count() != output.Count
            || output.Count(row => row.Generated is not null) != fitted.Count)
            throw new InvalidDataException("Raw footprint census or fitted IDs do not match the pinned road frame");
        return new Snapshot(district.Frame,WorldSha,outline,district.Faces,output.OrderBy(row => row.Id,StringComparer.Ordinal).ToArray(),
            output.Count-fitted.Count,fitted.Count,unique.Count,DistrictContext.Build(world,outline));
    }

    public static bool StrictlyInside(double[][] face, double[][] ring) =>
        ring.All(p => Side(face, p) > 0) && !Edges(ring).Any(e => Edges(face).Any(f =>
            Crosses(e, f) || OnSegment(e.A,e.B,f.A)));

    public static void CheckDesignFootprints(JsonElement world, List<(string Handle, double[][] Ring, Box Box)> designs)
    {
        var extent = new Box(designs.Min(s => s.Box.X), designs.Min(s => s.Box.Z), designs.Max(s => s.Box.U), designs.Max(s => s.Box.V));
        foreach (var building in world.GetProperty("buildings").EnumerateArray())
        {
            var points = building.GetProperty("pts");
            var bounds = Bounds(points);
            if (!extent.Near(bounds, 0)) continue;
            double[][]? shell = null;
            double[][][]? holes = null;
            foreach (var (handle, ring, box) in designs)
            {
                if (!bounds.Near(box, 0)) continue;
                shell ??= ReadRing(points);
                holes ??= building.TryGetProperty("holes", out var h) ? h.EnumerateArray().Select(ReadRing).ToArray() : [];
                if (DesignOverlaps(ring, shell, holes))
                    throw new InvalidDataException($"Designer lot {handle} overlaps mapped building {building.GetProperty("id").GetString()}");
            }
        }
    }

    static bool DesignOverlaps(double[][] quad, double[][] shell, double[][][] holes)
    {
        var center = new[] {quad.Average(p => p[0]), quad.Average(p => p[1])};
        if (Side(shell, center) > 0 && holes.All(h => Side(h, center) < 0)) return true;
        return Edges(shell).Any(e => Enters(e.A, e.B)) || holes.Any(h => Edges(h).Any(e => Enters(e.A, e.B)));

        bool Enters(double[] start, double[] end)
        {
            decimal lo = 0, hi = 1;
            foreach (var (a,b) in Edges(quad))
            {
                decimal dx = (decimal)b[0] - (decimal)a[0], dz = (decimal)b[1] - (decimal)a[1];
                decimal Left(double[] p) => dx * ((decimal)p[1] - (decimal)a[1]) - dz * ((decimal)p[0] - (decimal)a[0]);
                decimal u = Left(start), v = Left(end);
                if (u <= 0 && v <= 0) return false;
                if (u <= 0) lo = Math.Max(lo, u / (u - v));
                if (v <= 0) hi = Math.Min(hi, u / (u - v));
                if (lo >= hi) return false;
            }
            return true;
        }
    }

    static long Microns(double x) => checked((long)Math.Round(x*1_000_000d, MidpointRounding.AwayFromZero));
    static double NormalizePoint(double x) => Microns(x)/1_000_000d;
    static double[][]? NormalizeRing(double[][]? r) =>
        r?.Select(p => (p ?? throw new InvalidDataException("Missing point")).Select(NormalizePoint).ToArray()).ToArray();
    static long[][]? SealRing(double[][]? r) => r?.Select(p => (p ?? throw new InvalidDataException("Missing point")).Select(Microns).ToArray()).ToArray();
    static string PlanSeal(District d)
    {
        var seal = new
        {
            d.Version, d.Frame, d.WorldSha256, Outline = SealRing(d.Outline), Bounds = d.Bounds?.Select(Microns),
            Faces = d.Faces.Select(f => new { f.Id, f.Wet, Boundary = SealRing(f.Boundary) }),
            Masks = d.Masks.Select(m => new { m.Id, m.Kind, Points = SealRing(m.Points) }),
            Cells = d.Cells.Select(c => new { c.Handle, c.Face, c.Corners, Points = SealRing(c.Points),
                c.Blocked, c.Building, c.Levels, c.Swatch })
        };
        return Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(seal))).ToLowerInvariant();
    }

    static void CheckHash(byte[] bytes, string expected, string label)
    {
        if (!Convert.ToHexString(SHA256.HashData(bytes)).Equals(expected,StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("Pinned " + label + " bytes changed; review and re-pin the full snapshot");
    }

    static Box Bounds(JsonElement ring)
    {
        var points = ring.EnumerateArray();
        if (!points.MoveNext()) throw new InvalidOperationException("Sequence contains no elements");
        var x = points.Current[0].GetDouble();
        var z = points.Current[1].GetDouble();
        var minX = x; var maxX = x; var minZ = z; var maxZ = z;
        while (points.MoveNext())
        {
            x = points.Current[0].GetDouble();
            z = points.Current[1].GetDouble();
            minX = Math.Min(minX, x); maxX = Math.Max(maxX, x);
            minZ = Math.Min(minZ, z); maxZ = Math.Max(maxZ, z);
        }
        return new Box(minX, minZ, maxX, maxZ);
    }

    static double[][] ReadRing(JsonElement r) => r.EnumerateArray().Select(p => new[] {p[0].GetDouble(),p[1].GetDouble()}).ToArray();
    static IEnumerable<(double[] A,double[] B)> Edges(double[][] r) => r.Select((p,i) => (p,r[(i+1)%r.Length]));
    static int Turn(double[] a,double[] b,double[] p)
    {
        var d = (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
        return Math.Abs(d) <= 1e-9 ? 0 : Math.Sign(d);
    }
    static bool Crosses((double[] A,double[] B) e,(double[] A,double[] B) f) =>
        Turn(e.A,e.B,f.A)*Turn(e.A,e.B,f.B)<0 && Turn(f.A,f.B,e.A)*Turn(f.A,f.B,e.B)<0;
    static bool OnSegment(double[] a, double[] b, double[] p) =>
        Turn(a,b,p)==0 && p[0]>=Math.Min(a[0],b[0]) && p[0]<=Math.Max(a[0],b[0])
        && p[1]>=Math.Min(a[1],b[1]) && p[1]<=Math.Max(a[1],b[1]);
    static int Side(double[][] r, double[] p)
    {
        var inside = false;
        foreach (var (a,b) in Edges(r))
        {
            if (OnSegment(a,b,p)) return 0;
            if ((a[1]>p[1])!=(b[1]>p[1]) && p[0]<a[0]+(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])) inside = !inside;
        }
        return inside ? 1 : -1;
    }
    static IEnumerable<double[]> Samples(double[][] r) =>
        r.Concat(Edges(r).Select(e => new[] {(e.A[0]+e.B[0])*.5,(e.A[1]+e.B[1])*.5}));
    static double Area2(double[][] r) => Edges(r).Sum(e => e.A[0]*e.B[1]-e.B[0]*e.A[1]);
    static bool CollinearInterior((double[] A,double[] B) e,(double[] A,double[] B) f,double side)
    {
        if (Turn(e.A,e.B,f.A)!=0 || Turn(e.A,e.B,f.B)!=0) return false;
        var axis = Math.Abs(e.A[0]-e.B[0])>=Math.Abs(e.A[1]-e.B[1]) ? 0 : 1;
        if ((e.B[axis]-e.A[axis])*(f.B[axis]-f.A[axis])*side <= 0) return false;
        return Math.Min(Math.Max(e.A[axis],e.B[axis]),Math.Max(f.A[axis],f.B[axis])) >
            Math.Max(Math.Min(e.A[axis],e.B[axis]),Math.Min(f.A[axis],f.B[axis]));
    }
    static bool Intersects(double[][] face, double[][] shell, double[][][] holes)
    {
        if (Samples(shell).Any(p => Side(face,p)>0) || Samples(face).Any(p => Side(shell,p)>0 && holes.All(h => Side(h,p)<0)))
            return true;
        var inside = Area2(face);
        return BoundaryMeets(face,shell,inside*Area2(shell)) ||
            holes.Any(h => BoundaryMeets(face,h,-inside*Area2(h)));
    }
    static bool BoundaryMeets(double[][] a, double[][] b, double inward) =>
        Edges(a).Any(e => Edges(b).Any(f => Crosses(e,f) || CollinearInterior(e,f,inward)));
}
