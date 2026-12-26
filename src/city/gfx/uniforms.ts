// Uniforms shared by every custom shader, and the GLSL helpers they include.
import * as THREE from 'three';

export const U = {
  uTime: { value: 0 },
  /** Radius of the part of the city that is awake (grows during the intro). */
  uReveal: { value: 0 },
  /** District id under the pointer, or -1. */
  uHover: { value: -1 },
  /** District id that is open, or -1. */
  uActive: { value: -1 },
  // 0x161a33 converted from sRGB to linear. It is the only colour in the city that gets
  // converted (main.ts turns three's colour management off), so the conversion is spelled out.
  uFogColor: {
    value: new THREE.Color()
      .setRGB(0x16 / 255, 0x1a / 255, 0x33 / 255, THREE.LinearSRGBColorSpace)
      .convertSRGBToLinear(),
  },
  uFogNear: { value: 120 },
  uFogFar: { value: 460 },
  uMoonDir: { value: new THREE.Vector3(-0.42, 0.5, -0.76).normalize() },
  /** Fades the traffic in during the intro. */
  uPacket: { value: 0 },
  /** Point-sprite scale: keeps lights the same on-screen size at any render scale. */
  uPx: { value: 1 },
};

/** Where the moon sits in the sky dome. */
export const MOON_SKY = new THREE.Vector3(-0.12, 0.125, -1).normalize();

export const GL_COMMON = /* glsl */ `
uniform float uTime; uniform float uReveal; uniform float uHover; uniform float uActive;
uniform vec3 uFogColor; uniform float uFogNear; uniform float uFogFar; uniform vec3 uMoonDir;
float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float fogF(float d){ return smoothstep(uFogNear, uFogFar, d); }
`;
