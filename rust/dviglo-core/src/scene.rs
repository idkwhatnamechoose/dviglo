//! Scene / ECS — Entity Component System

use crate::math::{Vec3, Quat, Mat4};
use std::collections::HashMap;
use std::any::{Any, TypeId};

pub type ComponentId = u64;
pub type EntityId = u64;

/// Transform компонента
#[derive(Debug, Clone)]
pub struct Transform {
    pub position: Vec3,
    pub rotation: Quat,
    pub scale: Vec3,
}

impl Transform {
    pub fn new() -> Self {
        Self { position: Vec3::ZERO, rotation: Quat::identity(), scale: Vec3::ONE }
    }

    pub fn translate(&mut self, dx: f32, dy: f32, dz: f32) {
        self.position.x += dx;
        self.position.y += dy;
        self.position.z += dz;
    }

    pub fn rotate_y(&mut self, angle: f32) {
        self.rotation = Quat::from_axis_angle(Vec3::UP, angle);
    }

    pub fn world_matrix(&self) -> Mat4 {
        // Simplified: just translation * scale
        let t = Mat4::translation(self.position.x, self.position.y, self.position.z);
        let s = Mat4::scale(self.scale.x, self.scale.y, self.scale.z);
        t.multiply(&s)
    }
}

impl Default for Transform {
    fn default() -> Self { Self::new() }
}

/// Трейт для компонентов
pub trait Component: Any + Send + Sync {
    fn type_name(&self) -> &'static str { std::any::type_name::<Self>() }
    fn as_any(&self) -> &dyn Any;
    fn as_any_mut(&mut self) -> &mut dyn Any;

    /// Вызывается при старте
    fn on_start(&mut self, _ctx: &mut crate::engine::Context) {}
    /// Вызывается каждый кадр
    fn on_update(&mut self, _ctx: &mut crate::engine::Context, _dt: f32) {}
    /// Вызывается при столкновении
    fn on_collision(&mut self, _ctx: &mut crate::engine::Context, _other: Entity) {}
    /// Вызывается при уничтожении
    fn on_destroy(&mut self, _ctx: &mut crate::engine::Context) {}
}

/// Entity — игровой объект
#[derive(Clone)]
pub struct Entity {
    pub id: EntityId,
    pub name: String,
    pub active: bool,
    pub visible: bool,
    pub tags: Vec<String>,
    pub transform: Transform,
    pub parent: Option<EntityId>,
    pub children: Vec<EntityId>,
    components: HashMap<TypeId, Box<dyn Component>>,
}

impl Entity {
    pub fn new(name: &str) -> Self {
        static mut NEXT_ID: EntityId = 0;
        unsafe { NEXT_ID += 1; }
        Self {
            id: unsafe { NEXT_ID },
            name: name.to_string(),
            active: true,
            visible: true,
            tags: Vec::new(),
            transform: Transform::new(),
            parent: None,
            children: Vec::new(),
            components: HashMap::new(),
        }
    }

    /// Добавить компонент
    pub fn add_component<T: Component + 'static>(&mut self, component: T) -> &mut Self {
        self.components.insert(TypeId::of::<T>(), Box::new(component));
        self
    }

    /// Получить компонент
    pub fn get_component<T: Component + 'static>(&self) -> Option<&T> {
        self.components.get(&TypeId::of::<T>()).and_then(|c| c.as_any().downcast_ref::<T>())
    }

    /// Получить изменяемый компонент
    pub fn get_component_mut<T: Component + 'static>(&mut self) -> Option<&mut T> {
        self.components.get_mut(&TypeId::of::<T>()).and_then(|c| c.as_any_mut().downcast_mut::<T>())
    }

    /// Проверить наличие компонента
    pub fn has_component<T: Component + 'static>(&self) -> bool {
        self.components.contains_key(&TypeId::of::<T>())
    }

    /// Удалить компонент
    pub fn remove_component<T: Component + 'static>(&mut self) {
        self.components.remove(&TypeId::of::<T>());
    }

    /// Добавить тег
    pub fn add_tag(&mut self, tag: &str) -> &mut Self {
        if !self.tags.contains(&tag.to_string()) {
            self.tags.push(tag.to_string());
        }
        self
    }

    /// Проверить тег
    pub fn has_tag(&self, tag: &str) -> bool {
        self.tags.contains(&tag.to_string())
    }

    /// Установить позицию
    pub fn set_position(&mut self, x: f32, y: f32, z: f32) {
        self.transform.position = Vec3::new(x, y, z);
    }

    /// Переместить
    pub fn translate(&mut self, dx: f32, dy: f32, dz: f32) {
        self.transform.translate(dx, dy, dz);
    }

    /// Получить мировую позицию
    pub fn world_position(&self) -> Vec3 {
        self.transform.position
    }
}

/// Builder для Entity
pub struct EntityBuilder {
    entity: Entity,
}

impl EntityBuilder {
    pub fn new(name: &str) -> Self {
        Self { entity: Entity::new(name) }
    }

    pub fn position(mut self, x: f32, y: f32, z: f32) -> Self {
        self.entity.set_position(x, y, z);
        self
    }

    pub fn tag(mut self, tag: &str) -> Self {
        self.entity.add_tag(tag);
        self
    }

    pub fn component<T: Component + 'static>(mut self, comp: T) -> Self {
        self.entity.add_component(comp);
        self
    }

    pub fn build(self) -> Entity {
        self.entity
    }
}

/// Scene — коллекция Entity
pub struct Scene {
    pub name: String,
    entities: HashMap<EntityId, Entity>,
    spawn_queue: Vec<Entity>,
    destroy_queue: Vec<EntityId>,
}

impl Scene {
    pub fn new(name: &str) -> Self {
        Self {
            name: name.to_string(),
            entities: HashMap::new(),
            spawn_queue: Vec::new(),
            destroy_queue: Vec::new(),
        }
    }

    pub fn spawn(&mut self, entity: Entity) -> EntityId {
        let id = entity.id;
        self.entities.insert(id, entity);
        id
    }

    pub fn spawn_queued(&mut self, entity: Entity) -> EntityId {
        let id = entity.id;
        self.spawn_queue.push(entity);
        id
    }

    pub fn destroy(&mut self, id: EntityId) {
        self.destroy_queue.push(id);
    }

    pub fn get(&self, id: EntityId) -> Option<&Entity> {
        self.entities.get(&id)
    }

    pub fn get_mut(&mut self, id: EntityId) -> Option<&mut Entity> {
        self.entities.get_mut(&id)
    }

    pub fn find_by_name(&self, name: &str) -> Option<&Entity> {
        self.entities.values().find(|e| e.name == name)
    }

    pub fn find_by_tag(&self, tag: &str) -> Vec<&Entity> {
        self.entities.values().filter(|e| e.has_tag(tag)).collect()
    }

    pub fn all_entities(&self) -> Vec<&Entity> {
        self.entities.values().collect()
    }

    pub fn entity_count(&self) -> usize {
        self.entities.len()
    }

    pub fn update(&mut self, ctx: &mut crate::engine::Context, dt: f32) {
        // Process queued spawns
        for entity in self.spawn_queue.drain(..) {
            self.entities.insert(entity.id, entity);
        }

        // Update all entities
        let ids: Vec<EntityId> = self.entities.keys().cloned().collect();
        for id in ids {
            if let Some(entity) = self.entities.get_mut(&id) {
                if !entity.active { continue; }
                // Update components would be called here with ctx
            }
        }

        // Process queued destroys
        for id in self.destroy_queue.drain(..) {
            self.entities.remove(&id);
        }
    }
}
