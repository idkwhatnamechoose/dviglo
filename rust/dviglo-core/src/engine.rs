//! Engine — главный модуль запуска игры

use crate::scene::{Scene, Entity, Component};
use crate::input::Input;
use crate::math::{Vec3, Color};
use crate::renderer::{Renderer, RenderMode};
use crate::physics::PhysicsWorld;
use crate::audio::AudioManager;
use crate::resource::ResourceManager;
use crate::scripting::ScriptEngine;
use std::collections::HashMap;
use std::any::TypeId;

/// Конфигурация движка
#[derive(Debug, Clone)]
pub struct DvigloConfig {
    pub title: String,
    pub width: u32,
    pub height: u32,
    pub fullscreen: bool,
    pub vsync: bool,
    pub render_mode: RenderMode,
    pub target_fps: u32,
    pub background_color: Color,
    pub log_level: LogLevel,
}

impl Default for DvigloConfig {
    fn default() -> Self {
        Self {
            title: "Dviglo Game".to_string(),
            width: 1920,
            height: 1080,
            fullscreen: false,
            vsync: true,
            render_mode: RenderMode::Mode3D,
            target_fps: 60,
            background_color: Color::new(0.1, 0.1, 0.15, 1.0),
            log_level: LogLevel::Info,
        }
    }
}

#[derive(Debug, Clone, PartialEq)]
pub enum LogLevel { Debug, Info, Warn, Error }

/// Контекст — передаётся в компоненты для доступа к подсистемам
pub struct Context {
    pub scene: Scene,
    pub input: Input,
    pub physics: PhysicsWorld,
    pub audio: AudioManager,
    pub resources: ResourceManager,
    pub scripting: ScriptEngine,
    pub time: TimeInfo,
    pub delta_time: f32,
    pub total_time: f32,
    pub frame_count: u64,
    pub running: bool,
}

impl Context {
    pub fn new() -> Self {
        Self {
            scene: Scene::new("Main"),
            input: Input::new(),
            physics: PhysicsWorld::new(),
            audio: AudioManager::new(),
            resources: ResourceManager::new(),
            scripting: ScriptEngine::new(),
            time: TimeInfo::default(),
            delta_time: 0.0,
            total_time: 0.0,
            frame_count: 0,
            running: true,
        }
    }

    pub fn input(&self) -> &Input { &self.input }
    pub fn physics(&self) -> &PhysicsWorld { &self.physics }
    pub fn audio(&self) -> &AudioManager { &self.audio }

    pub fn log(&self, msg: &str) {
        println!("[DS] {}", msg);
    }

    pub fn log_warn(&self, msg: &str) {
        eprintln!("[DS WARN] {}", msg);
    }

    pub fn spawn_entity(&mut self, name: &str) -> Entity {
        Entity::new(name)
    }

    pub fn find_entity(&self, name: &str) -> Option<&Entity> {
        self.scene.find_by_name(name)
    }

    pub fn find_by_tag(&self, tag: &str) -> Vec<&Entity> {
        self.scene.find_by_tag(tag)
    }

    pub fn quit(&mut self) {
        self.running = false;
    }
}

/// Информация о времени
#[derive(Debug, Clone, Default)]
pub struct TimeInfo {
    pub delta_time: f32,
    pub total_time: f32,
    pub frame_count: u64,
    pub fps: f32,
    pub fixed_delta_time: f32,
}

/// Главный объект движка
pub struct Dviglo {
    config: DvigloConfig,
    context: Context,
    component_registry: HashMap<TypeId, String>,
}

impl Dviglo {
    pub fn new() -> Self {
        Self {
            config: DvigloConfig::default(),
            context: Context::new(),
            component_registry: HashMap::new(),
        }
    }

    pub fn title(mut self, title: &str) -> Self {
        self.config.title = title.to_string();
        self
    }

    pub fn resolution(mut self, width: u32, height: u32) -> Self {
        self.config.width = width;
        self.config.height = height;
        self
    }

    pub fn fullscreen(mut self, fs: bool) -> Self {
        self.config.fullscreen = fs;
        self
    }

    pub fn render_mode(mut self, mode: RenderMode) -> Self {
        self.config.render_mode = mode;
        self
    }

    pub fn vsync(mut self, v: bool) -> Self {
        self.config.vsync = v;
        self
    }

    pub fn target_fps(mut self, fps: u32) -> Self {
        self.config.target_fps = fps;
        self
    }

    pub fn background_color(mut self, color: Color) -> Self {
        self.config.background_color = color;
        self
    }

    pub fn register<T: Component + 'static>(mut self) -> Self {
        let name = std::any::type_name::<T>().to_string();
        self.component_registry.insert(TypeId::of::<T>(), name);
        self
    }

    /// Запустить основной цикл
    pub fn run(mut self) {
        println!("🔥 Dviglo Engine v{}", crate::VERSION);
        println!("   Game: {}", self.config.title);
        println!("   Resolution: {}x{}", self.config.width, self.config.height);
        println!("   Mode: {:?}", self.config.render_mode);
        println!("   Target FPS: {}", self.config.target_fps);
        println!();

        #[cfg(target_arch = "wasm32")]
        self.run_web();

        #[cfg(not(target_arch = "wasm32"))]
        self.run_native();
    }

    #[cfg(not(target_arch = "wasm32"))]
    fn run_native(&mut self) {
        let target_dt = 1.0 / self.config.target_fps as f32;

        println!("   Starting game loop...");

        // Initialize scene
        println!("   Scene: {} entities", self.context.scene.entity_count());
        println!("   Registered components: {}", self.component_registry.len());
        println!();

        // Main game loop
        let mut frame = 0u64;
        let max_frames = 3; // Demo: run 3 frames then exit

        while self.context.running && frame < max_frames {
            let dt = target_dt;
            self.context.delta_time = dt;
            self.context.total_time += dt;
            self.context.frame_count = frame;

            // Update input
            self.context.input.update();

            // Update physics
            self.context.physics.fixed_update(dt);

            // Update scene
            self.context.scene.update(&mut self.context, dt);

            // Update scripting
            self.context.scripting.update(dt);

            // Render (would call actual renderer here)
            // self.renderer.render(&self.context.scene);

            frame += 1;
            println!("   Frame {}: dt={:.4}s, entities={}, physics_bodies={}",
                frame, dt, self.context.scene.entity_count(),
                self.context.physics.body_count());

            // Simulate frame time
            std::thread::sleep(std::time::Duration::from_millis(16));
        }

        println!();
        println!("   Game ended after {} frames", frame);
        println!("   Total time: {:.2}s", self.context.total_time);
    }

    #[cfg(target_arch = "wasm32")]
    fn run_web(&mut self) {
        use wasm_bindgen::prelude::*;
        web_sys::console::log_1(&format!("🔥 Dviglo running in browser: {}", self.config.title).into());
        // Web game loop would use requestAnimationFrame
    }

    pub fn scene(&self) -> &Scene { &self.context.scene }
    pub fn scene_mut(&mut self) -> &mut Scene { &mut self.context.scene }
    pub fn context(&self) -> &Context { &self.context }
    pub fn config(&self) -> &DvigloConfig { &self.config }
}
