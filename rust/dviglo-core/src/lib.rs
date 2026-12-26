//! 🔥 Dviglo Game Engine — Rust Core
//!
//! Полноценный runtime для написания игр на Rust.
//! Поддерживает сборку в:
//! - Native (Windows, Linux, macOS)
//! - WebAssembly (браузер через WebGL)
//! - Консоли (через platform-specific backends)
//!
//! # Пример
//! ```rust,no_run
//! use dviglo_core::prelude::*;
//!
//! #[game_component]
//! struct Player {
//!     speed: f32,
//!     health: i32,
//! }
//!
//! impl Component for Player {
//!     fn on_start(&mut self, ctx: &mut Context) {
//!         ctx.log("Player started!");
//!     }
//!
//!     fn on_update(&mut self, ctx: &mut Context, dt: f32) {
//!         if ctx.input().key_down(Key::W) {
//!             self.transform.translate(0.0, 0.0, -self.speed * dt);
//!         }
//!     }
//!
//!     fn on_collision(&mut self, ctx: &mut Context, other: Entity) {
//!         self.health -= 10;
//!     }
//! }
//!
//! fn main() {
//!     Dviglo::new()
//!         .title("My Game")
//!         .resolution(1920, 1080)
//!         .register::<Player>()
//!         .run();
//! }
//! ```

pub mod math;
pub mod scene;
pub mod input;
pub mod audio;
pub mod physics;
pub mod renderer;
pub mod engine;
pub mod scripting;
pub mod platform;
pub mod resource;

/// Prelude — импортируй всё одной строкой
pub mod prelude {
    pub use crate::engine::{Dviglo, Context, DvigloConfig};
    pub use crate::scene::{Entity, EntityBuilder, Scene, Component, ComponentId};
    pub use crate::math::{Vec2, Vec3, Vec4, Mat4, Quat, Color};
    pub use crate::input::{Input, Key, MouseButton, GamepadAxis};
    pub use crate::physics::{PhysicsWorld, Collider, RigidBody, CollisionEvent};
    pub use crate::renderer::{Renderer, Material, Mesh, Shader, Texture, RenderMode};
    pub use crate::audio::{AudioManager, AudioSource, AudioClip};
    pub use crate::resource::{ResourceManager, ResourceHandle};
    pub use crate::scripting::{ScriptEngine, ScriptValue};
    pub use crate::platform::{Platform, PlatformTarget};
    pub use dviglo_macros::game_component;
}

/// Версия движка
pub const VERSION: &str = "0.1.0";
/// Название движка
pub const ENGINE_NAME: &str = "Dviglo";
