// The camera rig: a framed shot per section, smooth flights between them, the chase cam for a ridden
// packet, and the user's own orbit and zoom on top.
import * as THREE from 'three';
import type { SectionKey } from '../config';
import { angDiff, clamp, ease } from '../math';
import type { World } from '../world';
import type { AppState, ViewKey } from './state';
import type { Viewport } from './viewport';

/** A camera pose: the point it orbits, yaw and pitch around it, and distance. */
export interface Pose {
  tx: number;
  ty: number;
  tz: number;
  yaw: number;
  pitch: number;
  dist: number;
}

interface Flight {
  from: Pose;
  t: number;
  dur: number;
  /** Extra distance at mid-flight, so long trips rise over the city. */
  lift: number;
  /** Extra pitch at mid-flight. */
  rise: number;
}

interface Shot {
  t: THREE.Vector3Tuple;
  yaw: number;
  pitch: number;
  dist: number;
}

const SHOTS: Record<SectionKey, Shot> = {
  home: { t: [0, 4, -8], yaw: -0.3, pitch: 0.235, dist: 138 },
  work: { t: [0, 6, 4], yaw: 0.1, pitch: 0.47, dist: 96 },
  projects: { t: [-42, 8, -42], yaw: 0.8, pitch: 0.44, dist: 88 },
  education: { t: [36, 2, -35], yaw: -0.5, pitch: 0.8, dist: 62 },
  about: { t: [-42, 3, 42], yaw: 0.3, pitch: 0.5, dist: 66 },
  contact: { t: [58, 3, 70], yaw: 0.22, pitch: 0.31, dist: 76 },
  compilers: { t: [-50, 3, 0], yaw: -0.55, pitch: 0.72, dist: 52 },
};

/** Straight down on the whole die: where the intro starts. */
const TOP: Pose = { tx: 0, ty: 0, tz: 0, yaw: 0.0001, pitch: 1.47, dist: 270 };

/** Width of the side panel the view shifts away from, in screen pixels. */
const PANEL_W = 436;

export class CameraRig {
  /** Where the camera is now. */
  readonly pose: Pose = { ...TOP };
  flight: Flight | null = null;
  /** The home shot slowly turns; this is its yaw. */
  homeYaw = SHOTS.home.yaw;
  fov = 46;
  fovTarget = 46;
  /** The user's adjustments on top of the framed shot: drag to orbit, wheel to zoom. */
  readonly user = { yaw: 0, pitch: 0, zoom: 1 };
  /** Smoothed heading of the ridden packet. */
  readonly followDir = new THREE.Vector3(1, 0, 0);
  private readonly tmp = {} as Pose;
  /** Projection shift that keeps an open district clear of the panel. */
  private readonly offset = { x: 0, y: 0 };

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    private readonly world: World,
    private readonly state: AppState,
    private readonly view: Viewport,
    private readonly reduced: boolean
  ) {}

  resetUser() {
    this.user.yaw = 0;
    this.user.pitch = 0;
    this.user.zoom = 1;
  }

  /** The pose a view wants right now. While following, this also turns followDir toward the packet by dt. */
  desired(key: ViewKey, out: Pose, dt = 0): Pose {
    const { state, user } = this;
    if (key === 'follow' && state.followIdx >= 0) {
      const p = this.world.packets.list[state.followIdx];
      // turn the chase direction by angle, not by lerping the vector, so a full U-turn swings round instead of sticking
      const a0 = Math.atan2(this.followDir.z, this.followDir.x);
      const a1 =
        a0 +
        angDiff(a0, Math.atan2(p.dir.z, p.dir.x)) *
          (1 - Math.exp(-dt * (p.manual ? 7 : 2.6))); // snappier while you steer
      this.followDir.set(Math.cos(a1), 0, Math.sin(a1));
      out.tx = p.pos.x + p.dir.x * 3;
      out.ty = 1.4;
      out.tz = p.pos.z + p.dir.z * 3;
      out.yaw = Math.atan2(-this.followDir.x, -this.followDir.z) + user.yaw;
      out.pitch = clamp(0.4 + user.pitch, 0.08, 1.3);
      out.dist = 21 * user.zoom;
      return out;
    }
    const c = SHOTS[key as SectionKey] || SHOTS.home;
    out.tx = c.t[0];
    out.ty = c.t[1];
    out.tz = c.t[2];
    out.yaw =
      (key === 'home'
        ? this.homeYaw
        : c.yaw + Math.sin(state.time * 0.13) * 0.09) + user.yaw;
    out.pitch = clamp(c.pitch + user.pitch, 0.1, 1.4);
    out.dist = c.dist * user.zoom * this.view.aspectMul();
    return out;
  }

  /** Start a flight from the current pose to the active view. */
  flyTo(dur = 2.3) {
    const from = { ...this.pose };
    const d = this.desired(this.state.active, {} as Pose);
    const travel = Math.hypot(d.tx - from.tx, d.tz - from.tz);
    this.flight = {
      from,
      t: 0,
      dur: this.reduced ? 0.01 : dur,
      lift: Math.min(70, travel * 0.55),
      rise: Math.min(0.22, travel * 0.004),
    };
  }

  /** Jump straight to a view. */
  snap(key: ViewKey, dt = 0) {
    this.flight = null;
    Object.assign(this.pose, this.desired(key, {} as Pose, dt));
  }

  /** The intro's sweep from straight above down to the home shot, for e from 0 to 1. */
  sweepFromTop(e: number) {
    this.homeYaw = SHOTS.home.yaw - (1 - e) * 0.6;
    const d = this.desired('home', {} as Pose);
    const cs = this.pose;
    cs.tx = TOP.tx + (d.tx - TOP.tx) * e;
    cs.ty = TOP.ty + (d.ty - TOP.ty) * e;
    cs.tz = TOP.tz + (d.tz - TOP.tz) * e;
    cs.yaw = TOP.yaw + angDiff(TOP.yaw, d.yaw) * e;
    cs.pitch = TOP.pitch + (d.pitch - TOP.pitch) * e;
    cs.dist = TOP.dist + (d.dist - TOP.dist) * e;
  }

  /** Each frame: fly, or ease toward the wanted pose, then place the camera. */
  update(dt: number) {
    const { state, pose: cs, flight, camera, view } = this;
    const d = this.desired(state.active, this.tmp, dt);
    if (flight) {
      flight.t += dt / flight.dur;
      const u = Math.min(1, flight.t),
        e = ease(u),
        f = flight.from,
        arc = Math.sin(Math.PI * e);
      cs.tx = f.tx + (d.tx - f.tx) * e;
      cs.ty = f.ty + (d.ty - f.ty) * e;
      cs.tz = f.tz + (d.tz - f.tz) * e;
      cs.yaw = f.yaw + angDiff(f.yaw, d.yaw) * e;
      cs.pitch = f.pitch + (d.pitch - f.pitch) * e + arc * flight.rise;
      cs.dist = f.dist + (d.dist - f.dist) * e + arc * flight.lift;
      if (u >= 1) this.flight = null;
    } else {
      const following = state.mode === 'follow';
      const k = 1 - Math.exp(-dt * (following ? 5 : 6));
      const driving =
        following &&
        state.followIdx >= 0 &&
        this.world.packets.list[state.followIdx].manual;
      const ky = 1 - Math.exp(-dt * (driving ? 7 : following ? 2.8 : 6));
      cs.tx += (d.tx - cs.tx) * k;
      cs.ty += (d.ty - cs.ty) * k;
      cs.tz += (d.tz - cs.tz) * k;
      cs.yaw += angDiff(cs.yaw, d.yaw) * ky;
      cs.pitch += (d.pitch - cs.pitch) * k;
      cs.dist += (d.dist - cs.dist) * k;
    }
    const cp = Math.cos(cs.pitch);
    camera.position.set(
      cs.tx + cs.dist * cp * Math.sin(cs.yaw),
      Math.max(1.2, cs.ty + cs.dist * Math.sin(cs.pitch)),
      cs.tz + cs.dist * cp * Math.cos(cs.yaw)
    );
    camera.lookAt(cs.tx, cs.ty, cs.tz);
    this.fov += (this.fovTarget - this.fov) * Math.min(1, dt * 3);
    camera.fov = this.fov;
    // shift the projection so the district sits beside the panel, not under it
    let tx = 0,
      ty = 0;
    if (state.panelOpen) {
      if (view.isMobile())
        ty = ((innerHeight * 0.54 * 0.5) / view.SCALE) * 0.85;
      else tx = (PANEL_W * 0.5) / view.SCALE;
    }
    const o = this.offset;
    o.x += (tx - o.x) * Math.min(1, dt * 4);
    o.y += (ty - o.y) * Math.min(1, dt * 4);
    camera.setViewOffset(view.W, view.H, o.x, o.y, view.W, view.H); // also updates the projection
    this.world.sky.position.copy(camera.position);
  }

  /** During the intro: put the camera exactly at the pose, with no easing and no panel shift. */
  placeRaw() {
    const { pose: cs, camera, view } = this;
    const cp = Math.cos(cs.pitch);
    camera.position.set(
      cs.tx + cs.dist * cp * Math.sin(cs.yaw),
      cs.ty + cs.dist * Math.sin(cs.pitch),
      cs.tz + cs.dist * cp * Math.cos(cs.yaw)
    );
    camera.lookAt(cs.tx, cs.ty, cs.tz);
    camera.setViewOffset(view.W, view.H, 0, 0, view.W, view.H);
    this.world.sky.position.copy(camera.position);
  }
}
