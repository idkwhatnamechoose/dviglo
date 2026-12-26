use eframe::egui;
use crate::scene::Scene;

pub struct Viewport {
    camera_pos: [f32; 3],
    camera_rot: [f32; 3],
}

impl Viewport {
    pub fn new() -> Self {
        Self {
            camera_pos: [0.0, 3.0, 10.0],
            camera_rot: [0.0, 0.0, 0.0],
        }
    }

    pub fn draw(&mut self, ui: &mut egui::Ui, scene: &Scene, _is_playing: bool) {
        let (rect, response) = ui.allocate_exact_size(
            ui.available_size(),
            egui::Sense::click_and_drag(),
        );

        // Фон вьюпорта
        ui.painter().rect_filled(rect, 0.0, egui::Color32::from_rgb(10, 10, 26));

        // Рисуем простую сетку
        let center = rect.center();
        let grid_size = 20.0;
        let spacing = 20.0;

        // Горизонтальные линии
        for i in 0..=grid_size as i32 {
            let y = center.y - (grid_size * spacing) / 2.0 + i as f32 * spacing;
            ui.painter().line_segment(
                [
                    egui::Pos2::new(center.x - (grid_size * spacing) / 2.0, y),
                    egui::Pos2::new(center.x + (grid_size * spacing) / 2.0, y),
                ],
                egui::Stroke::new(1.0, egui::Color32::from_gray(40)),
            );
        }

        // Вертикальные линии
        for i in 0..=grid_size as i32 {
            let x = center.x - (grid_size * spacing) / 2.0 + i as f32 * spacing;
            ui.painter().line_segment(
                [
                    egui::Pos2::new(x, center.y - (grid_size * spacing) / 2.0),
                    egui::Pos2::new(x, center.y + (grid_size * spacing) / 2.0),
                ],
                egui::Stroke::new(1.0, egui::Color32::from_gray(40)),
            );
        }

        // Рисуем объекты как простые кубики
        for entity in &scene.entities {
            let screen_x = center.x + entity.position.x * 10.0;
            let screen_y = center.y - entity.position.y * 10.0;
            let size = 20.0 * entity.scale.x;

            // Тень
            ui.painter().rect_filled(
                egui::Rect::from_center_size(
                    egui::Pos2::new(screen_x + 2.0, screen_y + 2.0),
                    egui::vec2(size, size),
                ),
                2.0,
                egui::Color32::from_black_alpha(100),
            );

            // Куб
            ui.painter().rect_filled(
                egui::Rect::from_center_size(
                    egui::Pos2::new(screen_x, screen_y),
                    egui::vec2(size, size),
                ),
                2.0,
                egui::Color32::from_rgb(100, 100, 255),
            );

            // Название
            ui.painter().text(
                egui::Pos2::new(screen_x, screen_y - size / 2.0 - 8.0),
                egui::Align2::CENTER_BOTTOM,
                &entity.name,
                egui::TextStyle::Small.resolve(&ui.style()),
                egui::Color32::WHITE,
            );
        }

        // Информация
        ui.painter().text(
            egui::Pos2::new(rect.min.x + 10.0, rect.max.y - 10.0),
            egui::Align2::LEFT_BOTTOM,
            format!("Entities: {} | Viewport", scene.entities.len()),
            egui::TextStyle::Small.resolve(&ui.style()),
            egui::Color32::from_gray(150),
        );
    }
}
