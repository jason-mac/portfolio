// Sizing: the city renders at a small resolution and the canvas is scaled up with pixelated CSS.
import * as THREE from 'three';
import { U } from '../gfx/uniforms';

export class Viewport {
  /** Render size in pixels. */
  W = 1;
  H = 1;
  /** Screen pixels per render pixel. */
  SCALE = 2;
  private readonly pv = new THREE.Vector3();

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly rt: THREE.WebGLRenderTarget,
    private readonly camera: THREE.PerspectiveCamera
  ) {}

  resize() {
    const w = innerWidth,
      h = innerHeight;
    this.SCALE = Math.max(1, Math.round(h / 900)); // ~full resolution: crisp signs, the retro feel comes from the dither
    U.uPx.value = 2 / this.SCALE;
    this.W = Math.ceil(w / this.SCALE);
    this.H = Math.ceil(h / this.SCALE);
    this.renderer.setSize(this.W, this.H, false);
    const canvas = this.renderer.domElement;
    canvas.style.width = this.W * this.SCALE + 'px';
    canvas.style.height = this.H * this.SCALE + 'px';
    this.rt.setSize(this.W, this.H);
    this.camera.aspect = this.W / this.H;
    this.camera.updateProjectionMatrix();
  }

  isMobile() {
    return innerWidth <= 760;
  }

  /** Portrait screens pull the camera back so a district still fits. */
  aspectMul() {
    const a = innerWidth / innerHeight;
    return a < 1 ? Math.pow(Math.min(2.1, 1 / a), 0.78) : 1;
  }

  /** A world point in normalised device coordinates (z > 1 means behind the camera). Reuses one vector. */
  project(p: THREE.Vector3) {
    return this.pv.copy(p).project(this.camera);
  }

  /** Device x or y in [-1, 1] to screen pixels. */
  toPxX(x: number) {
    return (x * 0.5 + 0.5) * this.W * this.SCALE;
  }
  toPxY(y: number) {
    return (-y * 0.5 + 0.5) * this.H * this.SCALE;
  }
}
