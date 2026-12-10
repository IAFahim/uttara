using System;
using System.Collections.Generic;

namespace Uttara.Blocks
{
    public sealed class Board
    {
        public const int MaxLevel = 127;

        readonly Dictionary<ulong, Block> blocks = new Dictionary<ulong, Block>();
        readonly Stack<(Block Block, bool Added)> undo = new Stack<(Block, bool)>();
        readonly Stack<(Block Block, bool Added)> redo = new Stack<(Block, bool)>();

        public Topology Topology { get; }

        public Board(Topology topology, IEnumerable<Block>? seed = null)
        {
            Topology = topology ?? throw new ArgumentNullException(nameof(topology));
            if (seed is null) return;
            foreach (var block in seed)
            {
                var result = CanPlace(block);
                if (!result.Applied) throw new ArgumentException($"Invalid seed slot {block.LotId}:{block.Level}: {result.Code}.", nameof(seed));
                blocks.Add(Key(block.LotId, block.Level), block);
            }
            if (!SeedIsGrounded()) throw new ArgumentException("Seed contains a component without an occupied ground slot.", nameof(seed));
        }

        public Block[] Snapshot()
        {
            var result = new Block[blocks.Count];
            blocks.Values.CopyTo(result, 0);
            Array.Sort(result, (a, b) =>
            {
                var order = a.LotId.CompareTo(b.LotId);
                return order != 0 ? order : a.Level.CompareTo(b.Level);
            });
            return result;
        }

        public EditResult PlaceGround(int lotId, int kind) => Add(new Block(lotId, 0, kind));

        public EditResult GrowSide(int lotId, int level, int edge, int kind)
        {
            if ((uint)edge >= 4) return new EditResult(EditCode.InvalidEdge);
            var source = Occupied(lotId, level);
            if (!source.Applied) return source;
            var neighbor = Topology.Neighbor(lotId, edge);
            return neighbor.HasValue ? Add(new Block(neighbor.Value, level, kind)) : new EditResult(EditCode.NoNeighbor);
        }

        public EditResult Stack(int lotId, int level, int kind)
        {
            var source = Occupied(lotId, level);
            if (!source.Applied) return source;
            return level == MaxLevel ? new EditResult(EditCode.InvalidLevel) : Add(new Block(lotId, level + 1, kind));
        }

        public EditResult Carve(int lotId, int level)
        {
            var source = Occupied(lotId, level);
            if (!source.Applied) return source;
            var key = Key(lotId, level);
            if (!CanRemove(key)) return new EditResult(EditCode.WouldFloat);
            Commit(blocks[key], false);
            return new EditResult(EditCode.Applied);
        }

        public bool Undo() => Replay(undo, redo, false);
        public bool Redo() => Replay(redo, undo, true);

        EditResult Add(Block block)
        {
            var result = CanPlace(block);
            if (result.Applied) Commit(block, true);
            return result;
        }

        EditResult CanPlace(Block block)
        {
            if (!Topology.TryGetLot(block.LotId, out var lot)) return new EditResult(EditCode.InvalidLot);
            if ((uint)block.Level > MaxLevel) return new EditResult(EditCode.InvalidLevel);
            if (block.Kind < 0) return new EditResult(EditCode.InvalidKind);
            if (lot.Exclusion != Exclusion.None) return new EditResult(EditCode.Restricted, lot.Exclusion);
            return new EditResult(blocks.ContainsKey(Key(block.LotId, block.Level)) ? EditCode.Occupied : EditCode.Applied);
        }

        EditResult Occupied(int lotId, int level)
        {
            if (!Topology.TryGetLot(lotId, out _)) return new EditResult(EditCode.InvalidLot);
            if ((uint)level > MaxLevel) return new EditResult(EditCode.InvalidLevel);
            return new EditResult(blocks.ContainsKey(Key(lotId, level)) ? EditCode.Applied : EditCode.MissingBlock);
        }

        void Commit(Block block, bool added)
        {
            Apply(block, added);
            undo.Push((block, added));
            redo.Clear();
        }

        bool Replay(Stack<(Block Block, bool Added)> source, Stack<(Block Block, bool Added)> target, bool forward)
        {
            if (!source.TryPop(out var change)) return false;
            Apply(change.Block, change.Added == forward);
            target.Push(change);
            return true;
        }

        void Apply(Block block, bool add)
        {
            var key = Key(block.LotId, block.Level);
            if (add) blocks.Add(key, block);
            else blocks.Remove(key);
        }

        bool SeedIsGrounded()
        {
            var visited = new HashSet<ulong>();
            var queue = new Queue<ulong>();
            foreach (var entry in blocks)
                if (entry.Value.Level == 0)
                {
                    visited.Add(entry.Key);
                    queue.Enqueue(entry.Key);
                }
            Flood(queue, visited, 0);
            return visited.Count == blocks.Count;
        }

        bool CanRemove(ulong removed)
        {
            Span<ulong> neighbors = stackalloc ulong[6];
            var count = NeighborKeys(removed, neighbors);
            var visited = new HashSet<ulong>();
            var queue = new Queue<ulong>();
            for (var i = 0; i < count; i++)
            {
                var adjacent = neighbors[i];
                if (!blocks.ContainsKey(adjacent) || !visited.Add(adjacent)) continue;
                queue.Enqueue(adjacent);
                if (!Flood(queue, visited, removed)) return false;
            }
            return true;
        }

        bool Flood(Queue<ulong> queue, HashSet<ulong> visited, ulong removed)
        {
            Span<ulong> neighbors = stackalloc ulong[6];
            var grounded = false;
            while (queue.Count != 0)
            {
                var current = queue.Dequeue();
                if ((uint)current == 0) grounded = true;
                var count = NeighborKeys(current, neighbors);
                for (var i = 0; i < count; i++)
                {
                    var next = neighbors[i];
                    if (next != removed && blocks.ContainsKey(next) && visited.Add(next)) queue.Enqueue(next);
                }
            }
            return grounded;
        }

        int NeighborKeys(ulong key, Span<ulong> output)
        {
            var lot = (int)(key >> 32);
            var level = (int)(uint)key;
            var count = 0;
            if (level != 0) output[count++] = Key(lot, level - 1);
            if (level < MaxLevel) output[count++] = Key(lot, level + 1);
            for (var edge = 0; edge < 4; edge++)
                if (Topology.Neighbor(lot, edge) is int adjacent) output[count++] = Key(adjacent, level);
            return count;
        }

        static ulong Key(int lot, int level) => ((ulong)(uint)lot << 32) | (uint)level;
    }
}
