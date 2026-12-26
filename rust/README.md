# 🔥 Dviglo Rust Runtime

Полноценный runtime для написания игр на **Rust** с поддержкой всех платформ.

## Быстрый старт

```bash
# Создать новую Rust-игру
cd rust/examples/basic_game
cargo run

# Собрать для веба (WASM)
cargo build --target wasm32-unknown-unknown --release

# Собрать для консоли (нужен cross-компилятор)
cross build --target x86_64-unknown-linux-gnu --release  # Linux
cross build --target x86_64-pc-windows-gnu --release     # Windows
```

## Архитектура

```
rust/
├── dviglo-core/       # Ядро: ECS, math, input, physics, audio, renderer
├── dviglo-macros/     # Proc macros: #[game_component]
├── examples/
│   ├── basic_game/    # Нативная 3D игра
│   └── wasm_game/     # WASM игра для браузера
```

## Пример компонента

```rust
use dviglo_core::prelude::*;
use dviglo_macros::game_component;

#[game_component]
struct Player {
    speed: f32,
    health: i32,
}

impl Player {
    fn on_start(&mut self, ctx: &mut Context) {
        ctx.log("Player spawned!");
    }

    fn on_update(&mut self, ctx: &mut Context, dt: f32) {
        if ctx.input().key_down(Key::W) {
            // Move forward
        }
        if ctx.input().key_pressed(Key::Space) {
            // Jump
        }
    }

    fn on_collision(&mut self, ctx: &mut Context, other: Entity) {
        if other.has_tag("enemy") {
            self.health -= 10;
        }
    }
}
```

## Запуск игры

```rust
fn main() {
    Dviglo::new()
        .title("My Game")
        .resolution(1920, 1080)
        .register::<Player>()
        .register::<Enemy>()
        .run();
}
```

## Платформы

| Платформа | Target | Команда |
|-----------|--------|---------|
| Native PC | — | `cargo run` |
| Web (WASM) | `wasm32-unknown-unknown` | `cargo build --target wasm32-unknown-unknown` |
| Linux | `x86_64-unknown-linux-gnu` | `cross build --target ...` |
| Windows | `x86_64-pc-windows-gnu` | `cross build --target ...` |
| macOS | `x86_64-apple-darwin` | `cargo build --target ...` |
| Android | `aarch64-linux-android` | `cross build --target ...` |
| iOS | `aarch64-apple-ios` | `cargo build --target ...` |
| Switch (homebrew) | `aarch64-unknown-none` | Custom toolchain |

## DS Script + Rust

Можно комбинировать — писать логику на Rust, а контент на DS Script:

```rust
// Rust — система боя
#[game_component]
struct CombatSystem { /* ... */ }

// DS Script — поведение NPC
entity Shopkeeper {
    on update {
        if input.key("KeyE") and distance(player) < 3.0 {
            open_shop()
        }
    }
}
```

## Тесты

```bash
cargo test                    # Все тесты
cargo test --package dviglo-core  # Тесты ядра
cargo bench                   # Бенчмарки
```
