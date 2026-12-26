//! 🔥 WASM Game — игра на Rust для веба
//!
//! Собирается в WebAssembly для запуска в браузере:
//! ```bash
//! cargo build --target wasm32-unknown-unknown --release
//! wasm-bindgen target/wasm32-unknown-unknown/release/wasm_game.wasm --out-dir pkg --target web
//! ```

use dviglo_core::prelude::*;
use dviglo_core::scene::{Component, Entity};
use dviglo_core::engine::Context;
use dviglo_core::math::Vec3;

#[cfg(target_arch = "wasm32")]
use wasm_bindgen::prelude::*;

#[cfg(target_arch = "wasm32")]
#[wasm_bindgen(start)]
pub fn start() {
    web_sys::console::log_1(&"🔥 Dviglo WASM Game starting...".into());

    let mut game = Dviglo::new()
        .title("WASM Game")
        .resolution(1280, 720)
        .render_mode(RenderMode::Mode2D);

    // Create player
    let mut player = Entity::new("Player");
    player.set_position(0.0, 0.0, 0.0);
    player.add_tag("player");
    game.scene_mut().spawn(player);

    web_sys::console::log_1(&"Game initialized!".into());
}

#[cfg(not(target_arch = "wasm32"))]
pub fn main() {
    println!("This is a WASM target. Run with: cargo build --target wasm32-unknown-unknown");
    println!("For native testing, use the basic_game example instead.");
}
