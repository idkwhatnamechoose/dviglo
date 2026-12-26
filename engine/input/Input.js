/**
 * Dviglo Input System
 */

class DvigloInput {
  constructor(engine) {
    this.engine = engine;
    this._keys = new Set();
    this._keysDown = new Set();
    this._keysUp = new Set();
    this._mouseButtons = new Set();
    this._mousePos = { x: 0, y: 0 };
    this._mouseDelta = { x: 0, y: 0 };
    this._gamepads = [];
    this._axes = { x: 0, y: 0, rx: 0, ry: 0, lt: 0, rt: 0 };
  }

  init() {
    if (typeof window === 'undefined') return;

    window.addEventListener('keydown', (e) => {
      if (!this._keys.has(e.code)) this._keysDown.add(e.code);
      this._keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this._keys.delete(e.code);
      this._keysUp.add(e.code);
    });
    window.addEventListener('mousemove', (e) => {
      this._mouseDelta.x = e.clientX - this._mousePos.x;
      this._mouseDelta.y = e.clientY - this._mousePos.y;
      this._mousePos.x = e.clientX;
      this._mousePos.y = e.clientY;
    });
    window.addEventListener('mousedown', (e) => { this._mouseButtons.add(e.button); });
    window.addEventListener('mouseup', (e) => { this._mouseButtons.delete(e.button); });

    window.addEventListener('gamepadconnected', (e) => {
      this._gamepads.push(e.gamepad);
      console.log('[Input] Gamepad connected:', e.gamepad.id);
    });
    window.addEventListener('gamepaddisconnected', (e) => {
      this._gamepads = this._gamepads.filter(g => g.index !== e.gamepad.index);
    });
  }

  isKeyDown(code) { return this._keys.has(code); }
  isKeyPressed(code) { return this._keysDown.has(code); }
  isKeyReleased(code) { return this._keysUp.has(code); }
  isMouseDown(button = 0) { return this._mouseButtons.has(button); }
  getMousePosition() { return { ...this._mousePos }; }
  getMouseDelta() { return { ...this._mouseDelta }; }

  getAxis(name) {
    const axisMap = {
      'Horizontal': () => {
        let v = 0;
        if (this.isKeyDown('KeyA') || this.isKeyDown('ArrowLeft')) v -= 1;
        if (this.isKeyDown('KeyD') || this.isKeyDown('ArrowRight')) v += 1;
        return v;
      },
      'Vertical': () => {
        let v = 0;
        if (this.isKeyDown('KeyW') || this.isKeyDown('ArrowUp')) v -= 1;
        if (this.isKeyDown('KeyS') || this.isKeyDown('ArrowDown')) v += 1;
        return v;
      }
    };
    return axisMap[name] ? axisMap[name]() : 0;
  }

  update(dt) {
    this._keysDown.clear();
    this._keysUp.clear();
    this._mouseDelta.x = 0;
    this._mouseDelta.y = 0;
    this._pollGamepads();
  }

  _pollGamepads() {
    const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of gamepads) {
      if (!gp) continue;
      this._axes.x = Math.abs(gp.axes[0]) > 0.15 ? gp.axes[0] : 0;
      this._axes.y = Math.abs(gp.axes[1]) > 0.15 ? gp.axes[1] : 0;
      this._axes.rx = Math.abs(gp.axes[2]) > 0.15 ? gp.axes[2] : 0;
      this._axes.ry = Math.abs(gp.axes[3]) > 0.15 ? gp.axes[3] : 0;
      this._axes.lt = gp.buttons[6] ? gp.buttons[6].value : 0;
      this._axes.rt = gp.buttons[7] ? gp.buttons[7].value : 0;
    }
  }

  getGamepadAxis(name) {
    return this._axes[name] || 0;
  }
}
