//! Resource Manager — загрузка и кеширование ресурсов

use std::collections::HashMap;

pub struct ResourceManager {
    cache: HashMap<String, Vec<u8>>,
}

pub struct ResourceHandle {
    pub path: String,
    pub data: Vec<u8>,
}

impl ResourceManager {
    pub fn new() -> Self { Self { cache: HashMap::new() } }

    pub fn load_sync(&mut self, path: &str) -> Option<&[u8]> {
        if !self.cache.contains_key(path) {
            if let Ok(data) = std::fs::read(path) {
                self.cache.insert(path.to_string(), data);
            }
        }
        self.cache.get(path).map(|v| v.as_slice())
    }

    pub fn get(&self, path: &str) -> Option<&[u8]> {
        self.cache.get(path).map(|v| v.as_slice())
    }

    pub fn unload(&mut self, path: &str) { self.cache.remove(path); }
    pub fn clear(&mut self) { self.cache.clear(); }
    pub fn cached_count(&self) -> usize { self.cache.len() }
}
