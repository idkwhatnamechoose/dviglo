using Dviglo.Engine.Math;

namespace Dviglo.Engine.Rendering;

public sealed class RenderCommand
{
    public string Type { get; set; } = "rect";
    public float X { get; set; }
    public float Y { get; set; }
    public float Width { get; set; }
    public float Height { get; set; }
    public float Rotation { get; set; }
    public float Radius { get; set; }
    public string Color { get; set; } = "#ffffff";
    public float Alpha { get; set; } = 1;
    public List<Vector2>? Points { get; set; }
    public Vector2? From { get; set; }
    public Vector2? To { get; set; }
    public string? Text { get; set; }
    public float Size { get; set; }
}

public interface IRenderer
{
    void Draw(RenderCommand command);
    void Clear(string color);
    string Finish();
}

public sealed class SvgRenderer : IRenderer
{
    private readonly System.Text.StringBuilder _body = new();
    private int _width;
    private int _height;

    public SvgRenderer(int width = 1280, int height = 720) { _width = width; _height = height; }

    public void Draw(RenderCommand c)
    {
        string Fill(string color) => color;
        string Opacity() => $" fill-opacity=\"{c.Alpha:0.###}\"";
        switch (c.Type)
        {
            case "rect":
                _body.Append($"<rect x=\"{c.X - c.Width / 2:0.##}\" y=\"{c.Y - c.Height / 2:0.##}\" width=\"{c.Width:0.##}\" height=\"{c.Height:0.##}\" rx=\"{c.Radius:0.##}\" fill=\"{Fill(c.Color)}\"{Opacity()} transform=\"rotate({c.Rotation * 180 / MathF.PI:0.##} {c.X:0.##} {c.Y:0.##})\"/>");
                break;
            case "circle":
                _body.Append($"<circle cx=\"{c.X:0.##}\" cy=\"{c.Y:0.##}\" r=\"{c.Radius:0.##}\" fill=\"{Fill(c.Color)}\"{Opacity()}/>");
                break;
            case "polygon" when c.Points is not null:
                _body.Append($"<polygon points=\"{string.Join(' ', c.Points.Select(p => $"{p.X:0.##},{p.Y:0.##}"))}\" fill=\"{Fill(c.Color)}\"{Opacity()}/>");
                break;
            case "line" when c.From is not null && c.To is not null:
                _body.Append($"<line x1=\"{c.From.Value.X:0.##}\" y1=\"{c.From.Value.Y:0.##}\" x2=\"{c.To.Value.X:0.##}\" y2=\"{c.To.Value.Y:0.##}\" stroke=\"{c.Color}\" stroke-width=\"{c.Width:0.##}\"/>");
                break;
            case "text":
                _body.Append($"<text x=\"{c.X:0.##}\" y=\"{c.Y:0.##}\" fill=\"{c.Color}\" font-family=\"Inter,system-ui,sans-serif\" font-size=\"{c.Size:0.##}\" font-weight=\"600\" dominant-baseline=\"middle\">{System.Security.SecurityElement.Escape(c.Text ?? "")}</text>");
                break;
        }
        _body.AppendLine();
    }

    public void Clear(string color) => _body.AppendLine($"<rect width=\"100%\" height=\"100%\" fill=\"{color}\"/>");
    public string Finish() => $"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"{_width}\" height=\"{_height}\" viewBox=\"0 0 {_width} {_height}\">{_body}</svg>";
}
