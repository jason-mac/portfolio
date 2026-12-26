import * as THREE from 'three';
import { D_WORK, tc } from '../../config';
import { Builder, LineBuilder } from '../../gfx/geometry';
import type { CityCtx } from '../context';

/** Work: the inference district. Prefill towers, decode blocks, the router plaza, the KV store, the tt-mlir refinery and the Amazon site. */
export function buildWork(ctx: CityCtx) {
  const {
    scene,
    R,
    lit,
    glo,
    litMat,
    addB,
    addLight,
    addPool,
    roofStuff,
    mark,
    updaters,
    sublabels,
  } = ctx;
  const prefillTops: THREE.Vector3[] = [],
    decodeTops: THREE.Vector3[] = [];
  mark(
    [3, 4],
    [3, 5],
    [4, 4],
    [4, 5],
    [5, 4],
    [6, 4],
    [5, 5],
    [6, 5],
    [3, 6],
    [4, 6],
    [6, 6]
  );
  for (const j of [4, 5])
    for (const [dx, dz] of [
      [-2.2, -2.2],
      [2.2, -2.2],
      [-2.2, 2.2],
      [2.2, 2.2],
    ]) {
      const h = 17 + R() * 5,
        x = tc(3) + dx,
        z = tc(j) + dz;
      addB(x, z, 3.5, 3.5, h, D_WORK, 1, 0.9);
      addB(x, z, 2.3, 2.3, 1.2, D_WORK, 1, 0, h);
      prefillTops.push(new THREE.Vector3(x, h + 1.4, z));
      addLight(x + 1.2, h + 1.25, z + 1.2, 0xffa040, 2);
    }
  for (const i of [5, 6])
    for (const j of [4, 5])
      for (const [dx, dz] of [
        [-2.7, -2.7],
        [2.7, -2.7],
        [-2.7, 2.7],
        [2.7, 2.7],
        [0, 0],
      ]) {
        const h = 5.5 + R() * 3.2,
          x = tc(i) + dx,
          z = tc(j) + dz;
        addB(x, z, 2.4, 2.4, h, D_WORK, 2, 0.8);
        decodeTops.push(new THREE.Vector3(x, h + 0.2, z));
      }
  {
    // router plaza with a beacon tower
    const x = tc(4),
      z = tc(4);
    lit.cyl(x, 0, z, 1.9, 2.3, 2.6, 8, 0x1e2440);
    glo.cyl(x, 2.6, z, 2.0, 2.0, 0.35, 8, 0x2fb5ac);
    lit.cyl(x, 2.95, z, 0.6, 1.2, 7, 6, 0x252b4a);
    glo.cyl(x, 9.9, z, 0.55, 0.55, 0.5, 6, 0x6fe0d6);
    addLight(x, 11.2, z, 0x6fe0d6, 3, 0.2);
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      addB(x + sx * 3.6, z + sz * 3.6, 1.4, 1.4, 1.3, D_WORK, 2, 0.6);
    }
    addPool(x, z, 7, [0.2, 0.7, 0.66]);
  }
  {
    // global KV store: a memory warehouse (prefix caching)
    const x = tc(4),
      z = tc(5);
    roofStuff(addB(x, z - 0.8, 7.6, 5.4, 3.6, D_WORK, 3, 0.35));
    addB(x - 2.4, z + 3.1, 2.6, 1.8, 2.2, D_WORK, 0, 0.5);
    addB(x + 2.4, z + 3.1, 2.6, 1.8, 1.6, D_WORK, 0, 0.5);
  }
  {
    // tt-mlir works: a refinery that lowers code stage by stage
    const x = tc(3),
      z = tc(6);
    for (const [dx, dz] of [
      [-2.4, -2.2],
      [2.2, -2.4],
      [-2.2, 2.4],
      [2.4, 2.2],
    ]) {
      lit.cyl(x + dx, 0, z + dz, 1.5, 1.5, 4.2, 8, 0x2b3150);
      lit.cyl(x + dx, 4.2, z + dz, 0.4, 1.5, 0.8, 8, 0x343a5c);
      addLight(x + dx + 1.0, 3.6, z + dz + 1.0, 0xffb060, 2);
    }
    lit.box(x, 2.6, z, 5.2, 0.35, 0.35, 0x40466a);
    lit.box(x, 3.1, z, 0.35, 0.35, 5.2, 0x40466a);
    lit.box(x + 3, 3.1, z, 6.0, 0.35, 0.35, 0x40466a);
    const sx = tc(4) - 3.2;
    [8.5, 6.4, 4.4, 2.6].forEach((h, k) =>
      addB(sx + k * 2.05, z, 2.05, 5.2 - k * 0.5, h, D_WORK, 0, 0.75)
    );
    addB(tc(4) + 3.2, z + 2.5, 2.2, 2.2, 1.6, D_WORK, 0, 0.6);
  }
  const crane = new THREE.Group();
  {
    // Amazon site: under construction (incoming)
    const x = tc(6),
      z = tc(6);
    addB(x - 0.8, z - 0.5, 6, 6, 3.2, D_WORK, 6, 0);
    const sc = new LineBuilder();
    const x0 = x - 3.8,
      x1 = x + 2.2,
      z0 = z - 3.5,
      z1 = z + 2.5;
    for (let y = 3.2; y <= 11.2; y += 2)
      sc.poly(
        [
          [x0, y, z0],
          [x1, y, z0],
          [x1, y, z1],
          [x0, y, z1],
        ],
        0x8a6a40,
        true
      );
    for (const [a, b] of [
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
    ])
      sc.seg([a, 3.2, b], [a, 11.2, b], 0x8a6a40);
    for (let k = 0; k < 4; k++)
      sc.seg([x0 + k * 2, 3.2, z1], [x0 + k * 2 + 2, 5.2, z1], 0x5a4a38);
    scene.add(sc.mesh(new THREE.LineBasicMaterial({ vertexColors: true })));
    for (const [a, b, w, d] of [
      [x, z - 4.3, 8.6, 0.15],
      [x, z + 4.3, 8.6, 0.15],
      [x - 4.3, z, 0.15, 8.6],
      [x + 4.3, z, 0.15, 8.6],
    ])
      lit.box(a, 0, b, w, 0.7, d, 0x6a4a22);
    const cx = x + 3.4,
      cz = z + 3.4,
      H = 17;
    lit.box(cx, 0, cz, 0.8, H, 0.8, 0x8a6a2a);
    lit.box(cx, 0, cz, 1.8, 0.6, 1.8, 0x3a3a40);
    const jb = new Builder();
    jb.box(-2.5, 0, 0, 15, 0.45, 0.55, 0xb08030);
    jb.box(-9, -0.6, 0, 2.6, 1.3, 1.1, 0x4a4a52);
    jb.box(0, 0.5, 0, 1.4, 1.2, 1.2, 0x9a7a3a);
    const jm = jb.mesh(litMat);
    crane.add(jm);
    const cable = new LineBuilder();
    cable.seg([4, 0, 0], [4, -9, 0], 0x707080);
    crane.add(cable.mesh(new THREE.LineBasicMaterial({ vertexColors: true })));
    const load = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.7, 0.7),
      litMat.clone()
    );
    load.material.vertexColors = false;
    load.material.color.set(0x7a3a2a);
    load.position.set(4, -9.3, 0);
    crane.add(load);
    const tipL = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 0.35, 0.35),
      new THREE.MeshBasicMaterial({ color: 0xff3a2a })
    );
    tipL.position.set(4.9, 0.4, 0);
    crane.add(tipL);
    crane.position.set(cx, H, cz);
    scene.add(crane);
    addLight(cx, H + 1.6, cz, 0xff3a2a, 3, 0.5);
    addPool(x - 1, z, 5.5, [1, 0.7, 0.35]);
    updaters.push((t) => {
      crane.rotation.y = 2.4 + Math.sin(t * 0.12) * 0.7;
      tipL.visible = Math.sin(t * 3) > 0;
    });
    sublabels.work = [
      {
        t: 'Prefill <em>×8</em>',
        s: 'compute-bound towers',
        p: [tc(3), 24, tc(4) + 6],
      },
      {
        t: 'Decode <em>×20</em>',
        s: 'memory-bound blocks',
        p: [tc(5) + 6, 11, tc(4) + 6],
      },
      { t: 'Router plaza', s: 'request routing', p: [tc(4), 13, tc(4)] },
      {
        t: 'Global KV store',
        s: 'prefix-cache snapshots',
        p: [tc(4), 6, tc(5)],
      },
      {
        t: 'tt-mlir works',
        s: 'PyTorch/JAX → silicon',
        p: [tc(3) + 3, 11, tc(6)],
      },
      {
        t: 'Amazon <em>· Incoming</em>',
        s: 'AI Agent Labs, coming soon',
        p: [cx, H + 3, cz],
        card: 'card-amzn',
      },
    ];
  }
  return { prefillTops, decodeTops };
}
