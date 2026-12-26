// Floating labels: one per district, and smaller ones over the landmarks of the district that is open.
import * as THREE from 'three';
import { DISTRICTS, type DistrictKey } from '../config';
import { clamp } from '../math';
import type { World } from '../world';
import { $ } from './dom';
import type { AppState } from './state';
import type { Viewport } from './viewport';

interface Sub {
  el: HTMLElement;
  key: string;
  pos: THREE.Vector3;
}

export function createLabels(o: {
  world: World;
  view: Viewport;
  state: AppState;
  reduced: boolean;
  go: (key: DistrictKey) => void;
}) {
  const { world, view, state } = o;
  const root = $('#labels');
  let hovered = 0;

  const labels = DISTRICTS.map((d) => {
    const el = document.createElement('button');
    el.className = 'dl';
    el.type = 'button';
    el.innerHTML = `<span class="num">0${d.idx}</span>${d.name}<small>${d.sub}</small>`;
    el.addEventListener('click', () => o.go(d.key));
    el.addEventListener('pointerenter', () => {
      hovered = d.idx;
    });
    el.addEventListener('pointerleave', () => {
      hovered = 0;
    });
    root.appendChild(el);
    return { el, d, pos: new THREE.Vector3(...d.label) };
  });

  const subs: Sub[] = [];
  for (const [key, list] of Object.entries(world.sublabels)) {
    for (const s of list) {
      let el: HTMLElement;
      if (s.href) {
        const a = document.createElement('a');
        a.href = s.href;
        if (!s.href.startsWith('mailto:')) {
          a.target = '_blank';
          a.rel = 'noopener';
        }
        el = a;
      } else if (s.card) {
        const card = s.card;
        const b = document.createElement('button');
        b.type = 'button';
        b.addEventListener('click', () => flashCard(card));
        el = b;
      } else el = document.createElement('div');
      el.className = 'sl hide';
      el.innerHTML = `${s.t}${s.href ? ' ↗' : ''}<small>${s.s}</small>`;
      root.appendChild(el);
      subs.push({ el, key, pos: new THREE.Vector3(...s.p) });
    }
  }

  /** Scroll the panel to a card and flash its border. */
  function flashCard(id: string) {
    const c = document.getElementById(id);
    if (!c) return;
    c.scrollIntoView({
      behavior: o.reduced ? 'auto' : 'smooth',
      block: 'center',
    });
    c.classList.remove('flash');
    void c.offsetWidth; // restart the transition
    c.classList.add('flash');
    setTimeout(() => c.classList.remove('flash'), 1600);
  }

  /** Pin a label above a world point. Returns the point's screen position, even when it is off screen. */
  function place(el: HTMLElement, p: THREE.Vector3, lift: number) {
    const v = view.project(p);
    const sx = view.toPxX(v.x),
      sy = view.toPxY(v.y);
    if (v.z > 1 || Math.abs(v.x) > 1.15 || Math.abs(v.y) > 1.15) {
      el.style.visibility = 'hidden';
      return { sx, sy };
    }
    const x = clamp(sx, 70, innerWidth - 70);
    el.style.visibility = 'visible';
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${(sy - lift).toFixed(1)}px, 0) translate(-50%, -100%)`;
    return { sx, sy };
  }

  /** Each frame. settled: no camera flight in progress (sublabels wait for it to land). */
  function update(settled: boolean) {
    for (const l of labels) {
      const { sx, sy } = place(l.el, l.pos, 14);
      const blocked =
        sy < 96 ||
        (state.panelOpen && !view.isMobile() && sx > innerWidth - 470) ||
        (state.panelOpen && view.isMobile() && sy > innerHeight * 0.44);
      const hide =
        !state.introDone ||
        l.d.key === state.active ||
        state.mode === 'follow' ||
        blocked;
      l.el.classList.toggle('hide', hide);
      l.el.classList.toggle('hot', l.d.idx === state.hoverDistrict);
    }
    for (const s of subs) {
      const on = s.key === state.active && settled && state.introDone;
      // a hidden label that is not coming on stays hidden, wherever it would be
      const sy =
        on || !s.el.classList.contains('hide') ? place(s.el, s.pos, 6).sy : 0;
      s.el.classList.toggle(
        'hide',
        !on || sy < 84 || (view.isMobile() && sy > innerHeight * 0.44)
      );
    }
  }

  return {
    update,
    /** District id of the label under the pointer, or 0. */
    get hovered() {
      return hovered;
    },
  };
}
