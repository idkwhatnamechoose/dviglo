//! Dviglo Engine — GPU-рендер на wgpu и окно на winit.
//!
//! Крейт связывает ядро `dviglo-core` с видеокартой:
//! - `WgpuRenderer` реализует `dviglo_core::render::Renderer`;
//! - `run` открывает окно и крутит игровой цикл ядра;
//! - ввод с клавиатуры и мыши передаётся в `ctx.input`.
//!
//! Пример: `cargo run --example cube` (из каталога `rust/dviglo-render-wgpu`).

pub mod app;
pub mod mesh;
pub mod renderer;

pub use app::{map_key, run, RunError, WindowConfig};
pub use renderer::{InstanceRaw, RenderError, WgpuRenderer};
