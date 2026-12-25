// The procedural roof. Everything is boxes, cylinders and lines built here:
// no model files, no image files. Rendered on demand, never in a free loop.
import {
  WebGLRenderer, Scene, OrthographicCamera, DirectionalLight, HemisphereLight, Mesh, Group,
  BoxGeometry, CylinderGeometry, PlaneGeometry, SphereGeometry, EdgesGeometry, BufferGeometry,
  MeshLambertMaterial, MeshBasicMaterial, ShadowMaterial, LineBasicMaterial, LineDashedMaterial,
  InstancedMesh, Object3D, LineSegments, Line, Float32BufferAttribute, CanvasTexture, Vector3,
  PCFShadowMap, SRGBColorSpace, BackSide, TubeGeometry, CatmullRomCurve3,
} from 'three';
import { sunVector, sunriseSunset, MONTHS, PANEL_TILT } from './solar.js';

const C = { concrete: 0xe6e9e9, wall: 0xdcdfe0, graphite: 0x15181c, panel: 0x0e2a47, steel: 0x8a9299, sun: 0xffc400, glass: 0x55626e };
const R = 11.5; // radius of the drawn sun path
const CENTRE = new Vector3(0, 1, 0);

function panelTexture() {
  const c = document.createElement('canvas');
  c.width = 96; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#0E2A47'; g.fillRect(0, 0, 96, 160);
  g.strokeStyle = '#2C4D72'; g.lineWidth = 1;
  for (let x = 1; x < 4; x += 1) { g.beginPath(); g.moveTo(x * 24, 0); g.lineTo(x * 24, 160); g.stroke(); }
  for (let y = 1; y < 8; y += 1) { g.beginPath(); g.moveTo(0, y * 20); g.lineTo(96, y * 20); g.stroke(); }
  g.strokeStyle = '#C9D0D4'; g.lineWidth = 5; g.strokeRect(0, 0, 96, 160);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function createScene(canvas, { lite = false } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lite ? 1.5 : 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, -100, 200);
  // Seen from the north, a little east of it. The sun stays in the southern
  // sky for most of the year, so from here it never passes between the viewer
  // and the roof, and it moves left to right like a clock face.
  const camDir = new Vector3(0.16, 1.12, -1.0).normalize();
  camera.position.copy(CENTRE).addScaledVector(camDir, 50);
  camera.lookAt(CENTRE);

  const hemi = new HemisphereLight(0xffffff, 0xc4cace, 1.5);
  scene.add(hemi);
  const sunLight = new DirectionalLight(0xffffff, 2);
  sunLight.castShadow = true;
  const sm = lite ? 1024 : 2048;
  sunLight.shadow.mapSize.set(sm, sm);
  const sc = sunLight.shadow.camera;
  sc.left = -17; sc.right = 17; sc.top = 17; sc.bottom = -17; sc.near = 1; sc.far = 90;
  sunLight.shadow.bias = -0.0006;
  sunLight.shadow.normalBias = 0.03;
  scene.add(sunLight, sunLight.target);
  sunLight.target.position.copy(CENTRE);

  const mat = {
    concrete: new MeshLambertMaterial({ color: C.concrete }),
    wall: new MeshLambertMaterial({ color: C.wall }),
    tank: new MeshLambertMaterial({ color: 0x23282e }),
    steel: new MeshLambertMaterial({ color: C.steel }),
    glass: new MeshLambertMaterial({ color: C.glass }),
    panel: new MeshLambertMaterial({ map: panelTexture() }),
    edge: new LineBasicMaterial({ color: C.graphite, transparent: true, opacity: 0.62 }),
  };
  const world = new Group();
  scene.add(world);

  function box(w, h, d, x, y, z, material, edges = true) {
    const geo = new BoxGeometry(w, h, d);
    const m = new Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    world.add(m);
    if (edges) {
      const l = new LineSegments(new EdgesGeometry(geo), mat.edge);
      l.position.copy(m.position);
      world.add(l);
    }
    return m;
  }

  // Building body and roof slab (roof surface is y = 0).
  box(16, 8.9, 10, 0, -4.55, 0, mat.wall); // top just under the slab, so the two never share a surface
  box(16.3, 0.25, 10.3, 0, -0.125, 0, mat.concrete);
  // Parapet
  const ph = 0.95, pt = 0.24;
  box(16.3, ph, pt, 0, ph / 2, 5.03, mat.concrete);
  box(16.3, ph, pt, 0, ph / 2, -5.03, mat.concrete);
  box(pt, ph, 10.3 - pt * 2, 8.03, ph / 2, 0, mat.concrete);
  box(pt, ph, 10.3 - pt * 2, -8.03, ph / 2, 0, mat.concrete);
  // Stair head, north-west corner
  box(3.2, 2.7, 3.3, -6.2, 1.35, -3.2, mat.concrete);
  box(3.7, 0.16, 3.8, -6.2, 2.78, -3.2, mat.concrete);
  box(0.06, 1.9, 0.9, -4.57, 0.95, -3.2, mat.glass, false);
  // Tank stand and two tanks, north-east
  box(4.4, 0.18, 2.3, 5.3, 1.5, -3.6, mat.concrete);
  [[3.3, -4.55], [7.3, -4.55], [3.3, -2.65], [7.3, -2.65]].forEach(([x, z]) => box(0.22, 1.42, 0.22, x, 0.71, z, mat.concrete, false));
  [4.25, 6.35].forEach((x) => {
    const body = new Mesh(new CylinderGeometry(0.88, 0.88, 1.5, lite ? 20 : 32), mat.tank);
    body.position.set(x, 2.34, -3.6); body.castShadow = true; body.receiveShadow = true;
    const rib = new Mesh(new CylinderGeometry(0.92, 0.92, 0.07, lite ? 20 : 32), mat.tank);
    rib.position.set(x, 2.1, -3.6);
    const rib2 = rib.clone(); rib2.position.y = 2.6;
    const lid = new Mesh(new CylinderGeometry(0.3, 0.34, 0.14, 16), mat.tank);
    lid.position.set(x, 3.16, -3.6); lid.castShadow = true;
    world.add(body, rib, rib2, lid);
  });
  // Windows on the two visible faces
  const winGeo = new BoxGeometry(1, 1, 1);
  const wins = [];
  for (let row = 0; row < 3; row += 1) {
    for (let i = 0; i < 6; i += 1) wins.push([-6.5 + i * 2.6, -1.9 - row * 2.7, -5.0, 1.3, 1.4, 0.06]);
    for (let i = 0; i < 4; i += 1) wins.push([8.0, -1.9 - row * 2.7, 3.6 - i * 2.4, 0.06, 1.4, 1.2]);
  }
  const winMesh = new InstancedMesh(winGeo, mat.glass, wins.length);
  const d = new Object3D();
  wins.forEach(([x, y, z, sx, sy, sz], i) => { d.position.set(x, y, z); d.scale.set(sx, sy, sz); d.rotation.set(0, 0, 0); d.updateMatrix(); winMesh.setMatrixAt(i, d.matrix); });
  world.add(winMesh);

  // Panel array: rows run east-west, tilted south.
  const tilt = (PANEL_TILT * Math.PI) / 180;
  const modW = 1.0, modL = 1.66, pitchX = 1.06;
  const slots = [];
  const rails = [];
  const dz = (modL / 2 - 0.25) * Math.cos(tilt);
  const backH = 0.25 + (modL - 0.5) * Math.sin(tilt);
  const addBlock = (x0, count, z) => {
    for (let i = 0; i < count; i += 1) {
      const x = x0 + i * pitchX;
      slots.push([x, z]);
      // Four pieces per panel: front rail, back rail, front post, back post.
      rails.push([x, 0.25, z + dz, pitchX, 0.06, 0.06], [x, backH, z - dz, pitchX, 0.06, 0.06],
        [x - pitchX / 2 + 0.04, 0.125, z + dz, 0.07, 0.25, 0.07], [x - pitchX / 2 + 0.04, backH / 2, z - dz, 0.07, backH, 0.07]);
    }
  };
  // Filled from the south parapet northwards, the way an array is laid out.
  [3.75, 1.8, -0.15].forEach((z) => { addBlock(-7.05, 6, z); addBlock(1.75, 6, z); });
  addBlock(-3.6, 6, -2.2);
  const panels = new InstancedMesh(new BoxGeometry(modW, 0.05, modL), mat.panel, slots.length);
  const cy = 0.3 + (modL / 2) * Math.sin(tilt);
  slots.forEach(([x, z], i) => { d.position.set(x, cy, z); d.scale.set(1, 1, 1); d.rotation.set(tilt, 0, 0); d.updateMatrix(); panels.setMatrixAt(i, d.matrix); });
  panels.castShadow = true; panels.receiveShadow = true;
  world.add(panels);
  const railMesh = new InstancedMesh(winGeo, mat.steel, rails.length);
  rails.forEach(([x, y, z, sx, sy, sz], i) => { d.position.set(x, y, z); d.scale.set(sx, sy, sz); d.rotation.set(0, 0, 0); d.updateMatrix(); railMesh.setMatrixAt(i, d.matrix); });
  railMesh.castShadow = true;
  world.add(railMesh);
  // share: part of the usable roof the estimate fills, 0 to 1.
  function setArray(share) {
    const n = Math.max(1, Math.min(slots.length, Math.round(share * slots.length)));
    panels.count = n;
    railMesh.count = n * 4;
    request();
  }

  // Ground: catches the building's shadow, nothing else is drawn.
  const ground = new Mesh(new PlaneGeometry(26, 21), new ShadowMaterial({ color: C.graphite, opacity: 0.2 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -9; ground.receiveShadow = true;
  scene.add(ground);
  const plot = new LineSegments(new EdgesGeometry(new PlaneGeometry(26, 21)), new LineBasicMaterial({ color: C.graphite, transparent: true, opacity: 0.3 }));
  plot.rotation.x = -Math.PI / 2; plot.position.y = -8.98;
  scene.add(plot);

  // Sun, its ray, and the day's path.
  const sun = new Group();
  sun.add(new Mesh(new SphereGeometry(0.62, 24, 16), new MeshBasicMaterial({ color: C.sun })));
  const ring = new Mesh(new SphereGeometry(0.69, 24, 16), new MeshBasicMaterial({ color: C.graphite, side: BackSide }));
  sun.add(ring);
  scene.add(sun);
  const rayGeo = new BufferGeometry();
  rayGeo.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 0, 1, 0], 3));
  const ray = new Line(rayGeo, new LineDashedMaterial({ color: C.graphite, dashSize: 0.3, gapSize: 0.3, transparent: true, opacity: 0.5 }));
  scene.add(ray);

  function arcPoints(day, n = 56) {
    const { rise, set } = sunriseSunset(day);
    const pts = [];
    for (let k = 0; k <= n; k += 1) {
      const v = sunVector(day, rise + ((set - rise) * k) / n);
      pts.push(new Vector3(CENTRE.x + v.x * R, CENTRE.y + Math.max(v.y, 0) * R, CENTRE.z + v.z * R));
    }
    return pts;
  }
  // Horizon ring at roof level: the sun paths rise from it and set into it.
  const ringPts = [];
  for (let k = 0; k <= 96; k += 1) { const t = (k / 96) * Math.PI * 2; ringPts.push(new Vector3(CENTRE.x + Math.sin(t) * R, CENTRE.y, CENTRE.z - Math.cos(t) * R)); }
  scene.add(new Line(new BufferGeometry().setFromPoints(ringPts), new LineBasicMaterial({ color: C.graphite, transparent: true, opacity: 0.28 })));
  const cardinal = { E: new Vector3(CENTRE.x + R + 0.9, CENTRE.y, CENTRE.z), S: new Vector3(CENTRE.x, CENTRE.y, CENTRE.z + R + 0.9), W: new Vector3(CENTRE.x - R - 0.9, CENTRE.y, CENTRE.z) };
  const cTick = [];
  Object.values(cardinal).forEach((p) => { const inner = p.clone().sub(CENTRE).setLength(R - 0.5).add(CENTRE); const outer = p.clone().sub(CENTRE).setLength(R + 0.3).add(CENTRE); cTick.push(inner.x, inner.y, inner.z, outer.x, outer.y, outer.z); });
  const tickGeoC = new BufferGeometry();
  tickGeoC.setAttribute('position', new Float32BufferAttribute(cTick, 3));
  scene.add(new LineSegments(tickGeoC, new LineBasicMaterial({ color: C.graphite })));

  const refMat = new LineDashedMaterial({ color: C.graphite, dashSize: 0.35, gapSize: 0.35, transparent: true, opacity: 0.4 });
  [172, 355].forEach((day) => {
    const l = new Line(new BufferGeometry().setFromPoints(arcPoints(day)), refMat);
    l.computeLineDistances();
    scene.add(l);
  });
  const arcMat = new MeshBasicMaterial({ color: C.graphite });
  let arc = null;
  const tickGeo = new BoxGeometry(0.22, 0.22, 0.22);
  const ticks = new InstancedMesh(tickGeo, arcMat, 16);
  scene.add(ticks);
  let arcMonth = -1;
  function buildArc(month) {
    const day = MONTHS[month].day;
    if (arc) { scene.remove(arc); arc.geometry.dispose(); }
    arc = new Mesh(new TubeGeometry(new CatmullRomCurve3(arcPoints(day, 40)), lite ? 48 : 80, 0.045, 6, false), arcMat);
    scene.add(arc);
    const { rise, set } = sunriseSunset(day);
    let n = 0;
    for (let h = Math.ceil(rise + 0.2); h <= set - 0.2 && n < 16; h += 1) {
      const v = sunVector(day, h);
      d.position.set(CENTRE.x + v.x * R, CENTRE.y + v.y * R, CENTRE.z + v.z * R);
      d.scale.set(1, 1, 1); d.rotation.set(0, 0, 0); d.updateMatrix();
      ticks.setMatrixAt(n, d.matrix);
      n += 1;
    }
    ticks.count = n;
    ticks.instanceMatrix.needsUpdate = true;
    arcMonth = month;
  }

  let queued = false;
  function render() {
    queued = false;
    if (document.hidden) return;
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
  }
  function request() { if (!queued) { queued = true; requestAnimationFrame(render); } }

  function update({ month, hour }) {
    if (month !== arcMonth) buildArc(month);
    const v = sunVector(MONTHS[month].day, hour);
    const up = v.alt > 0;
    sun.visible = up; ray.visible = up;
    sun.position.set(CENTRE.x + v.x * R, CENTRE.y + v.y * R, CENTRE.z + v.z * R);
    const p = rayGeo.attributes.position;
    p.setXYZ(0, sun.position.x, sun.position.y, sun.position.z);
    p.setXYZ(1, CENTRE.x, 0.4, CENTRE.z);
    p.needsUpdate = true;
    ray.computeLineDistances();
    const strength = Math.max(0, Math.min(1, v.alt / 14));
    sunLight.intensity = 2.3 * strength * (0.55 + 0.45 * MONTHS[month].clear);
    sunLight.position.set(CENTRE.x + v.x * 45, CENTRE.y + Math.max(v.y, 0.02) * 45, CENTRE.z + v.z * 45);
    hemi.intensity = up ? 1.5 + 0.5 * (1 - MONTHS[month].clear) : 1.1;
    request();
  }

  // Fit the frame to everything that can appear: the roof and every sun
  // position of the year, measured once in camera space.
  camera.updateMatrixWorld();
  const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const upv = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  const ext = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
  const tmp = new Vector3();
  const grow = (x, y, z, pad) => {
    tmp.set(x, y, z).sub(camera.position);
    const px = tmp.dot(right), py = tmp.dot(upv);
    ext.x0 = Math.min(ext.x0, px - pad); ext.x1 = Math.max(ext.x1, px + pad);
    ext.y0 = Math.min(ext.y0, py - pad); ext.y1 = Math.max(ext.y1, py + pad);
  };
  [-8.2, 8.2].forEach((x) => [-5.2, 5.2].forEach((z) => [-3.4, 3.4].forEach((y) => grow(x, y, z, 0.4))));
  Object.values(cardinal).forEach((p) => grow(p.x, p.y, p.z, 0.9));
  [172, 355, 80].forEach((day) => {
    const { rise, set } = sunriseSunset(day);
    for (let k = 0; k <= 24; k += 1) {
      const v = sunVector(day, rise + ((set - rise) * k) / 24);
      grow(CENTRE.x + v.x * R, CENTRE.y + Math.max(v.y, 0) * R, CENTRE.z + v.z * R, 1.3);
    }
  });
  const midX = (ext.x0 + ext.x1) / 2, midY = (ext.y0 + ext.y1) / 2;
  const needW = (ext.x1 - ext.x0) / 2, needH = (ext.y1 - ext.y0) / 2;

  function resize(w, h) {
    renderer.setSize(w, h, false);
    const aspect = w / h;
    const half = Math.max(needH, needW / aspect);
    camera.left = midX - half * aspect; camera.right = midX + half * aspect;
    camera.top = midY + half; camera.bottom = midY - half;
    camera.updateProjectionMatrix();
    request();
  }

  // Screen angle of north, for the compass overlay.
  const a = CENTRE.clone().project(camera);
  const b = CENTRE.clone().add(new Vector3(0, 0, -1)).project(camera);
  const northAngle = (Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI;

  // Where the E, S and W marks fall in the frame, 0 to 1 from the top left,
  // so the page can set real text there instead of blurry texture letters.
  function points() {
    camera.updateMatrixWorld();
    return Object.entries(cardinal).map(([key, p]) => { const q = p.clone().project(camera); return { key, x: (q.x + 1) / 2, y: (1 - q.y) / 2 }; });
  }

  return { update, resize, points, setArray, northAngle, dispose: () => renderer.dispose() };
}
