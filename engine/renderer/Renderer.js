/**
 * Dviglo Renderer — WebGL-based 2D/3D rendering
 */

class DvigloRenderer {
  constructor(engine, canvas) {
    this.engine = engine;
    this.canvas = canvas;
    this.gl = null;
    this.mode = '3d'; // '2d' or '3d'
    this.programs = {};
    this.buffers = {};
    this.textures = new Map();
    this._meshCache = new Map();
  }

  async init() {
    const opts = {
      antialias: this.engine.config.antialias,
      alpha: true,
      preserveDrawingBuffer: true
    };

    this.gl = this.canvas.getContext('webgl2', opts) || this.canvas.getContext('webgl', opts);
    if (!this.gl) throw new Error('WebGL not supported');

    this.canvas.width = this.engine.config.width;
    this.canvas.height = this.engine.config.height;

    this._initShaders();
    this._initDefaultMeshes();

    console.log('[Renderer] Initialized (' + (this.gl.getParameter(this.gl.VERSION)) + ')');
  }

  _initShaders() {
    const gl = this.gl;

    // 3D Default shader
    this.programs.default3D = this._createProgram(`
      attribute vec3 aPosition;
      attribute vec3 aNormal;
      attribute vec2 aUV;
      uniform mat4 uModel;
      uniform mat4 uView;
      uniform mat4 uProjection;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec2 vUV;
      void main() {
        vec4 worldPos = uModel * vec4(aPosition, 1.0);
        vWorldPos = worldPos.xyz;
        vNormal = mat3(uModel) * aNormal;
        vUV = aUV;
        gl_Position = uProjection * uView * worldPos;
      }
    `, `
      precision mediump float;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec2 vUV;
      uniform vec3 uColor;
      uniform vec3 uLightDir;
      uniform vec3 uLightColor;
      uniform vec3 uAmbient;
      uniform float uMetallic;
      uniform float uRoughness;
      void main() {
        vec3 N = normalize(vNormal);
        float diff = max(dot(N, normalize(uLightDir)), 0.0);
        vec3 diffuse = uColor * uLightColor * diff;
        vec3 ambient = uColor * uAmbient;
        vec3 color = ambient + diffuse;
        gl_FragColor = vec4(color, 1.0);
      }
    `);

    // 2D Sprite shader
    this.programs.sprite2D = this._createProgram(`
      attribute vec2 aPosition;
      attribute vec2 aUV;
      attribute vec4 aColor;
      uniform mat4 uProjection;
      varying vec2 vUV;
      varying vec4 vColor;
      void main() {
        vUV = aUV;
        vColor = aColor;
        gl_Position = uProjection * vec4(aPosition, 0.0, 1.0);
      }
    `, `
      precision mediump float;
      varying vec2 vUV;
      varying vec4 vColor;
      uniform sampler2D uTexture;
      uniform int uUseTexture;
      void main() {
        if (uUseTexture == 1) {
          gl_FragColor = texture2D(uTexture, vUV) * vColor;
        } else {
          gl_FragColor = vColor;
        }
      }
    `);

    // Grid shader for editor
    this.programs.grid = this._createProgram(`
      attribute vec3 aPosition;
      uniform mat4 uView;
      uniform mat4 uProjection;
      void main() {
        gl_Position = uProjection * uView * vec4(aPosition, 1.0);
      }
    `, `
      precision mediump float;
      uniform vec3 uColor;
      uniform float uAlpha;
      void main() {
        gl_FragColor = vec4(uColor, uAlpha);
      }
    `);

    // Wireframe shader
    this.programs.wireframe = this._createProgram(`
      attribute vec3 aPosition;
      uniform mat4 uModel;
      uniform mat4 uView;
      uniform mat4 uProjection;
      void main() {
        gl_Position = uProjection * uView * uModel * vec4(aPosition, 1.0);
      }
    `, `
      precision mediump float;
      uniform vec3 uColor;
      void main() {
        gl_FragColor = vec4(uColor, 1.0);
      }
    `);
  }

  _createProgram(vertSrc, fragSrc) {
    const gl = this.gl;
    const vert = this._compileShader(gl.VERTEX_SHADER, vertSrc);
    const frag = this._compileShader(gl.FRAGMENT_SHADER, fragSrc);
    const program = gl.createProgram();
    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('Shader link error:', gl.getProgramInfoLog(program));
    }
    return program;
  }

  _compileShader(type, src) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl.getShaderInfoLog(shader));
    }
    return shader;
  }

  _initDefaultMeshes() {
    const gl = this.gl;
    // Create a default cube VBO
    const cube = new Mesh('cube');
    this._meshCache.set('cube', this._createMeshBuffers(cube));

    const sphere = new Mesh('sphere');
    this._meshCache.set('sphere', this._createMeshBuffers(sphere));

    const plane = new Mesh('plane');
    this._meshCache.set('plane', this._createMeshBuffers(plane));
  }

  _createMeshBuffers(mesh) {
    const gl = this.gl;
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.vertices), gl.STATIC_DRAW);

    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(mesh.indices), gl.STATIC_DRAW);

    return { vbo, ibo, count: mesh.indices.length };
  }

  render(scene) {
    const gl = this.gl;
    const w = this.canvas.width;
    const h = this.canvas.height;

    gl.viewport(0, 0, w, h);
    gl.clearColor(0.1, 0.1, 0.15, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);

    // Find main camera
    let camera = null;
    for (const entity of scene.getAllEntities()) {
      const cam = entity.getComponent('Camera');
      if (cam && (cam.isMain || !camera)) {
        camera = cam;
        camera._entity = entity;
      }
    }

    if (!camera) return;

    const viewMatrix = this._createViewMatrix(camera._entity);
    const projMatrix = this._createProjectionMatrix(camera, w / h);

    if (this.mode === '3d') {
      this._render3D(scene, viewMatrix, projMatrix);
    } else {
      this._render2D(scene);
    }
  }

  _createViewMatrix(entity) {
    const pos = entity.getWorldPosition();
    const rot = entity.rotation;
    return this._makeLookAt(
      pos.x, pos.y, pos.z,
      pos.x, pos.y, pos.z - 1,
      0, 1, 0
    );
  }

  _createProjectionMatrix(camera, aspect) {
    if (camera.orthographic) {
      const s = camera.orthoSize;
      return this._makeOrtho(-s * aspect, s * aspect, -s, s, camera.near, camera.far);
    }
    return this._makePerspective(camera.fov * Math.PI / 180, aspect, camera.near, camera.far);
  }

  _render3D(scene, viewMatrix, projMatrix) {
    const gl = this.gl;

    // Render entities with MeshRenderer
    for (const entity of scene.getAllEntities()) {
      const meshRenderer = entity.getComponent('MeshRenderer');
      if (!meshRenderer || !entity.visible) continue;

      gl.useProgram(this.programs.default3D);

      const modelMatrix = this._createModelMatrix(entity);

      // Set uniforms
      const uModel = gl.getUniformLocation(this.programs.default3D, 'uModel');
      const uView = gl.getUniformLocation(this.programs.default3D, 'uView');
      const uProj = gl.getUniformLocation(this.programs.default3D, 'uProjection');
      const uColor = gl.getUniformLocation(this.programs.default3D, 'uColor');
      const uLightDir = gl.getUniformLocation(this.programs.default3D, 'uLightDir');
      const uLightColor = gl.getUniformLocation(this.programs.default3D, 'uLightColor');
      const uAmbient = gl.getUniformLocation(this.programs.default3D, 'uAmbient');

      gl.uniformMatrix4fv(uModel, false, modelMatrix);
      gl.uniformMatrix4fv(uView, false, viewMatrix);
      gl.uniformMatrix4fv(uProj, false, projMatrix);

      const mat = meshRenderer.material;
      gl.uniform3f(uColor, mat.color.r, mat.color.g, mat.color.b);
      gl.uniform3f(uLightDir, 0.5, 1.0, 0.3);
      gl.uniform3f(uLightColor, 1.0, 0.95, 0.9);
      gl.uniform3f(uAmbient, 0.2, 0.2, 0.25);

      // Draw mesh
      const meshType = meshRenderer.mesh || 'cube';
      const buffers = this._meshCache.get(meshType) || this._meshCache.get('cube');
      if (buffers) {
        this._drawMeshBuffers(buffers, this.programs.default3D);
      }
    }
  }

  _render2D(scene) {
    const gl = this.gl;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const proj = this._makeOrtho(0, w, h, 0, -1, 1);

    gl.useProgram(this.programs.sprite2D);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const uProj = gl.getUniformLocation(this.programs.sprite2D, 'uProjection');
    gl.uniformMatrix4fv(uProj, false, proj);

    for (const entity of scene.getAllEntities()) {
      const sprite = entity.getComponent('SpriteRenderer');
      if (!sprite || !entity.visible) continue;

      const pos = entity.position;
      const scale = entity.scale;
      const color = sprite.color;

      // Draw colored quad
      const verts = new Float32Array([
        pos.x - 50*scale.x, pos.y - 50*scale.y, 0, 0, color.r, color.g, color.b, color.a,
        pos.x + 50*scale.x, pos.y - 50*scale.y, 1, 0, color.r, color.g, color.b, color.a,
        pos.x + 50*scale.x, pos.y + 50*scale.y, 1, 1, color.r, color.g, color.b, color.a,
        pos.x - 50*scale.x, pos.y + 50*scale.y, 0, 1, color.r, color.g, color.b, color.a,
      ]);
      const indices = new Uint16Array([0, 1, 2, 0, 2, 3]);

      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, verts, gl.DYNAMIC_DRAW);

      const ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

      const prog = this.programs.sprite2D;
      const aPos = gl.getAttribLocation(prog, 'aPosition');
      const aUV = gl.getAttribLocation(prog, 'aUV');
      const aColor = gl.getAttribLocation(prog, 'aColor');

      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(aUV);
      gl.vertexAttribPointer(aUV, 2, gl.FLOAT, false, 32, 8);
      gl.enableVertexAttribArray(aColor);
      gl.vertexAttribPointer(aColor, 4, gl.FLOAT, false, 32, 16);

      const uUseTexture = gl.getUniformLocation(prog, 'uUseTexture');
      gl.uniform1i(uUseTexture, 0);

      gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);

      gl.deleteBuffer(vbo);
      gl.deleteBuffer(ibo);
    }

    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
  }

  _drawMeshBuffers(buffers, program) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.vbo);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.ibo);

    const aPos = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);

    gl.drawElements(gl.TRIANGLES, buffers.count, gl.UNSIGNED_SHORT, 0);
  }

  _createModelMatrix(entity) {
    const pos = entity.getWorldPosition();
    const rot = entity.rotation;
    const scale = entity.scale;
    return this._makeTRS(pos.x, pos.y, pos.z, rot.x, rot.y, rot.z, scale.x, scale.y, scale.z);
  }

  // Matrix utilities
  _makeTRS(tx, ty, tz, rx, ry, rz, sx, sy, sz) {
    const cx = Math.cos(rx), sx_ = Math.sin(rx);
    const cy = Math.cos(ry), sy_ = Math.sin(ry);
    const cz = Math.cos(rz), sz_ = Math.sin(rz);

    return new Float32Array([
      cy*cz*sx,  cy*sz_,  -sy*sx, 0,
      sx_*cz*sy - cx*sz_, sx_*sz_*sy + cx*cz, cy*cx, 0,
      cx*cz*sy + sx*sz_, cx*sz_*sy - sx*cz, cx*cy, 0,
      tx, ty, tz, 1
    ]);
  }

  _makePerspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2);
    const nf = 1 / (near - far);
    return new Float32Array([
      f/aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far+near)*nf, -1,
      0, 0, 2*far*near*nf, 0
    ]);
  }

  _makeOrtho(l, r, b, t, n, f) {
    const rl = 1/(r-l), tb = 1/(t-b), fn = 1/(f-n);
    return new Float32Array([
      2*rl, 0, 0, 0,
      0, 2*tb, 0, 0,
      0, 0, -2*fn, 0,
      -(r+l)*rl, -(t+b)*tb, -(f+n)*fn, 1
    ]);
  }

  _makeLookAt(ex, ey, ez, cx, cy, cz, ux, uy, uz) {
    const zx = ex-cx, zy = ey-cy, zz = ez-cz;
    const zl = Math.sqrt(zx*zx+zy*zy+zz*zz);
    const znx = zx/zl, zny = zy/zl, znz = zz/zl;

    const xx = uy*znz - uz*zny;
    const xy = uz*znx - ux*znz;
    const xz = ux*zny - uy*znx;
    const xl = Math.sqrt(xx*xx+xy*xy+xz*xz);
    const xnx = xx/xl, xny = xy/xl, xnz = xz/xl;

    const yx = zny*xnz - znz*xny;
    const yy = znz*xnx - znx*xnz;
    const yz = znx*xny - zny*xnx;

    return new Float32Array([
      xnx, yx, znx, 0,
      xny, yy, zny, 0,
      xnz, yz, znz, 0,
      -(xnx*ex+xny*ey+xnz*ez),
      -(yx*ex+yy*ey+yz*ez),
      -(znx*ex+zny*ey+znz*ez),
      1
    ]);
  }

  setMode(mode) { this.mode = mode; }

  resize(w, h) {
    this.canvas.width = w;
    this.canvas.height = h;
  }

  destroy() {
    // Cleanup WebGL resources
    for (const [, buffers] of this._meshCache) {
      this.gl.deleteBuffer(buffers.vbo);
      this.gl.deleteBuffer(buffers.ibo);
    }
  }
}
