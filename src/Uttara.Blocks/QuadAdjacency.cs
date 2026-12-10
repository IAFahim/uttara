using System;
using System.Collections.Generic;

namespace Uttara.Blocks
{
    public enum AssignmentStatus { Success, Unsatisfiable, DecisionLimit }

    public readonly struct Variant
    {
        public int Id { get; }
        public int Kind { get; }
        private readonly ulong sockets;

        public Variant(int id, int kind, byte e0, byte e1, byte e2, byte e3, byte bottom = 0, byte top = 0)
        {
            Id = id;
            Kind = kind;
            sockets = e0 | ((ulong)e1 << 8) | ((ulong)e2 << 16) | ((ulong)e3 << 24) |
                      ((ulong)bottom << 32) | ((ulong)top << 40);
        }

        public byte Socket(int side)
        {
            if ((uint)side >= 6) throw new ArgumentOutOfRangeException(nameof(side));
            return unchecked((byte)(sockets >> (side * 8)));
        }
    }

    public readonly struct Pin
    {
        public int LotId { get; }
        public int Level { get; }
        public int VariantId { get; }

        public Pin(int lotId, int level, int variantId) =>
            (LotId, Level, VariantId) = (lotId, level, variantId);
    }

    public readonly struct Placement
    {
        public int LotId { get; }
        public int Level { get; }
        public int VariantId { get; }

        internal Placement(Block block, int variantId) =>
            (LotId, Level, VariantId) = (block.LotId, block.Level, variantId);
    }

    public static class QuadAdjacency
    {
        public static AssignmentStatus Assign(Board board, Variant[] palette, int seed, out Placement[] result,
            int decisionLimit = 25_000, Pin[]? fixedVariants = null)
        {
            if (board is null) throw new ArgumentNullException(nameof(board));
            if (palette is null) throw new ArgumentNullException(nameof(palette));
            if (palette.Length > 64) throw new ArgumentException("At most 64 variants are supported.", nameof(palette));
            if (decisionLimit < 0) throw new ArgumentOutOfRangeException(nameof(decisionLimit));
            result = Array.Empty<Placement>();

            var variants = (Variant[])palette.Clone();
            Array.Sort(variants, (x, y) => x.Id.CompareTo(y.Id));
            var byId = new Dictionary<int, ulong>(variants.Length);
            var byKind = new Dictionary<int, ulong>();
            var bySocket = new ulong[6, 256];
            for (int v = 0; v < variants.Length; v++)
            {
                var variant = variants[v];
                ulong bit = 1UL << v;
                if (!byId.TryAdd(variant.Id, bit))
                    throw new ArgumentException("Variant IDs must be unique.", nameof(palette));
                byKind.TryGetValue(variant.Kind, out ulong family);
                byKind[variant.Kind] = family | bit;
                for (int side = 0; side < 6; side++)
                    bySocket[side, variant.Socket(side)] |= bit;
            }

            var blocks = board.Snapshot();
            Array.Sort(blocks, (x, y) =>
            {
                int order = x.LotId.CompareTo(y.LotId);
                return order != 0 ? order : x.Level.CompareTo(y.Level);
            });
            var index = new Dictionary<(int, int), int>(blocks.Length);
            for (int i = 0; i < blocks.Length; i++) index.Add((blocks[i].LotId, blocks[i].Level), i);
            var domains = new ulong[blocks.Length];
            var links = new (int Node, int Side)[blocks.Length, 6];
            for (int i = 0; i < blocks.Length; i++)
            {
                var block = blocks[i];
                byKind.TryGetValue(block.Kind, out domains[i]);
                for (int side = 0; side < 6; side++)
                {
                    var peer = Match(board.Topology, index, block, side);
                    links[i, side] = peer;
                    if (peer.Node < 0) domains[i] &= bySocket[side, 0];
                }
                if (domains[i] == 0) return AssignmentStatus.Unsatisfiable;
            }
            if (fixedVariants != null)
                foreach (var pin in fixedVariants)
                {
                    if (!index.TryGetValue((pin.LotId, pin.Level), out int i) ||
                        !byId.TryGetValue(pin.VariantId, out ulong bit)) return AssignmentStatus.Unsatisfiable;
                    domains[i] &= bit;
                    if (domains[i] == 0) return AssignmentStatus.Unsatisfiable;
                }

            int n = variants.Length;
            var support = new ulong[36 * n];
            for (int side = 0; side < 6; side++)
                for (int peerSide = 0; peerSide < 6; peerSide++)
                    for (int v = 0; v < n; v++)
                        support[(side * 6 + peerSide) * n + v] = bySocket[peerSide, variants[v].Socket(side)];
            var status = new Search(domains, links, support, blocks, variants, seed).Run(decisionLimit);
            if (status != AssignmentStatus.Success) return status;
            result = new Placement[blocks.Length];
            for (int i = 0; i < blocks.Length; i++) result[i] = new Placement(blocks[i], variants[OneIndex(domains[i])].Id);
            return status;
        }

        private static (int Node, int Side) Match(Topology topology, Dictionary<(int, int), int> index,
            Block b, int side)
        {
            if (side >= 4)
            {
                if (side == 4 && b.Level > 0 && index.TryGetValue((b.LotId, b.Level - 1), out int below))
                    return (below, 5);
                if (side == 5 && b.Level < int.MaxValue && index.TryGetValue((b.LotId, b.Level + 1), out int above))
                    return (above, 4);
                return (-1, 0);
            }

            int? lot = topology.Neighbor(b.LotId, side);
            if (!lot.HasValue || !index.TryGetValue((lot.Value, b.Level), out int node)) return (-1, 0);
            for (int back = 0; back < 4; back++)
                if (topology.Neighbor(lot.Value, back) == b.LotId) return (node, back);
            throw new InvalidOperationException("Topology has a nonreciprocal edge.");
        }

        private sealed class Search
        {
            private readonly ulong[] domains;
            private readonly (int Node, int Side)[,] links;
            private readonly ulong[] support;
            private readonly Block[] blocks;
            private readonly Variant[] variants;
            private readonly ulong seedKey;
            private readonly Queue<int> queue = new Queue<int>();
            private readonly bool[] queued;
            private readonly List<(int Node, ulong Previous)> trail = new List<(int, ulong)>();

            public Search(ulong[] domains, (int Node, int Side)[,] links, ulong[] support,
                Block[] blocks, Variant[] variants, int seed)
            {
                this.domains = domains;
                this.links = links;
                this.support = support;
                this.blocks = blocks;
                this.variants = variants;
                seedKey = Mix(unchecked((uint)seed));
                queued = new bool[domains.Length];
            }

            public AssignmentStatus Run(int limit)
            {
                for (int i = 0; i < domains.Length; i++) Schedule(i);
                if (!Propagate(record: false)) return AssignmentStatus.Unsatisfiable;

                var choices = new List<(int Node, ulong Pending, int Mark)>();
                while (true)
                {
                    int node = Next();
                    if (node < 0) return AssignmentStatus.Success;
                    choices.Add((node, domains[node], trail.Count));
                    while (true)
                    {
                        if (choices.Count == 0) return AssignmentStatus.Unsatisfiable;
                        int last = choices.Count - 1;
                        var choice = choices[last];
                        while (trail.Count > choice.Mark)
                        {
                            int end = trail.Count - 1;
                            var undo = trail[end];
                            domains[undo.Node] = undo.Previous;
                            trail.RemoveAt(end);
                        }
                        if (choice.Pending == 0)
                        {
                            choices.RemoveAt(last);
                            continue;
                        }
                        if (limit == 0) return AssignmentStatus.DecisionLimit;
                        limit--;
                        ulong one = Choose(choice.Node, choice.Pending);
                        choices[last] = (choice.Node, choice.Pending ^ one, choice.Mark);
                        Set(choice.Node, one, true);
                        if (Propagate(record: true)) break;
                    }
                }
            }

            private bool Propagate(bool record)
            {
                while (queue.Count != 0)
                {
                    int from = queue.Dequeue();
                    queued[from] = false;
                    for (int side = 0; side < 6; side++)
                    {
                        var to = links[from, side];
                        if (to.Node < 0) continue;
                        int start = (side * 6 + to.Side) * variants.Length;
                        ulong keep = 0;
                        ulong before = domains[to.Node];
                        for (ulong options = domains[from]; options != 0 && (keep & before) != before;
                            options &= options - 1)
                            keep |= support[start + OneIndex(Lowest(options))];
                        ulong after = before & keep;
                        if (after == 0)
                        {
                            while (queue.Count != 0) queued[queue.Dequeue()] = false;
                            return false;
                        }
                        if (after != before) Set(to.Node, after, record);
                    }
                }
                return true;
            }

            private void Set(int node, ulong value, bool record)
            {
                if (record) trail.Add((node, domains[node]));
                domains[node] = value;
                Schedule(node);
            }

            private void Schedule(int node)
            {
                if (queued[node]) return;
                queued[node] = true;
                queue.Enqueue(node);
            }

            private int Next()
            {
                int best = -1, fewest = 65;
                for (int i = 0; i < domains.Length; i++)
                {
                    ulong domain = domains[i];
                    if ((domain & (domain - 1)) == 0) continue;
                    int count = Count(domain);
                    if (count >= fewest) continue;
                    best = i;
                    fewest = count;
                    if (count == 2) break;
                }
                return best;
            }

            private ulong Choose(int node, ulong options)
            {
                var block = blocks[node];
                ulong slot = ((ulong)(uint)block.LotId << 32) | (uint)block.Level;
                ulong key = Mix(slot ^ seedKey);
                ulong best = 0, bestRank = ulong.MaxValue;
                for (; options != 0; options &= options - 1)
                {
                    ulong bit = Lowest(options);
                    ulong rank = Mix(key ^ unchecked((uint)variants[OneIndex(bit)].Id));
                    if (best != 0 && rank >= bestRank) continue;
                    best = bit;
                    bestRank = rank;
                }
                return best;
            }
        }

        private static ulong Mix(ulong value)
        {
            unchecked
            {
                value = (value ^ (value >> 30)) * 0xBF58476D1CE4E5B9UL;
                value = (value ^ (value >> 27)) * 0x94D049BB133111EBUL;
                return value ^ (value >> 31);
            }
        }

        private static ulong Lowest(ulong bits) => bits & unchecked(0UL - bits);

        private static int Count(ulong bits)
        {
            int n = 0;
            while (bits != 0)
            {
                n++;
                bits &= bits - 1;
            }
            return n;
        }

        private static int OneIndex(ulong bit)
        {
            int n = 0;
            if (bit > 0xffffffffUL) { n += 32; bit >>= 32; }
            if (bit > 0xffffUL) { n += 16; bit >>= 16; }
            if (bit > 0xffUL) { n += 8; bit >>= 8; }
            if (bit > 0xfUL) { n += 4; bit >>= 4; }
            if (bit > 0x3UL) { n += 2; bit >>= 2; }
            if (bit > 0x1UL) n++;
            return n;
        }
    }
}
