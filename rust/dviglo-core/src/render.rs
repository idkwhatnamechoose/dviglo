//! Отрисовка: компонент `MeshRenderer`, команды отрисовки и интерфейс рендерера.
//!
//! Ядро не знает о GPU. Оно собирает список команд `DrawCommand` из сцены и
//! передаёт его любому реализующему `Renderer`. Встроенный `DrawList` просто
//! копирует команды — удобно для тестов и для headless-запуска.
//! GPU-бэкенд (wgpu) — отдельный крейт, его ещё нет.

use crate::math::{Color, Mat4};
use crate::scene::{Entity, Scene};

/// Компонент: сущность рисуется как цветной куб/квад.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct MeshRenderer {
    pub color: Color,
}

/// Одна команда отрисовки.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct DrawCommand {
    pub entity: Entity,
    pub world: Mat4,
    pub color: Color,
}

pub trait Renderer {
    fn begin_frame(&mut self) {}
    fn draw(&mut self, command: &DrawCommand);
    fn end_frame(&mut self) {}
}

/// Рендерер, который просто запоминает команды.
#[derive(Debug, Default)]
pub struct DrawList {
    pub commands: Vec<DrawCommand>,
}

impl Renderer for DrawList {
    fn begin_frame(&mut self) {
        self.commands.clear();
    }

    fn draw(&mut self, command: &DrawCommand) {
        self.commands.push(*command);
    }
}

/// Собирает команды для всех сущностей с `MeshRenderer` в порядке возрастания индекса.
pub fn collect_draw_commands(scene: &Scene) -> Vec<DrawCommand> {
    scene
        .entities_with::<MeshRenderer>()
        .into_iter()
        .filter_map(|e| {
            let mesh = *scene.get::<MeshRenderer>(e)?;
            Some(DrawCommand {
                entity: e,
                world: scene.world_matrix(e),
                color: mesh.color,
            })
        })
        .collect()
}

/// Полный проход отрисовки сцены через переданный рендерер.
pub fn render_scene(scene: &Scene, renderer: &mut dyn Renderer) {
    renderer.begin_frame();
    for command in collect_draw_commands(scene) {
        renderer.draw(&command);
    }
    renderer.end_frame();
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::math::Vec3;

    #[test]
    fn only_entities_with_mesh_are_drawn() {
        let mut s = Scene::new();
        let drawn = s.create_entity();
        let _not_drawn = s.create_entity();
        s.add(drawn, MeshRenderer { color: Color::WHITE });
        s.transform_mut(drawn).unwrap().position = Vec3::new(1.0, 2.0, 3.0);

        let mut list = DrawList::default();
        render_scene(&s, &mut list);
        assert_eq!(list.commands.len(), 1);
        assert_eq!(list.commands[0].entity, drawn);
        assert_eq!(list.commands[0].world.translation(), Vec3::new(1.0, 2.0, 3.0));
    }
}
