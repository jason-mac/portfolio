// Section navigation. go() switches views: camera, panel, nav state and the address bar.
import { ORDER, districtByKey, type DistrictKey } from '../config';
import { U } from '../gfx/uniforms';
import type { CameraRig } from './camera';
import { $, setViewQuery } from './dom';
import type { AppState, ViewKey } from './state';

const SECTIONS = ORDER.slice(1) as DistrictKey[];

export interface GoOptions {
  /** Jump instead of flying. */
  instant?: boolean;
}

export function createNav(o: {
  state: AppState;
  rig: CameraRig;
  params: URLSearchParams;
  /** Start riding a packet. */
  follow: (opts: GoOptions) => void;
  /** Stop riding without changing view. */
  unfollow: () => void;
}) {
  const { state, rig } = o;
  const panel = $('#panel'),
    homeCard = $('#home'),
    pscroll = $('#pscroll'),
    pcoord = $('#pcoord');
  // [data-go]: the brand link and the nav buttons
  const buttons = [...document.querySelectorAll<HTMLElement>('[data-go]')].map(
    (b) => ({ b, d: districtByKey(b.dataset.go ?? null) })
  );
  // ?hover=<district> pins a highlight (for screenshots) until the pointer leaves a nav button
  let hovered = districtByKey(o.params.get('hover'))?.idx ?? 0;

  for (const { b, d } of buttons) {
    b.addEventListener('click', (e) => {
      e.preventDefault();
      go(b.dataset.go as ViewKey);
    });
    if (d) {
      b.addEventListener('pointerenter', () => {
        hovered = d.idx;
      });
      b.addEventListener('pointerleave', () => {
        hovered = 0;
      });
      if (o.params.get('hover')) b.dataset.pinned = '1';
    }
  }
  $('#closeBtn').addEventListener('click', () => go('home'));
  $('#prevBtn').addEventListener('click', () => step(-1));
  $('#nextBtn').addEventListener('click', () => step(1));

  /** aria-current on the nav button for this view (the brand link never counts). */
  function markCurrent(key: ViewKey) {
    for (const { b } of buttons)
      b.setAttribute(
        'aria-current',
        String(b.dataset.go === key && b.closest('#nav') !== null)
      );
  }

  function go(key: ViewKey, opts: GoOptions = {}) {
    if (key === 'follow') {
      o.follow(opts);
      return;
    }
    if (state.mode === 'follow') o.unfollow();
    const changed = key !== state.active;
    state.active = key;
    state.mode = key === 'home' ? 'home' : 'district';
    rig.resetUser();
    if (key === 'home') rig.homeYaw = rig.pose.yaw;
    if (opts.instant) rig.snap(key);
    else if (changed || !rig.flight) rig.flyTo(key === 'home' ? 2.0 : 2.4);
    markCurrent(key);
    const d = districtByKey(key);
    U.uActive.value = d ? d.idx : -1;
    state.panelOpen = !!d;
    panel.classList.toggle(
      'open',
      state.panelOpen || document.body.classList.contains('plain')
    );
    document
      .querySelectorAll<HTMLElement>('section[data-sec]')
      .forEach((s) => s.classList.toggle('show', s.dataset.sec === key));
    if (d) {
      const [i0, j0, i1, j1] = d.tiles;
      pcoord.textContent = `district 0${d.idx} · cores (${i0}..${i1}, ${j0}..${j1})`;
      pscroll.scrollTop = 0;
    }
    homeCard.classList.toggle('hide', !(key === 'home' && state.introDone));
    setViewQuery(key);
  }

  /** Previous or next district, wrapping around. */
  function step(dir: number) {
    const i = SECTIONS.indexOf(state.active as DistrictKey);
    go(SECTIONS[(i + dir + SECTIONS.length * 2) % SECTIONS.length] || 'work');
  }

  /** Light the nav button of the highlighted district. */
  function highlight(hover: number) {
    for (const { b, d } of buttons)
      b.classList.toggle('hot', !!d && d.idx === hover);
  }

  return {
    go,
    step,
    markCurrent,
    highlight,
    /** District id of the nav button under the pointer (or pinned by ?hover), or 0. */
    get hovered() {
      return hovered;
    },
  };
}
