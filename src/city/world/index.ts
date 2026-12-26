// Builds Silicon City into a scene and returns what the app animates and picks.
//
// Everything draws from one seeded random stream, in build order, so the steps below must keep their
// order: moving one changes the whole city. Material creation order also sets the draw order.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { D_PROJ, DISTRICTS } from '../config';
import { BOX, mat } from '../gfx/geometry';
import {
  buildingMaterial,
  glowQuadMaterial,
  pointMaterial,
} from '../gfx/materials';
import { U } from '../gfx/uniforms';
import { ArcFlow } from '../sim/arc-flow';
import { Packets } from '../sim/packets';
import { createCtx } from './context';
import { buildAbout } from './districts/about';
import { buildCompilers } from './districts/compilers';
import { buildContact } from './districts/contact';
import { buildEducation } from './districts/education';
import { buildProjects } from './districts/projects';
import { buildWork } from './districts/work';
import {
  addLights,
  buildGround,
  buildIORing,
  buildSea,
  buildSky,
} from './environment';
import {
  addRooftopNeon,
  addStreetLamps,
  buildHorizon,
  fillRemainingTiles,
} from './skyline';

export type World = ReturnType<typeof buildCity>;

/** A district's selection outline (m) and faint fill (f), with its current opacity (o). */
interface Outline {
  m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  f: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  o: number;
}

export function buildCity(scene: THREE.Scene) {
  const ctx = createCtx(scene);
  const {
    R,
    updaters,
    sublabels,
    lit,
    glo,
    litMat,
    glowMat,
    lights,
    pools,
    B,
  } = ctx;

  addLights(ctx);
  const sky = buildSky(ctx);
  buildSea(ctx);
  buildGround(ctx);
  buildIORing(ctx);

  const { prefillTops, decodeTops } = buildWork(ctx);
  const { chatTop, cycles } = buildProjects(ctx);
  buildEducation(ctx);
  buildAbout(ctx);
  buildContact(ctx);
  buildCompilers(ctx);

  fillRemainingTiles(ctx);
  addRooftopNeon(ctx);
  addStreetLamps(ctx);
  scene.add(
    ctx.lines.mesh(new THREE.LineBasicMaterial({ vertexColors: true }))
  );
  buildHorizon(ctx);

  // ---- finalize merged meshes
  scene.add(lit.mesh(litMat));
  scene.add(glo.mesh(glowMat));
  {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(lights.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(lights.c, 3));
    g.setAttribute('aSize', new THREE.Float32BufferAttribute(lights.s, 1));
    g.setAttribute('aPhase', new THREE.Float32BufferAttribute(lights.ph, 1));
    const pts = new THREE.Points(g, pointMaterial());
    pts.frustumCulled = false;
    scene.add(pts);
  }
  {
    const pm = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      glowQuadMaterial(0xffffff, 0.3),
      pools.length
    );
    pools.forEach(([x, y, z, r, cr, cg, cb], k) => {
      pm.setMatrixAt(k, mat(x, y, z, r * 2, 1, r * 2));
      pm.setColorAt(k, new THREE.Color(cr, cg, cb));
    });
    pm.frustumCulled = false;
    scene.add(pm);
  }
  const bm = new THREE.InstancedMesh(BOX, buildingMaterial(), B.length);
  const info = new Float32Array(B.length * 4);
  B.forEach((b, k) => {
    bm.setMatrixAt(k, mat(b.x, b.y, b.z, b.w, b.h, b.d, b.ry));
    info.set([b.seed, b.dens, b.dist, b.tint], k * 4);
  });
  bm.geometry = BOX.clone();
  bm.geometry.setAttribute(
    'aInfo',
    new THREE.InstancedBufferAttribute(info, 4)
  );
  bm.frustumCulled = false;
  scene.add(bm);

  // ---- district selection outlines
  const outlines: Outline[] = DISTRICTS.map((d) => {
    const [x0, z0, x1, z1] = d.bounds,
      w = 1.1,
      y = 0.12;
    const parts = [
      [(x0 + x1) / 2, z0, x1 - x0, w],
      [(x0 + x1) / 2, z1, x1 - x0, w],
      [x0, (z0 + z1) / 2, w, z1 - z0],
      [x1, (z0 + z1) / 2, w, z1 - z0],
    ].map(([cx, cz, sx, sz]) =>
      new THREE.PlaneGeometry(1, 1)
        .rotateX(-Math.PI / 2)
        .applyMatrix4(mat(cx, y, cz, sx, 1, sz))
    );
    const fill = new THREE.PlaneGeometry(1, 1)
      .rotateX(-Math.PI / 2)
      .applyMatrix4(
        mat((x0 + x1) / 2, 0.1, (z0 + z1) / 2, x1 - x0, 1, z1 - z0)
      );
    const m = new THREE.Mesh(
      mergeGeometries(parts),
      new THREE.MeshBasicMaterial({
        color: 0x6fe0d6,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    const f = new THREE.Mesh(
      fill,
      new THREE.MeshBasicMaterial({
        color: 0x6fe0d6,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    scene.add(m, f);
    return { m, f, o: 0 };
  });

  // ---- moving systems
  const packets = new Packets(scene, 160, R);
  const kv = new ArcFlow(scene, {
    count: 80,
    R,
    lift: 13,
    speed: [0.3, 0.5],
    colA: 0xffb060,
    colB: 0x7ff0e4,
    size: 4,
    streak: 0.28,
    pick: () => [
      prefillTops[Math.floor(R() * prefillTops.length)],
      decodeTops[Math.floor(R() * decodeTops.length)],
    ],
  });
  const projRoofs = B.filter(
    (b) => b.dist === D_PROJ && b.dens > 0 && b.h < 9
  ).map((b) => new THREE.Vector3(b.x, b.y + b.h + 0.3, b.z));
  const chat = new ArcFlow(scene, {
    count: 26,
    R,
    lift: 3,
    speed: [0.5, 0.9],
    colA: 0x6fe0d6,
    colB: 0xffc080,
    size: 2,
    streak: 0.1,
    pick: () => {
      const r = projRoofs[Math.floor(R() * projRoofs.length)];
      return R() < 0.5 ? [r, chatTop, false] : [chatTop, r, true];
    },
  });

  return {
    districts: DISTRICTS,
    sublabels,
    packets,
    kv,
    chat,
    cycles,
    outlines,
    sky,
    /** Advance everything that moves. alpha fades the traffic in during the intro. */
    update(t: number, dt: number, alpha: number) {
      U.uTime.value = t;
      U.uPacket.value = alpha;
      packets.update(dt, alpha);
      kv.update(dt, alpha);
      chat.update(dt, alpha);
      for (const f of updaters) f(t, alpha, dt);
    },
    /** Fade the district outlines toward their targets: bright when hovered, dim when open. */
    setOutline(hover: number, active: number, dt: number) {
      outlines.forEach((o, k) => {
        const d = DISTRICTS[k];
        const target = d.idx === hover ? 0.95 : d.idx === active ? 0.32 : 0.1;
        o.o += (target - o.o) * Math.min(1, dt * 8);
        o.m.material.opacity = o.o;
        o.f.material.opacity = o.o * 0.06;
        o.m.visible = o.f.visible = o.o > 0.01;
      });
    },
  };
}
