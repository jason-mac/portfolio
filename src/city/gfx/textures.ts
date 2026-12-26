// Canvas-drawn textures (signs, the ground plan, the moon).
import * as THREE from 'three';

export type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

/** A texture painted on a canvas, magnified without blur. userData.redraw() paints it again. */
export function canvasTex(
  w: number,
  h: number,
  draw: Draw
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.userData.redraw = () => {
    draw(g, w, h);
    t.needsUpdate = true;
  };
  return t;
}

/** Signs are first painted before the web fonts arrive; paint them again once they have loaded. */
export function onFontsReady(tex: THREE.CanvasTexture) {
  if (document.fonts) document.fonts.ready.then(() => tex.userData.redraw());
}
