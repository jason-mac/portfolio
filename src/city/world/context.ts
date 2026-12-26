// Shared state while the city is built: merged-mesh builders, light lists and the building list.
import * as THREE from 'three';
import { districtAt, tc } from '../config';
import { Builder, LineBuilder } from '../gfx/geometry';
import { rng } from '../rng';

export type Updater = (t: number, alpha: number, dt: number) => void;

/** A small label floating over a landmark; card scrolls the panel to that card, href opens a link. */
export interface Sublabel {
  t: string;
  s: string;
  p: THREE.Vector3Tuple;
  card?: string;
  href?: string;
}

/** One building: an instance of the windowed-box shader. */
export interface Bldg {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  dist: number;
  tint: number;
  dens: number;
  y: number;
  ry: number;
  seed: number;
}

/** A pool of light on the ground: x, y, z, radius, r, g, b. */
export type Pool = [number, number, number, number, number, number, number];
export type RGB = [number, number, number];

export interface CityCtx {
  scene: THREE.Scene;
  /** The one seeded random stream. Call order is part of the city's look, so keep it stable. */
  R: () => number;
  updaters: Updater[];
  sublabels: Record<string, Sublabel[]>;
  litMat: THREE.MeshLambertMaterial;
  glowMat: THREE.MeshBasicMaterial;
  /** Shaded parts, merged into one mesh at the end. */
  lit: Builder;
  /** Self-lit parts (signs, glowing windows, water), merged into one mesh at the end. */
  glo: Builder;
  lines: LineBuilder;
  lights: { p: number[]; c: number[]; s: number[]; ph: number[] };
  addLight(
    x: number,
    y: number,
    z: number,
    color: THREE.ColorRepresentation,
    size?: number,
    phase?: number
  ): void;
  pools: Pool[];
  addPool(x: number, z: number, r: number, col?: RGB, y?: number): void;
  B: Bldg[];
  addB(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    dist: number,
    tint?: number,
    dens?: number,
    y?: number,
    ry?: number
  ): Bldg;
  /** Rooftop clutter and the odd antenna. */
  roofStuff(b: Bldg): void;
  /** A generic city block on tile (i, j). */
  filler(i: number, j: number, hScale?: number): void;
  /** Tiles a district has claimed ("i,j"); fillers skip them. */
  special: Set<string>;
  mark(...tiles: [number, number][]): void;
}

export function createCtx(scene: THREE.Scene): CityCtx {
  const R = rng(20261216);
  const updaters: Updater[] = [];
  const sublabels: Record<string, Sublabel[]> = {};
  const litMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true,
  });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const lit = new Builder(),
    glo = new Builder(),
    lines = new LineBuilder();
  const lights: CityCtx['lights'] = { p: [], c: [], s: [], ph: [] };
  const addLight: CityCtx['addLight'] = (
    x,
    y,
    z,
    color,
    size = 2,
    phase = -1
  ) => {
    const c = new THREE.Color(color);
    lights.p.push(x, y, z);
    lights.c.push(c.r, c.g, c.b);
    lights.s.push(size);
    lights.ph.push(phase);
  };
  const pools: Pool[] = [];
  const addPool: CityCtx['addPool'] = (
    x,
    z,
    r,
    col = [1, 0.62, 0.28],
    y = 0.05
  ) => pools.push([x, y, z, r, ...col]);
  const B: Bldg[] = [];
  const addB: CityCtx['addB'] = (
    x,
    z,
    w,
    d,
    h,
    dist,
    tint = 0,
    dens = 0.5,
    y = 0,
    ry = 0
  ) => {
    B.push({ x, z, w, d, h, dist, tint, dens, y, ry, seed: R() * 100 });
    return B[B.length - 1];
  };
  const roofStuff = (b: Bldg) => {
    if (b.h < 3.5 || b.ry) return;
    const n = R() < 0.65 ? 1 + Math.floor(R() * 2) : 0;
    for (let k = 0; k < n; k++) {
      const w = 0.7 + R() * 0.7,
        d = 0.7 + R() * 0.7;
      addB(
        b.x + (R() - 0.5) * (b.w - w - 0.6),
        b.z + (R() - 0.5) * (b.d - d - 0.6),
        w,
        d,
        0.4 + R() * 0.6,
        b.dist,
        b.tint,
        0,
        b.y + b.h
      );
    }
    if (b.h > 13 && R() < 0.7) {
      const top = b.y + b.h + 2.5 + R() * 3;
      lines.seg([b.x, b.y + b.h, b.z], [b.x, top, b.z], 0x3a4060);
      addLight(b.x, top, b.z, 0xff4030, 2, R());
    }
  };
  const filler = (i: number, j: number, hScale = 1) => {
    const cx = tc(i),
      cz = tc(j),
      dist = districtAt(i, j);
    const cf = 1 - Math.min(1, Math.hypot(cx, cz) / 85);
    const hmax = (4.5 + 11 * cf) * hScale;
    const p = R();
    if (p < 0.33) {
      const pw = 6.6 + R() * 1.4,
        pd = 6.6 + R() * 1.4,
        ph = 1.6 + R() * 1.2;
      roofStuff(addB(cx, cz, pw, pd, ph, dist, 0, 0.55));
      const t = addB(
        cx + (R() - 0.5) * 1.5,
        cz + (R() - 0.5) * 1.5,
        3.2 + R() * 1.6,
        3.2 + R() * 1.6,
        hmax * (0.75 + R() * 0.55),
        dist,
        0,
        0.5 + R() * 0.25,
        ph
      );
      roofStuff(t);
    } else if (p < 0.72) {
      for (const [sx, sz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        if (R() < 0.12) continue;
        const w = 3.2 + R() * 0.8,
          d = 3.2 + R() * 0.8;
        roofStuff(
          addB(
            cx + sx * 2.25,
            cz + sz * 2.25,
            w,
            d,
            1.8 + R() * hmax * 0.85,
            dist,
            0,
            0.35 + R() * 0.4
          )
        );
      }
    } else {
      const alongX = R() < 0.5;
      const h1 = 2.5 + R() * hmax * 0.5;
      roofStuff(
        alongX
          ? addB(cx, cz - 2.3, 8.2, 3.6, h1, dist, 0, 0.5)
          : addB(cx - 2.3, cz, 3.6, 8.2, h1, dist, 0, 0.5)
      );
      for (const s of [-1, 1]) {
        const h = 2 + R() * hmax * 0.9;
        roofStuff(
          alongX
            ? addB(cx + s * 2.2, cz + 2.3, 3.5, 3.5, h, dist, 0, 0.45)
            : addB(cx + 2.3, cz + s * 2.2, 3.5, 3.5, h, dist, 0, 0.45)
        );
      }
    }
  };
  const special = new Set<string>();
  const mark = (...ts: [number, number][]) =>
    ts.forEach(([i, j]) => special.add(i + ',' + j));
  return {
    scene,
    R,
    updaters,
    sublabels,
    litMat,
    glowMat,
    lit,
    glo,
    lines,
    lights,
    addLight,
    pools,
    addPool,
    B,
    addB,
    roofStuff,
    filler,
    special,
    mark,
  };
}
