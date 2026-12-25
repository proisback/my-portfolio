// The tilted map sheet: a seeded height field drawn as contour lines, with
// the route, camps and spot heights. Loaded lazily; never on the critical path.
import {
  WebGLRenderer, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute, ShaderMaterial, Mesh,
  Vector3, Color, TubeGeometry, Curve, MeshBasicMaterial, SphereGeometry, LineSegments, LineBasicMaterial,
  ColorManagement, LinearSRGBColorSpace, BackSide,
} from 'three';
import { routeAt, heightAt, CAMPS, findPeaks, SHEET_KM, H_MIN } from './terrain.js';

const EX = 2.1; // vertical exaggeration
const wx = (u) => (u - 0.5) * SHEET_KM;
const wz = (v) => (0.5 - v) * SHEET_KM;
const wy = (h) => ((h - H_MIN) / 1000) * EX;

export function initScene({ canvas, labels, view, grid, N, lite, state, follow, onLost }) {
  // colours are used exactly as the CSS tokens give them
  ColorManagement.enabled = false;
  const css = getComputedStyle(document.documentElement);
  const col = (n) => new Color(css.getPropertyValue(n).trim());
  const bg = col('--slate-deep');

  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lite ? 1.5 : 2));
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.setClearColor(bg, 1);
  const scene = new Scene();
  const camera = new PerspectiveCamera(38, 1, 0.1, 200);

  const ground = (u, v) => {
    const x = Math.min(N - 1.001, Math.max(0, u * (N - 1))), y = Math.min(N - 1.001, Math.max(0, v * (N - 1)));
    const i = Math.floor(x), j = Math.floor(y), tx = x - i, ty = y - j;
    const a = grid[j * N + i], b = grid[j * N + i + 1], c = grid[(j + 1) * N + i], d = grid[(j + 1) * N + i + 1];
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  };

  /* terrain: the sheet itself plus a margin of ground around it, so the
     camera never looks off the edge of the world while it follows the route */
  const PAD = Math.round((N - 1) * 0.25), M = N + PAD * 2;
  const pos = new Float32Array(M * M * 3), hh = new Float32Array(M * M);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const k = j * M + i, gi = i - PAD, gj = j - PAD;
    const u = gi / (N - 1), v = gj / (N - 1);
    const h = gi >= 0 && gi < N && gj >= 0 && gj < N ? grid[gj * N + gi] : heightAt(u, v);
    pos[k * 3] = wx(u); pos[k * 3 + 1] = wy(h); pos[k * 3 + 2] = wz(v);
    hh[k] = h;
  }
  const idx = new Uint32Array((M - 1) * (M - 1) * 6);
  let q = 0;
  for (let j = 0; j < M - 1; j++) for (let i = 0; i < M - 1; i++) {
    const a = j * M + i, b = a + 1, c = a + M, d = c + 1;
    // the diagonal alternates from cell to cell, so contour lines do not all kink the same way on steep ground
    if ((i + j) & 1) { idx[q++] = a; idx[q++] = b; idx[q++] = c; idx[q++] = b; idx[q++] = d; idx[q++] = c; }
    else { idx[q++] = a; idx[q++] = b; idx[q++] = d; idx[q++] = a; idx[q++] = d; idx[q++] = c; }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('aH', new BufferAttribute(hh, 1));
  geo.setIndex(new BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  const terrainMat = new ShaderMaterial({
    uniforms: {
      uBase: { value: col('--slate') }, uLine: { value: col('--glacier') }, uSnow: { value: col('--snow') },
      uFog: { value: bg }, uFogA: { value: 12 }, uFogB: { value: 44 }, uTrim: { value: 6 },
    },
    vertexShader: /* glsl */`
      attribute float aH; varying float vH; varying vec3 vW; varying vec3 vN; varying float vD;
      void main() { vH = aH; vW = position; vN = normal; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`
      precision highp float;
      varying float vH; varying vec3 vW; varying vec3 vN; varying float vD;
      uniform vec3 uBase, uLine, uSnow, uFog; uniform float uFogA, uFogB, uTrim;
      float ln(float v, float w) { float d = fwidth(v); float f = abs(fract(v - 0.5) - 0.5); return 1.0 - smoothstep(d * w, d * (w + 1.1), f); }
      void main() {
        // pulling back trims the margin away until only the 24 km sheet is left
        if (max(abs(vW.x), abs(vW.z)) > 12.0 + uTrim) discard;
        vec3 n = normalize(vN);
        float shade = clamp(dot(n, normalize(vec3(-0.55, 0.62, -0.45))), 0.0, 1.0);
        float hi = smoothstep(4350.0, 5200.0, vH);
        vec3 c = mix(uBase * 0.74, uBase * 1.32, shade);
        c = mix(c, uLine, hi * 0.12);
        // where 100 m lines would sit closer than a few pixels, show them as a tone instead
        float dense = smoothstep(0.22, 0.6, fwidth(vH / 100.0));
        float minor = mix(ln(vH / 100.0, 0.3) * 0.5, 0.2, dense);
        float major = ln(vH / 500.0, 0.45) * (1.0 - smoothstep(0.6, 1.3, fwidth(vH / 500.0)));
        vec3 lc = mix(uLine, uSnow, hi * 0.7);
        c = mix(c, lc, max(minor, major * 0.92));
        vec2 g = vW.xz / 2.0;
        c = mix(c, uLine, max(ln(g.x, 0.35), ln(g.y, 0.35)) * 0.1);
        c = mix(c, uFog, smoothstep(uFogA, uFogB, vD));
        // while following the route the drawing fades out before the edge of the ground, so no hard block stands on the horizon
        float edge = max(abs(vW.x), abs(vW.z)) - 12.0;
        c = mix(c, uFog, smoothstep(0.15, 0.8, edge / max(uTrim, 0.001)) * min(1.0, uTrim));
        gl_FragColor = vec4(c, 1.0);
      }`,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  });
  scene.add(new Mesh(geo, terrainMat));

  /* route */
  const at = (f, lift = 0.07, out = new Vector3()) => {
    const p = routeAt(f);
    return out.set(wx(p.u), wy(Math.max(p.e, ground(p.u, p.v))) + lift, wz(p.v));
  };
  class RouteCurve extends Curve {
    getPoint(t, target = new Vector3()) { return at(t, 0.07, target); }
    getUtoTmapping(u) { return u; }
  }
  const routeMat = new ShaderMaterial({
    uniforms: { uF: { value: 0 }, uOn: { value: col('--rhodo') }, uOff: { value: col('--rhodo-light') } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `precision highp float; varying vec2 vUv; uniform float uF; uniform vec3 uOn, uOff;
      void main(){ if (vUv.x > uF) { if (fract(vUv.x * 150.0) > 0.5) discard; gl_FragColor = vec4(uOff, 1.0); } else gl_FragColor = vec4(uOn * 1.1, 1.0); }`,
  });
  scene.add(new Mesh(new TubeGeometry(new RouteCurve(), lite ? 260 : 420, 0.034, 6, false), routeMat));

  const walker = new Mesh(new SphereGeometry(0.085, 18, 12), new MeshBasicMaterial({ color: col('--snow') }));
  walker.add(new Mesh(new SphereGeometry(0.125, 18, 12), new MeshBasicMaterial({ color: col('--rhodo'), side: BackSide })));
  scene.add(walker);

  /* camps and spot heights: thin poles in the scene, names in HTML on top */
  const marks = [];
  const poles = [];
  const mark = (u, v, e, html, cls, tall, left, rank) => {
    const base = new Vector3(wx(u), wy(Math.max(e, ground(u, v))), wz(v));
    const top = base.clone(); top.y += tall;
    poles.push(base.x, base.y, base.z, top.x, top.y, top.z);
    const el = document.createElement('span');
    el.className = `lbl ${cls}`; el.innerHTML = html;
    labels.appendChild(el);
    marks.push({ top, el, shown: false, left, rank, w: 0, d: 0, x: 0, y: 0 });
  };
  const num = (n) => Math.round(n).toLocaleString('en-IN');
  CAMPS.forEach((c) => mark(c.u, c.v, c.e, `${c.name}<i>${num(c.e)} m</i>`, `${c.name === 'Hampta Pass' ? 'lbl--pass' : ''}${c.name === 'Hampta Pass' || c.name === 'Chhatru' ? ' lbl--left' : ''}`, 0.75, c.name === 'Hampta Pass' || c.name === 'Chhatru', c.name === 'Hampta Pass' ? 0 : c.name === 'Jobra' ? 1 : c.name === 'Chhatru' ? 2 : 3));
  findPeaks(lite ? 3 : 5).forEach((p) => mark(p.u, p.v, p.e, num(p.e), 'lbl--spot', 0.12, false, 5));
  const pg = new BufferGeometry();
  pg.setAttribute('position', new BufferAttribute(new Float32Array(poles), 3));
  scene.add(new LineSegments(pg, new LineBasicMaterial({ color: col('--snow') })));

  /* camera */
  let W = 1, H = 1, wide = true, dirty = true, logR = 0, logB = 0;
  const logEl = document.querySelector('.daylog');
  const size = () => {
    W = canvas.clientWidth || 1; H = canvas.clientHeight || 1;
    wide = W > 900;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    if (wide) camera.setViewOffset(W, H, -W * 0.09, 0, W, H); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    dirty = true;
  };
  new ResizeObserver(size).observe(canvas);
  size();

  const p = new Vector3(), a = new Vector3(), b = new Vector3(), dir = new Vector3(), want = new Vector3(), look = new Vector3();
  const ovPos = new Vector3(), ovLook = new Vector3(0, 1.4, 0.6), camLook = new Vector3(), v3 = new Vector3();
  let fS = state.f, oS = 0, first = true;
  const smooth = (x) => x * x * (3 - 2 * x);

  function frame(dt) {
    const ovT = smooth(Math.min(1, Math.max(0, (state.P - follow) / (1 - follow - 0.02))));
    const k = 1 - Math.exp(-dt * 4.2);
    const df = state.f - fS, dO = ovT - oS;
    if (!dirty && !first && Math.abs(df) < 0.00005 && Math.abs(dO) < 0.0005) return;
    fS += df * (first ? 1 : k); oS += dO * (first ? 1 : k);
    first = false; dirty = false;

    at(fS, 0.07, p); at(Math.min(1, fS + 0.075), 0, a); at(Math.max(0, fS - 0.05), 0, b);
    dir.set(a.x - b.x, 0, a.z - b.z).normalize();
    const dist = wide ? 5.8 : 6.8, up = wide ? 4.5 : 5.3;
    want.set(p.x - dir.x * dist + dir.z * 1.6, p.y + up, p.z - dir.z * dist - dir.x * 1.6);
    const gu = want.x / SHEET_KM + 0.5, gv = 0.5 - want.z / SHEET_KM;
    want.y = Math.max(want.y, wy(ground(Math.min(1, Math.max(0, gu)), Math.min(1, Math.max(0, gv)))) + 1.1);
    look.set(p.x + dir.x * 1.9, p.y + 0.3, p.z + dir.z * 1.9);

    const hf = 2 * Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
    const D = Math.max(27, (SHEET_KM * 0.5) / Math.tan(hf / 2) * (wide ? 1.3 : 1.3));
    ovPos.set(0.2, 0.78, 0.6).normalize().multiplyScalar(D).add(ovLook);
    camera.position.lerpVectors(want, ovPos, oS);
    camLook.lerpVectors(look, ovLook, oS);
    camera.lookAt(camLook);
    terrainMat.uniforms.uTrim.value = 6.05 * (1 - Math.min(1, oS * 1.6));
    terrainMat.uniforms.uFogA.value = 12 + oS * (D - 2);
    terrainMat.uniforms.uFogB.value = 44 + oS * (D + 40);
    routeMat.uniforms.uF.value = fS;
    walker.position.copy(p); walker.position.y += 0.08;
    walker.scale.setScalar(1 + oS * 1.6);
    renderer.render(scene, camera);

    // labels
    camera.updateMatrixWorld();
    // on wide screens the day log sits over the drawing: labels under it are dropped
    const far = oS > 0.6;
    logR = 0; logB = 0;
    if (wide && logEl) { const c = canvas.getBoundingClientRect(), l = logEl.getBoundingClientRect(); logR = l.right - c.left + 8; logB = l.bottom - c.top + 8; }
    for (const m of marks) {
      v3.copy(m.top).project(camera);
      m.d = m.top.distanceTo(camera.position);
      m.ok = v3.z > -1 && v3.z < 1 && Math.abs(v3.x) < 1.02 && Math.abs(v3.y) < 1.02 && (m.d < 12.2 || far); // a far label is dropped, never shown faint
      m.x = (v3.x * 0.5 + 0.5) * W; m.y = (-v3.y * 0.5 + 0.5) * H;
      if (!m.w) m.w = m.el.offsetWidth || 90;
      if (m.ok && (m.left ? m.x - m.w - 6 : m.x - 6) < logR && m.y < logB) m.ok = false;
    }
    // nearest first; a label that would sit on a nearer one is dropped
    const kept = [];
    for (const m of [...marks].sort((q, r) => (far ? q.rank - r.rank : 0) || q.d - r.d)) {
      if (m.ok) {
        const x0 = m.left ? m.x - m.w - 6 : m.x - 6, x1 = x0 + m.w + 10, y0 = m.y - 2, y1 = m.y + (wide ? 34 : 29);
        if (kept.some((r) => x0 < r[1] && x1 > r[0] && y0 < r[3] && y1 > r[2])) m.ok = false; else kept.push([x0, x1, y0, y1]);
      }
      if (m.ok) {
        m.el.style.transform = `translate3d(${(m.left ? m.x - m.w - 4 : m.x).toFixed(1)}px,${m.y.toFixed(1)}px,0)`;
      }
      if (m.ok !== m.shown) { m.el.style.visibility = m.ok ? 'visible' : 'hidden'; m.shown = m.ok; }
    }
  }
  marks.forEach((m) => { m.el.style.visibility = 'hidden'; });

  /* run only while on screen and the tab is visible */
  let on = false, raf = 0, last = 0;
  const tick = (t) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.12, (t - last) / 1000 || 0.016); last = t;
    frame(dt);
  };
  const set = (go) => {
    if (go === on) return;
    on = go;
    if (go) { last = performance.now(); dirty = true; raf = requestAnimationFrame(tick); } else cancelAnimationFrame(raf);
  };
  let seen = false;
  new IntersectionObserver((en) => { seen = en[en.length - 1].isIntersecting; set(seen && !document.hidden); }).observe(view);
  document.addEventListener('visibilitychange', () => set(seen && !document.hidden));
  // a lost context gets a few seconds to come back; after that the flat map takes over
  let lostT = 0;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); set(false); lostT = setTimeout(() => onLost && onLost(), 4000); });
  canvas.addEventListener('webglcontextrestored', () => { clearTimeout(lostT); dirty = true; set(seen && !document.hidden); });
  addEventListener('pageshow', (e) => { if (e.persisted) { dirty = true; set(seen && !document.hidden); } });
  frame(0.016);
}
