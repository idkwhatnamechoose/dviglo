//! Игровой цикл: контекст, системы и фиксированный шаг времени.
//!
//! Логика игры — это системы (`System`): функции или структуры, которые
//! получают `Context` и вызываются один раз за фиксированный шаг (по умолчанию 60 Гц).
//! Так поведение не зависит от частоты кадров.

use crate::input::InputState;
use crate::render::{render_scene, Renderer};
use crate::scene::Scene;

/// Время, видимое системам.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Time {
    /// Длительность текущего шага в секундах (фиксированная).
    pub delta: f32,
    /// Суммарное игровое время в секундах.
    pub total: f32,
    /// Номер шага, начиная с 1.
    pub frame: u64,
}

/// Всё, что видят системы: сцена, ввод, время и журнал.
pub struct Context {
    pub scene: Scene,
    pub input: InputState,
    pub time: Time,
    logs: Vec<String>,
}

impl Context {
    pub fn new() -> Self {
        Self {
            scene: Scene::new(),
            input: InputState::new(),
            time: Time { delta: 0.0, total: 0.0, frame: 0 },
            logs: Vec::new(),
        }
    }

    pub fn log(&mut self, message: impl Into<String>) {
        self.logs.push(message.into());
    }

    /// Забирает накопленные сообщения журнала.
    pub fn take_logs(&mut self) -> Vec<String> {
        std::mem::take(&mut self.logs)
    }
}

impl Default for Context {
    fn default() -> Self {
        Self::new()
    }
}

/// Система — кусок игровой логики, вызываемый на каждом шаге.
pub trait System {
    fn update(&mut self, ctx: &mut Context);
}

/// Любое замыкание `FnMut(&mut Context)` — тоже система.
impl<F> System for F
where
    F: FnMut(&mut Context),
{
    fn update(&mut self, ctx: &mut Context) {
        (*self)(ctx);
    }
}

pub struct Engine {
    pub ctx: Context,
    systems: Vec<Box<dyn System>>,
    fixed_dt: f32,
    accumulator: f32,
}

impl Engine {
    /// Движок с шагом 1/60 с.
    pub fn new() -> Self {
        Self::with_fixed_dt(1.0 / 60.0)
    }

    pub fn with_fixed_dt(fixed_dt: f32) -> Self {
        assert!(fixed_dt > 0.0, "fixed_dt должен быть положительным");
        Self {
            ctx: Context::new(),
            systems: Vec::new(),
            fixed_dt,
            accumulator: 0.0,
        }
    }

    pub fn fixed_dt(&self) -> f32 {
        self.fixed_dt
    }

    /// Добавляет систему. Системы выполняются в порядке добавления.
    pub fn add_system<S: System + 'static>(&mut self, system: S) {
        self.systems.push(Box::new(system));
    }

    /// Продвигает время на `real_dt` секунд реального времени.
    /// Возвращает количество выполненных фиксированных шагов.
    /// Один вызов обрабатывает не больше 0.25 с, чтобы не «догонять» бесконечно.
    pub fn tick(&mut self, real_dt: f32) -> usize {
        self.accumulator += real_dt.clamp(0.0, 0.25);
        let mut steps = 0;
        while self.accumulator >= self.fixed_dt {
            self.step();
            self.accumulator -= self.fixed_dt;
            steps += 1;
        }
        steps
    }

    /// Выполняет ровно `count` фиксированных шагов (удобно для тестов и headless-запуска).
    pub fn run_steps(&mut self, count: u64) {
        for _ in 0..count {
            self.step();
        }
    }

    fn step(&mut self) {
        self.ctx.time.delta = self.fixed_dt;
        self.ctx.time.total += self.fixed_dt;
        self.ctx.time.frame += 1;
        for system in self.systems.iter_mut() {
            system.update(&mut self.ctx);
        }
        self.ctx.input.end_frame();
    }

    /// Отрисовывает текущее состояние сцены через рендерер.
    pub fn render(&self, renderer: &mut dyn Renderer) {
        render_scene(&self.ctx.scene, renderer);
    }
}

impl Default for Engine {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::input::Key;
    use crate::math::Vec3;

    #[test]
    fn tick_runs_fixed_steps_by_accumulated_time() {
        let mut engine = Engine::with_fixed_dt(0.1);
        assert_eq!(engine.tick(0.05), 0);
        assert_eq!(engine.tick(0.05), 1);
        assert_eq!(engine.tick(0.25), 2);
        assert_eq!(engine.ctx.time.frame, 3);
    }

    #[test]
    fn system_moves_entity_with_input() {
        let mut engine = Engine::new();
        let player = engine.ctx.scene.create_entity();
        engine.add_system(move |ctx: &mut Context| {
            let dir = ctx.input.axis(Key::A, Key::D);
            let dt = ctx.time.delta;
            if let Some(t) = ctx.scene.transform_mut(player) {
                t.position = t.position + Vec3::new(dir * 2.0 * dt, 0.0, 0.0);
            }
        });

        engine.ctx.input.press_key(Key::D);
        engine.run_steps(60);
        let x = engine.ctx.scene.transform(player).unwrap().position.x;
        assert!((x - 2.0).abs() < 1e-3, "x = {}", x);
    }

    #[test]
    fn input_pressed_flag_lasts_one_step() {
        let mut engine = Engine::new();
        let hits = std::rc::Rc::new(std::cell::Cell::new(0));
        let hits_in_system = hits.clone();
        engine.add_system(move |ctx: &mut Context| {
            if ctx.input.key_pressed(Key::Space) {
                hits_in_system.set(hits_in_system.get() + 1);
            }
        });
        engine.ctx.input.press_key(Key::Space);
        engine.run_steps(10);
        assert_eq!(hits.get(), 1);
    }

    #[test]
    fn render_produces_one_command_per_mesh() {
        use crate::render::{DrawList, MeshRenderer};
        use crate::math::Color;
        let mut engine = Engine::new();
        let e = engine.ctx.scene.create_entity();
        engine.ctx.scene.add(e, MeshRenderer { color: Color::WHITE });
        let mut list = DrawList::default();
        engine.render(&mut list);
        assert_eq!(list.commands.len(), 1);
    }
}
