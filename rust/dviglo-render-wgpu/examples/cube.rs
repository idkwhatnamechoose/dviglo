//! Демо: три вращающихся куба и камера, которой можно управлять WASD.
//!
//! Запуск: `cargo run --example cube` (из каталога `rust/dviglo-render-wgpu`).

use dviglo_core::prelude::*;
use dviglo_render_wgpu::{run, WindowConfig};

fn main() {
    let mut engine = Engine::new();

    let camera = engine.ctx.scene.create_entity();
    engine.ctx.scene.add(camera, Camera::default());
    engine.ctx.scene.transform_mut(camera).unwrap().position = Vec3::new(0.0, 1.5, 9.0);

    let colors = [
        Color::rgb(1.0, 0.35, 0.2),
        Color::rgb(0.25, 0.85, 0.45),
        Color::rgb(0.3, 0.55, 1.0),
    ];
    for (i, color) in colors.iter().enumerate() {
        let e = engine.ctx.scene.create_entity();
        engine.ctx.scene.add(e, MeshRenderer { color: *color });
        engine.ctx.scene.transform_mut(e).unwrap().position =
            Vec3::new(i as f32 * 3.0 - 3.0, 0.0, 0.0);
    }

    engine.add_system(move |ctx: &mut Context| {
        let dt = ctx.time.delta;

        // Кубы вращаются вокруг вертикальной оси.
        let spin = Quat::from_axis_angle(Vec3::new(0.0, 1.0, 0.0), ctx.time.total);
        for e in ctx.scene.entities_with::<MeshRenderer>() {
            if let Some(t) = ctx.scene.transform_mut(e) {
                t.rotation = spin;
            }
        }

        // Камера: WASD — движение по плоскости, Q/E — вверх/вниз.
        let speed = 4.0 * dt;
        let move_x = ctx.input.axis(Key::A, Key::D);
        let move_z = ctx.input.axis(Key::W, Key::S);
        let move_y = ctx.input.axis(Key::Q, Key::E);
        if let Some(t) = ctx.scene.transform_mut(camera) {
            t.position.x += move_x * speed;
            t.position.z += move_z * speed;
            t.position.y += move_y * speed;
        }
    });

    let config = WindowConfig {
        title: "Dviglo — демо куба".to_string(),
        width: 1280,
        height: 720,
    };
    if let Err(e) = run(engine, config) {
        eprintln!("Ошибка: {e}");
        std::process::exit(1);
    }
}
