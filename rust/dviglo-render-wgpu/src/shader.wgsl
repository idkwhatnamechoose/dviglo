// Общие глобальные данные кадра: матрица проекция * вид.
struct Globals {
    view_proj: mat4x4<f32>,
};

@group(0) @binding(0) var<uniform> globals: Globals;

struct VsIn {
    // Вершина меша (слот 0).
    @location(0) position: vec3<f32>,
    @location(1) normal: vec3<f32>,
    // Экземпляр (слот 1): мировая матрица по столбцам и цвет.
    @location(2) model_c0: vec4<f32>,
    @location(3) model_c1: vec4<f32>,
    @location(4) model_c2: vec4<f32>,
    @location(5) model_c3: vec4<f32>,
    @location(6) color: vec4<f32>,
};

struct VsOut {
    @builtin(position) clip: vec4<f32>,
    @location(0) color: vec4<f32>,
    @location(1) normal: vec3<f32>,
};

@vertex
fn vs_main(i: VsIn) -> VsOut {
    let model = mat4x4<f32>(i.model_c0, i.model_c1, i.model_c2, i.model_c3);
    let world = model * vec4<f32>(i.position, 1.0);

    var o: VsOut;
    o.clip = globals.view_proj * world;
    o.color = i.color;
    o.normal = normalize((model * vec4<f32>(i.normal, 0.0)).xyz);
    return o;
}

@fragment
fn fs_main(i: VsOut) -> @location(0) vec4<f32> {
    // Один направленный свет плюс рассеянная составляющая.
    let light_dir = normalize(vec3<f32>(0.4, 1.0, 0.6));
    let diffuse = max(dot(normalize(i.normal), light_dir), 0.0);
    let shade = 0.3 + 0.7 * diffuse;
    return vec4<f32>(i.color.rgb * shade, i.color.a);
}
