//! Пример: игрок-куб идёт вправо по нажатой клавише D, встречает стену и получает событие.
//!
//! Запуск: `cargo run -p basic-game` (из папки rust/).
//! Ввод симулируется: D удерживается первые 90 шагов.

use dviglo_core::prelude::*;

fn main() {
    let mut engine = Engine::new();

    // Игрок: куб с рендером и коллайдером.
    let player = engine.ctx.scene.create_entity();
    engine.ctx.scene.add(player, MeshRenderer { color: Color::rgb(0.2, 0.6, 1.0) });
    engine.ctx.scene.add(player, BoxCollider { half_extents: Vec3::new(0.5, 0.5, 0.5) });

    // Стена справа.
    let wall = engine.ctx.scene.create_entity();
    engine.ctx.scene.add(wall, MeshRenderer { color: Color::rgb(0.5, 0.5, 0.5) });
    engine.ctx.scene.add(wall, BoxCollider { half_extents: Vec3::new(0.5, 2.0, 2.0) });
    engine.ctx.scene.transform_mut(wall).unwrap().position = Vec3::new(4.0, 0.0, 0.0);

    // Система движения: скорость 3 единицы в секунду по оси X.
    let mut touched_wall = false;
    engine.add_system(move |ctx: &mut Context| {
        let dir = ctx.input.axis(Key::A, Key::D);
        let dt = ctx.time.delta;
        if let Some(t) = ctx.scene.transform_mut(player) {
            t.position.x += dir * 3.0 * dt;
        }
        if !touched_wall {
            let hit = find_collisions(&ctx.scene)
                .iter()
                .any(|c| c.a == player || c.b == player);
            if hit {
                touched_wall = true;
                ctx.log("Игрок столкнулся со стеной");
            }
        }
    });

    let mut renderer = DrawList::default();
    // 120 шагов по 1/60 с = 2 с: D удерживается первые 90 шагов (1.5 с), затем отпускается.
    for step in 0..120 {
        if step == 0 {
            engine.ctx.input.press_key(Key::D);
        }
        if step == 90 {
            engine.ctx.input.release_key(Key::D);
        }
        engine.tick(1.0 / 60.0);
        for line in engine.ctx.take_logs() {
            println!("[шаг {:>3}] {}", engine.ctx.time.frame, line);
        }
    }

    engine.render(&mut renderer);
    let x = engine.ctx.scene.transform(player).unwrap().position.x;
    println!("Позиция игрока: x = {:.2}", x);
    println!("Команд отрисовки: {}", renderer.commands.len());
}
