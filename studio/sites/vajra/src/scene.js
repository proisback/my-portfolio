// The parametric flange in Three.js. Loaded lazily after first paint.
// One generator builds every state of the part: billet, forged blank,
// machined, drilled, and whatever the configurator asks for.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, MeshStandardMaterial, MeshBasicMaterial,
  BufferGeometry, Float32BufferAttribute, Shape, Path, Vector2, ExtrudeGeometry, PMREMGenerator,
  BoxGeometry, PlaneGeometry, CylinderGeometry, CanvasTexture, LineSegments, LineBasicMaterial, Fog, Color,
  ACESFilmicToneMapping, SRGBColorSpace, BackSide, DoubleSide,
} from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { lerpSolid } from './flange.js';
import { DUR_IN, DUR_MAX, dur } from '../../../shared/motion.js';

// The studio's ease-out curve, cubic-bezier(0.23, 1, 0.32, 1), solved for y at time x.
function easeOut(x) {
  const X = (t) => 3 * (1 - t) * (1 - t) * t * 0.23 + 3 * (1 - t) * t * t * 0.32 + t * t * t;
  const Y = (t) => 3 * (1 - t) * (1 - t) * t * 1 + 3 * (1 - t) * t * t * 1 + t * t * t;
  let lo = 0, hi = 1;
  for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (X(m) < x) lo = m; else hi = m; }
  return Y((lo + hi) / 2);
}

const PIT = 0x0e1113;
const TAU = Math.PI * 2;

function ring(cx, cy, r, n, cw) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = (cw ? -i : i) / n * TAU;
    pts.push(new Vector2(cx + Math.cos(t) * r, cy + Math.sin(t) * r));
  }
  return pts;
}

// Surface of revolution from straight profile segments. Each segment keeps its
// own normal in the section plane, so edges stay crisp and walls stay round.
function lathe(segs, n, uvS) {
  const pos = [], nor = [], uv = [];
  for (const [[r0, z0], [r1, z1]] of segs) {
    const dr = r1 - r0, dz = z1 - z0, len = Math.hypot(dr, dz);
    if (len < 1e-4 || (r0 < 1e-4 && r1 < 1e-4)) continue;
    const nr = dz / len, nz = -dr / len;
    for (let i = 0; i < n; i++) {
      const t0 = i / n * TAU, t1 = (i + 1) / n * TAU;
      const c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
      const a = [r0 * c0, r0 * s0, z0], b = [r1 * c0, r1 * s0, z1], c = [r1 * c1, r1 * s1, z1], d = [r0 * c1, r0 * s1, z0];
      const na = [nr * c0, nr * s0, nz], nd = [nr * c1, nr * s1, nz];
      for (const [p, q] of [[a, na], [d, nd], [b, na], [b, na], [d, nd], [c, nd]]) {
        pos.push(p[0], p[1], p[2]); nor.push(q[0], q[1], q[2]); uv.push(p[0] * uvS + 0.5, p[1] * uvS + 0.5);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return g;
}

function buildGeometry(s, q) {
  const uvS = 1 / (2.3 * Math.max(s.R, 1));
  // Flange ring: an extruded disc with real bolt holes and broken edges.
  const c = Math.max(0.15, Math.min(s.edge, s.T * 0.3, s.R * 0.15));
  const shape = new Shape(ring(0, 0, s.R, q.seg, false));
  const holes = s.holeR > 0.4;
  if (holes) {
    for (let k = 0; k < s.n; k++) {
      const th = (k + 0.5) * TAU / s.n;
      shape.holes.push(new Path(ring(Math.sin(th) * s.bcR, Math.cos(th) * s.bcR, s.holeR, q.hole, true)));
    }
  }
  const bored = s.b > 0.5;
  if (bored) shape.holes.push(new Path(ring(0, 0, s.b, q.seg, true)));
  let plate = new ExtrudeGeometry(shape, {
    depth: s.T - 2 * c, bevelEnabled: true, bevelThickness: c, bevelSize: c, bevelOffset: -c,
    bevelSegments: s.edge > 2 ? 3 : 1, curveSegments: 1,
  });
  plate.translate(0, 0, c);
  plate = toCreasedNormals(plate, 0.5);
  const p = plate.attributes.position, u = plate.attributes.uv;
  for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * uvS + 0.5, p.getY(i) * uvS + 0.5);

  // Hub, bore wall and raised face: lathe work.
  const body = [], face = [];
  const b = bored ? s.b : 0;
  const soft = Math.min(1 + s.edge * 0.5, 4);
  if (s.rfH > 0.05) {
    const top = s.T + s.rfH, k = Math.min(0.5, s.rfH * 0.4);
    body.push([[s.rfR, s.T - 0.01], [s.rfR, top - k]], [[s.rfR, top - k], [s.rfR - k, top]]);
    if (bored) {
      face.push([[s.rfR - k, top], [b + k, top]]);
      body.push([[b + k, top], [b, top - k]], [[b, top - k], [b, s.T - c - 0.2]]);
    } else face.push([[s.rfR - k, top], [0, top]]);
  }
  if (s.hubL > 0.5 && s.hubTop - b > 1) {
    const L = s.hubL;
    const k = s.hubS > 0.01 ? Math.min((s.hubTop - b) * 0.45, 2.5 * soft) : Math.min(0.8 * soft, (s.hubTop - b) * 0.3);
    if (bored) body.push([[b, c + 0.2], [b, -L + 0.5]], [[b, -L + 0.5], [b + 0.5, -L]]);
    body.push([[bored ? b + 0.5 : 0, -L], [s.hubTop - k, -L]], [[s.hubTop - k, -L], [s.hubTop, -L + k]]);
    const sz = s.hubS > k + 0.01 && s.hubS < L ? -L + s.hubS : -L + k;
    if (sz > -L + k) body.push([[s.hubTop, -L + k], [s.hubTop, sz]]);
    body.push([[s.hubTop, sz], [s.hubBase, 0.01]]);
  }
  return { plate, body: lathe(body, q.seg, uvS), face: lathe(face, q.seg, uvS) };
}

// Concentric turning marks, used as roughness and bump on every turned surface.
function ringsTexture(size, period, depth) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(size, size);
  const h = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(x - h + 0.5, y - h + 0.5);
      const v = 150 + depth * 0.5 * Math.sin(r / period * TAU);
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new CanvasTexture(cv);
  t.anisotropy = 8;
  return t;
}

function studio(renderer) {
  const env = new Scene();
  const panel = (w, h, x, y, z, col, k) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(col).multiplyScalar(k), side: DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); return m;
  };
  env.add(new Mesh(new BoxGeometry(30, 30, 30), new MeshBasicMaterial({ color: 0x1b1f23, side: BackSide })));
  panel(9, 5, 0, 9, 1, 0xffffff, 3.2);       // overhead softbox
  panel(1.8, 10, -9, 3, 5, 0xfff4e6, 6.5);    // key strip, camera left
  panel(1.0, 10, 9, 2, -4, 0xcfe0ff, 10);    // cool rim strip
  // Cyclorama: a soft band of light all the way round, brightest front-right
  // of the camera. Flat machined faces pick up a sweep that moves as the part
  // turns, instead of going flat white or flat black.
  const gc = document.createElement('canvas'); gc.width = 256; gc.height = 32;
  const gx = gc.getContext('2d');
  for (let x = 0; x < 256; x++) {
    const u = x / 256;
    const lobe = (c, w) => Math.exp(-Math.pow(Math.min(Math.abs(u - c), 1 - Math.abs(u - c)) / w, 2));
    const v = Math.min(1, 0.1 + 0.62 * lobe(0.15, 0.1) + 0.3 * lobe(0.86, 0.07) + 0.22 * lobe(0.5, 0.12));
    const g = Math.round(v * 255);
    gx.fillStyle = `rgb(${g},${g},${Math.min(255, g + 6)})`; gx.fillRect(x, 0, 1, 32);
  }
  const vg = gx.createLinearGradient(0, 0, 0, 32);
  vg.addColorStop(0, '#ffffff'); vg.addColorStop(0.55, '#b8b8b8'); vg.addColorStop(1, '#3a3a3a');
  gx.globalCompositeOperation = 'multiply'; gx.fillStyle = vg; gx.fillRect(0, 0, 256, 32);
  const cyc = new Mesh(new CylinderGeometry(13, 13, 16, 48, 1, true), new MeshBasicMaterial({ map: new CanvasTexture(gc), side: BackSide }));
  cyc.position.y = 3; env.add(cyc);
  panel(0.9, 9, 8.5, 0.5, 6, 0xffffff, 8);   // strip for the rim that faces camera right
  panel(14, 14, 0, -9, 0, 0x2a3038, 1);      // floor bounce
  const pm = new PMREMGenerator(renderer);
  const tex = pm.fromScene(env, 0.03).texture;
  pm.dispose();
  env.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } });
  return tex;
}

// Floor grid in world units. Kept in front of the camera plane and rebuilt
// only when the cell size changes (the cell is 50 mm at the part's scale).
function gridGeometry(cell) {
  const v = [], X = 14, Z0 = -14, Z1 = 4.5;
  const step = Math.max(cell, 0.05);
  for (let x = 0; x <= X; x += step) { v.push(x, 0, Z0, x, 0, Z1); if (x) v.push(-x, 0, Z0, -x, 0, Z1); }
  for (let z = 0; z <= Z1; z += step) v.push(-X, 0, z, X, 0, z);
  for (let z = -step; z >= Z0; z -= step) v.push(-X, 0, z, X, 0, z);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(v, 3));
  return g;
}

function floor(scene) {
  const grid = new LineSegments(new BufferGeometry(), new LineBasicMaterial({ color: 0x2c64ad, transparent: true, opacity: 0.6 }));
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const ctx = cv.getContext('2d');
  const gr = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.4)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, 128, 128);
  const shadow = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: new CanvasTexture(cv), transparent: true, depthWrite: false, fog: false }));
  shadow.rotation.x = -Math.PI / 2;
  scene.add(grid, shadow);
  return { grid, shadow };
}

export function webglOK() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

// host: element to fill. opts: { solid, fit: 'fixed' | 'auto', spin, light, onFirstFrame }
export function createViewer(host, opts) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch { return null; }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const light = opts.light;
  const q = light ? { seg: 64, hole: 18 } : { seg: 120, hole: 32 };
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, light ? 1.5 : 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setClearColor(PIT, 1);
  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-hidden', 'true');

  const scene = new Scene();
  scene.fog = new Fog(PIT, 6.5, 15);
  scene.environment = studio(renderer);
  const camera = new PerspectiveCamera(30, 1, 0.1, 60);
  const { grid, shadow } = floor(scene);

  // Turning marks stay fine: a feed line, not a groove you could count.
  const fine = ringsTexture(light ? 512 : 1024, light ? 4 : 5, 60);
  const coarse = ringsTexture(light ? 512 : 1024, light ? 6 : 9, 100);
  const matBody = new MeshStandardMaterial({ color: 0x98a1aa, metalness: 1, roughness: 0.36, bumpMap: fine, bumpScale: 0.1, envMapIntensity: 1 });
  const matFace = new MeshStandardMaterial({ color: 0x9da6af, metalness: 1, roughness: 0.4, bumpMap: coarse, bumpScale: 0.8, envMapIntensity: 1 });
  const cMach = new Color(0x98a1aa), cScale = new Color(0x6a6560);

  const spin = new Group(), tilt = new Group(), part = new Group();
  spin.add(tilt); tilt.add(part); scene.add(spin);
  // The view is a base pose (set by the page, for example from scroll) plus whatever the visitor has dragged.
  const pose = { spin: opts.spin0 ?? 0.42, tilt: -0.42, uSpin: 0, uTilt: 0, intro: 0 };
  const place = () => {
    spin.rotation.y = pose.spin + pose.uSpin - pose.intro;
    tilt.rotation.x = Math.max(-1.45, Math.min(0.9, pose.tilt + pose.uTilt));
  };
  place();
  spin.position.y = 0.1;
  const meshes = { plate: new Mesh(undefined, matBody), body: new Mesh(undefined, matBody), face: new Mesh(undefined, matFace) };
  part.add(meshes.plate, meshes.body, meshes.face);

  let shown = opts.solid, from = opts.solid, to = opts.solid, t0 = 0, tweening = false, tweenMs = DUR_IN;
  let dirty = true, visible = false, raf = 0, first = true, last = 0, gridCell = 0;
  const fitR = opts.fit === 'fixed' ? (opts.fitR || opts.solid.R) : 0;
  let introT0 = 0;

  function apply(s) {
    shown = s;
    const g = buildGeometry(s, q);
    for (const k of ['plate', 'body', 'face']) { meshes[k].geometry.dispose(); meshes[k].geometry = g[k]; }
    const H = s.T + s.rfH + s.hubL;
    const k = fitR ? 2.1 / (2 * fitR) : 2.15 / Math.max(2 * s.R, H * 1.25);
    part.scale.setScalar(k);
    part.position.z = -((s.T + s.rfH - s.hubL) / 2) * k;
    const floorY = -Math.max(s.R * k * 0.98, 0.5) - 0.34;
    grid.position.y = floorY;
    const cell = Math.round(50 * k * 1000) / 1000;
    if (cell !== gridCell) { gridCell = cell; grid.geometry.dispose(); grid.geometry = gridGeometry(cell); }
    shadow.position.y = floorY + 0.002; shadow.scale.setScalar(Math.max(s.R * k * 3.4, 1.2));
    const r = s.rough;
    matBody.color.copy(cMach).lerp(cScale, r);
    matBody.roughness = 0.34 + 0.5 * r; matBody.metalness = 1 - 0.6 * r; matBody.bumpScale = 0.1 * (1 - r);
    matBody.envMapIntensity = 1 - 0.4 * r;
    matFace.bumpScale = 0.03 + 0.45 * s.serr; matFace.roughness = 0.3 + 0.14 * s.serr;
    dirty = true; kick();
  }

  function size() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.set(0, 1.15, 6.4 / Math.min(1, camera.aspect * 0.92));
    camera.lookAt(0, 0.02, 0);
    camera.updateProjectionMatrix();
    dirty = true; kick();
  }

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    if (tweening) {
      const t = Math.min(1, (now - t0) / tweenMs);
      apply(lerpSolid(from, to, easeOut(t)));
      if (t >= 1) tweening = false;
    }
    // One short turn into place on the first frame. Plays once, ease-out, never blocks reading.
    let intro = false;
    if (introT0) {
      const t = Math.min(1, (now - introT0) / DUR_MAX);
      pose.intro = 0.5 * (1 - easeOut(t)); place(); dirty = true;
      if (t >= 1) introT0 = 0; else intro = true;
    }
    if (dirty) {
      renderer.render(scene, camera); dirty = false;
      if (first) { first = false; if (opts.intro && !reduce) { introT0 = now; intro = true; } opts.onFirstFrame?.(); }
    }
    if (intro || tweening) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  // Direct manipulation: drag to turn, arrow keys when focused.
  let dragging = false, px = 0, py = 0;
  const el = host;
  el.addEventListener('pointerdown', (e) => { dragging = true; px = e.clientX; py = e.clientY; el.setPointerCapture?.(e.pointerId); });
  el.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    pose.uSpin += (e.clientX - px) * 0.009;
    pose.uTilt = Math.max(-1.2, Math.min(1.2, pose.uTilt + (e.clientY - py) * 0.006));
    introT0 = 0; pose.intro = 0; place();
    px = e.clientX; py = e.clientY; dirty = true; kick();
  });
  const end = () => { dragging = false; kick(); };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('lostpointercapture', end);
  el.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, -0.15], ArrowDown: [0, 0.15] }[e.key];
    if (!d) return;
    e.preventDefault();
    pose.uSpin += d[0]; pose.uTilt = Math.max(-1.2, Math.min(1.2, pose.uTilt + d[1])); place();
    dirty = true; kick();
  });

  const ro = new ResizeObserver(size); ro.observe(host);
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) { dirty = true; kick(); } }, { rootMargin: '80px' });
  io.observe(host);
  const onVis = () => { if (!document.hidden) { dirty = true; kick(); } };
  document.addEventListener('visibilitychange', onVis);

  // A lost GPU context (tab discarded, driver reset) hands the stage back to the paper drawing.
  const cv = renderer.domElement;
  const onLost = (e) => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; opts.onLost?.(); };
  const onRestored = () => { scene.environment = studio(renderer); dirty = true; first = true; kick(); };
  cv.addEventListener('webglcontextlost', onLost);
  cv.addEventListener('webglcontextrestored', onRestored);
  const onShow = (e) => { if (e.persisted) { dirty = true; kick(); } };
  addEventListener('pageshow', onShow);

  apply(opts.solid); size();

  return {
    // Morph to a new part with a short eased transition.
    morph(solid) {
      if (reduce) { apply(solid); return; }
      // Interruptible: a second call starts from whatever is on screen now.
      from = shown; to = solid; t0 = performance.now(); tweenMs = dur(DUR_IN); tweening = true; kick();
    },
    refresh() { size(); dirty = true; kick(); },
    // Base pose, for example scrubbed by scroll. The visitor's own drag is kept on top of it.
    pose(spinY, tiltX) { if (pose.spin === spinY && pose.tilt === tiltX) return; pose.spin = spinY; pose.tilt = tiltX; place(); dirty = true; kick(); },
    // Set immediately (scroll is the tween).
    set(solid) { tweening = false; apply(solid); },
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', onVis); removeEventListener('pageshow', onShow);
      for (const m of Object.values(meshes)) m.geometry.dispose();
      [matBody, matFace, fine, coarse, scene.environment].forEach((x) => x.dispose());
      renderer.dispose(); renderer.domElement.remove();
    },
  };
}
