// Particles that arc between endpoints (KV handoffs, chat messages).
import * as THREE from 'three';
import { pointMaterial } from '../gfx/materials';

/** Where the next particle goes: from a to b; flip runs the colour ramp backwards. */
export type ArcPick = () => [THREE.Vector3, THREE.Vector3, boolean?];

export interface ArcFlowOptions {
  count: number;
  pick: ArcPick;
  /** Range of speeds, in trips per second. */
  speed?: [number, number];
  /** How high the arc rises above the higher end. */
  lift?: number;
  colA: THREE.ColorRepresentation;
  colB: THREE.ColorRepresentation;
  size?: number;
  /** Trail length, as a fraction of the trip. */
  streak?: number;
  R: () => number;
}

interface Arc {
  a: THREE.Vector3;
  b: THREE.Vector3;
  /** The control point of the curve. */
  c: THREE.Vector3;
  flip: boolean;
  /** Progress, 0 to 1. */
  t: number;
  v: number;
}

export class ArcFlow {
  readonly count: number;
  private readonly pick: ArcPick;
  private readonly speed: [number, number];
  private readonly lift: number;
  private readonly streak: number;
  private readonly R: () => number;
  /** Trips finished (the HUD's token rate). */
  arrivals = 0;
  private readonly colA: THREE.Color;
  private readonly colB: THREE.Color;
  private readonly items: Arc[] = [];
  private readonly SEG = 6;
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

  constructor(
    scene: THREE.Scene,
    {
      count,
      pick,
      speed = [0.35, 0.6],
      lift = 8,
      colA,
      colB,
      size = 3,
      streak = 0.08,
      R,
    }: ArcFlowOptions
  ) {
    this.count = count;
    this.pick = pick;
    this.speed = speed;
    this.lift = lift;
    this.streak = streak;
    this.R = R;
    this.colA = new THREE.Color(colA);
    this.colB = new THREE.Color(colB);
    this.lp = new Float32Array(count * 6 * this.SEG);
    this.lc = new Float32Array(count * 6 * this.SEG);
    this.hp = new Float32Array(count * 3);
    this.hc = new Float32Array(count * 3);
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
      new THREE.BufferAttribute(new Float32Array(count).fill(size), 1)
    );
    hg.setAttribute(
      'aPhase',
      new THREE.BufferAttribute(new Float32Array(count).fill(-1), 1)
    );
    this.heads = new THREE.Points(hg, pointMaterial());
    this.lines.frustumCulled = this.heads.frustumCulled = false;
    for (let i = 0; i < count; i++) {
      const it = { t: R() } as Arc;
      this.reset(it);
      it.t = R();
      this.items.push(it);
    }
    scene.add(this.lines, this.heads);
  }

  /** Start a new trip. */
  private reset(it: Arc) {
    const [a, b, flip] = this.pick();
    it.a = a;
    it.b = b;
    it.flip = !!flip;
    it.t = 0;
    it.v = this.speed[0] + this.R() * (this.speed[1] - this.speed[0]);
    it.c = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    it.c.y = Math.max(a.y, b.y) + this.lift * (0.7 + this.R() * 0.6);
  }

  /** The point at progress t along the curve, into out. */
  private at(it: Arc, t: number, out: THREE.Vector3) {
    const u = 1 - t;
    return out.set(
      u * u * it.a.x + 2 * u * t * it.c.x + t * t * it.b.x,
      u * u * it.a.y + 2 * u * t * it.c.y + t * t * it.b.y,
      u * u * it.a.z + 2 * u * t * it.c.z + t * t * it.b.z
    );
  }

  update(dt: number, alpha: number) {
    const A = new THREE.Vector3(),
      B = new THREE.Vector3(),
      c = new THREE.Color();
    this.items.forEach((it, i) => {
      it.t += it.v * dt;
      if (it.t >= 1) {
        this.arrivals++;
        this.reset(it);
      }
      const k = it.flip ? 1 - it.t : it.t;
      c.copy(this.colA)
        .lerp(this.colB, k)
        .multiplyScalar(alpha * Math.min(1, it.t * 6, (1 - it.t) * 10));
      const SEG = this.SEG;
      for (let q = 0; q < SEG; q++) {
        const t0 = Math.max(0, it.t - (this.streak * q) / SEG),
          t1 = Math.max(0, it.t - (this.streak * (q + 1)) / SEG);
        this.at(it, t0, A);
        this.at(it, t1, B);
        const f0 = Math.pow(1 - q / SEG, 1.5),
          f1 = Math.pow(1 - (q + 1) / SEG, 1.5);
        const o = (i * SEG + q) * 6;
        this.lp.set([A.x, A.y, A.z, B.x, B.y, B.z], o);
        this.lc.set(
          [c.r * f0, c.g * f0, c.b * f0, c.r * f1, c.g * f1, c.b * f1],
          o
        );
      }
      this.at(it, it.t, A);
      this.hp.set([A.x, A.y, A.z], i * 3);
      this.hc.set([c.r, c.g, c.b], i * 3);
    });
    for (const o of [this.lines, this.heads]) {
      o.geometry.attributes.position.needsUpdate = true;
      o.geometry.attributes.color.needsUpdate = true;
    }
  }
}
