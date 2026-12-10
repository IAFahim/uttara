using System;

namespace Uttara.Blocks
{
    [Flags]
    public enum Exclusion { None = 0, Road = 1, Water = 2, Metro = 4 }

    public readonly struct Vertex
    {
        public int Id { get; }
        public int X { get; }
        public int Z { get; }

        public Vertex(int id, int x, int z) => (Id, X, Z) = (id, x, z);
    }

    public readonly struct Lot
    {
        public int Id { get; }
        public int A { get; }
        public int B { get; }
        public int C { get; }
        public int D { get; }
        public Exclusion Exclusion { get; }

        public Lot(int id, int a, int b, int c, int d, Exclusion exclusion = Exclusion.None) =>
            (Id, A, B, C, D, Exclusion) = (id, a, b, c, d, exclusion);

        public int Corner(int index) => index switch
        {
            0 => A, 1 => B, 2 => C, 3 => D, _ => throw new ArgumentOutOfRangeException(nameof(index))
        };
    }

    public readonly struct Block : IEquatable<Block>
    {
        public int LotId { get; }
        public int Level { get; }
        public int Kind { get; }

        public Block(int lotId, int level, int kind) => (LotId, Level, Kind) = (lotId, level, kind);

        public bool Equals(Block other) => LotId == other.LotId && Level == other.Level && Kind == other.Kind;
        public override bool Equals(object? obj) => obj is Block block && Equals(block);
        public override int GetHashCode() => HashCode.Combine(LotId, Level, Kind);
    }

    public enum EditCode
    {
        Applied = 1, InvalidLot, InvalidLevel, InvalidEdge, InvalidKind, MissingBlock, NoNeighbor,
        Occupied, Restricted, WouldFloat
    }

    public readonly struct EditResult
    {
        public EditCode Code { get; }
        public Exclusion Exclusion { get; }
        public bool Applied => Code == EditCode.Applied;

        internal EditResult(EditCode code, Exclusion exclusion = Exclusion.None) => (Code, Exclusion) = (code, exclusion);
    }
}
