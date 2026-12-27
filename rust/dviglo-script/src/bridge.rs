//! Мост между DS Script и ядром движка.
//!
//! `ScriptSystem` реализует `dviglo_core::engine::System`. Каждый шаг он:
//! 1. создаёт экземпляры для новых привязок и вызывает `on start`;
//! 2. вызывает `on update` у всех живых экземпляров;
//! 3. вызывает `on collision(other)` для пересекающихся пар;
//! 4. убирает экземпляры уничтоженных сущностей.

use std::collections::HashSet;

use dviglo_core::engine::Context;
use dviglo_core::engine::System;
use dviglo_core::input::Key;
use dviglo_core::math::{Quat, Vec2, Vec3};
use dviglo_core::physics::find_collisions;
use dviglo_core::scene::{Entity, Tags};

use crate::ast::Program;
use crate::lexer::DsError;
use crate::parser::parse;
use crate::vm::{Handle, Host, Value, Vm};

/// Реализация `Host` поверх контекста движка для одного шага.
struct EngineHost<'a> {
    ctx: &'a mut Context,
}

fn ent(h: Handle) -> Entity {
    Entity::from_bits(h)
}

impl Host for EngineHost<'_> {
    fn log(&mut self, msg: &str) {
        self.ctx.log(msg);
    }

    fn position(&self, h: Handle) -> [f64; 3] {
        match self.ctx.scene.transform(ent(h)) {
            Some(t) => [t.position.x as f64, t.position.y as f64, t.position.z as f64],
            None => [0.0; 3],
        }
    }

    fn set_position(&mut self, h: Handle, p: [f64; 3]) {
        if let Some(t) = self.ctx.scene.transform_mut(ent(h)) {
            t.position = Vec3::new(p[0] as f32, p[1] as f32, p[2] as f32);
        }
    }

    fn translate(&mut self, h: Handle, d: [f64; 3]) {
        if let Some(t) = self.ctx.scene.transform_mut(ent(h)) {
            t.position = t.position + Vec3::new(d[0] as f32, d[1] as f32, d[2] as f32);
        }
    }

    fn rotate_degrees(&mut self, h: Handle, d: [f64; 3]) {
        if let Some(t) = self.ctx.scene.transform_mut(ent(h)) {
            let delta = Quat::from_euler_degrees(d[0] as f32, d[1] as f32, d[2] as f32);
            t.rotation = (delta * t.rotation).normalized();
        }
    }

    fn destroy(&mut self, h: Handle) {
        self.ctx.scene.destroy_entity(ent(h));
    }

    fn tags(&self, h: Handle) -> Vec<String> {
        self.ctx
            .scene
            .get::<Tags>(ent(h))
            .map(|t| t.0.clone())
            .unwrap_or_default()
    }

    fn key_down(&self, name: &str) -> bool {
        Key::from_name(name).map_or(false, |k| self.ctx.input.key_down(k))
    }

    fn key_pressed(&self, name: &str) -> bool {
        Key::from_name(name).map_or(false, |k| self.ctx.input.key_pressed(k))
    }

    fn mouse_position(&self) -> [f64; 2] {
        let Vec2 { x, y } = self.ctx.input.mouse_position;
        [x as f64, y as f64]
    }

    fn delta_time(&self) -> f64 {
        self.ctx.time.delta as f64
    }

    fn total_time(&self) -> f64 {
        self.ctx.time.total as f64
    }

    fn frame_count(&self) -> f64 {
        self.ctx.time.frame as f64
    }
}

/// Привязка «сущность → класс DS Script».
#[derive(Debug, Clone)]
struct Binding {
    entity: Entity,
    class: String,
}

/// Система движка, которая исполняет DS Script.
pub struct ScriptSystem {
    program: Program,
    vm: Option<Vm>,
    pending: Vec<Binding>,
    live: HashSet<Handle>,
    /// Ошибки выполнения; движок их не прерывают, а складывает сюда и в журнал.
    pub errors: Vec<String>,
}

impl ScriptSystem {
    /// Разбирает исходный текст и готовит систему. Ошибка синтаксиса возвращается сразу.
    pub fn from_source(src: &str) -> Result<ScriptSystem, DsError> {
        Ok(ScriptSystem {
            program: parse(src)?,
            vm: None,
            pending: Vec::new(),
            live: HashSet::new(),
            errors: Vec::new(),
        })
    }

    /// Привязывает класс `class` к сущности `e`. Экземпляр появится на ближайшем шаге.
    pub fn bind(&mut self, e: Entity, class: &str) {
        self.pending.push(Binding { entity: e, class: class.to_string() });
    }

    /// Имена классов, объявленных в скрипте.
    pub fn class_names(&self) -> Vec<String> {
        self.program.entities.iter().map(|e| e.name.clone()).collect()
    }

    fn report(&mut self, ctx: &mut Context, err: DsError) {
        let text = err.to_string();
        ctx.log(format!("[DS Script] {}", text));
        self.errors.push(text);
    }

    fn ensure_vm(&mut self, ctx: &mut Context) {
        if self.vm.is_some() {
            return;
        }
        let program = self.program.clone();
        let result = {
            let mut host = EngineHost { ctx: &mut *ctx };
            Vm::new(program, &mut host)
        };
        match result {
            Ok(vm) => self.vm = Some(vm),
            Err(e) => {
                self.report(ctx, e);
                // Без VM работать нельзя: используем пустую программу, чтобы не падать повторно.
                let mut host = EngineHost { ctx: &mut *ctx };
                if let Ok(vm) = Vm::new(Program::default(), &mut host) {
                    self.vm = Some(vm);
                }
            }
        }
    }

    fn run<F>(&mut self, ctx: &mut Context, f: F)
    where
        F: FnOnce(&mut Vm, &mut EngineHost) -> Result<(), DsError>,
    {
        let result = {
            let vm = match self.vm.as_mut() {
                Some(vm) => vm,
                None => return,
            };
            let mut host = EngineHost { ctx: &mut *ctx };
            f(vm, &mut host)
        };
        if let Err(e) = result {
            self.report(ctx, e);
        }
    }
}

impl System for ScriptSystem {
    fn update(&mut self, ctx: &mut Context) {
        self.ensure_vm(ctx);

        // 1. Новые привязки: создать экземпляр и вызвать start.
        let pending = std::mem::take(&mut self.pending);
        for b in pending {
            if !ctx.scene.is_alive(b.entity) {
                continue;
            }
            let handle = b.entity.to_bits();
            let class = b.class.clone();
            self.run(ctx, |vm, host| {
                vm.instantiate(host, &class, handle)?;
                vm.call_event(host, handle, "start", None)?;
                Ok(())
            });
            if self.vm.as_ref().map_or(false, |vm| vm.is_instance(handle)) {
                self.live.insert(handle);
            }
        }

        // 2. Удалить экземпляры уничтоженных сущностей.
        let dead: Vec<Handle> = self
            .live
            .iter()
            .copied()
            .filter(|h| !ctx.scene.is_alive(ent(*h)))
            .collect();
        for h in dead {
            self.live.remove(&h);
            if let Some(vm) = self.vm.as_mut() {
                vm.remove_instance(h);
            }
        }

        // 3. update у всех живых экземпляров (в порядке хэндлов — детерминированно).
        let mut handles: Vec<Handle> = self.live.iter().copied().collect();
        handles.sort();
        for h in handles.iter().copied() {
            self.run(ctx, |vm, host| {
                vm.call_event(host, h, "update", None)?;
                Ok(())
            });
        }

        // 4. Коллизии: обе стороны получают on collision(other).
        let pairs = find_collisions(&ctx.scene);
        for c in pairs {
            let (a, b) = (c.a.to_bits(), c.b.to_bits());
            if self.live.contains(&a) {
                self.run(ctx, |vm, host| {
                    vm.call_event(host, a, "collision", Some(Value::Entity(b)))?;
                    Ok(())
                });
            }
            if self.live.contains(&b) {
                self.run(ctx, |vm, host| {
                    vm.call_event(host, b, "collision", Some(Value::Entity(a)))?;
                    Ok(())
                });
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use dviglo_core::engine::Engine;
    use dviglo_core::physics::BoxCollider;
    use dviglo_core::scene::Transform;

    fn engine_with(src: &str) -> (Engine, ScriptSystem) {
        (Engine::new(), ScriptSystem::from_source(src).unwrap())
    }

    #[test]
    fn start_and_update_move_entity() {
        let src = r#"
            entity Mover {
                var speed = 2.0
                on start { setPosition(1, 0, 0) }
                on update { move(speed * time.deltaTime, 0, 0) }
            }
        "#;
        let (mut engine, sys) = engine_with(src);
        let e = engine.ctx.scene.create_entity();
        engine.ctx.scene.add(e, Transform::default());
        let mut sys = sys;
        sys.bind(e, "Mover");
        engine.add_system(sys);
        engine.run_steps(60);
        let x = engine.ctx.scene.transform(e).unwrap().position.x;
        // start ставит x=1, затем 60 шагов по 2 * (1/60) = 2 → x ≈ 3.
        assert!((x - 3.0).abs() < 1e-3, "x = {}", x);
    }

    #[test]
    fn input_key_controls_movement() {
        let src = r#"
            entity Walker {
                on update {
                    if input.key("KeyD") { move(1, 0, 0) }
                }
            }
        "#;
        let (mut engine, sys) = engine_with(src);
        let e = engine.ctx.scene.create_entity();
        engine.ctx.scene.add(e, Transform::default());
        let mut sys = sys;
        sys.bind(e, "Walker");
        engine.add_system(sys);
        engine.ctx.input.press_key(Key::D);
        engine.run_steps(10);
        let x = engine.ctx.scene.transform(e).unwrap().position.x;
        assert!((x - 10.0).abs() < 1e-3, "x = {}", x);
    }

    #[test]
    fn collision_handler_receives_other_entity() {
        let src = r#"
            entity Hitter {
                var hits = 0
                on collision(other) {
                    if other.tags.has("ground") { print("hit") }
                }
            }
        "#;
        let (mut engine, sys) = engine_with(src);
        let a = engine.ctx.scene.create_entity();
        engine.ctx.scene.add(a, Transform::default());
        engine.ctx.scene.add(a, BoxCollider { half_extents: Vec3::ONE });
        let b = engine.ctx.scene.create_entity();
        engine.ctx.scene.add(b, Transform::default());
        engine.ctx.scene.add(b, BoxCollider { half_extents: Vec3::ONE });
        engine.ctx.scene.add(b, Tags(vec!["ground".into()]));
        let mut sys = sys;
        sys.bind(a, "Hitter");
        engine.add_system(sys);
        engine.run_steps(1);
        let logs = engine.ctx.take_logs();
        assert!(logs.iter().any(|l| l == "hit"), "logs = {:?}", logs);
    }

    #[test]
    fn runtime_error_is_reported_not_panicking() {
        let src = "entity Bad { on start { var x = nosuch } }";
        let (mut engine, sys) = engine_with(src);
        let e = engine.ctx.scene.create_entity();
        let mut sys = sys;
        sys.bind(e, "Bad");
        engine.add_system(sys);
        engine.run_steps(2);
        assert!(!engine.ctx.take_logs().is_empty());
    }
}
