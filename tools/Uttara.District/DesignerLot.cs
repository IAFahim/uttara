using System.Text.Json;
using System.Text.Json.Serialization;

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
sealed record DesignerLot(string Handle, string Face, string[] Corners, double[][] Points)
{
    public static Cell[] Read(string path)
    {
        var format = new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase, AllowDuplicateProperties = false };
        var lots = JsonSerializer.Deserialize<DesignerLot?[]>(File.ReadAllBytes(path), format);
        if (lots is not { Length: > 0 }) throw new InvalidDataException("Missing designer lots");
        return lots.Select(q => q is not null && !string.IsNullOrWhiteSpace(q.Face) && !string.IsNullOrWhiteSpace(q.Handle) &&
                q.Corners is { Length: 4 } && q.Corners.All(k => !string.IsNullOrWhiteSpace(k)) &&
                q.Points is { Length: 4 } && q.Points.All(p => p is { Length: 2 } && p.All(double.IsFinite))
            ? new Cell(q.Handle, q.Face, q.Corners, q.Points, false, null, 0, null)
            : throw new InvalidDataException("Invalid designer lot")).ToArray();
    }
}
