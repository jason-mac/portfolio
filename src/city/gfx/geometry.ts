// Geometry helpers: one reusable transform, unit shapes, and builders that merge many parts into one mesh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Vec3 = readonly number[];

const _M = new THREE.Matrix4();
const _Q = new THREE.Quaternion();
const _E = new THREE.Euler();
const _P = new THREE.Vector3();
const _S = new THREE.Vector3();

/** A transform held in one shared matrix: use it before calling mat() again. */
export function mat(
  x: number,
  y: number,
  z: number,
  sx = 1,
  sy = 1,
  sz = 1,
  ry = 0,
  rx = 0,
  rz = 0
) {
  return _M.compose(
    _P.set(x, y, z),
    _Q.setFromEuler(_E.set(rx, ry, rz)),
    _S.set(sx, sy, sz)
  );
}

/** Unit box standing on the ground (y from 0 to 1). */
export const BOX = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
/** Unit box centred on the origin. */
export const CBOX = new THREE.BoxGeometry(1, 1, 1);
/** Unit triangular prism (a gable roof) with its ridge along x. */
export const PRISM = prismGeo();

function prismGeo() {
  const A = [-0.5, 0, -0.5],
    B = [-0.5, 0, 0.5],
    C = [-0.5, 1, 0],
    D = [0.5, 0, -0.5],
    E = [0.5, 0, 0.5],
    F = [0.5, 1, 0];
  const tris = [A, B, C, D, F, E, A, C, F, A, F, D, B, E, F, B, F, C];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  g.computeVertexNormals();
  return g;
}

/** Collects coloured parts and merges them into a single mesh (one draw call). */
export class Builder {
  private parts: THREE.BufferGeometry[] = [];

  add(
    src: THREE.BufferGeometry,
    color: THREE.ColorRepresentation,
    m?: THREE.Matrix4
  ) {
    const g = src.index ? src.toNonIndexed() : src.clone();
    for (const k of Object.keys(g.attributes))
      if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (m) g.applyMatrix4(m);
    const c = new THREE.Color(color),
      n = g.attributes.position.count,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      a[i * 3] = c.r;
      a[i * 3 + 1] = c.g;
      a[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    this.parts.push(g);
    return this;
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: THREE.ColorRepresentation,
    ry = 0
  ) {
    return this.add(BOX, color, mat(x, y, z, w, h, d, ry));
  }
  cbox(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: THREE.ColorRepresentation,
    ry = 0,
    rx = 0,
    rz = 0
  ) {
    return this.add(CBOX, color, mat(x, y, z, w, h, d, ry, rx, rz));
  }
  cyl(
    x: number,
    y: number,
    z: number,
    rt: number,
    rb: number,
    h: number,
    seg: number,
    color: THREE.ColorRepresentation,
    ry = 0
  ) {
    return this.add(
      new THREE.CylinderGeometry(rt, rb, h, seg).translate(0, h / 2, 0),
      color,
      mat(x, y, z, 1, 1, 1, ry)
    );
  }
  cone(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    seg: number,
    color: THREE.ColorRepresentation,
    ry = 0
  ) {
    return this.add(
      new THREE.ConeGeometry(r, h, seg).translate(0, h / 2, 0),
      color,
      mat(x, y, z, 1, 1, 1, ry)
    );
  }
  prism(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: THREE.ColorRepresentation,
    ry = 0
  ) {
    return this.add(PRISM, color, mat(x, y, z, w, h, d, ry));
  }
  mesh(material: THREE.Material) {
    return this.parts.length
      ? new THREE.Mesh(mergeGeometries(this.parts), material)
      : new THREE.Object3D();
  }
}

/** Collects coloured line segments into one LineSegments object. */
export class LineBuilder {
  private p: number[] = [];
  private c: number[] = [];

  seg(
    a: Vec3,
    b: Vec3,
    col: THREE.ColorRepresentation,
    col2?: THREE.ColorRepresentation
  ) {
    const c1 = new THREE.Color(col),
      c2 = new THREE.Color(col2 ?? col);
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    this.c.push(c1.r, c1.g, c1.b, c2.r, c2.g, c2.b);
  }
  poly(pts: Vec3[], col: THREE.ColorRepresentation, closed = false) {
    for (let i = 0; i < pts.length - 1; i++) this.seg(pts[i], pts[i + 1], col);
    if (closed) this.seg(pts[pts.length - 1], pts[0], col);
  }
  mesh(material: THREE.LineBasicMaterial) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return new THREE.LineSegments(g, material);
  }
}
