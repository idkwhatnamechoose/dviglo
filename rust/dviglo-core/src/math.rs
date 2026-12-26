//! Математические типы для 2D и 3D

use serde::{Serialize, Deserialize};
use std::ops::{Add, Sub, Mul, Div, Neg};

/// 2D вектор
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Vec2 {
    pub x: f32,
    pub y: f32,
}

impl Vec2 {
    pub const ZERO: Self = Self { x: 0.0, y: 0.0 };
    pub const ONE: Self = Self { x: 1.0, y: 1.0 };
    pub const UP: Self = Self { x: 0.0, y: 1.0 };
    pub const RIGHT: Self = Self { x: 1.0, y: 0.0 };

    pub fn new(x: f32, y: f32) -> Self { Self { x, y } }

    pub fn length(&self) -> f32 { (self.x * self.x + self.y * self.y).sqrt() }
    pub fn length_sq(&self) -> f32 { self.x * self.x + self.y * self.y }

    pub fn normalized(&self) -> Self {
        let l = self.length();
        if l > 0.0 { Self { x: self.x / l, y: self.y / l } } else { Self::ZERO }
    }

    pub fn dot(a: Self, b: Self) -> f32 { a.x * b.x + a.y * b.y }
    pub fn cross(a: Self, b: Self) -> f32 { a.x * b.y - a.y * b.x }
    pub fn distance(a: Self, b: Self) -> f32 { (a - b).length() }

    pub fn lerp(a: Self, b: Self, t: f32) -> Self {
        Self { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
    }

    pub fn angle(&self) -> f32 { self.y.atan2(self.x) }

    pub fn rotate(&self, angle: f32) -> Self {
        let c = angle.cos();
        let s = angle.sin();
        Self { x: self.x * c - self.y * s, y: self.x * s + self.y * c }
    }
}

impl Add for Vec2 { type Output = Self; fn add(self, rhs: Self) -> Self { Self { x: self.x + rhs.x, y: self.y + rhs.y } } }
impl Sub for Vec2 { type Output = Self; fn sub(self, rhs: Self) -> Self { Self { x: self.x - rhs.x, y: self.y - rhs.y } } }
impl Mul<f32> for Vec2 { type Output = Self; fn mul(self, rhs: f32) -> Self { Self { x: self.x * rhs, y: self.y * rhs } } }
impl Div<f32> for Vec2 { type Output = Self; fn div(self, rhs: f32) -> Self { Self { x: self.x / rhs, y: self.y / rhs } } }
impl Neg for Vec2 { type Output = Self; fn neg(self) -> Self { Self { x: -self.x, y: -self.y } } }

/// 3D вектор
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Vec3 {
    pub x: f32,
    pub y: f32,
    pub z: f32,
}

impl Vec3 {
    pub const ZERO: Self = Self { x: 0.0, y: 0.0, z: 0.0 };
    pub const ONE: Self = Self { x: 1.0, y: 1.0, z: 1.0 };
    pub const UP: Self = Self { x: 0.0, y: 1.0, z: 0.0 };
    pub const DOWN: Self = Self { x: 0.0, y: -1.0, z: 0.0 };
    pub const FORWARD: Self = Self { x: 0.0, y: 0.0, z: -1.0 };
    pub const BACK: Self = Self { x: 0.0, y: 0.0, z: 1.0 };
    pub const RIGHT: Self = Self { x: 1.0, y: 0.0, z: 0.0 };
    pub const LEFT: Self = Self { x: -1.0, y: 0.0, z: 0.0 };

    pub fn new(x: f32, y: f32, z: f32) -> Self { Self { x, y, z } }

    pub fn length(&self) -> f32 { (self.x * self.x + self.y * self.y + self.z * self.z).sqrt() }
    pub fn length_sq(&self) -> f32 { self.x * self.x + self.y * self.y + self.z * self.z }

    pub fn normalized(&self) -> Self {
        let l = self.length();
        if l > 0.0 { Self { x: self.x / l, y: self.y / l, z: self.z / l } } else { Self::ZERO }
    }

    pub fn dot(a: Self, b: Self) -> f32 { a.x * b.x + a.y * b.y + a.z * b.z }

    pub fn cross(a: Self, b: Self) -> Self {
        Self {
            x: a.y * b.z - a.z * b.y,
            y: a.z * b.x - a.x * b.z,
            z: a.x * b.y - a.y * b.x,
        }
    }

    pub fn distance(a: Self, b: Self) -> f32 { (a - b).length() }

    pub fn lerp(a: Self, b: Self, t: f32) -> Self {
        Self { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }
    }

    pub fn reflect(incident: Self, normal: Self) -> Self {
        incident - normal * (2.0 * Self::dot(incident, normal))
    }

    pub fn to_vec2(&self) -> Vec2 { Vec2::new(self.x, self.y) }
}

impl Add for Vec3 { type Output = Self; fn add(self, rhs: Self) -> Self { Self { x: self.x + rhs.x, y: self.y + rhs.y, z: self.z + rhs.z } } }
impl Sub for Vec3 { type Output = Self; fn sub(self, rhs: Self) -> Self { Self { x: self.x - rhs.x, y: self.y - rhs.y, z: self.z - rhs.z } } }
impl Mul<f32> for Vec3 { type Output = Self; fn mul(self, rhs: f32) -> Self { Self { x: self.x * rhs, y: self.y * rhs, z: self.z * rhs } } }
impl Div<f32> for Vec3 { type Output = Self; fn div(self, rhs: f32) -> Self { Self { x: self.x / rhs, y: self.y / rhs, z: self.z / rhs } } }
impl Neg for Vec3 { type Output = Self; fn neg(self) -> Self { Self { x: -self.x, y: -self.y, z: -self.z } } }

impl std::fmt::Display for Vec3 {
    fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
        write!(f, "({}, {}, {})", self.x, self.y, self.z)
    }
}

/// 4D вектор
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Vec4 { pub x: f32, pub y: f32, pub z: f32, pub w: f32 }

impl Vec4 {
    pub fn new(x: f32, y: f32, z: f32, w: f32) -> Self { Self { x, y, z, w } }
    pub fn from_vec3(v: Vec3, w: f32) -> Self { Self { x: v.x, y: v.y, z: v.z, w } }
    pub fn to_vec3(&self) -> Vec3 { Vec3::new(self.x / self.w, self.y / self.w, self.z / self.w) }
}

/// 4x4 матрица (column-major)
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Mat4 { pub data: [f32; 16] }

impl Mat4 {
    pub fn identity() -> Self {
        Self { data: [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1] }
    }

    pub fn translation(x: f32, y: f32, z: f32) -> Self {
        Self { data: [1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1] }
    }

    pub fn scale(x: f32, y: f32, z: f32) -> Self {
        Self { data: [x,0,0,0, 0,y,0,0, 0,0,z,0, 0,0,0,1] }
    }

    pub fn rotation_y(angle: f32) -> Self {
        let c = angle.cos();
        let s = angle.sin();
        Self { data: [c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1] }
    }

    pub fn perspective(fov: f32, aspect: f32, near: f32, far: f32) -> Self {
        let f = 1.0 / (fov / 2.0).tan();
        let nf = 1.0 / (near - far);
        Self { data: [
            f/aspect, 0, 0, 0,
            0, f, 0, 0,
            0, 0, (far+near)*nf, -1,
            0, 0, 2.0*far*near*nf, 0
        ]}
    }

    pub fn ortho(left: f32, right: f32, bottom: f32, top: f32, near: f32, far: f32) -> Self {
        let rl = 1.0 / (right - left);
        let tb = 1.0 / (top - bottom);
        let fn_ = 1.0 / (far - near);
        Self { data: [
            2.0*rl, 0, 0, 0,
            0, 2.0*tb, 0, 0,
            0, 0, -2.0*fn_, 0,
            -(right+left)*rl, -(top+bottom)*tb, -(far+near)*fn_, 1
        ]}
    }

    pub fn multiply(&self, other: &Mat4) -> Mat4 {
        let mut result = [0.0f32; 16];
        for i in 0..4 {
            for j in 0..4 {
                let mut sum = 0.0;
                for k in 0..4 {
                    sum += self.data[k * 4 + j] * other.data[i * 4 + k];
                }
                result[i * 4 + j] = sum;
            }
        }
        Mat4 { data: result }
    }
}

/// Кватернион для вращений
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Quat { pub x: f32, pub y: f32, pub z: f32, pub w: f32 }

impl Quat {
    pub fn identity() -> Self { Self { x: 0.0, y: 0.0, z: 0.0, w: 1.0 } }

    pub fn from_axis_angle(axis: Vec3, angle: f32) -> Self {
        let half = angle / 2.0;
        let s = half.sin();
        let n = axis.normalized();
        Self { x: n.x * s, y: n.y * s, z: n.z * s, w: half.cos() }
    }

    pub fn from_euler(pitch: f32, yaw: f32, roll: f32) -> Self {
        let (sp, cp) = (pitch / 2.0).sin_cos();
        let (sy, cy) = (yaw / 2.0).sin_cos();
        let (sr, cr) = (roll / 2.0).sin_cos();
        Self {
            x: cr * sp * cy + sr * cp * sy,
            y: cr * cp * sy - sr * sp * cy,
            z: sr * cp * cy - cr * sp * sy,
            w: cr * cp * cy + sr * sp * sy,
        }
    }

    pub fn normalize(&self) -> Self {
        let l = (self.x*self.x + self.y*self.y + self.z*self.z + self.w*self.w).sqrt();
        Self { x: self.x/l, y: self.y/l, z: self.z/l, w: self.w/l }
    }
}

/// Цвет RGBA
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Color { pub r: f32, pub g: f32, pub b: f32, pub a: f32 }

impl Color {
    pub const WHITE: Self = Self { r: 1.0, g: 1.0, b: 1.0, a: 1.0 };
    pub const BLACK: Self = Self { r: 0.0, g: 0.0, b: 0.0, a: 1.0 };
    pub const RED: Self = Self { r: 1.0, g: 0.0, b: 0.0, a: 1.0 };
    pub const GREEN: Self = Self { r: 0.0, g: 1.0, b: 0.0, a: 1.0 };
    pub const BLUE: Self = Self { r: 0.0, g: 0.0, b: 1.0, a: 1.0 };
    pub const YELLOW: Self = Self { r: 1.0, g: 1.0, b: 0.0, a: 1.0 };
    pub const CYAN: Self = Self { r: 0.0, g: 1.0, b: 1.0, a: 1.0 };
    pub const MAGENTA: Self = Self { r: 1.0, g: 0.0, b: 1.0, a: 1.0 };

    pub fn new(r: f32, g: f32, b: f32, a: f32) -> Self { Self { r, g, b, a } }
    pub fn rgb(r: f32, g: f32, b: f32) -> Self { Self { r, g, b, a: 1.0 } }

    pub fn from_hex(hex: u32) -> Self {
        Self {
            r: ((hex >> 16) & 0xFF) as f32 / 255.0,
            g: ((hex >> 8) & 0xFF) as f32 / 255.0,
            b: (hex & 0xFF) as f32 / 255.0,
            a: 1.0,
        }
    }

    pub fn lerp(a: Self, b: Self, t: f32) -> Self {
        Self { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t, a: a.a + (b.a - a.a) * t }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_vec3_ops() {
        let a = Vec3::new(1.0, 2.0, 3.0);
        let b = Vec3::new(4.0, 5.0, 6.0);
        let c = a + b;
        assert_eq!(c, Vec3::new(5.0, 7.0, 9.0));
    }

    #[test]
    fn test_vec3_normalize() {
        let v = Vec3::new(3.0, 0.0, 4.0);
        let n = v.normalized();
        assert!((n.length() - 1.0).abs() < 0.001);
    }

    #[test]
    fn test_color_lerp() {
        let c = Color::lerp(Color::BLACK, Color::WHITE, 0.5);
        assert!((c.r - 0.5).abs() < 0.001);
    }
}
