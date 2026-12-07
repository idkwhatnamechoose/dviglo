using Dviglo.Engine.Math;

namespace Dviglo.Engine.Scene;

/// <summary>A small procedural scene that can be used without the editor.</summary>
public static class NeonMeadowScene
{
    public static SceneDocument Create()
    {
        var scene = new SceneDocument { Name = "Neon Meadow", Width = 1280, Height = 720, Background = "#111d31" };
        var world = Node("World", "Node2D");
        world.Children.Add(Node("Background", "Sprite2D", sprite: Sprite("background", "#273f63", 1280, 720), zIndex: -100));

        var platforms = Node("Platforms", "Node2D");
        platforms.Children.Add(StaticBody("Ground", 640, 632, 1280, 88));
        platforms.Children.Add(StaticBody("Platform_Left", 300, 500, 270, 42));
        platforms.Children.Add(StaticBody("Platform_Right", 930, 430, 330, 42));
        platforms.Children.Add(StaticBody("Floating_Island", 665, 315, 210, 38));
        world.Children.Add(platforms);

        var decorations = Node("Decorations", "Node2D");
        decorations.Children.Add(Node("Pine_01", "Sprite2D", 155, 632, Sprite("tree", "#3f9f83", 92, 132)));
        decorations.Children.Add(Node("Pine_02", "Sprite2D", 1110, 632, Sprite("tree", "#3f9f83", 112, 160)));
        decorations.Children.Add(Node("Crystal", "Sprite2D", 935, 386, Sprite("crystal", "#69e5ff", 34, 52), 2,
            new ScriptData { Type = "Orbiter", Amplitude = 7, Frequency = 1.8f }));
        world.Children.Add(decorations);

        var player = Node("Player", "CharacterBody2D", 285, 448, Sprite("player", "#ff9256", 48, 56), 5,
            new ScriptData { Type = "PlayerController", Speed = 260, JumpForce = 520 });
        player.Body = new BodyData { Gravity = 1200 };
        world.Children.Add(player);

        world.Children.Add(Node("Title", "Label2D", 64, 92, text: "AURORA VALLEY", fontSize: 38, color: "#d9f8ef", zIndex: 4));
        world.Children.Add(Node("Subtitle", "Label2D", 66, 132, text: "Собери кристаллы. Найди свой путь.", fontSize: 18, color: "#84b9b2", zIndex: 4));
        world.Children.Add(Node("Camera2D", "Camera2D", 640, 360));
        scene.Nodes.Add(world);
        return scene;
    }

    private static SceneNode StaticBody(string name, float x, float y, float width, float height) =>
        Node(name, "StaticBody2D", x, y, Sprite("platform", "#69d6ae", width, height), body: new BodyData { IsStatic = true });

    private static SceneNode Node(
        string name,
        string type,
        float x = 0,
        float y = 0,
        SpriteData? sprite = null,
        int zIndex = 0,
        ScriptData? script = null,
        string? text = null,
        float fontSize = 24,
        string? color = null,
        BodyData? body = null) => new()
    {
        Id = Guid.NewGuid().ToString("N"),
        Name = name,
        Type = type,
        Position = new Vector2(x, y),
        Sprite = sprite,
        Script = script,
        Text = text,
        FontSize = fontSize,
        Color = color,
        Body = body,
        ZIndex = zIndex
    };

    private static SpriteData Sprite(string assetId, string color, float width, float height) => new()
    {
        AssetId = assetId, Color = color, Width = width, Height = height
    };
}
