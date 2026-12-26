use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Scene {
    pub name: String,
    pub entities: Vec<Entity>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Entity {
    pub name: String,
    pub position: Vec3,
    pub rotation: Vec3,
    pub scale: Vec3,
    pub active: bool,
    pub visible: bool,
    pub components: Vec<Component>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Component {
    pub name: String,
    pub data: String,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub struct Vec3 {
    pub x: f32,
    pub y: f32,
    pub z: f32,
}

impl Default for Vec3 {
    fn default() -> Self {
        Self { x: 0.0, y: 0.0, z: 0.0 }
    }
}

impl Scene {
    pub fn new(name: &str) -> Self {
        let mut scene = Self {
            name: name.to_string(),
            entities: Vec::new(),
        };

        // Default entities
        scene.add_entity(Entity {
            name: "Main Camera".to_string(),
            position: Vec3 { x: 0.0, y: 3.0, z: 10.0 },
            rotation: Vec3::default(),
            scale: Vec3 { x: 1.0, y: 1.0, z: 1.0 },
            active: true,
            visible: true,
            components: vec![Component {
                name: "Camera".to_string(),
                data: "{\"fov\": 60}".to_string(),
            }],
        });

        scene.add_entity(Entity {
            name: "Directional Light".to_string(),
            position: Vec3 { x: 5.0, y: 10.0, z: 5.0 },
            rotation: Vec3::default(),
            scale: Vec3 { x: 1.0, y: 1.0, z: 1.0 },
            active: true,
            visible: true,
            components: vec![Component {
                name: "Light".to_string(),
                data: "{\"type\": \"directional\", \"intensity\": 1.0}".to_string(),
            }],
        });

        scene.add_entity(Entity {
            name: "Ground".to_string(),
            position: Vec3 { x: 0.0, y: -0.5, z: 0.0 },
            rotation: Vec3::default(),
            scale: Vec3 { x: 20.0, y: 1.0, z: 20.0 },
            active: true,
            visible: true,
            components: vec![Component {
                name: "MeshRenderer".to_string(),
                data: "{\"mesh\": \"cube\"}".to_string(),
            }],
        });

        scene
    }

    pub fn add_entity(&mut self, entity: Entity) {
        self.entities.push(entity);
    }

    pub fn remove_entity(&mut self, index: usize) {
        if index < self.entities.len() {
            self.entities.remove(index);
        }
    }

    pub fn to_json(&self) -> String {
        serde_json::to_string_pretty(self).unwrap_or_default()
    }

    pub fn from_json(json: &str) -> Result<Self, serde_json::Error> {
        serde_json::from_str(json)
    }
}

impl Entity {
    pub fn new(name: &str) -> Self {
        Self {
            name: name.to_string(),
            position: Vec3::default(),
            rotation: Vec3::default(),
            scale: Vec3 { x: 1.0, y: 1.0, z: 1.0 },
            active: true,
            visible: true,
            components: Vec::new(),
        }
    }
}
