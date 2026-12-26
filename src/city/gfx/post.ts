// The retro post pass. The scene renders into a small target; this pass draws it to the screen with a
// warm tint, a vignette, faint scanlines and a 4x4 Bayer dither that quantises the colours.
import * as THREE from 'three';
import { U } from './uniforms';

export function createPostPass() {
  const rt = new THREE.WebGLRenderTarget(4, 4, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthBuffer: true,
  });
  const material = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: rt.texture }, uTime: U.uTime },
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse; varying vec2 vUv;
      float bayer2(vec2 a){ a = floor(a); return fract(a.x * 0.5 + a.y * a.y * 0.75); }
      float bayer4(vec2 a){ return bayer2(0.5 * a) * 0.25 + bayer2(a); }
      void main(){
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        c += vec3(0.010, 0.012, 0.028) * (1.0 - l);
        c = mix(c, c * vec3(1.06, 1.0, 0.92), smoothstep(0.25, 0.8, l));
        vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.6;
        c *= 0.955 + 0.045 * mod(gl_FragCoord.y, 2.0);
        float d = bayer4(gl_FragCoord.xy) - 0.5;
        c = floor(c * 36.0 + 0.5 + d) / 36.0;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  return { rt, scene, camera };
}
