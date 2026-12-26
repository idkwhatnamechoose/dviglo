/**
 * Dviglo Game Engine — Core Engine
 * Manages the game loop, subsystems, and platform abstraction
 */

class Engine {
  constructor(config = {}) {
    this.config = {
      width: config.width || 1280,
      height: config.height || 720,
      title: config.title || 'Dviglo Game',
      targetFPS: config.targetFPS || 60,
      antialias: config.antialias !== undefined ? config.antialias : true,
      ...config
    };

    this.running = false;
    this.paused = false;
    this.frameCount = 0;
    this.deltaTime = 0;
    this.totalTime = 0;
    this.lastFrameTime = 0;

    // Subsystems
    this.renderer = null;
    this.scene = null;
    this.input = null;
    this.audio = null;
    this.physics = null;
    this.scripting = null;
    this.resources = null;

    // Events
    this._eventListeners = {};
    this._systems = [];
  }

  async init(canvas) {
    console.log('[Dviglo] Initializing engine...');

    // Initialize subsystems (classes must be available globally)
    const RendererClass = typeof DvigloRenderer !== 'undefined' ? DvigloRenderer : (typeof window !== 'undefined' ? window.DvigloRenderer : null);
    const SceneClass = typeof DvigloScene !== 'undefined' ? DvigloScene : (typeof window !== 'undefined' ? window.DvigloScene : null);
    const InputClass = typeof DvigloInput !== 'undefined' ? DvigloInput : (typeof window !== 'undefined' ? window.DvigloInput : null);
    const AudioClass = typeof DvigloAudio !== 'undefined' ? DvigloAudio : (typeof window !== 'undefined' ? window.DvigloAudio : null);
    const PhysicsClass = typeof DvigloPhysics !== 'undefined' ? DvigloPhysics : (typeof window !== 'undefined' ? window.DvigloPhysics : null);
    const ScriptClass = typeof DvigloScriptEngine !== 'undefined' ? DvigloScriptEngine : (typeof window !== 'undefined' ? window.DvigloScriptEngine : null);
    const ResourcesClass = typeof DvigloResources !== 'undefined' ? DvigloResources : (typeof window !== 'undefined' ? window.DvigloResources : null);

    if (RendererClass) {
      this.renderer = new RendererClass(this, canvas);
      await this.renderer.init();
    }
    if (SceneClass) this.scene = new SceneClass();
    if (InputClass) this.input = new InputClass(this);
    if (AudioClass) this.audio = new AudioClass(this);
    if (PhysicsClass) this.physics = new PhysicsClass(this);
    if (ScriptClass) this.scripting = new ScriptClass(this);
    if (ResourcesClass) this.resources = new ResourcesClass(this);

    this._systems = [
      this.input,
      this.physics,
      this.scripting,
      this.audio,
      this.renderer
    ].filter(Boolean);

    // Init input system
    if (this.input && this.input.init) this.input.init();
    // Init audio
    if (this.audio && this.audio.init) this.audio.init();

    this._emit('engine:ready');
    console.log('[Dviglo] Engine initialized successfully');
    return this;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.paused = false;
    this.lastFrameTime = performance.now();
    this._emit('engine:start');
    this._gameLoop();
    console.log('[Dviglo] Engine started');
  }

  stop() {
    this.running = false;
    this._emit('engine:stop');
    console.log('[Dviglo] Engine stopped');
  }

  pause() {
    this.paused = true;
    this._emit('engine:pause');
  }

  resume() {
    this.paused = false;
    this.lastFrameTime = performance.now();
    this._emit('engine:resume');
  }

  _gameLoop() {
    if (!this.running) return;

    requestAnimationFrame(() => this._gameLoop());

    const now = performance.now();
    this.deltaTime = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    this.totalTime += this.deltaTime;
    this.frameCount++;

    if (this.paused) {
      if (this.renderer && this.scene) this.renderer.render(this.scene);
      return;
    }

    // Fixed timestep for physics
    if (this.physics) this.physics.fixedUpdate(this.deltaTime);

    // Update input
    if (this.input) this.input.update(this.deltaTime);

    // Update scripting
    if (this.scripting) this.scripting.update(this.deltaTime);

    // Update scene
    if (this.scene) this.scene.update(this.deltaTime);

    // Update audio
    if (this.audio) this.audio.update(this.deltaTime);

    // Render
    if (this.renderer && this.scene) this.renderer.render(this.scene);

    this._emit('engine:frame', { deltaTime: this.deltaTime, frameCount: this.frameCount });
  }

  on(event, callback) {
    if (!this._eventListeners[event]) {
      this._eventListeners[event] = [];
    }
    this._eventListeners[event].push(callback);
  }

  off(event, callback) {
    if (!this._eventListeners[event]) return;
    this._eventListeners[event] = this._eventListeners[event].filter(cb => cb !== callback);
  }

  _emit(event, data) {
    if (!this._eventListeners[event]) return;
    this._eventListeners[event].forEach(cb => cb(data));
  }

  destroy() {
    this.stop();
    this._systems.forEach(sys => sys && sys.destroy && sys.destroy());
    this._eventListeners = {};
    console.log('[Dviglo] Engine destroyed');
  }
}
