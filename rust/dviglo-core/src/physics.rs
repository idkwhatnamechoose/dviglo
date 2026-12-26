//! Physics — физический движок

use crate::math::Vec3;
use crate::scene::EntityId;

pub struct PhysicsWorld {
    pub gravity: Vec3,
    bodies: Vec<RigidBody>,
    colliders: Vec<Collider>,
    collisions: Vec<CollisionEvent>,
}

impl PhysicsWorld {
    pub fn new() -> Self {
        Self { gravity: Vec3::new(0.0, -9.81, 0.0), bodies: Vec::new(), colliders: Vec::new(), collisions: Vec::new() }
    }

    pub fn add_body(&mut self, body: RigidBody) { self.bodies.push(body); }
    pub fn add_collider(&mut self, col: Collider) { self.colliders.push(col); }
    pub fn body_count(&self) -> usize { self.bodies.len() }

    pub fn set_gravity(&mut self, x: f32, y: f32, z: f32) { self.gravity = Vec3::new(x, y, z); }

    pub fn fixed_update(&mut self, dt: f32) {
        self.collisions.clear();
        for body in &mut self.bodies {
            if body.is_kinematic { continue; }
            if body.use_gravity {
                body.velocity = body.velocity + self.gravity * dt;
            }
            body.velocity = body.velocity * (1.0 - body.drag * dt);
        }
        // Collision detection
        self.check_collisions();
    }

    fn check_collisions(&mut self) {
        // AABB overlap check between colliders
        for i in 0..self.colliders.len() {
            for j in (i+1)..self.colliders.len() {
                if self.colliders[i].overlaps(&self.colliders[j]) {
                    self.collisions.push(CollisionEvent {
                        entity_a: self.colliders[i].entity,
                        entity_b: self.colliders[j].entity,
                        is_trigger: self.colliders[i].is_trigger || self.colliders[j].is_trigger,
                    });
                }
            }
        }
    }

    pub fn raycast(&self, origin: Vec3, direction: Vec3, max_dist: f32) -> Option<RaycastHit> {
        // Simplified raycast
        for col in &self.colliders {
            if let Some(hit) = col.ray_intersect(origin, direction, max_dist) {
                return Some(hit);
            }
        }
        None
    }

    pub fn get_collisions(&self) -> &[CollisionEvent] { &self.collisions }
}

#[derive(Debug, Clone)]
pub struct RigidBody {
    pub entity: EntityId,
    pub mass: f32,
    pub velocity: Vec3,
    pub angular_velocity: Vec3,
    pub use_gravity: bool,
    pub is_kinematic: bool,
    pub drag: f32,
}

impl RigidBody {
    pub fn new(entity: EntityId) -> Self {
        Self { entity, mass: 1.0, velocity: Vec3::ZERO, angular_velocity: Vec3::ZERO, use_gravity: true, is_kinematic: false, drag: 0.0 }
    }

    pub fn add_force(&mut self, force: Vec3) { self.velocity = self.velocity + force * (1.0 / self.mass); }
}

#[derive(Debug, Clone)]
pub struct Collider {
    pub entity: EntityId,
    pub shape: ColliderShape,
    pub center: Vec3,
    pub is_trigger: bool,
}

#[derive(Debug, Clone)]
pub enum ColliderShape {
    Box { size: Vec3 },
    Sphere { radius: f32 },
    Capsule { radius: f32, height: f32 },
}

impl Collider {
    pub fn overlaps(&self, other: &Collider) -> bool {
        match (&self.shape, &other.shape) {
            (ColliderShape::Box { size: sa }, ColliderShape::Box { size: sb }) => {
                let pa = self.center;
                let pb = other.center;
                (pa.x - pb.x).abs() < (sa.x + sb.x) / 2.0 &&
                (pa.y - pb.y).abs() < (sa.y + sb.y) / 2.0 &&
                (pa.z - pb.z).abs() < (sa.z + sb.z) / 2.0
            }
            _ => false,
        }
    }

    pub fn ray_intersect(&self, origin: Vec3, dir: Vec3, max_dist: f32) -> Option<RaycastHit> {
        // Simplified AABB raycast
        None
    }
}

#[derive(Debug, Clone)]
pub struct CollisionEvent {
    pub entity_a: EntityId,
    pub entity_b: EntityId,
    pub is_trigger: bool,
}

pub struct RaycastHit {
    pub entity: EntityId,
    pub point: Vec3,
    pub normal: Vec3,
    pub distance: f32,
}
