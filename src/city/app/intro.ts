// The intro: a die seen from above wakes up into a city, then the camera sweeps down to the home shot.
import { U } from '../gfx/uniforms';
import { clamp, ease } from '../math';
import type { CameraRig } from './camera';
import { $ } from './dom';
import type { AppState } from './state';

const BOOT = [
  'powering on the die…',
  'lighting 100 cores…',
  'routing the network-on-chip…',
  'the city is asleep. welcome in.',
];
/** When the intro ends, in seconds. */
const END = 4.4;

export function createIntro(o: { state: AppState; rig: CameraRig }) {
  const { state, rig } = o;
  const introEl = $('#intro'),
    bootEl = $('#boot'),
    homeCard = $('#home');
  let t = 0;

  /** Any key or click jumps to the end. */
  function skip() {
    if (!state.introDone) t = Math.max(t, END);
  }

  function finish() {
    state.introDone = true;
    introEl.classList.add('gone');
    setTimeout(() => introEl.remove(), 1200);
    U.uReveal.value = 2000;
    state.packetAlpha = 1;
    if (state.mode === 'home') homeCard.classList.remove('hide');
  }

  /** Start without the intro (a ?view= link). */
  function remove() {
    state.introDone = true;
    introEl.remove();
    U.uReveal.value = 2000;
    state.packetAlpha = 1;
  }

  /** Each frame until it is done: the reveal spreads from the centre, traffic fades in, the boot text runs. */
  function run(dt: number) {
    t += dt;
    const r = clamp((t - 0.5) / 2.8, 0, 1);
    U.uReveal.value = (1 - Math.pow(1 - r, 2)) * 150;
    state.packetAlpha = clamp((t - 1.0) / 1.6, 0, 1);
    bootEl.textContent = BOOT[Math.min(BOOT.length - 1, Math.floor(t / 1.0))];
    if (t > 2.9) introEl.classList.add('gone');
    rig.sweepFromTop(ease(clamp((t - 0.9) / 3.5, 0, 1)));
    if (t >= END) finish();
  }

  return { skip, finish, remove, run };
}
