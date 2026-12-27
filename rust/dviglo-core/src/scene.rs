//! Сцена: сущности (entities), трансформы, иерархия родитель→потомки и компоненты.
//!
//! Компоненты — это любые `'static` типы. Хранятся по `TypeId`, поэтому
//! `scene.add(e, Health(100))` и `scene.get::<Health>(e)` работают без регистрации.

use std::any::{Any, TypeId};
use std::collections::HashMap;

use crate::math::{Mat4, Quat, Vec3};

/// Хэндл сущности. Содержит индекс и поколение, поэтому старый хэндл
/// после уничтожения сущности перестаёт быть валидным.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct Entity {
    index: u32,
    generation: u32,
}

impl Entity {
    pub fn index(self) -> u32 {
        self.index
    }

    /// Упаковка хэндла в одно число (для скриптов).
    pub fn to_bits(self) -> u64 {
        ((self.index as u64) << 32) | self.generation as u64
    }

    pub fn from_bits(bits: u64) -> Entity {
        Entity { index: (bits >> 32) as u32, generation: bits as u32 }
    }
}

/// Теги сущности, например `"ground"`, `"coin"`, `"enemy"`.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct Tags(pub Vec<String>);

impl Tags {
    pub fn has(&self, tag: &str) -> bool {
        self.0.iter().any(|t| t == tag)
    }
}

/// Локальный трансформ сущности относительно родителя (или мира, если родителя нет).
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Transform {
    pub position: Vec3,
    pub rotation: Quat,
    pub scale: Vec3,
}

impl Default for Transform {
    fn default() -> Self {
        Self {
            position: Vec3::ZERO,
            rotation: Quat::IDENTITY,
            scale: Vec3::ONE,
        }
    }
}

#[derive(Default)]
pub struct Scene {
    generations: Vec<u32>,
    alive: Vec<bool>,
    free: Vec<u32>,
    transforms: HashMap<Entity, Transform>,
    parents: HashMap<Entity, Entity>,
    children: HashMap<Entity, Vec<Entity>>,
    components: HashMap<TypeId, HashMap<Entity, Box<dyn Any>>>,
}

impl Scene {
    pub fn new() -> Self {
        Self::default()
    }

    /// Создаёт новую сущность с трансформом по умолчанию.
    pub fn create_entity(&mut self) -> Entity {
        let index = match self.free.pop() {
            Some(i) => i,
            None => {
                self.generations.push(0);
                self.alive.push(false);
                (self.generations.len() - 1) as u32
            }
        };
        let i = index as usize;
        self.alive[i] = true;
        let entity = Entity { index, generation: self.generations[i] };
        self.transforms.insert(entity, Transform::default());
        entity
    }

    pub fn is_alive(&self, e: Entity) -> bool {
        let i = e.index as usize;
        i < self.alive.len() && self.alive[i] && self.generations[i] == e.generation
    }

    pub fn entity_count(&self) -> usize {
        self.alive.iter().filter(|a| **a).count()
    }

    /// Уничтожает сущность, её компоненты и всех потомков.
    pub fn destroy_entity(&mut self, e: Entity) {
        if !self.is_alive(e) {
            return;
        }
        let kids = self.children.remove(&e).unwrap_or_default();
        for kid in kids {
            self.destroy_entity(kid);
        }
        if let Some(parent) = self.parents.remove(&e) {
            if let Some(list) = self.children.get_mut(&parent) {
                list.retain(|c| *c != e);
            }
        }
        for map in self.components.values_mut() {
            map.remove(&e);
        }
        self.transforms.remove(&e);
        let i = e.index as usize;
        self.alive[i] = false;
        self.generations[i] = self.generations[i].wrapping_add(1);
        self.free.push(e.index);
    }

    /// Добавляет компонент типа `T` (заменяет предыдущий такого же типа).
    pub fn add<T: 'static>(&mut self, e: Entity, component: T) {
        if !self.is_alive(e) {
            return;
        }
        let boxed: Box<dyn Any> = Box::new(component);
        self.components
            .entry(TypeId::of::<T>())
            .or_insert_with(HashMap::new)
            .insert(e, boxed);
    }

    pub fn get<T: 'static>(&self, e: Entity) -> Option<&T> {
        let boxed = self.components.get(&TypeId::of::<T>())?.get(&e)?;
        let any: &dyn Any = &**boxed;
        any.downcast_ref::<T>()
    }

    pub fn get_mut<T: 'static>(&mut self, e: Entity) -> Option<&mut T> {
        let boxed = self.components.get_mut(&TypeId::of::<T>())?.get_mut(&e)?;
        let any: &mut dyn Any = &mut **boxed;
        any.downcast_mut::<T>()
    }

    pub fn has<T: 'static>(&self, e: Entity) -> bool {
        self.components
            .get(&TypeId::of::<T>())
            .map_or(false, |m| m.contains_key(&e))
    }

    pub fn remove<T: 'static>(&mut self, e: Entity) {
        if let Some(m) = self.components.get_mut(&TypeId::of::<T>()) {
            m.remove(&e);
        }
    }

    /// Все живые сущности с компонентом `T`, отсортированные по индексу (детерминированный порядок).
    pub fn entities_with<T: 'static>(&self) -> Vec<Entity> {
        let mut out: Vec<Entity> = match self.components.get(&TypeId::of::<T>()) {
            Some(m) => m.keys().copied().filter(|e| self.is_alive(*e)).collect(),
            None => Vec::new(),
        };
        out.sort();
        out
    }

    pub fn transform(&self, e: Entity) -> Option<&Transform> {
        self.transforms.get(&e)
    }

    pub fn transform_mut(&mut self, e: Entity) -> Option<&mut Transform> {
        self.transforms.get_mut(&e)
    }

    /// Задаёт родителя. Возвращает `false`, если это создало бы цикл или сущность мертва.
    pub fn set_parent(&mut self, child: Entity, parent: Option<Entity>) -> bool {
        if !self.is_alive(child) {
            return false;
        }
        if let Some(p) = parent {
            if !self.is_alive(p) || p == child || self.is_ancestor(child, p) {
                return false;
            }
        }
        if let Some(old) = self.parents.remove(&child) {
            if let Some(list) = self.children.get_mut(&old) {
                list.retain(|c| *c != child);
            }
        }
        if let Some(p) = parent {
            self.parents.insert(child, p);
            self.children.entry(p).or_insert_with(Vec::new).push(child);
        }
        true
    }

    pub fn parent(&self, e: Entity) -> Option<Entity> {
        self.parents.get(&e).copied()
    }

    pub fn children(&self, e: Entity) -> &[Entity] {
        match self.children.get(&e) {
            Some(v) => v.as_slice(),
            None => &[],
        }
    }

    /// Проверяет, является ли `ancestor` одним из предков `of`.
    fn is_ancestor(&self, ancestor: Entity, of: Entity) -> bool {
        let mut cur = self.parent(of);
        while let Some(c) = cur {
            if c == ancestor {
                return true;
            }
            cur = self.parent(c);
        }
        false
    }

    /// Мировая матрица сущности (перемножение локальных матриц по цепочке родителей).
    pub fn world_matrix(&self, e: Entity) -> Mat4 {
        let local = match self.transforms.get(&e) {
            Some(t) => Mat4::from_trs(t.position, t.rotation, t.scale),
            None => Mat4::IDENTITY,
        };
        match self.parent(e) {
            Some(p) => self.world_matrix(p) * local,
            None => local,
        }
    }

    pub fn world_position(&self, e: Entity) -> Vec3 {
        self.world_matrix(e).translation()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[derive(Debug, PartialEq)]
    struct Health(i32);

    #[test]
    fn add_get_remove_component() {
        let mut s = Scene::new();
        let e = s.create_entity();
        assert!(!s.has::<Health>(e));
        s.add(e, Health(100));
        assert_eq!(s.get::<Health>(e), Some(&Health(100)));
        s.get_mut::<Health>(e).unwrap().0 -= 30;
        assert_eq!(s.get::<Health>(e), Some(&Health(70)));
        s.remove::<Health>(e);
        assert!(s.get::<Health>(e).is_none());
    }

    #[test]
    fn stale_handle_is_invalid_after_destroy_and_reuse() {
        let mut s = Scene::new();
        let a = s.create_entity();
        s.add(a, Health(1));
        s.destroy_entity(a);
        assert!(!s.is_alive(a));
        let b = s.create_entity();
        assert_eq!(a.index(), b.index());
        assert!(s.is_alive(b));
        assert!(!s.is_alive(a));
        assert!(s.get::<Health>(b).is_none());
    }

    #[test]
    fn destroying_parent_destroys_children() {
        let mut s = Scene::new();
        let p = s.create_entity();
        let c = s.create_entity();
        assert!(s.set_parent(c, Some(p)));
        s.destroy_entity(p);
        assert!(!s.is_alive(c));
        assert_eq!(s.entity_count(), 0);
    }

    #[test]
    fn set_parent_rejects_cycles() {
        let mut s = Scene::new();
        let a = s.create_entity();
        let b = s.create_entity();
        assert!(s.set_parent(b, Some(a)));
        assert!(!s.set_parent(a, Some(b)));
        assert!(!s.set_parent(a, Some(a)));
    }

    #[test]
    fn world_position_composes_parent_transform() {
        let mut s = Scene::new();
        let p = s.create_entity();
        let c = s.create_entity();
        s.transform_mut(p).unwrap().position = Vec3::new(10.0, 0.0, 0.0);
        s.transform_mut(c).unwrap().position = Vec3::new(0.0, 5.0, 0.0);
        s.set_parent(c, Some(p));
        let w = s.world_position(c);
        assert!((w.x - 10.0).abs() < 1e-5 && (w.y - 5.0).abs() < 1e-5);
    }

    #[test]
    fn entities_with_is_sorted_and_skips_dead() {
        let mut s = Scene::new();
        let a = s.create_entity();
        let b = s.create_entity();
        let c = s.create_entity();
        s.add(c, Health(1));
        s.add(a, Health(1));
        s.add(b, Health(1));
        s.destroy_entity(b);
        assert_eq!(s.entities_with::<Health>(), vec![a, c]);
    }
}
