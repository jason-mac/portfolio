import * as THREE from 'three';
import { D_PROJ, tc } from '../../config';
import { BOX, LineBuilder, mat } from '../../gfx/geometry';
import { buildingMaterial } from '../../gfx/materials';
import { ease } from '../../math';
import { LightCycles } from '../../sim/light-cycles';
import type { CityCtx } from '../context';

/** Projects: three landmarks. The chat server radio tower, the Lua VM call stack and the Tron arena. */
export function buildProjects(ctx: CityCtx) {
  const {
    scene,
    R,
    lit,
    glo,
    addB,
    addLight,
    addPool,
    mark,
    updaters,
    sublabels,
  } = ctx;
  mark([1, 1], [2, 0], [0, 2]);
  const chatTop = new THREE.Vector3(tc(1), 31, tc(1));
  const rings: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>[] = [];
  {
    // chat server: a radio tower that pulses with open sockets
    const x = tc(1),
      z = tc(1);
    addB(x, z, 5.5, 5.5, 2.2, D_PROJ, 0, 0.7);
    lit.cone(x, 2.2, z, 2.1, 29, 4, 0x2a3050, Math.PI / 4);
    const lb = new LineBuilder();
    const leg = (y: number) => 2.1 * (1 - (y - 2.2) / 29) + 0.15;
    for (let y = 2.2; y < 28; y += 2.6) {
      const r0 = leg(y),
        r1 = leg(y + 2.6);
      const c0 = [
          [-r0, -r0],
          [r0, -r0],
          [r0, r0],
          [-r0, r0],
        ],
        c1 = [
          [-r1, -r1],
          [r1, -r1],
          [r1, r1],
          [-r1, r1],
        ];
      for (let k = 0; k < 4; k++) {
        const a = c0[k],
          b = c1[(k + 1) % 4],
          a2 = c0[(k + 1) % 4],
          b2 = c1[k];
        lb.seg(
          [x + a[0], y, z + a[1]],
          [x + b[0], y + 2.6, z + b[1]],
          0x6a7aa8
        );
        lb.seg(
          [x + a2[0], y, z + a2[1]],
          [x + b2[0], y + 2.6, z + b2[1]],
          0x6a7aa8
        );
        lb.seg(
          [x + a[0], y, z + a[1]],
          [x + b2[0], y + 2.6, z + b2[1]],
          0x8a9ac8
        );
      }
    }
    lb.seg([x, 31, z], [x, 37, z], 0x8a9ac8);
    scene.add(lb.mesh(new THREE.LineBasicMaterial({ vertexColors: true })));
    lit.box(x, 12, z, 2.6, 0.4, 2.6, 0x3a4266);
    lit.box(x, 22, z, 1.9, 0.4, 1.9, 0x3a4266);
    glo.box(x, 29.4, z, 1.1, 1.6, 1.1, 0x5fd6cc);
    addLight(x, 37.4, z, 0xff3a2a, 3, 0.1);
    addLight(x + 1.3, 12.5, z + 1.3, 0xffb060, 2);
    addLight(x - 0.95, 22.5, z + 0.95, 0xffb060, 2);
    for (let k = 0; k < 3; k++) {
      const g = new THREE.BufferGeometry().setFromPoints(
        Array.from(
          { length: 49 },
          (_, i) =>
            new THREE.Vector3(
              Math.cos((i / 48) * Math.PI * 2),
              0,
              Math.sin((i / 48) * Math.PI * 2)
            )
        )
      );
      const m = new THREE.Line(
        g,
        new THREE.LineBasicMaterial({
          color: 0x6fe0d6,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        })
      );
      m.position.set(x, 30, z);
      scene.add(m);
      rings.push(m);
    }
    updaters.push((t, a) =>
      rings.forEach((m, k) => {
        const p = (t * 0.35 + k / 3) % 1;
        const s = 1 + p * 16;
        m.scale.set(s, 1, s);
        m.position.y = 30 - p * 6;
        m.material.opacity = Math.pow(1 - p, 1.6) * a;
      })
    );
  }
  {
    // Lua VM: a tower that pushes and pops call frames
    const x = tc(2),
      z = tc(0);
    addB(x, z, 7.2, 7.2, 1.4, D_PROJ, 7, 0.6);
    addB(x - 2.9, z + 2.9, 1.2, 1.2, 4, D_PROJ, 7, 0.5);
    const g = BOX.clone();
    const MAXF = 8;
    g.setAttribute(
      'aInfo',
      new THREE.InstancedBufferAttribute(
        new Float32Array(
          Array.from({ length: MAXF }, (_, k) => [
            k * 7.3 + 3,
            0.75,
            D_PROJ,
            7,
          ]).flat()
        ),
        4
      )
    );
    const m = new THREE.InstancedMesh(g, buildingMaterial(), MAXF);
    m.frustumCulled = false;
    scene.add(m);
    const sp = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-1, 0, -1),
        new THREE.Vector3(1, 0, -1),
        new THREE.Vector3(1, 0, 1),
        new THREE.Vector3(-1, 0, 1),
      ]),
      new THREE.LineBasicMaterial({
        color: 0xffb867,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    scene.add(sp);
    const FH = 2.4,
      base = 1.4;
    const slot = (k: number) => ({
      y: base + k * FH,
      w: 6.4 - k * 0.45,
      ry: (k % 2 ? 1 : -1) * 0.08 * k,
    });
    const ops = [1, 1, 1, -1, 1, 1, -1, 1, -1, -1, -1, 1, -1, -1];
    const st = { depth: 4, op: 0, t: 0, phase: 'hold', dir: 0 };
    updaters.push((t, a, dt) => {
      st.t += dt;
      if (st.phase === 'hold' && st.t > 0.7) {
        st.phase = 'move';
        st.t = 0;
        st.dir = ops[st.op];
        st.op = (st.op + 1) % ops.length;
        if (st.dir < 0 && st.depth <= 1) st.dir = 1;
        if (st.dir > 0 && st.depth >= MAXF) st.dir = -1;
      }
      let moving = -1,
        u = 0;
      if (st.phase === 'move') {
        u = Math.min(1, st.t / 0.9);
        moving = st.dir > 0 ? st.depth : st.depth - 1;
        if (u >= 1) {
          st.depth += st.dir;
          st.phase = 'hold';
          st.t = 0;
          moving = -1;
        }
      }
      for (let k = 0; k < MAXF; k++) {
        const s = slot(k);
        let y = s.y,
          sc = 1;
        if (k === moving) {
          const e = ease(u);
          if (st.dir > 0) {
            y = s.y + (1 - e) * 7;
            sc = Math.min(1, e * 1.6 + 0.2);
          } else {
            y = s.y + e * 7;
            sc = Math.max(0.001, 1 - e);
          }
        } else if (k >= st.depth) sc = 0.0001;
        m.setMatrixAt(
          k,
          mat(
            x,
            y,
            z,
            s.w * sc,
            (FH - 0.22) * Math.max(sc, 0.0001),
            s.w * sc,
            s.ry
          )
        );
      }
      m.instanceMatrix.needsUpdate = true;
      const topK = moving >= 0 && st.dir > 0 ? moving : st.depth - 1;
      const sTop = slot(Math.max(0, topK));
      const ty = base + (topK + 1) * FH - 0.1;
      sp.position.set(x, ty + 0.35, z);
      sp.scale.set(sTop.w * 0.62, 1, sTop.w * 0.62);
      sp.rotation.y = sTop.ry;
      sp.material.opacity = (0.6 + 0.4 * Math.sin(t * 5)) * a;
    });
    addPool(x, z, 6.5, [0.45, 0.55, 1.0]);
  }
  let cycles: LightCycles;
  {
    // Tron arena: two light cycles on a RISC-V-sized grid
    const x = tc(0),
      z = tc(2),
      hw = 3.9;
    for (const [a, b, w, d] of [
      [x, z - hw - 0.15, hw * 2 + 0.6, 0.3],
      [x, z + hw + 0.15, hw * 2 + 0.6, 0.3],
      [x - hw - 0.15, z, 0.3, hw * 2 + 0.6],
      [x + hw + 0.15, z, 0.3, hw * 2 + 0.6],
    ]) {
      lit.box(a, 0, b, w, 0.9, d, 0x232a48);
      glo.box(a, 0.9, b, w, 0.08, d, 0x1f8a86);
    }
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      lit.box(x + sx * 4.3, 0, z + sz * 4.3, 0.35, 6.5, 0.35, 0x30365a);
      glo.box(x + sx * 4.1, 6.4, z + sz * 4.1, 0.9, 0.35, 0.9, 0xffe0b0);
      addLight(x + sx * 4.1, 6.4, z + sz * 4.1, 0xfff0d0, 3);
    }
    addPool(x, z, 6, [0.5, 0.55, 0.7]);
    cycles = new LightCycles(scene, x, z, 3.75, R);
    updaters.push((t, a, dt) => cycles.update(Math.min(dt, 0.05), a));
  }
  sublabels.projects = [
    {
      t: 'Chat server',
      s: 'Rust · Axum · WebSockets',
      p: [tc(1), 39, tc(1)],
      card: 'card-chat',
    },
    {
      t: 'Lua VM',
      s: 'C++ · call stack',
      p: [tc(2), 23, tc(0)],
      card: 'card-lua',
    },
    {
      t: 'Tron arena',
      s: 'C · RISC-V · FPGA',
      p: [tc(0), 9, tc(2)],
      card: 'card-tron',
    },
  ];
  return { chatTop, cycles };
}
