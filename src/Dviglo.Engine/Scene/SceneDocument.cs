namespace Dviglo.Engine.Scene;

public sealed class SceneDocument
{
    public string Name { get; set; } = "Untitled";
    public int Width { get; set; } = 1280;
    public int Height { get; set; } = 720;
    public string Background { get; set; } = "#111d31";
    public List<SceneNode> Nodes { get; set; } = new();
}

public sealed class SceneNode
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string Name { get; set; } = "Node2D";
    public string Type { get; set; } = "Node2D";
    public bool Visible { get; set; } = true;
    public bool Locked { get; set; }
    public Vector2 Position { get; set; }
    public float Rotation { get; set; }
    public Vector2 Scale { get; set; } = new(1, 1);
    public int ZIndex { get; set; }
    public SpriteData? Sprite { get; set; }
    public BodyData? Body { get; set; }
    public ScriptData? Script { get; set; }
    public string? Text { get; set; }
    public float FontSize { get; set; } = 24;
    public string? Color { get; set; }
    public List<SceneNode> Children { get; set; } = new();
}

public sealed class SpriteData
{
    public string AssetId { get; set; } = "platform";
    public string Color { get; set; } = "#69d6ae";
    public float Width { get; set; } = 160;
    public float Height { get; set; } = 40;
}

public sealed class BodyData
{
    public Vector2 Velocity { get; set; }
    public float Gravity { get; set; }
    public bool IsStatic { get; set; }
}

public sealed class ScriptData
{
    public string Type { get; set; } = "None";
    public float Speed { get; set; } = 260;
    public float JumpForce { get; set; } = 520;
    public float Amplitude { get; set; }
    public float Frequency { get; set; } = 1;
}
