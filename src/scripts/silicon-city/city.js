// Silicon City: procedural world. A low-poly AI accelerator die rendered as a sleeping city.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V3 = THREE.Vector3;

// ---------------------------------------------------------------- shared uniforms
export const U = {
  uTime: { value: 0 },
  uReveal: { value: 0 },
  uHover: { value: -1 },
  uActive: { value: -1 },
  uFogColor: { value: new THREE.Color(0x161a33) },
  uFogNear: { value: 120 },
  uFogFar: { value: 460 },
  uMoonDir: { value: new V3(-0.42, 0.5, -0.76).normalize() },
  uPacket: { value: 0 },
  uPx: { value: 1 }, // point-sprite scale: keeps lights the same on-screen size at any render scale
};

const GL_COMMON = /* glsl */`
uniform float uTime; uniform float uReveal; uniform float uHover; uniform float uActive;
uniform vec3 uFogColor; uniform float uFogNear; uniform float uFogFar; uniform vec3 uMoonDir;
float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float fogF(float d){ return smoothstep(uFogNear, uFogFar, d); }
`;

// ---------------------------------------------------------------- grid + districts
export const MOON_SKY = new V3(-0.12, 0.125, -1).normalize();
export const N = 10, PITCH = 12, HALF = 60, WALL = 63.5;
export const tc = (i) => -HALF + PITCH * (i + 0.5); // tile centre
export const sl = (k) => -HALF + PITCH * k;         // street line
export const DRIVE = 13;                            // speed of a packet you are steering

export const DISTRICTS = [
  { key: 'work', idx: 1, name: 'Work', sub: 'inference district', tiles: [3, 4, 6, 6], top: 26, label: [-2, 31, 4] },
  { key: 'projects', idx: 2, name: 'Projects', sub: 'three landmarks', tiles: [0, 0, 2, 2], top: 38, label: [-30, 25, -46] },
  { key: 'education', idx: 3, name: 'Education', sub: 'ubc campus', tiles: [7, 0, 9, 2], top: 18, label: [42, 21, -42] },
  { key: 'about', idx: 4, name: 'About', sub: 'home block', tiles: [0, 7, 2, 9], top: 14, label: [-42, 17, 40] },
  { key: 'contact', idx: 5, name: 'Contact', sub: 'i/o harbor', tiles: [7, 8, 9, 9], top: 16, ext: [96, 98], label: [70, 18, 74] },
  { key: 'compilers', idx: 6, name: 'Compilers', sub: 'the compiler works', tiles: [0, 4, 1, 5], top: 16, label: [-48, 17, -2] },
];
for (const d of DISTRICTS) {
  const [i0, j0, i1, j1] = d.tiles;
  d.bounds = [sl(i0), sl(j0), d.ext ? d.ext[0] : sl(i1 + 1), d.ext ? d.ext[1] : sl(j1 + 1)];
  d.box = new THREE.Box3(new V3(d.bounds[0], -1, d.bounds[1]), new V3(d.bounds[2], d.top, d.bounds[3]));
}
const districtAt = (i, j) => {
  for (const d of DISTRICTS) { const [i0, j0, i1, j1] = d.tiles; if (i >= i0 && i <= i1 && j >= j0 && j <= j1) return d.idx; }
  return 0;
};

export function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- geometry helpers
const _M = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _E = new THREE.Euler(), _P = new V3(), _S = new V3();
function mat(x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) {
  return _M.compose(_P.set(x, y, z), _Q.setFromEuler(_E.set(rx, ry, rz)), _S.set(sx, sy, sz));
}
const BOX = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const CBOX = new THREE.BoxGeometry(1, 1, 1);
function prismGeo() {
  const A = [-0.5, 0, -0.5], B = [-0.5, 0, 0.5], C = [-0.5, 1, 0], D = [0.5, 0, -0.5], E = [0.5, 0, 0.5], F = [0.5, 1, 0];
  const tris = [A, B, C, D, F, E, A, C, F, A, F, D, B, E, F, B, F, C];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  g.computeVertexNormals();
  return g;
}
const PRISM = prismGeo();

class Builder {
  constructor() { this.parts = []; }
  add(src, color, m) {
    const g = src.index ? src.toNonIndexed() : src.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (m) g.applyMatrix4(m);
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    this.parts.push(g);
    return this;
  }
  box(x, y, z, w, h, d, color, ry = 0) { return this.add(BOX, color, mat(x, y, z, w, h, d, ry)); }
  cbox(x, y, z, w, h, d, color, ry = 0, rx = 0, rz = 0) { return this.add(CBOX, color, mat(x, y, z, w, h, d, ry, rx, rz)); }
  cyl(x, y, z, rt, rb, h, seg, color, ry = 0) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg).translate(0, h / 2, 0), color, mat(x, y, z, 1, 1, 1, ry)); }
  cone(x, y, z, r, h, seg, color, ry = 0) { return this.add(new THREE.ConeGeometry(r, h, seg).translate(0, h / 2, 0), color, mat(x, y, z, 1, 1, 1, ry)); }
  prism(x, y, z, w, h, d, color, ry = 0) { return this.add(PRISM, color, mat(x, y, z, w, h, d, ry)); }
  mesh(material) { return this.parts.length ? new THREE.Mesh(mergeGeometries(this.parts), material) : new THREE.Object3D(); }
}
class LineBuilder {
  constructor() { this.p = []; this.c = []; }
  seg(a, b, col, col2) {
    const c1 = new THREE.Color(col), c2 = new THREE.Color(col2 ?? col);
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2]); this.c.push(c1.r, c1.g, c1.b, c2.r, c2.g, c2.b);
  }
  poly(pts, col, closed = false) { for (let i = 0; i < pts.length - 1; i++) this.seg(pts[i], pts[i + 1], col); if (closed) this.seg(pts[pts.length - 1], pts[0], col); }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return new THREE.LineSegments(g, material);
  }
}

// ---------------------------------------------------------------- materials
function buildingMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */`
      attribute vec4 aInfo;
      varying vec3 vLocal; varying vec3 vScale; varying vec3 vN; varying vec3 vLN; varying vec4 vInfo; varying float vDepth; varying vec3 vWP;
      void main(){
        vLocal = position; vLN = normal; vInfo = aInfo;
        vScale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWP = wp.xyz;
        vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vec4 mv = viewMatrix * wp; vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: GL_COMMON + /* glsl */`
      varying vec3 vLocal; varying vec3 vScale; varying vec3 vN; varying vec3 vLN; varying vec4 vInfo; varying float vDepth; varying vec3 vWP;
      void main(){
        vec3 n = normalize(vN);
        float tint = floor(vInfo.w + 0.5);
        float hov = 1.0 - step(0.5, abs(vInfo.z - uHover));
        float act = 1.0 - step(0.5, abs(vInfo.z - uActive));
        vec3 wall = vec3(0.115, 0.13, 0.235);
        vec3 winA = vec3(1.0, 0.6, 0.25);
        vec3 winB = vec3(1.0, 0.84, 0.56);
        float dens = vInfo.y;
        if (tint == 1.0) { wall = vec3(0.17, 0.12, 0.19); winA = vec3(1.0, 0.5, 0.17); winB = vec3(1.0, 0.74, 0.38); }
        else if (tint == 2.0) { wall = vec3(0.10, 0.16, 0.23); winA = vec3(0.42, 0.95, 0.88); winB = vec3(0.82, 0.96, 1.0); }
        else if (tint == 3.0) { wall = vec3(0.13, 0.14, 0.20); }
        else if (tint == 4.0) { wall = vec3(0.24, 0.20, 0.22); winB = vec3(1.0, 0.9, 0.7); }
        else if (tint == 5.0) { wall = vec3(0.22, 0.16, 0.17); winA = vec3(1.0, 0.58, 0.28); }
        else if (tint == 6.0) { wall = vec3(0.14, 0.14, 0.16); dens = 0.0; }
        else if (tint == 7.0) { wall = vec3(0.14, 0.17, 0.32); winA = vec3(1.0, 0.72, 0.4); }
        float moon = max(dot(n, uMoonDir), 0.0);
        float sky = 0.5 + 0.5 * n.y;
        vec3 col = wall * (0.5 + 0.5 * sky) + wall * vec3(0.55, 0.68, 1.0) * moon * 1.15;
        col += vec3(0.22, 0.11, 0.035) * (1.0 - smoothstep(0.0, 2.8, vWP.y)) * (1.0 - step(0.5, abs(n.y)));
        vec3 glow = vec3(0.0);
        if (abs(vLN.y) < 0.5) {
          bool sx = abs(vLN.x) > 0.5;
          float W = sx ? vScale.z : vScale.x;
          float u = (sx ? vLocal.z : vLocal.x) * W + 0.5 * W;
          float H = vScale.y; float v = vLocal.y * H;
          float nc = max(1.0, floor(W / 0.9));
          float cw = W / nc;
          float cx = floor(u / cw); float fx = fract(u / cw);
          float fh = tint == 3.0 ? 1.4 : 1.0;
          float vy = (v - 0.55) / fh; float cy = floor(vy); float fy = fract(vy);
          float nr = floor((H - 0.75) / fh);
          float inWin = step(0.2, fx) * step(fx, 0.8) * step(0.22, fy) * step(fy, 0.74) * step(0.0, vy) * step(cy, nr - 1.0) * step(0.001, dens);
          float face = vLN.x * 3.0 + vLN.z * 7.0 + 11.0;
          float r = h21(vec2(cx + face * 17.0, cy + vInfo.x * 0.37));
          float r2 = h21(vec2(cy * 3.1 + face, cx * 1.7 + vInfo.x));
          float on = step(1.0 - dens, r);
          float flick = step(0.975, h21(vec2(cx * 7.0 + cy + face, floor(uTime * 0.2 + r * 37.0) + vInfo.x)));
          on = abs(on - flick);
          on *= step(length(vWP.xz) + r2 * 16.0, uReveal);
          vec3 wc = mix(winA, winB, r2 * r2);
          if (r2 > 0.94 && tint < 1.5) wc = vec3(0.5, 0.82, 1.0) * (0.7 + 0.3 * sin(uTime * 6.0 + r * 50.0));
          col = mix(col, vec3(0.035, 0.045, 0.085), inWin * 0.8);
          glow = inWin * on * wc * (1.0 + 0.5 * hov + 0.2 * act);
        } else if (vLN.y > 0.5) {
          vec2 e = (vLocal.xz + 0.5) * vScale.xz;
          float edge = min(min(e.x, vScale.x - e.x), min(e.y, vScale.z - e.y));
          float rim = 1.0 - step(0.3, edge);
          col = wall * (0.7 + 0.45 * moon) * 0.95 + rim * vec3(0.07, 0.08, 0.13);
          glow += rim * (hov * vec3(0.25, 0.8, 0.75) + act * vec3(0.08, 0.26, 0.26));
          if (tint == 3.0) {
            vec2 c = floor(e / 0.7); vec2 f = fract(e / 0.7);
            float cell = step(0.22, f.x) * step(f.x, 0.78) * step(0.22, f.y) * step(f.y, 0.78) * step(0.5, edge);
            float bit = step(0.5, h21(c + vInfo.x + floor(uTime * 1.2 + h21(c) * 8.0)));
            float rv = step(length(vWP.xz), uReveal);
            glow += cell * rv * mix(vec3(0.04, 0.10, 0.13), vec3(0.4, 0.95, 0.88), bit) * (1.0 + hov * 0.6);
          }
        }
        col += hov * vec3(0.015, 0.05, 0.06);
        float f = fogF(vDepth);
        col = mix(col, uFogColor, f) + glow * (1.0 - f * 0.7);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

function glowQuadMaterial(color, intensity) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uColor: { value: new THREE.Color(color) }, uIntensity: { value: intensity } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform float uReveal;
      varying vec2 vUv; varying vec3 vC; varying float vR;
      void main(){
        vUv = uv;
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        #ifdef USE_INSTANCING_COLOR
          vC = instanceColor;
        #else
          vC = vec3(1.0);
        #endif
        vR = step(length(wp.xz), uReveal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uIntensity;
      varying vec2 vUv; varying vec3 vC; varying float vR;
      void main(){
        vec2 p = vUv * 2.0 - 1.0; float d = dot(p, p);
        float a = max(0.0, 1.0 - d); a *= a;
        a = floor(a * 6.0 + 0.5) / 6.0;
        gl_FragColor = vec4(uColor * vC * a * uIntensity * vR, 1.0);
      }`,
  });
}

function pointMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: GL_COMMON + /* glsl */`
      uniform float uPx; attribute float aPhase; attribute float aSize; attribute vec3 color;
      varying vec3 vC;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec4 mv = viewMatrix * wp;
        gl_Position = projectionMatrix * mv;
        float blink = aPhase < 0.0 ? 1.0 : (0.12 + 0.88 * smoothstep(0.6, 0.75, fract(uTime * 0.42 + aPhase)) * (1.0 - smoothstep(0.85, 1.0, fract(uTime * 0.42 + aPhase))));
        float rv = step(length(wp.xz), uReveal);
        vC = color * blink * rv * (1.0 - 0.55 * fogF(-mv.z));
        gl_PointSize = aSize * uPx;
      }`,
    fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); }`,
  });
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.userData.redraw = () => { draw(g, w, h); t.needsUpdate = true; };
  return t;
}

// ---------------------------------------------------------------- moving systems
class Packets {
  constructor(scene, count, R) {
    this.R = R; this.T = 11; this.n = count; this.list = []; this.delivered = 0; this.onJunction = null;
    const T = this.T;
    this.lp = new Float32Array(count * T * 2 * 3); this.lc = new Float32Array(count * T * 2 * 3);
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(this.lp, 3).setUsage(THREE.DynamicDrawUsage));
    lg.setAttribute('color', new THREE.BufferAttribute(this.lc, 3).setUsage(THREE.DynamicDrawUsage));
    this.lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.lines.frustumCulled = false;
    this.hp = new Float32Array(count * 3); this.hc = new Float32Array(count * 3);
    const hg = new THREE.BufferGeometry();
    hg.setAttribute('position', new THREE.BufferAttribute(this.hp, 3).setUsage(THREE.DynamicDrawUsage));
    hg.setAttribute('color', new THREE.BufferAttribute(this.hc, 3).setUsage(THREE.DynamicDrawUsage));
    hg.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(count).fill(3), 1));
    hg.setAttribute('aPhase', new THREE.BufferAttribute(new Float32Array(count).fill(-1), 1));
    this.heads = new THREE.Points(hg, pointMaterial()); this.heads.frustumCulled = false;
    const quad = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.glow = new THREE.InstancedMesh(quad, glowQuadMaterial(0xffffff, 0.55), count);
    this.glow.frustumCulled = false;
    for (let i = 0; i < count; i++) {
      const amber = R() < 0.22;
      const p = { id: i, col: amber ? new THREE.Color(1.0, 0.66, 0.3) : new THREE.Color(0.32, 0.95, 0.86), pts: [], lens: [], total: 0, s: 0,
        speed: 8 + R() * 7, hist: [], acc: 0, pos: new V3(), dir: new V3(1, 0, 0), from: [0, 0], to: [0, 0], hops: 0,
        manual: false, want: null, head: [1, 0], base: 0, hold: false };
      const a = Math.floor(R() * 11), b = Math.floor(R() * 11);
      this.route(p, a, b);
      p.s = R() * p.total * 0.9;
      this.sample(p, p.s, p.pos);
      for (let k = 0; k < T; k++) p.hist.push(p.pos.clone());
      this.glow.setColorAt(i, p.col);
      this.list.push(p);
    }
    scene.add(this.lines, this.heads, this.glow);
  }
  route(p, a, b) {
    const R = this.R;
    let c, d;
    do { c = Math.floor(R() * 11); d = Math.floor(R() * 11); } while ((c === a && d === b) || Math.abs(c - a) + Math.abs(d - b) < 3);
    const raw = [[sl(a), sl(b)], [sl(c), sl(b)], [sl(c), sl(d)]].filter((q, i, arr) => i === 0 || q[0] !== arr[i - 1][0] || q[1] !== arr[i - 1][1]);
    p.pts = []; p.lens = []; p.total = 0; p.from = [a, b]; p.to = [c, d]; p.hops = Math.abs(c - a) + Math.abs(d - b);
    for (let i = 0; i < raw.length - 1; i++) {
      const [x0, z0] = raw[i], [x1, z1] = raw[i + 1];
      const L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L;
      const ox = -dz * 0.65, oz = dx * 0.65; // drive on the right
      p.pts.push([x0 + ox, z0 + oz, x1 + ox, z1 + oz, dx, dz]); p.lens.push(L); p.total += L;
    }
    p.s = 0;
  }
  // ---- steering: a driven packet runs one block at a time and turns where it is told at each junction
  leg(p, ga, gb, a, b, hx, hz) { // straight run in grid units from (ga, gb) to junction (a, b), heading (hx, hz)
    const ox = -hz * 0.65, oz = hx * 0.65;
    const x0 = sl(ga) + ox, z0 = sl(gb) + oz, x1 = sl(a) + ox, z1 = sl(b) + oz;
    const L = Math.max(1e-3, Math.hypot(x1 - x0, z1 - z0));
    p.pts = [[x0, z0, x1, z1, hx, hz]]; p.lens = [L]; p.total = L; p.s = 0;
    p.to = [a, b]; p.head = [hx, hz];
  }
  drive(p) { // take the wheel: cut the current route at the next junction ahead
    if (p.manual) return;
    let acc = 0, i = 0;
    while (i < p.pts.length - 1 && p.s > acc + p.lens[i]) acc += p.lens[i++];
    const q = p.pts[i], f = Math.min(1, Math.max(0, (p.s - acc) / p.lens[i]));
    const hx = Math.round(q[4]), hz = Math.round(q[5]);
    const gx = (q[0] + hz * 0.65 + (q[2] - q[0]) * f + HALF) / PITCH; // undo the lane offset
    const gz = (q[1] - hx * 0.65 + (q[3] - q[1]) * f + HALF) / PITCH;
    const ahead = (g, h) => Math.min(N, Math.max(0, h > 0 ? Math.ceil(g + 0.1) : h < 0 ? Math.floor(g - 0.1) : Math.round(g)));
    p.manual = true; p.want = null; p.base = p.speed; p.speed = DRIVE;
    p.from = [Math.round(gx), Math.round(gz)];
    this.leg(p, gx, gz, ahead(gx, hx), ahead(gz, hz), hx, hz);
  }
  release(p) { // hand it back to the router: it finishes this block, then picks a random route again
    p.hold = false;
    if (!p.manual) return;
    p.manual = false; p.want = null; p.speed = p.base;
  }
  turn(p, a, b) { // at junction (a, b): the wanted way if the grid allows it, else straight, right, left, back
    const [hx, hz] = p.head, w = p.want; p.want = null;
    for (const o of [w, [hx, hz], [-hz, hx], [hz, -hx], [-hx, -hz]]) {
      if (!o) continue;
      const na = a + o[0], nb = b + o[1];
      if (na < 0 || na > N || nb < 0 || nb > N) continue;
      p.from = [a, b]; this.leg(p, a, b, na, nb, o[0], o[1]); return;
    }
  }
  sample(p, s, out) {
    let acc = 0;
    for (let i = 0; i < p.pts.length; i++) {
      const L = p.lens[i];
      if (s <= acc + L || i === p.pts.length - 1) {
        const f = Math.min(1, Math.max(0, (s - acc) / L)), q = p.pts[i];
        out.set(q[0] + (q[2] - q[0]) * f, 0.4, q[1] + (q[3] - q[1]) * f);
        p.dir.set(q[4], 0, q[5]);
        return out;
      }
      acc += L;
    }
    return out;
  }
  update(dt, alpha) {
    const T = this.T, SP = 0.75;
    for (const p of this.list) {
      const step = p.hold ? 0 : p.speed * dt; // a paused packet waits where it is
      p.s += step;
      if (p.s >= p.total) {
        const [c, d] = p.to; const over = p.s - p.total;
        if (p.manual) { this.turn(p, c, d); p.s = over; if (this.onJunction) this.onJunction(p, c, d); }
        else { this.delivered++; this.route(p, c, d); p.s = over; }
      }
      this.sample(p, p.s, p.pos);
      p.acc += step;
      while (p.acc >= SP) { p.acc -= SP; p.hist.pop(); p.hist.unshift(p.pos.clone()); }
      const base = p.id * T * 6;
      let prev = p.pos;
      for (let k = 0; k < T; k++) {
        const nx = p.hist[k];
        const o = base + k * 6;
        this.lp[o] = prev.x; this.lp[o + 1] = prev.y; this.lp[o + 2] = prev.z;
        this.lp[o + 3] = nx.x; this.lp[o + 4] = nx.y; this.lp[o + 5] = nx.z;
        const i0 = Math.pow(1 - k / T, 1.6) * alpha, i1 = Math.pow(1 - (k + 1) / T, 1.6) * alpha;
        this.lc[o] = p.col.r * i0; this.lc[o + 1] = p.col.g * i0; this.lc[o + 2] = p.col.b * i0;
        this.lc[o + 3] = p.col.r * i1; this.lc[o + 4] = p.col.g * i1; this.lc[o + 5] = p.col.b * i1;
        prev = nx;
      }
      const h = p.id * 3;
      this.hp[h] = p.pos.x; this.hp[h + 1] = p.pos.y + 0.05; this.hp[h + 2] = p.pos.z;
      this.hc[h] = Math.min(1, p.col.r * 1.25) * alpha; this.hc[h + 1] = Math.min(1, p.col.g * 1.25) * alpha; this.hc[h + 2] = Math.min(1, p.col.b * 1.25) * alpha;
      _M.compose(_P.set(p.pos.x, 0.07, p.pos.z), _Q.identity(), _S.set(3.4 * alpha + 0.001, 1, 3.4 * alpha + 0.001));
      this.glow.setMatrixAt(p.id, _M);
    }
    this.lines.geometry.attributes.position.needsUpdate = true;
    this.lines.geometry.attributes.color.needsUpdate = true;
    this.heads.geometry.attributes.position.needsUpdate = true;
    this.heads.geometry.attributes.color.needsUpdate = true;
    this.glow.instanceMatrix.needsUpdate = true;
  }
}

// Particles that arc between endpoints (KV handoffs, chat messages).
class ArcFlow {
  constructor(scene, { count, pick, speed = [0.35, 0.6], lift = 8, colA, colB, size = 3, streak = 0.08, R }) {
    Object.assign(this, { count, pick, speed, lift, streak, R, arrivals: 0 });
    this.colA = new THREE.Color(colA); this.colB = new THREE.Color(colB);
    this.items = [];
    this.SEG = 6;
    this.lp = new Float32Array(count * 6 * this.SEG); this.lc = new Float32Array(count * 6 * this.SEG);
    this.hp = new Float32Array(count * 3); this.hc = new Float32Array(count * 3);
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(this.lp, 3).setUsage(THREE.DynamicDrawUsage));
    lg.setAttribute('color', new THREE.BufferAttribute(this.lc, 3).setUsage(THREE.DynamicDrawUsage));
    this.lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    const hg = new THREE.BufferGeometry();
    hg.setAttribute('position', new THREE.BufferAttribute(this.hp, 3).setUsage(THREE.DynamicDrawUsage));
    hg.setAttribute('color', new THREE.BufferAttribute(this.hc, 3).setUsage(THREE.DynamicDrawUsage));
    hg.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(count).fill(size), 1));
    hg.setAttribute('aPhase', new THREE.BufferAttribute(new Float32Array(count).fill(-1), 1));
    this.heads = new THREE.Points(hg, pointMaterial());
    this.lines.frustumCulled = this.heads.frustumCulled = false;
    for (let i = 0; i < count; i++) { const it = { t: R() }; this.reset(it); it.t = R(); this.items.push(it); }
    scene.add(this.lines, this.heads);
  }
  reset(it) {
    const [a, b, flip] = this.pick();
    it.a = a; it.b = b; it.flip = !!flip; it.t = 0; it.v = this.speed[0] + this.R() * (this.speed[1] - this.speed[0]);
    it.c = new V3().addVectors(a, b).multiplyScalar(0.5); it.c.y = Math.max(a.y, b.y) + this.lift * (0.7 + this.R() * 0.6);
  }
  at(it, t, out) {
    const u = 1 - t;
    return out.set(u * u * it.a.x + 2 * u * t * it.c.x + t * t * it.b.x, u * u * it.a.y + 2 * u * t * it.c.y + t * t * it.b.y, u * u * it.a.z + 2 * u * t * it.c.z + t * t * it.b.z);
  }
  update(dt, alpha) {
    const A = new V3(), B = new V3(), c = new THREE.Color();
    this.items.forEach((it, i) => {
      it.t += it.v * dt;
      if (it.t >= 1) { this.arrivals++; this.reset(it); }
      const k = it.flip ? 1 - it.t : it.t;
      c.copy(this.colA).lerp(this.colB, k).multiplyScalar(alpha * Math.min(1, it.t * 6, (1 - it.t) * 10));
      const SEG = this.SEG;
      for (let q = 0; q < SEG; q++) {
        const t0 = Math.max(0, it.t - (this.streak * q) / SEG), t1 = Math.max(0, it.t - (this.streak * (q + 1)) / SEG);
        this.at(it, t0, A); this.at(it, t1, B);
        const f0 = Math.pow(1 - q / SEG, 1.5), f1 = Math.pow(1 - (q + 1) / SEG, 1.5);
        const o = (i * SEG + q) * 6;
        this.lp.set([A.x, A.y, A.z, B.x, B.y, B.z], o);
        this.lc.set([c.r * f0, c.g * f0, c.b * f0, c.r * f1, c.g * f1, c.b * f1], o);
      }
      this.at(it, it.t, A);
      this.hp.set([A.x, A.y, A.z], i * 3);
      this.hc.set([c.r, c.g, c.b], i * 3);
    });
    for (const o of [this.lines, this.heads]) { o.geometry.attributes.position.needsUpdate = true; o.geometry.attributes.color.needsUpdate = true; }
  }
}

// Two light cycles racing on a grid, leaving walls (nod to the RISC-V Tron project).
class LightCycles {
  constructor(scene, cx, cz, half, R) {
    this.R = R; this.cx = cx; this.cz = cz; this.G = Math.floor((half * 2) / 0.5); this.cell = 0.5; this.half = half;
    this.cap = 240;
    this.group = new THREE.Group(); scene.add(this.group);
    this.mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    this.cycles = [new THREE.Color(1.0, 0.6, 0.22), new THREE.Color(0.32, 0.95, 0.86)].map((col) => {
      const pos = new Float32Array(this.cap * 18), clr = new Float32Array(this.cap * 18);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('color', new THREE.BufferAttribute(clr, 3).setUsage(THREE.DynamicDrawUsage));
      const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; this.group.add(m);
      const bike = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.3, 0.26), new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(1.1) }));
      this.group.add(bike);
      return { col, pos, clr, g, bike, corners: [], ix: 0, iz: 0, dir: 0, prog: 0, alive: true };
    });
    this.reset();
  }
  wx(ix) { return this.cx - this.half + this.cell * (ix + 0.5); }
  wz(iz) { return this.cz - this.half + this.cell * (iz + 0.5); }
  reset() {
    this.occ = new Uint8Array(this.G * this.G); this.fade = 1; this.crash = 0;
    const G = this.G, mid = Math.floor(G / 2);
    const starts = [[2, mid - 1, 0], [G - 3, mid, 2]];
    this.cycles.forEach((c, k) => {
      [c.ix, c.iz, c.dir] = starts[k]; c.prog = 0; c.corners = [[this.wx(c.ix), this.wz(c.iz)]]; c.alive = true;
      this.occ[c.iz * G + c.ix] = 1;
    });
  }
  free(ix, iz) { return ix >= 0 && iz >= 0 && ix < this.G && iz < this.G && !this.occ[iz * this.G + ix]; }
  update(dt, alpha) {
    const D = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    if (this.crash > 0) { this.crash -= dt; this.fade = Math.max(0, this.crash / 1.2); if (this.crash <= 0) this.reset(); }
    else {
      for (const c of this.cycles) {
        c.prog += dt * 7;
        while (c.prog >= 1 && this.crash <= 0) {
          c.prog -= 1;
          c.ix += D[c.dir][0]; c.iz += D[c.dir][1];
          this.occ[c.iz * this.G + c.ix] = 1;
          const opts = [c.dir, (c.dir + 1) % 4, (c.dir + 3) % 4].filter((d) => this.free(c.ix + D[d][0], c.iz + D[d][1]));
          if (!opts.length) { this.crash = 1.2; break; }
          let nd = opts[0] === c.dir && this.R() < 0.8 ? c.dir : opts[Math.floor(this.R() * opts.length)];
          // look one step further to avoid trivial dead ends
          if (opts.length > 1) {
            const room = (d) => { let n = 0; for (let s = 1; s < 5; s++) { if (this.free(c.ix + D[d][0] * s, c.iz + D[d][1] * s)) n++; else break; } return n; };
            if (room(nd) < 2) nd = opts.reduce((best, d) => (room(d) > room(best) ? d : best), nd);
          }
          if (nd !== c.dir) { c.corners.push([this.wx(c.ix), this.wz(c.iz)]); c.dir = nd; }
        }
      }
    }
    for (const c of this.cycles) {
      const hx = this.wx(c.ix) + D[c.dir][0] * this.cell * (this.crash > 0 ? 0 : c.prog);
      const hz = this.wz(c.iz) + D[c.dir][1] * this.cell * (this.crash > 0 ? 0 : c.prog);
      const pts = [...c.corners, [hx, hz]];
      let q = 0;
      const a = alpha * this.fade;
      const y0 = 0.08, y1 = 0.55;
      for (let i = 0; i < pts.length - 1 && q < this.cap; i++, q++) {
        const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
        c.pos.set([x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y0, z0, x1, y1, z1, x0, y1, z0], q * 18);
        const lo = 0.55 * a, hi = 0.18 * a;
        for (let v = 0; v < 6; v++) {
          const top = v === 2 || v === 4 || v === 5;
          const k = top ? hi : lo;
          c.clr.set([c.col.r * k, c.col.g * k, c.col.b * k], q * 18 + v * 3);
        }
      }
      c.g.setDrawRange(0, q * 6);
      c.g.attributes.position.needsUpdate = true; c.g.attributes.color.needsUpdate = true;
      c.bike.position.set(hx, 0.2, hz);
      c.bike.rotation.y = -Math.atan2(D[c.dir][1], D[c.dir][0]);
      c.bike.visible = this.fade > 0.3 && alpha > 0.1;
    }
  }
}

// ---------------------------------------------------------------- the world
// clock face stopped at 2:00
function clockTex() {
  const t = canvasTex(32, 32, (g) => {
    g.clearRect(0, 0, 32, 32); g.fillStyle = '#f3dca8'; g.beginPath(); g.arc(16, 16, 15, 0, 7); g.fill();
    g.fillStyle = '#5a3a1a'; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.fillRect(16 + Math.cos(a) * 12 - 1, 16 + Math.sin(a) * 12 - 1, 2, 2); }
    g.strokeStyle = '#2a1a0a'; g.lineWidth = 2; g.beginPath(); g.moveTo(16, 16); g.lineTo(16, 5); g.stroke();
    g.beginPath(); g.moveTo(16, 16); g.lineTo(16 + 7 * Math.cos(-Math.PI / 6), 16 + 7 * Math.sin(-Math.PI / 6)); g.stroke();
  });
  t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return t;
}

export function buildCity(scene) {
  const R = rng(20261216);
  const updaters = [];
  const sublabels = {};
  const litMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const lit = new Builder(), glo = new Builder(), lines = new LineBuilder();
  const lights = { p: [], c: [], s: [], ph: [] };
  const addLight = (x, y, z, color, size = 2, phase = -1) => { const c = new THREE.Color(color); lights.p.push(x, y, z); lights.c.push(c.r, c.g, c.b); lights.s.push(size); lights.ph.push(phase); };
  const pools = []; // [x, y, z, radius, r, g, b]
  const addPool = (x, z, r, col = [1, 0.62, 0.28], y = 0.05) => pools.push([x, y, z, r, ...col]);

  // ---- lights
  scene.add(new THREE.HemisphereLight(0x6a7cc8, 0x2a1e26, 2.4));
  const moonL = new THREE.DirectionalLight(0xa6b8ff, 2.0); moonL.position.copy(U.uMoonDir.value).multiplyScalar(100); scene.add(moonL);
  scene.add(new THREE.AmbientLight(0x262a50, 1.2));

  // ---- sky, stars, moon
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: GL_COMMON + /* glsl */`
      varying vec3 vP;
      void main(){
        float y = vP.y;
        vec3 zen = vec3(0.018, 0.022, 0.055), mid = vec3(0.05, 0.058, 0.13), warm = vec3(0.30, 0.17, 0.16);
        vec3 c = mix(uFogColor, mid, smoothstep(0.0, 0.2, y));
        c = mix(c, zen, smoothstep(0.2, 0.75, y));
        c += warm * (1.0 - smoothstep(0.0, 0.16, abs(y))) * 0.7 * (0.55 + 0.45 * max(0.0, -vP.z));
        float m = max(dot(vP, normalize(vec3(-0.12, 0.125, -1.0))), 0.0);
        c += vec3(0.12, 0.14, 0.26) * pow(m, 12.0);
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
  {
    const n = 520, p = [], c = [], s = [], ph = [];
    const SR = rng(7);
    for (let i = 0; i < n; i++) {
      const u = SR() * Math.PI * 2, y = 0.06 + Math.pow(SR(), 0.8) * 0.94, r = Math.sqrt(1 - y * y);
      p.push(Math.cos(u) * r * 1300, y * 1300, Math.sin(u) * r * 1300);
      const b = 0.35 + SR() * 0.6, warm = SR() < 0.2;
      c.push(b * (warm ? 1 : 0.8), b * (warm ? 0.85 : 0.88), b); s.push(SR() < 0.12 ? 2 : 1); ph.push(-1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.setAttribute('aSize', new THREE.Float32BufferAttribute(s, 1)); g.setAttribute('aPhase', new THREE.Float32BufferAttribute(ph, 1));
    const starMat = new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uTime; uniform float uPx; attribute float aSize; attribute vec3 color; varying vec3 vC; void main(){ vC = color * (0.75 + 0.25 * sin(uTime * 1.3 + position.x * 0.07)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uPx; }`,
      fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); }`,
    });
    const stars = new THREE.Points(g, starMat); stars.frustumCulled = false; sky.add(stars);
    const moonTex = canvasTex(64, 64, (g2) => {
      const gr = g2.createRadialGradient(32, 32, 4, 32, 32, 32);
      gr.addColorStop(0, 'rgba(190,200,255,0.5)'); gr.addColorStop(0.35, 'rgba(120,130,200,0.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
      g2.fillStyle = '#e8e4d0'; g2.beginPath(); g2.arc(32, 32, 9, 0, Math.PI * 2); g2.fill();
      g2.fillStyle = '#c9c4b0'; [[29, 29, 2], [35, 34, 2.5], [33, 27, 1.2]].forEach(([x, y, r]) => { g2.beginPath(); g2.arc(x, y, r, 0, 7); g2.fill(); });
    });
    moonTex.magFilter = THREE.NearestFilter; moonTex.minFilter = THREE.NearestFilter; moonTex.generateMipmaps = false;
    const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
    moon.position.copy(MOON_SKY).multiplyScalar(1250); moon.scale.set(230, 230, 1); sky.add(moon);
  }

  // ---- sea (the package substrate)
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `varying vec3 vWP; varying float vDepth; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWP = wp.xyz; vec4 mv = viewMatrix * wp; vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: GL_COMMON + /* glsl */`
      varying vec3 vWP; varying float vDepth;
      void main(){
        vec3 base = vec3(0.028, 0.042, 0.08);
        vec2 g = vWP.xz / vec2(1.3, 0.55);
        vec2 c = floor(g); float r = h21(c);
        float tw = smoothstep(0.7, 1.0, sin(uTime * (0.5 + r) + r * 40.0) * 0.5 + 0.5);
        vec2 f = fract(g) - 0.5;
        float dash = step(abs(f.y), 0.18) * step(abs(f.x), 0.3) * step(0.55, r);
        vec3 V = normalize(vWP - cameraPosition);
        vec3 Rf = reflect(V, vec3(0.0, 1.0, 0.0));
        float spec = pow(max(dot(Rf, uMoonDir), 0.0), 14.0);
        float de = max(abs(vWP.x), abs(vWP.z)) - 63.5;
        float warm = 1.0 - smoothstep(0.0, 30.0, de);
        vec3 col = base + vec3(0.03, 0.04, 0.08) * spec;
        col += dash * tw * (vec3(0.5, 0.6, 0.9) * spec * 0.9 + vec3(0.6, 0.34, 0.12) * warm * 0.35 + vec3(0.03, 0.05, 0.08) * step(0.85, r));
        col = mix(col, uFogColor, fogF(vDepth));
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  sea.position.y = -0.9; scene.add(sea);

  // ---- die substrate + ground texture (tiles, streets, routers)
  lit.box(0, -0.95, 0, WALL * 2, 0.95, WALL * 2, 0x10142a);
  const S = 4, GW = (WALL * 2) * S;
  const X = (v) => (v + WALL) * S;
  const groundTex = canvasTex(GW, GW, (g) => {
    g.fillStyle = '#0c1123'; g.fillRect(0, 0, GW, GW);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const x0 = X(tc(i) - 4.5), z0 = X(tc(j) - 4.5);
      g.fillStyle = '#1b2240'; g.fillRect(x0 - 2, z0 - 2, 9 * S + 4, 9 * S + 4); // sidewalk
      g.fillStyle = '#151b34'; g.fillRect(x0, z0, 9 * S, 9 * S);
    }
    // lane dashes
    g.fillStyle = '#4a3820';
    for (let k = 0; k <= N; k++) for (let t = -HALF + 2.5; t < HALF - 2; t += 2.2) {
      if (Math.abs(((t + HALF) % PITCH) - 0) < 2.4 || Math.abs(((t + HALF) % PITCH) - PITCH) < 2.4) continue;
      g.fillRect(X(sl(k)) - 0.5, X(t), 1, 4); g.fillRect(X(t), X(sl(k)) - 0.5, 4, 1);
    }
    // routers at every intersection
    for (let a = 0; a <= N; a++) for (let b = 0; b <= N; b++) {
      const x = X(sl(a)), z = X(sl(b));
      g.fillStyle = '#0f2d36'; g.fillRect(x - 6, z - 6, 12, 12);
      g.fillStyle = '#1d5c62'; g.fillRect(x - 6, z - 6, 12, 1); g.fillRect(x - 6, z + 5, 12, 1); g.fillRect(x - 6, z - 6, 1, 12); g.fillRect(x + 5, z - 6, 1, 12);
      g.fillStyle = '#3fa7a3'; g.fillRect(x - 1, z - 1, 2, 2);
    }
    // router plaza (work 4,4)
    { const x = X(tc(4)), z = X(tc(4)); g.fillStyle = '#122a33'; g.fillRect(x - 16, z - 16, 32, 32); g.strokeStyle = '#2b6b6e'; g.lineWidth = 1; for (let r = 4; r <= 15; r += 4) g.strokeRect(x - r + 0.5, z - r + 0.5, r * 2 - 1, r * 2 - 1); }
    // tron arena floor (projects 0,2)
    { const x = X(tc(0)), z = X(tc(2)); g.fillStyle = '#071019'; g.fillRect(x - 16, z - 16, 32, 32); g.fillStyle = '#16404a'; for (let k = -16; k <= 16; k += 4) { g.fillRect(x + k, z - 16, 1, 32); g.fillRect(x - 16, z + k, 32, 1); } }
    // basketball court (about 0,8)
    { const x = X(tc(0)), z = X(tc(8)); g.fillStyle = '#4a2a1c'; g.fillRect(x - 17, z - 11, 34, 22); g.strokeStyle = '#c9a77a'; g.strokeRect(x - 16.5, z - 10.5, 33, 21); g.beginPath(); g.moveTo(x + 0.5, z - 10.5); g.lineTo(x + 0.5, z + 10.5); g.stroke(); g.beginPath(); g.arc(x + 0.5, z + 0.5, 3, 0, 7); g.stroke(); g.strokeRect(x - 16.5, z - 3.5, 6, 7); g.strokeRect(x + 10.5, z - 3.5, 6, 7); }
    // construction dirt (work 6,6)
    { const x = X(tc(6)), z = X(tc(6)); g.fillStyle = '#2a2120'; g.fillRect(x - 17, z - 17, 34, 34); g.fillStyle = '#3a2c22'; for (let k = 0; k < 40; k++) g.fillRect(x - 17 + ((k * 37) % 34), z - 17 + ((k * 53) % 34), 2, 1); }
    // harbour quay
    { g.fillStyle = '#1a1f33'; g.fillRect(X(sl(7)), X(tc(9) - 4.5), X(sl(10)) - X(sl(7)), 9 * S); }
    // campus quad (edu 8,2)
    { const x = X(tc(8)), z = X(tc(2)); g.fillStyle = '#142622'; g.fillRect(x - 16, z - 6, 32, 20); }
  });
  groundTex.anisotropy = 4;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(WALL * 2, WALL * 2).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: groundTex }));
  ground.position.y = 0.0; scene.add(ground);

  // ---- I/O ring: city wall with bond pads, corner towers and bond wires out to the package
  const wallCol = 0x1f2540, padCol = 0x3a3350;
  for (const s of [-1, 1]) {
    lit.box(0, 0, s * (WALL - 1.1), WALL * 2, 2.2, 2.2, wallCol);
    lit.box(s * (WALL - 1.1), 0, 0, 2.2, 2.2, WALL * 2, wallCol);
  }
  for (let t = -WALL + 2; t <= WALL - 2; t += 3) {
    for (const s of [-1, 1]) {
      lit.box(t, 2.2, s * (WALL - 1.1), 1.4, 0.55, 2.2, padCol);
      lit.box(s * (WALL - 1.1), 2.2, t, 2.2, 0.55, 1.4, padCol);
      if (Math.round(t / 3) % 2 === 0) { addLight(t, 2.95, s * (WALL - 1.1), 0xffb060, 2); addLight(s * (WALL - 1.1), 2.95, t, 0xffb060, 2); }
    }
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    lit.box(sx * (WALL - 2), 0, sz * (WALL - 2), 5.5, 5, 5.5, 0x262c4a);
    lit.box(sx * (WALL - 2), 5, sz * (WALL - 2), 4, 1.2, 4, 0x2e3556);
    addLight(sx * (WALL - 2), 6.6, sz * (WALL - 2), 0xff4a3a, 3, R());
  }
  {
    const gold = 0x4e3a20, wires = new LineBuilder();
    const side = (fn) => { for (let t = -56; t <= 56; t += 7) fn(t); };
    const wire = (a, b) => {
      const pts = []; for (let k = 0; k <= 8; k++) { const f = k / 8; pts.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + Math.sin(f * Math.PI) * 7, a[2] + (b[2] - a[2]) * f]); }
      wires.poly(pts, gold);
      lit.box(b[0], -0.9, b[2], 1.6, 1.0, 1.6, 0x2a2438);
    };
    side((t) => { wire([t, 2.6, -WALL], [t * 1.28, -0.1, -WALL - 24]); });
    side((t) => { wire([-WALL, 2.6, t], [-WALL - 24, -0.1, t * 1.28]); });
    side((t) => { if (t < 16) wire([t, 2.6, WALL], [t * 1.28, -0.1, WALL + 24]); });
    side((t) => { if (t < 16) wire([WALL, 2.6, t], [WALL + 24, -0.1, t * 1.28]); });
    scene.add(wires.mesh(new THREE.LineBasicMaterial({ vertexColors: true, fog: true })));
  }

  // ---- buildings (one instanced draw call)
  const B = [];
  const addB = (x, z, w, d, h, dist, tint = 0, dens = 0.5, y = 0, ry = 0) => { B.push({ x, z, w, d, h, dist, tint, dens, y, ry, seed: R() * 100 }); return B[B.length - 1]; };
  const roofStuff = (b) => {
    if (b.h < 3.5 || b.ry) return;
    const n = R() < 0.65 ? 1 + Math.floor(R() * 2) : 0;
    for (let k = 0; k < n; k++) {
      const w = 0.7 + R() * 0.7, d = 0.7 + R() * 0.7;
      addB(b.x + (R() - 0.5) * (b.w - w - 0.6), b.z + (R() - 0.5) * (b.d - d - 0.6), w, d, 0.4 + R() * 0.6, b.dist, b.tint, 0, b.y + b.h);
    }
    if (b.h > 13 && R() < 0.7) {
      const top = b.y + b.h + 2.5 + R() * 3;
      lines.seg([b.x, b.y + b.h, b.z], [b.x, top, b.z], 0x3a4060);
      addLight(b.x, top, b.z, 0xff4030, 2, R());
    }
  };
  const filler = (i, j, hScale = 1) => {
    const cx = tc(i), cz = tc(j), dist = districtAt(i, j);
    const cf = 1 - Math.min(1, Math.hypot(cx, cz) / 85);
    const hmax = (4.5 + 11 * cf) * hScale;
    const p = R();
    if (p < 0.33) {
      const pw = 6.6 + R() * 1.4, pd = 6.6 + R() * 1.4, ph = 1.6 + R() * 1.2;
      roofStuff(addB(cx, cz, pw, pd, ph, dist, 0, 0.55));
      const t = addB(cx + (R() - 0.5) * 1.5, cz + (R() - 0.5) * 1.5, 3.2 + R() * 1.6, 3.2 + R() * 1.6, hmax * (0.75 + R() * 0.55), dist, 0, 0.5 + R() * 0.25, ph);
      roofStuff(t);
    } else if (p < 0.72) {
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        if (R() < 0.12) continue;
        const w = 3.2 + R() * 0.8, d = 3.2 + R() * 0.8;
        roofStuff(addB(cx + sx * 2.25, cz + sz * 2.25, w, d, 1.8 + R() * hmax * 0.85, dist, 0, 0.35 + R() * 0.4));
      }
    } else {
      const alongX = R() < 0.5;
      const h1 = 2.5 + R() * hmax * 0.5;
      roofStuff(alongX ? addB(cx, cz - 2.3, 8.2, 3.6, h1, dist, 0, 0.5) : addB(cx - 2.3, cz, 3.6, 8.2, h1, dist, 0, 0.5));
      for (const s of [-1, 1]) {
        const h = 2 + R() * hmax * 0.9;
        roofStuff(alongX ? addB(cx + s * 2.2, cz + 2.3, 3.5, 3.5, h, dist, 0, 0.45) : addB(cx + 2.3, cz + s * 2.2, 3.5, 3.5, h, dist, 0, 0.45));
      }
    }
  };
  const special = new Set();
  const mark = (...ts) => ts.forEach(([i, j]) => special.add(i + ',' + j));

  // ======== WORK: the inference district
  const D_WORK = 1, prefillTops = [], decodeTops = [];
  mark([3, 4], [3, 5], [4, 4], [4, 5], [5, 4], [6, 4], [5, 5], [6, 5], [3, 6], [4, 6], [6, 6]);
  for (const j of [4, 5]) for (const [dx, dz] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) {
    const h = 17 + R() * 5, x = tc(3) + dx, z = tc(j) + dz;
    addB(x, z, 3.5, 3.5, h, D_WORK, 1, 0.9);
    addB(x, z, 2.3, 2.3, 1.2, D_WORK, 1, 0, h);
    prefillTops.push(new V3(x, h + 1.4, z));
    addLight(x + 1.2, h + 1.25, z + 1.2, 0xffa040, 2);
  }
  for (const i of [5, 6]) for (const j of [4, 5]) for (const [dx, dz] of [[-2.7, -2.7], [2.7, -2.7], [-2.7, 2.7], [2.7, 2.7], [0, 0]]) {
    const h = 5.5 + R() * 3.2, x = tc(i) + dx, z = tc(j) + dz;
    addB(x, z, 2.4, 2.4, h, D_WORK, 2, 0.8);
    decodeTops.push(new V3(x, h + 0.2, z));
  }
  { // router plaza with a beacon tower
    const x = tc(4), z = tc(4);
    lit.cyl(x, 0, z, 1.9, 2.3, 2.6, 8, 0x1e2440);
    glo.cyl(x, 2.6, z, 2.0, 2.0, 0.35, 8, 0x2fb5ac);
    lit.cyl(x, 2.95, z, 0.6, 1.2, 7, 6, 0x252b4a);
    glo.cyl(x, 9.9, z, 0.55, 0.55, 0.5, 6, 0x6fe0d6);
    addLight(x, 11.2, z, 0x6fe0d6, 3, 0.2);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { addB(x + sx * 3.6, z + sz * 3.6, 1.4, 1.4, 1.3, D_WORK, 2, 0.6); }
    addPool(x, z, 7, [0.2, 0.7, 0.66]);
  }
  { // global KV store: a memory warehouse (prefix caching)
    const x = tc(4), z = tc(5);
    roofStuff(addB(x, z - 0.8, 7.6, 5.4, 3.6, D_WORK, 3, 0.35));
    addB(x - 2.4, z + 3.1, 2.6, 1.8, 2.2, D_WORK, 0, 0.5);
    addB(x + 2.4, z + 3.1, 2.6, 1.8, 1.6, D_WORK, 0, 0.5);
  }
  { // tt-mlir works: a refinery that lowers code stage by stage
    const x = tc(3), z = tc(6);
    for (const [dx, dz] of [[-2.4, -2.2], [2.2, -2.4], [-2.2, 2.4], [2.4, 2.2]]) {
      lit.cyl(x + dx, 0, z + dz, 1.5, 1.5, 4.2, 8, 0x2b3150);
      lit.cyl(x + dx, 4.2, z + dz, 0.4, 1.5, 0.8, 8, 0x343a5c);
      addLight(x + dx + 1.0, 3.6, z + dz + 1.0, 0xffb060, 2);
    }
    lit.box(x, 2.6, z, 5.2, 0.35, 0.35, 0x40466a); lit.box(x, 3.1, z, 0.35, 0.35, 5.2, 0x40466a);
    lit.box(x + 3, 3.1, z, 6.0, 0.35, 0.35, 0x40466a);
    const sx = tc(4) - 3.2;
    [8.5, 6.4, 4.4, 2.6].forEach((h, k) => addB(sx + k * 2.05, z, 2.05, 5.2 - k * 0.5, h, D_WORK, 0, 0.75));
    addB(tc(4) + 3.2, z + 2.5, 2.2, 2.2, 1.6, D_WORK, 0, 0.6);
  }
  const crane = new THREE.Group();
  { // Amazon site: under construction (incoming)
    const x = tc(6), z = tc(6);
    addB(x - 0.8, z - 0.5, 6, 6, 3.2, D_WORK, 6, 0);
    const sc = new LineBuilder();
    const x0 = x - 3.8, x1 = x + 2.2, z0 = z - 3.5, z1 = z + 2.5;
    for (let y = 3.2; y <= 11.2; y += 2) sc.poly([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], 0x8a6a40, true);
    for (const [a, b] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) sc.seg([a, 3.2, b], [a, 11.2, b], 0x8a6a40);
    for (let k = 0; k < 4; k++) sc.seg([x0 + k * 2, 3.2, z1], [x0 + k * 2 + 2, 5.2, z1], 0x5a4a38);
    scene.add(sc.mesh(new THREE.LineBasicMaterial({ vertexColors: true })));
    for (const [a, b, w, d] of [[x, z - 4.3, 8.6, 0.15], [x, z + 4.3, 8.6, 0.15], [x - 4.3, z, 0.15, 8.6], [x + 4.3, z, 0.15, 8.6]]) lit.box(a, 0, b, w, 0.7, d, 0x6a4a22);
    const cx = x + 3.4, cz = z + 3.4, H = 17;
    lit.box(cx, 0, cz, 0.8, H, 0.8, 0x8a6a2a);
    lit.box(cx, 0, cz, 1.8, 0.6, 1.8, 0x3a3a40);
    const jb = new Builder();
    jb.box(-2.5, 0, 0, 15, 0.45, 0.55, 0xb08030);
    jb.box(-9, -0.6, 0, 2.6, 1.3, 1.1, 0x4a4a52);
    jb.box(0, 0.5, 0, 1.4, 1.2, 1.2, 0x9a7a3a);
    const jm = jb.mesh(litMat); crane.add(jm);
    const cable = new LineBuilder(); cable.seg([4, 0, 0], [4, -9, 0], 0x707080);
    crane.add(cable.mesh(new THREE.LineBasicMaterial({ vertexColors: true })));
    const load = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.7, 0.7), litMat.clone()); load.material.vertexColors = false; load.material.color.set(0x7a3a2a);
    load.position.set(4, -9.3, 0); crane.add(load);
    const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), new THREE.MeshBasicMaterial({ color: 0xff3a2a })); tipL.position.set(4.9, 0.4, 0); crane.add(tipL);
    crane.position.set(cx, H, cz); scene.add(crane);
    addLight(cx, H + 1.6, cz, 0xff3a2a, 3, 0.5);
    addPool(x - 1, z, 5.5, [1, 0.7, 0.35]);
    updaters.push((t) => { crane.rotation.y = 2.4 + Math.sin(t * 0.12) * 0.7; tipL.visible = Math.sin(t * 3) > 0; });
    sublabels.work = [
      { t: 'Prefill <em>×8</em>', s: 'compute-bound towers', p: [tc(3), 24, tc(4) + 6] },
      { t: 'Decode <em>×20</em>', s: 'memory-bound blocks', p: [tc(5) + 6, 11, tc(4) + 6] },
      { t: 'Router plaza', s: 'request routing', p: [tc(4), 13, tc(4)] },
      { t: 'Global KV store', s: 'prefix-cache snapshots', p: [tc(4), 6, tc(5)] },
      { t: 'tt-mlir works', s: 'PyTorch/JAX → silicon', p: [tc(3) + 3, 11, tc(6)] },
      { t: 'Amazon <em>· Incoming</em>', s: 'AI Agent Labs, coming soon', p: [cx, H + 3, cz], card: 'card-amzn' },
    ];
  }

  // ======== PROJECTS: three landmarks
  const D_PROJ = 2;
  mark([1, 1], [2, 0], [0, 2]);
  const chatTop = new V3(tc(1), 31, tc(1));
  const rings = [];
  { // chat server: a radio tower that pulses with open sockets
    const x = tc(1), z = tc(1);
    addB(x, z, 5.5, 5.5, 2.2, D_PROJ, 0, 0.7);
    lit.cone(x, 2.2, z, 2.1, 29, 4, 0x2a3050, Math.PI / 4);
    const lb = new LineBuilder();
    const leg = (y) => 2.1 * (1 - (y - 2.2) / 29) + 0.15;
    for (let y = 2.2; y < 28; y += 2.6) {
      const r0 = leg(y), r1 = leg(y + 2.6);
      const c0 = [[-r0, -r0], [r0, -r0], [r0, r0], [-r0, r0]], c1 = [[-r1, -r1], [r1, -r1], [r1, r1], [-r1, r1]];
      for (let k = 0; k < 4; k++) {
        const a = c0[k], b = c1[(k + 1) % 4], a2 = c0[(k + 1) % 4], b2 = c1[k];
        lb.seg([x + a[0], y, z + a[1]], [x + b[0], y + 2.6, z + b[1]], 0x6a7aa8);
        lb.seg([x + a2[0], y, z + a2[1]], [x + b2[0], y + 2.6, z + b2[1]], 0x6a7aa8);
        lb.seg([x + a[0], y, z + a[1]], [x + b2[0], y + 2.6, z + b2[1]], 0x8a9ac8);
      }
    }
    lb.seg([x, 31, z], [x, 37, z], 0x8a9ac8);
    scene.add(lb.mesh(new THREE.LineBasicMaterial({ vertexColors: true })));
    lit.box(x, 12, z, 2.6, 0.4, 2.6, 0x3a4266); lit.box(x, 22, z, 1.9, 0.4, 1.9, 0x3a4266);
    glo.box(x, 29.4, z, 1.1, 1.6, 1.1, 0x5fd6cc);
    addLight(x, 37.4, z, 0xff3a2a, 3, 0.1);
    addLight(x + 1.3, 12.5, z + 1.3, 0xffb060, 2); addLight(x - 0.95, 22.5, z + 0.95, 0xffb060, 2);
    for (let k = 0; k < 3; k++) {
      const g = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 49 }, (_, i) => new V3(Math.cos(i / 48 * Math.PI * 2), 0, Math.sin(i / 48 * Math.PI * 2))));
      const m = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x6fe0d6, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      m.position.set(x, 30, z); scene.add(m); rings.push(m);
    }
    updaters.push((t, a) => rings.forEach((m, k) => {
      const p = (t * 0.35 + k / 3) % 1; const s = 1 + p * 16;
      m.scale.set(s, 1, s); m.position.y = 30 - p * 6; m.material.opacity = Math.pow(1 - p, 1.6) * a;
    }));
  }
  const luaStack = { mesh: null };
  { // Lua VM: a tower that pushes and pops call frames
    const x = tc(2), z = tc(0);
    addB(x, z, 7.2, 7.2, 1.4, D_PROJ, 7, 0.6);
    addB(x - 2.9, z + 2.9, 1.2, 1.2, 4, D_PROJ, 7, 0.5);
    const g = BOX.clone();
    const MAXF = 8;
    g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: MAXF }, (_, k) => [k * 7.3 + 3, 0.75, D_PROJ, 7]).flat()), 4));
    const m = new THREE.InstancedMesh(g, buildingMaterial(), MAXF); m.frustumCulled = false; scene.add(m);
    const sp = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([new V3(-1, 0, -1), new V3(1, 0, -1), new V3(1, 0, 1), new V3(-1, 0, 1)]),
      new THREE.LineBasicMaterial({ color: 0xffb867, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(sp);
    const FH = 2.4, base = 1.4;
    const slot = (k) => ({ y: base + k * FH, w: 6.4 - k * 0.45, ry: (k % 2 ? 1 : -1) * 0.08 * k });
    const ops = [1, 1, 1, -1, 1, 1, -1, 1, -1, -1, -1, 1, -1, -1];
    const st = { depth: 4, op: 0, t: 0, phase: 'hold' };
    const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
    luaStack.mesh = m;
    updaters.push((t, a, dt) => {
      st.t += dt;
      if (st.phase === 'hold' && st.t > 0.7) { st.phase = 'move'; st.t = 0; st.dir = ops[st.op]; st.op = (st.op + 1) % ops.length; if (st.dir < 0 && st.depth <= 1) st.dir = 1; if (st.dir > 0 && st.depth >= MAXF) st.dir = -1; }
      let moving = -1, u = 0;
      if (st.phase === 'move') {
        u = Math.min(1, st.t / 0.9);
        moving = st.dir > 0 ? st.depth : st.depth - 1;
        if (u >= 1) { st.depth += st.dir; st.phase = 'hold'; st.t = 0; moving = -1; }
      }
      for (let k = 0; k < MAXF; k++) {
        const s = slot(k);
        let y = s.y, sc = 1;
        if (k === moving) {
          const e = ease(u);
          if (st.dir > 0) { y = s.y + (1 - e) * 7; sc = Math.min(1, e * 1.6 + 0.2); } else { y = s.y + e * 7; sc = Math.max(0.001, 1 - e); }
        } else if (k >= st.depth) sc = 0.0001;
        _M.compose(_P.set(x, y, z), _Q.setFromEuler(_E.set(0, s.ry, 0)), _S.set(s.w * sc, (FH - 0.22) * Math.max(sc, 0.0001), s.w * sc));
        m.setMatrixAt(k, _M);
      }
      m.instanceMatrix.needsUpdate = true;
      const topK = moving >= 0 && st.dir > 0 ? moving : st.depth - 1;
      const sTop = slot(Math.max(0, topK));
      const ty = base + (topK + 1) * FH - 0.1;
      sp.position.set(x, ty + 0.35, z); sp.scale.set(sTop.w * 0.62, 1, sTop.w * 0.62); sp.rotation.y = sTop.ry;
      sp.material.opacity = (0.6 + 0.4 * Math.sin(t * 5)) * a;
    });
    addPool(x, z, 6.5, [0.45, 0.55, 1.0]);
  }
  let cycles;
  { // Tron arena: two light cycles on a RISC-V-sized grid
    const x = tc(0), z = tc(2), hw = 3.9;
    for (const [a, b, w, d] of [[x, z - hw - 0.15, hw * 2 + 0.6, 0.3], [x, z + hw + 0.15, hw * 2 + 0.6, 0.3], [x - hw - 0.15, z, 0.3, hw * 2 + 0.6], [x + hw + 0.15, z, 0.3, hw * 2 + 0.6]]) {
      lit.box(a, 0, b, w, 0.9, d, 0x232a48);
      glo.box(a, 0.9, b, w, 0.08, d, 0x1f8a86);
    }
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      lit.box(x + sx * 4.3, 0, z + sz * 4.3, 0.35, 6.5, 0.35, 0x30365a);
      glo.box(x + sx * 4.1, 6.4, z + sz * 4.1, 0.9, 0.35, 0.9, 0xffe0b0);
      addLight(x + sx * 4.1, 6.4, z + sz * 4.1, 0xfff0d0, 3);
    }
    addPool(x, z, 6, [0.5, 0.55, 0.7]);
    cycles = new LightCycles(scene, x, z, 3.75, R);
    updaters.push((t, a, dt) => cycles.update(Math.min(dt, 0.05), a));
  }
  sublabels.projects = [
    { t: 'Chat server', s: 'Rust · Axum · WebSockets', p: [tc(1), 39, tc(1)], card: 'card-chat' },
    { t: 'Lua VM', s: 'C++ · call stack', p: [tc(2), 23, tc(0)], card: 'card-lua' },
    { t: 'Tron arena', s: 'C · RISC-V · FPGA', p: [tc(0), 9, tc(2)], card: 'card-tron' },
  ];

  // ======== EDUCATION: SRAM quarter + a pocket UBC campus
  const D_EDU = 3;
  mark([7, 0], [8, 0], [9, 0], [9, 1], [8, 1], [7, 1], [8, 2], [7, 2], [9, 2], [7, 3]);
  for (const [i, j] of [[7, 0], [8, 0], [9, 0]]) for (const s of [-1, 1]) addB(tc(i), tc(j) + s * 2.2, 8.2, 3.5, 2.9, D_EDU, 3, 0.25);
  const faceEdu = (x, z) => Math.atan2(15 - x, 3 - z); // turn toward the education camera
  const stone = 0x9a8f7a, stoneD = 0x5e5648, conc = 0xc4bfb2, conc2 = 0x8f8a80, warm = [1, 0.85, 0.6];
  const ux = tc(7) + 1, uz = tc(1) - 0.5, UH = 15;           // Ladner Clock Tower
  const fx = tc(8), fz = tc(2);                               // Martha Piper fountain
  const kx = tc(8), kz = tc(1);                               // Irving K. Barber Learning Centre
  const ex = tc(7) + 3.4, ez = tc(2) - 3.6;                   // Engineers' Cairn
  const dx = tc(9), dz = tc(2);                               // Douglas College
  const mx = tc(9), mz = tc(1);                               // MacLeod Building (ECE)
  { // Ladner Clock Tower: four slender concrete piers, an open shaft with the carillon, a clock head
    lit.box(ux, 0, uz, 3.2, 0.5, 3.2, 0x5a5650);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) lit.box(ux + sx * 0.8, 0.5, uz + sz * 0.8, 0.5, UH, 0.5, conc);
    for (let y = 3; y < UH; y += 3) {
      lit.box(ux, 0.5 + y, uz - 0.8, 2.1, 0.25, 0.3, conc2).box(ux, 0.5 + y, uz + 0.8, 2.1, 0.25, 0.3, conc2)
        .box(ux - 0.8, 0.5 + y, uz, 0.3, 0.25, 2.1, conc2).box(ux + 0.8, 0.5 + y, uz, 0.3, 0.25, 2.1, conc2);
    }
    for (let k = 0; k < 3; k++) glo.box(ux, 11 + k * 1.3, uz, 0.42, 0.5, 0.42, 0xd8a050);
    for (const y of [1.2, 6, 11.5]) addLight(ux, y, uz, 0xffdcaa, 2.4);
    lit.box(ux, UH + 0.5, uz, 2.5, 2.6, 2.5, conc);
    lit.box(ux, UH + 3.1, uz, 2.9, 0.3, 2.9, conc2);
    lit.box(ux, UH + 3.4, uz, 0.12, 1.8, 0.12, 0x444444);
    addLight(ux, UH + 5.3, uz, 0xff4030, 2, 0.3);
    const cm = new THREE.MeshBasicMaterial({ map: clockTex(), transparent: true });
    for (let k = 0; k < 4; k++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), cm);
      const a = (k * Math.PI) / 2;
      p.position.set(ux + Math.sin(a) * 1.27, UH + 1.8, uz + Math.cos(a) * 1.27); p.rotation.y = a; scene.add(p);
    }
    addPool(ux, uz, 4, warm);
    // Main Mall: rows of trees and lamps
    for (const tz of [tc(1) - 4.5, tc(1) + 3.5]) for (const tx of [tc(7) - 4.3, tc(7) + 4.6]) lit.cone(tx, 0, tz, 1, 2.8, 5, 0x1d3a3a).box(tx, 0, tz, 0.25, 0.6, 0.25, 0x2a1e18);
    for (const tz of [tc(1) - 2, tc(1) + 1.5]) for (const tx of [tc(7) - 4.3, tc(7) + 4.6]) { lit.box(tx, 0, tz, 0.12, 2.2, 0.12, 0x333844); addLight(tx, 2.3, tz, 0xffe0b0, 2); }
  }
  { // Irving K. Barber Learning Centre: the stone gothic front of the old Main Library, glass wing behind
    lit.box(kx, 0, kz + 2.5, 8.6, 5.2, 3, stone);
    lit.prism(kx, 5.2, kz + 2.5, 8.8, 1.3, 3.2, stoneD);
    lit.box(kx, 0, kz + 3.4, 2.8, 7.8, 2.2, stone);
    lit.prism(kx, 7.8, kz + 3.4, 2.4, 1.9, 3, stoneD, Math.PI / 2);
    for (const sx of [-1, 1]) lit.box(kx + sx * 1.45, 0, kz + 4.45, 0.4, 8.6, 0.4, stoneD);
    glo.box(kx, 2.4, kz + 4.52, 1.2, 3.4, 0.08, 0xffc878).box(kx, 5.8, kz + 4.52, 0.7, 0.8, 0.08, 0xffc878).box(kx, 0, kz + 4.52, 1, 1.5, 0.08, 0xffb060);
    for (const sx of [-3.3, -2.3, 2.3, 3.3]) glo.box(kx + sx, 1.3, kz + 4.02, 0.45, 2.6, 0.08, 0xffc070);
    addB(kx, kz - 2.3, 9.6, 4.8, 6.4, D_EDU, 4, 0.95);
    addLight(kx, 1.2, kz + 5.2, 0xffd9a0, 2.6);
    addPool(kx, kz + 5.4, 4.2, warm);
  }
  { // MacLeod Building, home of ECE: four storeys of white precast with angled sculptural fins over the lab windows
    const W = 9.8, D = 5.2, Hs = 1.6, H = Hs * 4 + 0.3, fz = mz + D / 2, fx = mx - W / 2;
    const pre = 0xa39d90, pre2 = 0x6f6a60, glass = 0x161c2a, lab = [0xffc070, 0x9fd8ff, 0xffd8a0];
    lit.box(mx, 0, mz, W, H, D, pre2);
    lit.box(mx + 1.6, H, mz - 0.6, 3.4, 1.1, 2.4, 0x8f8a80);
    for (let st = 0; st < 4; st++) {
      const y = 0.35 + st * Hs;
      for (let b = 0; b < 6; b++) { // south face, six bays per floor
        const on = R() < 0.72, c = lab[Math.floor(R() * 3)], bx = mx - W / 2 + (b + 0.5) * (W / 6);
        (on ? glo : lit).box(bx, y, fz + 0.02, W / 6 - 0.15, Hs - 0.55, 0.06, on ? c : glass);
      }
      for (let b = 0; b < 3; b++) { // west face, toward Main Mall
        const on = R() < 0.72, c = lab[Math.floor(R() * 3)], bz = mz - D / 2 + (b + 0.5) * (D / 3);
        (on ? glo : lit).box(fx - 0.02, y, bz, 0.06, Hs - 0.55, D / 3 - 0.15, on ? c : glass);
      }
      lit.box(mx, y - 0.32, fz + 0.12, W + 0.2, 0.18, 0.3, pre).box(fx - 0.12, y - 0.32, mz, 0.3, 0.18, D + 0.2, pre);
    }
    for (let k = 0; k <= 8; k++) lit.box(mx - W / 2 + (k / 8) * W, 0.2, fz + 0.3, 0.16, H - 0.2, 0.45, pre, (k % 2 ? 0.35 : -0.35));
    for (let k = 0; k <= 4; k++) lit.box(fx - 0.3, 0.2, mz - D / 2 + (k / 4) * D, 0.45, H - 0.2, 0.16, pre, (k % 2 ? 0.35 : -0.35));
    lit.box(mx, H, mz, W + 0.3, 0.25, D + 0.3, pre);
    glo.box(mx - 2.6, 0, fz + 0.06, 1.4, 1.2, 0.08, 0xffd090);
    const ece = canvasTex(208, 40, (g, w, h) => {
      g.fillStyle = '#0e1220'; g.fillRect(0, 0, w, h);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#ffffff'; g.font = "bold 22px 'Silkscreen', monospace"; g.fillText('MACLEOD', w / 2 - 24, h / 2 + 1);
      g.fillStyle = '#ffb867'; g.fillText('ECE', w - 32, h / 2 + 1);
    });
    ece.minFilter = THREE.NearestFilter; ece.generateMipmaps = false;
    const es = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.08), new THREE.MeshBasicMaterial({ map: ece }));
    es.position.set(mx + 1.2, H + 0.8, fz + 0.2); scene.add(es);
    lit.box(mx + 1.2, H + 0.2, fz + 0.12, 5.8, 1.2, 0.1, 0x2a2e40);
    document.fonts && document.fonts.ready.then(() => ece.userData.redraw());
    addLight(mx - 2.6, 1.3, fz + 0.9, 0xffd9a0, 2.4);
    addPool(mx - 2.6, fz + 1.2, 3.2, warm);
  }
  const jets = [];
  { // Martha Piper fountain: a wide round basin, glowing water, a tall centre jet and a ring of small ones
    for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; lit.box(fx + Math.cos(a) * 4, 0, fz + Math.sin(a) * 4, 1.15, 0.6, 0.45, 0x7a746a, -a + Math.PI / 2); }
    glo.cyl(fx, 0, fz, 3.8, 3.8, 0.35, 24, 0x1f6a78);
    lit.cyl(fx, 0, fz, 0.6, 0.85, 0.9, 8, stone);
    const jm = new THREE.MeshBasicMaterial({ color: 0xd8f6ff, transparent: true, opacity: 0.8 });
    const jg = new THREE.CylinderGeometry(0.1, 0.22, 1, 6).translate(0, 0.5, 0);
    const mk = (x, z, r) => { const m = new THREE.Mesh(jg, jm); m.position.set(x, 0.35, z); m.scale.set(r, 1, r); scene.add(m); jets.push(m); return m; };
    mk(fx, fz, 1.6);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; mk(fx + Math.cos(a) * 2.5, fz + Math.sin(a) * 2.5, 0.8); }
    updaters.push((t) => jets.forEach((m, k) => { m.scale.y = k ? 1.4 + 0.5 * Math.sin(t * 2.1 + k * 0.9) : 5 + 1.1 * Math.sin(t * 0.8); }));
    addLight(fx, 0.7, fz, 0x9fe8ff, 3.2);
    addLight(fx, 6.6, fz, 0xe8fbff, 2);
    addPool(fx, fz, 6, [0.3, 0.75, 0.85]);
    for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + Math.PI / 4; lit.box(fx + Math.cos(a) * 5.2, 0, fz + Math.sin(a) * 5.2, 1.6, 0.45, 0.5, 0x3a3028, -a + Math.PI / 2); }
  }
  { // the classic UBC entrance sign, turned toward the camera
    const sgx = tc(7) - 0.5, sgz = tc(2) + 2.6, sry = faceEdu(sgx, sgz), scs = Math.cos(sry), ssn = Math.sin(sry);
    lit.box(sgx, 0, sgz, 9, 0.4, 1.5, 0x4a4640, sry);
    lit.box(sgx, 0.4, sgz, 8.6, 2.6, 0.8, 0x6a655c, sry);
    const ubc = canvasTex(256, 72, (g, w, h) => {
      g.fillStyle = '#0c1c3a'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f2b640'; g.fillRect(4, 4, w - 8, 2); g.fillRect(4, h - 6, w - 8, 2);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#f7c45a'; g.font = "bold 48px 'Silkscreen', monospace"; g.fillText('UBC', w / 2, h / 2 + 2);
    });
    ubc.minFilter = THREE.NearestFilter; ubc.generateMipmaps = false;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 2.3), new THREE.MeshBasicMaterial({ map: ubc }));
    sign.position.set(sgx + ssn * 0.42, 1.7, sgz + scs * 0.42); sign.rotation.y = sry; scene.add(sign);
    document.fonts && document.fonts.ready.then(() => ubc.userData.redraw());
    for (const s of [-1, 1]) { const lx = sgx + s * 3.1 * scs + ssn * 1.2, lz = sgz - s * 3.1 * ssn + scs * 1.2; glo.box(lx, 0.02, lz, 0.35, 0.12, 0.22, 0xffe0a0, sry); addLight(lx, 0.5, lz, 0xffd9a0, 2.4); }
    addPool(sgx, sgz + 1, 3.5, warm);
    lit.cone(tc(7) - 4.5, 0, tc(2) - 4.2, 1, 2.8, 5, 0x1d3a3a).box(tc(7) - 4.5, 0, tc(2) - 4.2, 0.25, 0.6, 0.25, 0x2a1e18);
  }
  { // Engineers' Cairn: white, tapered, with the red E
    lit.cyl(ex, 0, ez, 0.62, 1.05, 2.3, 4, 0xebe7de, Math.PI / 4);
    const et = canvasTex(16, 20, (g) => {
      g.clearRect(0, 0, 16, 20); g.fillStyle = '#d8262e';
      g.fillRect(3, 2, 3, 16); g.fillRect(3, 2, 10, 3); g.fillRect(3, 8.5, 8, 3); g.fillRect(3, 15, 10, 3);
    });
    et.minFilter = THREE.NearestFilter; et.generateMipmaps = false;
    const e = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1), new THREE.MeshBasicMaterial({ map: et, transparent: true }));
    e.position.set(ex, 1.1, ez + 0.62); e.rotation.x = -0.18; scene.add(e);
    addLight(ex, 0.4, ez + 1.4, 0xffe6c8, 2.2);
    addPool(ex, ez + 0.6, 2.2, warm);
  }
  { // the lawn in front of campus keeps the view open
    lit.box(tc(7), 0, tc(3), 10.4, 0.1, 10.4, 0x1c3328);
    for (const [ax, az] of [[-3.8, -3.6], [3.9, -3.2], [-3.4, 3.8], [3.6, 3.6], [0.4, 0.6]]) lit.cone(tc(7) + ax, 0.1, tc(3) + az, 1.1, 3 + (ax > 0 ? 0.6 : 0), 5, 0x1d3a3a).box(tc(7) + ax, 0.1, tc(3) + az, 0.25, 0.6, 0.25, 0x2a1e18);
    for (const [ax, az] of [[-1.5, -4.6], [1.6, -4.6]]) { lit.box(tc(7) + ax, 0, tc(3) + az, 0.12, 2.2, 0.12, 0x333844); addLight(tc(7) + ax, 2.3, tc(3) + az, 0xffe0b0, 2); }
    addPool(tc(7), tc(3) - 4.6, 3, warm);
  }
  { // Douglas College, New Westminster (700 Royal Ave): a stepped campus block with a glass atrium skylight
    addB(dx, dz + 1.4, 9, 5.6, 2.4, D_EDU, 4, 0.8);
    addB(dx + 0.6, dz - 0.6, 7.4, 4.2, 4.6, D_EDU, 4, 0.75);
    addB(dx + 1.2, dz - 2.2, 5.4, 2.6, 6.8, D_EDU, 4, 0.6);
    glo.prism(dx - 2.4, 2.4, dz + 2.2, 2.8, 1.2, 2.4, 0x8fd0f0).prism(dx + 3.2, 4.6, dz + 0.2, 1.4, 0.8, 1.6, 0x8fd0f0);
    addLight(dx - 2.4, 3.2, dz + 2.2, 0xbfe8ff, 2.6);
    const dt = canvasTex(208, 32, (g, w, h) => {
      g.fillStyle = '#10141f'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f0ece4'; g.font = "bold 16px 'Silkscreen', monospace"; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('DOUGLAS COLLEGE', w / 2, h / 2 + 1);
    });
    dt.minFilter = THREE.NearestFilter; dt.generateMipmaps = false;
    const ds = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 0.95), new THREE.MeshBasicMaterial({ map: dt }));
    ds.position.set(dx + 0.6, 1.2, dz + 4.23); scene.add(ds);
    document.fonts && document.fonts.ready.then(() => dt.userData.redraw());
    for (const [ax, az] of [[-5, 3], [-5, -0.5], [5, 3.4], [5, -3.6]]) lit.cone(dx + ax, 0, dz + az, 0.8, 2.4, 5, 0x1d3a38).box(dx + ax, 0, dz + az, 0.2, 0.6, 0.2, 0x2a1e18);
    addPool(dx, dz + 5, 4, warm);
  }
  sublabels.education = [
    { t: 'UBC <em>· BASc CPEN</em>', s: 'ladner clock tower', p: [ux, UH + 4.2, uz] },
    { t: 'The Fountain', s: 'martha piper plaza', p: [fx, 8.5, fz] },
    { t: 'IKB Learning Centre', s: 'the old main library', p: [kx, 11.5, kz + 3.4] },
    { t: "Engineers' Cairn", s: 'ERTW', p: [ex, 4.2, ez] },
    { t: 'MacLeod <em>· ECE</em>', s: 'home of CPEN', p: [mx, 9.4, mz] },
    { t: 'Douglas College', s: 'new westminster · eng. associate', p: [dx + 0.6, 6.2, dz + 1] },
  ];

  // ======== ABOUT: the home block
  const D_ABOUT = 4;
  mark([1, 8], [0, 8], [2, 8], [0, 7], [1, 7], [2, 7], [0, 9], [1, 9], [2, 9]);
  const homeWin = [];
  { // Jason's place
    const x = tc(1), z = tc(8);
    addB(x, z, 5, 5, 10, D_ABOUT, 5, 0.5);
    addB(x + 0.8, z - 0.8, 1.4, 1.4, 1.2, D_ABOUT, 5, 0, 10);
    glo.box(x - 1.2, 8.75, z + 2.52, 1.4, 0.7, 0.06, 0xffc070);
    glo.box(x - 1.2, 8.75, z + 2.54, 0.5, 0.35, 0.06, 0x7fd8ff);
    homeWin.push(new V3(x - 1.2, 9.1, z + 2.6));
    for (let k = 0; k < 7; k++) addLight(x - 2.3 + k * 0.75, 10.3 + Math.sin(k) * 0.12, z + 2.3, [0xffb060, 0xffd080, 0x6fe0d6][k % 3], 2);
    lines.seg([x - 2.4, 10.6, z + 2.3], [x + 2.4, 10.6, z + 2.3], 0x3a3028);
    // basketball court
    const bx = tc(0), bz = tc(8);
    for (const s of [-1, 1]) {
      lit.box(bx + s * 4.6, 0, bz, 0.2, 3, 0.2, 0x4a4e60);
      lit.box(bx + s * 4.3, 2.6, bz, 0.08, 1.0, 1.4, 0xd8d4c8);
      glo.box(bx + s * 4.1, 2.75, bz, 0.45, 0.06, 0.45, 0xff7030);
    }
    for (const [sx, sz] of [[-1, -1], [1, 1]]) { lit.box(bx + sx * 4.4, 0, bz + sz * 3.2, 0.25, 5.5, 0.25, 0x3a3e52); addLight(bx + sx * 4.2, 5.5, bz + sz * 3.0, 0xffe6b0, 3); }
    addPool(bx, bz, 5.5, [1, 0.8, 0.5]);
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), new THREE.MeshLambertMaterial({ color: 0xff7a30, flatShading: true, emissive: 0x401800 }));
    scene.add(ball);
    updaters.push((t) => {
      const P = 3.2, k = Math.floor(t / P), u = (t % P) / P, s = k % 2 ? -1 : 1;
      let bxp, by;
      if (u < 0.55) { const w = u / 0.55; bxp = -1.5 + w * 3.4; by = 0.28 + Math.abs(Math.sin(w * Math.PI * 4)) * 1.1; }
      else if (u < 0.85) { const w = (u - 0.55) / 0.3; bxp = 1.9 + w * 2.2; by = 1.4 + Math.sin(w * Math.PI) * 2.6 + w * 1.4; }
      else { const w = (u - 0.85) / 0.15; bxp = 4.1; by = 2.8 - w * 2.5; }
      ball.position.set(bx + s * bxp, by, bz + Math.sin(t) * 0.4); ball.rotation.x = t * 5;
    });
    // gym
    const gx = tc(2), gz = tc(8);
    addB(gx, gz, 7.4, 5.2, 4.2, D_ABOUT, 5, 0.95);
    const gym = canvasTex(96, 32, (g) => {
      g.fillStyle = '#120a10'; g.fillRect(0, 0, 96, 32); g.strokeStyle = '#ff8a3a'; g.lineWidth = 2; g.strokeRect(1, 1, 94, 30);
      g.fillStyle = '#ffb867'; g.font = "bold 24px 'Silkscreen', monospace"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GYM', 48, 17);
    });
    gym.minFilter = THREE.NearestFilter; gym.generateMipmaps = false;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.4), new THREE.MeshBasicMaterial({ map: gym }));
    sign.position.set(gx, 5.1, gz + 2.0); scene.add(sign);
    lit.box(gx - 1.6, 4.2, gz + 1.9, 0.15, 0.6, 0.15, 0x333).box(gx + 1.6, 4.2, gz + 1.9, 0.15, 0.6, 0.15, 0x333);
    document.fonts && document.fonts.ready.then(() => gym.userData.redraw());
    // houses + trees
    // clan war base (tile 2,9): stone wall ring, a keep with a banner, a cannon that fires, a pile of loot
    const cx = tc(2), cz = tc(9), wallC = 0x6d6a72, wallD = 0x4d4a54;
    lit.box(cx, 0, cz, 9.6, 0.12, 9.6, 0x1f3a28);
    for (const s of [-1, 1]) {
      lit.box(cx, 0, cz + s * 3.9, 8.2, 0.9, 0.6, wallC).box(cx + s * 3.9, 0, cz, 0.6, 0.9, 8.2, wallC);
      for (let k = -3; k <= 3; k++) lit.box(cx + k * 1.2, 0.9, cz + s * 3.9, 0.45, 0.35, 0.6, wallD).box(cx + s * 3.9, 0.9, cz + k * 1.2, 0.6, 0.35, 0.45, wallD);
    }
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { lit.box(cx + sx * 3.9, 0, cz + sz * 3.9, 1.1, 1.6, 1.1, wallD); glo.box(cx + sx * 3.9, 1.6, cz + sz * 3.9, 0.25, 0.35, 0.25, 0xffa040); addLight(cx + sx * 3.9, 2.1, cz + sz * 3.9, 0xff9a40, 2.6); }
    lit.box(cx - 0.8, 0.12, cz - 0.9, 2.8, 3.4, 2.8, 0x8a8078);
    lit.prism(cx - 0.8, 3.52, cz - 0.9, 3, 1.5, 3, 0x7a3036);
    lit.box(cx - 0.8, 5, cz - 0.9, 0.1, 1.8, 0.1, 0x333333);
    glo.box(cx - 0.3, 6, cz - 0.9, 1, 0.65, 0.05, 0xff8a3a);
    for (const wx of [-1.4, -0.2]) glo.box(cx + wx, 1.7, cz + 0.52, 0.4, 0.6, 0.06, 0xffc070);
    addLight(cx - 0.3, 6.3, cz - 0.9, 0xff8a3a, 2);
    glo.box(cx - 0.8, 0.12, cz + 0.52, 0.8, 1.2, 0.06, 0xffb060);
    // cannon on a timber mount, aimed out over the wall; the muzzle light blinks like it's firing
    const cnx = cx + 1.9, cnz = cz + 1.7;
    lit.box(cnx, 0.12, cnz, 1.1, 0.45, 1.1, 0x5a3a22);
    lit.cbox(cnx + 0.25, 0.85, cnz + 0.35, 0.36, 0.36, 1.5, 0x26262c, 0.6, -0.35);
    addLight(cnx + 0.72, 1.15, cnz + 1.05, 0xffa040, 2.6, 0.15);
    // loot: gold bars stacked by the keep
    for (let k = 0; k < 6; k++) glo.box(cx - 2.6 + (k % 3) * 0.42, 0.12 + Math.floor(k / 3) * 0.2, cz + 1.6 + (k % 2) * 0.1, 0.38, 0.18, 0.22, 0xffc840);
    addLight(cx - 2.2, 0.6, cz + 1.7, 0xffd060, 2);
    addPool(cx, cz, 5, [1, 0.8, 0.45]);
    for (const [i, j] of [[0, 7], [1, 7], [2, 7], [0, 9], [1, 9]]) {
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        if (R() < 0.15) { lit.cone(tc(i) + sx * 2.2, 0, tc(j) + sz * 2.2, 1.2, 3, 5, 0x1d3a3a).box(tc(i) + sx * 2.2, 0, tc(j) + sz * 2.2, 0.3, 0.6, 0.3, 0x2a1e18); continue; }
        const w = 2.6 + R() * 0.8, d = 2.6 + R() * 0.8, h = 2.1 + R() * 1.2, ry = R() < 0.5 ? 0 : Math.PI / 2;
        const hx = tc(i) + sx * 2.25, hz = tc(j) + sz * 2.25;
        addB(hx, hz, w, d, h, D_ABOUT, 5, 0.45);
        lit.prism(hx, h, hz, ry ? d + 0.3 : w + 0.3, 1.3, ry ? w + 0.3 : d + 0.3, [0x3a2228, 0x2c2436, 0x40282a][Math.floor(R() * 3)], ry);
        if (R() < 0.5) lit.cone(tc(i) + sx * 4.1, 0, tc(j) - sz * 0.1, 0.8, 2.2, 5, 0x1d3a3a);
      }
      addPool(tc(i), tc(j), 3.5);
    }
    sublabels.about = [
      { t: "Jason's place", s: 'desk lamp still on', p: [x, 13.5, z] },
      { t: 'Court', s: 'basketball', p: [bx, 6.5, bz] },
      { t: 'Gym', s: 'leg day', p: [gx, 7.5, gz] },
      { t: 'War base', s: 'clash of clans', p: [cx - 0.8, 4.2, cz + 1.5] },
    ];
  }

  // ======== CONTACT: the I/O harbor
  const D_CON = 5;
  mark([7, 9], [8, 9], [9, 9]);
  const piers = [];
  const boats = [];
  let beam;
  {
    for (const i of [7, 8, 9]) {
      const x = tc(i), z = tc(9);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        const hgt = 1 + Math.floor(R() * 3);
        for (let l = 0; l < hgt; l++) lit.box(x - 2.8 + c * 2.8, l * 1.05, z - 3 + r * 1.6, 2.5, 1.0, 1.3, [0x6a3428, 0x24485a, 0x6a5426, 0x343a5e, 0x2a5040][Math.floor(R() * 5)]);
      }
      addB(x, z + 3.3, 8.4, 1.6, 1.4, D_CON, 0, 0.3);
      addPool(x, z, 4.5);
    }
    for (const gx of [tc(7) + 3, tc(9) - 2]) { // gantry cranes on the quay
      const z0 = tc(9) - 3.8, z1 = WALL + 3;
      lit.box(gx - 1.6, 0, z0, 0.4, 8, 0.4, 0x6a4a28).box(gx + 1.6, 0, z0, 0.4, 8, 0.4, 0x6a4a28);
      lit.box(gx - 1.6, 0, z0 + 4, 0.4, 8, 0.4, 0x6a4a28).box(gx + 1.6, 0, z0 + 4, 0.4, 8, 0.4, 0x6a4a28);
      lit.box(gx - 1.6, 8, (z0 + z1) / 2, 0.35, 0.45, z1 - z0 + 4, 0x7a5228).box(gx + 1.6, 8, (z0 + z1) / 2, 0.35, 0.45, z1 - z0 + 4, 0x7a5228).box(gx, 7.6, z0 + 6, 3.6, 0.9, 1.4, 0x8a6a3a);
      addLight(gx, 9, z1 + 1.8, 0xff4030, 2, R());
    }
    const pierX = [27, 37, 47, 57];
    const names = [['Email', 'jasonvanmac@gmail.com', 'mailto:jasonvanmac@gmail.com'], ['LinkedIn', 'in/jasonvanmac', 'https://linkedin.com/in/jasonvanmac'], ['GitHub', 'jason-mac', 'https://github.com/jason-mac'], ['Resume', 'resume.pdf', '/resume.pdf']];
    pierX.forEach((px, k) => {
      const len = 20 + (k % 2) * 4, z0 = WALL, z1 = WALL + len;
      lit.box(px, 0.1, (z0 + z1) / 2, 2.4, 0.35, len, 0x2a2432);
      for (let zz = z0 + 2; zz < z1; zz += 3) lit.box(px - 1.1, -0.9, zz, 0.25, 1.1, 0.25, 0x1c1820).box(px + 1.1, -0.9, zz, 0.25, 1.1, 0.25, 0x1c1820);
      lit.box(px, 0.45, z1 - 0.6, 0.3, 2.4, 0.3, 0x3a3a48);
      addLight(px, 3.0, z1 - 0.6, k === 3 ? 0x6fe0d6 : 0xffb060, 3);
      addPool(px, z1 + 1, 4.5, [1, 0.65, 0.3], -0.8);
      piers.push({ p: [px, 3.4, z1 - 0.6], name: names[k] });
      const bt = new Builder();
      bt.box(0, -0.2, 0, 1.6, 0.6, 3.8, 0x2a3350).box(0, 0.4, -0.3, 1.1, 0.8, 1.4, 0xc8c0b0).box(0, 1.2, -0.3, 0.2, 1.4, 0.2, 0x555);
      const boat = bt.mesh(litMat); boat.position.set(px + (k % 2 ? -2.8 : 2.8), -0.75, z1 - 5 - (k % 3) * 2); scene.add(boat);
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.05), new THREE.MeshBasicMaterial({ color: 0xffc070 })); bl.position.set(0, 0.55, 0.42); boat.add(bl);
      boats.push(boat);
    });
    updaters.push((t) => boats.forEach((b, k) => { b.position.y = -0.75 + Math.sin(t * 1.1 + k * 2) * 0.12; b.rotation.z = Math.sin(t * 0.9 + k) * 0.05; b.rotation.x = Math.sin(t * 0.7 + k * 3) * 0.03; }));
    // lighthouse on a rock
    const lx = 84, lz = 84;
    lit.cyl(lx, -1, lz, 4.2, 5.6, 2.2, 6, 0x1d2030).cyl(lx + 3, -1, lz - 2, 1.8, 2.6, 1.6, 5, 0x1a1d2a);
    const stripe = [0xd8cfc0, 0x7a2a2a];
    for (let k = 0; k < 6; k++) lit.cyl(lx, 1.2 + k * 2, lz, 1.55 - (k + 1) * 0.08, 1.55 - k * 0.08, 2, 8, stripe[k % 2]);
    lit.cyl(lx, 13.2, lz, 1.9, 1.9, 0.3, 8, 0x2a2a35);
    glo.cyl(lx, 13.5, lz, 0.9, 0.9, 1.4, 8, 0xffe0a0);
    lit.cone(lx, 14.9, lz, 1.3, 1.6, 8, 0x2a2a35);
    addLight(lx, 14.2, lz, 0xffe8b0, 4);
    addPool(lx, lz, 9, [1, 0.8, 0.5], -0.8);
    const beamMat = new THREE.ShaderMaterial({
      uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uA; varying vec2 vUv; void main(){ float a = pow(vUv.y, 2.2) * uA; a = floor(a * 10.0) / 10.0; gl_FragColor = vec4(vec3(1.0, 0.86, 0.6) * a * 0.13, 1.0); }`,
    });
    const bg = new THREE.CylinderGeometry(0.4, 4.5, 58, 14, 1, true).translate(0, -29, 0).rotateZ(Math.PI / 2);
    beam = new THREE.Group(); beam.position.set(lx, 14.2, lz);
    const b1 = new THREE.Mesh(bg, beamMat), b2 = new THREE.Mesh(bg, beamMat); b2.rotation.y = Math.PI;
    beam.add(b1, b2); beam.rotation.z = -0.04; scene.add(beam);
    updaters.push((t, a) => { beam.rotation.y = t * 0.55; beamMat.uniforms.uA.value = a; });
    sublabels.contact = piers.map((pp) => ({ t: pp.name[0], s: pp.name[1], p: pp.p, href: pp.name[2] }));
    sublabels.contact.push({ t: 'Lighthouse', s: 'the I/O ring', p: [lx, 18, lz] });
  }

  // ======== COMPILERS: the compiler works. Source rides a conveyor through the lexer, the parser grows an AST, the tower lowers it
  const D_COMP = 6;
  mark([0, 4], [1, 4], [0, 5], [1, 5]);
  {
    const sx = tc(0) - 0.5, sz = tc(4) - 1.2, lx = tc(1), lz = tc(4), ax = tc(1), az = tc(5), tx = tc(0), tz = tc(5);
    const camAng = (x, z) => Math.atan2(-70 - x, 33 - z);
    const sign = (txt, col, x, y, z, w, ry = 0) => {
      const H = w * 0.22;
      const t = canvasTex(Math.round(40 * w / H), 40, (g, cw, ch) => {
        g.fillStyle = '#0b0f1c'; g.fillRect(0, 0, cw, ch);
        g.fillStyle = col; g.font = "bold 26px 'Silkscreen', monospace"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, cw / 2, ch / 2 + 1);
      });
      t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, H), new THREE.MeshBasicMaterial({ map: t }));
      m.position.set(x, y, z); m.rotation.y = ry; scene.add(m);
      document.fonts && document.fonts.ready.then(() => t.userData.redraw());
    };
    // source: a block wearing a big screen of Lua
    addB(sx, sz, 6.4, 6, 7.5, D_COMP, 4, 0.55);
    const code = canvasTex(240, 168, (g, w, h) => {
      g.fillStyle = '#0b0f1c'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#2a3354'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
      g.font = "600 15px 'IBM Plex Mono', monospace"; g.textBaseline = 'top';
      const K = '#ff8a50', F = '#6fe0d6', T = '#e8e2d6', N = '#f7c45a';
      const L = [[['local function ', K], ['fib', F], ['(n)', T]], [['  if ', K], ['n < ', T], ['2', N], [' then', K]], [['    return ', K], ['n', T]], [['  end', K]],
        [['  return ', K], ['fib', F], ['(n-', T], ['1', N], [')', T]], [['       + ', T], ['fib', F], ['(n-', T], ['2', N], [')', T]], [['end', K]]];
      L.forEach((parts, i) => { let x = 12; for (const [t, c] of parts) { g.fillStyle = c; g.fillText(t, x, 12 + i * 21); x += g.measureText(t).width; } });
    });
    code.minFilter = THREE.NearestFilter; code.generateMipmaps = false;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.64), new THREE.MeshBasicMaterial({ map: code }));
    scr.position.set(sx, 4.8, sz + 3.04); scene.add(scr);
    document.fonts && document.fonts.ready.then(() => code.userData.redraw());
    addLight(sx, 2.6, sz + 3.6, 0x9fd8ff, 2.4);
    // lexer: a squat block with an intake slot, an output slot and a spinning cutter on the roof
    lit.box(lx, 0, lz, 5.6, 3.4, 5, 0x3a3f58).box(lx, 3.4, lz, 4.8, 0.4, 4.2, 0x2a2e40);
    glo.box(lx - 2.82, 1.55, lz, 0.06, 0.8, 1.4, 0xf0ece4).box(lx, 1.55, lz + 2.52, 1.4, 0.8, 0.06, 0xffb867);
    const lr = camAng(lx, lz); sign('LEXER', '#ffb867', lx + Math.sin(lr) * 1.6, 4.3, lz + Math.cos(lr) * 1.6, 3.6, lr);
    const cutter = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.25, 8), new THREE.MeshBasicMaterial({ color: 0x6a7090 }));
    cutter.position.set(lx, 5.2, lz); scene.add(cutter);
    glo.box(lx - 0.15, 3.8, lz - 0.15, 0.3, 0.12, 0.3, 0xffb867);
    updaters.push((t) => cutter.rotation.set(Math.PI / 2, t * 2.4, 0));
    // parser: a pedestal growing the AST; the visitor walks it in pre-order (current amber, visited teal)
    const pr = camAng(ax, az);
    lit.box(ax, 0, az, 4.2, 1.4, 3, 0x3a3f58, pr);
    sign('PARSER', '#6fe0d6', ax + Math.sin(pr) * 1.53, 0.72, az + Math.cos(pr) * 1.53, 2.8, pr);
    const tree = new THREE.Group(); tree.position.set(ax, 1.4, az); tree.rotation.y = camAng(ax, az); tree.scale.setScalar(1.35); scene.add(tree);
    const NODES = [[0, 7.6], [-2.6, 5.4], [0, 5.4], [2.6, 5.4], [-3.4, 3.2], [-1.8, 3.2], [0, 3.2], [1.9, 3.2], [3.4, 3.2], [1.2, 1.2], [2.6, 1.2]];
    const PAR = [-1, 0, 0, 0, 1, 1, 2, 3, 3, 7, 7];
    const nodeMats = NODES.map(() => new THREE.MeshBasicMaterial({ color: 0x2a5a66 })), ng = new THREE.BoxGeometry(0.62, 0.62, 0.62);
    NODES.forEach(([x, y], k) => { const m = new THREE.Mesh(ng, nodeMats[k]); m.position.set(x, y, 0); tree.add(m); });
    const edges = new LineBuilder();
    NODES.forEach(([x, y], k) => { if (PAR[k] >= 0) edges.seg([NODES[PAR[k]][0], NODES[PAR[k]][1], 0], [x, y, 0], 0x4a8a96); });
    tree.add(edges.mesh(new THREE.LineBasicMaterial({ vertexColors: true })));
    const kids = NODES.map((_, k) => PAR.map((pp, c) => (pp === k ? c : -1)).filter((c) => c >= 0)), walk = [];
    (function dfs(k) { walk.push(k); kids[k].forEach(dfs); })(0);
    updaters.push((t) => { const st = Math.floor(t / 0.45) % (walk.length + 3); nodeMats.forEach((m, k) => { const at = walk.indexOf(k); m.color.setHex(at === st ? 0xffb867 : at < st ? 0x6fe0d6 : 0x2a5a66); }); });
    addLight(ax, 9.8, az, 0x6fe0d6, 2.4);
    addPool(ax, az, 4.5, [0.3, 0.75, 0.85]);
    // lowering tower: AST -> IR -> OPT -> ASM, one tier per stage
    let ty = 0;
    const tr = camAng(tx, tz);
    for (const [name, col, w] of [['AST', '#ffb867', 4.6], ['IR', '#6fe0d6', 4], ['OPT', '#9be05a', 3.4], ['ASM', '#ff7a4a', 2.8]]) {
      lit.box(tx, ty, tz, w, 2, w, 0x2e3348, tr);
      glo.box(tx, ty + 2, tz, w + 0.1, 0.12, w + 0.1, new THREE.Color(col).getHex(), tr);
      sign(name, col, tx + Math.sin(tr) * (w / 2 + 0.03), ty + 1, tz + Math.cos(tr) * (w / 2 + 0.03), w * 0.8, tr);
      ty += 2.12;
    }
    lit.box(tx, ty, tz, 0.15, 2.2, 0.15, 0x444444);
    addLight(tx, ty + 2.3, tz, 0xff4030, 2, 0.4);
    addPool(tx, tz, 4.5, [1, 0.75, 0.45]);
    // the conveyor: chars -> tokens -> AST nodes, looping
    const path = [[sx + 3.2, -6], [lx, -6], [ax, az], [tx + 2.3, tz]].map(([x, z]) => new V3(x, 1.95, z));
    const segL = []; let PL = 0;
    for (let k = 1; k < path.length; k++) { const l = path[k].distanceTo(path[k - 1]); segL.push(l); PL += l; }
    for (let k = 1; k < path.length; k++) {
      const a = path[k - 1], b = path[k], cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2, alongX = Math.abs(b.x - a.x) > 0.1, L = segL[k - 1];
      lit.box(cx, 1.5, cz, alongX ? L : 0.9, 0.2, alongX ? 0.9 : L, 0x2a2e40);
      glo.box(cx, 1.7, cz, alongX ? L : 0.08, 0.04, alongX ? 0.08 : L, 0x3a6a7a);
      const n = Math.max(1, Math.floor(L / 3));
      for (let q = 1; q < n; q++) { const f = q / n; lit.box(a.x + (b.x - a.x) * f, 0, a.z + (b.z - a.z) * f, 0.2, 1.5, 0.2, 0x333844); }
    }
    const NI = 34, items = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), NI);
    items.frustumCulled = false; scene.add(items);
    const TOK = [0xffb867, 0x6fe0d6, 0xff7aa8, 0xf7c45a, 0x9be05a], ic = new THREE.Color(), ip = new V3();
    for (let k = 0; k < NI; k++) items.setColorAt(k, ic.set(0xffffff));
    updaters.push((t) => {
      for (let k = 0; k < NI; k++) {
        let d = (t * 2.2 + (k * PL) / NI) % PL, seg = 0;
        while (seg < segL.length - 1 && d > segL[seg]) { d -= segL[seg]; seg++; }
        ip.lerpVectors(path[seg], path[seg + 1], Math.min(1, d / segL[seg]));
        const sc = seg === 0 ? 0.28 : seg === 1 ? 0.5 : 0.42;
        items.setMatrixAt(k, mat(ip.x, ip.y, ip.z, sc, sc, sc));
        items.setColorAt(k, ic.set(seg === 0 ? 0xe8e2d6 : seg === 1 ? TOK[k % TOK.length] : 0x6fe0d6));
      }
      items.instanceMatrix.needsUpdate = true; items.instanceColor.needsUpdate = true;
    });
    sublabels.compilers = [
      { t: 'Source', s: 'fib.lua', p: [sx, 9.6, sz] },
      { t: 'Lexer', s: 'chars → tokens', p: [lx, 6.8, lz] },
      { t: 'Parser', s: 'recursive descent → AST', p: [ax, 13.6, az] },
      { t: 'Lowering', s: 'AST → IR → asm', p: [tx, 12, tz] },
    ];
  }

  // ---- fillers for every remaining tile
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    if (special.has(i + ',' + j)) continue;
    const d = districtAt(i, j);
    filler(i, j, d === D_PROJ ? 0.5 : d === D_EDU ? 0.55 : d === D_CON ? 0.6 : 1);
  }

  // ---- rooftop neon: the stack, on the tallest roof of each tile, turned toward the home camera
  {
    const SIGNS = [
      ['C++', 3, 8, '#ffb867', 1.6], ['CUDA', 1, 6, '#9be05a', 1.5], ['RUST', 3, 9, '#ff7a4a', 1.3, 1],
      ['PYTHON', 2, 5, '#ffd36a', 1.2], ['PYTORCH', 5, 8, '#ff8a50', 1.25], ['MLIR', 6, 7, '#6fe0d6', 1.2],
      ['C', 4, 9, '#6fe0d6', 1.2], ['SQL', 7, 6, '#7fc8ff', 1.05, 1], ['LINUX', 8, 5, '#ffd36a', 1],
      ['DOCKER', 5, 2, '#7fc8ff', 1], ['K8S', 3, 2, '#9aa8ff', 1], ['SLURM', 7, 4, '#6fe0d6', 0.95], ['MPI', 6, 9, '#ffb867', 1],
    ];
    const camX = -39, camZ = 120;
    for (const [txt, i, j, col, sc, flicker] of SIGNS) {
      let roof = null;
      for (const b of B) if (!b.ry && Math.abs(b.x - tc(i)) < 5.5 && Math.abs(b.z - tc(j)) < 5.5 && (!roof || b.y + b.h > roof.y + roof.h)) roof = b;
      if (!roof) continue;
      const W = (txt.length * 1.25 + 1.4) * sc, H = 2 * sc, top = roof.y + roof.h, cy = top + 0.7 * sc + H / 2;
      const ry = Math.atan2(camX - roof.x, camZ - roof.z), cs = Math.cos(ry), sn = Math.sin(ry);
      const tex = canvasTex(Math.round(64 * W / H), 64, (g, w, h) => {
        g.fillStyle = '#090c16'; g.fillRect(0, 0, w, h);
        g.globalAlpha = 0.55; g.strokeStyle = col; g.lineWidth = 3; g.strokeRect(3, 3, w - 6, h - 6); g.globalAlpha = 1;
        g.font = "bold 40px 'Silkscreen', monospace"; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.shadowColor = col; g.shadowBlur = 14; g.fillStyle = col; g.fillText(txt, w / 2, h / 2 + 2); g.shadowBlur = 0;
      });
      tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
      document.fonts && document.fonts.ready.then(() => tex.userData.redraw());
      const m = new THREE.MeshBasicMaterial({ map: tex });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(W, H), m);
      p.position.set(roof.x + sn * 0.16, cy, roof.z + cs * 0.16); p.rotation.y = ry; scene.add(p);
      lit.box(roof.x, cy - H / 2 - 0.1, roof.z, W + 0.3, H + 0.2, 0.25, 0x1a1c28, ry);
      for (const s of [-0.35, 0.35]) lit.box(roof.x + cs * s * W, top, roof.z - sn * s * W, 0.18, cy - H / 2 - top, 0.18, 0x2a2e40, ry);
      const c3 = new THREE.Color(col);
      for (const s of [-0.5, 0.5]) addLight(roof.x + cs * s * W + sn * 0.3, cy + H / 2 + 0.1, roof.z - sn * s * W + cs * 0.3, c3.getHex(), 1.6 * sc);
      addPool(roof.x, roof.z, Math.min(roof.w, roof.d) * 0.5, [c3.r * 0.5, c3.g * 0.5, c3.b * 0.5], top + 0.02);
      if (flicker) updaters.push((t) => { const f = (t * 0.37 + i) % 7; m.color.setScalar(f < 0.12 || (f > 0.2 && f < 0.26) ? 0.25 : 1); });
    }
  }

  // ---- street lamps + light pools
  const lampLines = new LineBuilder();
  for (let k = 0; k <= N; k++) for (let m = 0; m < N; m++) {
    for (const vert of [true, false]) {
      let side = m % 2 ? 1.35 : -1.35;
      if (k === 0) side = 1.35; if (k === N) side = -1.35;
      const a = sl(k) + side, b = sl(m) + 6;
      const [x, z] = vert ? [a, b] : [b, a];
      lampLines.seg([x, 0, z], [x, 1.7, z], 0x2c3048);
      addLight(x, 1.75, z, 0xffb35a, 2);
      addPool(x, z, 3.1);
    }
  }
  scene.add(lampLines.mesh(new THREE.LineBasicMaterial({ vertexColors: true })));
  scene.add(lines.mesh(new THREE.LineBasicMaterial({ vertexColors: true })));

  // ---- heatsink mountains + the giant fan on the horizon
  {
    const fins = [], fg = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    for (let x = -620; x <= 620; x += 7.5) {
      const ridge = 34 + 50 * Math.exp(-Math.pow((x - 60) / 150, 2)) + 30 * Math.exp(-Math.pow((x + 260) / 100, 2)) + 8 * Math.sin(x * 0.05) + R() * 4;
      fins.push([x, -480 - Math.pow(x / 40, 2) * 0.7, ridge]);
    }
    const silMat = new THREE.MeshBasicMaterial({ color: 0x0b0e22, fog: false });
    const capMat = new THREE.MeshBasicMaterial({ color: 0x2a3160, fog: false });
    const fm = new THREE.InstancedMesh(fg, silMat, fins.length), cm2 = new THREE.InstancedMesh(fg, capMat, fins.length);
    fins.forEach(([x, z, h], k) => {
      const ry = Math.atan2(x, 600) * 0.7;
      fm.setMatrixAt(k, mat(x, -1, z, 1.8, h, 80, ry));
      cm2.setMatrixAt(k, mat(x, h - 1, z, 1.9, 0.9, 80, ry));
      if (k % 5 === 0) addLight(x, h + 0.5, z + 38, 0xff4030, 2, R());
    });
    scene.add(fm, cm2);
    
    const fan = new THREE.Group();
    const fb = new Builder();
    for (let k = 0; k < 9; k++) fb.add(CBOX, 0x252b48, new THREE.Matrix4().makeRotationZ((k / 9) * Math.PI * 2).multiply(new THREE.Matrix4().makeTranslation(0, 33, 0)).multiply(new THREE.Matrix4().makeRotationY(0.5)).multiply(new THREE.Matrix4().makeScale(16, 50, 1.4)));
    fb.add(new THREE.CylinderGeometry(9, 9, 6, 12).rotateX(Math.PI / 2), 0x2c3254);
    const blades = fb.mesh(silMat); fan.add(blades);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(64, 3.5, 4, 40), capMat);
    fan.add(frame);
    fan.position.set(215, 40, -560); fan.scale.setScalar(1.15); fan.rotation.y = -0.35; scene.add(fan);
    addLight(215, 117, -560, 0xff4030, 3, 0.3);
    updaters.push((t, a, dt) => { blades.rotation.z -= dt * 0.18; });
  }

  // ---- finalize merged meshes
  scene.add(lit.mesh(litMat));
  scene.add(glo.mesh(glowMat));
  {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(lights.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(lights.c, 3));
    g.setAttribute('aSize', new THREE.Float32BufferAttribute(lights.s, 1));
    g.setAttribute('aPhase', new THREE.Float32BufferAttribute(lights.ph, 1));
    const pts = new THREE.Points(g, pointMaterial()); pts.frustumCulled = false; scene.add(pts);
  }
  {
    const pm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), glowQuadMaterial(0xffffff, 0.3), pools.length);
    pools.forEach(([x, y, z, r, cr, cg, cb], k) => { pm.setMatrixAt(k, mat(x, y, z, r * 2, 1, r * 2)); pm.setColorAt(k, new THREE.Color(cr, cg, cb)); });
    pm.frustumCulled = false; scene.add(pm);
  }
  const bm = new THREE.InstancedMesh(BOX, buildingMaterial(), B.length);
  const info = new Float32Array(B.length * 4);
  B.forEach((b, k) => { bm.setMatrixAt(k, mat(b.x, b.y, b.z, b.w, b.h, b.d, b.ry)); info.set([b.seed, b.dens, b.dist, b.tint], k * 4); });
  bm.geometry = BOX.clone(); bm.geometry.setAttribute('aInfo', new THREE.InstancedBufferAttribute(info, 4));
  bm.frustumCulled = false; scene.add(bm);

  // ---- district selection outlines
  const outlines = DISTRICTS.map((d) => {
    const [x0, z0, x1, z1] = d.bounds, w = 1.1, y = 0.12;
    const parts = [[(x0 + x1) / 2, z0, x1 - x0, w], [(x0 + x1) / 2, z1, x1 - x0, w], [x0, (z0 + z1) / 2, w, z1 - z0], [x1, (z0 + z1) / 2, w, z1 - z0]]
      .map(([cx, cz, sx, sz]) => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).applyMatrix4(mat(cx, y, cz, sx, 1, sz)));
    const fill = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).applyMatrix4(mat((x0 + x1) / 2, 0.1, (z0 + z1) / 2, x1 - x0, 1, z1 - z0));
    const m = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshBasicMaterial({ color: 0x6fe0d6, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    const f = new THREE.Mesh(fill, new THREE.MeshBasicMaterial({ color: 0x6fe0d6, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    scene.add(m, f);
    return { m, f, o: 0 };
  });

  // ---- moving systems
  const packets = new Packets(scene, 160, R);
  const kv = new ArcFlow(scene, {
    count: 80, R, lift: 13, speed: [0.3, 0.5], colA: 0xffb060, colB: 0x7ff0e4, size: 4, streak: 0.28,
    pick: () => [prefillTops[Math.floor(R() * prefillTops.length)], decodeTops[Math.floor(R() * decodeTops.length)]],
  });
  const projRoofs = B.filter((b) => b.dist === D_PROJ && b.dens > 0 && b.h < 9).map((b) => new V3(b.x, b.y + b.h + 0.3, b.z));
  const chat = new ArcFlow(scene, {
    count: 26, R, lift: 3, speed: [0.5, 0.9], colA: 0x6fe0d6, colB: 0xffc080, size: 2, streak: 0.1,
    pick: () => { const r = projRoofs[Math.floor(R() * projRoofs.length)]; return R() < 0.5 ? [r, chatTop, false] : [chatTop, r, true]; },
  });

  return {
    districts: DISTRICTS, sublabels, packets, kv, chat, cycles, outlines, sky,
    update(t, dt, alpha) {
      U.uTime.value = t;
      U.uPacket.value = alpha;
      packets.update(dt, alpha);
      kv.update(dt, alpha);
      chat.update(dt, alpha);
      for (const f of updaters) f(t, alpha, dt);
    },
    setOutline(idx, hover, active, dt) {
      outlines.forEach((o, k) => {
        const d = DISTRICTS[k];
        const target = d.idx === hover ? 0.95 : d.idx === active ? 0.32 : 0.1;
        o.o += (target - o.o) * Math.min(1, dt * 8);
        o.m.material.opacity = o.o; o.f.material.opacity = o.o * 0.06;
        o.m.visible = o.f.visible = o.o > 0.01;
      });
    },
  };
}
