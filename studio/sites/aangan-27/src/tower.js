// The tower: procedural line-and-plane drawing in Three.js. No model files.
// Floors are merged geometry tagged with a floor number; the vertex shader
// lifts the floors above the chosen one, so one uniform opens the building.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Shape, ExtrudeGeometry, BoxGeometry, PlaneGeometry,
  BufferGeometry, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh,
  ShaderMaterial, LineBasicMaterial, MeshBasicMaterial, Mesh, LineSegments, Color, Vector3, Object3D, DoubleSide,
  ColorManagement, LinearSRGBColorSpace,
} from 'three';

// Colours are authored as the CSS tokens and mixed the way CSS mixes them, so
// the canvas matches the sky gradient behind it. No lighting model, no tone mapping.
ColorManagement.enabled = false;

const N = 27;
const FH = 1.25;        // floor height
const SLAB = 0.16;
const Y0 = 2.6;         // podium height
const HALF = 6;         // half plan width
const GAP = 2.3;        // how far the floors above lift when a floor is chosen
const AZ = 0.6;         // camera azimuth, from the south-south-east
const CORNER = { A: 2.356, B: 0.785, C: -0.785, D: -2.356 }; // atan2(x, z) of each home's corner
const QUAD = { A: [1, -1], B: [1, 1], C: [-1, 1], D: [-1, -1] };
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

const LIFT = /* glsl */ `
  attribute float aFloor;
  uniform float uSel;
  uniform float uOpen;
  varying float vSel;
  float liftY(float f) {
    float above = smoothstep(uSel + 0.2, uSel + 0.8, f);
    vSel = (1.0 - smoothstep(0.2, 0.8, abs(f - uSel))) * uOpen;
    return uOpen * ${GAP.toFixed(2)} * above + vSel * ${(GAP * 0.28).toFixed(3)};
  }`;

function planPoints(scale = 1) {
  const h = HALF;
  const w = 0.8;
  const d = 1.3;
  const p = [
    [-h, -h], [-w, -h], [-w, -h + d], [w, -h + d], [w, -h], [h, -h],
    [h, -w], [h - d, -w], [h - d, w], [h, w], [h, h],
    [w, h], [w, h - d], [-w, h - d], [-w, h], [-h, h],
    [-h, w], [-h + d, w], [-h + d, -w], [-h, -w],
  ];
  return p.map(([x, z]) => [x * scale, z * scale]);
}

function extrude(points, depth) {
  const s = new Shape();
  points.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)));
  s.closePath();
  const g = new ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 1 });
  g.rotateX(-Math.PI / 2);
  return g;
}

export function createTower(canvas, { lite = false, onPick, onReady } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lite ? 1.5 : 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = LinearSRGBColorSpace;
  const scene = new Scene();
  const camera = new PerspectiveCamera(24, 1, 5, 600);
  const turn = new Group();
  scene.add(turn);

  const uniforms = {
    uSel: { value: 17 }, uOpen: { value: 0 }, uSky: { value: 0 }, uWarm: { value: 0 }, uDusk: { value: 0 },
    uSun: { value: new Vector3(-0.75, 0.35, 0.55).normalize() },
    uLitDay: { value: new Color('#fbf8f1') }, uShadeDay: { value: new Color('#e0d1b5') },
    uLitWarm: { value: new Color('#f6e2bb') }, uShadeWarm: { value: new Color('#b3915a') }, uGlassWarm: { value: new Color('#86714c') },
    uLitDusk: { value: new Color('#1b3035') }, uShadeDusk: { value: new Color('#101f23') },
    uLineDay: { value: new Color('#0f1b1e') }, uLineDusk: { value: new Color('#b9ab90') },
    uBrass: { value: new Color('#e6c583') }, uBrassDeep: { value: new Color('#8a6c33') },
    uGlassDay: { value: new Color('#b9b4a3') }, uGlassDusk: { value: new Color('#0b1518') },
    uWarmA: { value: new Color('#f2d595') }, uWarmB: { value: new Color('#c99b4f') },
  };

  /* ----- merged fills and lines ----- */
  const fill = { pos: [], nor: [], flr: [] };
  const line = { pos: [], flr: [] };
  const addFill = (geo, y, f, dx = 0, dz = 0) => {
    const p = geo.attributes.position.array;
    const n = geo.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) {
      fill.pos.push(p[i] + dx, p[i + 1] + y, p[i + 2] + dz);
      fill.nor.push(n[i], n[i + 1], n[i + 2]);
      fill.flr.push(f);
    }
  };
  const seg = (x1, y1, z1, x2, y2, z2, f) => { line.pos.push(x1, y1, z1, x2, y2, z2); line.flr.push(f, f); };
  const loop = (pts, y, f) => pts.forEach(([x, z], i) => { const [x2, z2] = pts[(i + 1) % pts.length]; seg(x, y, z, x2, y, z2, f); });
  const boxLines = (cx, cz, w, d, y, h, f) => {
    const c = [[cx - w / 2, cz - d / 2], [cx + w / 2, cz - d / 2], [cx + w / 2, cz + d / 2], [cx - w / 2, cz + d / 2]];
    loop(c, y, f); loop(c, y + h, f);
    c.forEach(([x, z]) => seg(x, y, z, x, y + h, z, f));
  };
  const box = (cx, cz, w, d, y, h, f) => {
    const g = new BoxGeometry(w, h, d).toNonIndexed();
    addFill(g, y + h / 2, f, cx, cz);
    g.dispose();
    boxLines(cx, cz, w, d, y, h, f);
  };

  const body = planPoints(1);
  const slab = planPoints(1.05);
  const bodyGeo = extrude(body, FH - SLAB);
  const slabGeo = extrude(slab, SLAB);
  const R = HALF * 1.05;
  for (let f = 1; f <= N; f++) {
    const y = Y0 + (f - 1) * FH;
    addFill(slabGeo, y, f);
    addFill(bodyGeo, y + SLAB, f);
    loop(slab, y + SLAB, f);
    if (!lite) loop(slab, y, f);
    body.forEach(([x, z]) => seg(x, y + SLAB, z, x, y + FH, z, f));
    // one balcony per home, on the face its plan shows (east for A and B, west for C and D):
    // a slab that projects past the two living-room bays, with a rail that stays below the sill
    for (const [sx, sz] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) {
      const x0 = sx * R, x1 = sx * (R + 0.75), z0 = sz * 2.62, z1 = sz * 5.52;
      box(sx * (R + 0.375), sz * 4.07, 0.75, 2.9, y, SLAB, f);
      const ry = y + SLAB + 0.24;
      seg(x0, ry, z0, x1, ry, z0, f); seg(x1, ry, z0, x1, ry, z1, f); seg(x1, ry, z1, x0, ry, z1, f);
      seg(x1, y + SLAB, z0, x1, ry, z0, f); seg(x1, y + SLAB, z1, x1, ry, z1, f);
    }
  }
  // roof, lift overrun and mast ride with the floors above any chosen floor
  const roofY = Y0 + N * FH;
  addFill(slabGeo, roofY, N + 1);
  loop(slab, roofY + SLAB, N + 1);
  loop(slab, roofY, N + 1);
  box(0, 0, 4.4, 4.4, roofY + SLAB, 1.9, N + 1);
  seg(0, roofY + 2, 0, 0, roofY + 5.2, 0, N + 1);
  // podium and neighbours never move
  const G = -9;
  box(0, 0.5, 17, 16, 0, Y0, G);
  if (!lite) loop([[-8.5, -7.5], [8.5, -7.5], [8.5, 8.5], [-8.5, 8.5]], Y0 / 2, G);
  for (const [x, z, w, d, h] of [[-21, -15, 7, 6, 5], [-9, -23, 6, 5, 7.5], [4, -24, 8, 5, 4], [19, -19, 6, 7, 6], [-25, -3, 5, 8, 3.5], [-23, 11, 6, 5, 5]]) {
    box(x, z, w, d, 0, h, G);
  }
  // ground: plot line, compass ring and the north mark
  loop([[-13, -12], [13, -12], [13, 13], [-13, 13]], 0.02, G);
  const ring = [];
  for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2; ring.push([Math.sin(a) * 17, Math.cos(a) * 17]); }
  loop(ring, 0.02, G);
  for (const [x, z] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) seg(x * 17, 0.02, z * 17, x * 19.5, 0.02, z * 19.5, G);
  seg(-0.9, 0.02, -21, -0.9, 0.02, -23.4, G); seg(-0.9, 0.02, -23.4, 0.9, 0.02, -21, G); seg(0.9, 0.02, -21, 0.9, 0.02, -23.4, G);
  bodyGeo.dispose();
  slabGeo.dispose();

  const fillGeo = new BufferGeometry();
  fillGeo.setAttribute('position', new Float32BufferAttribute(fill.pos, 3));
  fillGeo.setAttribute('normal', new Float32BufferAttribute(fill.nor, 3));
  fillGeo.setAttribute('aFloor', new Float32BufferAttribute(fill.flr, 1));
  const fillMat = new ShaderMaterial({
    uniforms,
    polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2,
    vertexShader: /* glsl */ `${LIFT}
      varying vec3 vN;
      void main() {
        vN = normal;
        vec3 p = position;
        p.y += liftY(aFloor);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun, uLitDay, uShadeDay, uLitWarm, uShadeWarm, uLitDusk, uShadeDusk, uBrassDeep;
      uniform float uSky, uWarm;
      varying vec3 vN; varying float vSel;
      void main() {
        vec3 n = normalize(vN);
        float l = clamp(dot(n, uSun) * 0.6 + 0.45, 0.0, 1.0);
        l = mix(l, 1.0, step(0.9, n.y) * 0.5);
        vec3 col = mix(mix(uShadeDay, uLitDay, l), mix(uShadeWarm, uLitWarm, l), uWarm);
        col = mix(col, mix(uShadeDusk, uLitDusk, l), uSky);
        // the middle of the change leans to ember, not olive
        col += vec3(0.075, 0.012, -0.03) * (4.0 * uSky * (1.0 - uSky));
        col = mix(col, uBrassDeep, vSel * 0.62);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  turn.add(new Mesh(fillGeo, fillMat));

  const lineGeo = new BufferGeometry();
  lineGeo.setAttribute('position', new Float32BufferAttribute(line.pos, 3));
  lineGeo.setAttribute('aFloor', new Float32BufferAttribute(line.flr, 1));
  const lineMat = new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `${LIFT}
      void main() {
        vec3 p = position;
        p.y += liftY(aFloor);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLineDay, uLineDusk, uBrass;
      uniform float uSky;
      varying float vSel;
      void main() {
        vec3 col = mix(uLineDay, uLineDusk, uSky);
        gl_FragColor = vec4(mix(col, uBrass, vSel), 1.0);
      }`,
  });
  const lines = new LineSegments(lineGeo, lineMat);
  lines.frustumCulled = false;
  turn.add(lines);

  /* ----- instanced window bays ----- */
  const bays = lite ? [2.2, 4.45] : [1.75, 3.3, 4.85];
  const bayW = lite ? 1.35 : 0.98;
  const count = N * 4 * bays.length * 2;
  const winGeo = new PlaneGeometry(1, 1);
  const aFloor = new Float32Array(count);
  const aSeed = new Float32Array(count * 2);
  const aAvail = new Float32Array(count).fill(1);
  const winHome = [];
  const winMat = new ShaderMaterial({
    uniforms,
    side: DoubleSide,
    vertexShader: /* glsl */ `${LIFT}
      attribute vec2 aSeed;
      attribute float aAvail;
      uniform float uDusk;
      varying float vOn; varying float vMix;
      void main() {
        vec4 p = instanceMatrix * vec4(position, 1.0);
        p.y += liftY(aFloor);
        float thr = 0.68 + aSeed.x * 0.28;
        // story: windows come on at random as it gets dark.
        // explorer: a lit window is a home that is still available.
        float story = smoothstep(thr, thr + 0.06, uDusk) * step(aSeed.y, 0.66);
        vOn = mix(story, aAvail, uOpen);
        vMix = aSeed.y;
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uGlassDay, uGlassWarm, uGlassDusk, uWarmA, uWarmB;
      uniform float uSky, uWarm;
      varying float vOn; varying float vMix; varying float vSel;
      void main() {
        vec3 glass = mix(mix(uGlassDay, uGlassWarm, uWarm), uGlassDusk, uSky);
        vec3 warm = mix(uWarmA, uWarmB, fract(vMix * 7.0));
        gl_FragColor = vec4(mix(glass, warm, vOn), 1.0);
      }`,
  });
  const windows = new InstancedMesh(winGeo, winMat, count);
  const dummy = new Object3D();
  let seed = 271;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let k = 0;
  for (let f = 1; f <= N; f++) {
    const y = Y0 + (f - 1) * FH + SLAB + (FH - SLAB) * 0.5 + 0.03;
    for (let face = 0; face < 4; face++) {
      const a = (face * Math.PI) / 2;
      for (const b of bays) for (const s of [-1, 1]) {
        const lx = b * s;
        const lz = HALF + 0.04;
        dummy.position.set(lx * Math.cos(a) + lz * Math.sin(a), y, -lx * Math.sin(a) + lz * Math.cos(a));
        dummy.rotation.set(0, a, 0);
        dummy.scale.set(bayW, 0.6, 1);
        dummy.updateMatrix();
        windows.setMatrixAt(k, dummy.matrix);
        aFloor[k] = f;
        winHome.push(dummy.position.x > 0 ? (dummy.position.z < 0 ? 'A' : 'B') : (dummy.position.z > 0 ? 'C' : 'D'));
        aSeed[k * 2] = rand();
        aSeed[k * 2 + 1] = rand();
        k++;
      }
    }
  }
  winGeo.setAttribute('aFloor', new InstancedBufferAttribute(aFloor, 1));
  winGeo.setAttribute('aSeed', new InstancedBufferAttribute(aSeed, 2));
  const availAttr = new InstancedBufferAttribute(aAvail, 1);
  winGeo.setAttribute('aAvail', availAttr);
  windows.frustumCulled = false;
  turn.add(windows);

  /* ----- the chosen floor's plate: four homes around the core ----- */
  const plate = new Group();
  const pl = [];
  // each wall is drawn three times, a hair apart, so it reads as a 2 to 3 px line on any screen
  const ps = (x1, z1, x2, z2) => { for (const o of [-0.035, 0, 0.035]) { const dx = z1 === z2 ? 0 : o, dz = z1 === z2 ? o : 0; pl.push(x1 + dx, 0.03, z1 + dz, x2 + dx, 0.03, z2 + dz); } };
  ps(0, -HALF + 1.3, 0, -1.8); ps(0, 1.8, 0, HALF - 1.3); ps(-HALF + 1.3, 0, -1.8, 0); ps(1.8, 0, HALF - 1.3, 0);
  ps(-1.8, -1.8, 1.8, -1.8); ps(1.8, -1.8, 1.8, 1.8); ps(1.8, 1.8, -1.8, 1.8); ps(-1.8, 1.8, -1.8, -1.8);
  const plateGeo = new BufferGeometry();
  plateGeo.setAttribute('position', new Float32BufferAttribute(pl, 3));
  const plateMat = new LineBasicMaterial({ color: 0xf6e3b4, transparent: true, opacity: 0, depthTest: false });
  plate.add(new LineSegments(plateGeo, plateMat));
  const homeMat = new MeshBasicMaterial({ color: 0xf2d595, transparent: true, opacity: 0, depthWrite: false });
  const homeMesh = new Mesh(new PlaneGeometry(HALF - 0.15, HALF - 0.15), homeMat);
  homeMesh.rotation.x = -Math.PI / 2;
  homeMesh.position.y = 0.02;
  plate.add(homeMesh);
  turn.add(plate);

  /* ----- state, easing, camera ----- */
  const cur = { dusk: 0, yaw: -0.15, sel: 17, open: 0, ty: 19.5, zoom: 1, elev: 0.02, home: 0 };
  const tgt = { ...cur };
  let dragYaw = 0;
  let homeLetter = null;
  let exploring = false;
  let fit = 110;
  let w = 1;
  let h = 1;
  let onscreen = true;
  let tabVisible = !document.hidden;
  let raf = 0;
  let last = 0;
  let ready = false;

  const floorY = (f) => Y0 + (f - 1) * FH;

  function resize() {
    const r = canvas.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width));
    h = Math.max(1, Math.round(r.height));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const t = Math.tan((camera.fov * Math.PI) / 360);
    fit = Math.max(46 / (2 * t), 34 / (2 * t * camera.aspect));
    invalidate();
  }

  function retarget() {
    const storyYaw = -0.15 + tgt.dusk * 1.3;
    let yaw = storyYaw;
    if (exploring && homeLetter) {
      yaw = AZ - CORNER[homeLetter];
      yaw += Math.PI * 2 * Math.round((cur.yaw - dragYaw - yaw) / (Math.PI * 2));
    }
    tgt.yaw = yaw + dragYaw;
    tgt.open = exploring ? 1 : 0;
    tgt.ty = exploring ? floorY(tgt.sel) + 1.4 : 19.5;
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    tgt.zoom = exploring ? Math.min(0.8, Math.max(0.42, 31 / (2 * tan * camera.aspect) / fit)) : 1;
    tgt.elev = exploring ? 0.3 : 0.02;
    tgt.home = exploring && homeLetter ? 1 : 0;
    invalidate();
  }

  function frame(t) {
    raf = 0;
    const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016);
    last = t;
    const k1 = 1 - Math.exp(-dt * 3.2);
    const k2 = 1 - Math.exp(-dt * 7);
    let moving = false;
    for (const key in cur) {
      const d = tgt[key] - cur[key];
      if (Math.abs(d) > 0.0008) { cur[key] += d * (key === 'dusk' || key === 'sel' ? k2 : k1); moving = true; }
      else cur[key] = tgt[key];
    }
    uniforms.uDusk.value = cur.dusk;
    uniforms.uWarm.value = smooth(0.05, 0.55, cur.dusk);
    uniforms.uSky.value = smooth(0.6, 0.92, cur.dusk);
    uniforms.uSel.value = cur.sel;
    uniforms.uOpen.value = cur.open;
    turn.rotation.y = cur.yaw;
    plate.position.y = floorY(cur.sel) + FH + cur.open * GAP * 0.28;
    plate.visible = cur.open > 0.02;
    plateMat.opacity = cur.open;
    homeMat.opacity = cur.home * cur.open * 0.85;
    if (homeLetter) {
      const [qx, qz] = QUAD[homeLetter];
      homeMesh.position.x = qx * (HALF / 2 + 0.08);
      homeMesh.position.z = qz * (HALF / 2 + 0.08);
    }
    const dist = fit * cur.zoom;
    const ce = Math.cos(cur.elev);
    camera.position.set(Math.sin(AZ) * ce * dist, cur.ty + Math.sin(cur.elev) * dist, Math.cos(AZ) * ce * dist);
    camera.lookAt(0, cur.ty, 0);
    // make room for the floor scrubber: left of the tower on wide screens, right on phones
    camera.setViewOffset(w, h, (camera.aspect < 0.95 ? -34 : 16) * cur.open, 0, w, h);
    renderer.render(scene, camera);
    if (!ready) { ready = true; onReady?.(); }
    if (moving) invalidate();
    else last = 0;
  }

  function invalidate() {
    if (!raf && onscreen && tabVisible) raf = requestAnimationFrame(frame);
  }

  /* ----- pointer: drag to turn, click a floor to choose it ----- */
  const v = new Vector3();
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    let best = null;
    let bestD = 1e9;
    for (let f = 1; f <= N; f++) {
      const lift = f > cur.sel + 0.5 ? cur.open * GAP : Math.abs(f - cur.sel) < 0.5 ? cur.open * GAP * 0.28 : 0;
      v.set(0, floorY(f) + FH / 2 + lift, 0).project(camera);
      const sx = (v.x * 0.5 + 0.5) * r.width;
      const sy = (-v.y * 0.5 + 0.5) * r.height;
      const d = Math.abs(sy - py);
      if (Math.abs(sx - px) < r.width * 0.3 && d < bestD) { bestD = d; best = f; }
    }
    if (best && bestD < r.height * 0.06) onPick?.(best);
  }
  let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, last: e.clientX, drag: false, id: e.pointerId }; });
  canvas.addEventListener('pointermove', (e) => {
    if (!down || e.pointerId !== down.id) return;
    if (!down.drag && Math.abs(e.clientX - down.x) > 6 && Math.abs(e.clientX - down.x) > Math.abs(e.clientY - down.y)) {
      down.drag = true;
      canvas.setPointerCapture(e.pointerId);
    }
    if (down.drag) {
      dragYaw += (e.clientX - down.last) * 0.007;
      down.last = e.clientX;
      retarget();
    }
  });
  const end = (e) => {
    if (down && !down.drag && e.type === 'pointerup' && exploring) pick(e);
    down = null;
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  new ResizeObserver(resize).observe(canvas);
  resize();

  return {
    set({ dusk, exploring: ex, floor, home }) {
      const letter = home ? home.letter : null;
      if (letter !== homeLetter) { homeLetter = letter; if (letter) dragYaw = 0; }
      tgt.dusk = dusk;
      tgt.sel = floor;
      exploring = !!ex;
      retarget();
    },
    // isOpen(floor, letter) says whether that home should show a lit window in the explorer
    setAvailability(isOpen) {
      for (let i = 0; i < count; i++) aAvail[i] = isOpen(aFloor[i], winHome[i]) ? 1 : 0;
      availAttr.needsUpdate = true;
      invalidate();
    },
    setOnscreen(b) { onscreen = b; if (b) invalidate(); },
    setTabVisible(b) { tabVisible = b; if (b) invalidate(); },
    state: () => ({ cur: { ...cur }, tgt: { ...tgt } }),
  };
}
