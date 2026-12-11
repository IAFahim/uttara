using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Uttara.Blocks;

var json = new JsonSerializerOptions(JsonSerializerDefaults.Web);
var overlayMode = args.Length >= 4 && args[^3] == "--design-overlay";
var snapshotMode = !overlayMode && args.Length >= 3 && args[^2] == "--world";
var inputCount = args.Length - (overlayMode ? 3 : snapshotMode ? 2 : 0);
if (inputCount is < 1 or > 2)
{ Console.Error.WriteLine("Usage: Uttara.District <source.json> [previous-registry.json] [--world <pinned-world.json> | --design-overlay <lots.json> <pinned-world.json>]"); return 2; }
try
{
    var d = JsonSerializer.Deserialize<District>(File.ReadAllBytes(args[0]), json) ?? throw new InvalidDataException("No district");
    if (snapshotMode || overlayMode) d = DistrictSnapshot.Normalize(d);
    using var rawWorld = snapshotMode || overlayMode ? DistrictSnapshot.Open(d, args[^1]) : null;
    var registry = inputCount == 2 ? JsonSerializer.Deserialize<Registry>(File.ReadAllBytes(args[1]), json) : new Registry(1, d.Frame, [], []);
    if (d.Version != 1 || registry is null || registry.Version != 1 || registry.Frame != d.Frame) throw new InvalidDataException("Incompatible frame or registry");
    var designs = overlayMode ? DesignerLot.Read(args[^2]) : [];
    var cells = d.Cells.OrderBy(c => c.Handle, StringComparer.Ordinal).Concat(designs.OrderBy(c => c.Handle, StringComparer.Ordinal)).ToArray();
    var designRings = new List<(string Handle, double[][] Ring, Box Box)>();
    var seen = new HashSet<string>(StringComparer.Ordinal);
    var faces = d.Faces.ToDictionary(f => f.Id, _ => new Counts(), StringComparer.Ordinal);
    var lotKeys = new IdLedger(registry.Lots); var vertexKeys = new IdLedger(registry.Vertices);
    var vs = new Dictionary<int, Vertex>(); var lots = new List<Lot>(); var seed = new List<Block>();
    var masks = d.Masks.Select(m => (m, box: Box.Of(m.Points))).ToArray();
    var admitted = new List<Cell>(); var excluded = new SortedDictionary<string, int>(StringComparer.Ordinal);
    for (int index = 0; index < cells.Length; index++)
    {
        var c = cells[index];
        bool design = index >= d.Cells.Length;
        if (string.IsNullOrEmpty(c.Handle) || !seen.Add(c.Handle) || !faces.TryGetValue(c.Face, out var count)
            || !c.Handle.StartsWith(c.Face + ":", StringComparison.Ordinal) || c.Corners.Length != 4 || c.Points.Length != 4
            || c.Points.Any(p => p.Length != 2 || p.Any(n => !double.IsFinite(n)))) throw new InvalidDataException("Invalid source lot");
        var cm = c.Points.Select(p => new[] { Cm(p[0]), Cm(p[1]) }).ToArray();
        var fingerprint = string.Join(";", c.Corners.Zip(cm, (key, p) => FormattableString.Invariant($"{key}@{p[0]},{p[1]}")));
        var id = lotKeys.Get(c.Handle, fingerprint);
        count.Candidates++;
        if (c.Blocked) { if (c.Building != null) throw new InvalidDataException("Seed on a retained footprint"); count.RetainedConflict++; continue; }
        var ring = cm.Select(p => new[] { p[0] / 100d, p[1] / 100d }).ToArray();
        var box = Box.Of(ring);
        var conflicts = masks.Where(a => box.Near(a.box, Setback(a.m.Kind)) && Geometry.Meets(ring, a.m.Points, Setback(a.m.Kind)))
                             .Select(a => a.m.Kind).Distinct().Order(StringComparer.Ordinal).ToArray();
        if (conflicts.Length != 0)
        {
            var reason = string.Join("+", conflicts);
            if (design) throw new InvalidDataException($"Designer lot {c.Handle} meets protected {reason} geometry");
            excluded[reason] = excluded.GetValueOrDefault(reason) + 1;
            count.MaskConflict++; continue;
        }
        if (design)
        {
            var face = d.Faces.First(f => f.Id == c.Face);
            if (face.Wet || !DistrictSnapshot.StrictlyInside(face.Boundary!, ring))
                throw new InvalidDataException($"Designer lot {c.Handle} must be inside its named dry road face");
            designRings.Add((c.Handle,ring,box));
        }
        var corners = new int[4];
        for (int i = 0; i < 4; i++)
        {
            var vid = vertexKeys.Get(c.Corners[i], FormattableString.Invariant($"{cm[i][0]},{cm[i][1]}"));
            corners[i] = vid; vs.TryAdd(vid, new Vertex(vid, cm[i][0], cm[i][1]));
        }
        lots.Add(new Lot(id, corners[0], corners[1], corners[2], corners[3]));
        count.Admitted++; admitted.Add(c);
        if (c.Building is null) continue;
        if (c.Levels is < 1 or > 128) throw new InvalidDataException("Invalid source level count");
        int family = c.Swatch switch { "residence" => 1, "apartment" => 2, "shop" => 3, "mall" => 4, _ => throw new InvalidDataException("Unknown source swatch") };
        count.Occupied++; count.Floors += c.Levels;
        for (int i = 0; i < c.Levels; i++)
            seed.Add(new Block(id, i, 10 * family + (c.Levels == 1 ? 0 : i == 0 ? 1 : i + 1 == c.Levels ? 3 : 2)));
    }
    if (overlayMode) DistrictSnapshot.CheckDesignFootprints(rawWorld!.RootElement, designRings);
    var topology = new Topology(vs.Values, lots); var board = new Board(topology, seed);
    var variants = (from family in Enumerable.Range(1, 4) from role in Enumerable.Range(0, 4) from alt in Enumerable.Range(0, 2)
                    let kind = 10 * family + role select new Variant(kind * 10 + alt, kind, 0, 0, 0, 0,
                        (byte)(role is 2 or 3 ? 1 : 0), (byte)(role is 1 or 2 ? 1 : 0))).ToArray();
    if (QuadAdjacency.Assign(board, variants, 42, out var placements) != AssignmentStatus.Success) throw new InvalidDataException("District solve failed");
    var byId = admitted.ToDictionary(c => lotKeys[c.Handle]);
    var witness = placements.Select(p => new SnapshotFloor(byId[p.LotId].Handle, p.LotId, p.Level, p.VariantId)).ToArray();
    var replay = new {
        version = 1, vertices = topology.Vertices.Select(v => new {v.Id, v.X, v.Z}),
        lots = topology.Lots.Select(l => new { l.Id, corners = new[]{l.A,l.B,l.C,l.D} }),
        seed = board.Snapshot().Select(b => new {b.LotId,b.Level,b.Kind})
    };
    var palette = variants.Select(v => new {v.Id, v.Kind, edges=new[]{0,0,0,0}, bottom=v.Socket(4), top=v.Socket(5)});
    var summary = new { source = d.Frame, d.WorldSha256, sourceCells=cells.Length, knownMasks=d.Masks.GroupBy(m=>m.Kind).ToDictionary(g=>g.Key,g=>g.Select(m=>m.Id).Distinct().Count()),
        excluded, faces, occupiedLots = seed.Count(b=>b.Level==0), blocks = placements.Length,
        digest = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(witness,json))).ToLowerInvariant() };
    var proof = new {summary, registry = new Registry(1,d.Frame,lotKeys.Entries(),vertexKeys.Entries()), replay, palette, witness};
    if (overlayMode) Console.WriteLine(JsonSerializer.Serialize(new { proof, designerLots = designRings.Select(x => x.Handle) }, json));
    else if (!snapshotMode) Console.WriteLine(JsonSerializer.Serialize(proof, json));
    else
    {
        var snapshot = DistrictSnapshot.Build(rawWorld!.RootElement, d, admitted, witness);
        Console.WriteLine(JsonSerializer.Serialize(new { proof, snapshot }, json));
    }
    return 0;
}
catch (Exception e) when (e is ArgumentException or InvalidDataException or OverflowException or JsonException or IOException or UnauthorizedAccessException)
{ Console.Error.WriteLine(e.Message); return 2; }

static int Cm(double n) => checked((int)Math.Round(n * 100, MidpointRounding.AwayFromZero));
static double Setback(string kind) => kind switch { "road" or "water" => 1.5, "metro" or "airport" or "rail" => 0, _ => throw new InvalidDataException("Unknown mask kind") };

record Cell(string Handle,string Face,string[] Corners,double[][] Points,bool Blocked,string? Building,int Levels,string? Swatch);
record Mask(string Kind,string Id,double[][] Points);
record Face(string Id, double[][]? Boundary, bool Wet);
record District(int Version,string Frame,string WorldSha256,Face[] Faces,Mask[] Masks,Cell[] Cells,double[][]? Outline,double[]? Bounds);
record Key(string Handle,int Id,string Shape);
record Registry(int Version,string Frame,Key[] Lots,Key[] Vertices);
class Counts { public int Candidates {get;set;} public int RetainedConflict {get;set;} public int MaskConflict {get;set;} public int Admitted {get;set;} public int Occupied {get;set;} public int Floors {get;set;} }
sealed class IdLedger
{
    readonly Dictionary<string,Key> entries;
    int next;
    public IdLedger(Key[]? entries)
    {
        if(entries is null || entries.Any(k=>k is null || k.Id<=0 || string.IsNullOrEmpty(k.Handle) || string.IsNullOrEmpty(k.Shape))
            || entries.Select(k=>k.Id).Distinct().Count()!=entries.Length)
            throw new InvalidDataException("Invalid persistent ID ledger");
        this.entries=entries.ToDictionary(k=>k.Handle,StringComparer.Ordinal);
        next=entries.Select(k=>k.Id).DefaultIfEmpty(0).Max();
    }
    public int this[string handle] => entries[handle].Id;
    public Key[] Entries() => entries.Values.OrderBy(k=>k.Id).ToArray();
    public int Get(string key,string shape)
    {
        if(!entries.TryGetValue(key,out var entry)) entries.Add(key,entry=new Key(key,checked(++next),shape));
        if(entry.Shape!=shape) throw new InvalidDataException("Source geometry changed; explicitly migrate "+key);
        return entry.Id;
    }
}
readonly record struct Box(double X,double Z,double U,double V)
{
    public static Box Of(double[][] p) => new(p.Min(a=>a[0]),p.Min(a=>a[1]),p.Max(a=>a[0]),p.Max(a=>a[1]));
    public bool Near(Box b,double d) => X<=b.U+d && b.X<=U+d && Z<=b.V+d && b.Z<=V+d;
}
static class Geometry
{
    static double Cross(double[] a,double[] b,double[] p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
    static double Distance2(double[] p,double[] a,double[] b)
    {
        var x=b[0]-a[0];var y=b[1]-a[1];var l=x*x+y*y;var u=l==0?0:Math.Clamp(((p[0]-a[0])*x+(p[1]-a[1])*y)/l,0,1);
        var dx=p[0]-a[0]-u*x;var dy=p[1]-a[1]-u*y;return dx*dx+dy*dy;
    }
    static bool Inside(double[][] ring,double[] p)
    {
        bool result=false;
        for(int i=0,j=ring.Length-1;i<ring.Length;j=i++){
            var a=ring[i];var b=ring[j];
            if((a[1]>p[1])!=(b[1]>p[1]) && p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])result=!result;
        }
        return result;
    }
    public static bool Meets(double[][] p,double[][] q,double margin)
    {
        if(Inside(p,q[0]) || Inside(q,p[0])) return true;
        for(int i=0;i<p.Length;i++)for(int j=0;j<q.Length;j++){
            var a=p[i];var b=p[(i+1)%p.Length];var c=q[j];var d=q[(j+1)%q.Length];
            if(Math.Sign(Cross(a,b,c))*Math.Sign(Cross(a,b,d))<0 && Math.Sign(Cross(c,d,a))*Math.Sign(Cross(c,d,b))<0) return true;
            if(Math.Min(Math.Min(Distance2(a,c,d),Distance2(b,c,d)),Math.Min(Distance2(c,a,b),Distance2(d,a,b)))<=margin*margin)return true;
        }
        return false;
    }
}
