//! Dviglo Engine — ядро на Rust.
//!
//! Без внешних зависимостей: математика, сцена с компонентами и иерархией,
//! ввод, фиксированный игровой цикл, простые AABB-коллизии и список команд отрисовки.
//!
//! ```
//! use dviglo_core::prelude::*;
//!
//! let mut engine = Engine::new();
//! let e = engine.ctx.scene.create_entity();
//! engine.add_system(move |ctx: &mut Context| {
//!     let dt = ctx.time.delta;
//!     if let Some(t) = ctx.scene.transform_mut(e) {
//!         t.position.y += dt;
//!     }
//! });
//! engine.run_steps(60);
//! let y = engine.ctx.scene.transform(e).unwrap().position.y;
//! assert!((y - 1.0).abs() < 1e-3);
//! ```

pub mod engine;
pub mod input;
pub mod math;
pub mod physics;
pub mod render;
pub mod scene;

pub mod prelude {
    pub use crate::engine::{Context, Engine, System, Time};
    pub use crate::input::{InputState, Key, MouseButton};
    pub use crate::math::{Color, Mat4, Quat, Vec2, Vec3};
    pub use crate::physics::{find_collisions, BoxCollider, Collision};
    pub use crate::render::{camera_view_proj, Camera, DrawCommand, DrawList, MeshRenderer, Renderer};
    pub use crate::scene::{Entity, Scene, Tags, Transform};
}

/// Версия ядра.
pub const VERSION: &str = env!("CARGO_PKG_VERSION");
