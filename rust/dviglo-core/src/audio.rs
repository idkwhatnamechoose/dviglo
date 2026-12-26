//! Audio — звуковая система

use std::collections::HashMap;

pub struct AudioManager {
    master_volume: f32,
    clips: HashMap<String, AudioClip>,
    sources: Vec<AudioSource>,
}

impl AudioManager {
    pub fn new() -> Self { Self { master_volume: 1.0, clips: HashMap::new(), sources: Vec::new() } }

    pub fn set_master_volume(&mut self, vol: f32) { self.master_volume = vol.clamp(0.0, 1.0); }
    pub fn master_volume(&self) -> f32 { self.master_volume }

    pub fn load_clip(&mut self, name: &str, data: Vec<u8>) {
        self.clips.insert(name.to_string(), AudioClip { name: name.to_string(), data, duration: 0.0, sample_rate: 44100 });
    }

    pub fn play(&mut self, name: &str, volume: f32, looped: bool) -> usize {
        let id = self.sources.len();
        self.sources.push(AudioSource { id, clip: name.to_string(), volume: volume * self.master_volume, looped, playing: true, time: 0.0 });
        id
    }

    pub fn stop(&mut self, source_id: usize) {
        if let Some(src) = self.sources.get_mut(source_id) { src.playing = false; }
    }

    pub fn stop_all(&mut self) { self.sources.iter_mut().for_each(|s| s.playing = false); }
    pub fn source_count(&self) -> usize { self.sources.len() }
}

pub struct AudioClip { pub name: String, pub data: Vec<u8>, pub duration: f32, pub sample_rate: u32 }

pub struct AudioSource {
    pub id: usize,
    pub clip: String,
    pub volume: f32,
    pub looped: bool,
    pub playing: bool,
    pub time: f32,
}
