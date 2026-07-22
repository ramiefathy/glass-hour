class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; return this; }
  setScalar(value) { this.x = value; this.y = value; this.z = value; return this; }
  copy(other) { this.x = other.x; this.y = other.y; this.z = other.z; return this; }
  clone() { return new Vector3(this.x, this.y, this.z); }
  add(other) { this.x += other.x; this.y += other.y; this.z += other.z; return this; }
  applyQuaternion() { return this; }
  project() { return this; }
  toArray() { return [this.x, this.y, this.z]; }
  lerpVectors(a, b, alpha) {
    this.x = a.x + (b.x - a.x) * alpha;
    this.y = a.y + (b.y - a.y) * alpha;
    this.z = a.z + (b.z - a.z) * alpha;
    return this;
  }
  lerp(other, alpha) {
    this.x += (other.x - this.x) * alpha;
    this.y += (other.y - this.y) * alpha;
    this.z += (other.z - this.z) * alpha;
    return this;
  }
  distanceTo(other) { return Math.hypot(this.x - other.x, this.y - other.y, this.z - other.z); }
}

class Euler {
  constructor(x = 0, y = 0, z = 0, order = 'XYZ') { this.x = x; this.y = y; this.z = z; this.order = order; }
  set(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; return this; }
}

class Quaternion {
  constructor(x = 0, y = 0, z = 0, w = 1) { this.x = x; this.y = y; this.z = z; this.w = w; }
  copy(other) { Object.assign(this, other); return this; }
  clone() { return new Quaternion(this.x, this.y, this.z, this.w); }
  slerp(other, alpha) {
    this.x += (other.x - this.x) * alpha;
    this.y += (other.y - this.y) * alpha;
    this.z += (other.z - this.z) * alpha;
    this.w += (other.w - this.w) * alpha;
    return this;
  }
}

class Object3D {
  constructor() {
    this.children = [];
    this.parent = null;
    this.position = new Vector3();
    this.rotation = new Euler();
    this.scale = new Vector3(1, 1, 1);
    this.quaternion = new Quaternion();
    this.userData = {};
    this.name = '';
    this.visible = true;
  }
  add(...objects) {
    for (const object of objects) {
      if (!object) continue;
      if (object.parent) object.parent.remove(object);
      object.parent = this;
      this.children.push(object);
    }
    return this;
  }
  remove(object) {
    const index = this.children.indexOf(object);
    if (index >= 0) this.children.splice(index, 1);
    if (object) object.parent = null;
    return this;
  }
  clear() {
    for (const child of this.children) child.parent = null;
    this.children = [];
  }
  traverse(callback) {
    callback(this);
    for (const child of [...this.children]) child.traverse ? child.traverse(callback) : callback(child);
  }
  getWorldPosition(target) {
    target.set(0, 0, 0);
    let current = this;
    while (current) { target.add(current.position); current = current.parent; }
    return target;
  }
  localToWorld(vector) {
    let current = this;
    while (current) { vector.add(current.position); current = current.parent; }
    return vector;
  }
  lookAt() {}
}

class Group extends Object3D {}
class Scene extends Object3D {
  constructor() { super(); this.background = null; this.fog = null; }
}
class PerspectiveCamera extends Object3D {
  constructor(fov, aspect, near, far) { super(); this.fov = fov; this.aspect = aspect; this.near = near; this.far = far; }
  updateProjectionMatrix() {}
}

class Color {
  constructor(value = 0) { this.value = value; }
  set(value) { this.value = value instanceof Color ? value.value : value; return this; }
}
class FogExp2 {
  constructor(color, density) { this.color = new Color(color); this.density = density; }
}

class Geometry {
  constructor() { this.attributes = {}; }
  dispose() {}
}
class BoxGeometry extends Geometry {}
class CylinderGeometry extends Geometry {}
class SphereGeometry extends Geometry {}
class PlaneGeometry extends Geometry {}
class TorusGeometry extends Geometry {}
class OctahedronGeometry extends Geometry {}
class BufferGeometry extends Geometry {
  setAttribute(name, attribute) { this.attributes[name] = attribute; return this; }
  setFromPoints(points) {
    const values = new Float32Array(points.length * 3);
    points.forEach((point, index) => {
      values[index * 3] = point.x;
      values[index * 3 + 1] = point.y;
      values[index * 3 + 2] = point.z;
    });
    this.attributes.position = new BufferAttribute(values, 3);
    return this;
  }
}
class BufferAttribute {
  constructor(array, itemSize) { this.array = array; this.itemSize = itemSize; this.needsUpdate = false; }
}

class Material {
  constructor(options = {}) { Object.assign(this, options); }
  dispose() {}
}
class MeshStandardMaterial extends Material {}
class MeshBasicMaterial extends Material {}
class PointsMaterial extends Material {}
class SpriteMaterial extends Material {}
class LineBasicMaterial extends Material {}

class Mesh extends Object3D {
  constructor(geometry = new Geometry(), material = new Material()) {
    super(); this.geometry = geometry; this.material = material; this.isMesh = true;
    this.castShadow = false; this.receiveShadow = false;
  }
}
class Points extends Object3D {
  constructor(geometry, material) { super(); this.geometry = geometry; this.material = material; }
}
class Line extends Object3D {
  constructor(geometry, material) { super(); this.geometry = geometry; this.material = material; }
}
class Sprite extends Object3D {
  constructor(material) { super(); this.material = material; this.isSprite = true; }
}
class GridHelper extends Object3D {
  constructor() { super(); this.geometry = new Geometry(); this.material = new Material(); }
}

class CanvasTexture {
  constructor(image) { this.image = image; this.colorSpace = null; this.minFilter = null; }
  dispose() {}
}

class Light extends Object3D {
  constructor(color, intensity = 1, distance = 0) { super(); this.color = new Color(color); this.intensity = intensity; this.distance = distance; }
}
class HemisphereLight extends Light {}
class AmbientLight extends Light {}
class PointLight extends Light {}
class SpotLight extends Light {
  constructor(color, intensity, distance, angle, penumbra, decay) {
    super(color, intensity, distance);
    this.angle = angle; this.penumbra = penumbra; this.decay = decay;
    this.target = new Object3D();
    this.shadow = {
      bias: 0,
      normalBias: 0,
      camera: { near: 0, far: 0 },
      mapSize: { set() {} },
      needsUpdate: false
    };
    this.castShadow = false;
  }
}

class Raycaster {
  constructor() { this.far = Infinity; }
  setFromCamera() {}
  intersectObjects() { return []; }
}
class Clock {
  constructor() { this.last = performance.now(); }
  getDelta() {
    const now = performance.now();
    const delta = Math.max(0.001, Math.min(0.05, (now - this.last) / 1000));
    this.last = now;
    return delta;
  }
}
class WebGLRenderer {
  constructor({ canvas } = {}) {
    this.domElement = canvas;
    this.shadowMap = { enabled: false, type: null };
    this._loop = null;
  }
  setSize() {}
  setPixelRatio() {}
  render() {}
  setAnimationLoop(callback) {
    this._loop = callback;
    if (!callback) return;
    const tick = () => {
      if (this._loop !== callback) return;
      callback();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

const MathUtils = { clamp: (value, min, max) => Math.min(max, Math.max(min, value)), lerp: (a, b, t) => a + (b - a) * t };

export {
  Vector3,
  Euler,
  Quaternion,
  Object3D,
  Group,
  Scene,
  PerspectiveCamera,
  Color,
  FogExp2,
  BoxGeometry,
  CylinderGeometry,
  SphereGeometry,
  PlaneGeometry,
  TorusGeometry,
  OctahedronGeometry,
  BufferGeometry,
  BufferAttribute,
  MeshStandardMaterial,
  MeshBasicMaterial,
  PointsMaterial,
  SpriteMaterial,
  LineBasicMaterial,
  Mesh,
  Points,
  Line,
  Sprite,
  GridHelper,
  CanvasTexture,
  HemisphereLight,
  AmbientLight,
  PointLight,
  SpotLight,
  Raycaster,
  Clock,
  WebGLRenderer,
  MathUtils
};

export const SRGBColorSpace = 'srgb';
export const ACESFilmicToneMapping = 'aces';
export const PCFSoftShadowMap = 'pcf-soft';
export const FrontSide = 0;
export const DoubleSide = 2;
export const LinearFilter = 'linear';
