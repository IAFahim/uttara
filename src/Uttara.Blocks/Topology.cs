using System;
using System.Collections.Generic;

namespace Uttara.Blocks
{
    public sealed class Topology
    {
        public const int MaxCoordinate = 100_000_000;
        const Exclusion ValidExclusions = Exclusion.Road | Exclusion.Water | Exclusion.Metro;

        readonly Dictionary<int, Lot> lotsById = new Dictionary<int, Lot>();
        readonly Dictionary<(int Lot, int Edge), int> neighbors = new Dictionary<(int, int), int>();

        public IReadOnlyList<Vertex> Vertices { get; }
        public IReadOnlyList<Lot> Lots { get; }

        public Topology(IEnumerable<Vertex> vertices, IEnumerable<Lot> lots)
        {
            var sortedVertices = new List<Vertex>(vertices);
            sortedVertices.Sort((a, b) => a.Id.CompareTo(b.Id));
            var sortedLots = new List<Lot>(lots);
            sortedLots.Sort((a, b) => a.Id.CompareTo(b.Id));
            var vertexById = new Dictionary<int, Vertex>();
            var positions = new HashSet<(int X, int Z)>();
            foreach (var vertex in sortedVertices)
            {
                if (vertex.Id <= 0 || vertex.X < -MaxCoordinate || vertex.X > MaxCoordinate
                    || vertex.Z < -MaxCoordinate || vertex.Z > MaxCoordinate || !vertexById.TryAdd(vertex.Id, vertex))
                    throw new ArgumentException($"Invalid or duplicate vertex {vertex.Id}.", nameof(vertices));
                if (!positions.Add((vertex.X, vertex.Z)))
                    throw new ArgumentException($"Duplicate vertex coordinates ({vertex.X}, {vertex.Z}); reuse the original vertex ID.", nameof(vertices));
            }

            var edges = new Dictionary<(int, int), (int Lot, int Edge, int Start)>();
            var quads = new Quad[sortedLots.Count];
            Span<Vertex> corners = stackalloc Vertex[4];
            for (var i = 0; i < sortedLots.Count; i++)
            {
                var lot = sortedLots[i];
                if (lot.Id <= 0 || (lot.Exclusion & ~ValidExclusions) != 0 || !lotsById.TryAdd(lot.Id, lot))
                    throw new ArgumentException($"Invalid or duplicate lot {lot.Id}.", nameof(lots));
                for (var side = 0; side < 4; side++)
                    if (!vertexById.TryGetValue(lot.Corner(side), out corners[side]))
                        throw new ArgumentException($"Lot {lot.Id} references unknown vertex {lot.Corner(side)}.", nameof(lots));
                for (var side = 0; side < 4; side++)
                {
                    var a = corners[side];
                    var b = corners[(side + 1) & 3];
                    if (Turn(a, b, corners[(side + 2) & 3]) <= 0)
                        throw new ArgumentException($"Lot {lot.Id} must be a strictly convex counterclockwise quad.", nameof(lots));

                    var key = a.Id < b.Id ? (a.Id, b.Id) : (b.Id, a.Id);
                    if (edges.TryAdd(key, (lot.Id, side, a.Id))) continue;
                    var other = edges[key];
                    if (other.Lot == 0 || other.Start == a.Id)
                        throw new ArgumentException($"Edge {key} has conflicting lot boundaries.", nameof(lots));
                    neighbors.Add((lot.Id, side), other.Lot);
                    neighbors.Add((other.Lot, other.Edge), lot.Id);
                    edges[key] = default;
                }
                quads[i] = new Quad(lot.Id, corners);
            }
            RejectOverlaps(quads);
            Vertices = sortedVertices.AsReadOnly();
            Lots = sortedLots.AsReadOnly();
        }

        public bool TryGetLot(int id, out Lot lot) => lotsById.TryGetValue(id, out lot);

        public int? Neighbor(int lotId, int edge) =>
            neighbors.TryGetValue((lotId, edge), out var other) ? other : (int?)null;

        static void RejectOverlaps(Quad[] quads)
        {
            Array.Sort(quads, (a, b) => a.MinX == b.MinX ? a.Id.CompareTo(b.Id) : a.MinX.CompareTo(b.MinX));
            for (var i = 0; i < quads.Length; i++)
            {
                var a = quads[i];
                for (var j = i + 1; j < quads.Length && quads[j].MinX < a.MaxX; j++)
                {
                    var b = quads[j];
                    if (a.MaxZ <= b.MinZ || b.MaxZ <= a.MinZ) continue;
                    if (!HasSeparatingAxis(a, b) && !HasSeparatingAxis(b, a))
                        throw new ArgumentException($"Lots {a.Id} and {b.Id} overlap in positive area.", "lots");
                }
            }
        }

        static bool HasSeparatingAxis(Quad axes, Quad other)
        {
            for (var edge = 0; edge < 4; edge++)
            {
                var a = axes.Corner(edge);
                var b = axes.Corner((edge + 1) & 3);
                var x = (long)a.Z - b.Z;
                var z = (long)b.X - a.X;
                axes.Project(x, z, out var left, out var right);
                other.Project(x, z, out var start, out var end);
                if (right <= start || end <= left) return true;
            }
            return false;
        }

        static long Turn(Vertex a, Vertex b, Vertex c) =>
            ((long)b.X - a.X) * ((long)c.Z - a.Z) - ((long)b.Z - a.Z) * ((long)c.X - a.X);

        readonly struct Quad
        {
            readonly Vertex a, b, c, d;
            public readonly int Id, MinX, MaxX, MinZ, MaxZ;

            public Quad(int id, ReadOnlySpan<Vertex> corners)
            {
                Id = id;
                (a, b, c, d) = (corners[0], corners[1], corners[2], corners[3]);
                MinX = Math.Min(Math.Min(a.X, b.X), Math.Min(c.X, d.X));
                MaxX = Math.Max(Math.Max(a.X, b.X), Math.Max(c.X, d.X));
                MinZ = Math.Min(Math.Min(a.Z, b.Z), Math.Min(c.Z, d.Z));
                MaxZ = Math.Max(Math.Max(a.Z, b.Z), Math.Max(c.Z, d.Z));
            }

            public Vertex Corner(int index) => index switch { 0 => a, 1 => b, 2 => c, _ => d };

            public void Project(long x, long z, out long min, out long max)
            {
                var p0 = x * a.X + z * a.Z;
                var p1 = x * b.X + z * b.Z;
                var p2 = x * c.X + z * c.Z;
                var p3 = x * d.X + z * d.Z;
                min = Math.Min(Math.Min(p0, p1), Math.Min(p2, p3));
                max = Math.Max(Math.Max(p0, p1), Math.Max(p2, p3));
            }
        }
    }
}
