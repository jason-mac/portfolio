// Silicon City: app shell. Low-res renderer + retro post pass, cinematic camera, district UI.
import * as THREE from 'three';
import { buildCity, U, DISTRICTS, WALL, N, PITCH, DRIVE, sl } from './city.js';

THREE.ColorManagement.enabled = false;

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const ORDER = ['home', 'work', 'projects', 'education', 'about', 'contact', 'compilers'];
const SECTIONS = ORDER.slice(1);
const qv = params.get('view');
const VIEW0 = ORDER.includes(qv) || qv === 'follow' ? qv : null;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- plain text mode (also the no-WebGL fallback)
function setPlain(on) {
  document.body.classList.toggle('plain', on);
  $('#plainBtn').textContent = on ? '3D city' : 'Text mode';
  if (on) { $('#panel').classList.add('open'); } else if (window.__sc) window.__sc.resync();
}
$('#plainBtn').addEventListener('click', () => setPlain(!document.body.classList.contains('plain')));
if (qv === 'text') setPlain(true);

let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: false, powerPreference: 'high-performance' });
} catch (e) {
  console.warn('WebGL unavailable, falling back to text mode', e);
}
if (!renderer) { setPlain(true); $('#plainBtn').style.display = 'none'; $('#intro').remove(); }
else start();

function start() {
  const canvas = renderer.domElement;
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x06070e);

  const rt = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
  const post = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: rt.texture }, uTime: U.uTime },
    depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tDiffuse; varying vec2 vUv;
      float bayer2(vec2 a){ a = floor(a); return fract(a.x * 0.5 + a.y * a.y * 0.75); }
      float bayer4(vec2 a){ return bayer2(0.5 * a) * 0.25 + bayer2(a); }
      void main(){
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        c += vec3(0.010, 0.012, 0.028) * (1.0 - l);
        c = mix(c, c * vec3(1.06, 1.0, 0.92), smoothstep(0.25, 0.8, l));
        vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.6;
        c *= 0.955 + 0.045 * mod(gl_FragCoord.y, 2.0);
        float d = bayer4(gl_FragCoord.xy) - 0.5;
        c = floor(c * 36.0 + 0.5 + d) / 36.0;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const postScene = new THREE.Scene();
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(U.uFogColor.value, U.uFogNear.value, U.uFogFar.value);
  const camera = new THREE.PerspectiveCamera(46, 1, 0.5, 3200);
  const world = buildCity(scene);

  // ---------------------------------------------------------------- sizing (render small, upscale pixelated)
  let W = 1, H = 1, SCALE = 2;
  function onResize() {
    const w = innerWidth, h = innerHeight;
    SCALE = Math.max(1, Math.round(h / 900)); // ~full resolution: crisp signs, retro feel comes from the dither
    U.uPx.value = 2 / SCALE;
    W = Math.ceil(w / SCALE); H = Math.ceil(h / SCALE);
    renderer.setSize(W, H, false);
    canvas.style.width = W * SCALE + 'px'; canvas.style.height = H * SCALE + 'px';
    rt.setSize(W, H);
    camera.aspect = W / H; camera.updateProjectionMatrix();
  }
  addEventListener('resize', onResize); onResize();
  const isMobile = () => innerWidth <= 760;
  const aspectMul = () => { const a = innerWidth / innerHeight; return a < 1 ? Math.pow(Math.min(2.1, 1 / a), 0.78) : 1; };

  // ---------------------------------------------------------------- camera rig
  const CAMS = {
    home: { t: [0, 4, -8], yaw: -0.3, pitch: 0.235, dist: 138 },
    work: { t: [0, 6, 4], yaw: 0.1, pitch: 0.47, dist: 96 },
    projects: { t: [-42, 8, -42], yaw: 0.8, pitch: 0.44, dist: 88 },
    education: { t: [36, 2, -35], yaw: -0.5, pitch: 0.8, dist: 62 },
    about: { t: [-42, 3, 42], yaw: 0.3, pitch: 0.5, dist: 66 },
    contact: { t: [58, 3, 70], yaw: 0.22, pitch: 0.31, dist: 76 },
    compilers: { t: [-50, 3, 0], yaw: -0.55, pitch: 0.72, dist: 52 },
  };
  const TOP = { tx: 0, ty: 0, tz: 0, yaw: 0.0001, pitch: 1.47, dist: 270 };
  const cs = { ...TOP };
  const tmp = {}, followDir = new THREE.Vector3(1, 0, 0);
  let mode = 'home', active = 'home', flight = null, followIdx = -1;
  let userYaw = 0, userPitch = 0, userZoom = 1, homeYaw = CAMS.home.yaw, fov = 46, fovT = 46;
  let time = 0, panelOpen = false;
  const vo = { x: 0, y: 0 };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

  function desired(key, out, dt = 0) {
    if (key === 'follow' && followIdx >= 0) {
      const p = world.packets.list[followIdx];
      // turn the chase direction by angle, not by lerping the vector, so a full U-turn swings round instead of sticking
      const a0 = Math.atan2(followDir.z, followDir.x);
      const a1 = a0 + angDiff(a0, Math.atan2(p.dir.z, p.dir.x)) * (1 - Math.exp(-dt * (p.manual ? 7 : 2.6))); // snappier while you steer
      followDir.set(Math.cos(a1), 0, Math.sin(a1));
      out.tx = p.pos.x + p.dir.x * 3; out.ty = 1.4; out.tz = p.pos.z + p.dir.z * 3;
      out.yaw = Math.atan2(-followDir.x, -followDir.z) + userYaw;
      out.pitch = clamp(0.4 + userPitch, 0.08, 1.3); out.dist = 21 * userZoom;
      return out;
    }
    const c = CAMS[key] || CAMS.home;
    out.tx = c.t[0]; out.ty = c.t[1]; out.tz = c.t[2];
    out.yaw = (key === 'home' ? homeYaw : c.yaw + Math.sin(time * 0.13) * 0.09) + userYaw;
    out.pitch = clamp(c.pitch + userPitch, 0.1, 1.4);
    out.dist = c.dist * userZoom * aspectMul();
    return out;
  }
  function flyTo(dur = 2.3) {
    const from = { ...cs };
    const d = desired(active, {});
    const travel = Math.hypot(d.tx - from.tx, d.tz - from.tz);
    flight = { from, t: 0, dur: reduced ? 0.01 : dur, lift: Math.min(70, travel * 0.55), rise: Math.min(0.22, travel * 0.004) };
  }
  function applyCamera(dt) {
    const d = desired(active, tmp, dt);
    if (flight) {
      flight.t += dt / flight.dur;
      const u = Math.min(1, flight.t), e = ease(u), f = flight.from, arc = Math.sin(Math.PI * e);
      cs.tx = f.tx + (d.tx - f.tx) * e; cs.ty = f.ty + (d.ty - f.ty) * e; cs.tz = f.tz + (d.tz - f.tz) * e;
      cs.yaw = f.yaw + angDiff(f.yaw, d.yaw) * e;
      cs.pitch = f.pitch + (d.pitch - f.pitch) * e + arc * flight.rise;
      cs.dist = f.dist + (d.dist - f.dist) * e + arc * flight.lift;
      if (u >= 1) flight = null;
    } else {
      const k = 1 - Math.exp(-dt * (mode === 'follow' ? 5 : 6));
      const driving = mode === 'follow' && followIdx >= 0 && world.packets.list[followIdx].manual;
      const ky = 1 - Math.exp(-dt * (driving ? 7 : mode === 'follow' ? 2.8 : 6));
      cs.tx += (d.tx - cs.tx) * k; cs.ty += (d.ty - cs.ty) * k; cs.tz += (d.tz - cs.tz) * k;
      cs.yaw += angDiff(cs.yaw, d.yaw) * ky; cs.pitch += (d.pitch - cs.pitch) * k; cs.dist += (d.dist - cs.dist) * k;
    }
    const cp = Math.cos(cs.pitch);
    camera.position.set(cs.tx + cs.dist * cp * Math.sin(cs.yaw), Math.max(1.2, cs.ty + cs.dist * Math.sin(cs.pitch)), cs.tz + cs.dist * cp * Math.cos(cs.yaw));
    camera.lookAt(cs.tx, cs.ty, cs.tz);
    fov += (fovT - fov) * Math.min(1, dt * 3);
    camera.fov = fov;
    // shift the projection so the district sits beside the panel, not under it
    let tx = 0, ty = 0;
    if (panelOpen) { if (isMobile()) ty = (innerHeight * 0.54 * 0.5) / SCALE * 0.85; else tx = (436 * 0.5) / SCALE; }
    vo.x += (tx - vo.x) * Math.min(1, dt * 4); vo.y += (ty - vo.y) * Math.min(1, dt * 4);
    camera.setViewOffset(W, H, vo.x, vo.y, W, H);
    world.sky.position.copy(camera.position);
  }

  // ---------------------------------------------------------------- UI: labels
  const labelsEl = $('#labels');
  const pv = new THREE.Vector3();
  let hoverLabel = 0, hoverNav = (DISTRICTS.find((d) => d.key === params.get('hover')) || {}).idx || 0;
  const labels = DISTRICTS.map((d) => {
    const el = document.createElement('button');
    el.className = 'dl'; el.type = 'button';
    el.innerHTML = `<span class="num">0${d.idx}</span>${d.name}<small>${d.sub}</small>`;
    el.addEventListener('click', () => go(d.key));
    el.addEventListener('pointerenter', () => { hoverLabel = d.idx; });
    el.addEventListener('pointerleave', () => { hoverLabel = 0; });
    labelsEl.appendChild(el);
    return { el, d, pos: new THREE.Vector3(...d.label) };
  });
  const subs = [];
  for (const [key, list] of Object.entries(world.sublabels)) {
    for (const s of list) {
      let el;
      if (s.href) {
        el = document.createElement('a'); el.href = s.href;
        if (!s.href.startsWith('mailto:')) { el.target = '_blank'; el.rel = 'noopener'; }
      } else if (s.card) {
        el = document.createElement('button'); el.type = 'button';
        el.addEventListener('click', () => flashCard(s.card));
      } else el = document.createElement('div');
      el.className = 'sl hide';
      el.innerHTML = `${s.t}${s.href ? ' ↗' : ''}<small>${s.s}</small>`;
      labelsEl.appendChild(el);
      subs.push({ el, key, pos: new THREE.Vector3(...s.p) });
    }
  }
  function flashCard(id) {
    const c = document.getElementById(id); if (!c) return;
    c.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash');
    setTimeout(() => c.classList.remove('flash'), 1600);
  }
  function place(el, p, lift = 14) {
    pv.copy(p).project(camera);
    if (pv.z > 1 || Math.abs(pv.x) > 1.15 || Math.abs(pv.y) > 1.15) { el.style.visibility = 'hidden'; return; }
    const x = clamp((pv.x * 0.5 + 0.5) * W * SCALE, 70, innerWidth - 70), y = (-pv.y * 0.5 + 0.5) * H * SCALE;
    el.style.visibility = 'visible';
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${(y - lift).toFixed(1)}px, 0) translate(-50%, -100%)`;
  }

  // ---------------------------------------------------------------- UI: navigation
  const panel = $('#panel'), homeCard = $('#home'), pscroll = $('#pscroll');
  const navBtns = [...document.querySelectorAll('[data-go]')];
  navBtns.forEach((b) => {
    b.addEventListener('click', (e) => { e.preventDefault(); go(b.dataset.go); });
    const d = DISTRICTS.find((x) => x.key === b.dataset.go);
    if (d) { b.addEventListener('pointerenter', () => { hoverNav = d.idx; }); b.addEventListener('pointerleave', () => { hoverNav = 0; });
      if (params.get('hover')) b.dataset.pinned = '1'; }
  });
  $('#closeBtn').addEventListener('click', () => go('home'));
  const step = (dir) => { const i = SECTIONS.indexOf(active); go(SECTIONS[(i + dir + SECTIONS.length * 2) % SECTIONS.length] || 'work'); };
  $('#prevBtn').addEventListener('click', () => step(-1));
  $('#nextBtn').addEventListener('click', () => step(1));
  $('#fstop').addEventListener('click', () => stopFollow(true));

  let introDone = false;
  function go(key, opts = {}) {
    if (key === 'follow') { startFollow(pickVisiblePacket(), opts); return; }
    if (mode === 'follow') stopFollow(false);
    const changed = key !== active;
    active = key; mode = key === 'home' ? 'home' : 'district';
    userYaw = 0; userPitch = 0; userZoom = 1;
    if (key === 'home') homeYaw = cs.yaw;
    if (opts.instant) { flight = null; Object.assign(cs, desired(key, {})); }
    else if (changed || !flight) flyTo(key === 'home' ? 2.0 : 2.4);
    navBtns.forEach((b) => b.setAttribute('aria-current', String(b.dataset.go === key && b.closest('#nav') !== null)));
    const d = DISTRICTS.find((x) => x.key === key);
    U.uActive.value = d ? d.idx : -1;
    panelOpen = !!d;
    panel.classList.toggle('open', panelOpen || document.body.classList.contains('plain'));
    document.querySelectorAll('section[data-sec]').forEach((s) => s.classList.toggle('show', s.dataset.sec === key));
    if (d) {
      const [i0, j0, i1, j1] = d.tiles;
      $('#pcoord').textContent = `district 0${d.idx} · cores (${i0}..${i1}, ${j0}..${j1})`;
      pscroll.scrollTop = 0;
    }
    homeCard.classList.toggle('hide', !(key === 'home' && introDone));
    if (history.replaceState) history.replaceState(null, '', key === 'home' ? '?view=home' : `?view=${key}`);
  }

  // ---------------------------------------------------------------- packet riding
  const marker = new THREE.Group();
  const mcore = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.4, 0.55), new THREE.MeshBasicMaterial({ color: 0xbffcf4 }));
  const mhalo = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.75, 1.0), new THREE.MeshBasicMaterial({ color: 0x2a8f88, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
  const mbeam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.6, 9, 6, 1, true).translate(0, 4.5, 0), new THREE.MeshBasicMaterial({ color: 0x2a8f88, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  marker.add(mcore, mhalo, mbeam); marker.visible = false; scene.add(marker);
  const followEl = $('#follow'), pauseBtn = $('#fpause');
  function pickVisiblePacket() {
    let best = 0, bs = -1;
    world.packets.list.forEach((p, i) => { const s = p.total - p.s; if (s > bs) { bs = s; best = i; } });
    return best;
  }
  function startFollow(i, opts = {}) {
    if (mode !== 'follow') { userYaw = 0; userPitch = 0; userZoom = 1; }
    if (followIdx >= 0 && followIdx !== i) { world.packets.release(world.packets.list[followIdx]); endRun(); }
    followIdx = i; mode = 'follow'; active = 'follow';
    followDir.copy(world.packets.list[i].dir);
    panelOpen = false; panel.classList.remove('open'); homeCard.classList.add('hide');
    U.uActive.value = -1;
    followEl.classList.add('on'); fovT = 56; marker.visible = true; updateFollowHud();
    navBtns.forEach((b) => b.setAttribute('aria-current', 'false'));
    if (opts.instant) { flight = null; Object.assign(cs, desired('follow', {}, 1)); fov = fovT; } else flyTo(1.8);
    if (history.replaceState) history.replaceState(null, '', '?view=follow');
  }
  function stopFollow(goHome) {
    if (mode !== 'follow') return;
    world.packets.release(world.packets.list[followIdx]); endRun();
    followIdx = -1; mode = 'home'; active = 'home'; marker.visible = false; followEl.classList.remove('on'); fovT = 46;
    if (goHome) go('home');
  }
  const hudText = (el, s) => { if (el.textContent !== s) el.textContent = s; };
  const ARROWS = ['↑', '→', '↓', '←'];
  function updateFollowHud() {
    if (followIdx < 0) return;
    const p = world.packets.list[followIdx];
    hudText($('#fid'), '0x' + (p.id + 0x40).toString(16).toUpperCase().padStart(2, '0'));
    let route, clock = '';
    if (!p.manual) route = `router (${p.from[0]},${p.from[1]}) → (${p.to[0]},${p.to[1]}) · ${p.hops} hops · arrows to steer`;
    else if (game.over) route = `time's up · ${game.score} delivered · best ${game.best} · steer to retry`;
    else {
      // where the target is, seen from the next junction, in the same frame the arrow keys use
      const [fx, fz] = viewFwd(p), dx = game.tgt[0] - p.to[0], dz = game.tgt[1] - p.to[1];
      const ahead = dx * fx + dz * fz, right = -dx * fz + dz * fx;
      const where = [ahead > 0 ? `${ahead} ahead` : ahead < 0 ? `${-ahead} behind` : '', right > 0 ? `${right} right` : right < 0 ? `${-right} left` : '']
        .filter(Boolean).join(' ') || 'next stop';
      const q = p.want ? [0, 1, 2, 3].find((k) => { const [x, z] = turnRight(fx, fz, k); return x === p.want[0] && z === p.want[1]; }) : -1;
      route = `deliver to (${game.tgt[0]},${game.tgt[1]}) · ${where}${q >= 0 ? ` · next ${ARROWS[q]}` : ''}`;
      clock = `${game.left.toFixed(1)}s · ${game.score} delivered`;
    }
    if (p.hold) clock = clock ? `paused · ${clock}` : 'paused';
    hudText($('#froute'), route); hudText($('#ftime'), clock); hudText(pauseBtn, p.hold ? 'resume (space)' : 'pause (space)');
  }

  // ---------------------------------------------------------------- minigame: steer your packet to the lit router
  const game = { on: false, over: false, score: 0, left: 0, tgt: [0, 0], best: 0, flash: 0 };
  try { game.best = +localStorage.getItem('sc-best') || 0; } catch (_) { /* storage blocked */ }
  const beacon = new THREE.Group();
  const bbeam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.8, 60, 8, 1, true).translate(0, 30, 0), // drawn through buildings, like a waypoint
    new THREE.MeshBasicMaterial({ color: 0xffb867, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false }));
  bbeam.renderOrder = 10;
  const bpad = new THREE.Mesh(new THREE.RingGeometry(1.8, 2.8, 4, 1).rotateX(-Math.PI / 2).translate(0, 0.15, 0),
    new THREE.MeshBasicMaterial({ color: 0xffb867, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  beacon.add(bbeam, bpad); beacon.visible = false; scene.add(beacon);
  const turnRight = (x, z, k) => { for (let i = 0; i < k; i++) [x, z] = [-z, x]; return [x, z]; };
  function viewFwd(p) { // the packet's heading turned by however far the view has been dragged, in whole quarter turns
    const k = ((Math.round(-userYaw / (Math.PI / 2)) % 4) + 4) % 4;
    return turnRight(p.head[0], p.head[1], k);
  }
  function pickTarget(p) { // each new target: the packet speeds up, the time allowed per block tightens, banked time caps at 25s
    const [a, b] = p.to;
    let c, d, D;
    do { c = Math.floor(Math.random() * (N + 1)); d = Math.floor(Math.random() * (N + 1)); D = Math.abs(c - a) + Math.abs(d - b); } while (D < 4 || D > 11);
    game.tgt = [c, d];
    p.speed = DRIVE * Math.min(1.9, 1 + game.score * 0.06);
    game.left = Math.min(25, game.left + D * (PITCH / p.speed) * Math.max(1.15, 1.6 - game.score * 0.03) + 1.5);
    beacon.position.set(sl(c), 0, sl(d)); beacon.visible = true;
  }
  function endRun() { game.on = false; game.over = false; beacon.visible = false; }
  function steer(q) { // q: quarter turns to the right of where the view faces (0 straight, 1 right, 2 back, 3 left)
    if (mode !== 'follow' || followIdx < 0) return;
    const p = world.packets.list[followIdx];
    world.packets.drive(p);
    if (!game.on || game.over) { game.on = true; game.over = false; game.score = 0; game.left = 0; pickTarget(p); }
    const [fx, fz] = viewFwd(p);
    p.want = turnRight(fx, fz, q);
    if (p.hold) setHold(false); // steering also ends the pause
    updateFollowHud();
  }
  world.packets.onJunction = (p, a, b) => {
    if (!game.on || game.over || world.packets.list[followIdx] !== p) return;
    if (a !== game.tgt[0] || b !== game.tgt[1]) return;
    game.score++; game.flash = 0.7; followEl.classList.add('hit');
    if (game.score > game.best) { game.best = game.score; try { localStorage.setItem('sc-best', String(game.best)); } catch (_) { /* storage blocked */ } }
    pickTarget(p);
  };
  function tickGame(dt) {
    const held = followIdx >= 0 && world.packets.list[followIdx].hold; // the clock stops while you look around
    if (game.on && !game.over && !held && (game.left -= dt) <= 0) {
      game.left = 0; game.over = true; beacon.visible = false;
      if (followIdx >= 0) world.packets.list[followIdx].speed = DRIVE;
    }
    if (game.flash > 0 && (game.flash -= dt) <= 0) followEl.classList.remove('hit');
    if (beacon.visible) { bbeam.material.opacity = 0.3 + 0.18 * Math.sin(time * 5); bpad.rotation.y += dt * 1.2; }
    if (mode === 'follow') updateFollowHud();
  }
  // ---------------------------------------------------------------- pause: freeze your packet and look around
  function setHold(on) {
    if (followIdx < 0) return;
    world.packets.list[followIdx].hold = on;
    if (!on) { userYaw = 0; userPitch = 0; userZoom = 1; } // back to the chase view
    updateFollowHud();
  }
  // a mouse click leaves focus on the button, where Space would press it again, so drop focus after pointer clicks
  document.querySelectorAll('[data-steer]').forEach((b) => b.addEventListener('click', (e) => { steer(+b.dataset.steer); if (e.detail) b.blur(); }));
  pauseBtn.addEventListener('click', (e) => { if (followIdx >= 0) setHold(!world.packets.list[followIdx].hold); if (e.detail) pauseBtn.blur(); });
  const STEER_KEYS = { arrowup: 0, w: 0, arrowright: 1, d: 1, arrowdown: 2, s: 2, arrowleft: 3, a: 3 };

  // ---------------------------------------------------------------- pointer: hover, click, drag, zoom
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = new THREE.Vector3();
  const pointer = { x: -1, y: -1, in: false };
  let drag = null, hoverDistrict = 0, hoverPacket = -1;
  const tip = $('#tip');
  function pickDistrict(cx, cy) {
    ndc.set((cx / (W * SCALE)) * 2 - 1, -(cy / (H * SCALE)) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    let best = null, bd = Infinity;
    for (const d of DISTRICTS) if (ray.ray.intersectBox(d.box, hit)) { const dd = hit.distanceTo(ray.ray.origin); if (dd < bd) { bd = dd; best = d; } }
    return best;
  }
  function pickPacket(cx, cy) {
    let best = -1, bd = 15 * 15;
    world.packets.list.forEach((p, i) => {
      pv.copy(p.pos).project(camera); if (pv.z > 1) return;
      const sx = (pv.x * 0.5 + 0.5) * W * SCALE, sy = (-pv.y * 0.5 + 0.5) * H * SCALE;
      const d2 = (sx - cx) ** 2 + (sy - cy) ** 2; if (d2 < bd) { bd = d2; best = i; }
    });
    return best;
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (!introDone) { skipIntro(); return; }
    drag = { x: e.clientX, y: e.clientY, moved: false, yaw: userYaw, pitch: userPitch, id: e.pointerId };
  });
  addEventListener('pointermove', (e) => {
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.in = e.target === canvas;
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 5) { drag.moved = true; canvas.classList.add('dragging'); try { canvas.setPointerCapture(drag.id); } catch (_) { /* ignore */ } }
      if (drag.moved) { userYaw = drag.yaw - dx * 0.006; userPitch = clamp(drag.pitch + dy * 0.004, -0.4, 0.8); }
    }
  });
  addEventListener('pointerup', (e) => {
    if (drag && !drag.moved && e.target === canvas) onClick(e.clientX, e.clientY);
    if (drag && drag.moved && mode === 'home') { homeYaw += userYaw; userYaw = 0; }
    drag = null; canvas.classList.remove('dragging');
  });
  canvas.addEventListener('pointerleave', () => { pointer.in = false; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); userZoom = clamp(userZoom * (1 + e.deltaY * 0.0011), 0.45, 1.7); }, { passive: false });
  function onClick(cx, cy) {
    const pi = pickPacket(cx, cy);
    if (pi >= 0 && (mode !== 'follow' || pi !== followIdx)) { startFollow(pi); return; }
    const d = pickDistrict(cx, cy);
    if (d) { if (active !== d.key) go(d.key); }
    else if (mode === 'follow') stopFollow(true);
  }
  addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input,textarea')) return;
    if (!introDone) { skipIntro(); return; }
    const sk = STEER_KEYS[e.key.toLowerCase()];
    if (mode === 'follow' && e.key === ' ' && !(e.target.closest && e.target.closest('button, a'))) { // a focused button keeps Space for itself
      e.preventDefault(); if (!e.repeat) setHold(!world.packets.list[followIdx].hold);
    } else if (mode === 'follow' && sk !== undefined && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); steer(sk); }
    else if (e.key === 'Escape') { if (mode === 'follow') stopFollow(true); else go('home'); }
    else if (/^[0-6]$/.test(e.key)) go(ORDER[+e.key]);
    else if (e.key === 'ArrowRight' && mode === 'district') step(1);
    else if (e.key === 'ArrowLeft' && mode === 'district') step(-1);
  });

  // ---------------------------------------------------------------- HUD + minimap
  const mini = $('#mini'), mg = mini.getContext('2d');
  const MS = 132, MP = 8, MK = (MS - MP * 2) / 136;
  const mx = (x) => MP + (x + 68) * MK, mz = (z) => MP + (z + 68) * MK;
  mini.addEventListener('click', (e) => {
    const r = mini.getBoundingClientRect();
    const wx = (e.clientX - r.left) * (MS / r.width) / MK - 68 - MP / MK, wz = (e.clientY - r.top) * (MS / r.height) / MK - 68 - MP / MK;
    const d = DISTRICTS.find((d) => wx >= d.bounds[0] && wx <= d.bounds[2] && wz >= d.bounds[1] && wz <= d.bounds[3]);
    go(d ? d.key : 'home');
  });
  function drawMini() {
    mg.fillStyle = '#070a14'; mg.fillRect(0, 0, MS, MS);
    mg.fillStyle = '#0e1429'; mg.fillRect(mx(-WALL), mz(-WALL), WALL * 2 * MK, WALL * 2 * MK);
    mg.fillStyle = '#18203c';
    for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) mg.fillRect(Math.round(mx(-54 + i * 12 - 4.5)), Math.round(mz(-54 + j * 12 - 4.5)), Math.round(9 * MK), Math.round(9 * MK));
    for (const d of DISTRICTS) {
      const [x0, z0, x1, z1] = d.bounds;
      const hot = d.idx === hoverDistrict, on = d.key === active;
      if (on || hot) { mg.fillStyle = hot ? 'rgba(111,224,214,0.25)' : 'rgba(255,184,103,0.18)'; mg.fillRect(mx(x0), mz(z0), (x1 - x0) * MK, (z1 - z0) * MK); }
      mg.strokeStyle = hot ? '#6fe0d6' : on ? '#ffb867' : 'rgba(255,184,103,0.45)';
      mg.strokeRect(Math.round(mx(x0)) + 0.5, Math.round(mz(z0)) + 0.5, Math.round((x1 - x0) * MK) - 1, Math.round((z1 - z0) * MK) - 1);
    }
    mg.fillStyle = '#6fe0d6';
    for (const p of world.packets.list) mg.fillRect(Math.round(mx(p.pos.x)), Math.round(mz(p.pos.z)), 1, 1);
    if (beacon.visible) { mg.fillStyle = '#ffb867'; mg.fillRect(Math.round(mx(beacon.position.x)) - 2, Math.round(mz(beacon.position.z)) - 2, 5, 5); }
    if (followIdx >= 0) { const p = world.packets.list[followIdx]; mg.fillStyle = '#fff'; mg.fillRect(Math.round(mx(p.pos.x)) - 1, Math.round(mz(p.pos.z)) - 1, 3, 3); }
    const cx = clamp(mx(camera.position.x), 3, MS - 3), cz = clamp(mz(camera.position.z), 3, MS - 3);
    const a = Math.atan2(cs.tz - camera.position.z, cs.tx - camera.position.x);
    mg.fillStyle = '#ffb867'; mg.beginPath();
    mg.moveTo(cx + Math.cos(a) * 6, cz + Math.sin(a) * 6); mg.lineTo(cx + Math.cos(a + 2.5) * 4, cz + Math.sin(a + 2.5) * 4); mg.lineTo(cx + Math.cos(a - 2.5) * 4, cz + Math.sin(a - 2.5) * 4); mg.fill();
  }
  let hudT = 0, lastDelivered = 0, lastTokens = 0;
  function updateHud(dt) {
    hudT += dt;
    if (hudT < 0.5) return;
    const pk = (world.packets.delivered - lastDelivered) / hudT, tk = (world.kv.arrivals - lastTokens) / hudT;
    lastDelivered = world.packets.delivered; lastTokens = world.kv.arrivals; hudT = 0;
    $('#pkts').textContent = Math.round(pk * 10);
    $('#toks').textContent = Math.round(tk * 10);
    $('#nocbar').style.width = clamp(pk / 40, 0.05, 1) * 100 + '%';
    const mins = Math.floor(time / 8);
    $('#clock').textContent = `02:${String(mins % 60).padStart(2, '0')} am`;
    updateFollowHud();
  }

  // ---------------------------------------------------------------- intro: a die seen from above wakes up into a city
  const introEl = $('#intro'), bootEl = $('#boot');
  const BOOT = ['powering on the die…', 'lighting 100 cores…', 'routing the network-on-chip…', 'the city is asleep. welcome in.'];
  let introT = 0, packetAlpha = 0;
  function skipIntro() { if (!introDone) introT = Math.max(introT, 4.4); }
  function finishIntro() {
    introDone = true; introEl.classList.add('gone'); setTimeout(() => introEl.remove(), 1200);
    U.uReveal.value = 2000; packetAlpha = 1;
    if (mode === 'home') homeCard.classList.remove('hide');
  }

  if (VIEW0) {
    introDone = true; introEl.remove(); U.uReveal.value = 2000; packetAlpha = 1;
    if (VIEW0 === 'follow') { go('home', { instant: true }); for (let k = 0; k < 4; k++) world.update(time += 0.25, 0.25, 1); startFollow(pickVisiblePacket(), { instant: true }); }
    else go(VIEW0, { instant: true });
  } else if (reduced) {
    finishIntro(); go('home', { instant: true });
  } else {
    mode = 'home'; active = 'home';
    navBtns.forEach((b) => b.setAttribute('aria-current', String(b.dataset.go === 'home' && b.closest('#nav') !== null)));
  }
  function runIntro(dt) {
    introT += dt;
    const r = clamp((introT - 0.5) / 2.8, 0, 1);
    U.uReveal.value = (1 - Math.pow(1 - r, 2)) * 150;
    packetAlpha = clamp((introT - 1.0) / 1.6, 0, 1);
    bootEl.textContent = BOOT[Math.min(BOOT.length - 1, Math.floor(introT / 1.0))];
    if (introT > 2.9) introEl.classList.add('gone');
    const e = ease(clamp((introT - 0.9) / 3.5, 0, 1));
    homeYaw = CAMS.home.yaw - (1 - e) * 0.6;
    const d = desired('home', {});
    cs.tx = TOP.tx + (d.tx - TOP.tx) * e; cs.ty = TOP.ty + (d.ty - TOP.ty) * e; cs.tz = TOP.tz + (d.tz - TOP.tz) * e;
    cs.yaw = TOP.yaw + angDiff(TOP.yaw, d.yaw) * e; cs.pitch = TOP.pitch + (d.pitch - TOP.pitch) * e; cs.dist = TOP.dist + (d.dist - TOP.dist) * e;
    if (introT >= 4.4) { finishIntro(); }
  }

  // ---------------------------------------------------------------- frame loop
  let last = performance.now(), miniT = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
    if (document.body.classList.contains('plain')) return;
    time += dt;
    if (!introDone) runIntro(dt);
    if (mode === 'home' && !drag && introDone) homeYaw += dt * (reduced ? 0.008 : 0.035);
    world.update(time, dt, packetAlpha);
    tickGame(dt);
    if (followIdx >= 0) { const p = world.packets.list[followIdx]; marker.position.set(p.pos.x, 0.55, p.pos.z); marker.rotation.y = -Math.atan2(p.dir.z, p.dir.x); mhalo.scale.setScalar(1 + 0.15 * Math.sin(time * 9)); }
    if (introDone || mode !== 'home') applyCamera(dt);
    else {
      const cp = Math.cos(cs.pitch);
      camera.position.set(cs.tx + cs.dist * cp * Math.sin(cs.yaw), cs.ty + cs.dist * Math.sin(cs.pitch), cs.tz + cs.dist * cp * Math.cos(cs.yaw));
      camera.lookAt(cs.tx, cs.ty, cs.tz); camera.setViewOffset(W, H, 0, 0, W, H); world.sky.position.copy(camera.position);
    }
    // hover picking (once per frame)
    hoverPacket = -1; let hd = null;
    if (pointer.in && !drag && introDone) {
      hoverPacket = pickPacket(pointer.x, pointer.y);
      if (hoverPacket < 0) hd = pickDistrict(pointer.x, pointer.y);
    }
    hoverDistrict = hoverLabel || hoverNav || (hd ? hd.idx : 0);
    U.uHover.value = hoverDistrict || -1;
    canvas.classList.toggle('hovering', hoverPacket >= 0 || !!hd);
    if (hoverPacket >= 0) {
      tip.style.display = 'block'; tip.textContent = mode === 'follow' && hoverPacket === followIdx ? 'riding this one' : 'packet · click to ride';
      tip.style.transform = `translate(${pointer.x + 14}px, ${pointer.y + 12}px)`;
    } else if (hd && hd.key !== active) {
      tip.style.display = 'block'; tip.textContent = `fly to ${hd.name}`;
      tip.style.transform = `translate(${pointer.x + 14}px, ${pointer.y + 12}px)`;
    } else tip.style.display = 'none';
    tip.style.left = '0'; tip.style.top = '0';
    world.setOutline(0, hoverDistrict, U.uActive.value, dt);
    navBtns.forEach((b) => { const d = DISTRICTS.find((x) => x.key === b.dataset.go); b.classList.toggle('hot', !!d && d.idx === hoverDistrict); });
    // labels
    const settled = !flight;
    for (const l of labels) {
      place(l.el, l.pos, 14);
      const sx = (pv.x * 0.5 + 0.5) * W * SCALE, sy = (-pv.y * 0.5 + 0.5) * H * SCALE;
      const blocked = sy < 96 || (panelOpen && !isMobile() && sx > innerWidth - 470) || (panelOpen && isMobile() && sy > innerHeight * 0.44);
      const hide = !introDone || l.d.key === active || mode === 'follow' || blocked;
      l.el.classList.toggle('hide', hide);
      l.el.classList.toggle('hot', l.d.idx === hoverDistrict);
    }
    for (const s of subs) {
      const on = s.key === active && settled && introDone;
      if (on || !s.el.classList.contains('hide')) place(s.el, s.pos, 6);
      const sy = (-pv.y * 0.5 + 0.5) * H * SCALE;
      s.el.classList.toggle('hide', !on || sy < 84 || (isMobile() && sy > innerHeight * 0.44));
    }
    updateHud(dt);
    $('#hud').classList.toggle('dim', !introDone);
    if ((miniT += dt) > 0.05) { miniT = 0; drawMini(); }
    renderer.setRenderTarget(rt); renderer.render(scene, camera);
    renderer.setRenderTarget(null); renderer.render(postScene, postCam);
  }
  requestAnimationFrame(frame);
  window.__sc = { resync: () => { onResize(); go(active === 'follow' ? 'home' : active, { instant: true }); }, go };
}
