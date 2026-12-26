// Everything between and beyond the districts: filler blocks, rooftop neon, street lamps and the horizon.
import * as THREE from 'three';
import { D_CON, D_EDU, D_PROJ, N, districtAt, sl, tc } from '../config';
import { Builder, CBOX, LineBuilder, mat } from '../gfx/geometry';
import { canvasTex, onFontsReady } from '../gfx/textures';
import type { Bldg, CityCtx } from './context';

/** Generic city blocks on every tile no district claimed. */
export function fillRemainingTiles(ctx: CityCtx) {
  const { special, filler } = ctx;
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      if (special.has(i + ',' + j)) continue;
      const d = districtAt(i, j);
      filler(
        i,
        j,
        d === D_PROJ ? 0.5 : d === D_EDU ? 0.55 : d === D_CON ? 0.6 : 1
      );
    }
}

/** Rooftop neon: the stack, on the tallest roof of each tile, turned toward the home camera. */
export function addRooftopNeon(ctx: CityCtx) {
  const { scene, B, lit, addLight, addPool, updaters } = ctx;
  {
    // text, tile (i, j), colour, scale, and whether it flickers
    const SIGNS: [string, number, number, string, number, number?][] = [
      ['C++', 3, 8, '#ffb867', 1.6],
      ['CUDA', 1, 6, '#9be05a', 1.5],
      ['RUST', 3, 9, '#ff7a4a', 1.3, 1],
      ['PYTHON', 2, 5, '#ffd36a', 1.2],
      ['PYTORCH', 5, 8, '#ff8a50', 1.25],
      ['MLIR', 6, 7, '#6fe0d6', 1.2],
      ['C', 4, 9, '#6fe0d6', 1.2],
      ['SQL', 7, 6, '#7fc8ff', 1.05, 1],
      ['LINUX', 8, 5, '#ffd36a', 1],
      ['DOCKER', 5, 2, '#7fc8ff', 1],
      ['K8S', 3, 2, '#9aa8ff', 1],
      ['SLURM', 7, 4, '#6fe0d6', 0.95],
      ['MPI', 6, 9, '#ffb867', 1],
    ];
    const camX = -39,
      camZ = 120;
    for (const [txt, i, j, col, sc, flicker] of SIGNS) {
      let roof: Bldg | null = null;
      for (const b of B)
        if (
          !b.ry &&
          Math.abs(b.x - tc(i)) < 5.5 &&
          Math.abs(b.z - tc(j)) < 5.5 &&
          (!roof || b.y + b.h > roof.y + roof.h)
        )
          roof = b;
      if (!roof) continue;
      const W = (txt.length * 1.25 + 1.4) * sc,
        H = 2 * sc,
        top = roof.y + roof.h,
        cy = top + 0.7 * sc + H / 2;
      const ry = Math.atan2(camX - roof.x, camZ - roof.z),
        cs = Math.cos(ry),
        sn = Math.sin(ry);
      const tex = canvasTex(Math.round((64 * W) / H), 64, (g, w, h) => {
        g.fillStyle = '#090c16';
        g.fillRect(0, 0, w, h);
        g.globalAlpha = 0.55;
        g.strokeStyle = col;
        g.lineWidth = 3;
        g.strokeRect(3, 3, w - 6, h - 6);
        g.globalAlpha = 1;
        g.font = "bold 40px 'Silkscreen', monospace";
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.shadowColor = col;
        g.shadowBlur = 14;
        g.fillStyle = col;
        g.fillText(txt, w / 2, h / 2 + 2);
        g.shadowBlur = 0;
      });
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      onFontsReady(tex);
      const m = new THREE.MeshBasicMaterial({ map: tex });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(W, H), m);
      p.position.set(roof.x + sn * 0.16, cy, roof.z + cs * 0.16);
      p.rotation.y = ry;
      scene.add(p);
      lit.box(
        roof.x,
        cy - H / 2 - 0.1,
        roof.z,
        W + 0.3,
        H + 0.2,
        0.25,
        0x1a1c28,
        ry
      );
      for (const s of [-0.35, 0.35])
        lit.box(
          roof.x + cs * s * W,
          top,
          roof.z - sn * s * W,
          0.18,
          cy - H / 2 - top,
          0.18,
          0x2a2e40,
          ry
        );
      const c3 = new THREE.Color(col);
      for (const s of [-0.5, 0.5])
        addLight(
          roof.x + cs * s * W + sn * 0.3,
          cy + H / 2 + 0.1,
          roof.z - sn * s * W + cs * 0.3,
          c3.getHex(),
          1.6 * sc
        );
      addPool(
        roof.x,
        roof.z,
        Math.min(roof.w, roof.d) * 0.5,
        [c3.r * 0.5, c3.g * 0.5, c3.b * 0.5],
        top + 0.02
      );
      if (flicker)
        updaters.push((t) => {
          const f = (t * 0.37 + i) % 7;
          m.color.setScalar(f < 0.12 || (f > 0.2 && f < 0.26) ? 0.25 : 1);
        });
    }
  }
}

/** A lamp on alternating sides of every block, each with its pool of light. */
export function addStreetLamps(ctx: CityCtx) {
  const { scene, addLight, addPool } = ctx;
  const lampLines = new LineBuilder();
  for (let k = 0; k <= N; k++)
    for (let m = 0; m < N; m++) {
      for (const vert of [true, false]) {
        let side = m % 2 ? 1.35 : -1.35;
        if (k === 0) side = 1.35;
        if (k === N) side = -1.35;
        const a = sl(k) + side,
          b = sl(m) + 6;
        const [x, z] = vert ? [a, b] : [b, a];
        lampLines.seg([x, 0, z], [x, 1.7, z], 0x2c3048);
        addLight(x, 1.75, z, 0xffb35a, 2);
        addPool(x, z, 3.1);
      }
    }
  scene.add(
    lampLines.mesh(new THREE.LineBasicMaterial({ vertexColors: true }))
  );
}

/** Heatsink mountains and the giant fan on the horizon. */
export function buildHorizon(ctx: CityCtx) {
  const { scene, R, addLight, updaters } = ctx;
  {
    const fins = [],
      fg = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    for (let x = -620; x <= 620; x += 7.5) {
      const ridge =
        34 +
        50 * Math.exp(-Math.pow((x - 60) / 150, 2)) +
        30 * Math.exp(-Math.pow((x + 260) / 100, 2)) +
        8 * Math.sin(x * 0.05) +
        R() * 4;
      fins.push([x, -480 - Math.pow(x / 40, 2) * 0.7, ridge]);
    }
    const silMat = new THREE.MeshBasicMaterial({ color: 0x0b0e22, fog: false });
    const capMat = new THREE.MeshBasicMaterial({ color: 0x2a3160, fog: false });
    const fm = new THREE.InstancedMesh(fg, silMat, fins.length),
      cm2 = new THREE.InstancedMesh(fg, capMat, fins.length);
    fins.forEach(([x, z, h], k) => {
      const ry = Math.atan2(x, 600) * 0.7;
      fm.setMatrixAt(k, mat(x, -1, z, 1.8, h, 80, ry));
      cm2.setMatrixAt(k, mat(x, h - 1, z, 1.9, 0.9, 80, ry));
      if (k % 5 === 0) addLight(x, h + 0.5, z + 38, 0xff4030, 2, R());
    });
    scene.add(fm, cm2);

    const fan = new THREE.Group();
    const fb = new Builder();
    for (let k = 0; k < 9; k++)
      fb.add(
        CBOX,
        0x252b48,
        new THREE.Matrix4()
          .makeRotationZ((k / 9) * Math.PI * 2)
          .multiply(new THREE.Matrix4().makeTranslation(0, 33, 0))
          .multiply(new THREE.Matrix4().makeRotationY(0.5))
          .multiply(new THREE.Matrix4().makeScale(16, 50, 1.4))
      );
    fb.add(
      new THREE.CylinderGeometry(9, 9, 6, 12).rotateX(Math.PI / 2),
      0x2c3254
    );
    const blades = fb.mesh(silMat);
    fan.add(blades);
    const frame = new THREE.Mesh(
      new THREE.TorusGeometry(64, 3.5, 4, 40),
      capMat
    );
    fan.add(frame);
    fan.position.set(215, 40, -560);
    fan.scale.setScalar(1.15);
    fan.rotation.y = -0.35;
    scene.add(fan);
    addLight(215, 117, -560, 0xff4030, 3, 0.3);
    updaters.push((t, a, dt) => {
      blades.rotation.z -= dt * 0.18;
    });
  }
}
