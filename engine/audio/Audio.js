/**
 * Dviglo Audio System
 */

class DvigloAudio {
  constructor(engine) {
    this.engine = engine;
    this._ctx = null;
    this._masterVolume = 1;
    this._sources = new Map();
    this._clips = new Map();
  }

  init() {
    try {
      this._ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      console.warn('[Audio] Web Audio not available');
    }
  }

  loadClip(name, url) {
    return new Promise((resolve, reject) => {
      fetch(url)
        .then(r => r.arrayBuffer())
        .then(buf => this._ctx.decodeAudioData(buf))
        .then(decoded => {
          this._clips.set(name, decoded);
          resolve(decoded);
        })
        .catch(reject);
    });
  }

  play(name, opts = {}) {
    if (!this._ctx) return;
    const clip = this._clips.get(name);
    if (!clip) return;

    const source = this._ctx.createBufferSource();
    source.buffer = clip;
    source.loop = opts.loop || false;
    source.playbackRate.value = opts.pitch || 1;

    const gainNode = this._ctx.createGain();
    gainNode.gain.value = (opts.volume || 1) * this._masterVolume;

    source.connect(gainNode);
    gainNode.connect(this._ctx.destination);
    source.start();

    this._sources.set(name, { source, gain: gainNode });
    return {
      stop: () => source.stop(),
      setVolume: (v) => { gainNode.gain.value = v * this._masterVolume; }
    };
  }

  stop(name) {
    const src = this._sources.get(name);
    if (src) {
      src.source.stop();
      this._sources.delete(name);
    }
  }

  setMasterVolume(v) { this._masterVolume = Math.max(0, Math.min(1, v)); }

  update(dt) {
    // Could update 3D audio positions here
  }

  destroy() {
    if (this._ctx) this._ctx.close();
  }
}
