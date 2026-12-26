// What is under a screen point: a packet (within 15px of it) or a district's pick box.
import * as THREE from 'three';
import { DISTRICTS, type District } from '../config';
import type { World } from '../world';
import type { Viewport } from './viewport';

export type Picker = ReturnType<typeof createPicker>;

export function createPicker(
  camera: THREE.PerspectiveCamera,
  world: World,
  view: Viewport
) {
  const ray = new THREE.Raycaster(),
    ndc = new THREE.Vector2(),
    hit = new THREE.Vector3();

  /** The nearest district whose pick box the ray through (cx, cy) hits. */
  function pickDistrict(cx: number, cy: number) {
    ndc.set(
      (cx / (view.W * view.SCALE)) * 2 - 1,
      -(cy / (view.H * view.SCALE)) * 2 + 1
    );
    ray.setFromCamera(ndc, camera);
    let best: District | null = null,
      bd = Infinity;
    for (const d of DISTRICTS)
      if (ray.ray.intersectBox(d.box, hit)) {
        const dd = hit.distanceTo(ray.ray.origin);
        if (dd < bd) {
          bd = dd;
          best = d;
        }
      }
    return best;
  }

  /** Index of the packet nearest (cx, cy) on screen, within 15px, or -1. */
  function pickPacket(cx: number, cy: number) {
    let best = -1,
      bd = 15 * 15;
    world.packets.list.forEach((p, i) => {
      const v = view.project(p.pos);
      if (v.z > 1) return;
      const sx = view.toPxX(v.x),
        sy = view.toPxY(v.y);
      const d2 = (sx - cx) ** 2 + (sy - cy) ** 2;
      if (d2 < bd) {
        bd = d2;
        best = i;
      }
    });
    return best;
  }

  return { pickDistrict, pickPacket };
}
