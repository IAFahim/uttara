using System.Buffers.Binary;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Serialization;
using Uttara.Blocks;

namespace Uttara.Cli;

internal static class Program
{
    private const string Usage = "Usage: Uttara.Cli (replay|validate|solve) (<v1.json>|-)\n";
    private static readonly JsonSerializerOptions Json = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

    private static int Main(string[] args)
    {
        if (args is ["--help"] or ["-h"])
        {
            Console.Out.Write(Usage);
            return 0;
        }
        if (args.Length != 2 || args[0] is not ("replay" or "validate" or "solve"))
        {
            Console.Error.Write(Usage);
            return 2;
        }
        try
        {
            using Stream input = OpenInput(args[1]);
            return Run(args[0], Protocol.Read(input));
        }
        catch (Exception error) when (error is InputError or JsonException or IOException or UnauthorizedAccessException)
        {
            Console.Error.WriteLine($"Invalid input: {error.Message}");
            return 2;
        }
    }

    private static Stream OpenInput(string path)
    {
        if (path.Length == 0) throw new InputError("Input path must not be empty.");
        if (path == "-") return Console.OpenStandardInput();
        try { return File.OpenRead(path); }
        catch (ArgumentException) { throw new InputError("Input path is invalid."); }
    }

    private static int Run(string command, MapFile map)
    {
        if (command != "replay" && map.Edits.Length != 0)
            throw new InputError("Only replay applies edits.");
        if ((command == "solve") != (map.Assignment is not null))
            throw new InputError("An assignment is required for solve and not allowed for replay/validate.");
        Topology topology;
        Board board;
        try
        {
            topology = new Topology(map.Vertices, map.Lots);
            board = new Board(topology, map.Seed);
        }
        catch (ArgumentException error)
        {
            throw new InputError(error.Message);
        }

        var steps = new Step[map.Edits.Length];
        for (int i = 0; i < steps.Length; i++)
        {
            var edit = map.Edits[i];
            var before = edit.Expect == "applied" ? null : board.Snapshot();
            var (code, exclusion) = Apply(board, edit);
            if (code != edit.Expect)
            {
                Console.Error.WriteLine($"Edit {i}: expected {edit.Expect}, got {code}.");
                return 3;
            }
            if (before is not null && !before.SequenceEqual(board.Snapshot()))
            {
                Console.Error.WriteLine($"Invariant violation: rejected edit {i} changed the board.");
                return 4;
            }
            steps[i] = new(i, code, Labels(exclusion));
        }

        var blocks = board.Snapshot();
        var invariants = Inspect(topology, blocks);
        if (!invariants.Valid)
        {
            Console.Error.WriteLine("Invariant violation: snapshot contains an invalid, duplicate, restricted, or unsupported block.");
            return 4;
        }
        AssignmentOutput? assignment = null;
        if (map.Assignment is { } input)
        {
            AssignmentStatus status;
            Placement[] placements;
            try
            {
                status = QuadAdjacency.Assign(board, input.Palette, input.Seed, out placements,
                    input.DecisionLimit, input.Pins);
            }
            catch (ArgumentException error)
            {
                throw new InputError(error.Message);
            }
            if (status != AssignmentStatus.Success)
            {
                if (status == AssignmentStatus.Unsatisfiable)
                {
                    Console.Error.WriteLine("No variant assignment satisfies the occupied slots and sockets.");
                    return 5;
                }
                if (status == AssignmentStatus.DecisionLimit)
                {
                    Console.Error.WriteLine("Assignment search reached its decision limit; satisfiability is unknown.");
                    return 6;
                }
                throw new InvalidOperationException("Unknown assignment result.");
            }
            if (!ValidAssignment(topology, blocks, placements, input) || !blocks.SequenceEqual(board.Snapshot()))
            {
                Console.Error.WriteLine("Invariant violation: assignment changed occupancy or violated its input constraints.");
                return 4;
            }
            assignment = new(input.Seed, input.DecisionLimit, PlacementHash(placements), placements);
        }
        Console.Out.Write(JsonSerializer.Serialize(new Output(1, command, MapHash(topology), BlockHash(blocks),
            topology.Lots.Count, blocks, invariants, steps, assignment), Json) + "\n");
        return 0;
    }

    private static (string, Exclusion) Apply(Board board, Edit edit)
    {
        if (edit.Op is Operation.Undo or Operation.Redo)
            return ((edit.Op == Operation.Undo ? board.Undo() : board.Redo()) ? "applied" : "noHistory",
                Exclusion.None);
        var result = edit.Op switch
        {
            Operation.PlaceGround => board.PlaceGround(edit.LotId, edit.Kind),
            Operation.GrowSide => board.GrowSide(edit.LotId, edit.Level, edit.Edge, edit.Kind),
            Operation.Stack => board.Stack(edit.LotId, edit.Level, edit.Kind),
            Operation.Carve => board.Carve(edit.LotId, edit.Level),
            _ => throw new InvalidOperationException()
        };
        return (result.Code switch
        {
            EditCode.Applied => "applied", EditCode.InvalidLot => "invalidLot",
            EditCode.InvalidLevel => "invalidLevel", EditCode.InvalidEdge => "invalidEdge",
            EditCode.InvalidKind => "invalidKind", EditCode.MissingBlock => "missingBlock",
            EditCode.NoNeighbor => "noNeighbor", EditCode.Occupied => "occupied",
            EditCode.Restricted => "restricted", EditCode.WouldFloat => "wouldFloat",
            _ => throw new InvalidOperationException("Unknown edit result.")
        }, result.Exclusion);
    }

    private static string[] Labels(Exclusion exclusion)
    {
        var labels = new List<string>(3);
        if ((exclusion & Exclusion.Road) != 0) labels.Add("road");
        if ((exclusion & Exclusion.Water) != 0) labels.Add("water");
        if ((exclusion & Exclusion.Metro) != 0) labels.Add("metro");
        return labels.ToArray();
    }

    private static Invariants Inspect(Topology topology, Block[] blocks)
    {
        var unseen = new HashSet<(int Lot, int Level)>();
        int bad = 0, restricted = 0, ground = 0;
        var queue = new Queue<(int Lot, int Level)>();
        (int, int) previous = (-1, -1);
        foreach (var block in blocks)
        {
            var slot = (block.LotId, block.Level);
            if (!topology.TryGetLot(block.LotId, out var lot) || block.Level is < 0 or > Board.MaxLevel
                || block.Kind < 0 || slot.CompareTo(previous) <= 0 || !unseen.Add(slot))
            {
                bad++;
                continue;
            }
            previous = slot;
            if (lot.Exclusion != Exclusion.None) restricted++;
            if (block.Level == 0)
            {
                ground++;
                queue.Enqueue(slot);
                unseen.Remove(slot);
            }
        }

        while (queue.TryDequeue(out var slot))
        {
            Reach(slot.Lot, slot.Level - 1);
            Reach(slot.Lot, slot.Level + 1);
            for (int edge = 0; edge < 4; edge++)
                if (topology.Neighbor(slot.Lot, edge) is int neighbor) Reach(neighbor, slot.Level);
        }
        return new(bad == 0 && restricted == 0 && unseen.Count == 0,
            ground, blocks.Length - ground, restricted, unseen.Count, bad);

        void Reach(int lot, int level)
        {
            if (unseen.Remove((lot, level))) queue.Enqueue((lot, level));
        }
    }

    private static bool ValidAssignment(Topology topology, Block[] blocks, Placement[] placements,
        AssignmentInput input)
    {
        if (placements.Length != blocks.Length) return false;
        var palette = input.Palette.ToDictionary(v => v.Id);
        var at = new Dictionary<(int Lot, int Level), Variant>(blocks.Length);
        for (int i = 0; i < blocks.Length; i++)
        {
            var block = blocks[i];
            var placement = placements[i];
            if (placement.LotId != block.LotId || placement.Level != block.Level ||
                !palette.TryGetValue(placement.VariantId, out var variant) || variant.Kind != block.Kind)
                return false;
            at.Add((block.LotId, block.Level), variant);
        }
        foreach (var pin in input.Pins)
            if (!at.TryGetValue((pin.LotId, pin.Level), out var variant) || variant.Id != pin.VariantId)
                return false;

        foreach (var (slot, variant) in at)
        {
            if (variant.Socket(4) != Vertical(slot.Level - 1, 5) ||
                variant.Socket(5) != Vertical(slot.Level + 1, 4)) return false;

            for (int edge = 0; edge < 4; edge++)
            {
                byte expected = 0;
                if (topology.Neighbor(slot.Lot, edge) is int neighbor &&
                    at.TryGetValue((neighbor, slot.Level), out var peer))
                {
                    int opposite = 0;
                    while (opposite < 4 && topology.Neighbor(neighbor, opposite) != slot.Lot) opposite++;
                    if (opposite == 4) return false;
                    expected = peer.Socket(opposite);
                }
                if (variant.Socket(edge) != expected) return false;
            }

            byte Vertical(int level, int side) => at.TryGetValue((slot.Lot, level), out var other)
                ? other.Socket(side) : (byte)0;
        }
        return true;
    }

    private static string MapHash(Topology topology)
    {
        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        Add(hash, topology.Vertices.Count);
        foreach (var vertex in topology.Vertices)
        {
            Add(hash, vertex.Id);
            Add(hash, vertex.X);
            Add(hash, vertex.Z);
        }
        Add(hash, topology.Lots.Count);
        foreach (var lot in topology.Lots)
        {
            Add(hash, lot.Id);
            Add(hash, lot.A);
            Add(hash, lot.B);
            Add(hash, lot.C);
            Add(hash, lot.D);
            Add(hash, (int)lot.Exclusion);
        }
        return Convert.ToHexStringLower(hash.GetHashAndReset());
    }

    private static string BlockHash(Block[] blocks)
    {
        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        foreach (var block in blocks)
        {
            Add(hash, block.LotId);
            Add(hash, block.Level);
            Add(hash, block.Kind);
        }
        return Convert.ToHexStringLower(hash.GetHashAndReset());
    }

    private static string PlacementHash(Placement[] placements)
    {
        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        foreach (var placement in placements)
        {
            Add(hash, placement.LotId);
            Add(hash, placement.Level);
            Add(hash, placement.VariantId);
        }
        return Convert.ToHexStringLower(hash.GetHashAndReset());
    }

    private static void Add(IncrementalHash hash, int value)
    {
        Span<byte> bytes = stackalloc byte[sizeof(int)];
        BinaryPrimitives.WriteInt32LittleEndian(bytes, value);
        hash.AppendData(bytes);
    }

    private sealed record Invariants(bool Valid, int GroundBlocks, int UpperBlocks, int RestrictedBlocks,
        int UnsupportedBlocks, int InvalidBlocks);
    private sealed record Step(int Index, string Code, string[] Exclusions);
    private sealed record AssignmentOutput(int Seed, int DecisionLimit, string PlacementsSha256, Placement[] Placements);
    private sealed record Output(int Version, string Command, string TopologySha256, string BlocksSha256,
        int LotCount, Block[] Blocks, Invariants Invariants, Step[] Steps,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] AssignmentOutput? Assignment);
}
