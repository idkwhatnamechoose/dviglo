//! Input system — клавиатура, мышь, геймпад

use std::collections::HashSet;

/// Клавиши
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Key {
    W, A, S, D, Q, E, R, F,
    Space, Enter, Escape, Tab,
    Up, Down, Left, Right,
    LShift, RShift, LCtrl, RCtrl, LAlt, RAlt,
    Num0, Num1, Num2, Num3, Num4, Num5, Num6, Num7, Num8, Num9,
    F1, F2, F3, F4, F5, F6, F7, F8, F9, F10, F11, F12,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum MouseButton { Left, Right, Middle }

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum GamepadAxis { LeftX, LeftY, RightX, RightY, LeftTrigger, RightTrigger }

pub struct Input {
    keys_down: HashSet<Key>,
    keys_pressed: HashSet<Key>,
    keys_released: HashSet<Key>,
    mouse_buttons: HashSet<MouseButton>,
    mouse_pos: (f32, f32),
    mouse_delta: (f32, f32),
    gamepad_axes: [f32; 6],
}

impl Input {
    pub fn new() -> Self {
        Self {
            keys_down: HashSet::new(),
            keys_pressed: HashSet::new(),
            keys_released: HashSet::new(),
            mouse_buttons: HashSet::new(),
            mouse_pos: (0.0, 0.0),
            mouse_delta: (0.0, 0.0),
            gamepad_axes: [0.0; 6],
        }
    }

    pub fn key_down(&self, key: Key) -> bool { self.keys_down.contains(&key) }
    pub fn key_pressed(&self, key: Key) -> bool { self.keys_pressed.contains(&key) }
    pub fn key_released(&self, key: Key) -> bool { self.keys_released.contains(&key) }
    pub fn mouse_down(&self, button: MouseButton) -> bool { self.mouse_buttons.contains(&button) }
    pub fn mouse_position(&self) -> (f32, f32) { self.mouse_pos }
    pub fn mouse_delta(&self) -> (f32, f32) { self.mouse_delta }
    pub fn gamepad_axis(&self, axis: GamepadAxis) -> f32 {
        self.gamepad_axes[axis as usize]
    }

    pub fn axis_horizontal(&self) -> f32 {
        let mut v = 0.0;
        if self.key_down(Key::A) { v -= 1.0; }
        if self.key_down(Key::D) { v += 1.0; }
        v + self.gamepad_axis(GamepadAxis::LeftX)
    }

    pub fn axis_vertical(&self) -> f32 {
        let mut v = 0.0;
        if self.key_down(Key::W) { v -= 1.0; }
        if self.key_down(Key::S) { v += 1.0; }
        v + self.gamepad_axis(GamepadAxis::LeftY)
    }

    pub(crate) fn update(&mut self) {
        self.keys_pressed.clear();
        self.keys_released.clear();
        self.mouse_delta = (0.0, 0.0);
    }

    pub(crate) fn press_key(&mut self, key: Key) {
        if !self.keys_down.contains(&key) { self.keys_pressed.insert(key); }
        self.keys_down.insert(key);
    }

    pub(crate) fn release_key(&mut self, key: Key) {
        self.keys_down.remove(&key);
        self.keys_released.insert(key);
    }
}
