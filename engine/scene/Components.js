/**
 * Dviglo Scene Components
 */

class MeshRenderer extends Component {
  constructor() {
    super();
    this.type = 'MeshRenderer';
    this.mesh = null;
    this.material = new Material();
    this.castShadows = true;
    this.receiveShadows = true;
  }

  setMesh(mesh) { this.mesh = mesh; }
  setMaterial(material) { this.material = material; }

  serialize() {
    return {
      mesh: this.mesh,
      material: this.material.toJSON(),
      castShadows: this.castShadows,
      receiveShadows: this.receiveShadows
    };
  }
}

class SpriteRenderer extends Component {
  constructor() {
    super();
    this.type = 'SpriteRenderer';
    this.sprite = null;
    this.color = { r: 1, g: 1, b: 1, a: 1 };
    this.sortingOrder = 0;
    this.flipX = false;
    this.flipY = false;
    this.pivot = { x: 0.5, y: 0.5 };
  }

  serialize() {
    return {
      sprite: this.sprite,
      color: { ...this.color },
      sortingOrder: this.sortingOrder,
      flipX: this.flipX,
      flipY: this.flipY,
      pivot: { ...this.pivot }
    };
  }
}

class CameraComponent extends Component {
  constructor() {
    super();
    this.type = 'Camera';
    this.fov = 60;
    this.near = 0.1;
    this.far = 1000;
    this.orthographic = false;
    this.orthoSize = 5;
    this.backgroundColor = { r: 0.1, g: 0.1, b: 0.15, a: 1 };
    this.clearFlags = 'skybox'; // 'solid', 'skybox', 'depth'
    this.cullingMask = 0xFFFFFFFF;
    this.isMain = false;
  }

  serialize() {
    return {
      fov: this.fov,
      near: this.near,
      far: this.far,
      orthographic: this.orthographic,
      orthoSize: this.orthoSize,
      backgroundColor: { ...this.backgroundColor },
      clearFlags: this.clearFlags,
      isMain: this.isMain
    };
  }
}

class LightComponent extends Component {
  constructor() {
    super();
    this.type = 'Light';
    this.lightType = 'directional'; // 'directional', 'point', 'spot', 'ambient'
    this.color = { r: 1, g: 1, b: 1 };
    this.intensity = 1;
    this.range = 10;
    this.spotAngle = 30;
    this.castShadows = true;
    this.shadowBias = 0.005;
  }

  serialize() {
    return {
      lightType: this.lightType,
      color: { ...this.color },
      intensity: this.intensity,
      range: this.range,
      spotAngle: this.spotAngle,
      castShadows: this.castShadows
    };
  }
}

class RigidbodyComponent extends Component {
  constructor() {
    super();
    this.type = 'Rigidbody';
    this.mass = 1;
    this.velocity = { x: 0, y: 0, z: 0 };
    this.angularVelocity = { x: 0, y: 0, z: 0 };
    this.useGravity = true;
    this.isKinematic = false;
    this.drag = 0;
    this.angularDrag = 0.05;
    this.constraints = { freezePosition: false, freezeRotation: false };
    this._force = { x: 0, y: 0, z: 0 };
  }

  addForce(x, y, z) {
    this._force.x += x;
    this._force.y += y;
    this._force.z += z;
  }

  addTorque(x, y, z) {
    this.angularVelocity.x += x;
    this.angularVelocity.y += y;
    this.angularVelocity.z += z;
  }

  setVelocity(x, y, z) {
    this.velocity.x = x;
    this.velocity.y = y;
    this.velocity.z = z;
  }

  onUpdate(dt) {
    if (this.isKinematic) return;

    // Apply forces
    if (!this.isKinematic) {
      const ax = this._force.x / this.mass;
      const ay = (this._force.y / this.mass) + (this.useGravity ? -9.81 : 0);
      const az = this._force.z / this.mass;

      this.velocity.x += ax * dt;
      this.velocity.y += ay * dt;
      this.velocity.z += az * dt;

      // Apply drag
      this.velocity.x *= (1 - this.drag * dt);
      this.velocity.y *= (1 - this.drag * dt);
      this.velocity.z *= (1 - this.drag * dt);
    }

    // Update position
    if (this.entity) {
      this.entity.translate(
        this.velocity.x * dt,
        this.velocity.y * dt,
        this.velocity.z * dt
      );
    }

    // Reset force
    this._force.x = 0;
    this._force.y = 0;
    this._force.z = 0;
  }

  serialize() {
    return {
      mass: this.mass,
      useGravity: this.useGravity,
      isKinematic: this.isKinematic,
      drag: this.drag,
      angularDrag: this.angularDrag
    };
  }
}

class ColliderComponent extends Component {
  constructor() {
    super();
    this.type = 'Collider';
    this.shape = 'box'; // 'box', 'sphere', 'capsule', 'mesh'
    this.isTrigger = false;
    this.size = { x: 1, y: 1, z: 1 };
    this.radius = 0.5;
    this.height = 1;
    this.center = { x: 0, y: 0, z: 0 };
    this.onCollisionEnter = null;
    this.onCollisionStay = null;
    this.onCollisionExit = null;
    this.onTriggerEnter = null;
    this.onTriggerStay = null;
    this.onTriggerExit = null;
  }

  serialize() {
    return {
      shape: this.shape,
      isTrigger: this.isTrigger,
      size: { ...this.size },
      radius: this.radius,
      center: { ...this.center }
    };
  }
}

class ScriptComponent extends Component {
  constructor() {
    super();
    this.type = 'ScriptComponent';
    this.script = null; // Script source code or reference
    this.params = {}; // Exposed parameters
    this._instance = null;
  }

  onAttach() {
    if (this.script) {
      this._instance = window.engine.scripting.createInstance(this.script, this);
    }
  }

  onDetach() {
    if (this._instance) {
      this._instance.onDetach && this._instance.onDetach();
      this._instance = null;
    }
  }

  onUpdate(dt) {
    if (this._instance && this._instance.onUpdate) {
      this._instance.onUpdate(dt);
    }
  }

  serialize() {
    return {
      script: this.script,
      params: { ...this.params }
    };
  }
}

class AudioSourceComponent extends Component {
  constructor() {
    super();
    this.type = 'AudioSource';
    this.clip = null;
    this.volume = 1;
    this.pitch = 1;
    this.loop = false;
    this.playOnStart = false;
    this.spatialBlend = 0; // 0=2D, 1=3D
    this.minDistance = 1;
    this.maxDistance = 50;
    this._playing = false;
    this._time = 0;
  }

  play() {
    this._playing = true;
    this._time = 0;
  }

  stop() {
    this._playing = false;
    this._time = 0;
  }

  pause() { this._playing = false; }
  resume() { this._playing = true; }

  serialize() {
    return {
      clip: this.clip,
      volume: this.volume,
      pitch: this.pitch,
      loop: this.loop,
      playOnStart: this.playOnStart,
      spatialBlend: this.spatialBlend
    };
  }
}

class ParticleSystemComponent extends Component {
  constructor() {
    super();
    this.type = 'ParticleSystem';
    this.maxParticles = 1000;
    this.emissionRate = 10;
    this.startLifetime = 2;
    this.startSpeed = 5;
    this.startSize = 0.1;
    this.startColor = { r: 1, g: 1, b: 1, a: 1 };
    this.gravity = { x: 0, y: -9.81, z: 0 };
    this.shape = 'sphere'; // 'sphere', 'cone', 'box', 'circle'
    this.shapeRadius = 0.5;
    this.playOnStart = false;
    this._particles = [];
  }

  serialize() {
    return {
      maxParticles: this.maxParticles,
      emissionRate: this.emissionRate,
      startLifetime: this.startLifetime,
      startSpeed: this.startSpeed,
      startSize: this.startSize,
      shape: this.shape,
      shapeRadius: this.shapeRadius,
      playOnStart: this.playOnStart
    };
  }
}

// Material class
class Material {
  constructor() {
    this.shader = 'default';
    this.color = { r: 1, g: 1, b: 1, a: 1 };
    this.texture = null;
    this.metallic = 0;
    this.roughness = 0.5;
    this.emissive = { r: 0, g: 0, b: 0 };
    this.transparent = false;
    this.opacity = 1;
  }

  setTexture(tex) { this.texture = tex; }
  setColor(r, g, b, a = 1) {
    this.color = { r, g, b, a };
  }

  toJSON() {
    return {
      shader: this.shader,
      color: { ...this.color },
      metallic: this.metallic,
      roughness: this.roughness,
      transparent: this.transparent,
      opacity: this.opacity
    };
  }
}

// Built-in mesh types
class Mesh {
  constructor(type = 'cube') {
    this.type = type;
    this.vertices = [];
    this.indices = [];
    this.normals = [];
    this.uvs = [];
    this._generate();
  }

  _generate() {
    switch (this.type) {
      case 'cube': this._genCube(); break;
      case 'sphere': this._genSphere(); break;
      case 'plane': this._genPlane(); break;
      case 'cylinder': this._genCylinder(); break;
      case 'cone': this._genCone(); break;
      case 'quad': this._genQuad(); break;
    }
  }

  _genCube() {
    const s = 0.5;
    this.vertices = [
      // Front
      -s,-s, s,  s,-s, s,  s, s, s, -s, s, s,
      // Back
      -s,-s,-s, -s, s,-s,  s, s,-s,  s,-s,-s,
      // Top
      -s, s,-s, -s, s, s,  s, s, s,  s, s,-s,
      // Bottom
      -s,-s,-s,  s,-s,-s,  s,-s, s, -s,-s, s,
      // Right
       s,-s,-s,  s, s,-s,  s, s, s,  s,-s, s,
      // Left
      -s,-s,-s, -s,-s, s, -s, s, s, -s, s,-s,
    ];
    this.indices = [
      0,1,2, 0,2,3, 4,5,6, 4,6,7,
      8,9,10, 8,10,11, 12,13,14, 12,14,15,
      16,17,18, 16,18,19, 20,21,22, 20,22,23
    ];
  }

  _genSphere(segments = 16) {
    for (let lat = 0; lat <= segments; lat++) {
      const theta = lat * Math.PI / segments;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      for (let lon = 0; lon <= segments; lon++) {
        const phi = lon * 2 * Math.PI / segments;
        this.vertices.push(
          0.5 * sinT * Math.cos(phi),
          0.5 * cosT,
          0.5 * sinT * Math.sin(phi)
        );
      }
    }
    for (let lat = 0; lat < segments; lat++) {
      for (let lon = 0; lon < segments; lon++) {
        const a = lat * (segments + 1) + lon;
        const b = a + segments + 1;
        this.indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }

  _genPlane() {
    this.vertices = [-0.5,0,-0.5, 0.5,0,-0.5, 0.5,0,0.5, -0.5,0,0.5];
    this.indices = [0,2,1, 0,3,2];
  }

  _genCylinder(segments = 16) {
    // Top and bottom circles + sides
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      const x = 0.5 * Math.cos(a);
      const z = 0.5 * Math.sin(a);
      this.vertices.push(x, 0.5, z); // top ring
      this.vertices.push(x, -0.5, z); // bottom ring
    }
    for (let i = 0; i < segments; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      this.indices.push(a, b, c, b, d, c);
    }
  }

  _genCone(segments = 16) {
    this.vertices.push(0, 0.5, 0); // apex
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      this.vertices.push(0.5 * Math.cos(a), -0.5, 0.5 * Math.sin(a));
    }
    for (let i = 1; i <= segments; i++) {
      this.indices.push(0, i, i + 1);
    }
  }

  _genQuad() {
    this.vertices = [-0.5,-0.5,0, 0.5,-0.5,0, 0.5,0.5,0, -0.5,0.5,0];
    this.indices = [0,1,2, 0,2,3];
    this.uvs = [0,0, 1,0, 1,1, 0,1];
  }
}
