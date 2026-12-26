// The delivery minigame: steer your packet to the lit router before the clock runs out.
import * as THREE from 'three';
import { DRIVE, N, PITCH, sl } from '../config';
import { turnRight } from '../math';
import type { Packet } from '../sim/packets';
import type { World } from '../world';
import type { AppState } from './state';

const ARROWS = ['↑', '→', '↓', '←'];

export type Game = ReturnType<typeof createGame>;

export function createGame(o: {
  scene: THREE.Scene;
  world: World;
  state: AppState;
  followEl: HTMLElement;
}) {
  const { scene, world, state, followEl } = o;
  const g = {
    on: false,
    over: false,
    score: 0,
    left: 0,
    tgt: [0, 0] as [number, number],
    best: 0,
    flash: 0,
  };
  try {
    g.best = Number(localStorage.getItem('sc-best')) || 0;
  } catch {
    /* storage blocked */
  }

  // the target: a beam drawn through buildings, like a waypoint, over a spinning pad
  const beacon = new THREE.Group();
  const bbeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 1.8, 60, 8, 1, true).translate(0, 30, 0),
    new THREE.MeshBasicMaterial({
      color: 0xffb867,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
      fog: false,
    })
  );
  bbeam.renderOrder = 10;
  const bpad = new THREE.Mesh(
    new THREE.RingGeometry(1.8, 2.8, 4, 1)
      .rotateX(-Math.PI / 2)
      .translate(0, 0.15, 0),
    new THREE.MeshBasicMaterial({
      color: 0xffb867,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    })
  );
  beacon.add(bbeam, bpad);
  beacon.visible = false;
  scene.add(beacon);

  /** Each new target: the packet speeds up, the time allowed per block tightens, banked time caps at 25s. */
  function pickTarget(p: Packet) {
    const [a, b] = p.to;
    let c: number, d: number, D: number;
    do {
      c = Math.floor(Math.random() * (N + 1));
      d = Math.floor(Math.random() * (N + 1));
      D = Math.abs(c - a) + Math.abs(d - b);
    } while (D < 4 || D > 11);
    g.tgt = [c, d];
    p.speed = DRIVE * Math.min(1.9, 1 + g.score * 0.06);
    g.left = Math.min(
      25,
      g.left +
        D * (PITCH / p.speed) * Math.max(1.15, 1.6 - g.score * 0.03) +
        1.5
    );
    beacon.position.set(sl(c), 0, sl(d));
    beacon.visible = true;
  }

  function endRun() {
    g.on = false;
    g.over = false;
    beacon.visible = false;
  }

  /** The first steer starts a run (and so does steering after time ran out). */
  function ensureRunning(p: Packet) {
    if (!g.on || g.over) {
      g.on = true;
      g.over = false;
      g.score = 0;
      g.left = 0;
      pickTarget(p);
    }
  }

  world.packets.onJunction = (p, a, b) => {
    if (!g.on || g.over || world.packets.list[state.followIdx] !== p) return;
    if (a !== g.tgt[0] || b !== g.tgt[1]) return;
    g.score++;
    g.flash = 0.7;
    followEl.classList.add('hit');
    if (g.score > g.best) {
      g.best = g.score;
      try {
        localStorage.setItem('sc-best', String(g.best));
      } catch {
        /* storage blocked */
      }
    }
    pickTarget(p);
  };

  /** Each frame: run the clock (it stops while you are paused), fade the hit flash, animate the beacon. */
  function tick(dt: number) {
    const held =
      state.followIdx >= 0 && world.packets.list[state.followIdx].hold;
    if (g.on && !g.over && !held && (g.left -= dt) <= 0) {
      g.left = 0;
      g.over = true;
      beacon.visible = false;
      if (state.followIdx >= 0)
        world.packets.list[state.followIdx].speed = DRIVE;
    }
    if (g.flash > 0 && (g.flash -= dt) <= 0) followEl.classList.remove('hit');
    if (beacon.visible) {
      bbeam.material.opacity = 0.3 + 0.18 * Math.sin(state.time * 5);
      bpad.rotation.y += dt * 1.2;
    }
  }

  /** The follow bar text while you are steering. fwd: the direction the arrow keys treat as straight on. */
  function status(p: Packet, [fx, fz]: [number, number]) {
    if (g.over)
      return {
        route: `time's up · ${g.score} delivered · best ${g.best} · steer to retry`,
        clock: '',
      };
    // where the target is, seen from the next junction, in the same frame the arrow keys use
    const dx = g.tgt[0] - p.to[0],
      dz = g.tgt[1] - p.to[1];
    const ahead = dx * fx + dz * fz,
      right = -dx * fz + dz * fx;
    const where =
      [
        ahead > 0 ? `${ahead} ahead` : ahead < 0 ? `${-ahead} behind` : '',
        right > 0 ? `${right} right` : right < 0 ? `${-right} left` : '',
      ]
        .filter(Boolean)
        .join(' ') || 'next stop';
    const want = p.want;
    const q = want
      ? [0, 1, 2, 3].find((k) => {
          const [x, z] = turnRight(fx, fz, k);
          return x === want[0] && z === want[1];
        })
      : -1;
    const next = q !== undefined && q >= 0 ? ` · next ${ARROWS[q]}` : '';
    return {
      route: `deliver to (${g.tgt[0]},${g.tgt[1]}) · ${where}${next}`,
      clock: `${g.left.toFixed(1)}s · ${g.score} delivered`,
    };
  }

  return { beacon, endRun, ensureRunning, tick, status };
}
