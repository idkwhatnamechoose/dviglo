namespace Dviglo.Engine.Runtime;

public sealed class InputState
{
    public bool Left { get; set; }
    public bool Right { get; set; }
    public bool Up { get; set; }
    public bool Down { get; set; }
    public bool Jump { get; set; }

    public static InputState FromJson(bool left, bool right, bool up, bool down, bool jump) => new()
    {
        Left = left, Right = right, Up = up, Down = down, Jump = jump
    };
}
