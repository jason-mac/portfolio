// Grid, districts and other constants shared by the world and the app.
import * as THREE from 'three';

/** Tiles per side of the die. */
export const N = 10;
/** One tile plus its street, in world units. */
export const PITCH = 12;
export const HALF = 60;
/** Where the I/O ring wall stands. */
export const WALL = 63.5;
/** Speed of a packet you are steering. */
export const DRIVE = 13;

/** Centre of tile i. */
export const tc = (i: number) => -HALF + PITCH * (i + 0.5);
/** Street line k (streets run between tiles, 0..N). */
export const sl = (k: number) => -HALF + PITCH * k;

/** Section order: the nav order and the digit keys 0-6. */
export const ORDER = [
  'home',
  'work',
  'projects',
  'education',
  'about',
  'contact',
  'compilers',
] as const;
export type SectionKey = (typeof ORDER)[number];
export type DistrictKey = Exclude<SectionKey, 'home'>;

// District ids, as in DISTRICTS below. Buildings carry them so the shader can light a district.
export const D_WORK = 1;
export const D_PROJ = 2;
export const D_EDU = 3;
export const D_ABOUT = 4;
export const D_CON = 5;
export const D_COMP = 6;

type Rect = [number, number, number, number];

export interface District {
  key: DistrictKey;
  idx: number;
  name: string;
  sub: string;
  /** Tile range [i0, j0, i1, j1], inclusive. */
  tiles: Rect;
  /** Height of the pointer's pick box. */
  top: number;
  /** Far corner in world units, for a district that spills past the grid (the harbor). */
  ext?: [number, number];
  /** Where the floating district label sits. */
  label: THREE.Vector3Tuple;
  /** World rectangle [x0, z0, x1, z1]. */
  bounds: Rect;
  box: THREE.Box3;
}

function district(d: Omit<District, 'bounds' | 'box'>): District {
  const [i0, j0, i1, j1] = d.tiles;
  const bounds: Rect = [
    sl(i0),
    sl(j0),
    d.ext ? d.ext[0] : sl(i1 + 1),
    d.ext ? d.ext[1] : sl(j1 + 1),
  ];
  const box = new THREE.Box3(
    new THREE.Vector3(bounds[0], -1, bounds[1]),
    new THREE.Vector3(bounds[2], d.top, bounds[3])
  );
  return { ...d, bounds, box };
}

export const DISTRICTS: District[] = [
  district({
    key: 'work',
    idx: D_WORK,
    name: 'Work',
    sub: 'inference district',
    tiles: [3, 4, 6, 6],
    top: 26,
    label: [-2, 31, 4],
  }),
  district({
    key: 'projects',
    idx: D_PROJ,
    name: 'Projects',
    sub: 'three landmarks',
    tiles: [0, 0, 2, 2],
    top: 38,
    label: [-30, 25, -46],
  }),
  district({
    key: 'education',
    idx: D_EDU,
    name: 'Education',
    sub: 'ubc campus',
    tiles: [7, 0, 9, 2],
    top: 18,
    label: [42, 21, -42],
  }),
  district({
    key: 'about',
    idx: D_ABOUT,
    name: 'About',
    sub: 'home block',
    tiles: [0, 7, 2, 9],
    top: 14,
    label: [-42, 17, 40],
  }),
  district({
    key: 'contact',
    idx: D_CON,
    name: 'Contact',
    sub: 'i/o harbor',
    tiles: [7, 8, 9, 9],
    top: 16,
    ext: [96, 98],
    label: [70, 18, 74],
  }),
  district({
    key: 'compilers',
    idx: D_COMP,
    name: 'Compilers',
    sub: 'the compiler works',
    tiles: [0, 4, 1, 5],
    top: 16,
    label: [-48, 17, -2],
  }),
];

export const districtByKey = (key: string | null) =>
  DISTRICTS.find((d) => d.key === key);

/** The district that owns tile (i, j), or 0. */
export function districtAt(i: number, j: number) {
  for (const d of DISTRICTS) {
    const [i0, j0, i1, j1] = d.tiles;
    if (i >= i0 && i <= i1 && j >= j0 && j <= j1) return d.idx;
  }
  return 0;
}
