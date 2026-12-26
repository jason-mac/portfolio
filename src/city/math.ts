export const clamp = (v: number, a: number, b: number) =>
  Math.max(a, Math.min(b, v));

/** Cubic ease in and out, for u from 0 to 1. */
export const ease = (u: number) =>
  u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;

/** The signed shortest turn from angle a to angle b, in radians. */
export function angDiff(a: number, b: number) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** A grid direction (x, z) turned k quarter turns to the right. */
export function turnRight(x: number, z: number, k: number): [number, number] {
  for (let i = 0; i < k; i++) [x, z] = [-z, x];
  return [x, z];
}
