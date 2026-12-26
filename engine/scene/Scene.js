/**
 * Dviglo Scene Graph — Entity Component System (ECS)
 */

class DvigloScene {
  constructor() {
    this.root = new Entity('SceneRoot');
    this._entities = new Map();
    this._entities.set(this.root.id, this.root);
    this._systems = [];
    this._tags = new Map();
  }

  createEntity(name = 'Entity', parent = null) {
    const entity = new Entity(name);
    if (parent) {
      parent.addChild(entity);
    } else {
      this.root.addChild(entity);
    }
    this._entities.set(entity.id, entity);
    return entity;
  }

  destroyEntity(id) {
    const entity = this._entities.get(id);
    if (!entity) return;
    entity.destroy();
    this._entities.delete(id);
    // Remove from tags
    for (const [tag, set] of this._tags) {
      set.delete(entity);
    }
  }

  getEntityByName(name) {
    for (const [, entity] of this._entities) {
      if (entity.name === name) return entity;
    }
    return null;
  }

  getEntityById(id) {
    return this._entities.get(id);
  }

  getEntitiesByTag(tag) {
    return this._tags.get(tag) || new Set();
  }

  addTag(entity, tag) {
    if (!this._tags.has(tag)) {
      this._tags.set(tag, new Set());
    }
    this._tags.get(tag).add(entity);
    entity.tags.add(tag);
  }

  removeTag(entity, tag) {
    const set = this._tags.get(tag);
    if (set) {
      set.delete(entity);
      entity.tags.delete(tag);
    }
  }

  update(dt) {
    for (const [, entity] of this._entities) {
      if (entity.active) {
        entity.update(dt);
      }
    }
  }

  getAllEntities() {
    return Array.from(this._entities.values());
  }

  toJSON() {
    return {
      name: this.root.name,
      children: this.root.children.map(c => c.toJSON())
    };
  }

  static fromJSON(data) {
    const scene = new DvigloScene();
    scene.root.name = data.name;
    if (data.children) {
      data.children.forEach(childData => {
        const entity = Entity.fromJSON(childData);
        scene.root.addChild(entity);
        scene._entities.set(entity.id, entity);
      });
    }
    return scene;
  }
}

// Unique ID generator
let _entityIdCounter = 0;

class Entity {
  constructor(name = 'Entity') {
    this.id = ++_entityIdCounter;
    this.name = name;
    this.active = true;
    this.visible = true;
    this.parent = null;
    this.children = [];
    this.components = new Map();
    this.tags = new Set();

    // Transform
    this.position = { x: 0, y: 0, z: 0 };
    this.rotation = { x: 0, y: 0, z: 0 };
    this.scale = { x: 1, y: 1, z: 1 };

    // Cached world matrix
    this._worldMatrix = null;
    this._dirty = true;
  }

  addChild(entity) {
    if (entity.parent) {
      entity.parent.removeChild(entity);
    }
    entity.parent = this;
    this.children.push(entity);
    entity._markDirty();
  }

  removeChild(entity) {
    const idx = this.children.indexOf(entity);
    if (idx !== -1) {
      this.children.splice(idx, 1);
      entity.parent = null;
    }
  }

  addComponent(component) {
    component.entity = this;
    this.components.set(component.type, component);
    component.onAttach();
    return component;
  }

  removeComponent(type) {
    const comp = this.components.get(type);
    if (comp) {
      comp.onDetach();
      comp.entity = null;
      this.components.delete(type);
    }
  }

  getComponent(type) {
    return this.components.get(type);
  }

  hasComponent(type) {
    return this.components.has(type);
  }

  setPosition(x, y, z) {
    this.position.x = x;
    this.position.y = y;
    this.position.z = z;
    this._markDirty();
  }

  setRotation(x, y, z) {
    this.rotation.x = x;
    this.rotation.y = y;
    this.rotation.z = z;
    this._markDirty();
  }

  setScale(x, y, z) {
    this.scale.x = x;
    this.scale.y = y;
    this.scale.z = z;
    this._markDirty();
  }

  translate(dx, dy, dz) {
    this.position.x += dx;
    this.position.y += dy;
    this.position.z += dz;
    this._markDirty();
  }

  getWorldPosition() {
    let pos = { ...this.position };
    let current = this.parent;
    while (current) {
      pos.x += current.position.x;
      pos.y += current.position.y;
      pos.z += current.position.z;
      current = current.parent;
    }
    return pos;
  }

  _markDirty() {
    this._dirty = true;
    this.children.forEach(c => c._markDirty());
  }

  update(dt) {
    // Update all components
    for (const [, component] of this.components) {
      if (component.enabled) {
        component.onUpdate(dt);
      }
    }
    // Update children
    for (const child of this.children) {
      if (child.active) {
        child.update(dt);
      }
    }
  }

  destroy() {
    for (const [, component] of this.components) {
      component.onDetach();
    }
    const children = [...this.children];
    for (const child of children) {
      child.destroy();
    }
    if (this.parent) {
      this.parent.removeChild(this);
    }
  }

  toJSON() {
    return {
      id: this.id,
      name: this.name,
      active: this.active,
      visible: this.visible,
      position: { ...this.position },
      rotation: { ...this.rotation },
      scale: { ...this.scale },
      tags: Array.from(this.tags),
      components: Array.from(this.components.entries()).map(([type, comp]) => comp.toJSON()),
      children: this.children.map(c => c.toJSON())
    };
  }

  static fromJSON(data) {
    const entity = new Entity(data.name);
    entity.id = data.id;
    entity.active = data.active;
    entity.visible = data.visible;
    Object.assign(entity.position, data.position);
    Object.assign(entity.rotation, data.rotation);
    Object.assign(entity.scale, data.scale);
    if (data.tags) data.tags.forEach(t => entity.tags.add(t));
    if (data.components) {
      data.components.forEach(compData => {
        const comp = Component.fromJSON(compData);
        if (comp) entity.addComponent(comp);
      });
    }
    if (data.children) {
      data.children.forEach(childData => {
        const child = Entity.fromJSON(childData);
        entity.addChild(child);
      });
    }
    return entity;
  }
}

// Base Component
class Component {
  constructor() {
    this.entity = null;
    this.enabled = true;
    this.type = 'Component';
  }

  onAttach() {}
  onDetach() {}
  onUpdate(dt) {}

  toJSON() {
    return { type: this.type, data: this.serialize() };
  }

  serialize() { return {}; }

  static fromJSON(data) {
    const registry = {
      'MeshRenderer': MeshRenderer,
      'SpriteRenderer': SpriteRenderer,
      'Camera': CameraComponent,
      'Light': LightComponent,
      'Rigidbody': RigidbodyComponent,
      'Collider': ColliderComponent,
      'ScriptComponent': ScriptComponent,
      'AudioSource': AudioSourceComponent,
      'ParticleSystem': ParticleSystemComponent
    };
    const Cls = registry[data.type];
    if (!Cls) return null;
    const comp = new Cls();
    comp.deserialize(data.data);
    return comp;
  }
}
