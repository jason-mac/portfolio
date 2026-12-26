// Two light cycles racing on a grid, leaving walls (a nod to the RISC-V Tron project).
import * as THREE from 'three';

type XZ = [number, number];

interface Cycle {
  col: THREE.Color;
  pos: Float32Array;
  clr: Float32Array;
  g: THREE.BufferGeometry;
  bike: THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
  /** Where the wall turns, in world units. */
  corners: XZ[];
  ix: number;
  iz: number;
  /** Heading, an index into D. */
  dir: number;
  /** Progress into the next cell. */
  prog: number;
  alive: boolean;
}

/** Headings: +x, +z, -x, -z. */
const D = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

export class LightCycles {
  private readonly R: () => number;
  private readonly cx: number;
  private readonly cz: number;
  /** Cells per side. */
  private readonly G: number;
  private readonly cell: number;
  private readonly half: number;
  /** Wall segments per cycle. */
  private readonly cap: number;
  readonly group: THREE.Group;
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly cycles: Cycle[];
  /** Which cells a wall covers. */
  private occ!: Uint8Array;
  /** Walls fade out after a crash. */
  private fade = 1;
  /** Seconds left in the crash pause, or 0 while racing. */
  private crash = 0;

  constructor(
    scene: THREE.Scene,
    cx: number,
    cz: number,
    half: number,
    R: () => number
  ) {
    this.R = R;
    this.cx = cx;
    this.cz = cz;
    this.G = Math.floor((half * 2) / 0.5);
    this.cell = 0.5;
    this.half = half;
    this.cap = 240;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    this.cycles = [
      new THREE.Color(1.0, 0.6, 0.22),
      new THREE.Color(0.32, 0.95, 0.86),
    ].map((col) => {
      const pos = new Float32Array(this.cap * 18),
        clr = new Float32Array(this.cap * 18);
      const g = new THREE.BufferGeometry();
      g.setAttribute(
        'position',
        new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)
      );
      g.setAttribute(
        'color',
        new THREE.BufferAttribute(clr, 3).setUsage(THREE.DynamicDrawUsage)
      );
      const m = new THREE.Mesh(g, this.mat);
      m.frustumCulled = false;
      this.group.add(m);
      const bike = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.3, 0.26),
        new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(1.1) })
      );
      this.group.add(bike);
      return {
        col,
        pos,
        clr,
        g,
        bike,
        corners: [],
        ix: 0,
        iz: 0,
        dir: 0,
        prog: 0,
        alive: true,
      };
    });
    this.reset();
  }

  private wx(ix: number) {
    return this.cx - this.half + this.cell * (ix + 0.5);
  }
  private wz(iz: number) {
    return this.cz - this.half + this.cell * (iz + 0.5);
  }

  /** A fresh race: empty grid, both cycles back at their starts. */
  private reset() {
    this.occ = new Uint8Array(this.G * this.G);
    this.fade = 1;
    this.crash = 0;
    const G = this.G,
      mid = Math.floor(G / 2);
    const starts = [
      [2, mid - 1, 0],
      [G - 3, mid, 2],
    ];
    this.cycles.forEach((c, k) => {
      [c.ix, c.iz, c.dir] = starts[k];
      c.prog = 0;
      c.corners = [[this.wx(c.ix), this.wz(c.iz)]];
      c.alive = true;
      this.occ[c.iz * G + c.ix] = 1;
    });
  }

  private free(ix: number, iz: number) {
    return (
      ix >= 0 &&
      iz >= 0 &&
      ix < this.G &&
      iz < this.G &&
      !this.occ[iz * this.G + ix]
    );
  }

  update(dt: number, alpha: number) {
    if (this.crash > 0) {
      this.crash -= dt;
      this.fade = Math.max(0, this.crash / 1.2);
      if (this.crash <= 0) this.reset();
    } else {
      for (const c of this.cycles) {
        c.prog += dt * 7;
        while (c.prog >= 1 && this.crash <= 0) {
          c.prog -= 1;
          c.ix += D[c.dir][0];
          c.iz += D[c.dir][1];
          this.occ[c.iz * this.G + c.ix] = 1;
          const opts = [c.dir, (c.dir + 1) % 4, (c.dir + 3) % 4].filter((d) =>
            this.free(c.ix + D[d][0], c.iz + D[d][1])
          );
          if (!opts.length) {
            this.crash = 1.2;
            break;
          }
          let nd =
            opts[0] === c.dir && this.R() < 0.8
              ? c.dir
              : opts[Math.floor(this.R() * opts.length)];
          // look one step further to avoid trivial dead ends
          if (opts.length > 1) {
            const room = (d: number) => {
              let n = 0;
              for (let s = 1; s < 5; s++) {
                if (this.free(c.ix + D[d][0] * s, c.iz + D[d][1] * s)) n++;
                else break;
              }
              return n;
            };
            if (room(nd) < 2)
              nd = opts.reduce(
                (best, d) => (room(d) > room(best) ? d : best),
                nd
              );
          }
          if (nd !== c.dir) {
            c.corners.push([this.wx(c.ix), this.wz(c.iz)]);
            c.dir = nd;
          }
        }
      }
    }
    for (const c of this.cycles) {
      const hx =
        this.wx(c.ix) + D[c.dir][0] * this.cell * (this.crash > 0 ? 0 : c.prog);
      const hz =
        this.wz(c.iz) + D[c.dir][1] * this.cell * (this.crash > 0 ? 0 : c.prog);
      const pts: XZ[] = [...c.corners, [hx, hz]];
      let q = 0;
      const a = alpha * this.fade;
      const y0 = 0.08,
        y1 = 0.55;
      for (let i = 0; i < pts.length - 1 && q < this.cap; i++, q++) {
        const [x0, z0] = pts[i],
          [x1, z1] = pts[i + 1];
        c.pos.set(
          [
            x0,
            y0,
            z0,
            x1,
            y0,
            z1,
            x1,
            y1,
            z1,
            x0,
            y0,
            z0,
            x1,
            y1,
            z1,
            x0,
            y1,
            z0,
          ],
          q * 18
        );
        const lo = 0.55 * a,
          hi = 0.18 * a;
        for (let v = 0; v < 6; v++) {
          const top = v === 2 || v === 4 || v === 5;
          const k = top ? hi : lo;
          c.clr.set([c.col.r * k, c.col.g * k, c.col.b * k], q * 18 + v * 3);
        }
      }
      c.g.setDrawRange(0, q * 6);
      c.g.attributes.position.needsUpdate = true;
      c.g.attributes.color.needsUpdate = true;
      c.bike.position.set(hx, 0.2, hz);
      c.bike.rotation.y = -Math.atan2(D[c.dir][1], D[c.dir][0]);
      c.bike.visible = this.fade > 0.3 && alpha > 0.1;
    }
  }
}
