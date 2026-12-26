/**
 * Dviglo Resource Manager
 */

class DvigloResources {
  constructor(engine) {
    this.engine = engine;
    this._cache = new Map();
    this._loading = new Map();
  }

  async load(path) {
    if (this._cache.has(path)) return this._cache.get(path);
    if (this._loading.has(path)) return this._loading.get(path);

    const promise = fetch(path)
      .then(r => {
        if (!r.ok) throw new Error(`Failed to load: ${path}`);
        const ext = path.split('.').pop().toLowerCase();
        switch (ext) {
          case 'json': return r.json();
          case 'png': case 'jpg': case 'jpeg': case 'webp': return this._loadImage(path);
          case 'mp3': case 'ogg': case 'wav': return this._loadAudio(path);
          case 'ds': case 'txt': return r.text();
          default: return r.text();
        }
      })
      .then(data => {
        this._cache.set(path, data);
        this._loading.delete(path);
        return data;
      });

    this._loading.set(path, promise);
    return promise;
  }

  _loadImage(path) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = path;
    });
  }

  async _loadAudio(path) {
    const r = await fetch(path);
    const buf = await r.arrayBuffer();
    if (this.engine.audio._ctx) {
      return this.engine.audio._ctx.decodeAudioData(buf);
    }
    return buf;
  }

  get(path) {
    return this._cache.get(path);
  }

  unload(path) {
    this._cache.delete(path);
  }

  clear() {
    this._cache.clear();
  }
}
