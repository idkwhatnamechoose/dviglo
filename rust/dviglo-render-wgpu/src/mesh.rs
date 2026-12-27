//! Геометрия для отрисовки. Пока есть только единичный куб (сторона 1, центр в начале).

use bytemuck::{Pod, Zeroable};

/// Вершина меша: позиция и нормаль (по 3 float32).
#[repr(C)]
#[derive(Debug, Clone, Copy, PartialEq, Pod, Zeroable)]
pub struct Vertex {
    pub position: [f32; 3],
    pub normal: [f32; 3],
}

/// Куб со стороной 1: 6 граней по 4 вершины (нормали у каждой грани свои), 36 индексов.
pub fn unit_cube() -> (Vec<Vertex>, Vec<u16>) {
    // (нормаль, первая ось грани, вторая ось грани)
    const FACES: [([f32; 3], [f32; 3], [f32; 3]); 6] = [
        ([1.0, 0.0, 0.0], [0.0, 0.0, -1.0], [0.0, 1.0, 0.0]),
        ([-1.0, 0.0, 0.0], [0.0, 0.0, 1.0], [0.0, 1.0, 0.0]),
        ([0.0, 1.0, 0.0], [1.0, 0.0, 0.0], [0.0, 0.0, -1.0]),
        ([0.0, -1.0, 0.0], [1.0, 0.0, 0.0], [0.0, 0.0, 1.0]),
        ([0.0, 0.0, 1.0], [1.0, 0.0, 0.0], [0.0, 1.0, 0.0]),
        ([0.0, 0.0, -1.0], [-1.0, 0.0, 0.0], [0.0, 1.0, 0.0]),
    ];

    let mut vertices = Vec::with_capacity(24);
    let mut indices = Vec::with_capacity(36);
    for (face, (n, u, v)) in FACES.iter().enumerate() {
        let base = (face * 4) as u16;
        // Четыре угла грани против часовой стрелки, если смотреть снаружи.
        let corners = [(-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5)];
        for (su, sv) in corners {
            let mut p = [0.0f32; 3];
            for k in 0..3 {
                p[k] = n[k] * 0.5 + u[k] * su + v[k] * sv;
            }
            vertices.push(Vertex { position: p, normal: *n });
        }
        indices.extend_from_slice(&[base, base + 1, base + 2, base, base + 2, base + 3]);
    }
    (vertices, indices)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cube_has_24_vertices_and_36_indices() {
        let (vertices, indices) = unit_cube();
        assert_eq!(vertices.len(), 24);
        assert_eq!(indices.len(), 36);
        assert!(indices.iter().all(|&i| (i as usize) < vertices.len()));
    }

    #[test]
    fn cube_normals_are_unit_length_and_points_lie_on_surface() {
        let (vertices, _) = unit_cube();
        for v in &vertices {
            let len = v.normal.iter().map(|c| c * c).sum::<f32>().sqrt();
            assert!((len - 1.0).abs() < 1e-6);
            // Каждая вершина лежит на грани: одна координата равна ±0.5.
            assert!(v.position.iter().any(|c| (c.abs() - 0.5).abs() < 1e-6));
        }
    }
}
