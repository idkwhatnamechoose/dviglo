# Dviglo Core (Rust)

Ядро движка без внешних зависимостей.

## Что есть

| Модуль | Содержимое |
|--------|-----------|
| `math` | `Vec2`, `Vec3`, `Quat`, `Mat4` (column-major), `Color` |
| `scene` | `Scene`: сущности с поколениями, компоненты по `TypeId`, иерархия родитель→потомки, мировые матрицы |
| `input` | `InputState`: удержание, нажатие и отпускание клавиш за шаг, оси |
| `physics` | AABB-коллизии в мировых координатах (`find_collisions`) |
| `render` | `MeshRenderer`, `DrawCommand`, трейт `Renderer`, `DrawList` (headless) |
| `engine` | `Engine`, `Context`, `System`, фиксированный шаг времени (60 Гц по умолчанию) |

## Пример

```rust
use dviglo_core::prelude::*;

let mut engine = Engine::new();
let e = engine.ctx.scene.create_entity();
engine.add_system(move |ctx: &mut Context| {
    let dt = ctx.time.delta;
    if let Some(t) = ctx.scene.transform_mut(e) {
        t.position.y += dt;
    }
});
engine.run_steps(60);
```

## Запуск

Ядро (без GPU):

```bash
cd rust
cargo test --workspace
cargo run -p basic-game
```

Окно с кубами на wgpu (отдельный крейт, собирается из своего каталога):

```bash
cd rust/dviglo-render-wgpu
cargo run --example cube
```

Управление в демо: WASD — камера, Q/E — вверх/вниз.

## Что ещё не сделано

- GPU-рендер: крейт `dviglo-render-wgpu` (wgpu 22, winit 0.30) есть, но пока без текстур, освещения от материалов и загрузки мешей из файлов.
- Аудио, геймпады, загрузка ресурсов.
- Динамическая физика (силы, реакции); есть только обнаружение пересечений AABB.
- Скриптинг (DS Script на Rust) — следующий шаг.
- `dviglo-macros`, `examples/wasm_game` и `dviglo-render-wgpu` исключены из workspace (см. `rust/Cargo.toml`).
