// Pointer and keyboard: click to fly or ride, drag to orbit, wheel to zoom, keys for sections and steering.
import { ORDER } from '../config';
import { clamp } from '../math';
import type { CameraRig } from './camera';
import type { createNav } from './nav';
import type { Picker } from './picking';
import type { Ride } from './ride';
import type { AppState } from './state';

/** Arrow keys and WASD: quarter turns to the right of where the view faces. */
const STEER_KEYS: Record<string, number | undefined> = {
  arrowup: 0,
  w: 0,
  arrowright: 1,
  d: 1,
  arrowdown: 2,
  s: 2,
  arrowleft: 3,
  a: 3,
};

/** Whether an event's target is inside an element matching selector. */
const within = (t: EventTarget | null, selector: string) =>
  t instanceof Element && t.closest(selector) !== null;

interface Drag {
  x: number;
  y: number;
  /** Past the 5px threshold, so this is a drag and not a click. */
  moved: boolean;
  /** The user's orbit when the drag began. */
  yaw: number;
  pitch: number;
  id: number;
}

export function createInput(o: {
  canvas: HTMLCanvasElement;
  state: AppState;
  rig: CameraRig;
  picker: Picker;
  nav: ReturnType<typeof createNav>;
  ride: Ride;
  skipIntro: () => void;
}) {
  const { canvas, state, rig, picker, nav, ride } = o;
  const user = rig.user;
  /** Last pointer position, and whether it is over the canvas. */
  const pointer = { x: -1, y: -1, in: false };
  let drag: Drag | null = null;

  canvas.addEventListener('pointerdown', (e) => {
    if (!state.introDone) {
      o.skipIntro();
      return;
    }
    drag = {
      x: e.clientX,
      y: e.clientY,
      moved: false,
      yaw: user.yaw,
      pitch: user.pitch,
      id: e.pointerId,
    };
  });
  addEventListener('pointermove', (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.in = e.target === canvas;
    if (drag) {
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 5) {
        drag.moved = true;
        canvas.classList.add('dragging');
        try {
          canvas.setPointerCapture(drag.id);
        } catch {
          /* the pointer is already gone */
        }
      }
      if (drag.moved) {
        user.yaw = drag.yaw - dx * 0.006;
        user.pitch = clamp(drag.pitch + dy * 0.004, -0.4, 0.8);
      }
    }
  });
  addEventListener('pointerup', (e) => {
    if (drag && !drag.moved && e.target === canvas)
      onClick(e.clientX, e.clientY);
    // the home shot keeps turning from wherever the drag left it
    if (drag && drag.moved && state.mode === 'home') {
      rig.homeYaw += user.yaw;
      user.yaw = 0;
    }
    drag = null;
    canvas.classList.remove('dragging');
  });
  canvas.addEventListener('pointerleave', () => {
    pointer.in = false;
  });
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      user.zoom = clamp(user.zoom * (1 + e.deltaY * 0.0011), 0.45, 1.7);
    },
    { passive: false }
  );

  /** A click on a packet rides it; on a district flies there; on empty ground stops riding. */
  function onClick(cx: number, cy: number) {
    const pi = picker.pickPacket(cx, cy);
    if (pi >= 0 && (state.mode !== 'follow' || pi !== state.followIdx)) {
      ride.startFollow(pi);
      return;
    }
    const d = picker.pickDistrict(cx, cy);
    if (d) {
      if (state.active !== d.key) nav.go(d.key);
    } else if (state.mode === 'follow') ride.stopFollow(true);
  }

  addEventListener('keydown', (e) => {
    if (within(e.target, 'input,textarea')) return;
    if (!state.introDone) {
      o.skipIntro();
      return;
    }
    const sk = STEER_KEYS[e.key.toLowerCase()];
    if (
      state.mode === 'follow' &&
      e.key === ' ' &&
      !within(e.target, 'button, a')
    ) {
      // a focused button keeps Space for itself
      e.preventDefault();
      if (!e.repeat) ride.togglePause();
    } else if (
      state.mode === 'follow' &&
      sk !== undefined &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.altKey
    ) {
      e.preventDefault();
      ride.steer(sk);
    } else if (e.key === 'Escape') {
      if (state.mode === 'follow') ride.stopFollow(true);
      else nav.go('home');
    } else if (/^[0-6]$/.test(e.key)) nav.go(ORDER[+e.key]);
    else if (e.key === 'ArrowRight' && state.mode === 'district') nav.step(1);
    else if (e.key === 'ArrowLeft' && state.mode === 'district') nav.step(-1);
  });

  return {
    pointer,
    get dragging() {
      return drag !== null;
    },
  };
}
