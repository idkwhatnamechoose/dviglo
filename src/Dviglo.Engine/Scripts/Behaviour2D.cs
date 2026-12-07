using Dviglo.Engine.Math;
using Dviglo.Engine.Runtime;
using Dviglo.Engine.Scene;

namespace Dviglo.Engine.Scripts;

[AttributeUsage(AttributeTargets.Property)]
public sealed class ExportAttribute : Attribute { }

public abstract class Behaviour2D
{
    public SceneNode Node { get; internal set; } = new();
    public InputState Input { get; internal set; } = new();

    public Vector2 BodyVelocity => Node.Body?.Velocity ?? Vector2.Zero;
    public bool IsGrounded { get; internal set; }

    public virtual void Ready() { }
    public virtual void PhysicsUpdate(float delta) { }
    public virtual void Update(float delta) { }
    public void MoveAndSlide() { /* SceneTree integrates the body after script update. */ }
}

public sealed class PlayerController : Behaviour2D
{
    [Export] public float Speed { get; set; } = 260f;
    [Export] public float JumpForce { get; set; } = 520f;

    public override void PhysicsUpdate(float delta)
    {
        if (Node.Body is null) return;
        float direction = (Input.Right ? 1 : 0) - (Input.Left ? 1 : 0);
        Node.Body.Velocity = new Vector2(direction * Speed, Node.Body.Velocity.Y);
        if (Input.Jump && IsGrounded)
            Node.Body.Velocity = new Vector2(Node.Body.Velocity.X, -JumpForce);
    }
}

public sealed class Orbiter : Behaviour2D
{
    [Export] public float Amplitude { get; set; }
    [Export] public float Frequency { get; set; } = 1f;
    private Vector2 _origin;
    private float _elapsed;

    public override void Update(float delta)
    {
        _elapsed += delta;
        Node.Position = new Vector2(_origin.X, _origin.Y + MathF.Sin(_elapsed * Frequency * MathF.Tau) * Amplitude);
    }

    internal void CaptureOrigin() => _origin = Node.Position;
}
