using System.Runtime.InteropServices.JavaScript;
using System.Runtime.Versioning;
using Uttara.Blocks;
[assembly: SupportedOSPlatform("browser")]
public static partial class Adapter
{
    static SupportGate? gate;
    public static void Main() { }

    [JSExport]
    public static void Setup(int[] vertices,int[] lots,int[] ids)
    {
        var topo=new Topology(
            Enumerable.Range(0,vertices.Length/3).Select(i=>new Vertex(vertices[i*3],vertices[i*3+1],vertices[i*3+2])),
            Enumerable.Range(0,lots.Length/5).Select(i=>new Lot(lots[i*5],lots[i*5+1],lots[i*5+2],lots[i*5+3],lots[i*5+4])));
        gate=new(topo,ids);
    }

    [JSExport]
    public static bool Permits(int[] before,int slot,int kind)=>gate!.Permits(before,slot,kind);

    [JSExport]
    public static int Detached(int[] rows)=>gate!.Unsupported(rows).Count(x=>x);
}
