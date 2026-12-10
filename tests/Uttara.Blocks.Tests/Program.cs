using Uttara.Blocks;
using static Uttara.Blocks.EditCode;

const int A = 31, B = 7, C = 99, Corner = 64, Road = 56, Water = 57, Metro = 58;
Vertex[] vertices =
[
    new(1, 0, 0), new(2, 100, 0), new(3, 100, 100), new(4, 0, 100),
    new(5, 218, 0), new(6, 195, 100), new(7, 310, 0), new(8, 300, 100),
    new(9, 400, 100), new(10, 400, 200), new(15, 300, 200),
    new(11, 0, -100), new(12, 100, -100), new(13, 218, -100), new(14, 310, -100)
];
Lot[] lots =
[
    new(A, 1, 2, 3, 4), new(B, 2, 5, 6, 3), new(C, 5, 7, 8, 6),
    new(Corner, 8, 9, 10, 15), new(Road, 11, 12, 2, 1, Exclusion.Road),
    new(Water, 12, 13, 5, 2, Exclusion.Water), new(Metro, 13, 14, 7, 5, Exclusion.Metro)
];
var t = new Topology(vertices, lots);
var checks = 0;
var states = 0;
var carves = 0;

void Check(bool good, string detail)
{
    checks++;
    if (!good) throw new InvalidOperationException(detail);
}

void Result(EditResult got, EditCode expected, Exclusion exclusion = Exclusion.None) =>
    Check(got.Code == expected && got.Exclusion == exclusion && got.Applied == (expected == Applied), $"want {expected}/{exclusion}: got {got.Code}/{got.Exclusion}");

void Same(Board board, IEnumerable<Block> expected, string reason) =>
    Check(board.Snapshot().SequenceEqual(expected), reason);

void Reject(Action action, string reason)
{
    try { action(); }
    catch (ArgumentException) { Check(true, reason); return; }
    Check(false, reason);
}

Check(t.Lots.Select(l => l.Id).SequenceEqual(lots.Select(l => l.Id).Order()), "lot order must be canonical");
Check(t.Vertices.Select(v => v.Id).SequenceEqual(vertices.Select(v => v.Id).Order()), "vertex order must be canonical");
var reordered = new Topology(vertices.Reverse(), lots.Reverse());
foreach (var lot in t.Lots)
    for (var edge = 0; edge < 4; edge++)
        Check(t.Neighbor(lot.Id, edge) == reordered.Neighbor(lot.Id, edge), "input order changes shared edge");
Check(t.Neighbor(A, 1) == B && t.Neighbor(B, 3) == A, "opposed edge identity");
Check(t.Neighbor(C, 2) is null && t.Neighbor(Corner, 0) is null, "touching corner does not connect");
Check(t.TryGetLot(Metro, out var m) && m.Exclusion == Exclusion.Metro, "restriction metadata hidden");
Reject(() => new Topology(vertices, lots.Append(lots[0])), "duplicate lot IDs");
Reject(() => new Topology(vertices.Append(vertices[0]), lots), "duplicate vertex IDs");
Reject(() => new Topology(vertices, [new Lot(1, 1, 3, 2, 4)]), "crossed quadrilateral");
Reject(() => new Topology(vertices, [new Lot(1, 1, 4, 3, 2)]), "clockwise quadrilateral");
Reject(() => new Topology(vertices, [new Lot(1, 1, 2, 3, 3)]), "repeated corner");
Reject(() => new Topology(vertices, [new Lot(1, 1, 2, 3, 1234)]), "missing vertex");
Reject(() => new Topology(vertices, [new Lot(1, 1, 2, 3, 4, (Exclusion)128)]), "unrecognized exclusion bit");
Reject(() => new Topology(vertices.Append(new Vertex(33, int.MaxValue, 0)), lots), "invalid coordinate bound");
Reject(() => new Topology(vertices, lots.Append(new Lot(355, 1, 2, 3, 4))), "non-manifold edge");
Vertex[] protection =
[
    new(1, 0, 0), new(2, 100, 0), new(3, 100, 100), new(4, 0, 100)
];
var road = new Lot(Road, 1, 2, 3, 4, Exclusion.Road);
var free = new Lot(A, 5, 6, 7, 8);
var coincident = protection.Concat([new Vertex(5, 0, 0), new Vertex(6, 100, 0), new Vertex(7, 100, 100), new Vertex(8, 0, 100)]).ToArray();
Reject(() => new Topology(coincident, [road, free]), "coincident free quad with different vertex IDs exposes protected Road");
Reject(() => new Topology(protection.Append(new Vertex(9, 0, 0)), [road]), "unused duplicate coordinate is invalid");

var angled = protection.Concat([new Vertex(5, -50, 30), new Vertex(6, 50, -20), new Vertex(7, 150, 30), new Vertex(8, 50, 130)]).ToArray();
Reject(() => new Topology(angled, [road, free]), "angled free quad partially overlaps protected Road");
Reject(() => new Topology(angled.Reverse(), [free, road]), "input order changes protected overlap rejection");
Reject(() => new Topology(angled, [new Lot(Road, 1, 2, 3, 4), free]), "positive-area overlap between unrestricted lots is invalid");
var contained = protection.Concat([new Vertex(5, 25, 25), new Vertex(6, 75, 25), new Vertex(7, 75, 75), new Vertex(8, 25, 75)]);
Reject(() => new Topology(contained, [road, free]), "wholly contained buildable lot overlaps protection");

var partialBoundary = new Topology(protection.Concat([
    new Vertex(5, 100, 20), new Vertex(6, 200, 20), new Vertex(7, 200, 80), new Vertex(8, 100, 80)
]), [road, free]);
Check(partialBoundary.Neighbor(A, 3) is null, "a partial boundary is legal but is not a shared vertex edge");
Result(new Board(partialBoundary).PlaceGround(A, 1), Applied);

Vertex[] diagonal =
[
    new(1, 0, 0), new(2, 100, 100), new(3, 90, 110), new(4, -10, 10),
    new(5, 0, 20), new(6, 70, 90), new(7, 60, 100), new(8, -10, 30)
];
var diagonalBoundary = new Topology(diagonal, [road, free]);
Check(diagonalBoundary.Neighbor(A, 0) is null, "slanted edge contact with overlapping bounds is legal and doesn't join");
var diagonalGap = diagonal.Select(p => p.Id <= 4 ? p : new Vertex(p.Id, p.X, p.Z + 1));
Check(new Topology(diagonalGap, [road, free]).Lots.Count == 2, "slanted separation at one centimetre is legal");
var diagonalOverlap = diagonal.Select(p => p.Id <= 4 ? p : new Vertex(p.Id, p.X, p.Z - 1));
Reject(() => new Topology(diagonalOverlap, [road, free]), "slanted positive overlap at one centimetre is rejected");

var board = new Board(t);
Same(board, [], "empty seed isn't empty");
Check(!board.Undo() && !board.Redo(), "empty history responds as a mutation");
Result(board.Carve(A, 0), MissingBlock);
Result(board.GrowSide(A, 0, 1, 0), MissingBlock);
Result(board.Stack(A, 0, 0), MissingBlock);
Result(board.PlaceGround(12345, 0), InvalidLot);
Result(board.PlaceGround(A, -1), InvalidKind);
Result(board.PlaceGround(Road, 0), Restricted, Exclusion.Road);
Result(board.PlaceGround(Water, 0), Restricted, Exclusion.Water);
Result(board.PlaceGround(Metro, 0), Restricted, Exclusion.Metro);
Result(board.PlaceGround(A, 4), Applied);
Result(board.PlaceGround(A, 4), Occupied);
Result(board.GrowSide(A, 0, 4, 8), InvalidEdge);
Result(board.GrowSide(A, 0, 2, 8), NoNeighbor);
Result(board.GrowSide(A, 0, 0, 8), Restricted, Exclusion.Road);
Result(board.Stack(A, -1, 4), InvalidLevel);
Result(board.Stack(A, 0, 4), Applied);
Result(board.GrowSide(A, 1, 1, 5), Applied);
Result(board.GrowSide(B, 1, 0, 6), Restricted, Exclusion.Water);
Result(board.GrowSide(B, 1, 1, 6), Applied);
Result(board.GrowSide(C, 1, 0, 6), Restricted, Exclusion.Metro);
Result(board.Stack(C, 1, 8), Applied);
var suspended = board.Snapshot();
Check(suspended.Select(x => (x.LotId, x.Level)).SequenceEqual([(B, 1), (A, 0), (A, 1), (C, 1), (C, 2)]), "snapshot ordering or side level");
Result(board.Carve(A, 0), WouldFloat);
Same(board, suspended, "rejected carve changed bytes");
Check(board.Undo(), "blocked edit did not preserve pre-existing history");
Same(board, suspended[..^1], "undo removed wrong entry");
Result(board.GrowSide(C, 1, 2, 9), NoNeighbor);
Check(board.Redo(), "rejected edit cleared redo");
Same(board, suspended, "redo did not restore exact occupant");
Result(board.PlaceGround(C, 10), Applied);
var groundedSpan = board.Snapshot();
Result(board.Carve(A, 0), Applied);
var carved = board.Snapshot();
Same(board, groundedSpan.Where(s => (s.LotId, s.Level) != (A, 0)), "legal span mutated neighboring blocks");
Result(board.Carve(B, 1), WouldFloat);
Same(board, carved, "blocked carve within legal span mutated board");
Check(board.Undo(), "legal carve not undoable");
Same(board, groundedSpan, "undo did not restore exact pre-carve span");
Check(board.Redo(), "legal carve not redoable");
Same(board, carved, "redo did not restore exact carve");
Same(new Board(reordered, carved.Reverse()), carved, "valid irregular seed permutation changes result");
var independent = board.Snapshot();
independent[0] = new Block(A, 0, 42);
Same(board, carved, "snapshot is a mutable window onto the board");

Reject(() => new Board(t, [new Block(A, 1, 0)]), "ungrounded seed accepted");
Reject(() => new Board(t, [new Block(A, 0, 0), new Block(C, 1, 0)]), "disconnected cross-lot seed accepted");
Reject(() => new Board(t, [new Block(Corner, 1, 0), new Block(C, 0, 0)]), "corner-supported seed accepted");
Reject(() => new Board(t, [new Block(Metro, 0, 0)]), "restricted seed accepted");
Reject(() => new Board(t, [new Block(A, 0, 0), new Block(A, 0, 3)]), "duplicate slot accepted");
Reject(() => new Board(t, [new Block(A, Board.MaxLevel + 1, 0)]), "out-of-range level accepted");
Reject(() => new Board(t, [new Block(A, 0, -1)]), "negative kind accepted");
var tower = new Board(t, Enumerable.Range(0, Board.MaxLevel + 1).Select(y => new Block(A, y, int.MaxValue)));
Result(tower.Stack(A, Board.MaxLevel, 5), InvalidLevel);
Result(tower.Carve(A, 0), WouldFloat);
Result(tower.Carve(A, Board.MaxLevel), Applied);
Check(tower.Snapshot().Length == Board.MaxLevel, "upper level bounds damaged tower");
var single = new Board(t, [new Block(A, 0, 0)]);
Result(single.Carve(A, 0), Applied);
Same(single, [], "single-floor carve left an occupant");
Check(single.Undo(), "single-floor carve did not push exactly one edit");
Same(single, [new Block(A, 0, 0)], "single-floor undo lost the saved kind");
Check(!single.Undo(), "seed must not appear in edit history");
Same(single, [new Block(A, 0, 0)], "empty undo changed the seed");
var protectedBoth = new Board(new Topology(vertices, [new Lot(A, 1, 2, 3, 4, Exclusion.Road | Exclusion.Metro)]));
Result(protectedBoth.PlaceGround(A, 0), Restricted, Exclusion.Road | Exclusion.Metro);
Same(protectedBoth, [], "combined restriction was partially applied");

bool GroundedOracle(int mask)
{
    var reached = mask & 0b001001001;
    int before;
    do
    {
        before = reached;
        for (var i = 0; i < 9; i++)
        {
            if ((reached & (1 << i)) == 0) continue;
            foreach (var j in new[] { i % 3 > 0 ? i - 1 : -1, i % 3 < 2 ? i + 1 : -1, i - 3, i + 3 })
                if (j is >= 0 and < 9) reached |= mask & (1 << j);
        }
    } while (before != reached);
    return reached == mask;
}

var chain = new[] { A, B, C };
for (var mask = 0; mask < 512; mask++)
{
    if (!GroundedOracle(mask)) continue;
    states++;
    var seed = Enumerable.Range(0, 9).Where(i => (mask & (1 << i)) != 0).Select(i => new Block(chain[i / 3], i % 3, i)).ToArray();
    var canonical = seed.OrderBy(b => b.LotId).ThenBy(b => b.Level).ToArray();
    foreach (var remove in seed)
    {
        carves++;
        var b = new Board(t, seed);
        var rest = mask & ~(1 << remove.Kind);
        var allowed = GroundedOracle(rest);
        Result(b.Carve(remove.LotId, remove.Level), allowed ? Applied : WouldFloat);
        Same(b, allowed ? canonical.Where(s => s.Kind != remove.Kind) : canonical, "enumerated carve disagrees with independent support oracle");
        Check(b.Undo() == allowed, "enumerated carve polluted undo history");
        Same(b, canonical, "enumerated carve did not undo exactly");
    }
}
Console.WriteLine($"Uttara.Blocks: {checks} checks passed, {states} supported occupancy states and {carves} carve attempts matched the oracle");
