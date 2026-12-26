// Riding a packet: the marker on it, start and stop, pause, steering, and the follow bar.
import * as THREE from 'three';
import { U } from '../gfx/uniforms';
import { turnRight } from '../math';
import type { Packet } from '../sim/packets';
import type { World } from '../world';
import type { CameraRig } from './camera';
import { $, setText, setViewQuery } from './dom';
import type { Game } from './game';
import type { GoOptions } from './nav';
import type { AppState, ViewKey } from './state';

export type Ride = ReturnType<typeof createRide>;

export function createRide(o: {
  scene: THREE.Scene;
  world: World;
  state: AppState;
  rig: CameraRig;
  /** The minigame (made after this, so its beacon draws after the marker). */
  game: () => Game;
  markCurrent: (key: ViewKey) => void;
  goHome: () => void;
}) {
  const { scene, world, state, rig } = o;

  const marker = new THREE.Group();
  const mcore = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.4, 0.55),
    new THREE.MeshBasicMaterial({ color: 0xbffcf4 })
  );
  const mhalo = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 0.75, 1.0),
    new THREE.MeshBasicMaterial({
      color: 0x2a8f88,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const mbeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.6, 9, 6, 1, true).translate(0, 4.5, 0),
    new THREE.MeshBasicMaterial({
      color: 0x2a8f88,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  marker.add(mcore, mhalo, mbeam);
  marker.visible = false;
  scene.add(marker);

  const followEl = $('#follow'),
    pauseBtn = $('#fpause'),
    fidEl = $('#fid'),
    routeEl = $('#froute'),
    timeEl = $('#ftime');
  const panel = $('#panel'),
    homeCard = $('#home');
  const current = (): Packet => world.packets.list[state.followIdx];

  /** The packet with the longest way still to go on its route. */
  function pickVisiblePacket() {
    let best = 0,
      bs = -1;
    world.packets.list.forEach((p, i) => {
      const s = p.total - p.s;
      if (s > bs) {
        bs = s;
        best = i;
      }
    });
    return best;
  }

  function startFollow(i: number, opts: GoOptions = {}) {
    if (state.mode !== 'follow') rig.resetUser();
    if (state.followIdx >= 0 && state.followIdx !== i) {
      world.packets.release(current());
      o.game().endRun();
    }
    state.followIdx = i;
    state.mode = 'follow';
    state.active = 'follow';
    rig.followDir.copy(world.packets.list[i].dir);
    state.panelOpen = false;
    panel.classList.remove('open');
    homeCard.classList.add('hide');
    U.uActive.value = -1;
    followEl.classList.add('on');
    rig.fovTarget = 56;
    marker.visible = true;
    updateFollowHud();
    o.markCurrent('follow');
    if (opts.instant) {
      rig.snap('follow', 1);
      rig.fov = rig.fovTarget;
    } else rig.flyTo(1.8);
    setViewQuery('follow');
  }

  function stopFollow(goHome: boolean) {
    if (state.mode !== 'follow') return;
    world.packets.release(current());
    o.game().endRun();
    state.followIdx = -1;
    state.mode = 'home';
    state.active = 'home';
    marker.visible = false;
    followEl.classList.remove('on');
    rig.fovTarget = 46;
    if (goHome) o.goHome();
  }

  /** The packet's heading turned by however far the view has been dragged, in whole quarter turns. */
  function viewFwd(p: Packet) {
    const k = ((Math.round(-rig.user.yaw / (Math.PI / 2)) % 4) + 4) % 4;
    return turnRight(p.head[0], p.head[1], k);
  }

  /** q: quarter turns to the right of where the view faces (0 straight, 1 right, 2 back, 3 left). */
  function steer(q: number) {
    if (state.mode !== 'follow' || state.followIdx < 0) return;
    const p = current();
    world.packets.drive(p);
    o.game().ensureRunning(p);
    const [fx, fz] = viewFwd(p);
    p.want = turnRight(fx, fz, q);
    if (p.hold) setHold(false); // steering also ends the pause
    updateFollowHud();
  }

  /** Pause: freeze your packet and look around. Resuming swings the view back behind it. */
  function setHold(on: boolean) {
    if (state.followIdx < 0) return;
    current().hold = on;
    if (!on) rig.resetUser();
    updateFollowHud();
  }

  function togglePause() {
    if (state.followIdx >= 0) setHold(!current().hold);
  }

  function updateFollowHud() {
    if (state.followIdx < 0) return;
    const p = current();
    setText(
      fidEl,
      '0x' + (p.id + 0x40).toString(16).toUpperCase().padStart(2, '0')
    );
    let route: string,
      clock = '';
    if (!p.manual)
      route = `router (${p.from[0]},${p.from[1]}) → (${p.to[0]},${p.to[1]}) · ${p.hops} hops · arrows to steer`;
    else ({ route, clock } = o.game().status(p, viewFwd(p)));
    if (p.hold) clock = clock ? `paused · ${clock}` : 'paused';
    setText(routeEl, route);
    setText(timeEl, clock);
    setText(pauseBtn, p.hold ? 'resume (space)' : 'pause (space)');
  }

  /** Each frame: keep the marker on the packet. */
  function updateMarker() {
    if (state.followIdx < 0) return;
    const p = current();
    marker.position.set(p.pos.x, 0.55, p.pos.z);
    marker.rotation.y = -Math.atan2(p.dir.z, p.dir.x);
    mhalo.scale.setScalar(1 + 0.15 * Math.sin(state.time * 9));
  }

  // a mouse click leaves focus on the button, where Space would press it again, so drop focus after pointer clicks
  document.querySelectorAll<HTMLElement>('[data-steer]').forEach((b) =>
    b.addEventListener('click', (e) => {
      steer(+(b.dataset.steer ?? 0));
      if (e.detail) b.blur();
    })
  );
  pauseBtn.addEventListener('click', (e) => {
    togglePause();
    if (e.detail) pauseBtn.blur();
  });
  $('#fstop').addEventListener('click', () => stopFollow(true));

  return {
    pickVisiblePacket,
    startFollow,
    stopFollow,
    steer,
    togglePause,
    updateFollowHud,
    updateMarker,
  };
}
