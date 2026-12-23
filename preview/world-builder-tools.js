export function brushFalloff(distance, radius, curve = "smooth") {
  if (!(radius > 0) || distance < 0 || distance >= radius) return 0;
  const t = Math.max(0, Math.min(1, 1 - distance / radius));
  if (curve === "linear") return t;
  if (curve === "sharp") return t * t;
  return t * t * (3 - 2 * t);
}
export function snapCoordinate(value, grid = 1) {
  if (![0.5, 1, 5].includes(grid)) throw new RangeError("Grid must be 0.5, 1 or 5 metres.");
  return Math.round(value / grid) * grid;
}
export class WorldBuilderTools {
  constructor({ THREE, world, camera, renderer, getTerrain, getTrees, track, saveHistory, toast, createTree }) {
    if (!THREE || !world || !camera || !renderer || typeof getTerrain !== "function") throw new TypeError("WorldBuilderTools requires THREE, world, camera, renderer and getTerrain.");
    Object.assign(this, { THREE, world, camera, renderer, getTerrain, getTrees, track, saveHistory, toast, createTree });
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.brush = { mode: "raise", radius: 8, strength: 2, falloff: "smooth", flattenHeight: null };
    this.scatter = { radius: 8, density: 0.22, scaleMin: 0.75, scaleMax: 1.25, slopeLimit: 48, type: "grass" };
    this.snapGrid = 1;
    this.batches = [];
    this.strokeChanged = false;
    this.onObjectAdded = null;
  }
  setBrush(options = {}) {
    Object.assign(this.brush, options);
    this.brush.radius = Math.max(0.25, Number(this.brush.radius) || 0.25);
    this.brush.strength = Math.max(0, Number(this.brush.strength) || 0);
    return this;
  }
  setScatter(options = {}) {
    Object.assign(this.scatter, options);
    this.scatter.radius = Math.max(0.25, Number(this.scatter.radius) || 0.25);
    this.scatter.density = Math.max(0, Number(this.scatter.density) || 0);
    this.scatter.scaleMin = Math.max(0.05, Number(this.scatter.scaleMin) || 0.05);
    this.scatter.scaleMax = Math.max(this.scatter.scaleMin, Number(this.scatter.scaleMax) || this.scatter.scaleMin);
    this.scatter.slopeLimit = Math.max(0, Math.min(89, Number(this.scatter.slopeLimit) || 0));
    return this;
  }
  setGrid(size) {
    if (![0.5, 1, 5].includes(Number(size))) throw new RangeError("Grid must be 0.5, 1 or 5 metres.");
    this.snapGrid = Number(size);
    return this;
  }
  snapPosition(position, size = this.snapGrid) {
    return new this.THREE.Vector3(snapCoordinate(position.x, size), snapCoordinate(position.y, size), snapCoordinate(position.z, size));
  }
  raycast(clientX, clientY, objects = null) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    return this.raycaster.intersectObjects(objects || [this.getTerrain()].filter(Boolean), true)[0] || null;
  }
  beginStroke(hit) {
    this.strokeChanged = false;
    if (this.brush.mode === "flatten" && hit) this.brush.flattenHeight = this.getTerrain().worldToLocal(hit.point.clone()).y;
  }
  sculptAt(clientX, clientY) {
    const terrain = this.getTerrain();
    if (!terrain?.isMesh) return false;
    const hit = this.raycast(clientX, clientY, [terrain]);
    if (!hit) return false;
    const geometry = terrain.geometry, position = geometry.attributes.position;
    const center = terrain.worldToLocal(hit.point.clone());
    const original = position.array.slice();
    const neighbours = this.brush.mode === "smooth" ? this._vertexNeighbours(geometry) : null;
    const oldY = index => original[index * position.itemSize + 1];
    let changed = false;
    for (let i = 0; i < position.count; i++) {
      const distance = Math.hypot(position.getX(i) - center.x, position.getZ(i) - center.z);
      const weight = brushFalloff(distance, this.brush.radius, this.brush.falloff);
      if (!weight) continue;
      const y = oldY(i), amount = this.brush.strength * 0.035 * weight;
      let next = y;
      if (this.brush.mode === "raise") next += amount;
      else if (this.brush.mode === "lower") next -= amount;
      else if (this.brush.mode === "flatten") next += (this.brush.flattenHeight - y) * Math.min(1, amount);
      else if (this.brush.mode === "smooth") {
        const adjacent = neighbours.get(i);
        if (!adjacent?.size) continue;
        let average = 0;
        for (const n of adjacent) average += oldY(n);
        next += (average / adjacent.size - y) * Math.min(1, amount);
      } else throw new Error("Unsupported terrain brush: " + this.brush.mode);
      if (Math.abs(next - y) > 1e-7) { position.setY(i, next); changed = true; }
    }
    if (!changed) return false;
    position.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    terrain.userData.terrainRevision = (terrain.userData.terrainRevision || 0) + 1;
    this.repositionFoliage(hit.point, this.brush.radius);
    this.strokeChanged = true;
    this.onTerrainChanged?.(terrain, this.batches);
    return true;
  }
  _vertexNeighbours(geometry) {
    if (this._neighbourCache?.geometry === geometry) return this._neighbourCache.map;
    const map = new Map(), index = geometry.index;
    if (index) for (let i = 0; i < index.count; i += 3) {
      const tri = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      for (let j = 0; j < 3; j++) {
        const a = tri[j], b = tri[(j + 1) % 3], c = tri[(j + 2) % 3];
        if (!map.has(a)) map.set(a, new Set());
        map.get(a).add(b); map.get(a).add(c);
      }
    }
    this._neighbourCache = { geometry, map };
    return map;
  }
  _terrainHeight(x, z, fallback = 0) {
    const terrain = this.getTerrain();
    if (!terrain) return fallback;
    terrain.updateMatrixWorld(true);
    this.raycaster.set(new this.THREE.Vector3(x, 1000, z), new this.THREE.Vector3(0, -1, 0));
    const hit = this.raycaster.intersectObject(terrain, false)[0];
    return hit ? hit.point.y : fallback;
  }
  repositionFoliage(center, radius) {
    for (const tree of this.getTrees?.() || []) {
      const p = tree.getWorldPosition(new this.THREE.Vector3());
      if (Math.hypot(p.x - center.x, p.z - center.z) > radius + 2) continue;
      tree.position.y = this._terrainHeight(p.x, p.z, p.y);
      tree.updateMatrixWorld(true);
    }
    for (const batch of this.batches) {
      let changed = false;
      for (let i = 0; i < batch.points.length; i++) {
        const point = batch.points[i];
        if (Math.hypot(point.x - center.x, point.z - center.z) > radius + 1) continue;
        point.y = this._terrainHeight(point.x, point.z, point.y);
        this._writeInstance(batch, i);
        changed = true;
      }
      if (changed) { batch.mesh.instanceMatrix.needsUpdate = true; batch.mesh.computeBoundingSphere(); batch.mesh.userData.foliagePoints = batch.points.map(point => ({ ...point })); }
    }
  }
  _writeInstance(batch, index) {
    const T = this.THREE, point = batch.points[index];
    const matrix = new T.Matrix4();
    const position = new T.Vector3(point.x, point.y, point.z);
    const up = new T.Vector3(0, 1, 0);
    const align = new T.Quaternion().setFromUnitVectors(up, new T.Vector3(...(point.normal || [0,1,0])));
    const yaw = new T.Quaternion().setFromAxisAngle(up, point.rotation || 0);
    const quaternion = align.multiply(yaw);
    matrix.compose(position, quaternion, new T.Vector3(point.scale, point.scale, point.scale));
    batch.mesh.setMatrixAt(index, matrix);
  }
  scatterAt(clientX, clientY, type = this.scatter.type) {
    const hit = this.raycast(clientX, clientY, [this.getTerrain()].filter(Boolean));
    if (!hit) return 0;
    const normal = hit.face?.normal?.clone() || new this.THREE.Vector3(0, 1, 0);
    normal.transformDirection(hit.object.matrixWorld);
    const slope = this.THREE.MathUtils.radToDeg(Math.acos(Math.max(-1, Math.min(1, normal.y))));
    if (slope > this.scatter.slopeLimit) return 0;
    const count = Math.max(1, Math.floor(Math.PI * this.scatter.radius ** 2 * this.scatter.density));
    const points = [];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2, distance = Math.sqrt(Math.random()) * this.scatter.radius;
      const x = hit.point.x + Math.cos(angle) * distance, z = hit.point.z + Math.sin(angle) * distance;
      const terrain = this.getTerrain();
      let pointNormal = normal.clone();
      let y = this._terrainHeight(x, z, hit.point.y);
      if (terrain) {
        this.raycaster.set(new this.THREE.Vector3(x, 1000, z), new this.THREE.Vector3(0, -1, 0));
        const sample = this.raycaster.intersectObject(terrain, false)[0];
        if (sample) {
          y = sample.point.y;
          if (sample.face?.normal) pointNormal = sample.face.normal.clone().transformDirection(terrain.matrixWorld);
        }
      }
      const pointSlope = this.THREE.MathUtils.radToDeg(Math.acos(Math.max(-1, Math.min(1, pointNormal.y))));
      if (pointSlope > this.scatter.slopeLimit) continue;
      const scale = this.scatter.scaleMin + Math.random() * (this.scatter.scaleMax - this.scatter.scaleMin);
      points.push({ x, y, z, scale, rotation: Math.random() * Math.PI * 2, normal: type === "rock" ? pointNormal.toArray() : [0,1,0] });
    }
    if (!points.length) return 0;
    if (type === "tree") {
      if (typeof this.createTree !== "function") return 0;
      for (const p of points) {
        const tree = this.createTree(p.x, p.z, p.scale);
        if (tree) { tree.position.y = p.y; tree.rotation.y = p.rotation; this.track?.(tree, "Painted Tree", "tree"); }
      }
      this.saveHistory?.();
      return points.length;
    }
    return this.createBatch(type, points, true);
  }
  createBatch(type, sourcePoints, save = false) {
    const points = sourcePoints.map(point => ({ ...point }));
    const T = this.THREE;
    let geometry, material;
    if (type === "rock") {
      geometry = new T.DodecahedronGeometry(0.65, 1);
      material = new T.MeshStandardMaterial({ color: 0x65675d, roughness: 0.95 });
    } else if (type === "grass") {
      geometry = new T.BufferGeometry();
      geometry.setAttribute("position", new T.BufferAttribute(new Float32Array([
        -0.5,0,0, 0.5,0,0, 0.5,1,0, -0.5,0,0, 0.5,1,0, -0.5,1,0,
        0,0,-0.5, 0,0,0.5, 0,1,0.5, 0,0,-0.5, 0,1,0.5, 0,1,-0.5
      ]), 3));
      geometry.computeVertexNormals();
      material = new T.MeshStandardMaterial({ color: 0x536b37, side: T.DoubleSide, roughness: 1 });
    } else {
      throw new Error("Unsupported foliage batch type: " + type);
    }
    const mesh = new T.InstancedMesh(geometry, material, points.length);
    mesh.name = type === "rock" ? "Painted Rocks" : "Painted Grass";
    mesh.castShadow = type === "rock";
    mesh.receiveShadow = true;
    mesh.userData = { creatorName: mesh.name, creatorType: type, foliageBatch: true, foliagePoints: points.map(p => ({ ...p })) };
    const batch = { mesh, points, type };
    points.forEach((_, index) => this._writeInstance(batch, index));
    mesh.instanceMatrix.needsUpdate = true;
    this.world.add(mesh);
    this.track?.(mesh, mesh.name, type);
    this.batches.push(batch);
    if (save) this.saveHistory?.();
    return mesh;
  }
  snapObjectToSurface(object, targets = []) {
    const box = new this.THREE.Box3().setFromObject(object), center = box.getCenter(new this.THREE.Vector3());
    this.raycaster.set(new this.THREE.Vector3(center.x, box.max.y + 1000, center.z), new this.THREE.Vector3(0, -1, 0));
    const hit = this.raycaster.intersectObjects([this.getTerrain(), ...targets].filter(Boolean).filter(o => o !== object), true)[0];
    if (!hit) return false;
    object.position.y += hit.point.y - box.min.y;
    object.updateMatrixWorld(true);
    return true;
  }
  alignObject(source, target, axis = "y") {
    if (!source || !target || !["x", "y", "z"].includes(axis)) return false;
    const a = new this.THREE.Box3().setFromObject(source), b = new this.THREE.Box3().setFromObject(target);
    source.position[axis] += b.getCenter(new this.THREE.Vector3())[axis] - a.getCenter(new this.THREE.Vector3())[axis];
    source.updateMatrixWorld(true);
    return true;
  }
}
