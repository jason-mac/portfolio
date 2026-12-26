// The app: renderer and post pass, the world, the camera rig, the UI, and the frame loop.
import * as THREE from 'three';
import { createPostPass } from '../gfx/post';
import { U } from '../gfx/uniforms';
import { buildCity } from '../world';
import { CameraRig } from './camera';
import { $ } from './dom';
import { createGame, type Game } from './game';
import { createHover } from './hover';
import { createHud } from './hud';
import { createInput } from './input';
import { createIntro } from './intro';
import { createLabels } from './labels';
import { createNav, type GoOptions } from './nav';
import { createPicker } from './picking';
import { createRide, type Ride } from './ride';
import { reducedMotion as reduced, type AppState, type ViewKey } from './state';
import { Viewport } from './viewport';

export interface CityHandle {
  /** Re-fit and re-frame, after the page comes back from text mode. */
  resync(): void;
  go(key: ViewKey, opts?: GoOptions): void;
}

/** view0: the view a ?view= link asked for, which also skips the intro. */
export function startCity(
  renderer: THREE.WebGLRenderer,
  params: URLSearchParams,
  view0: ViewKey | null
): CityHandle {
  const canvas = renderer.domElement;
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x06070e);

  // creation order sets three's draw order for ties, so the post pass comes first, then the world
  const post = createPostPass();
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(
    U.uFogColor.value,
    U.uFogNear.value,
    U.uFogFar.value
  );
  const camera = new THREE.PerspectiveCamera(46, 1, 0.5, 3200);
  const world = buildCity(scene);

  const view = new Viewport(renderer, post.rt, camera);
  addEventListener('resize', () => view.resize());
  view.resize();

  const state: AppState = {
    mode: 'home',
    active: 'home',
    followIdx: -1,
    time: 0,
    panelOpen: false,
    introDone: false,
    packetAlpha: 0,
    hoverDistrict: 0,
  };
  const rig = new CameraRig(camera, world, state, view, reduced);

  // nav, ride and the game call each other, so some are reached through these late bindings
  let ride!: Ride, game!: Game;
  const nav = createNav({
    state,
    rig,
    params,
    follow: (opts) => ride.startFollow(ride.pickVisiblePacket(), opts),
    unfollow: () => ride.stopFollow(false),
  });
  const labels = createLabels({
    world,
    view,
    state,
    reduced,
    go: (key) => nav.go(key),
  });
  ride = createRide({
    scene,
    world,
    state,
    rig,
    game: () => game,
    markCurrent: nav.markCurrent,
    goHome: () => nav.go('home'),
  });
  game = createGame({ scene, world, state, followEl: $('#follow') });
  const picker = createPicker(camera, world, view);
  const intro = createIntro({ state, rig });
  const input = createInput({
    canvas,
    state,
    rig,
    picker,
    nav,
    ride,
    skipIntro: intro.skip,
  });
  const hover = createHover({
    canvas,
    state,
    picker,
    input,
    labelHover: () => labels.hovered,
    navHover: () => nav.hovered,
  });
  const hud = createHud({
    world,
    state,
    camera,
    rig,
    beacon: game.beacon,
    go: nav.go,
    updateFollowHud: ride.updateFollowHud,
  });

  if (view0) {
    intro.remove();
    if (view0 === 'follow') {
      // let the traffic run a moment so the ride starts mid-route
      nav.go('home', { instant: true });
      for (let k = 0; k < 4; k++) world.update((state.time += 0.25), 0.25, 1);
      ride.startFollow(ride.pickVisiblePacket(), { instant: true });
    } else nav.go(view0, { instant: true });
  } else if (reduced) {
    intro.finish();
    nav.go('home', { instant: true });
  } else {
    state.mode = 'home';
    state.active = 'home';
    nav.markCurrent('home');
  }

  let last = performance.now();
  function frame(now: number) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (document.body.classList.contains('plain')) return;
    state.time += dt;
    if (!state.introDone) intro.run(dt);
    if (state.mode === 'home' && !input.dragging && state.introDone)
      rig.homeYaw += dt * (reduced ? 0.008 : 0.035);
    world.update(state.time, dt, state.packetAlpha);
    game.tick(dt);
    if (state.mode === 'follow') ride.updateFollowHud();
    ride.updateMarker();
    if (state.introDone || state.mode !== 'home') rig.update(dt);
    else rig.placeRaw();
    hover.update();
    world.setOutline(state.hoverDistrict, U.uActive.value, dt);
    nav.highlight(state.hoverDistrict);
    labels.update(!rig.flight);
    hud.update(dt);
    renderer.setRenderTarget(post.rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(post.scene, post.camera);
  }
  requestAnimationFrame(frame);

  return {
    resync() {
      view.resize();
      nav.go(state.active === 'follow' ? 'home' : state.active, {
        instant: true,
      });
    },
    go: nav.go,
  };
}
