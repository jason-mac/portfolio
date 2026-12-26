// Silicon City, the homepage: a résumé you fly through. This entry sets up text mode, makes the
// WebGL renderer (falling back to text mode without it) and starts the app.
import * as THREE from 'three';
import { startCity, type CityHandle } from './app/app';
import { $ } from './app/dom';
import type { ViewKey } from './app/state';
import { ORDER } from './config';

declare global {
  interface Window {
    /** For the text-mode toggle and for tests. */
    __sc?: CityHandle;
  }
}

// every colour in the city is authored as the value the shader should output
THREE.ColorManagement.enabled = false;

const params = new URLSearchParams(location.search);
const qv = params.get('view');
const VIEW0 =
  (ORDER as readonly string[]).includes(qv ?? '') || qv === 'follow'
    ? (qv as ViewKey)
    : null;

/** Text mode: every section as plain text, with the city paused. It is also the no-WebGL fallback. */
function setPlain(on: boolean) {
  document.body.classList.toggle('plain', on);
  $('#plainBtn').textContent = on ? '3D city' : 'Text mode';
  if (on) $('#panel').classList.add('open');
  else if (window.__sc) window.__sc.resync();
}
$('#plainBtn').addEventListener('click', () =>
  setPlain(!document.body.classList.contains('plain'))
);
if (qv === 'text') setPlain(true);

let renderer: THREE.WebGLRenderer | null = null;
try {
  renderer = new THREE.WebGLRenderer({
    canvas: $<HTMLCanvasElement>('#c'),
    antialias: false,
    powerPreference: 'high-performance',
  });
} catch (e) {
  console.warn('WebGL unavailable, falling back to text mode', e);
}
if (!renderer) {
  setPlain(true);
  $('#plainBtn').style.display = 'none';
  $('#intro').remove();
} else window.__sc = startCity(renderer, params, VIEW0);
