use eframe::egui;
use serde::{Deserialize, Serialize};
use std::path::PathBuf;

mod editor;
mod scene;
mod viewport;

use editor::Editor;

fn main() -> eframe::Result {
    env_logger::init();
    log::info!("Starting Dviglo Editor...");

    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_title("Dviglo Engine Editor")
            .with_inner_size([1600.0, 950.0])
            .with_min_inner_size([1024.0, 600.0]),
        ..Default::default()
    };

    eframe::run_native(
        "Dviglo Editor",
        options,
        Box::new(|cc| {
            // Настройка стилей
            let mut style = (*cc.egui_ctx.style()).clone();
            style.visuals.dark_mode = true;
            style.visuals.override_text_color = Some(egui::Color32::from_rgb(232, 232, 240));
            cc.egui_ctx.set_style(style);

            Ok(Box::new(Editor::new(cc)))
        }),
    )
}
