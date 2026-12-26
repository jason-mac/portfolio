// The HUD: clock, network load and token rate, and the minimap (which is also a way to fly somewhere).
import * as THREE from 'three';
import { DISTRICTS, WALL } from '../config';
import { clamp } from '../math';
import type { World } from '../world';
import type { CameraRig } from './camera';
import { $ } from './dom';
import type { AppState, ViewKey } from './state';

/** Minimap size and padding in pixels, and pixels per world unit (the die is 136 units across). */
const MS = 132,
  MP = 8,
  MK = (MS - MP * 2) / 136;
const mx = (x: number) => MP + (x + 68) * MK,
  mz = (z: number) => MP + (z + 68) * MK;

export function createHud(o: {
  world: World;
  state: AppState;
  camera: THREE.PerspectiveCamera;
  rig: CameraRig;
  beacon: THREE.Object3D;
  go: (key: ViewKey) => void;
  /** Refresh the follow bar (the HUD tick also does that). */
  updateFollowHud: () => void;
}) {
  const { world, state, camera, rig, beacon } = o;
  const hud = $('#hud'),
    pkts = $('#pkts'),
    toks = $('#toks'),
    nocbar = $('#nocbar'),
    clock = $('#clock');
  const mini = $<HTMLCanvasElement>('#mini'),
    mg = mini.getContext('2d')!;

  mini.addEventListener('click', (e) => {
    const r = mini.getBoundingClientRect();
    const wx = ((e.clientX - r.left) * (MS / r.width)) / MK - 68 - MP / MK,
      wz = ((e.clientY - r.top) * (MS / r.height)) / MK - 68 - MP / MK;
    const d = DISTRICTS.find(
      (d) =>
        wx >= d.bounds[0] &&
        wx <= d.bounds[2] &&
        wz >= d.bounds[1] &&
        wz <= d.bounds[3]
    );
    o.go(d ? d.key : 'home');
  });

  function drawMini() {
    mg.fillStyle = '#070a14';
    mg.fillRect(0, 0, MS, MS);
    mg.fillStyle = '#0e1429';
    mg.fillRect(mx(-WALL), mz(-WALL), WALL * 2 * MK, WALL * 2 * MK);
    mg.fillStyle = '#18203c';
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 10; j++)
        mg.fillRect(
          Math.round(mx(-54 + i * 12 - 4.5)),
          Math.round(mz(-54 + j * 12 - 4.5)),
          Math.round(9 * MK),
          Math.round(9 * MK)
        );
    for (const d of DISTRICTS) {
      const [x0, z0, x1, z1] = d.bounds;
      const hot = d.idx === state.hoverDistrict,
        on = d.key === state.active;
      if (on || hot) {
        mg.fillStyle = hot
          ? 'rgba(111,224,214,0.25)'
          : 'rgba(255,184,103,0.18)';
        mg.fillRect(mx(x0), mz(z0), (x1 - x0) * MK, (z1 - z0) * MK);
      }
      mg.strokeStyle = hot
        ? '#6fe0d6'
        : on
          ? '#ffb867'
          : 'rgba(255,184,103,0.45)';
      mg.strokeRect(
        Math.round(mx(x0)) + 0.5,
        Math.round(mz(z0)) + 0.5,
        Math.round((x1 - x0) * MK) - 1,
        Math.round((z1 - z0) * MK) - 1
      );
    }
    mg.fillStyle = '#6fe0d6';
    for (const p of world.packets.list)
      mg.fillRect(Math.round(mx(p.pos.x)), Math.round(mz(p.pos.z)), 1, 1);
    if (beacon.visible) {
      mg.fillStyle = '#ffb867';
      mg.fillRect(
        Math.round(mx(beacon.position.x)) - 2,
        Math.round(mz(beacon.position.z)) - 2,
        5,
        5
      );
    }
    if (state.followIdx >= 0) {
      const p = world.packets.list[state.followIdx];
      mg.fillStyle = '#fff';
      mg.fillRect(
        Math.round(mx(p.pos.x)) - 1,
        Math.round(mz(p.pos.z)) - 1,
        3,
        3
      );
    }
    // the camera, as an arrow pointing where it looks
    const cs = rig.pose;
    const cx = clamp(mx(camera.position.x), 3, MS - 3),
      cz = clamp(mz(camera.position.z), 3, MS - 3);
    const a = Math.atan2(cs.tz - camera.position.z, cs.tx - camera.position.x);
    mg.fillStyle = '#ffb867';
    mg.beginPath();
    mg.moveTo(cx + Math.cos(a) * 6, cz + Math.sin(a) * 6);
    mg.lineTo(cx + Math.cos(a + 2.5) * 4, cz + Math.sin(a + 2.5) * 4);
    mg.lineTo(cx + Math.cos(a - 2.5) * 4, cz + Math.sin(a - 2.5) * 4);
    mg.fill();
  }

  let hudT = 0,
    lastDelivered = 0,
    lastTokens = 0,
    miniT = 0;

  /** Each frame: rates and the clock every half second, the minimap every 50ms. */
  function update(dt: number) {
    hudT += dt;
    if (hudT >= 0.5) {
      const pk = (world.packets.delivered - lastDelivered) / hudT,
        tk = (world.kv.arrivals - lastTokens) / hudT;
      lastDelivered = world.packets.delivered;
      lastTokens = world.kv.arrivals;
      hudT = 0;
      pkts.textContent = String(Math.round(pk * 10));
      toks.textContent = String(Math.round(tk * 10));
      nocbar.style.width = clamp(pk / 40, 0.05, 1) * 100 + '%';
      const mins = Math.floor(state.time / 8);
      clock.textContent = `02:${String(mins % 60).padStart(2, '0')} am`;
      o.updateFollowHud();
    }
    hud.classList.toggle('dim', !state.introDone);
    if ((miniT += dt) > 0.05) {
      miniT = 0;
      drawMini();
    }
  }

  return { update };
}
