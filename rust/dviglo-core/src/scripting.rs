//! Scripting — DS Script integration (Rust side)

use std::collections::HashMap;

pub struct ScriptEngine {
    scripts: HashMap<String, String>,
    compiled: HashMap<String, Vec<u8>>,
}

impl ScriptEngine {
    pub fn new() -> Self { Self { scripts: HashMap::new(), compiled: HashMap::new() } }

    pub fn register_script(&mut self, name: &str, source: &str) {
        self.scripts.insert(name.to_string(), source.to_string());
    }

    pub fn compile_all(&mut self) -> usize {
        let mut count = 0;
        for (name, source) in &self.scripts {
            // Would compile to bytecode here
            self.compiled.insert(name.clone(), source.as_bytes().to_vec());
            count += 1;
        }
        count
    }

    pub fn update(&mut self, _dt: f32) {
        // Execute script update handlers
    }

    pub fn script_count(&self) -> usize { self.scripts.len() }
}

#[derive(Debug, Clone)]
pub enum ScriptValue {
    Null,
    Bool(bool),
    Int(i64),
    Float(f64),
    String(String),
    Vec3(f32, f32, f32),
    Array(Vec<ScriptValue>),
    Object(HashMap<String, ScriptValue>),
}
