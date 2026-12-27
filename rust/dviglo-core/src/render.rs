//! Отрисовка: компонент `MeshRenderer`, команды отрисовки и интерфейс рендерера.
//!
//! Ядро не знает о GPU. Оно собирает список команд `DrawCommand` из сцены и
//! передаёт его любому реализующему `Renderer`. Встроенный `DrawList` просто
//! копирует команды — удобно для тестов и для headless-запуска.
//! GPU-бэкенд (wgpu) — отдельный крейт, его ещё нет.

use crate::math::{Color, Mat4, Vec3};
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

/// Камера: перспектива. Смотрит вдоль локальной оси -Z своей сущности.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Camera {
    pub fov_y_degrees: f32,
    pub near: f32,
    pub far: f32,
}

impl Default for Camera {
    fn default() -> Self {
        Self { fov_y_degrees: 60.0, near: 0.1, far: 1000.0 }
    }
}

/// Первая сущность с компонентом `Camera` (по порядку индексов).
pub fn active_camera(scene: &Scene) -> Option<(Entity, Camera)> {
    let e = *scene.entities_with::<Camera>().first()?;
    Some((e, *scene.get::<Camera>(e)?))
}

/// Матрица `проекция * вид` для активной камеры.
/// Если камеры нет — используется камера по умолчанию, смотрящая в начало координат.
pub fn camera_view_proj(scene: &Scene, aspect: f32) -> Mat4 {
    let (eye, forward, up, cam) = match active_camera(scene) {
        Some((e, cam)) => {
            let w = scene.world_matrix(e);
            let origin = w.transform_point(Vec3::ZERO);
            let fwd = w.transform_point(Vec3::new(0.0, 0.0, -1.0)) - origin;
            let up = w.transform_point(Vec3::new(0.0, 1.0, 0.0)) - origin;
            (origin, fwd.normalized(), up.normalized(), cam)
        }
        None => {
            let eye = Vec3::new(0.0, 3.0, 10.0);
            (eye, (Vec3::ZERO - eye).normalized(), Vec3::new(0.0, 1.0, 0.0), Camera::default())
        }
    };
    let view = Mat4::look_at(eye, eye + forward, up);
    let proj = Mat4::perspective(cam.fov_y_degrees.to_radians(), aspect, cam.near, cam.far);
    proj * view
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
    fn origin_projects_to_screen_center() {
        let mut s = Scene::new();
        let cam = s.create_entity();
        s.add(cam, Camera::default());
        s.transform_mut(cam).unwrap().position = Vec3::new(0.0, 0.0, 10.0);
        let vp = camera_view_proj(&s, 16.0 / 9.0);
        // Точка в начале координат должна оказаться в центре NDC (x = 0, y = 0)
        // и перед камерой (w > 0).
        let p = [0.0f32, 0.0, 0.0, 1.0];
        let mut clip = [0.0f32; 4];
        for row in 0..4 {
            for k in 0..4 {
                clip[row] += vp.m[k * 4 + row] * p[k];
            }
        }
        assert!(clip[3] > 0.0);
        assert!((clip[0] / clip[3]).abs() < 1e-4);
        assert!((clip[1] / clip[3]).abs() < 1e-4);
    }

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
