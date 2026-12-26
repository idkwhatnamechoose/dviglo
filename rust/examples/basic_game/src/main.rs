//! 🔥 Basic Game — пример игры на Dviglo Engine (Rust)
//!
//! Демонстрирует:
//! - Создание компонентов через #[game_component]
//! - Систему сущностей (ECS)
//! - Управление вводом
//! - Физику и коллизии
//! - Спавн и уничтожение объектов
//! - Работу со временем и математикой

use dviglo_core::prelude::*;
use dviglo_core::scene::{Component, Entity};
use dviglo_core::engine::Context;
use dviglo_core::math::Vec3;
use dviglo_macros::game_component;

// === Компоненты игры ===

#[game_component]
struct Player {
    speed: f32,
    health: i32,
    max_health: i32,
    jump_force: f32,
    is_grounded: bool,
}

impl Player {
    fn on_start(&mut self, ctx: &mut Context) {
        ctx.log(&format!("Player spawned! Health: {}/{}", self.health, self.max_health));
    }

    fn on_update(&mut self, ctx: &mut Context, dt: f32) {
        let input = ctx.input();

        // Движение
        let mut mx = 0.0f32;
        let mut mz = 0.0f32;

        if input.key_down(Key::W) { mz -= 1.0; }
        if input.key_down(Key::S) { mz += 1.0; }
        if input.key_down(Key::A) { mx -= 1.0; }
        if input.key_down(Key::D) { mx += 1.0; }

        // Нормализация диагонального движения
        let len = (mx * mx + mz * mz).sqrt();
        if len > 0.0 {
            mx /= len;
            mz /= len;
        }

        // Применяем движение
        let dx = mx * self.speed * dt;
        let dz = mz * self.speed * dt;

        ctx.log(&format!("Move: ({:.2}, {:.2}) speed={}", dx, dz, self.speed));

        // Прыжок
        if input.key_pressed(Key::Space) && self.is_grounded {
            ctx.log("Jump!");
            self.is_grounded = false;
        }

        // Регенерация здоровья
        if self.health < self.max_health {
            self.health = (self.health + 1).min(self.max_health);
        }
    }

    fn on_collision(&mut self, ctx: &mut Context, other: Entity) {
        if other.has_tag("enemy") {
            self.health -= 10;
            ctx.log(&format!("Player hit by enemy! Health: {}", self.health));

            if self.health <= 0 {
                ctx.log("Game Over! Respawning...");
                self.health = self.max_health;
            }
        }
        if other.has_tag("coin") {
            ctx.log("Coin collected!");
        }
    }

    fn take_damage(&mut self, amount: i32) {
        self.health -= amount;
        if self.health < 0 { self.health = 0; }
    }

    fn heal(&mut self, amount: i32) {
        self.health = (self.health + amount).min(self.max_health);
    }
}

#[game_component]
struct Enemy {
    speed: f32,
    health: i32,
    detection_range: f32,
    patrol_radius: f32,
    patrol_angle: f32,
}

impl Enemy {
    fn on_start(&mut self, ctx: &mut Context) {
        ctx.log(&format!("Enemy spawned! HP: {}, Range: {}", self.health, self.detection_range));
    }

    fn on_update(&mut self, ctx: &mut Context, dt: f32) {
        // Патрулирование по кругу
        self.patrol_angle += dt * 0.5;
        let px = self.patrol_angle.cos() * self.patrol_radius;
        let pz = self.patrol_angle.sin() * self.patrol_radius;

        ctx.log(&format!("Enemy patrol: ({:.1}, {:.1})", px, pz));
    }

    fn on_collision(&mut self, ctx: &mut Context, _other: Entity) {
        self.health -= 25;
        ctx.log(&format!("Enemy hit! HP: {}", self.health));

        if self.health <= 0 {
            ctx.log("Enemy destroyed!");
        }
    }
}

#[game_component]
struct Coin {
    value: i32,
    rotation_speed: f32,
    bob_speed: f32,
    time: f32,
}

impl Coin {
    fn on_update(&mut self, ctx: &mut Context, dt: f32) {
        self.time += dt;
        ctx.log(&format!("Coin rotating: angle={:.1}", self.time * self.rotation_speed));
    }

    fn on_collision(&mut self, ctx: &mut Context, other: Entity) {
        if other.has_tag("player") {
            ctx.log(&format!("Coin collected! Value: {}", self.value));
        }
    }
}

// === Главная функция ===

fn main() {
    println!("🔥 Basic Game — Dviglo Engine Rust Demo\n");

    let mut game = Dviglo::new()
        .title("Basic Game")
        .resolution(1920, 1080)
        .render_mode(RenderMode::Mode3D)
        .target_fps(60)
        .background_color(Color::new(0.1, 0.1, 0.2, 1.0))
        .register::<Player>()
        .register::<Enemy>()
        .register::<Coin>();

    // Создаём сцену
    let scene = game.scene_mut();

    // Игрок
    let mut player = Entity::new("Player");
    player.set_position(0.0, 1.0, 0.0);
    player.add_tag("player");
    player.add_component(Player {
        speed: 5.0,
        health: 100,
        max_health: 100,
        jump_force: 7.0,
        is_grounded: true,
    });
    scene.spawn(player);

    // Враг
    let mut enemy = Entity::new("Enemy");
    enemy.set_position(5.0, 1.0, -3.0);
    enemy.add_tag("enemy");
    enemy.add_component(Enemy {
        speed: 2.0,
        health: 50,
        detection_range: 8.0,
        patrol_radius: 5.0,
        patrol_angle: 0.0,
    });
    scene.spawn(enemy);

    // Монеты
    for i in 0..3 {
        let mut coin = Entity::new(&format!("Coin_{}", i));
        coin.set_position(i as f32 * 2.0 - 2.0, 1.5, 2.0);
        coin.add_tag("coin");
        coin.add_component(Coin {
            value: 10,
            rotation_speed: 2.0,
            bob_speed: 3.0,
            time: 0.0,
        });
        scene.spawn(coin);
    }

    // Земля
    let mut ground = Entity::new("Ground");
    ground.set_position(0.0, -0.5, 0.0);
    ground.add_tag("ground");
    scene.spawn(ground);

    println!("   Scene: {} entities", scene.entity_count());
    println!();

    // Запуск!
    game.run();

    println!("\n✅ Game finished successfully!");
}
