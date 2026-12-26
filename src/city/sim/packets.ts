// Network-on-chip traffic: packets drive the street grid as light trails, and one can be steered.
import * as THREE from 'three';
import { DRIVE, HALF, N, PITCH, sl } from '../config';
import { mat } from '../gfx/geometry';
import { glowQuadMaterial, pointMaterial } from '../gfx/materials';

/** A junction, or a grid heading, as (x, z) in street units. */
export type GridPt = [number, number];
/** A straight run in the right-hand lane: from (x0, z0) to (x1, z1), heading (dx, dz). */
type Run = [number, number, number, number, number, number];

export interface Packet {
  id: number;
  col: THREE.Color;
  /** The route as straight runs, with their lengths and the total. */
  pts: Run[];
  lens: number[];
  total: number;
  /** Distance travelled along the route. */
  s: number;
  speed: number;
  /** Trail points, newest first. */
  hist: THREE.Vector3[];
  /** Distance since the last trail point. */
  acc: number;
  pos: THREE.Vector3;
  dir: THREE.Vector3;
  /** The junctions the current route runs between. */
  from: GridPt;
  to: GridPt;
  hops: number;
  /** Steered by you, not the router. */
  manual: boolean;
  /** Where you asked to turn at the next junction. */
  want: GridPt | null;
  /** Grid heading while steered. */
  head: GridPt;
  /** Router speed, restored when you let go. */
  base: number;
  /** Paused where it is. */
  hold: boolean;
}

export class Packets {
  private readonly R: () => number;
  /** Trail points per packet. */
  private readonly T = 11;
  readonly n: number;
  readonly list: Packet[] = [];
  /** Packets that reached their router (the HUD's packet rate). */
  delivered = 0;
  /** Called when a steered packet reaches a junction. */
  onJunction: ((p: Packet, a: number, b: number) => void) | null = null;
  private readonly lp: Float32Array;
  private readonly lc: Float32Array;
  private readonly hp: Float32Array;
  private readonly hc: Float32Array;
  private readonly lines: THREE.LineSegments<
    THREE.BufferGeometry,
    THREE.LineBasicMaterial
  >;
  private readonly heads: THREE.Points<
    THREE.BufferGeometry,
    THREE.ShaderMaterial
  >;
  private readonly glow: THREE.InstancedMesh<
    THREE.PlaneGeometry,
    THREE.ShaderMaterial
  >;

  constructor(scene: THREE.Scene, count: number, R: () => number) {
    this.R = R;
    this.n = count;
    const T = this.T;
    this.lp = new Float32Array(count * T * 2 * 3);
    this.lc = new Float32Array(count * T * 2 * 3);
    const lg = new THREE.BufferGeometry();
    lg.setAttribute(
      'position',
      new THREE.BufferAttribute(this.lp, 3).setUsage(THREE.DynamicDrawUsage)
    );
    lg.setAttribute(
      'color',
      new THREE.BufferAttribute(this.lc, 3).setUsage(THREE.DynamicDrawUsage)
    );
    this.lines = new THREE.LineSegments(
      lg,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    this.lines.frustumCulled = false;
    this.hp = new Float32Array(count * 3);
    this.hc = new Float32Array(count * 3);
    const hg = new THREE.BufferGeometry();
    hg.setAttribute(
      'position',
      new THREE.BufferAttribute(this.hp, 3).setUsage(THREE.DynamicDrawUsage)
    );
    hg.setAttribute(
      'color',
      new THREE.BufferAttribute(this.hc, 3).setUsage(THREE.DynamicDrawUsage)
    );
    hg.setAttribute(
      'aSize',
      new THREE.BufferAttribute(new Float32Array(count).fill(3), 1)
    );
    hg.setAttribute(
      'aPhase',
      new THREE.BufferAttribute(new Float32Array(count).fill(-1), 1)
    );
    this.heads = new THREE.Points(hg, pointMaterial());
    this.heads.frustumCulled = false;
    const quad = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.glow = new THREE.InstancedMesh(
      quad,
      glowQuadMaterial(0xffffff, 0.55),
      count
    );
    this.glow.frustumCulled = false;
    for (let i = 0; i < count; i++) {
      const amber = R() < 0.22;
      const p: Packet = {
        id: i,
        col: amber
          ? new THREE.Color(1.0, 0.66, 0.3)
          : new THREE.Color(0.32, 0.95, 0.86),
        pts: [],
        lens: [],
        total: 0,
        s: 0,
        speed: 8 + R() * 7,
        hist: [],
        acc: 0,
        pos: new THREE.Vector3(),
        dir: new THREE.Vector3(1, 0, 0),
        from: [0, 0],
        to: [0, 0],
        hops: 0,
        manual: false,
        want: null,
        head: [1, 0],
        base: 0,
        hold: false,
      };
      const a = Math.floor(R() * 11),
        b = Math.floor(R() * 11);
      this.route(p, a, b);
      p.s = R() * p.total * 0.9;
      this.sample(p, p.s, p.pos);
      for (let k = 0; k < T; k++) p.hist.push(p.pos.clone());
      this.glow.setColorAt(i, p.col);
      this.list.push(p);
    }
    scene.add(this.lines, this.heads, this.glow);
  }

  /** A new random route from junction (a, b): along x, then along z, at least 3 blocks. */
  private route(p: Packet, a: number, b: number) {
    const R = this.R;
    let c: number, d: number;
    do {
      c = Math.floor(R() * 11);
      d = Math.floor(R() * 11);
    } while ((c === a && d === b) || Math.abs(c - a) + Math.abs(d - b) < 3);
    const raw = [
      [sl(a), sl(b)],
      [sl(c), sl(b)],
      [sl(c), sl(d)],
    ].filter(
      (q, i, arr) => i === 0 || q[0] !== arr[i - 1][0] || q[1] !== arr[i - 1][1]
    );
    p.pts = [];
    p.lens = [];
    p.total = 0;
    p.from = [a, b];
    p.to = [c, d];
    p.hops = Math.abs(c - a) + Math.abs(d - b);
    for (let i = 0; i < raw.length - 1; i++) {
      const [x0, z0] = raw[i],
        [x1, z1] = raw[i + 1];
      const L = Math.hypot(x1 - x0, z1 - z0),
        dx = (x1 - x0) / L,
        dz = (z1 - z0) / L;
      const ox = -dz * 0.65,
        oz = dx * 0.65; // drive on the right
      p.pts.push([x0 + ox, z0 + oz, x1 + ox, z1 + oz, dx, dz]);
      p.lens.push(L);
      p.total += L;
    }
    p.s = 0;
  }

  // ---- steering: a driven packet runs one block at a time and turns where it is told at each junction

  /** A straight run in grid units from (ga, gb) to junction (a, b), heading (hx, hz). */
  private leg(
    p: Packet,
    ga: number,
    gb: number,
    a: number,
    b: number,
    hx: number,
    hz: number
  ) {
    const ox = -hz * 0.65,
      oz = hx * 0.65;
    const x0 = sl(ga) + ox,
      z0 = sl(gb) + oz,
      x1 = sl(a) + ox,
      z1 = sl(b) + oz;
    const L = Math.max(1e-3, Math.hypot(x1 - x0, z1 - z0));
    p.pts = [[x0, z0, x1, z1, hx, hz]];
    p.lens = [L];
    p.total = L;
    p.s = 0;
    p.to = [a, b];
    p.head = [hx, hz];
  }

  /** Take the wheel: cut the current route at the next junction ahead. */
  drive(p: Packet) {
    if (p.manual) return;
    let acc = 0,
      i = 0;
    while (i < p.pts.length - 1 && p.s > acc + p.lens[i]) acc += p.lens[i++];
    const q = p.pts[i],
      f = Math.min(1, Math.max(0, (p.s - acc) / p.lens[i]));
    const hx = Math.round(q[4]),
      hz = Math.round(q[5]);
    const gx = (q[0] + hz * 0.65 + (q[2] - q[0]) * f + HALF) / PITCH; // undo the lane offset
    const gz = (q[1] - hx * 0.65 + (q[3] - q[1]) * f + HALF) / PITCH;
    const ahead = (g: number, h: number) =>
      Math.min(
        N,
        Math.max(
          0,
          h > 0
            ? Math.ceil(g + 0.1)
            : h < 0
              ? Math.floor(g - 0.1)
              : Math.round(g)
        )
      );
    p.manual = true;
    p.want = null;
    p.base = p.speed;
    p.speed = DRIVE;
    p.from = [Math.round(gx), Math.round(gz)];
    this.leg(p, gx, gz, ahead(gx, hx), ahead(gz, hz), hx, hz);
  }

  /** Hand it back to the router: it finishes this block, then picks a random route again. */
  release(p: Packet) {
    p.hold = false;
    if (!p.manual) return;
    p.manual = false;
    p.want = null;
    p.speed = p.base;
  }

  /** At junction (a, b): the wanted way if the grid allows it, else straight, right, left, back. */
  private turn(p: Packet, a: number, b: number) {
    const [hx, hz] = p.head,
      w = p.want;
    p.want = null;
    for (const o of [w, [hx, hz], [-hz, hx], [hz, -hx], [-hx, -hz]]) {
      if (!o) continue;
      const na = a + o[0],
        nb = b + o[1];
      if (na < 0 || na > N || nb < 0 || nb > N) continue;
      p.from = [a, b];
      this.leg(p, a, b, na, nb, o[0], o[1]);
      return;
    }
  }

  /** The point at distance s along the route, into out; also sets the packet's direction. */
  private sample(p: Packet, s: number, out: THREE.Vector3) {
    let acc = 0;
    for (let i = 0; i < p.pts.length; i++) {
      const L = p.lens[i];
      if (s <= acc + L || i === p.pts.length - 1) {
        const f = Math.min(1, Math.max(0, (s - acc) / L)),
          q = p.pts[i];
        out.set(q[0] + (q[2] - q[0]) * f, 0.4, q[1] + (q[3] - q[1]) * f);
        p.dir.set(q[4], 0, q[5]);
        return out;
      }
      acc += L;
    }
    return out;
  }

  update(dt: number, alpha: number) {
    const T = this.T,
      SP = 0.75;
    for (const p of this.list) {
      const step = p.hold ? 0 : p.speed * dt; // a paused packet waits where it is
      p.s += step;
      if (p.s >= p.total) {
        const [c, d] = p.to;
        const over = p.s - p.total;
        if (p.manual) {
          this.turn(p, c, d);
          p.s = over;
          if (this.onJunction) this.onJunction(p, c, d);
        } else {
          this.delivered++;
          this.route(p, c, d);
          p.s = over;
        }
      }
      this.sample(p, p.s, p.pos);
      p.acc += step;
      while (p.acc >= SP) {
        p.acc -= SP;
        p.hist.pop();
        p.hist.unshift(p.pos.clone());
      }
      const base = p.id * T * 6;
      let prev = p.pos;
      for (let k = 0; k < T; k++) {
        const nx = p.hist[k];
        const o = base + k * 6;
        this.lp[o] = prev.x;
        this.lp[o + 1] = prev.y;
        this.lp[o + 2] = prev.z;
        this.lp[o + 3] = nx.x;
        this.lp[o + 4] = nx.y;
        this.lp[o + 5] = nx.z;
        const i0 = Math.pow(1 - k / T, 1.6) * alpha,
          i1 = Math.pow(1 - (k + 1) / T, 1.6) * alpha;
        this.lc[o] = p.col.r * i0;
        this.lc[o + 1] = p.col.g * i0;
        this.lc[o + 2] = p.col.b * i0;
        this.lc[o + 3] = p.col.r * i1;
        this.lc[o + 4] = p.col.g * i1;
        this.lc[o + 5] = p.col.b * i1;
        prev = nx;
      }
      const h = p.id * 3;
      this.hp[h] = p.pos.x;
      this.hp[h + 1] = p.pos.y + 0.05;
      this.hp[h + 2] = p.pos.z;
      this.hc[h] = Math.min(1, p.col.r * 1.25) * alpha;
      this.hc[h + 1] = Math.min(1, p.col.g * 1.25) * alpha;
      this.hc[h + 2] = Math.min(1, p.col.b * 1.25) * alpha;
      this.glow.setMatrixAt(
        p.id,
        mat(p.pos.x, 0.07, p.pos.z, 3.4 * alpha + 0.001, 1, 3.4 * alpha + 0.001)
      );
    }
    this.lines.geometry.attributes.position.needsUpdate = true;
    this.lines.geometry.attributes.color.needsUpdate = true;
    this.heads.geometry.attributes.position.needsUpdate = true;
    this.heads.geometry.attributes.color.needsUpdate = true;
    this.glow.instanceMatrix.needsUpdate = true;
  }
}
