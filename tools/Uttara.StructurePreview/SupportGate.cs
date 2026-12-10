using Uttara.Blocks;

public sealed class SupportGate
{
    const int Levels = 10;
    readonly int[][] edges;
    readonly int[] seen, queue;
    int epoch;

    public SupportGate(Topology topology, int[] ids)
    {
        var indexes = ids.Select((id,i) => (id,i)).ToDictionary(p=>p.id,p=>p.i);
        edges = new int[ids.Length][];
        for (var i=0; i<ids.Length; i++)
        {
            if (!topology.TryGetLot(ids[i], out var lot) || lot.Exclusion != Exclusion.None) throw new ArgumentException("Invalid preview lot.");
            edges[i] = Enumerable.Range(0,4).Select(edge=>topology.Neighbor(ids[i],edge)).OfType<int>().Where(indexes.ContainsKey).Select(id=>indexes[id]*Levels).ToArray();
        }
        seen = new int[checked(ids.Length*Levels)];
        queue = new int[seen.Length];
    }

    public bool Permits(int[] before, int slot, int kind)
    {
        if ((uint)slot >= (uint)seen.Length || kind is <0 or >6 || before.Length != seen.Length) return false;
        var previous=before[slot];
        if (previous==kind) return false;
        var old=Unsupported(before);
        before[slot]=kind;
        try
        {
            Flood(before);
            for (var i=0; i<before.Length; i++)
                if (Structural(before[i]) && seen[i]!=epoch && !old[i])
                    return false;
            return true;
        }
        finally { before[slot]=previous; }
    }

    public bool[] Unsupported(int[] voxels)
    {
        if (voxels.Length!=seen.Length) throw new ArgumentException("Wrong preview draft size.");
        Flood(voxels);
        var result = new bool[voxels.Length];
        for (var i=0; i<result.Length; i++) result[i]=Structural(voxels[i]) && seen[i]!=epoch;
        return result;
    }

    static bool Structural(int kind)=>kind is >=1 and <=4;

    void Flood(int[] voxels)
    {
        if (epoch==int.MaxValue) { Array.Clear(seen); epoch=0; }
        epoch++;
        var read=0;
        var tail=0;
        void Visit(int slot)
        {
            if (seen[slot]==epoch || !Structural(voxels[slot])) return;
            seen[slot]=epoch;
            queue[tail++]=slot;
        }
        for (var i=0; i<voxels.Length; i+=Levels) Visit(i);
        while (read<tail)
        {
            var slot=queue[read++];
            var level=slot%Levels;
            if (level>0) Visit(slot-1);
            if (level<Levels-1) Visit(slot+1);
            foreach (var neighbor in edges[slot/Levels]) Visit(neighbor+level);
        }
    }
}
