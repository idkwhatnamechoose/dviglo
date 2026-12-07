using System.Text.Json;
using Dviglo.Engine.Runtime;
using Dviglo.Engine.Scene;

var options = new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };
var sessions = new Dictionary<string, SceneTree>();
Console.WriteLine(JsonSerializer.Serialize(new { ready = true }, options));
Console.Out.Flush();

string? line;
while ((line = Console.ReadLine()) is not null)
{
    int requestId = 0;
    try
    {
        var request = JsonSerializer.Deserialize<RuntimeRequest>(line, options);
        if (request is null) continue;
        requestId = request.Id;
        string session = string.IsNullOrWhiteSpace(request.Session) ? "default" : request.Session;
        if (request.Op == "reset")
        {
            sessions.Remove(session);
            Console.WriteLine(JsonSerializer.Serialize(new { id = requestId, runtime = "csharp", commands = new List<object>(), elapsed = 0 }, options));
            continue;
        }
        if (!sessions.TryGetValue(session, out var tree) || request.Op == "load")
        {
            tree = new SceneTree();
            if (request.Scene is not null) tree.Load(request.Scene);
            sessions[session] = tree;
        }
        var frame = tree.Tick(request.Input ?? new InputState(), request.Delta);
        Console.WriteLine(JsonSerializer.Serialize(new { id = requestId, runtime = frame.Runtime, commands = frame.Commands, elapsed = frame.Elapsed }, options));
    }
    catch (Exception error)
    {
        Console.WriteLine(JsonSerializer.Serialize(new { id = requestId, error = error.Message }, options));
    }
    Console.Out.Flush();
}

public sealed class RuntimeRequest
{
    public int Id { get; set; }
    public string Op { get; set; } = "tick";
    public string? Session { get; set; }
    public SceneDocument? Scene { get; set; }
    public InputState? Input { get; set; }
    public float Delta { get; set; } = 1f / 60f;
}
