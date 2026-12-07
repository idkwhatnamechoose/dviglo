namespace Dviglo.Engine.Math;

public readonly record struct Vector2(float X, float Y)
{
    public static Vector2 Zero => new(0, 0);
    public static Vector2 operator +(Vector2 a, Vector2 b) => new(a.X + b.X, a.Y + b.Y);
    public static Vector2 operator -(Vector2 a, Vector2 b) => new(a.X - b.X, a.Y - b.Y);
    public static Vector2 operator *(Vector2 a, float value) => new(a.X * value, a.Y * value);
    public float Length => MathF.Sqrt(X * X + Y * Y);
}
