// Hover: what the pointer is over, the highlight it puts on a district, and the tooltip.
import type { District } from '../config';
import { U } from '../gfx/uniforms';
import { $ } from './dom';
import type { Picker } from './picking';
import type { AppState } from './state';

export function createHover(o: {
  canvas: HTMLCanvasElement;
  state: AppState;
  picker: Picker;
  input: {
    pointer: { x: number; y: number; in: boolean };
    readonly dragging: boolean;
  };
  /** District ids hovered through a floating label or a nav button, or 0. */
  labelHover: () => number;
  navHover: () => number;
}) {
  const { canvas, state, picker, input } = o;
  const tip = $('#tip');

  /** Each frame, once: pick under the pointer, set state.hoverDistrict, and place the tooltip. */
  function update() {
    const pointer = input.pointer;
    let hoverPacket = -1,
      hd: District | null = null;
    if (pointer.in && !input.dragging && state.introDone) {
      hoverPacket = picker.pickPacket(pointer.x, pointer.y);
      if (hoverPacket < 0) hd = picker.pickDistrict(pointer.x, pointer.y);
    }
    state.hoverDistrict = o.labelHover() || o.navHover() || (hd ? hd.idx : 0);
    U.uHover.value = state.hoverDistrict || -1;
    canvas.classList.toggle('hovering', hoverPacket >= 0 || !!hd);
    if (hoverPacket >= 0) {
      tip.style.display = 'block';
      tip.textContent =
        state.mode === 'follow' && hoverPacket === state.followIdx
          ? 'riding this one'
          : 'packet · click to ride';
      tip.style.transform = `translate(${pointer.x + 14}px, ${pointer.y + 12}px)`;
    } else if (hd && hd.key !== state.active) {
      tip.style.display = 'block';
      tip.textContent = `fly to ${hd.name}`;
      tip.style.transform = `translate(${pointer.x + 14}px, ${pointer.y + 12}px)`;
    } else tip.style.display = 'none';
    tip.style.left = '0';
    tip.style.top = '0';
  }

  return { update };
}
