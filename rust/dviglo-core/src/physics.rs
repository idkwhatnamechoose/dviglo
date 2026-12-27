//! Простая физика: пересечения выровненных по осям боксов (AABB) в мировых координатах.
//!
//! Пока без вращения и масштаба коллайдера, без реакции на столкновения и без
//! динамики тел — только обнаружение пересечений. Этого достаточно для триггеров
//! и простых проверок «попал ли игрок в зону».

use crate::math::Vec3;
use crate::scene::{Entity, Scene};

/// Коллайдер-бокс. `half_extents` — половины размеров по осям, в локальных единицах.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct BoxCollider {
    pub half_extents: Vec3,
}

/// Пара сущностей, чьи боксы пересекаются. `a` всегда имеет меньший индекс, чем `b`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Collision {
    pub a: Entity,
    pub b: Entity,
}

/// Пересекаются ли два AABB с центрами `ca`, `cb` и полуразмерами `ha`, `hb`.
pub fn aabb_overlap(ca: Vec3, ha: Vec3, cb: Vec3, hb: Vec3) -> bool {
    (ca.x - cb.x).abs() <= ha.x + hb.x
        && (ca.y - cb.y).abs() <= ha.y + hb.y
        && (ca.z - cb.z).abs() <= ha.z + hb.z
}

/// Находит все пары пересекающихся коллайдеров. Сложность O(n²) — для малых сцен.
pub fn find_collisions(scene: &Scene) -> Vec<Collision> {
    let entities = scene.entities_with::<BoxCollider>();
    let mut out = Vec::new();
    for (i, &a) in entities.iter().enumerate() {
        for &b in &entities[i + 1..] {
            if let (Some(ca), Some(cb)) = (scene.get::<BoxCollider>(a), scene.get::<BoxCollider>(b)) {
                let pa = scene.world_position(a);
                let pb = scene.world_position(b);
                if aabb_overlap(pa, ca.half_extents, pb, cb.half_extents) {
                    out.push(Collision { a, b });
                }
            }
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn boxes_overlap_and_separate() {
        let h = Vec3::new(0.5, 0.5, 0.5);
        assert!(aabb_overlap(Vec3::ZERO, h, Vec3::new(0.9, 0.0, 0.0), h));
        assert!(!aabb_overlap(Vec3::ZERO, h, Vec3::new(1.5, 0.0, 0.0), h));
    }

    #[test]
    fn find_collisions_uses_world_positions() {
        let mut s = Scene::new();
        let a = s.create_entity();
        let b = s.create_entity();
        let box1 = BoxCollider { half_extents: Vec3::new(0.5, 0.5, 0.5) };
        s.add(a, box1);
        s.add(b, box1);
        s.transform_mut(b).unwrap().position = Vec3::new(3.0, 0.0, 0.0);
        assert!(find_collisions(&s).is_empty());
        s.transform_mut(b).unwrap().position = Vec3::new(0.7, 0.0, 0.0);
        assert_eq!(find_collisions(&s), vec![Collision { a, b }]);
    }
}
