import type { SectionKey } from '../config';

export type Mode = 'home' | 'district' | 'follow';
/** A section, or riding a packet. */
export type ViewKey = SectionKey | 'follow';

/** App state that several modules read and write. */
export interface AppState {
  mode: Mode;
  /** The view the camera is framing. */
  active: ViewKey;
  /** Index of the packet being ridden, or -1. */
  followIdx: number;
  /** Seconds of simulation time. */
  time: number;
  panelOpen: boolean;
  introDone: boolean;
  /** Brightness of the traffic, faded in by the intro. */
  packetAlpha: number;
  /** District id highlighted by the pointer, a label or the nav, or 0. */
  hoverDistrict: number;
}

export const reducedMotion = matchMedia(
  '(prefers-reduced-motion: reduce)'
).matches;
