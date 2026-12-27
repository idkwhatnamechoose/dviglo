//! Состояние ввода: удержание клавиш, нажатия и отпускания за текущий шаг.
//!
//! Платформенный код вызывает `press_key` / `release_key` по событиям ОС.
//! Движок вызывает `end_frame` после каждого шага, сбрасывая `pressed`/`released`.

use std::collections::HashSet;

use crate::math::Vec2;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Key {
    W,
    A,
    S,
    D,
    Q,
    E,
    Space,
    Enter,
    Escape,
    Shift,
    Left,
    Right,
    Up,
    Down,
}

impl Key {
    /// Имя клавиши, как его видят скрипты (например, `"KeyW"`, `"Space"`).
    pub fn from_name(name: &str) -> Option<Key> {
        Some(match name {
            "KeyW" => Key::W,
            "KeyA" => Key::A,
            "KeyS" => Key::S,
            "KeyD" => Key::D,
            "KeyQ" => Key::Q,
            "KeyE" => Key::E,
            "Space" => Key::Space,
            "Enter" => Key::Enter,
            "Escape" => Key::Escape,
            "Shift" => Key::Shift,
            "ArrowLeft" => Key::Left,
            "ArrowRight" => Key::Right,
            "ArrowUp" => Key::Up,
            "ArrowDown" => Key::Down,
            _ => return None,
        })
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum MouseButton {
    Left,
    Right,
    Middle,
}

#[derive(Debug, Default)]
pub struct InputState {
    down: HashSet<Key>,
    pressed: HashSet<Key>,
    released: HashSet<Key>,
    mouse_down: HashSet<MouseButton>,
    pub mouse_position: Vec2,
}

impl InputState {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn key_down(&self, key: Key) -> bool {
        self.down.contains(&key)
    }

    /// Клавиша нажата в этом шаге.
    pub fn key_pressed(&self, key: Key) -> bool {
        self.pressed.contains(&key)
    }

    /// Клавиша отпущена в этом шаге.
    pub fn key_released(&self, key: Key) -> bool {
        self.released.contains(&key)
    }

    pub fn mouse_down(&self, button: MouseButton) -> bool {
        self.mouse_down.contains(&button)
    }

    pub fn press_key(&mut self, key: Key) {
        if self.down.insert(key) {
            self.pressed.insert(key);
        }
    }

    pub fn release_key(&mut self, key: Key) {
        if self.down.remove(&key) {
            self.released.insert(key);
        }
    }

    pub fn press_mouse(&mut self, button: MouseButton) {
        self.mouse_down.insert(button);
    }

    pub fn release_mouse(&mut self, button: MouseButton) {
        self.mouse_down.remove(&button);
    }

    /// Значение оси: +1 если удержана `positive`, -1 если `negative`, иначе 0.
    pub fn axis(&self, negative: Key, positive: Key) -> f32 {
        let p = if self.key_down(positive) { 1.0 } else { 0.0 };
        let n = if self.key_down(negative) { 1.0 } else { 0.0 };
        p - n
    }

    /// Сбрасывает одноразовые события (нажатия и отпускания).
    pub fn end_frame(&mut self) {
        self.pressed.clear();
        self.released.clear();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn press_is_reported_once_then_cleared() {
        let mut input = InputState::new();
        input.press_key(Key::Space);
        assert!(input.key_pressed(Key::Space));
        assert!(input.key_down(Key::Space));
        input.end_frame();
        assert!(!input.key_pressed(Key::Space));
        assert!(input.key_down(Key::Space));
    }

    #[test]
    fn repeated_press_while_held_is_not_a_new_press() {
        let mut input = InputState::new();
        input.press_key(Key::W);
        input.end_frame();
        input.press_key(Key::W);
        assert!(!input.key_pressed(Key::W));
    }

    #[test]
    fn axis_combines_two_keys() {
        let mut input = InputState::new();
        input.press_key(Key::D);
        assert_eq!(input.axis(Key::A, Key::D), 1.0);
        input.press_key(Key::A);
        assert_eq!(input.axis(Key::A, Key::D), 0.0);
        input.release_key(Key::D);
        assert_eq!(input.axis(Key::A, Key::D), -1.0);
        assert!(input.key_released(Key::D));
    }
}
