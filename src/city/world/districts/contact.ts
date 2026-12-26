import * as THREE from 'three';
import { D_CON, WALL, tc } from '../../config';
import { Builder } from '../../gfx/geometry';
import { CONTACT } from '../../../content/profile';
import type { CityCtx } from '../context';

/** Contact: the I/O harbor. Container stacks, gantry cranes, one pier per link and a lighthouse. */
export function buildContact(ctx: CityCtx) {
  const {
    scene,
    R,
    lit,
    glo,
    litMat,
    addB,
    addLight,
    addPool,
    mark,
    updaters,
    sublabels,
  } = ctx;
  mark([7, 9], [8, 9], [9, 9]);
  const piers: { p: THREE.Vector3Tuple; name: string[] }[] = [];
  const boats: THREE.Object3D[] = [];
  {
    for (const i of [7, 8, 9]) {
      const x = tc(i),
        z = tc(9);
      for (let r = 0; r < 3; r++)
        for (let c = 0; c < 3; c++) {
          const hgt = 1 + Math.floor(R() * 3);
          for (let l = 0; l < hgt; l++)
            lit.box(
              x - 2.8 + c * 2.8,
              l * 1.05,
              z - 3 + r * 1.6,
              2.5,
              1.0,
              1.3,
              [0x6a3428, 0x24485a, 0x6a5426, 0x343a5e, 0x2a5040][
                Math.floor(R() * 5)
              ]
            );
        }
      addB(x, z + 3.3, 8.4, 1.6, 1.4, D_CON, 0, 0.3);
      addPool(x, z, 4.5);
    }
    for (const gx of [tc(7) + 3, tc(9) - 2]) {
      // gantry cranes on the quay
      const z0 = tc(9) - 3.8,
        z1 = WALL + 3;
      lit
        .box(gx - 1.6, 0, z0, 0.4, 8, 0.4, 0x6a4a28)
        .box(gx + 1.6, 0, z0, 0.4, 8, 0.4, 0x6a4a28);
      lit
        .box(gx - 1.6, 0, z0 + 4, 0.4, 8, 0.4, 0x6a4a28)
        .box(gx + 1.6, 0, z0 + 4, 0.4, 8, 0.4, 0x6a4a28);
      lit
        .box(gx - 1.6, 8, (z0 + z1) / 2, 0.35, 0.45, z1 - z0 + 4, 0x7a5228)
        .box(gx + 1.6, 8, (z0 + z1) / 2, 0.35, 0.45, z1 - z0 + 4, 0x7a5228)
        .box(gx, 7.6, z0 + 6, 3.6, 0.9, 1.4, 0x8a6a3a);
      addLight(gx, 9, z1 + 1.8, 0xff4030, 2, R());
    }
    const pierX = [27, 37, 47, 57];
    const names = CONTACT.map((c) => [c.label, c.short, c.href]);
    pierX.forEach((px, k) => {
      const len = 20 + (k % 2) * 4,
        z0 = WALL,
        z1 = WALL + len;
      lit.box(px, 0.1, (z0 + z1) / 2, 2.4, 0.35, len, 0x2a2432);
      for (let zz = z0 + 2; zz < z1; zz += 3)
        lit
          .box(px - 1.1, -0.9, zz, 0.25, 1.1, 0.25, 0x1c1820)
          .box(px + 1.1, -0.9, zz, 0.25, 1.1, 0.25, 0x1c1820);
      lit.box(px, 0.45, z1 - 0.6, 0.3, 2.4, 0.3, 0x3a3a48);
      addLight(px, 3.0, z1 - 0.6, k === 3 ? 0x6fe0d6 : 0xffb060, 3);
      addPool(px, z1 + 1, 4.5, [1, 0.65, 0.3], -0.8);
      piers.push({ p: [px, 3.4, z1 - 0.6], name: names[k] });
      const bt = new Builder();
      bt.box(0, -0.2, 0, 1.6, 0.6, 3.8, 0x2a3350)
        .box(0, 0.4, -0.3, 1.1, 0.8, 1.4, 0xc8c0b0)
        .box(0, 1.2, -0.3, 0.2, 1.4, 0.2, 0x555);
      const boat = bt.mesh(litMat);
      boat.position.set(px + (k % 2 ? -2.8 : 2.8), -0.75, z1 - 5 - (k % 3) * 2);
      scene.add(boat);
      const bl = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.3, 0.05),
        new THREE.MeshBasicMaterial({ color: 0xffc070 })
      );
      bl.position.set(0, 0.55, 0.42);
      boat.add(bl);
      boats.push(boat);
    });
    updaters.push((t) =>
      boats.forEach((b, k) => {
        b.position.y = -0.75 + Math.sin(t * 1.1 + k * 2) * 0.12;
        b.rotation.z = Math.sin(t * 0.9 + k) * 0.05;
        b.rotation.x = Math.sin(t * 0.7 + k * 3) * 0.03;
      })
    );
    // lighthouse on a rock
    const lx = 84,
      lz = 84;
    lit
      .cyl(lx, -1, lz, 4.2, 5.6, 2.2, 6, 0x1d2030)
      .cyl(lx + 3, -1, lz - 2, 1.8, 2.6, 1.6, 5, 0x1a1d2a);
    const stripe = [0xd8cfc0, 0x7a2a2a];
    for (let k = 0; k < 6; k++)
      lit.cyl(
        lx,
        1.2 + k * 2,
        lz,
        1.55 - (k + 1) * 0.08,
        1.55 - k * 0.08,
        2,
        8,
        stripe[k % 2]
      );
    lit.cyl(lx, 13.2, lz, 1.9, 1.9, 0.3, 8, 0x2a2a35);
    glo.cyl(lx, 13.5, lz, 0.9, 0.9, 1.4, 8, 0xffe0a0);
    lit.cone(lx, 14.9, lz, 1.3, 1.6, 8, 0x2a2a35);
    addLight(lx, 14.2, lz, 0xffe8b0, 4);
    addPool(lx, lz, 9, [1, 0.8, 0.5], -0.8);
    const beamMat = new THREE.ShaderMaterial({
      uniforms: { uA: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uA; varying vec2 vUv; void main(){ float a = pow(vUv.y, 2.2) * uA; a = floor(a * 10.0) / 10.0; gl_FragColor = vec4(vec3(1.0, 0.86, 0.6) * a * 0.13, 1.0); }`,
    });
    const bg = new THREE.CylinderGeometry(0.4, 4.5, 58, 14, 1, true)
      .translate(0, -29, 0)
      .rotateZ(Math.PI / 2);
    const beam = new THREE.Group();
    beam.position.set(lx, 14.2, lz);
    const b1 = new THREE.Mesh(bg, beamMat),
      b2 = new THREE.Mesh(bg, beamMat);
    b2.rotation.y = Math.PI;
    beam.add(b1, b2);
    beam.rotation.z = -0.04;
    scene.add(beam);
    updaters.push((t, a) => {
      beam.rotation.y = t * 0.55;
      beamMat.uniforms.uA.value = a;
    });
    sublabels.contact = piers.map((pp) => ({
      t: pp.name[0],
      s: pp.name[1],
      p: pp.p,
      href: pp.name[2],
    }));
    sublabels.contact.push({
      t: 'Lighthouse',
      s: 'the I/O ring',
      p: [lx, 18, lz],
    });
  }
}
