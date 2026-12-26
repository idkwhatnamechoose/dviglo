/**
 * Dviglo Physics System
 * Simple 2D/3D physics with collision detection
 */

class DvigloPhysics {
  constructor(engine) {
    this.engine = engine;
    this.gravity = { x: 0, y: -9.81, z: 0 };
    this._fixedDt = 1/60;
    this._accumulator = 0;
    this._bodies = [];
    this._collisionCallbacks = [];
  }

  addBody(entity) {
    const rb = entity.getComponent('Rigidbody');
    const col = entity.getComponent('Collider');
    if (rb) {
      this._bodies.push({ entity, rb, col });
    }
  }

  removeBody(entity) {
    this._bodies = this._bodies.filter(b => b.entity !== entity);
  }

  fixedUpdate(dt) {
    this._accumulator += dt;
    while (this._accumulator >= this._fixedDt) {
      this._step(this._fixedDt);
      this._accumulator -= this._fixedDt;
    }
  }

  _step(dt) {
    for (const body of this._bodies) {
      const { entity, rb, col } = body;
      if (!rb || rb.isKinematic) continue;

      // Apply gravity
      if (rb.useGravity) {
        rb.velocity.x += this.gravity.x * dt;
        rb.velocity.y += this.gravity.y * dt;
        rb.velocity.z += this.gravity.z * dt;
      }

      // Apply drag
      rb.velocity.x *= (1 - rb.drag * dt);
      rb.velocity.y *= (1 - rb.drag * dt);
      rb.velocity.z *= (1 - rb.drag * dt);

      // Move
      entity.translate(rb.velocity.x * dt, rb.velocity.y * dt, rb.velocity.z * dt);
    }

    // Collision detection (AABB)
    this._checkCollisions();
  }

  _checkCollisions() {
    for (let i = 0; i < this._bodies.length; i++) {
      for (let j = i + 1; j < this._bodies.length; j++) {
        const a = this._bodies[i];
        const b = this._bodies[j];
        if (!a.col || !b.col) continue;

        if (this._aabbOverlap(a, b)) {
          if (a.col.isTrigger && a.col.onTriggerEnter) {
            a.col.onTriggerEnter(b.entity);
          }
          if (b.col.isTrigger && b.col.onTriggerEnter) {
            b.col.onTriggerEnter(a.entity);
          }
          if (!a.col.isTrigger && !b.col.isTrigger) {
            this._resolveCollision(a, b);
          }
        }
      }
    }
  }

  _aabbOverlap(a, b) {
    const pa = a.entity.getWorldPosition();
    const pb = b.entity.getWorldPosition();
    const sa = a.col.size;
    const sb = b.col.size;

    return (
      Math.abs(pa.x - pb.x) < (sa.x + sb.x) / 2 &&
      Math.abs(pa.y - pb.y) < (sa.y + sb.y) / 2 &&
      Math.abs(pa.z - pb.z) < (sa.z + sb.z) / 2
    );
  }

  _resolveCollision(a, b) {
    const pa = a.entity.getWorldPosition();
    const pb = b.entity.getWorldPosition();

    // Simple push apart
    const dx = pb.x - pa.x;
    const dy = pb.y - pa.y;
    const dz = pb.z - pa.z;
    const dist = Math.sqrt(dx*dx + dy*dy + dz*dz);
    if (dist < 0.001) return;

    const overlap = ((a.col.size.x + b.col.size.x) / 2) - dist;
    if (overlap > 0) {
      const nx = dx / dist;
      const ny = dy / dist;
      const nz = dz / dist;
      const push = overlap / 2;
      a.entity.translate(-nx * push, -ny * push, -nz * push);
      b.entity.translate(nx * push, ny * push, nz * push);
    }

    // Fire callbacks
    if (a.col.onCollisionEnter) a.col.onCollisionEnter(b.entity);
    if (b.col.onCollisionEnter) b.col.onCollisionEnter(a.entity);
  }

  raycast(origin, direction, maxDist = 1000) {
    // Simple ray-AABB test
    let closest = null;
    let closestDist = maxDist;

    for (const body of this._bodies) {
      const col = body.col;
      if (!col) continue;
      const pos = body.entity.getWorldPosition();
      const hit = this._rayAABB(origin, direction, pos, col.size);
      if (hit && hit.dist < closestDist) {
        closestDist = hit.dist;
        closest = { entity: body.entity, point: hit.point, distance: hit.dist };
      }
    }
    return closest;
  }

  _rayAABB(origin, dir, center, size) {
    const minX = center.x - size.x/2, maxX = center.x + size.x/2;
    const minY = center.y - size.y/2, maxY = center.y + size.y/2;
    const minZ = center.z - size.z/2, maxZ = center.z + size.z/2;

    let tmin = -Infinity, tmax = Infinity;
    if (dir.x !== 0) {
      let t1 = (minX - origin.x) / dir.x;
      let t2 = (maxX - origin.x) / dir.x;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
    }
    if (dir.y !== 0) {
      let t1 = (minY - origin.y) / dir.y;
      let t2 = (maxY - origin.y) / dir.y;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
    }
    if (dir.z !== 0) {
      let t1 = (minZ - origin.z) / dir.z;
      let t2 = (maxZ - origin.z) / dir.z;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
    }

    if (tmin <= tmax && tmax >= 0 && tmin >= 0) {
      return {
        dist: tmin,
        point: { x: origin.x + dir.x * tmin, y: origin.y + dir.y * tmin, z: origin.z + dir.z * tmin }
      };
    }
    return null;
  }
}
