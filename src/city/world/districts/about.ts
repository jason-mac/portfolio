import * as THREE from 'three';
import { D_ABOUT, tc } from '../../config';
import { canvasTex, onFontsReady } from '../../gfx/textures';
import type { CityCtx } from '../context';

/** About: the home block. Jason's place, the court, the gym, a clan war base and the houses around them. */
export function buildAbout(ctx: CityCtx) {
  const {
    scene,
    R,
    lit,
    glo,
    lines,
    addB,
    addLight,
    addPool,
    mark,
    updaters,
    sublabels,
  } = ctx;
  mark([1, 8], [0, 8], [2, 8], [0, 7], [1, 7], [2, 7], [0, 9], [1, 9], [2, 9]);
  {
    // Jason's place
    const x = tc(1),
      z = tc(8);
    addB(x, z, 5, 5, 10, D_ABOUT, 5, 0.5);
    addB(x + 0.8, z - 0.8, 1.4, 1.4, 1.2, D_ABOUT, 5, 0, 10);
    glo.box(x - 1.2, 8.75, z + 2.52, 1.4, 0.7, 0.06, 0xffc070);
    glo.box(x - 1.2, 8.75, z + 2.54, 0.5, 0.35, 0.06, 0x7fd8ff);
    for (let k = 0; k < 7; k++)
      addLight(
        x - 2.3 + k * 0.75,
        10.3 + Math.sin(k) * 0.12,
        z + 2.3,
        [0xffb060, 0xffd080, 0x6fe0d6][k % 3],
        2
      );
    lines.seg([x - 2.4, 10.6, z + 2.3], [x + 2.4, 10.6, z + 2.3], 0x3a3028);
    // basketball court
    const bx = tc(0),
      bz = tc(8);
    for (const s of [-1, 1]) {
      lit.box(bx + s * 4.6, 0, bz, 0.2, 3, 0.2, 0x4a4e60);
      lit.box(bx + s * 4.3, 2.6, bz, 0.08, 1.0, 1.4, 0xd8d4c8);
      glo.box(bx + s * 4.1, 2.75, bz, 0.45, 0.06, 0.45, 0xff7030);
    }
    for (const [sx, sz] of [
      [-1, -1],
      [1, 1],
    ]) {
      lit.box(bx + sx * 4.4, 0, bz + sz * 3.2, 0.25, 5.5, 0.25, 0x3a3e52);
      addLight(bx + sx * 4.2, 5.5, bz + sz * 3.0, 0xffe6b0, 3);
    }
    addPool(bx, bz, 5.5, [1, 0.8, 0.5]);
    const ball = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.28, 0),
      new THREE.MeshLambertMaterial({
        color: 0xff7a30,
        flatShading: true,
        emissive: 0x401800,
      })
    );
    scene.add(ball);
    updaters.push((t) => {
      const P = 3.2,
        k = Math.floor(t / P),
        u = (t % P) / P,
        s = k % 2 ? -1 : 1;
      let bxp, by;
      if (u < 0.55) {
        const w = u / 0.55;
        bxp = -1.5 + w * 3.4;
        by = 0.28 + Math.abs(Math.sin(w * Math.PI * 4)) * 1.1;
      } else if (u < 0.85) {
        const w = (u - 0.55) / 0.3;
        bxp = 1.9 + w * 2.2;
        by = 1.4 + Math.sin(w * Math.PI) * 2.6 + w * 1.4;
      } else {
        const w = (u - 0.85) / 0.15;
        bxp = 4.1;
        by = 2.8 - w * 2.5;
      }
      ball.position.set(bx + s * bxp, by, bz + Math.sin(t) * 0.4);
      ball.rotation.x = t * 5;
    });
    // gym
    const gx = tc(2),
      gz = tc(8);
    addB(gx, gz, 7.4, 5.2, 4.2, D_ABOUT, 5, 0.95);
    const gym = canvasTex(96, 32, (g) => {
      g.fillStyle = '#120a10';
      g.fillRect(0, 0, 96, 32);
      g.strokeStyle = '#ff8a3a';
      g.lineWidth = 2;
      g.strokeRect(1, 1, 94, 30);
      g.fillStyle = '#ffb867';
      g.font = "bold 24px 'Silkscreen', monospace";
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('GYM', 48, 17);
    });
    gym.minFilter = THREE.NearestFilter;
    gym.generateMipmaps = false;
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 1.4),
      new THREE.MeshBasicMaterial({ map: gym })
    );
    sign.position.set(gx, 5.1, gz + 2.0);
    scene.add(sign);
    lit
      .box(gx - 1.6, 4.2, gz + 1.9, 0.15, 0.6, 0.15, 0x333)
      .box(gx + 1.6, 4.2, gz + 1.9, 0.15, 0.6, 0.15, 0x333);
    onFontsReady(gym);
    // houses + trees
    // clan war base (tile 2,9): stone wall ring, a keep with a banner, a cannon that fires, a pile of loot
    const cx = tc(2),
      cz = tc(9),
      wallC = 0x6d6a72,
      wallD = 0x4d4a54;
    lit.box(cx, 0, cz, 9.6, 0.12, 9.6, 0x1f3a28);
    for (const s of [-1, 1]) {
      lit
        .box(cx, 0, cz + s * 3.9, 8.2, 0.9, 0.6, wallC)
        .box(cx + s * 3.9, 0, cz, 0.6, 0.9, 8.2, wallC);
      for (let k = -3; k <= 3; k++)
        lit
          .box(cx + k * 1.2, 0.9, cz + s * 3.9, 0.45, 0.35, 0.6, wallD)
          .box(cx + s * 3.9, 0.9, cz + k * 1.2, 0.6, 0.35, 0.45, wallD);
    }
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      lit.box(cx + sx * 3.9, 0, cz + sz * 3.9, 1.1, 1.6, 1.1, wallD);
      glo.box(cx + sx * 3.9, 1.6, cz + sz * 3.9, 0.25, 0.35, 0.25, 0xffa040);
      addLight(cx + sx * 3.9, 2.1, cz + sz * 3.9, 0xff9a40, 2.6);
    }
    lit.box(cx - 0.8, 0.12, cz - 0.9, 2.8, 3.4, 2.8, 0x8a8078);
    lit.prism(cx - 0.8, 3.52, cz - 0.9, 3, 1.5, 3, 0x7a3036);
    lit.box(cx - 0.8, 5, cz - 0.9, 0.1, 1.8, 0.1, 0x333333);
    glo.box(cx - 0.3, 6, cz - 0.9, 1, 0.65, 0.05, 0xff8a3a);
    for (const wx of [-1.4, -0.2])
      glo.box(cx + wx, 1.7, cz + 0.52, 0.4, 0.6, 0.06, 0xffc070);
    addLight(cx - 0.3, 6.3, cz - 0.9, 0xff8a3a, 2);
    glo.box(cx - 0.8, 0.12, cz + 0.52, 0.8, 1.2, 0.06, 0xffb060);
    // cannon on a timber mount, aimed out over the wall; the muzzle light blinks like it's firing
    const cnx = cx + 1.9,
      cnz = cz + 1.7;
    lit.box(cnx, 0.12, cnz, 1.1, 0.45, 1.1, 0x5a3a22);
    lit.cbox(
      cnx + 0.25,
      0.85,
      cnz + 0.35,
      0.36,
      0.36,
      1.5,
      0x26262c,
      0.6,
      -0.35
    );
    addLight(cnx + 0.72, 1.15, cnz + 1.05, 0xffa040, 2.6, 0.15);
    // loot: gold bars stacked by the keep
    for (let k = 0; k < 6; k++)
      glo.box(
        cx - 2.6 + (k % 3) * 0.42,
        0.12 + Math.floor(k / 3) * 0.2,
        cz + 1.6 + (k % 2) * 0.1,
        0.38,
        0.18,
        0.22,
        0xffc840
      );
    addLight(cx - 2.2, 0.6, cz + 1.7, 0xffd060, 2);
    addPool(cx, cz, 5, [1, 0.8, 0.45]);
    for (const [i, j] of [
      [0, 7],
      [1, 7],
      [2, 7],
      [0, 9],
      [1, 9],
    ]) {
      for (const [sx, sz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        if (R() < 0.15) {
          lit
            .cone(tc(i) + sx * 2.2, 0, tc(j) + sz * 2.2, 1.2, 3, 5, 0x1d3a3a)
            .box(
              tc(i) + sx * 2.2,
              0,
              tc(j) + sz * 2.2,
              0.3,
              0.6,
              0.3,
              0x2a1e18
            );
          continue;
        }
        const w = 2.6 + R() * 0.8,
          d = 2.6 + R() * 0.8,
          h = 2.1 + R() * 1.2,
          ry = R() < 0.5 ? 0 : Math.PI / 2;
        const hx = tc(i) + sx * 2.25,
          hz = tc(j) + sz * 2.25;
        addB(hx, hz, w, d, h, D_ABOUT, 5, 0.45);
        lit.prism(
          hx,
          h,
          hz,
          ry ? d + 0.3 : w + 0.3,
          1.3,
          ry ? w + 0.3 : d + 0.3,
          [0x3a2228, 0x2c2436, 0x40282a][Math.floor(R() * 3)],
          ry
        );
        if (R() < 0.5)
          lit.cone(
            tc(i) + sx * 4.1,
            0,
            tc(j) - sz * 0.1,
            0.8,
            2.2,
            5,
            0x1d3a3a
          );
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
}
