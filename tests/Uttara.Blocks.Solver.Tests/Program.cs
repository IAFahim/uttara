using Uttara.Blocks;
using static Uttara.Blocks.AssignmentStatus;

int checks = 0, matches = 0, contradictions = 0;
void Check(bool condition, string reason)
{
    checks++;
    if (!condition) throw new InvalidOperationException(reason);
}
string Format(Placement[] actual) =>
    string.Join(" ", actual.Select(x => $"{x.LotId}:{x.Level}={x.VariantId}"));
AssignmentStatus Solve(Board board, Variant[] palette, int seed, out Placement[] placed, int limit = 25000, params Pin[] pins)
    => QuadAdjacency.Assign(board, palette, seed, out placed, limit, pins);

const int left = 51, right = 12, road = 99;
Vertex[] vertices =
[
    new(1, 0, 0), new(2, 2, 0), new(3, 3, 3), new(4, 0, 2),
    new(5, 5, 3), new(6, 5, 0), new(7, 7, 0), new(8, 7, 3)
];
Lot[] lots =
[
    new(left, 1, 2, 3, 4), new(right, 5, 3, 2, 6),
    new(road, 6, 7, 8, 5, Exclusion.Road)
];
var strip = new Topology(vertices, lots);
var board = new Board(strip, [new(left, 0, 10), new(right, 0, 20), new(left, 1, 30)]);
var before = board.Snapshot();
Check(strip.Neighbor(left, 1) == right && strip.Neighbor(right, 1) == left, "expected non-grid reciprocal side");
Check(strip.Neighbor(right, 3) == road, "missing road control shared edge");

Variant[] modular =
[
    new(100, 10, 0, 7, 0, 0, top: 3), new(101, 10, 0, 13, 0, 0, top: 5),
    new(200, 20, 0, 7, 0, 0), new(201, 20, 0, 13, 0, 0), new(299, 20, 0, 7, 0, 91),
    new(300, 30, 0, 0, 0, 0, bottom: 3), new(301, 30, 0, 0, 0, 0, bottom: 5),
    new(399, 30, 0, 0, 0, 0, bottom: 19)
];
var seen = new Dictionary<string,int>();
var equivalent = new Board(new Topology(vertices.Reverse(), lots.Reverse()), before.Reverse());
for (int seed = 0; seed < 32; seed++)
{
    Check(Solve(board, modular, seed, out var placed) == Success, $"legal seed {seed}");
    string key = Format(placed);
    Check(key is "12:0=200 51:0=100 51:1=300" or "12:0=201 51:0=101 51:1=301", "wrong shared socket or hard family");
    Check(Solve(equivalent, modular.Reverse().ToArray(), seed, out var replay) == Success &&
          Format(replay) == key, "permutation changes replay");
    seen.TryAdd(key, seed);
}
Check(seen.Count == 2, "seed never creates two real profile alternatives");
foreach (var row in seen) Console.WriteLine($"seed {row.Value}: {row.Key}");
Check(board.Snapshot().SequenceEqual(before) && !board.Undo(), "solver mutated occupancy/history");
Check(Solve(board, modular, 1, out var pinned, 0, new Pin(right, 0, 201)) == Success &&
      Format(pinned) == "12:0=201 51:0=101 51:1=301", "pinned variant didn't propagate across both axes");
Check(Solve(board, modular, 1, out var invalid, 0, new Pin(right, 0, 201), new(left, 0, 100)) == Unsatisfiable &&
      invalid.Length == 0, "contradictory pins exposed partial solution");
Check(Solve(board, modular, 4, out invalid, 0, new Pin(right, 0, 201), new(left, 1, 300)) == Unsatisfiable &&
      invalid.Length == 0, "vertical mismatch accepted");
Check(Solve(board, modular, 1, out invalid, 0, new Pin(right, 0, 299)) == Unsatisfiable &&
      invalid.Length == 0, "open socket into road accepted");
Check(Solve(board, modular, 1, out invalid, 0, new Pin(road, 0, 200)) == Unsatisfiable &&
      invalid.Length == 0, "request for unavailable road added occupancy");
Check(Solve(board, modular, 1, out invalid, 0, new Pin(right, 0, 100)) == Unsatisfiable &&
      invalid.Length == 0, "wrong family accepted");
Check(Solve(board, modular, 1, out invalid, 0) == DecisionLimit && invalid.Length == 0, "decision budget leaked a result");

const int stableSeed = 42;
var detachedLots = Enumerable.Range(1, 200).Select(i => new Lot(i, 4 * i - 3, 4 * i - 2, 4 * i - 1, 4 * i)).ToArray();
var detachedVertices = detachedLots.SelectMany(l => new Vertex[]
{
    new(l.A, 3 * l.Id, 0), new(l.B, 3 * l.Id + 1, 0),
    new(l.C, 3 * l.Id + 1, 1), new(l.D, 3 * l.Id, 1)
});
var detached = new Board(new Topology(detachedVertices, detachedLots), detachedLots.Select(l => new Block(l.Id, 0, 5)));
Variant[] detachedPalette = [new(11, 5, 0, 0, 0, 0), new(12, 5, 0, 0, 0, 0), new(13, 5, 0, 0, 0, 0)];
Check(Solve(detached, detachedPalette, stableSeed, out var all) == Success && all.Length == 200, "stable-choice before solve");
var retained = all.ToDictionary(p => (p.LotId, p.Level), p => p.VariantId);
Check(retained.Values.Distinct().Count() == 3, "stable-choice lost variation");
Check(detached.Carve(1, 0).Applied, "stable-choice removal blocked");
Check(Solve(detached, detachedPalette, stableSeed, out var remaining) == Success && remaining.Length == 199, "stable-choice after solve");
int changed = remaining.Count(p => retained[(p.LotId, p.Level)] != p.VariantId);
Console.WriteLine($"seed {stableSeed}: removed independent lot 1, re-picked {changed}/{remaining.Length} survivors");
Check(changed == 0, $"unrelated removal re-picked {changed}/{remaining.Length} surviving slots");
Check(detached.Undo() && Solve(detached, detachedPalette, stableSeed, out var restored) == Success &&
      Format(restored) == Format(all), "stable-choice undo did not restore exact assignment");

var joined = new Board(strip, [new(left, 0, 40), new(right, 0, 41)]);
Variant[] joinedPalette = [new(400, 40, 0, 9, 0, 0), new(401, 40, 0, 0, 0, 0), new(410, 41, 0, 9, 0, 0)];
Check(Solve(joined, joinedPalette, stableSeed, out var joinedBefore) == Success &&
      Format(joinedBefore) == "12:0=410 51:0=400", "stable-choice connected opening did not match");
Check(joined.Carve(right, 0).Applied && Solve(joined, joinedPalette, stableSeed, out var joinedAfter) == Success &&
      Format(joinedAfter) == "51:0=401", "stable-choice connected removal failed to close exposed socket");
Console.WriteLine("connected edit: surviving slot 51:0 legally changed 400 -> 401 to close its exposed socket");

Vertex[] ringVertices =
[
    new(1, 0, 0), new(2, 2, 0), new(3, -1, 2), new(4, -1, -2),
    new(5, 2, 3), new(6, -4, 0), new(7, 2, -3)
];
Lot[] ringLots = [new(21, 1, 2, 5, 3), new(40, 1, 3, 6, 4), new(18, 1, 4, 7, 2)];
var ring = new Board(new Topology(ringVertices, ringLots), ringLots.Select(l => new Block(l.Id, 0, 0)));
Variant[] odd = [new(1, 0, 1, 0, 0, 2), new(2, 0, 2, 0, 0, 1)];
for (int seed = -4; seed <= 4; seed++)
{
    Check(Solve(ring, odd, seed, out invalid, 1) == DecisionLimit && invalid.Length == 0, "odd trap not arc-consistent before search");
    Check(Solve(ring, odd, seed, out invalid, 2) == Unsatisfiable && invalid.Length == 0, "odd ring contradiction escaped backtracking");
}
Variant[] rescue = [.. odd, new(3, 0, 3, 0, 0, 3)];
int rescueSeed = Enumerable.Range(0, 32).First(seed => Solve(ring, rescue, seed, out _, 1) == DecisionLimit);
Check(Solve(ring, rescue, rescueSeed, out var rescued, 3) == Success && rescued.All(p => p.VariantId == 3),
    "failed branch did not rewind to accepted rescue");

Variant[] fullMask = Enumerable.Range(0, 64).Select(i => new Variant(i, 10, 0, 0, 0, 0)).ToArray();
Check(Solve(new Board(strip, [new Block(left, 0, 10)]), fullMask, 0, out var topBit, 0, new Pin(left, 0, 63)) == Success &&
      topBit.Length == 1 && topBit[0].VariantId == 63, "high variant bit truncated");
Check(Solve(new Board(strip), [], 0, out var empty, 0) == Success && empty.Length == 0, "empty board is not a complete empty solve");
try
{
    Solve(board, [modular[0], modular[0]], 0, out _);
    Check(false, "duplicate variant id accepted");
}
catch (ArgumentException) { Check(true, "duplicate id rejected"); }

var random = new Random(20261210);
for (int i = 0; i < 256; i++)
{
    var palette = Enumerable.Range(1, random.Next(2, 8))
        .Select(j => new Variant(j, 0, (byte)random.Next(0, 4), 0, 0, (byte)random.Next(0, 4))).ToArray();
    var valid = from a in palette
                from b in palette
                from c in palette
                where a.Socket(3) == b.Socket(0) && b.Socket(3) == c.Socket(0) && c.Socket(3) == a.Socket(0)
                select (a.Id, b.Id, c.Id);
    var allowed = valid.ToHashSet();
    var pinnedId = i % 4 == 0 ? palette[0].Id : -1;
    if (pinnedId != -1) allowed.RemoveWhere(options => options.Item2 != pinnedId);
    var status = Solve(ring, palette, i, out var found, 25000, pinnedId != -1 ? [new Pin(40, 0, pinnedId)] : []);
    if (allowed.Count == 0)
    {
        Check(status == Unsatisfiable && found.Length == 0, $"oracle contradiction {i}");
        contradictions++;
    }
    else
    {
        var placement = found.ToDictionary(p => p.LotId, p => p.VariantId);
        Check(status == Success && allowed.Contains((placement[21], placement[40], placement[18])),
            $"oracle parity {i}");
        matches++;
    }
}
Console.WriteLine($"PASS {checks} checks; 256 exhaustive enumerators ({matches} solvable, {contradictions} impossible); planted illegal cycles rejected, backtracking rescue seed {rescueSeed}.");
