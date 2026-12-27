//! Окно и игровой цикл: связывает `dviglo_core::Engine`, ввод winit и `WgpuRenderer`.

use std::sync::Arc;
use std::time::Instant;

use dviglo_core::engine::Engine;
use dviglo_core::input::{Key, MouseButton};
use dviglo_core::math::Vec2;
use dviglo_core::render::camera_view_proj;
use winit::application::ApplicationHandler;
use winit::dpi::{LogicalSize, PhysicalPosition};
use winit::event::{ElementState, KeyEvent, MouseButton as WinitMouseButton, WindowEvent};
use winit::event_loop::{ActiveEventLoop, ControlFlow, EventLoop};
use winit::keyboard::{KeyCode, PhysicalKey};
use winit::window::{Window, WindowId};

use crate::renderer::{RenderError, WgpuRenderer};

/// Параметры окна.
#[derive(Debug, Clone)]
pub struct WindowConfig {
    pub title: String,
    pub width: u32,
    pub height: u32,
}

impl Default for WindowConfig {
    fn default() -> Self {
        Self {
            title: "Dviglo".to_string(),
            width: 1280,
            height: 720,
        }
    }
}

/// Ошибки запуска и работы цикла окна.
#[derive(Debug)]
pub enum RunError {
    EventLoop(String),
    Window(String),
    Render(RenderError),
    /// Закончилась видеопамять.
    OutOfMemory,
}

impl std::fmt::Display for RunError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            RunError::EventLoop(e) => write!(f, "ошибка цикла событий: {e}"),
            RunError::Window(e) => write!(f, "не удалось создать окно: {e}"),
            RunError::Render(e) => write!(f, "{e}"),
            RunError::OutOfMemory => write!(f, "закончилась видеопамять"),
        }
    }
}

impl std::error::Error for RunError {}

impl From<RenderError> for RunError {
    fn from(e: RenderError) -> Self {
        RunError::Render(e)
    }
}

/// Открывает окно и запускает игровой цикл. Возвращается, когда окно закрыто.
pub fn run(engine: Engine, config: WindowConfig) -> Result<(), RunError> {
    let event_loop = EventLoop::new().map_err(|e| RunError::EventLoop(e.to_string()))?;
    // Poll: кадры идут непрерывно, а шаги логики задаёт фиксированный шаг ядра.
    event_loop.set_control_flow(ControlFlow::Poll);

    let mut app = App {
        engine,
        config,
        gfx: None,
        last_frame: None,
        error: None,
    };
    event_loop
        .run_app(&mut app)
        .map_err(|e| RunError::EventLoop(e.to_string()))?;

    match app.error {
        Some(e) => Err(e),
        None => Ok(()),
    }
}

struct Gfx {
    window: Arc<Window>,
    renderer: WgpuRenderer,
}

struct App {
    engine: Engine,
    config: WindowConfig,
    gfx: Option<Gfx>,
    last_frame: Option<Instant>,
    error: Option<RunError>,
}

impl App {
    fn fail(&mut self, event_loop: &ActiveEventLoop, error: RunError) {
        self.error = Some(error);
        event_loop.exit();
    }

    fn redraw(&mut self, event_loop: &ActiveEventLoop) {
        let now = Instant::now();
        let real_dt = self
            .last_frame
            .map(|t| (now - t).as_secs_f32())
            .unwrap_or(0.0);
        self.last_frame = Some(now);
        self.engine.tick(real_dt);

        let Some(gfx) = self.gfx.as_mut() else {
            return;
        };
        self.engine.render(&mut gfx.renderer);
        let view_proj = camera_view_proj(&self.engine.ctx.scene, gfx.renderer.aspect());

        let out_of_memory = match gfx.renderer.present(view_proj) {
            Ok(()) => false,
            // Поверхность устарела (например, после изменения размера): настраиваем заново.
            Err(wgpu::SurfaceError::Lost | wgpu::SurfaceError::Outdated) => {
                let (w, h) = gfx.renderer.size();
                gfx.renderer.resize(w, h);
                false
            }
            Err(wgpu::SurfaceError::OutOfMemory) => true,
            // Timeout и прочие ошибки — пропускаем кадр.
            Err(_) => false,
        };
        if out_of_memory {
            self.fail(event_loop, RunError::OutOfMemory);
        }
    }
}

impl ApplicationHandler for App {
    fn resumed(&mut self, event_loop: &ActiveEventLoop) {
        if self.gfx.is_some() {
            return;
        }
        let attributes = Window::default_attributes()
            .with_title(self.config.title.clone())
            .with_inner_size(LogicalSize::new(self.config.width, self.config.height));
        let window = match event_loop.create_window(attributes) {
            Ok(w) => Arc::new(w),
            Err(e) => {
                self.fail(event_loop, RunError::Window(e.to_string()));
                return;
            }
        };
        match WgpuRenderer::new(window.clone()) {
            Ok(renderer) => {
                window.request_redraw();
                self.gfx = Some(Gfx { window, renderer });
                self.last_frame = Some(Instant::now());
            }
            Err(e) => self.fail(event_loop, e.into()),
        }
    }

    fn window_event(&mut self, event_loop: &ActiveEventLoop, _id: WindowId, event: WindowEvent) {
        match event {
            WindowEvent::CloseRequested => event_loop.exit(),
            WindowEvent::Resized(size) => {
                if let Some(gfx) = self.gfx.as_mut() {
                    gfx.renderer.resize(size.width, size.height);
                }
            }
            WindowEvent::KeyboardInput {
                event: KeyEvent {
                    physical_key: PhysicalKey::Code(code),
                    state,
                    ..
                },
                ..
            } => {
                if let Some(key) = map_key(code) {
                    match state {
                        ElementState::Pressed => self.engine.ctx.input.press_key(key),
                        ElementState::Released => self.engine.ctx.input.release_key(key),
                    }
                }
            }
            WindowEvent::CursorMoved { position, .. } => {
                self.engine.ctx.input.mouse_position = mouse_vec(position);
            }
            WindowEvent::MouseInput { state, button, .. } => {
                if let Some(button) = map_mouse(button) {
                    match state {
                        ElementState::Pressed => self.engine.ctx.input.press_mouse(button),
                        ElementState::Released => self.engine.ctx.input.release_mouse(button),
                    }
                }
            }
            WindowEvent::RedrawRequested => self.redraw(event_loop),
            _ => {}
        }
    }

    fn about_to_wait(&mut self, _event_loop: &ActiveEventLoop) {
        if let Some(gfx) = &self.gfx {
            gfx.window.request_redraw();
        }
    }
}

fn mouse_vec(position: PhysicalPosition<f64>) -> Vec2 {
    Vec2::new(position.x as f32, position.y as f32)
}

/// Соответствие клавиш winit и клавиш ядра. Неизвестные клавиши игнорируются.
pub fn map_key(code: KeyCode) -> Option<Key> {
    Some(match code {
        KeyCode::KeyW => Key::W,
        KeyCode::KeyA => Key::A,
        KeyCode::KeyS => Key::S,
        KeyCode::KeyD => Key::D,
        KeyCode::KeyQ => Key::Q,
        KeyCode::KeyE => Key::E,
        KeyCode::Space => Key::Space,
        KeyCode::Enter => Key::Enter,
        KeyCode::Escape => Key::Escape,
        KeyCode::ShiftLeft | KeyCode::ShiftRight => Key::Shift,
        KeyCode::ArrowLeft => Key::Left,
        KeyCode::ArrowRight => Key::Right,
        KeyCode::ArrowUp => Key::Up,
        KeyCode::ArrowDown => Key::Down,
        _ => return None,
    })
}

fn map_mouse(button: WinitMouseButton) -> Option<MouseButton> {
    Some(match button {
        WinitMouseButton::Left => MouseButton::Left,
        WinitMouseButton::Right => MouseButton::Right,
        WinitMouseButton::Middle => MouseButton::Middle,
        _ => return None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn wasd_and_arrows_are_mapped() {
        assert_eq!(map_key(KeyCode::KeyW), Some(Key::W));
        assert_eq!(map_key(KeyCode::ShiftRight), Some(Key::Shift));
        assert_eq!(map_key(KeyCode::ArrowDown), Some(Key::Down));
        assert_eq!(map_key(KeyCode::F1), None);
    }
}
