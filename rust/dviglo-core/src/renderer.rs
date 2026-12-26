//! Renderer — 2D/3D рендеринг

use crate::math::{Vec3, Color, Mat4};
use crate::scene::{Entity, Scene};

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum RenderMode { Mode2D, Mode3D }

pub struct Renderer {
    mode: RenderMode,
    width: u32,
    height: u32,
    draw_calls: u32,
}

impl Renderer {
    pub fn new(width: u32, height: u32) -> Self {
        Self { mode: RenderMode::Mode3D, width, height, draw_calls: 0 }
    }

    pub fn set_mode(&mut self, mode: RenderMode) { self.mode = mode; }
    pub fn mode(&self) -> RenderMode { self.mode }
    pub fn draw_calls(&self) -> u32 { self.draw_calls }

    pub fn render(&mut self, scene: &Scene) {
        self.draw_calls = 0;
        match self.mode {
            RenderMode::Mode3D => self.render_3d(scene),
            RenderMode::Mode2D => self.render_2d(scene),
        }
    }

    fn render_3d(&mut self, scene: &Scene) {
        for entity in scene.all_entities() {
            if !entity.visible { continue; }
            // Would render mesh here
            self.draw_calls += 1;
        }
    }

    fn render_2d(&mut self, scene: &Scene) {
        for entity in scene.all_entities() {
            if !entity.visible { continue; }
            self.draw_calls += 1;
        }
    }
}

pub struct Material {
    pub color: Color,
    pub metallic: f32,
    pub roughness: f32,
    pub texture: Option<String>,
    pub shader: String,
}

impl Material {
    pub fn new() -> Self { Self { color: Color::WHITE, metallic: 0.0, roughness: 0.5, texture: None, shader: "default".to_string() } }
    pub fn color(mut self, c: Color) -> Self { self.color = c; self }
    pub fn texture(mut self, path: &str) -> Self { self.texture = Some(path.to_string()); self }
}

pub struct Mesh {
    pub vertices: Vec<f32>,
    pub indices: Vec<u32>,
    pub normals: Vec<f32>,
    pub uvs: Vec<f32>,
}

impl Mesh {
    pub fn cube() -> Self { /* ... */ Self { vertices: vec![], indices: vec![], normals: vec![], uvs: vec![] } }
    pub fn sphere() -> Self { Self { vertices: vec![], indices: vec![], normals: vec![], uvs: vec![] } }
    pub fn plane() -> Self { Self { vertices: vec![], indices: vec![], normals: vec![], uvs: vec![] } }
}

pub struct Shader { pub vertex: String, pub fragment: String }
pub struct Texture { pub path: String, pub width: u32, pub height: u32 }
