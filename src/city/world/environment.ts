// The die and its surroundings: lights, sky, sea, ground plan and the I/O ring.
import * as THREE from 'three';
import { HALF, N, PITCH, WALL, sl, tc } from '../config';
import { LineBuilder } from '../gfx/geometry';
import { canvasTex } from '../gfx/textures';
import { GL_COMMON, MOON_SKY, U } from '../gfx/uniforms';
import { rng } from '../rng';
import type { CityCtx } from './context';

/** Moonlight and a cool ambient fill. */
export function addLights(ctx: CityCtx) {
  const { scene } = ctx;
  scene.add(new THREE.HemisphereLight(0x6a7cc8, 0x2a1e26, 2.4));
  const moonL = new THREE.DirectionalLight(0xa6b8ff, 2.0);
  moonL.position.copy(U.uMoonDir.value).multiplyScalar(100);
  scene.add(moonL);
  scene.add(new THREE.AmbientLight(0x262a50, 1.2));
}

/** Gradient sky dome with stars and the moon; it follows the camera. */
export function buildSky(ctx: CityCtx) {
  const { scene } = ctx;
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1400, 32, 16),
    new THREE.ShaderMaterial({
      uniforms: U,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader:
        GL_COMMON +
        /* glsl */ `
      varying vec3 vP;
      void main(){
        float y = vP.y;
        vec3 zen = vec3(0.018, 0.022, 0.055), mid = vec3(0.05, 0.058, 0.13), warm = vec3(0.30, 0.17, 0.16);
        vec3 c = mix(uFogColor, mid, smoothstep(0.0, 0.2, y));
        c = mix(c, zen, smoothstep(0.2, 0.75, y));
        c += warm * (1.0 - smoothstep(0.0, 0.16, abs(y))) * 0.7 * (0.55 + 0.45 * max(0.0, -vP.z));
        float m = max(dot(vP, normalize(vec3(-0.12, 0.125, -1.0))), 0.0);
        c += vec3(0.12, 0.14, 0.26) * pow(m, 12.0);
        gl_FragColor = vec4(c, 1.0);
      }`,
    })
  );
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);
  {
    const n = 520,
      p = [],
      c = [],
      s = [],
      ph = [];
    const SR = rng(7);
    for (let i = 0; i < n; i++) {
      const u = SR() * Math.PI * 2,
        y = 0.06 + Math.pow(SR(), 0.8) * 0.94,
        r = Math.sqrt(1 - y * y);
      p.push(Math.cos(u) * r * 1300, y * 1300, Math.sin(u) * r * 1300);
      const b = 0.35 + SR() * 0.6,
        warm = SR() < 0.2;
      c.push(b * (warm ? 1 : 0.8), b * (warm ? 0.85 : 0.88), b);
      s.push(SR() < 0.12 ? 2 : 1);
      ph.push(-1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.setAttribute('aSize', new THREE.Float32BufferAttribute(s, 1));
    g.setAttribute('aPhase', new THREE.Float32BufferAttribute(ph, 1));
    const starMat = new THREE.ShaderMaterial({
      uniforms: U,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uTime; uniform float uPx; attribute float aSize; attribute vec3 color; varying vec3 vC; void main(){ vC = color * (0.75 + 0.25 * sin(uTime * 1.3 + position.x * 0.07)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uPx; }`,
      fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); }`,
    });
    const stars = new THREE.Points(g, starMat);
    stars.frustumCulled = false;
    sky.add(stars);
    const moonTex = canvasTex(64, 64, (g2) => {
      const gr = g2.createRadialGradient(32, 32, 4, 32, 32, 32);
      gr.addColorStop(0, 'rgba(190,200,255,0.5)');
      gr.addColorStop(0.35, 'rgba(120,130,200,0.18)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g2.fillStyle = gr;
      g2.fillRect(0, 0, 64, 64);
      g2.fillStyle = '#e8e4d0';
      g2.beginPath();
      g2.arc(32, 32, 9, 0, Math.PI * 2);
      g2.fill();
      g2.fillStyle = '#c9c4b0';
      [
        [29, 29, 2],
        [35, 34, 2.5],
        [33, 27, 1.2],
      ].forEach(([x, y, r]) => {
        g2.beginPath();
        g2.arc(x, y, r, 0, 7);
        g2.fill();
      });
    });
    moonTex.magFilter = THREE.NearestFilter;
    moonTex.minFilter = THREE.NearestFilter;
    moonTex.generateMipmaps = false;
    const moon = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: moonTex,
        fog: false,
        depthWrite: false,
        transparent: true,
        blending: THREE.AdditiveBlending,
      })
    );
    moon.position.copy(MOON_SKY).multiplyScalar(1250);
    moon.scale.set(230, 230, 1);
    sky.add(moon);
  }
  return sky;
}

/** The package substrate: dark water with glinting dashes. */
export function buildSea(ctx: CityCtx) {
  const { scene } = ctx;
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: `varying vec3 vWP; varying float vDepth; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWP = wp.xyz; vec4 mv = viewMatrix * wp; vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader:
        GL_COMMON +
        /* glsl */ `
      varying vec3 vWP; varying float vDepth;
      void main(){
        vec3 base = vec3(0.028, 0.042, 0.08);
        vec2 g = vWP.xz / vec2(1.3, 0.55);
        vec2 c = floor(g); float r = h21(c);
        float tw = smoothstep(0.7, 1.0, sin(uTime * (0.5 + r) + r * 40.0) * 0.5 + 0.5);
        vec2 f = fract(g) - 0.5;
        float dash = step(abs(f.y), 0.18) * step(abs(f.x), 0.3) * step(0.55, r);
        vec3 V = normalize(vWP - cameraPosition);
        vec3 Rf = reflect(V, vec3(0.0, 1.0, 0.0));
        float spec = pow(max(dot(Rf, uMoonDir), 0.0), 14.0);
        float de = max(abs(vWP.x), abs(vWP.z)) - 63.5;
        float warm = 1.0 - smoothstep(0.0, 30.0, de);
        vec3 col = base + vec3(0.03, 0.04, 0.08) * spec;
        col += dash * tw * (vec3(0.5, 0.6, 0.9) * spec * 0.9 + vec3(0.6, 0.34, 0.12) * warm * 0.35 + vec3(0.03, 0.05, 0.08) * step(0.85, r));
        col = mix(col, uFogColor, fogF(vDepth));
        gl_FragColor = vec4(col, 1.0);
      }`,
    })
  );
  sea.position.y = -0.9;
  scene.add(sea);
}

/** The die floor: tiles, sidewalks, lane dashes, routers at every junction and a few painted plazas. */
export function buildGround(ctx: CityCtx) {
  const { scene, lit } = ctx;
  lit.box(0, -0.95, 0, WALL * 2, 0.95, WALL * 2, 0x10142a);
  const S = 4,
    GW = WALL * 2 * S;
  const X = (v: number) => (v + WALL) * S;
  const groundTex = canvasTex(GW, GW, (g) => {
    g.fillStyle = '#0c1123';
    g.fillRect(0, 0, GW, GW);
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++) {
        const x0 = X(tc(i) - 4.5),
          z0 = X(tc(j) - 4.5);
        g.fillStyle = '#1b2240';
        g.fillRect(x0 - 2, z0 - 2, 9 * S + 4, 9 * S + 4); // sidewalk
        g.fillStyle = '#151b34';
        g.fillRect(x0, z0, 9 * S, 9 * S);
      }
    // lane dashes
    g.fillStyle = '#4a3820';
    for (let k = 0; k <= N; k++)
      for (let t = -HALF + 2.5; t < HALF - 2; t += 2.2) {
        if (
          Math.abs(((t + HALF) % PITCH) - 0) < 2.4 ||
          Math.abs(((t + HALF) % PITCH) - PITCH) < 2.4
        )
          continue;
        g.fillRect(X(sl(k)) - 0.5, X(t), 1, 4);
        g.fillRect(X(t), X(sl(k)) - 0.5, 4, 1);
      }
    // routers at every intersection
    for (let a = 0; a <= N; a++)
      for (let b = 0; b <= N; b++) {
        const x = X(sl(a)),
          z = X(sl(b));
        g.fillStyle = '#0f2d36';
        g.fillRect(x - 6, z - 6, 12, 12);
        g.fillStyle = '#1d5c62';
        g.fillRect(x - 6, z - 6, 12, 1);
        g.fillRect(x - 6, z + 5, 12, 1);
        g.fillRect(x - 6, z - 6, 1, 12);
        g.fillRect(x + 5, z - 6, 1, 12);
        g.fillStyle = '#3fa7a3';
        g.fillRect(x - 1, z - 1, 2, 2);
      }
    // router plaza (work 4,4)
    {
      const x = X(tc(4)),
        z = X(tc(4));
      g.fillStyle = '#122a33';
      g.fillRect(x - 16, z - 16, 32, 32);
      g.strokeStyle = '#2b6b6e';
      g.lineWidth = 1;
      for (let r = 4; r <= 15; r += 4)
        g.strokeRect(x - r + 0.5, z - r + 0.5, r * 2 - 1, r * 2 - 1);
    }
    // tron arena floor (projects 0,2)
    {
      const x = X(tc(0)),
        z = X(tc(2));
      g.fillStyle = '#071019';
      g.fillRect(x - 16, z - 16, 32, 32);
      g.fillStyle = '#16404a';
      for (let k = -16; k <= 16; k += 4) {
        g.fillRect(x + k, z - 16, 1, 32);
        g.fillRect(x - 16, z + k, 32, 1);
      }
    }
    // basketball court (about 0,8)
    {
      const x = X(tc(0)),
        z = X(tc(8));
      g.fillStyle = '#4a2a1c';
      g.fillRect(x - 17, z - 11, 34, 22);
      g.strokeStyle = '#c9a77a';
      g.strokeRect(x - 16.5, z - 10.5, 33, 21);
      g.beginPath();
      g.moveTo(x + 0.5, z - 10.5);
      g.lineTo(x + 0.5, z + 10.5);
      g.stroke();
      g.beginPath();
      g.arc(x + 0.5, z + 0.5, 3, 0, 7);
      g.stroke();
      g.strokeRect(x - 16.5, z - 3.5, 6, 7);
      g.strokeRect(x + 10.5, z - 3.5, 6, 7);
    }
    // construction dirt (work 6,6)
    {
      const x = X(tc(6)),
        z = X(tc(6));
      g.fillStyle = '#2a2120';
      g.fillRect(x - 17, z - 17, 34, 34);
      g.fillStyle = '#3a2c22';
      for (let k = 0; k < 40; k++)
        g.fillRect(x - 17 + ((k * 37) % 34), z - 17 + ((k * 53) % 34), 2, 1);
    }
    // harbour quay
    {
      g.fillStyle = '#1a1f33';
      g.fillRect(X(sl(7)), X(tc(9) - 4.5), X(sl(10)) - X(sl(7)), 9 * S);
    }
    // campus quad (edu 8,2)
    {
      const x = X(tc(8)),
        z = X(tc(2));
      g.fillStyle = '#142622';
      g.fillRect(x - 16, z - 6, 32, 20);
    }
  });
  groundTex.anisotropy = 4;
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(WALL * 2, WALL * 2).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ map: groundTex })
  );
  ground.position.y = 0.0;
  scene.add(ground);
}

/** The I/O ring: city wall with bond pads, corner towers and bond wires out to the package. */
export function buildIORing(ctx: CityCtx) {
  const { scene, R, lit, addLight } = ctx;
  const wallCol = 0x1f2540,
    padCol = 0x3a3350;
  for (const s of [-1, 1]) {
    lit.box(0, 0, s * (WALL - 1.1), WALL * 2, 2.2, 2.2, wallCol);
    lit.box(s * (WALL - 1.1), 0, 0, 2.2, 2.2, WALL * 2, wallCol);
  }
  for (let t = -WALL + 2; t <= WALL - 2; t += 3) {
    for (const s of [-1, 1]) {
      lit.box(t, 2.2, s * (WALL - 1.1), 1.4, 0.55, 2.2, padCol);
      lit.box(s * (WALL - 1.1), 2.2, t, 2.2, 0.55, 1.4, padCol);
      if (Math.round(t / 3) % 2 === 0) {
        addLight(t, 2.95, s * (WALL - 1.1), 0xffb060, 2);
        addLight(s * (WALL - 1.1), 2.95, t, 0xffb060, 2);
      }
    }
  }
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    lit.box(sx * (WALL - 2), 0, sz * (WALL - 2), 5.5, 5, 5.5, 0x262c4a);
    lit.box(sx * (WALL - 2), 5, sz * (WALL - 2), 4, 1.2, 4, 0x2e3556);
    addLight(sx * (WALL - 2), 6.6, sz * (WALL - 2), 0xff4a3a, 3, R());
  }
  {
    const gold = 0x4e3a20,
      wires = new LineBuilder();
    const side = (fn: (t: number) => void) => {
      for (let t = -56; t <= 56; t += 7) fn(t);
    };
    const wire = (a: number[], b: number[]) => {
      const pts: number[][] = [];
      for (let k = 0; k <= 8; k++) {
        const f = k / 8;
        pts.push([
          a[0] + (b[0] - a[0]) * f,
          a[1] + (b[1] - a[1]) * f + Math.sin(f * Math.PI) * 7,
          a[2] + (b[2] - a[2]) * f,
        ]);
      }
      wires.poly(pts, gold);
      lit.box(b[0], -0.9, b[2], 1.6, 1.0, 1.6, 0x2a2438);
    };
    side((t) => {
      wire([t, 2.6, -WALL], [t * 1.28, -0.1, -WALL - 24]);
    });
    side((t) => {
      wire([-WALL, 2.6, t], [-WALL - 24, -0.1, t * 1.28]);
    });
    side((t) => {
      if (t < 16) wire([t, 2.6, WALL], [t * 1.28, -0.1, WALL + 24]);
    });
    side((t) => {
      if (t < 16) wire([WALL, 2.6, t], [WALL + 24, -0.1, t * 1.28]);
    });
    scene.add(
      wires.mesh(new THREE.LineBasicMaterial({ vertexColors: true, fog: true }))
    );
  }
}
