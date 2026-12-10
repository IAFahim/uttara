using System.Text.Json;
using Uttara.Blocks;

namespace Uttara.Cli;

internal sealed class InputError(string message) : Exception(message);
internal enum Operation { PlaceGround, GrowSide, Stack, Carve, Undo, Redo }
internal readonly record struct Edit(Operation Op, int LotId, int Level, int Edge, int Kind, string Expect);
internal sealed record AssignmentInput(Variant[] Palette, int Seed, int DecisionLimit, Pin[] Pins);
internal sealed record MapFile(Vertex[] Vertices, Lot[] Lots, Block[] Seed, Edit[] Edits, AssignmentInput? Assignment);

internal static class Protocol
{
    private const int MaxBytes = 64 * 1024 * 1024;

    internal static MapFile Read(Stream input)
    {
        using var buffer = new MemoryStream();
        byte[] chunk = new byte[65536];
        int count;
        while ((count = input.Read(chunk)) != 0)
        {
            if (buffer.Length + count > MaxBytes) throw new InputError("JSON input exceeds 64 MiB.");
            buffer.Write(chunk, 0, count);
        }
        ReadOnlyMemory<byte> data = buffer.GetBuffer().AsMemory(0, checked((int)buffer.Length));
        if (data.Span.StartsWith("\uFEFF"u8)) data = data[3..];
        using var json = JsonDocument.Parse(data, new JsonDocumentOptions { MaxDepth = 12 });
        var root = Fields(json.RootElement, "$", "version", "vertices", "lots", "seed", "edits", "assignment");
        if (Int(root, "version", "$") != 1) throw new InputError("$.version must be 1.");
        return new(
            Items(root, "vertices", "$", false, VertexOf),
            Items(root, "lots", "$", false, LotOf),
            Items(root, "seed", "$", true, BlockOf),
            Items(root, "edits", "$", true, EditOf),
            root.TryGetValue("assignment", out var assignment) ? AssignmentOf(assignment, "$.assignment") : null);
    }

    private static Vertex VertexOf(JsonElement item, string path)
    {
        var fields = Fields(item, path, "id", "x", "z");
        return new(Int(fields, "id", path), Int(fields, "x", path), Int(fields, "z", path));
    }

    private static Lot LotOf(JsonElement item, string path)
    {
        var fields = Fields(item, path, "id", "corners", "exclusions");
        var corners = Items(fields, "corners", path, false, IntValue);
        if (corners.Length != 4) throw new InputError($"{path}.corners must have four vertex IDs.");
        Exclusion exclusion = Exclusion.None;
        foreach (string label in Items(fields, "exclusions", path, true, StringValue))
        {
            Exclusion flag = label switch
            {
                "road" => Exclusion.Road, "water" => Exclusion.Water, "metro" => Exclusion.Metro,
                _ => throw new InputError($"{path}.exclusions has an unknown label.")
            };
            if ((exclusion & flag) != 0) throw new InputError($"{path}.exclusions repeats a label.");
            exclusion |= flag;
        }
        return new(Int(fields, "id", path), corners[0], corners[1], corners[2], corners[3], exclusion);
    }

    private static Block BlockOf(JsonElement item, string path)
    {
        var fields = Fields(item, path, "lotId", "level", "kind");
        return new(Int(fields, "lotId", path), Int(fields, "level", path), Int(fields, "kind", path));
    }

    private static AssignmentInput AssignmentOf(JsonElement item, string path)
    {
        var fields = Fields(item, path, "palette", "seed", "decisionLimit", "pins");
        var palette = Items(fields, "palette", path, false, VariantOf);
        if (palette.Length is < 1 or > 64) throw new InputError($"{path}.palette must have 1 to 64 variants.");
        var pins = Items(fields, "pins", path, true, PinOf);
        if (pins.Select(pin => (pin.LotId, pin.Level)).Distinct().Count() != pins.Length)
            throw new InputError($"{path}.pins must have no duplicate slot.");
        int limit = fields.TryGetValue("decisionLimit", out var value) ? IntValue(value, $"{path}.decisionLimit") : 25000;
        if (limit < 0) throw new InputError($"{path}.decisionLimit must be nonnegative.");
        return new(palette, Int(fields, "seed", path), limit, pins);
    }

    private static Variant VariantOf(JsonElement item, string path)
    {
        var fields = Fields(item, path, "id", "kind", "edges", "bottom", "top");
        var edges = Items(fields, "edges", path, false, SocketValue);
        if (edges.Length != 4) throw new InputError($"{path}.edges must have four socket codes.");
        return new(Int(fields, "id", path), Int(fields, "kind", path), edges[0], edges[1], edges[2], edges[3],
            Socket("bottom"), Socket("top"));

        byte Socket(string field) => fields.TryGetValue(field, out var socket) ? SocketValue(socket, $"{path}.{field}") : (byte)0;
    }

    private static Pin PinOf(JsonElement item, string path)
    {
        var fields = Fields(item, path, "lotId", "level", "variantId");
        return new(Int(fields, "lotId", path), Int(fields, "level", path), Int(fields, "variantId", path));
    }

    private static byte SocketValue(JsonElement item, string path)
    {
        int value = IntValue(item, path);
        return value is >= 0 and <= 255 ? (byte)value : throw new InputError($"{path} must be a socket code from 0 to 255.");
    }

    private static Edit EditOf(JsonElement item, string path)
    {
        var fields = Fields(item, path, "op", "lotId", "level", "edge", "kind", "expect");
        var op = StringValue(Require(fields, "op", path), $"{path}.op") switch
        {
            "placeGround" => Operation.PlaceGround, "growSide" => Operation.GrowSide,
            "stack" => Operation.Stack, "carve" => Operation.Carve, "undo" => Operation.Undo,
            "redo" => Operation.Redo, _ => throw new InputError($"{path}.op is unknown.")
        };
        bool lot = op is not (Operation.Undo or Operation.Redo);
        bool level = op is Operation.GrowSide or Operation.Stack or Operation.Carve;
        bool edge = op is Operation.GrowSide;
        bool kind = op is Operation.PlaceGround or Operation.GrowSide or Operation.Stack;
        var expect = fields.TryGetValue("expect", out var value) ? StringValue(value, $"{path}.expect") : "applied";
        if (op is Operation.Undo or Operation.Redo
            ? expect is not ("applied" or "noHistory")
            : expect is not ("applied" or "invalidLot" or "invalidLevel" or "invalidEdge" or "invalidKind"
                or "missingBlock" or "noNeighbor" or "occupied" or "restricted" or "wouldFloat"))
            throw new InputError($"{path}.expect is not a result for this operation.");
        return new(op, Operand("lotId", lot), Operand("level", level), Operand("edge", edge),
            Operand("kind", kind), expect);

        int Operand(string field, bool required)
        {
            if (required) return Int(fields, field, path);
            if (fields.ContainsKey(field)) throw new InputError($"{path}.{field} is invalid for this operation.");
            return 0;
        }
    }

    private static Dictionary<string, JsonElement> Fields(JsonElement item, string path, params string[] allowed)
    {
        if (item.ValueKind != JsonValueKind.Object) throw new InputError($"{path} must be an object.");
        var fields = new Dictionary<string, JsonElement>(StringComparer.Ordinal);
        foreach (var property in item.EnumerateObject())
        {
            string name;
            try { name = property.Name; }
            catch (InvalidOperationException) { throw new InputError($"{path} has a property name with invalid Unicode."); }
            if (Array.IndexOf(allowed, name) < 0) throw new InputError($"{path} has an unknown field.");
            if (!fields.TryAdd(name, property.Value)) throw new InputError($"{path}.{name} is duplicated.");
        }
        return fields;
    }

    private static JsonElement Require(Dictionary<string, JsonElement> fields, string field, string path) =>
        fields.TryGetValue(field, out var value) ? value : throw new InputError($"{path}.{field} is required.");

    private static int Int(Dictionary<string, JsonElement> fields, string field, string path) =>
        IntValue(Require(fields, field, path), $"{path}.{field}");

    private static int IntValue(JsonElement item, string path) =>
        item.ValueKind == JsonValueKind.Number && item.TryGetInt32(out int value)
            ? value : throw new InputError($"{path} must be a 32-bit integer.");

    private static string StringValue(JsonElement item, string path)
    {
        if (item.ValueKind != JsonValueKind.String) throw new InputError($"{path} must be a string.");
        try { return item.GetString()!; }
        catch (InvalidOperationException) { throw new InputError($"{path} has invalid Unicode."); }
    }

    private static T[] Items<T>(Dictionary<string, JsonElement> fields, string field, string path, bool optional,
        Func<JsonElement, string, T> parse)
    {
        if (!fields.TryGetValue(field, out var array))
        {
            if (optional) return [];
            throw new InputError($"{path}.{field} is required.");
        }
        if (array.ValueKind != JsonValueKind.Array) throw new InputError($"{path}.{field} must be an array.");
        var result = new T[array.GetArrayLength()];
        int i = 0;
        foreach (var item in array.EnumerateArray())
        {
            result[i] = parse(item, $"{path}.{field}[{i}]");
            i++;
        }
        return result;
    }
}
