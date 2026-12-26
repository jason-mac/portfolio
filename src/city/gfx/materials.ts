// Shader materials shared across the city.
import * as THREE from 'three';
import { GL_COMMON, U } from './uniforms';

/** Instanced buildings: lit windows, rooftop rims, hover and active tints. */
export function buildingMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */ `
      attribute vec4 aInfo;
      varying vec3 vLocal; varying vec3 vScale; varying vec3 vN; varying vec3 vLN; varying vec4 vInfo; varying float vDepth; varying vec3 vWP;
      void main(){
        vLocal = position; vLN = normal; vInfo = aInfo;
        vScale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWP = wp.xyz;
        vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vec4 mv = viewMatrix * wp; vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader:
      GL_COMMON +
      /* glsl */ `
      varying vec3 vLocal; varying vec3 vScale; varying vec3 vN; varying vec3 vLN; varying vec4 vInfo; varying float vDepth; varying vec3 vWP;
      void main(){
        vec3 n = normalize(vN);
        float tint = floor(vInfo.w + 0.5);
        float hov = 1.0 - step(0.5, abs(vInfo.z - uHover));
        float act = 1.0 - step(0.5, abs(vInfo.z - uActive));
        vec3 wall = vec3(0.115, 0.13, 0.235);
        vec3 winA = vec3(1.0, 0.6, 0.25);
        vec3 winB = vec3(1.0, 0.84, 0.56);
        float dens = vInfo.y;
        if (tint == 1.0) { wall = vec3(0.17, 0.12, 0.19); winA = vec3(1.0, 0.5, 0.17); winB = vec3(1.0, 0.74, 0.38); }
        else if (tint == 2.0) { wall = vec3(0.10, 0.16, 0.23); winA = vec3(0.42, 0.95, 0.88); winB = vec3(0.82, 0.96, 1.0); }
        else if (tint == 3.0) { wall = vec3(0.13, 0.14, 0.20); }
        else if (tint == 4.0) { wall = vec3(0.24, 0.20, 0.22); winB = vec3(1.0, 0.9, 0.7); }
        else if (tint == 5.0) { wall = vec3(0.22, 0.16, 0.17); winA = vec3(1.0, 0.58, 0.28); }
        else if (tint == 6.0) { wall = vec3(0.14, 0.14, 0.16); dens = 0.0; }
        else if (tint == 7.0) { wall = vec3(0.14, 0.17, 0.32); winA = vec3(1.0, 0.72, 0.4); }
        float moon = max(dot(n, uMoonDir), 0.0);
        float sky = 0.5 + 0.5 * n.y;
        vec3 col = wall * (0.5 + 0.5 * sky) + wall * vec3(0.55, 0.68, 1.0) * moon * 1.15;
        col += vec3(0.22, 0.11, 0.035) * (1.0 - smoothstep(0.0, 2.8, vWP.y)) * (1.0 - step(0.5, abs(n.y)));
        vec3 glow = vec3(0.0);
        if (abs(vLN.y) < 0.5) {
          bool sx = abs(vLN.x) > 0.5;
          float W = sx ? vScale.z : vScale.x;
          float u = (sx ? vLocal.z : vLocal.x) * W + 0.5 * W;
          float H = vScale.y; float v = vLocal.y * H;
          float nc = max(1.0, floor(W / 0.9));
          float cw = W / nc;
          float cx = floor(u / cw); float fx = fract(u / cw);
          float fh = tint == 3.0 ? 1.4 : 1.0;
          float vy = (v - 0.55) / fh; float cy = floor(vy); float fy = fract(vy);
          float nr = floor((H - 0.75) / fh);
          float inWin = step(0.2, fx) * step(fx, 0.8) * step(0.22, fy) * step(fy, 0.74) * step(0.0, vy) * step(cy, nr - 1.0) * step(0.001, dens);
          float face = vLN.x * 3.0 + vLN.z * 7.0 + 11.0;
          float r = h21(vec2(cx + face * 17.0, cy + vInfo.x * 0.37));
          float r2 = h21(vec2(cy * 3.1 + face, cx * 1.7 + vInfo.x));
          float on = step(1.0 - dens, r);
          float flick = step(0.975, h21(vec2(cx * 7.0 + cy + face, floor(uTime * 0.2 + r * 37.0) + vInfo.x)));
          on = abs(on - flick);
          on *= step(length(vWP.xz) + r2 * 16.0, uReveal);
          vec3 wc = mix(winA, winB, r2 * r2);
          if (r2 > 0.94 && tint < 1.5) wc = vec3(0.5, 0.82, 1.0) * (0.7 + 0.3 * sin(uTime * 6.0 + r * 50.0));
          col = mix(col, vec3(0.035, 0.045, 0.085), inWin * 0.8);
          glow = inWin * on * wc * (1.0 + 0.5 * hov + 0.2 * act);
        } else if (vLN.y > 0.5) {
          vec2 e = (vLocal.xz + 0.5) * vScale.xz;
          float edge = min(min(e.x, vScale.x - e.x), min(e.y, vScale.z - e.y));
          float rim = 1.0 - step(0.3, edge);
          col = wall * (0.7 + 0.45 * moon) * 0.95 + rim * vec3(0.07, 0.08, 0.13);
          glow += rim * (hov * vec3(0.25, 0.8, 0.75) + act * vec3(0.08, 0.26, 0.26));
          if (tint == 3.0) {
            vec2 c = floor(e / 0.7); vec2 f = fract(e / 0.7);
            float cell = step(0.22, f.x) * step(f.x, 0.78) * step(0.22, f.y) * step(f.y, 0.78) * step(0.5, edge);
            float bit = step(0.5, h21(c + vInfo.x + floor(uTime * 1.2 + h21(c) * 8.0)));
            float rv = step(length(vWP.xz), uReveal);
            glow += cell * rv * mix(vec3(0.04, 0.10, 0.13), vec3(0.4, 0.95, 0.88), bit) * (1.0 + hov * 0.6);
          }
        }
        col += hov * vec3(0.015, 0.05, 0.06);
        float f = fogF(vDepth);
        col = mix(col, uFogColor, f) + glow * (1.0 - f * 0.7);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

/** Soft stepped glow on flat quads (light pools, packet halos). */
export function glowQuadMaterial(
  color: THREE.ColorRepresentation,
  intensity: number
) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...U,
      uColor: { value: new THREE.Color(color) },
      uIntensity: { value: intensity },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uReveal;
      varying vec2 vUv; varying vec3 vC; varying float vR;
      void main(){
        vUv = uv;
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        #ifdef USE_INSTANCING_COLOR
          vC = instanceColor;
        #else
          vC = vec3(1.0);
        #endif
        vR = step(length(wp.xz), uReveal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uIntensity;
      varying vec2 vUv; varying vec3 vC; varying float vR;
      void main(){
        vec2 p = vUv * 2.0 - 1.0; float d = dot(p, p);
        float a = max(0.0, 1.0 - d); a *= a;
        a = floor(a * 6.0 + 0.5) / 6.0;
        gl_FragColor = vec4(uColor * vC * a * uIntensity * vR, 1.0);
      }`,
  });
}

/** Point-sprite lights that blink by phase and fade into the fog. */
export function pointMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader:
      GL_COMMON +
      /* glsl */ `
      uniform float uPx; attribute float aPhase; attribute float aSize; attribute vec3 color;
      varying vec3 vC;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec4 mv = viewMatrix * wp;
        gl_Position = projectionMatrix * mv;
        float blink = aPhase < 0.0 ? 1.0 : (0.12 + 0.88 * smoothstep(0.6, 0.75, fract(uTime * 0.42 + aPhase)) * (1.0 - smoothstep(0.85, 1.0, fract(uTime * 0.42 + aPhase))));
        float rv = step(length(wp.xz), uReveal);
        vC = color * blink * rv * (1.0 - 0.55 * fogF(-mv.z));
        gl_PointSize = aSize * uPx;
      }`,
    fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); }`,
  });
}
