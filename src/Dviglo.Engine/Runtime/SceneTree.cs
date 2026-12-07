using Dviglo.Engine.Math;
using Dviglo.Engine.Rendering;
using Dviglo.Engine.Scene;
using Dviglo.Engine.Scripts;

namespace Dviglo.Engine.Runtime;

public sealed class SceneTree
{
    private SceneDocument _scene = new();
    private readonly Dictionary<string, BodyState> _bodies = new();
    private readonly Dictionary<string, Orbiter> _orbiters = new();
    private float _elapsed;
    private bool _lastJump;

    private sealed class BodyState
    {
        public Vector2 Position;
        public Vector2 Previous;
        public bool Grounded;
    }

    private sealed record FlatNode(SceneNode Node, bool Visible, float X, float Y, float Rotation, float ScaleX, float ScaleY);

    public SceneDocument Load(SceneDocument source)
    {
        _scene = Clone(source);
        _bodies.Clear();
        _orbiters.Clear();
        _elapsed = 0;
        _lastJump = false;
        foreach (var item in Flatten(_scene.Nodes))
        {
            if (item.Node.Body is { IsStatic: false })
                _bodies[item.Node.Id] = new BodyState { Position = new(item.X, item.Y), Previous = new(item.X, item.Y) };
            if (item.Node.Script?.Type == "Orbiter")
            {
                var orbiter = new Orbiter
                {
                    Node = item.Node,
                    Amplitude = item.Node.Script.Amplitude,
                    Frequency = item.Node.Script.Frequency
                };
                orbiter.CaptureOrigin();
                _orbiters[item.Node.Id] = orbiter;
            }
        }
        return _scene;
    }

    public RuntimeFrame Tick(InputState input, float delta)
    {
        float dt = Math.Clamp(delta, 0, 0.04f);
        _elapsed += dt;
        var nodes = Flatten(_scene.Nodes);
        var platforms = nodes.Where(n => n.Node.Body?.IsStatic == true && n.Node.Sprite is not null).ToList();

        foreach (var item in nodes.Where(n => n.Node.Body is { IsStatic: false }))
        {
            var node = item.Node;
            if (node.Body is null || !_bodies.TryGetValue(node.Id, out var body)) continue;
            body.Previous = body.Position;

            if (node.Script?.Type == "PlayerController")
            {
                var controller = new PlayerController
                {
                    Node = node, Input = new InputState { Left = input.Left, Right = input.Right, Up = input.Up, Down = input.Down, Jump = input.Jump && !_lastJump }, Speed = node.Script.Speed, JumpForce = node.Script.JumpForce,
                    IsGrounded = body.Grounded
                };
                controller.PhysicsUpdate(dt);
            }

            body.Position += node.Body.Velocity * dt;
            if (node.Body.Gravity > 0) node.Body.Velocity = new(node.Body.Velocity.X, node.Body.Velocity.Y + node.Body.Gravity * dt);
            body.Grounded = false;

            float halfW = (node.Sprite?.Width ?? 40) / 2;
            float halfH = (node.Sprite?.Height ?? 40) / 2;
            if (node.Body.Velocity.Y >= 0)
            {
                foreach (var platform in platforms)
                {
                    float pw = platform.Node.Sprite!.Width * MathF.Abs(platform.ScaleX);
                    float ph = platform.Node.Sprite!.Height * MathF.Abs(platform.ScaleY);
                    float top = platform.Y - ph / 2;
                    bool withinX = body.Position.X + halfW > platform.X - pw / 2 && body.Position.X - halfW < platform.X + pw / 2;
                    float previousBottom = body.Previous.Y + halfH;
                    if (withinX && previousBottom <= top + 8 && body.Position.Y + halfH >= top)
                    {
                        body.Position = new(body.Position.X, top - halfH);
                        node.Body.Velocity = new(node.Body.Velocity.X, 0);
                        body.Grounded = true;
                    }
                }
            }

            body.Position = new(Math.Clamp(body.Position.X, 20, _scene.Width - 20), body.Position.Y);
            if (body.Position.Y > _scene.Height + 200) body.Position = new(100, 100);
            node.Position = body.Position;
        }

        _lastJump = input.Jump;
        foreach (var orbiter in _orbiters.Values) orbiter.Update(dt);

        return new RuntimeFrame
        {
            Runtime = "csharp",
            Commands = BuildCommands(),
            Elapsed = _elapsed
        };
    }

    public List<RenderCommand> BuildCommands()
    {
        var items = Flatten(_scene.Nodes).Where(n => n.Visible).OrderBy(n => n.Node.ZIndex).ToList();
        var commands = new List<RenderCommand>();
        foreach (var item in items)
        {
            if (item.Node.Type == "Label2D")
            {
                commands.Add(new RenderCommand { Type = "text", X = item.X, Y = item.Y, Text = item.Node.Text ?? "", Size = (item.Node.FontSize == 0 ? 24 : item.Node.FontSize) * MathF.Abs(item.ScaleY), Color = item.Node.Color ?? "#ffffff" });
            }
            else if (item.Node.Sprite is not null)
            {
                commands.AddRange(AssetCommands(item));
            }
        }
        return commands;
    }

    private List<RenderCommand> AssetCommands(FlatNode item)
    {
        var node = item.Node;
        var sprite = node.Sprite!;
        float w = sprite.Width * item.ScaleX;
        float h = sprite.Height * item.ScaleY;
        string color = sprite.Color;
        var commands = new List<RenderCommand>();
        float Cos(float angle) => MathF.Cos(angle);
        float Sin(float angle) => MathF.Sin(angle);
        Vector2 Offset(float dx, float dy) => new(item.X + dx * Cos(item.Rotation) - dy * Sin(item.Rotation), item.Y + dx * Sin(item.Rotation) + dy * Cos(item.Rotation));

        RenderCommand Rect(float width, float height, float dx, float dy, string fill, float radius = 0, float alpha = 1)
        {
            var p = Offset(dx, dy);
            return new RenderCommand { Type = "rect", X = p.X, Y = p.Y, Width = width, Height = height, Rotation = item.Rotation, Color = fill, Radius = radius, Alpha = alpha };
        }
        RenderCommand Circle(float radius, float dx, float dy, string fill, float alpha = 1)
        {
            var p = Offset(dx, dy);
            return new RenderCommand { Type = "circle", X = p.X, Y = p.Y, Radius = radius, Color = fill, Alpha = alpha };
        }
        RenderCommand Poly((float X, float Y)[] points, string fill, float alpha = 1) => new()
        {
            Type = "polygon", Color = fill, Alpha = alpha,
            Points = points.Select(p => Offset(p.X, p.Y)).ToList()
        };

        if (sprite.AssetId == "background")
        {
            commands.Add(Rect(1280, 720, 0, 0, "#111d31"));
            var random = new Random(42);
            for (int i = 0; i < 70; i++)
            {
                float sx = (float)random.NextDouble() * 1280 - 640;
                float sy = (float)random.NextDouble() * 390 - 360;
                commands.Add(Circle(0.7f + (float)random.NextDouble() * 1.4f, sx, sy, i % 5 == 0 ? "#9be8df" : "#8ba7c7", 0.25f + (float)random.NextDouble() * 0.55f));
            }
            commands.Add(Circle(54, 405, -202, "#c9f7e8", 0.09f));
            commands.Add(Circle(42, 405, -202, "#d8fff2", 0.13f));
            commands.Add(Circle(31, 405, -202, "#e4fff6", 0.95f));
            commands.Add(Circle(8, 394, -212, "#b9e7dc", 0.55f));
            commands.Add(Circle(5, 416, -193, "#b9e7dc", 0.45f));
            commands.Add(Poly(new[] { (-680, 330), (-460, 60), (-250, 230), (-40, -10), (180, 270), (400, 30), (680, 330) }, "#1a3147"));
            commands.Add(Poly(new[] { (-680, 360), (-430, 170), (-210, 320), (40, 130), (300, 330), (540, 160), (680, 300), (680, 400), (-680, 400) }, "#173042"));
            commands.Add(Poly(new[] { (-680, 400), (-400, 270), (-140, 390), (160, 240), (460, 390), (680, 290), (680, 450), (-680, 450) }, "#142d3b"));
            commands.Add(Rect(1280, 330, 0, 165, "#102635", 0, 0.6f));
            return commands;
        }
        if (sprite.AssetId == "player")
        {
            commands.Add(Circle(w * 0.72f, 0, 2, "#ff9256", 0.07f));
            commands.Add(Rect(w, h, 0, 4, "#09131e", 11, 0.45f));
            commands.Add(Rect(w, h, 0, 0, "#ef7847", 10));
            commands.Add(Rect(w - 8, h - 10, 0, -2, "#ffa267", 7));
            commands.Add(Rect(w * 0.62f, 12, -w * 0.12f, -h * 0.12f, "#172435", 4));
            commands.Add(Rect(5, 7, -w * 0.05f, -h * 0.12f, "#c9fff4", 2));
            commands.Add(Rect(5, 7, w * 0.2f, -h * 0.12f, "#c9fff4", 2));
            commands.Add(Rect(w * 0.8f, 5, 0, h * 0.27f, "#b84d35", 2));
            commands.Add(Rect(w * 0.25f, h * 0.22f, -w * 0.31f, h * 0.37f, "#29384a", 3));
            commands.Add(Rect(w * 0.25f, h * 0.22f, w * 0.31f, h * 0.37f, "#29384a", 3));
            return commands;
        }
        if (sprite.AssetId == "platform")
        {
            commands.Add(Rect(w, h, 0, 5, "#07151f", 9, 0.5f));
            commands.Add(Rect(w, h, 0, 0, "#284b4b", 8));
            commands.Add(Rect(w, MathF.Min(10, h * 0.28f), 0, -h / 2 + 5, "#69d6ae", 5));
            commands.Add(Rect(w - 8, h - 15, 0, 5, "#315a55", 5, 0.9f));
            int count = Math.Max(2, (int)MathF.Floor(w / 42));
            for (int i = 0; i < count; i++)
            {
                float gx = -w / 2 + 22 + i * (w - 44) / Math.Max(1, count - 1);
                commands.Add(Poly(new[] { (gx - 5, -h / 2 + 5), (gx, -h / 2 - 5), (gx + 3, -h / 2 + 5) }, "#8ce7bb"));
            }
            return commands;
        }
        if (sprite.AssetId == "crystal")
        {
            commands.Add(Circle(w * 0.9f, 0, 0, "#69e5ff", 0.08f));
            commands.Add(Poly(new[] { (-w * 0.38f, h * 0.45f), (-w * 0.5f, -h * 0.05f), (-w * 0.16f, -h * 0.5f), (w * 0.28f, -h * 0.42f), (w * 0.48f, h * 0.05f), (w * 0.2f, h * 0.45f) }, "#4fd8f2"));
            commands.Add(Poly(new[] { (-w * 0.16f, -h * 0.5f), (w * 0.02f, h * 0.4f), (-w * 0.38f, h * 0.45f), (-w * 0.5f, -h * 0.05f) }, "#a4f4ff"));
            return commands;
        }
        if (sprite.AssetId == "tree")
        {
            commands.Add(Rect(10, h * 0.28f, 0, h * 0.36f, "#5b4650", 3));
            commands.Add(Poly(new[] { (-w * 0.5f, h * 0.18f), (0, -h * 0.5f), (w * 0.5f, h * 0.18f) }, "#2f7e70"));
            commands.Add(Poly(new[] { (-w * 0.4f, -h * 0.02f), (0, -h * 0.64f), (w * 0.4f, -h * 0.02f) }, "#3f9f83"));
            commands.Add(Poly(new[] { (-w * 0.3f, -h * 0.22f), (0, -h * 0.78f), (w * 0.3f, -h * 0.22f) }, "#55b99a"));
            return commands;
        }
        commands.Add(Rect(w, h, 0, 0, color, 6));
        return commands;
    }

    private static IEnumerable<FlatNode> Flatten(IEnumerable<SceneNode> nodes, bool parentVisible = true, float parentX = 0, float parentY = 0, float parentRotation = 0, float parentScaleX = 1, float parentScaleY = 1)
    {
        foreach (var node in nodes)
        {
            bool visible = parentVisible && node.Visible;
            float rotation = parentRotation + node.Rotation;
            float scaleX = parentScaleX * node.Scale.X;
            float scaleY = parentScaleY * node.Scale.Y;
            float cos = MathF.Cos(parentRotation), sin = MathF.Sin(parentRotation);
            float x = parentX + node.Position.X * cos - node.Position.Y * sin;
            float y = parentY + node.Position.X * sin + node.Position.Y * cos;
            yield return new FlatNode(node, visible, x, y, rotation, scaleX, scaleY);
            foreach (var child in Flatten(node.Children, visible, x, y, rotation, scaleX, scaleY)) yield return child;
        }
    }

    private static SceneDocument Clone(SceneDocument source)
    {
        var json = System.Text.Json.JsonSerializer.Serialize(source, JsonOptions);
        return System.Text.Json.JsonSerializer.Deserialize<SceneDocument>(json, JsonOptions) ?? new SceneDocument();
    }

    private static readonly System.Text.Json.JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = System.Text.Json.JsonNamingPolicy.CamelCase
    };
}

public sealed class RuntimeFrame
{
    public string Runtime { get; set; } = "csharp";
    public List<RenderCommand> Commands { get; set; } = new();
    public float Elapsed { get; set; }
}
EOF
cat > src/Dviglo.Runner/Dviglo.Runner.csproj <<'EOF'
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>Exe</OutputType>
    <TargetFramework>net8.0</TargetFramework>
    <ImplicitUsings>enable</ImplicitUsings>
    <Nullable>enable</Nullable>
    <RootNamespace>Dviglo.Runner</RootNamespace>
  </PropertyGroup>
  <ItemGroup>
    <ProjectReference Include="../Dviglo.Engine/Dviglo.Engine.csproj" />
  </ItemGroup>
</Project>
EOF
cat > src/Dviglo.Runner/Program.cs <<'EOF'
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
    try
    {
        var request = JsonSerializer.Deserialize<RuntimeRequest>(line, options);
        if (request is null) continue;
        string session = string.IsNullOrWhiteSpace(request.Session) ? "default" : request.Session;
        if (request.Op == "reset")
        {
            sessions.Remove(session);
            Console.WriteLine(JsonSerializer.Serialize(new { runtime = "csharp", commands = new List<object>(), elapsed = 0 }, options));
            continue;
        }
        if (!sessions.TryGetValue(session, out var tree) || request.Op == "load" || request.Scene is not null)
        {
            tree = new SceneTree();
            if (request.Scene is not null) tree.Load(request.Scene);
            sessions[session] = tree;
        }
        var frame = tree.Tick(request.Input ?? new InputState(), request.Delta);
        Console.WriteLine(JsonSerializer.Serialize(frame, options));
    }
    catch (Exception error)
    {
        Console.WriteLine(JsonSerializer.Serialize(new { error = error.Message }, options));
    }
    Console.Out.Flush();
}

public sealed class RuntimeRequest
{
    public string Op { get; set; } = "tick";
    public string? Session { get; set; }
    public SceneDocument? Scene { get; set; }
    public InputState? Input { get; set; }
    public float Delta { get; set; } = 1f / 60f;
}
EOF