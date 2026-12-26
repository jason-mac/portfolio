import * as THREE from 'three';
import { D_EDU, tc } from '../../config';
import { canvasTex, onFontsReady } from '../../gfx/textures';
import type { CityCtx, RGB } from '../context';

// clock face stopped at 2:00
function clockTex() {
  const t = canvasTex(32, 32, (g) => {
    g.clearRect(0, 0, 32, 32);
    g.fillStyle = '#f3dca8';
    g.beginPath();
    g.arc(16, 16, 15, 0, 7);
    g.fill();
    g.fillStyle = '#5a3a1a';
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      g.fillRect(16 + Math.cos(a) * 12 - 1, 16 + Math.sin(a) * 12 - 1, 2, 2);
    }
    g.strokeStyle = '#2a1a0a';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(16, 16);
    g.lineTo(16, 5);
    g.stroke();
    g.beginPath();
    g.moveTo(16, 16);
    g.lineTo(16 + 7 * Math.cos(-Math.PI / 6), 16 + 7 * Math.sin(-Math.PI / 6));
    g.stroke();
  });
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  return t;
}

/** Education: an SRAM quarter and a pocket UBC campus, plus Douglas College. */
export function buildEducation(ctx: CityCtx) {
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
  mark(
    [7, 0],
    [8, 0],
    [9, 0],
    [9, 1],
    [8, 1],
    [7, 1],
    [8, 2],
    [7, 2],
    [9, 2],
    [7, 3]
  );
  for (const [i, j] of [
    [7, 0],
    [8, 0],
    [9, 0],
  ])
    for (const s of [-1, 1])
      addB(tc(i), tc(j) + s * 2.2, 8.2, 3.5, 2.9, D_EDU, 3, 0.25);
  const faceEdu = (x: number, z: number) => Math.atan2(15 - x, 3 - z); // turn toward the education camera
  const stone = 0x9a8f7a,
    stoneD = 0x5e5648,
    conc = 0xc4bfb2,
    conc2 = 0x8f8a80,
    warm: RGB = [1, 0.85, 0.6];
  const ux = tc(7) + 1,
    uz = tc(1) - 0.5,
    UH = 15; // Ladner Clock Tower
  const fx = tc(8),
    fz = tc(2); // Martha Piper fountain
  const kx = tc(8),
    kz = tc(1); // Irving K. Barber Learning Centre
  const ex = tc(7) + 3.4,
    ez = tc(2) - 3.6; // Engineers' Cairn
  const dx = tc(9),
    dz = tc(2); // Douglas College
  const mx = tc(9),
    mz = tc(1); // MacLeod Building (ECE)
  {
    // Ladner Clock Tower: four slender concrete piers, an open shaft with the carillon, a clock head
    lit.box(ux, 0, uz, 3.2, 0.5, 3.2, 0x5a5650);
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      lit.box(ux + sx * 0.8, 0.5, uz + sz * 0.8, 0.5, UH, 0.5, conc);
    for (let y = 3; y < UH; y += 3) {
      lit
        .box(ux, 0.5 + y, uz - 0.8, 2.1, 0.25, 0.3, conc2)
        .box(ux, 0.5 + y, uz + 0.8, 2.1, 0.25, 0.3, conc2)
        .box(ux - 0.8, 0.5 + y, uz, 0.3, 0.25, 2.1, conc2)
        .box(ux + 0.8, 0.5 + y, uz, 0.3, 0.25, 2.1, conc2);
    }
    for (let k = 0; k < 3; k++)
      glo.box(ux, 11 + k * 1.3, uz, 0.42, 0.5, 0.42, 0xd8a050);
    for (const y of [1.2, 6, 11.5]) addLight(ux, y, uz, 0xffdcaa, 2.4);
    lit.box(ux, UH + 0.5, uz, 2.5, 2.6, 2.5, conc);
    lit.box(ux, UH + 3.1, uz, 2.9, 0.3, 2.9, conc2);
    lit.box(ux, UH + 3.4, uz, 0.12, 1.8, 0.12, 0x444444);
    addLight(ux, UH + 5.3, uz, 0xff4030, 2, 0.3);
    const cm = new THREE.MeshBasicMaterial({
      map: clockTex(),
      transparent: true,
    });
    for (let k = 0; k < 4; k++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), cm);
      const a = (k * Math.PI) / 2;
      p.position.set(
        ux + Math.sin(a) * 1.27,
        UH + 1.8,
        uz + Math.cos(a) * 1.27
      );
      p.rotation.y = a;
      scene.add(p);
    }
    addPool(ux, uz, 4, warm);
    // Main Mall: rows of trees and lamps
    for (const tz of [tc(1) - 4.5, tc(1) + 3.5])
      for (const tx of [tc(7) - 4.3, tc(7) + 4.6])
        lit
          .cone(tx, 0, tz, 1, 2.8, 5, 0x1d3a3a)
          .box(tx, 0, tz, 0.25, 0.6, 0.25, 0x2a1e18);
    for (const tz of [tc(1) - 2, tc(1) + 1.5])
      for (const tx of [tc(7) - 4.3, tc(7) + 4.6]) {
        lit.box(tx, 0, tz, 0.12, 2.2, 0.12, 0x333844);
        addLight(tx, 2.3, tz, 0xffe0b0, 2);
      }
  }
  {
    // Irving K. Barber Learning Centre: the stone gothic front of the old Main Library, glass wing behind
    lit.box(kx, 0, kz + 2.5, 8.6, 5.2, 3, stone);
    lit.prism(kx, 5.2, kz + 2.5, 8.8, 1.3, 3.2, stoneD);
    lit.box(kx, 0, kz + 3.4, 2.8, 7.8, 2.2, stone);
    lit.prism(kx, 7.8, kz + 3.4, 2.4, 1.9, 3, stoneD, Math.PI / 2);
    for (const sx of [-1, 1])
      lit.box(kx + sx * 1.45, 0, kz + 4.45, 0.4, 8.6, 0.4, stoneD);
    glo
      .box(kx, 2.4, kz + 4.52, 1.2, 3.4, 0.08, 0xffc878)
      .box(kx, 5.8, kz + 4.52, 0.7, 0.8, 0.08, 0xffc878)
      .box(kx, 0, kz + 4.52, 1, 1.5, 0.08, 0xffb060);
    for (const sx of [-3.3, -2.3, 2.3, 3.3])
      glo.box(kx + sx, 1.3, kz + 4.02, 0.45, 2.6, 0.08, 0xffc070);
    addB(kx, kz - 2.3, 9.6, 4.8, 6.4, D_EDU, 4, 0.95);
    addLight(kx, 1.2, kz + 5.2, 0xffd9a0, 2.6);
    addPool(kx, kz + 5.4, 4.2, warm);
  }
  {
    // MacLeod Building, home of ECE: four storeys of white precast with angled sculptural fins over the lab windows
    const W = 9.8,
      D = 5.2,
      Hs = 1.6,
      H = Hs * 4 + 0.3,
      fz = mz + D / 2,
      fx = mx - W / 2;
    const pre = 0xa39d90,
      pre2 = 0x6f6a60,
      glass = 0x161c2a,
      lab = [0xffc070, 0x9fd8ff, 0xffd8a0];
    lit.box(mx, 0, mz, W, H, D, pre2);
    lit.box(mx + 1.6, H, mz - 0.6, 3.4, 1.1, 2.4, 0x8f8a80);
    for (let st = 0; st < 4; st++) {
      const y = 0.35 + st * Hs;
      for (let b = 0; b < 6; b++) {
        // south face, six bays per floor
        const on = R() < 0.72,
          c = lab[Math.floor(R() * 3)],
          bx = mx - W / 2 + (b + 0.5) * (W / 6);
        (on ? glo : lit).box(
          bx,
          y,
          fz + 0.02,
          W / 6 - 0.15,
          Hs - 0.55,
          0.06,
          on ? c : glass
        );
      }
      for (let b = 0; b < 3; b++) {
        // west face, toward Main Mall
        const on = R() < 0.72,
          c = lab[Math.floor(R() * 3)],
          bz = mz - D / 2 + (b + 0.5) * (D / 3);
        (on ? glo : lit).box(
          fx - 0.02,
          y,
          bz,
          0.06,
          Hs - 0.55,
          D / 3 - 0.15,
          on ? c : glass
        );
      }
      lit
        .box(mx, y - 0.32, fz + 0.12, W + 0.2, 0.18, 0.3, pre)
        .box(fx - 0.12, y - 0.32, mz, 0.3, 0.18, D + 0.2, pre);
    }
    for (let k = 0; k <= 8; k++)
      lit.box(
        mx - W / 2 + (k / 8) * W,
        0.2,
        fz + 0.3,
        0.16,
        H - 0.2,
        0.45,
        pre,
        k % 2 ? 0.35 : -0.35
      );
    for (let k = 0; k <= 4; k++)
      lit.box(
        fx - 0.3,
        0.2,
        mz - D / 2 + (k / 4) * D,
        0.45,
        H - 0.2,
        0.16,
        pre,
        k % 2 ? 0.35 : -0.35
      );
    lit.box(mx, H, mz, W + 0.3, 0.25, D + 0.3, pre);
    glo.box(mx - 2.6, 0, fz + 0.06, 1.4, 1.2, 0.08, 0xffd090);
    const ece = canvasTex(208, 40, (g, w, h) => {
      g.fillStyle = '#0e1220';
      g.fillRect(0, 0, w, h);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#ffffff';
      g.font = "bold 22px 'Silkscreen', monospace";
      g.fillText('MACLEOD', w / 2 - 24, h / 2 + 1);
      g.fillStyle = '#ffb867';
      g.fillText('ECE', w - 32, h / 2 + 1);
    });
    ece.minFilter = THREE.NearestFilter;
    ece.generateMipmaps = false;
    const es = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 1.08),
      new THREE.MeshBasicMaterial({ map: ece })
    );
    es.position.set(mx + 1.2, H + 0.8, fz + 0.2);
    scene.add(es);
    lit.box(mx + 1.2, H + 0.2, fz + 0.12, 5.8, 1.2, 0.1, 0x2a2e40);
    onFontsReady(ece);
    addLight(mx - 2.6, 1.3, fz + 0.9, 0xffd9a0, 2.4);
    addPool(mx - 2.6, fz + 1.2, 3.2, warm);
  }
  const jets: THREE.Mesh[] = [];
  {
    // Martha Piper fountain: a wide round basin, glowing water, a tall centre jet and a ring of small ones
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      lit.box(
        fx + Math.cos(a) * 4,
        0,
        fz + Math.sin(a) * 4,
        1.15,
        0.6,
        0.45,
        0x7a746a,
        -a + Math.PI / 2
      );
    }
    glo.cyl(fx, 0, fz, 3.8, 3.8, 0.35, 24, 0x1f6a78);
    lit.cyl(fx, 0, fz, 0.6, 0.85, 0.9, 8, stone);
    const jm = new THREE.MeshBasicMaterial({
      color: 0xd8f6ff,
      transparent: true,
      opacity: 0.8,
    });
    const jg = new THREE.CylinderGeometry(0.1, 0.22, 1, 6).translate(0, 0.5, 0);
    const mk = (x: number, z: number, r: number) => {
      const m = new THREE.Mesh(jg, jm);
      m.position.set(x, 0.35, z);
      m.scale.set(r, 1, r);
      scene.add(m);
      jets.push(m);
      return m;
    };
    mk(fx, fz, 1.6);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      mk(fx + Math.cos(a) * 2.5, fz + Math.sin(a) * 2.5, 0.8);
    }
    updaters.push((t) =>
      jets.forEach((m, k) => {
        m.scale.y = k
          ? 1.4 + 0.5 * Math.sin(t * 2.1 + k * 0.9)
          : 5 + 1.1 * Math.sin(t * 0.8);
      })
    );
    addLight(fx, 0.7, fz, 0x9fe8ff, 3.2);
    addLight(fx, 6.6, fz, 0xe8fbff, 2);
    addPool(fx, fz, 6, [0.3, 0.75, 0.85]);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      lit.box(
        fx + Math.cos(a) * 5.2,
        0,
        fz + Math.sin(a) * 5.2,
        1.6,
        0.45,
        0.5,
        0x3a3028,
        -a + Math.PI / 2
      );
    }
  }
  {
    // the classic UBC entrance sign, turned toward the camera
    const sgx = tc(7) - 0.5,
      sgz = tc(2) + 2.6,
      sry = faceEdu(sgx, sgz),
      scs = Math.cos(sry),
      ssn = Math.sin(sry);
    lit.box(sgx, 0, sgz, 9, 0.4, 1.5, 0x4a4640, sry);
    lit.box(sgx, 0.4, sgz, 8.6, 2.6, 0.8, 0x6a655c, sry);
    const ubc = canvasTex(256, 72, (g, w, h) => {
      g.fillStyle = '#0c1c3a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#f2b640';
      g.fillRect(4, 4, w - 8, 2);
      g.fillRect(4, h - 6, w - 8, 2);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#f7c45a';
      g.font = "bold 48px 'Silkscreen', monospace";
      g.fillText('UBC', w / 2, h / 2 + 2);
    });
    ubc.minFilter = THREE.NearestFilter;
    ubc.generateMipmaps = false;
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(8.2, 2.3),
      new THREE.MeshBasicMaterial({ map: ubc })
    );
    sign.position.set(sgx + ssn * 0.42, 1.7, sgz + scs * 0.42);
    sign.rotation.y = sry;
    scene.add(sign);
    onFontsReady(ubc);
    for (const s of [-1, 1]) {
      const lx = sgx + s * 3.1 * scs + ssn * 1.2,
        lz = sgz - s * 3.1 * ssn + scs * 1.2;
      glo.box(lx, 0.02, lz, 0.35, 0.12, 0.22, 0xffe0a0, sry);
      addLight(lx, 0.5, lz, 0xffd9a0, 2.4);
    }
    addPool(sgx, sgz + 1, 3.5, warm);
    lit
      .cone(tc(7) - 4.5, 0, tc(2) - 4.2, 1, 2.8, 5, 0x1d3a3a)
      .box(tc(7) - 4.5, 0, tc(2) - 4.2, 0.25, 0.6, 0.25, 0x2a1e18);
  }
  {
    // Engineers' Cairn: white, tapered, with the red E
    lit.cyl(ex, 0, ez, 0.62, 1.05, 2.3, 4, 0xebe7de, Math.PI / 4);
    const et = canvasTex(16, 20, (g) => {
      g.clearRect(0, 0, 16, 20);
      g.fillStyle = '#d8262e';
      g.fillRect(3, 2, 3, 16);
      g.fillRect(3, 2, 10, 3);
      g.fillRect(3, 8.5, 8, 3);
      g.fillRect(3, 15, 10, 3);
    });
    et.minFilter = THREE.NearestFilter;
    et.generateMipmaps = false;
    const e = new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 1),
      new THREE.MeshBasicMaterial({ map: et, transparent: true })
    );
    e.position.set(ex, 1.1, ez + 0.62);
    e.rotation.x = -0.18;
    scene.add(e);
    addLight(ex, 0.4, ez + 1.4, 0xffe6c8, 2.2);
    addPool(ex, ez + 0.6, 2.2, warm);
  }
  {
    // the lawn in front of campus keeps the view open
    lit.box(tc(7), 0, tc(3), 10.4, 0.1, 10.4, 0x1c3328);
    for (const [ax, az] of [
      [-3.8, -3.6],
      [3.9, -3.2],
      [-3.4, 3.8],
      [3.6, 3.6],
      [0.4, 0.6],
    ])
      lit
        .cone(
          tc(7) + ax,
          0.1,
          tc(3) + az,
          1.1,
          3 + (ax > 0 ? 0.6 : 0),
          5,
          0x1d3a3a
        )
        .box(tc(7) + ax, 0.1, tc(3) + az, 0.25, 0.6, 0.25, 0x2a1e18);
    for (const [ax, az] of [
      [-1.5, -4.6],
      [1.6, -4.6],
    ]) {
      lit.box(tc(7) + ax, 0, tc(3) + az, 0.12, 2.2, 0.12, 0x333844);
      addLight(tc(7) + ax, 2.3, tc(3) + az, 0xffe0b0, 2);
    }
    addPool(tc(7), tc(3) - 4.6, 3, warm);
  }
  {
    // Douglas College, New Westminster (700 Royal Ave): a stepped campus block with a glass atrium skylight
    addB(dx, dz + 1.4, 9, 5.6, 2.4, D_EDU, 4, 0.8);
    addB(dx + 0.6, dz - 0.6, 7.4, 4.2, 4.6, D_EDU, 4, 0.75);
    addB(dx + 1.2, dz - 2.2, 5.4, 2.6, 6.8, D_EDU, 4, 0.6);
    glo
      .prism(dx - 2.4, 2.4, dz + 2.2, 2.8, 1.2, 2.4, 0x8fd0f0)
      .prism(dx + 3.2, 4.6, dz + 0.2, 1.4, 0.8, 1.6, 0x8fd0f0);
    addLight(dx - 2.4, 3.2, dz + 2.2, 0xbfe8ff, 2.6);
    const dt = canvasTex(208, 32, (g, w, h) => {
      g.fillStyle = '#10141f';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#f0ece4';
      g.font = "bold 16px 'Silkscreen', monospace";
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('DOUGLAS COLLEGE', w / 2, h / 2 + 1);
    });
    dt.minFilter = THREE.NearestFilter;
    dt.generateMipmaps = false;
    const ds = new THREE.Mesh(
      new THREE.PlaneGeometry(6.2, 0.95),
      new THREE.MeshBasicMaterial({ map: dt })
    );
    ds.position.set(dx + 0.6, 1.2, dz + 4.23);
    scene.add(ds);
    onFontsReady(dt);
    for (const [ax, az] of [
      [-5, 3],
      [-5, -0.5],
      [5, 3.4],
      [5, -3.6],
    ])
      lit
        .cone(dx + ax, 0, dz + az, 0.8, 2.4, 5, 0x1d3a38)
        .box(dx + ax, 0, dz + az, 0.2, 0.6, 0.2, 0x2a1e18);
    addPool(dx, dz + 5, 4, warm);
  }
  sublabels.education = [
    {
      t: 'UBC <em>· BASc CPEN</em>',
      s: 'ladner clock tower',
      p: [ux, UH + 4.2, uz],
    },
    { t: 'The Fountain', s: 'martha piper plaza', p: [fx, 8.5, fz] },
    {
      t: 'IKB Learning Centre',
      s: 'the old main library',
      p: [kx, 11.5, kz + 3.4],
    },
    { t: "Engineers' Cairn", s: 'ERTW', p: [ex, 4.2, ez] },
    { t: 'MacLeod <em>· ECE</em>', s: 'home of CPEN', p: [mx, 9.4, mz] },
    {
      t: 'Douglas College',
      s: 'new westminster · eng. associate',
      p: [dx + 0.6, 6.2, dz + 1],
    },
  ];
}
