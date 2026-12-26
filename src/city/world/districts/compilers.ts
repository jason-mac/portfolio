import * as THREE from 'three';
import { D_COMP, tc } from '../../config';
import { LineBuilder, mat } from '../../gfx/geometry';
import { canvasTex, onFontsReady } from '../../gfx/textures';
import type { CityCtx } from '../context';

/** Compilers: the compiler works. Source rides a conveyor through the lexer, the parser grows an AST and the tower lowers it. */
export function buildCompilers(ctx: CityCtx) {
  const {
    scene,
    lit,
    glo,
    addB,
    addLight,
    addPool,
    mark,
    updaters,
    sublabels,
  } = ctx;
  mark([0, 4], [1, 4], [0, 5], [1, 5]);
  {
    const sx = tc(0) - 0.5,
      sz = tc(4) - 1.2,
      lx = tc(1),
      lz = tc(4),
      ax = tc(1),
      az = tc(5),
      tx = tc(0),
      tz = tc(5);
    const camAng = (x: number, z: number) => Math.atan2(-70 - x, 33 - z);
    const sign = (
      txt: string,
      col: string,
      x: number,
      y: number,
      z: number,
      w: number,
      ry = 0
    ) => {
      const H = w * 0.22;
      const t = canvasTex(Math.round((40 * w) / H), 40, (g, cw, ch) => {
        g.fillStyle = '#0b0f1c';
        g.fillRect(0, 0, cw, ch);
        g.fillStyle = col;
        g.font = "bold 26px 'Silkscreen', monospace";
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(txt, cw / 2, ch / 2 + 1);
      });
      t.minFilter = THREE.NearestFilter;
      t.generateMipmaps = false;
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, H),
        new THREE.MeshBasicMaterial({ map: t })
      );
      m.position.set(x, y, z);
      m.rotation.y = ry;
      scene.add(m);
      onFontsReady(t);
    };
    // source: a block wearing a big screen of Lua
    addB(sx, sz, 6.4, 6, 7.5, D_COMP, 4, 0.55);
    const code = canvasTex(240, 168, (g, w, h) => {
      g.fillStyle = '#0b0f1c';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#2a3354';
      g.lineWidth = 2;
      g.strokeRect(1, 1, w - 2, h - 2);
      g.font = "600 15px 'IBM Plex Mono', monospace";
      g.textBaseline = 'top';
      const K = '#ff8a50',
        F = '#6fe0d6',
        T = '#e8e2d6',
        N = '#f7c45a';
      const L = [
        [
          ['local function ', K],
          ['fib', F],
          ['(n)', T],
        ],
        [
          ['  if ', K],
          ['n < ', T],
          ['2', N],
          [' then', K],
        ],
        [
          ['    return ', K],
          ['n', T],
        ],
        [['  end', K]],
        [
          ['  return ', K],
          ['fib', F],
          ['(n-', T],
          ['1', N],
          [')', T],
        ],
        [
          ['       + ', T],
          ['fib', F],
          ['(n-', T],
          ['2', N],
          [')', T],
        ],
        [['end', K]],
      ];
      L.forEach((parts, i) => {
        let x = 12;
        for (const [t, c] of parts) {
          g.fillStyle = c;
          g.fillText(t, x, 12 + i * 21);
          x += g.measureText(t).width;
        }
      });
    });
    code.minFilter = THREE.NearestFilter;
    code.generateMipmaps = false;
    const scr = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 3.64),
      new THREE.MeshBasicMaterial({ map: code })
    );
    scr.position.set(sx, 4.8, sz + 3.04);
    scene.add(scr);
    onFontsReady(code);
    addLight(sx, 2.6, sz + 3.6, 0x9fd8ff, 2.4);
    // lexer: a squat block with an intake slot, an output slot and a spinning cutter on the roof
    lit
      .box(lx, 0, lz, 5.6, 3.4, 5, 0x3a3f58)
      .box(lx, 3.4, lz, 4.8, 0.4, 4.2, 0x2a2e40);
    glo
      .box(lx - 2.82, 1.55, lz, 0.06, 0.8, 1.4, 0xf0ece4)
      .box(lx, 1.55, lz + 2.52, 1.4, 0.8, 0.06, 0xffb867);
    const lr = camAng(lx, lz);
    sign(
      'LEXER',
      '#ffb867',
      lx + Math.sin(lr) * 1.6,
      4.3,
      lz + Math.cos(lr) * 1.6,
      3.6,
      lr
    );
    const cutter = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.3, 0.25, 8),
      new THREE.MeshBasicMaterial({ color: 0x6a7090 })
    );
    cutter.position.set(lx, 5.2, lz);
    scene.add(cutter);
    glo.box(lx - 0.15, 3.8, lz - 0.15, 0.3, 0.12, 0.3, 0xffb867);
    updaters.push((t) => cutter.rotation.set(Math.PI / 2, t * 2.4, 0));
    // parser: a pedestal growing the AST; the visitor walks it in pre-order (current amber, visited teal)
    const pr = camAng(ax, az);
    lit.box(ax, 0, az, 4.2, 1.4, 3, 0x3a3f58, pr);
    sign(
      'PARSER',
      '#6fe0d6',
      ax + Math.sin(pr) * 1.53,
      0.72,
      az + Math.cos(pr) * 1.53,
      2.8,
      pr
    );
    const tree = new THREE.Group();
    tree.position.set(ax, 1.4, az);
    tree.rotation.y = camAng(ax, az);
    tree.scale.setScalar(1.35);
    scene.add(tree);
    const NODES = [
      [0, 7.6],
      [-2.6, 5.4],
      [0, 5.4],
      [2.6, 5.4],
      [-3.4, 3.2],
      [-1.8, 3.2],
      [0, 3.2],
      [1.9, 3.2],
      [3.4, 3.2],
      [1.2, 1.2],
      [2.6, 1.2],
    ];
    const PAR = [-1, 0, 0, 0, 1, 1, 2, 3, 3, 7, 7];
    const nodeMats = NODES.map(
        () => new THREE.MeshBasicMaterial({ color: 0x2a5a66 })
      ),
      ng = new THREE.BoxGeometry(0.62, 0.62, 0.62);
    NODES.forEach(([x, y], k) => {
      const m = new THREE.Mesh(ng, nodeMats[k]);
      m.position.set(x, y, 0);
      tree.add(m);
    });
    const edges = new LineBuilder();
    NODES.forEach(([x, y], k) => {
      if (PAR[k] >= 0)
        edges.seg([NODES[PAR[k]][0], NODES[PAR[k]][1], 0], [x, y, 0], 0x4a8a96);
    });
    tree.add(edges.mesh(new THREE.LineBasicMaterial({ vertexColors: true })));
    const kids = NODES.map((_, k) =>
        PAR.map((pp, c) => (pp === k ? c : -1)).filter((c) => c >= 0)
      ),
      walk: number[] = [];
    (function dfs(k: number) {
      walk.push(k);
      kids[k].forEach(dfs);
    })(0);
    updaters.push((t) => {
      const st = Math.floor(t / 0.45) % (walk.length + 3);
      nodeMats.forEach((m, k) => {
        const at = walk.indexOf(k);
        m.color.setHex(at === st ? 0xffb867 : at < st ? 0x6fe0d6 : 0x2a5a66);
      });
    });
    addLight(ax, 9.8, az, 0x6fe0d6, 2.4);
    addPool(ax, az, 4.5, [0.3, 0.75, 0.85]);
    // lowering tower: AST -> IR -> OPT -> ASM, one tier per stage
    let ty = 0;
    const tr = camAng(tx, tz);
    for (const [name, col, w] of [
      ['AST', '#ffb867', 4.6],
      ['IR', '#6fe0d6', 4],
      ['OPT', '#9be05a', 3.4],
      ['ASM', '#ff7a4a', 2.8],
    ] as [string, string, number][]) {
      lit.box(tx, ty, tz, w, 2, w, 0x2e3348, tr);
      glo.box(
        tx,
        ty + 2,
        tz,
        w + 0.1,
        0.12,
        w + 0.1,
        new THREE.Color(col).getHex(),
        tr
      );
      sign(
        name,
        col,
        tx + Math.sin(tr) * (w / 2 + 0.03),
        ty + 1,
        tz + Math.cos(tr) * (w / 2 + 0.03),
        w * 0.8,
        tr
      );
      ty += 2.12;
    }
    lit.box(tx, ty, tz, 0.15, 2.2, 0.15, 0x444444);
    addLight(tx, ty + 2.3, tz, 0xff4030, 2, 0.4);
    addPool(tx, tz, 4.5, [1, 0.75, 0.45]);
    // the conveyor: chars -> tokens -> AST nodes, looping
    const path = [
      [sx + 3.2, -6],
      [lx, -6],
      [ax, az],
      [tx + 2.3, tz],
    ].map(([x, z]) => new THREE.Vector3(x, 1.95, z));
    const segL: number[] = [];
    let PL = 0;
    for (let k = 1; k < path.length; k++) {
      const l = path[k].distanceTo(path[k - 1]);
      segL.push(l);
      PL += l;
    }
    for (let k = 1; k < path.length; k++) {
      const a = path[k - 1],
        b = path[k],
        cx = (a.x + b.x) / 2,
        cz = (a.z + b.z) / 2,
        alongX = Math.abs(b.x - a.x) > 0.1,
        L = segL[k - 1];
      lit.box(cx, 1.5, cz, alongX ? L : 0.9, 0.2, alongX ? 0.9 : L, 0x2a2e40);
      glo.box(
        cx,
        1.7,
        cz,
        alongX ? L : 0.08,
        0.04,
        alongX ? 0.08 : L,
        0x3a6a7a
      );
      const n = Math.max(1, Math.floor(L / 3));
      for (let q = 1; q < n; q++) {
        const f = q / n;
        lit.box(
          a.x + (b.x - a.x) * f,
          0,
          a.z + (b.z - a.z) * f,
          0.2,
          1.5,
          0.2,
          0x333844
        );
      }
    }
    const NI = 34,
      items = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshBasicMaterial({ color: 0xffffff }),
        NI
      );
    items.frustumCulled = false;
    scene.add(items);
    const TOK = [0xffb867, 0x6fe0d6, 0xff7aa8, 0xf7c45a, 0x9be05a],
      ic = new THREE.Color(),
      ip = new THREE.Vector3();
    for (let k = 0; k < NI; k++) items.setColorAt(k, ic.set(0xffffff));
    updaters.push((t) => {
      for (let k = 0; k < NI; k++) {
        let d = (t * 2.2 + (k * PL) / NI) % PL,
          seg = 0;
        while (seg < segL.length - 1 && d > segL[seg]) {
          d -= segL[seg];
          seg++;
        }
        ip.lerpVectors(path[seg], path[seg + 1], Math.min(1, d / segL[seg]));
        const sc = seg === 0 ? 0.28 : seg === 1 ? 0.5 : 0.42;
        items.setMatrixAt(k, mat(ip.x, ip.y, ip.z, sc, sc, sc));
        items.setColorAt(
          k,
          ic.set(
            seg === 0 ? 0xe8e2d6 : seg === 1 ? TOK[k % TOK.length] : 0x6fe0d6
          )
        );
      }
      items.instanceMatrix.needsUpdate = true;
      items.instanceColor!.needsUpdate = true;
    });
    sublabels.compilers = [
      { t: 'Source', s: 'fib.lua', p: [sx, 9.6, sz] },
      { t: 'Lexer', s: 'chars → tokens', p: [lx, 6.8, lz] },
      { t: 'Parser', s: 'recursive descent → AST', p: [ax, 13.6, az] },
      { t: 'Lowering', s: 'AST → IR → asm', p: [tx, 12, tz] },
    ];
  }
}
