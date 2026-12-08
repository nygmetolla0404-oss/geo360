import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { fbm, ridged, noise2, clamp, smooth, lerp, mat, makeSky, waterMaterial, canvasTex, rng } from './util.js';
import * as M from './models.js';
import { createAnimal } from './creatures.js';
import { ICONS } from './icons.js';

export const BORDER = [[70.96,42.27],[70.39,42.08],[69.07,41.38],[68.63,40.67],[68.26,40.66],[67.99,41.14],[66.71,41.17],[66.51,41.99],[66.02,41.99],[66.1,43.0],[64.9,43.73],[63.19,43.65],[62.01,43.5],[61.06,44.41],[60.24,44.78],[58.69,45.5],[58.5,45.59],[55.93,45.0],[55.97,41.31],[55.46,41.26],[54.76,42.04],[54.08,42.32],[52.94,42.12],[52.5,41.78],[52.45,42.03],[52.69,42.44],[52.5,42.79],[51.34,43.13],[50.89,44.03],[50.34,44.28],[50.31,44.61],[51.28,44.51],[51.32,45.25],[52.17,45.41],[53.04,45.26],[53.22,46.23],[53.04,46.85],[52.04,46.8],[51.19,47.05],[50.03,46.61],[49.1,46.4],[48.59,46.56],[48.69,47.08],[48.06,47.74],[47.32,47.72],[46.47,48.39],[47.04,49.15],[46.75,49.36],[47.55,50.45],[48.58,49.87],[48.7,50.61],[50.77,51.69],[52.33,51.72],[54.53,51.03],[55.72,50.62],[56.78,51.04],[58.36,51.06],[59.64,50.55],[59.93,50.84],[61.34,50.8],[61.59,51.27],[59.97,51.96],[60.93,52.45],[60.74,52.72],[61.7,52.98],[60.98,53.66],[61.44,54.01],[65.18,54.35],[65.67,54.6],[68.17,54.97],[69.07,55.39],[70.87,55.17],[71.18,54.13],[72.22,54.38],[73.51,54.04],[73.43,53.49],[74.38,53.55],[76.89,54.49],[76.53,54.18],[77.8,53.4],[80.04,50.86],[80.57,51.39],[81.95,50.81],[83.38,51.07],[83.94,50.89],[84.42,50.31],[85.12,50.12],[85.54,49.69],[86.83,49.83],[87.36,49.21],[86.6,48.55],[85.77,48.46],[85.72,47.45],[85.16,47.0],[83.18,47.33],[82.46,45.54],[81.95,45.32],[79.97,44.92],[80.87,43.18],[80.18,42.92],[80.26,42.35],[79.64,42.5],[79.14,42.86],[77.66,42.96],[76.0,42.99],[75.64,42.88],[74.21,43.3],[73.65,43.09],[73.49,42.5],[71.84,42.85],[71.19,42.7],[70.96,42.27]];

const MAJOR = new Set(['astana', 'almaty', 'shymkent', 'turkistan', 'khantengri', 'altai', 'caspian', 'aral', 'balkhash', 'sharyn', 'burabay', 'baikonur', 'bozzhyra', 'korgalzhyn', 'kolsai', 'alakol', 'tengiz', 'ereymentau', 'betpakdala', 'ulytau']);
const SX = 4, SZ = 6, LON0 = 66.8, LAT0 = 48;
export const toXZ = (lon, lat) => [(lon - LON0) * SX, -(lat - LAT0) * SZ];
const toLL = (x, z) => [x / SX + LON0, -z / SZ + LAT0];

// lakes: polylines (capsules) or ellipses in lon/lat
const LAKES = [
  { n: 'Балқаш', path: [[73.45, 46.25], [74.3, 46.45], [75.2, 46.65], [76.2, 46.55], [77.2, 46.35], [78.3, 46.55], [79.1, 46.7]], r: 0.3 },
  { n: 'Арал', e: [60.95, 46.4, 0.95, 0.45] },
  { n: 'Алакөл', e: [81.65, 46.15, 0.45, 0.3] },
  { n: 'Сасықкөл', e: [80.9, 46.6, 0.22, 0.12] },
  { n: 'Зайсан', e: [84.0, 48.0, 0.75, 0.2] },
  { n: 'Теңіз', e: [69.0, 50.45, 0.42, 0.24] },
  { n: 'Қапшағай', path: [[77.15, 43.85], [77.6, 43.95], [78.1, 44.0]], r: 0.06 },
  { n: 'Бұқтырма', path: [[83.2, 49.6], [83.9, 49.3], [84.6, 49.15]], r: 0.06 },
  { n: 'Марқакөл', e: [85.8, 48.75, 0.17, 0.06] },
  { n: 'Шардара', e: [67.95, 41.3, 0.18, 0.1] },
  { n: 'Бурабай', e: [70.3, 53.08, 0.07, 0.05] },
  { n: 'Каспий шығанағы', e: [52.2, 45.85, 0.0, 0.0] }
];
const RIVERS = [
  [[85.6, 47.75], [84.6, 47.95], [83.6, 48.15], [83.0, 49.0], [82.6, 49.95], [81.4, 50.3], [80.25, 50.4], [78.9, 51.2], [77.7, 51.9], [76.95, 52.3], [76.3, 53.0], [75.6, 53.7], [75.2, 54.0]],
  [[52.35, 51.62], [51.6, 51.25], [51.37, 51.2], [51.4, 50.3], [51.6, 49.3], [51.75, 48.2], [51.92, 47.1], [51.95, 46.85]],
  [[68.0, 41.3], [68.15, 42.3], [67.6, 43.1], [66.6, 44.0], [65.5, 44.85], [64.2, 45.35], [63.0, 45.65], [62.0, 45.8], [61.45, 46.1]],
  [[80.2, 43.95], [79.1, 43.9], [78.1, 44.0], [77.15, 43.85], [76.6, 44.4], [75.7, 45.2], [75.0, 45.8], [74.6, 46.15]],
  [[73.3, 50.9], [72.3, 51.1], [71.43, 51.15], [70.0, 51.45], [68.6, 51.8], [67.6, 52.5], [68.2, 53.6], [69.1, 54.8], [69.6, 55.3]],
  [[62.4, 51.4], [63.2, 52.3], [63.6, 53.2], [64.4, 54.0], [65.0, 54.4]],
  [[79.2, 43.6], [79.05, 43.35], [78.9, 43.2]],
  [[73.7, 42.6], [73.4, 43.3], [72.6, 44.2], [71.6, 45.0], [70.7, 45.6]],
  [[72.4, 42.6], [71.4, 42.9], [70.6, 43.6], [70.2, 44.2]],
  [[56.8, 50.9], [55.6, 49.6], [54.7, 49.0], [53.6, 47.9], [53.3, 47.5]]
];

function pip(x, z, poly) {
  let ins = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) ins = !ins;
  }
  return ins;
}
function nearestOnPoly(x, z, poly) {
  let best = null, bd = 1e9;
  for (let i = 0; i < poly.length - 1; i++) {
    const [ax, az] = poly[i], [bx, bz] = poly[i + 1], dx = bx - ax, dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), px = ax + dx * t, pz = az + dz * t, d = (px - x) ** 2 + (pz - z) ** 2;
    if (d < bd) { bd = d; best = [px, pz]; }
  }
  return [best, Math.sqrt(bd)];
}
function segDist(lon, lat, path) {
  let bd = 1e9;
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, ay] = path[i], [bx, by] = path[i + 1], dx = (bx - ax) * 0.67, dy = by - ay;
    const px = (lon - ax) * 0.67, py = lat - ay, t = clamp((px * dx + py * dy) / (dx * dx + dy * dy), 0, 1);
    bd = Math.min(bd, Math.hypot(px - dx * t, py - dy * t));
  }
  return bd;
}
const G = (lon, lat, cx, cy, sx, sy) => Math.exp(-(((lon - cx) / sx) ** 2 + ((lat - cy) / sy) ** 2));
function lakeDepth(lon, lat) {
  let m = -9;
  for (const L of LAKES) {
    if (L.path) { const d = segDist(lon, lat, L.path); m = Math.max(m, 1 - d / L.r); }
    else if (L.e[2] > 0) { const d = Math.hypot((lon - L.e[0]) / L.e[2], (lat - L.e[1]) / L.e[3]) + noise2(lon * 6, lat * 6) * 0.12; m = Math.max(m, 1 - d); }
  }
  return m; // >0 inside
}
function riverDist(lon, lat) { let d = 9; for (const r of RIVERS) d = Math.min(d, segDist(lon, lat, r)); return d; }

export function heightLL(lon, lat) {
  let h = 0.55 + 0.35 * fbm(lon * 0.35, lat * 0.35, 4);
  const r = ridged(lon * 1.3, lat * 1.3, 5);
  // Tien Shan / Ile & Kungey Alatau
  const ts = Math.exp(-(((lat - 43.05) / 0.38) ** 2)) * smooth(73.6, 75.2, lon) * (1 - smooth(80.4, 81, lon));
  h += ts * (2.8 + 5.5 * r);
  h += G(lon, lat, 80.17, 42.25, 0.45, 0.3) * 8.5 * (0.6 + 0.6 * r);
  h += G(lon, lat, 78.6, 42.95, 1.2, 0.18) * 2.5 * r;
  h += G(lon, lat, 70.7, 42.35, 1.0, 0.35) * (2 + 4 * r);
  // Karatau ridge
  h += Math.exp(-((segDist(lon, lat, [[68.4, 44.7], [70.0, 43.6], [71.2, 42.95]]) / 0.22) ** 2)) * (1.4 + 2.2 * r);
  // Zhetysu Alatau, Tarbagatai, Saur, Altai
  h += G(lon, lat, 79.9, 45.05, 1.6, 0.45) * (2 + 5 * r);
  h += G(lon, lat, 82.6, 47.2, 1.7, 0.28) * (1.3 + 3 * r);
  h += G(lon, lat, 85.0, 47.35, 0.9, 0.22) * (1.5 + 2.5 * r);
  h += G(lon, lat, 85.9, 49.35, 1.6, 0.9) * (2.5 + 5.5 * r);
  h += G(lon, lat, 86.6, 49.8, 0.4, 0.25) * 4;
  h += G(lon, lat, 83.0, 50.0, 1.6, 0.7) * (0.8 + 2 * r);
  // Saryarka hills
  h += G(lon, lat, 74.0, 49.2, 4.5, 1.6) * (0.5 + 1.2 * r);
  h += G(lon, lat, 75.5, 49.4, 0.5, 0.3) * 1.6 * r + G(lon, lat, 70.3, 53.1, 0.6, 0.35) * 1.8 * (0.5 + r) + G(lon, lat, 67.0, 48.6, 0.7, 0.4) * 1.6 * r;
  h += G(lon, lat, 58.6, 48.6, 0.5, 1.2) * 1.1 * r;
  // Ustyurt plateau with chinks
  const ust = smooth(55.6, 55.9, lon) * (1 - smooth(58.5, 59.0, lon)) * smooth(42.2, 42.5, lat) * (1 - smooth(45.2, 45.5, lat));
  h = lerp(h, 1.5 + 0.15 * fbm(lon * 2, lat * 2), ust);
  h += G(lon, lat, 52.6, 44.25, 1.2, 0.22) * 1.2 * r;
  // Caspian lowland + Turan lowland
  h *= 1 - 0.75 * smooth(0, 1, G(lon, lat, 50.5, 47.0, 3.5, 1.6));
  h *= 1 - 0.45 * G(lon, lat, 62.5, 45.8, 3, 1.4);
  h -= G(lon, lat, 51.6, 43.45, 0.35, 0.22) * 0.7;
  // rivers & lakes
  const rd = riverDist(lon, lat); if (rd < 0.12) h -= (1 - rd / 0.12) * 0.35;
  const ld = lakeDepth(lon, lat); if (ld > -0.25) h = lerp(h, 0.08, smooth(-0.25, 0.08, ld));
  return Math.max(h, 0.05) * 1.55;
}
function biomeColor(lon, lat, h, out) {
  const n = fbm(lon * 1.7, lat * 1.7, 3), n2 = noise2(lon * 8, lat * 8);
  const C = (hex) => out.set(hex);
  const desert = new THREE.Color('#e2c387'), sand2 = new THREE.Color('#d7a96a'), steppe = new THREE.Color('#bcc46b'), green = new THREE.Color('#6aa548'),
    forest = new THREE.Color('#4f8f3c'), rock = new THREE.Color('#8b735e'), snow = new THREE.Color('#f6f9ff'), pale = new THREE.Color('#eadfc6'), salt = new THREE.Color('#efe8da'), red = new THREE.Color('#c0663a');
  // latitudinal zones
  const north = smooth(49.5, 52.5, lat + n * 1.2), south = 1 - smooth(44.5, 47.5, lat + n * 1.4);
  const c = steppe.clone().lerp(green, north).lerp(desert, south * 0.9);
  if (lon < 56.5) c.lerp(desert, 0.55 * (1 - north));
  c.lerp(sand2, smooth(0.1, 0.5, n2) * south * 0.4);
  // Ustyurt / Mangystau pale limestone
  c.lerp(pale, G(lon, lat, 55.5, 43.8, 3, 1.2) * 0.75);
  c.lerp(salt, G(lon, lat, 60.0, 45.6, 1.4, 0.6) * 0.7 + G(lon, lat, 51.6, 43.45, 0.3, 0.2) * 0.8);
  c.lerp(red, G(lon, lat, 79.1, 43.4, 0.35, 0.15) * 0.8);
  // foothills green belt in south-east
  const foot = smooth(1.8, 3.2, h) * (1 - smooth(4.5, 6, h)) * smooth(68, 70, lon);
  c.lerp(forest, foot * 0.75);
  c.lerp(rock, smooth(4.2, 6.2, h));
  const snowLine = lon > 82 ? 5.0 : 6.4;
  c.lerp(snow, smooth(snowLine, snowLine + 1.2, h + n2 * 0.6));
  // river valleys greener
  const rd = riverDist(lon, lat); c.lerp(forest, (1 - smooth(0.05, 0.3, rd)) * 0.55);
  out.copy(c);
}

export class MapWorld {
  constructor(renderer, data, images, onPick) {
    this.renderer = renderer; this.data = data; this.onPick = onPick;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.5, 9000);
    this.camera.position.set(0, 92, 112);
    this.labels = new CSS2DRenderer(); this.labels.domElement.className = 'labels';
    this.labels.setSize(innerWidth, innerHeight);
    document.getElementById('stage').appendChild(this.labels.domElement);
    this.controls = new OrbitControls(this.camera, this.labels.domElement);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.07, maxPolarAngle: 1.3, minDistance: 18, maxDistance: 300, screenSpacePanning: false, zoomSpeed: 0.9, panSpeed: 0.8 });
    this.controls.target.set(0, 0, 4);
    this.anim = []; this.markers = {}; this.tween = null; this.t = 0;
    this.build();
  }
  build() {
    const s = this.scene;
    s.background = new THREE.Color('#5aa8f0');
    s.fog = new THREE.Fog('#a8d4ff', 380, 1100);
    s.add(makeSky('#1856c9', '#79bdfc', '#d8efff', new THREE.Vector3(-0.3, 0.5, 0.4), 3500));
    s.add(new THREE.HemisphereLight('#d6ecff', '#6a5a3a', 1.1));
    const sun = new THREE.DirectionalLight('#fff1d6', 2.6); sun.position.set(-120, 90, 60); sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 70, bottom: -70, near: 10, far: 400 });
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05; s.add(sun);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene(); envScene.add(makeSky('#2a6fd6', '#a8d8ff', '#e8f6ff', new THREE.Vector3(0.3, 0.6, 0.2), 50));
    s.environment = pmrem.fromScene(envScene, 0.02).texture;

    this.buildTerrain();
    this.buildWater();
    this.buildClouds();
    this.buildVegetation();
    this.buildLandmarks();
    this.buildMarkers();
  }
  buildTerrain() {
    const poly = BORDER.map(([lo, la]) => toXZ(lo, la));
    this.poly = poly;
    const step = 0.42, x0 = -86, x1 = 86, z0 = -46, z1 = 46;
    const nx = Math.ceil((x1 - x0) / step) + 1, nz = Math.ceil((z1 - z0) / step) + 1;
    const inside = new Uint8Array(nx * nz), pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * step, z = z0 + j * step; inside[j * nx + i] = pip(x, z, poly) ? 1 : 0; }
    const near = new Uint8Array(nx * nz);
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const k = j * nx + i; if (inside[k]) continue;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (inside[(j + dj) * nx + i + di]) near[k] = 1;
    }
    const tmp = new THREE.Color();
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i; let x = x0 + i * step, z = z0 + j * step;
      if (!inside[k] && near[k]) { [[x, z]] = nearestOnPoly(x, z, poly); }
      const [lon, lat] = toLL(x, z), h = heightLL(lon, lat);
      pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
      biomeColor(lon, lat, h, tmp);
      const ld = lakeDepth(lon, lat); if (ld > 0) tmp.lerp(new THREE.Color('#c9b98e'), 0.5);
      col[k * 3] = tmp.r; col[k * 3 + 1] = tmp.g; col[k * 3 + 2] = tmp.b;
    }
    const idx = [];
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      const ok = k => inside[k] || near[k];
      const cnt = inside[a] + inside[b] + inside[c] + inside[d];
      if (cnt === 0) continue;
      if (ok(a) && ok(c) && ok(b)) idx.push(a, c, b);
      if (ok(b) && ok(c) && ok(d)) idx.push(b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: false }));
    terrain.receiveShadow = true; terrain.castShadow = true; terrain.name = 'terrain';
    this.scene.add(terrain); this.terrain = terrain;

    // cliff walls with rock strata
    const ring = [];
    for (let i = 0; i < poly.length - 1; i++) {
      const [ax, az] = poly[i], [bx, bz] = poly[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 0.6));
      for (let k = 0; k < n; k++) ring.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]);
    }
    ring.push(ring[0]);
    const H = 9, rows = 10, wp = [], wc = [], wi = [];
    const strata = ['#c99a62', '#a8743f', '#d7b07a', '#8f5e33', '#c48d55', '#7a4f2c', '#b9844c', '#6a4426', '#5b3a22', '#4a2f1c'].map(c => new THREE.Color(c));
    ring.forEach(([x, z], i) => {
      const [lon, lat] = toLL(x, z), top = heightLL(lon, lat);
      for (let r = 0; r <= rows; r++) {
        const t = r / rows, y = lerp(top, -H, Math.pow(t, 0.8));
        const nn = noise2(i * 0.25, r * 0.7) * 0.6 * Math.sin(t * Math.PI), cx = x, cz = z;
        // push outward slightly with noise (normal approx from center)
        const len = Math.hypot(cx, cz) || 1, out = nn + t * -1.5;
        wp.push(cx + (cx / len) * out, y, cz + (cz / len) * out);
        const sc = strata[Math.min(9, Math.floor(clamp((top - y) / 1.1 + noise2(i * 0.1, 3) * 1.5, 0, 9)))];
        const sh = 0.85 + 0.15 * noise2(i * 0.6, r);
        wc.push(sc.r * sh, sc.g * sh, sc.b * sh);
      }
    });
    for (let i = 0; i < ring.length - 1; i++) for (let r = 0; r < rows; r++) {
      const a = i * (rows + 1) + r, b = a + 1, c = a + rows + 1, d = c + 1;
      wi.push(a, b, c, b, d, c);
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setAttribute('color', new THREE.Float32BufferAttribute(wc, 3));
    wg.setIndex(wi); wg.computeVertexNormals();
    const wall = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, flatShading: true }));
    wall.castShadow = true; this.scene.add(wall);
    // underside cap
    const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
    const cap = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat('#4a2f1c')); cap.rotation.x = -Math.PI / 2; cap.position.y = -H + 0.1; this.scene.add(cap);
  }
  buildWater() {
    // ocean around the floating island (incl. Caspian on the west)
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400, 1, 1), waterMaterial('#2c8fe6', '#0c3f9c', 0.96));
    sea.rotation.x = -Math.PI / 2; sea.position.y = -3.2; this.scene.add(sea); this.anim.push(dt => sea.material.uniforms.t.value += dt);
    this.seaMat = sea.material;
    // lakes: water planes clipped by shape
    const lm = waterMaterial('#3aa6f0', '#145fbf', 0.92);
    this.anim.push(dt => lm.uniforms.t.value += dt);
    for (const L of LAKES) {
      let pts = [];
      if (L.path) {
        const P = L.path.map(([a, b]) => toXZ(a, b)), r = L.r * SZ * 1.05, left = [], right = [];
        for (let i = 0; i < P.length; i++) {
          const p = P[i], q = P[Math.min(P.length - 1, i + 1)], o = P[Math.max(0, i - 1)], dx = q[0] - o[0], dz = q[1] - o[1], l = Math.hypot(dx, dz) || 1;
          left.push([p[0] - dz / l * r, p[1] + dx / l * r]); right.push([p[0] + dz / l * r, p[1] - dx / l * r]);
        }
        const cap = (p, d, sgn) => { const a = []; for (let k = 1; k < 8; k++) { const ang = Math.atan2(d[1], d[0]) + sgn * (Math.PI / 2 - k * Math.PI / 8); a.push([p[0] + Math.cos(ang) * r, p[1] + Math.sin(ang) * r]); } return a; };
        const e = P[P.length - 1], e2 = P[P.length - 2], s0 = P[0], s1 = P[1];
        pts = [...left, ...cap(e, [e[0] - e2[0], e[1] - e2[1]], 1).reverse(), ...right.reverse(), ...cap(s0, [s0[0] - s1[0], s0[1] - s1[1]], 1).reverse()];
      } else {
        if (!L.e[2]) continue;
        for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2; pts.push(toXZ(L.e[0] + Math.cos(a) * L.e[2] * 0.95, L.e[1] + Math.sin(a) * L.e[3] * 0.95)); }
      }
      const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
      const w = new THREE.Mesh(new THREE.ShapeGeometry(sh), lm); w.rotation.x = -Math.PI / 2; w.position.y = 0.3; this.scene.add(w);
    }
    // rivers as ribbons
    const rm = new THREE.MeshStandardMaterial({ color: '#3fb2ff', emissive: '#0b5fb0', emissiveIntensity: 0.35, roughness: 0.15, metalness: 0.3 });
    for (const R of RIVERS) {
      const P = [];
      for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < 6; k++) { const t = k / 6, lo = lerp(R[i][0], R[i + 1][0], t), la = lerp(R[i][1], R[i + 1][1], t); const [x, z] = toXZ(lo, la); P.push(new THREE.Vector3(x, heightLL(lo, la) + 0.06, z)); }
      const last = R[R.length - 1], [x, z] = toXZ(last[0], last[1]); P.push(new THREE.Vector3(x, heightLL(last[0], last[1]) + 0.06, z));
      const curve = new THREE.CatmullRomCurve3(P); const tg = new THREE.TubeGeometry(curve, P.length * 3, 0.22, 4, false); tg.scale(1, 0.25, 1);
      const m = new THREE.Mesh(tg, rm); m.position.y = 0.05; this.scene.add(m);
    }
  }
  buildClouds() {
    const tex = canvasTex(128, 128, (c, w, h) => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    const m = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.85, fog: true });
    const r = rng(5), clouds = new THREE.Group();
    for (let i = 0; i < 90; i++) {
      const a = r() * Math.PI * 2, d = 105 + r() * 140, cx = Math.cos(a) * d * 1.15, cz = Math.sin(a) * d * 0.7;
      for (let k = 0; k < 4; k++) { const sp = new THREE.Sprite(m); const s = 18 + r() * 26; sp.scale.set(s, s * 0.6, 1); sp.position.set(cx + (r() - 0.5) * 20, -4 + r() * 6, cz + (r() - 0.5) * 12); clouds.add(sp); }
    }
    // a few high clouds drifting over the map
    const hm = m.clone(); hm.opacity = 0.35;
    for (let i = 0; i < 14; i++) { const sp = new THREE.Sprite(hm); const s = 20 + r() * 20; sp.scale.set(s, s * 0.5, 1); sp.position.set((r() - 0.5) * 160, 28 + r() * 10, (r() - 0.5) * 80); sp.userData.v = 1 + r() * 2; clouds.add(sp); }
    this.scene.add(clouds);
    this.anim.push(dt => clouds.children.forEach(c => { if (c.userData.v) { c.position.x += c.userData.v * dt; if (c.position.x > 100) c.position.x = -100; } }));
  }
  scatter(geoFn, count, density, scale, seed) {
    const geo = geoFn(), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    const inst = new THREE.InstancedMesh(geo, m, count); inst.castShadow = true;
    const r = rng(seed), d = new THREE.Object3D(); let n = 0, tries = 0;
    while (n < count && tries < count * 60) {
      tries++;
      const lon = 46.5 + r() * 41, lat = 40.6 + r() * 15, [x, z] = toXZ(lon, lat);
      if (!pip(x, z, this.poly)) continue;
      const h = heightLL(lon, lat); if (lakeDepth(lon, lat) > -0.05) continue;
      if (r() > density(lon, lat, h)) continue;
      d.position.set(x, h - 0.05, z); d.rotation.y = r() * 6.28; d.scale.setScalar(scale * (0.7 + r() * 0.6)); d.updateMatrix(); inst.setMatrixAt(n++, d.matrix);
    }
    inst.count = n; this.scene.add(inst);
  }
  buildVegetation() {
    // conifers: mountain forest belts (Tien Shan, Altai, Zhetysu) & northern pine forests
    this.scatter(M.geoSpruce, 2600, (lo, la, h) => {
      const belt = smooth(2.0, 3.0, h) * (1 - smooth(5.2, 6.2, h)) * smooth(68.5, 70, lo);
      return belt * 0.9 + G(lo, la, 70.3, 53.05, 0.7, 0.4) * 0.8 + G(lo, la, 75.5, 49.4, 0.5, 0.3) * 0.8;
    }, 0.3, 11);
    this.scatter(M.geoPine, 900, (lo, la, h) => G(lo, la, 79.5, 50.8, 2.2, 0.35) * 0.9 + G(lo, la, 64.4, 51.5, 0.7, 0.35) * 0.9 + G(lo, la, 70.3, 53.0, 0.8, 0.5) * 0.7 + smooth(52.5, 54.5, la) * 0.12, 0.26, 12);
    this.scatter(M.geoBirch, 1100, (lo, la, h) => smooth(51.8, 54, la) * 0.35 * (lo > 61 ? 1 : 0.3), 0.27, 13);
    this.scatter(() => M.geoDeciduous('#5c9a3a'), 700, (lo, la, h) => (1 - smooth(0.04, 0.2, riverDist(lo, la))) * 0.5 + smooth(1.2, 2.2, h) * (1 - smooth(3, 4, h)) * smooth(74, 76, lo) * (1 - smooth(44, 45, la)) * 0.6, 0.27, 14);
    this.scatter(M.geoSaxaul, 700, (lo, la, h) => (1 - smooth(44.5, 46.5, la)) * 0.25 * (lo > 57 ? 1 : 0.4), 0.35, 15);
  }
  place(obj, lon, lat, s = 1, rot = 0, dy = 0) {
    const [x, z] = toXZ(lon, lat); obj.position.set(x, heightLL(lon, lat) + dy, z); obj.scale.setScalar(s); obj.rotation.y = rot; this.scene.add(obj); return obj;
  }
  async buildLandmarks() {
    const P = Object.fromEntries(this.data.points.map(p => [p.id, p]));
    const at = (id, dl = 0, dt = 0) => [P[id].lon + dl, P[id].lat + dt];
    // Astana skyline
    const tex = M.windowsTex(false), r = rng(21);
    const city = (lon, lat, n, hmax, spread) => { for (let i = 0; i < n; i++) { const b = M.skyscraper(hmax * (0.35 + r() * 0.65), 0.55 + r() * 0.4, 0.55 + r() * 0.4, Math.floor(r() * 3), tex); this.place(b, lon + (r() - 0.5) * spread * 1.5, lat + (r() - 0.5) * spread, 1, r() * 3); } };
    city(...at('astana', 0.15, 0.06), 16, 3.2, 0.35);
    city(...at('almaty', 0, 0.05), 18, 2.6, 0.35);
    city(...at('shymkent'), 9, 1.8, 0.28);
    city(...at('aktau'), 6, 1.3, 0.2);
    this.place(M.bayterek(), ...at('astana', -0.12, -0.02), 0.07);
    this.place(M.nurAlem(), ...at('astana', 0.1, -0.15), 0.045);
    this.place(M.khanShatyr(), ...at('astana', -0.32, 0.06), 0.025);
    this.place(M.yasawi(), ...at('turkistan'), 0.1, 0.4);
    this.place(M.smallMausoleum(), ...at('ulytau', 0.2, -0.05), 0.12);
    for (let i = 0; i < 4; i++) this.place(M.yurt(), ...at('ulytau', -0.2 + i * 0.12, 0.12), 0.25, i);
    for (let i = 0; i < 3; i++) this.place(M.yurt(), ...at('turkistan', 0.5 + i * 0.1, 0.25), 0.25, i);
    this.place(M.smallMausoleum('#d7b47a'), ...at('otyrar'), 0.1);
    this.place(M.rocket(), ...at('baikonur'), 0.1);
    this.place(M.launchPad(), ...at('baikonur'), 0.07);
    // oil & gas
    for (let i = 0; i < 5; i++) { const pj = this.place(M.pumpjack(), ...at('tengiz', (i % 3) * 0.25 - 0.25, Math.floor(i / 3) * 0.2), 0.12, i); this.anim.push((dt, t) => pj.userData.beam.rotation.z = Math.sin(t * 2 + i) * 0.25); }
    this.place(M.oilTank(), ...at('tengiz', 0.5, -0.1), 0.1); this.place(M.oilTank(), ...at('karachaganak', 0.2, 0), 0.1);
    for (let i = 0; i < 3; i++) { const pj = this.place(M.pumpjack(), ...at('karachaganak', -0.2 * i, 0.12), 0.12, i); this.anim.push((dt, t) => pj.userData.beam.rotation.z = Math.sin(t * 2 + i * 2) * 0.25); }
    const off = M.offshorePlatform(); const [kx, kz] = toXZ(...at('kashagan')); off.position.set(kx, -3.2, kz); off.scale.setScalar(0.06); this.scene.add(off);
    // mines
    for (const id of ['ekibastuz', 'karaganda', 'zhezkazgan', 'sokolov', 'chrome', 'gold']) {
      const pit = M.openPit(40, 6, id === 'zhezkazgan' ? '#7b5a3a' : id === 'chrome' ? '#4c4a4a' : id === 'gold' ? '#8a7350' : '#3c3530'); this.place(pit, ...at(id), 0.04, 0, 0.05);
    }
    this.place(M.chimney(200), ...at('ekibastuz', 0.25, 0.08), 0.03);
    this.place(M.powerPlant(), ...at('ekibastuz', 0.3, 0.12), 0.025);
    this.place(M.dataCenter(), ...at('miningfarm'), 0.04, 0.5);
    // green energy
    for (const [id, n] of [['ereymentau', 7], ['zhungar', 6]]) for (let i = 0; i < n; i++) {
      const wt = this.place(M.windTurbine(80), ...at(id, (i % 4) * 0.22 - 0.3, Math.floor(i / 4) * 0.2 - 0.1), 0.045, -0.5);
      const sp = 1.5 + (i % 3) * 0.3; this.anim.push(dt => wt.userData.rotor.rotation.z += dt * sp);
    }
    this.place(M.solarField(6, 10, 7), ...at('burnoye'), 0.09);
    this.place(M.dam(120, 30), ...at('shulbi'), 0.03, 0.8);
    // sea & ships
    const y1 = M.yacht(); const [yx, yz] = toXZ(50.6, 44.9); y1.position.set(yx, -3.1, yz); y1.scale.setScalar(0.08); this.scene.add(y1);
    this.anim.push((dt, t) => { y1.position.x = yx + Math.sin(t * 0.08) * 8; y1.rotation.y = Math.cos(t * 0.08) > 0 ? 0 : Math.PI; });
    const lh = M.lighthouse(); this.place(lh, 51.25, 43.55, 0.08); this.anim.push(dt => lh.userData.beam.rotation.y += dt * 1.2);
    this.place(M.shipwreck(), 61.2, 45.95, 0.06, 0.6);
    // animals (exaggerated scale, like the poster)
    const A = id => this.data.fauna.find(f => f.id === id);
    const put = async (id, lon, lat, s, rot = 0, anim = true) => {
      const a = await createAnimal(A(id)); const o = this.place(a.obj, lon, lat, s, rot); if (anim) this.anim.push(dt => a.update(dt, false)); return { a, o };
    };
    try {
      const rock = new THREE.Mesh(M.geoRock(), mat('#9b8b78', { vc: true, flat: true })); this.place(rock, 79.0, 44.6, 1.6, 0, 0);
      await put('irbis', 79.0, 44.6, 1.7, 0.6).then(({ o }) => o.position.y += 0.9);
      for (let i = 0; i < 5; i++) put('saiga', 69.5 + i * 0.35, 46.1 + (i % 2) * 0.2, 1.3, -0.4);
      for (let i = 0; i < 6; i++) put('flamingo', 68.85 + (i % 3) * 0.15, 50.4 + Math.floor(i / 3) * 0.08, 0.7, 1.5);
      for (let i = 0; i < 3; i++) put('horse', 66.5 + i * 0.3, 48.9 + i * 0.07, 1.1, 1);
      put('camel', 66.8, 43.2, 1.1, 2); put('camel', 67.2, 43.1, 1.0, 2.3);
      put('maral', 85.2, 49.0, 1.4, 0.3);
      put('argali', 70.9, 42.75, 1.3, 1.2);
      put('kulan', 78.3, 44.25, 1.0, 2);
      // circling eagle
      const eg = await createAnimal(A('eagle')); const e = eg.obj; e.scale.setScalar(3); this.scene.add(e);
      this.anim.push((dt, t) => { eg.update(dt, true, true); const a = t * 0.25; const [cx, cz] = toXZ(74, 49.3); e.position.set(cx + Math.cos(a) * 14, 14, cz + Math.sin(a) * 9); e.rotation.y = -a; e.rotation.z = 0.3; });
      const seal = await createAnimal(A('seal')); this.place(seal.obj, 51.1, 45.6, 2.2, 1, -3.2 - 0.3); seal.obj.position.y = -3.0;
    } catch (e) { console.warn('animals', e); }
  }
  buildMarkers() {
    const cats = this.data.categories;
    const beaconGeo = new THREE.CylinderGeometry(0.08, 0.08, 1, 6), ringGeo = new THREE.RingGeometry(0.55, 0.75, 32);
    for (const p of this.data.points) {
      const [x, z] = toXZ(p.lon, p.lat);
      let y = heightLL(p.lon, p.lat); if (p.id === 'caspian' || p.id === 'kashagan') y = -3;
      const c = cats[p.kind].color;
      const g = new THREE.Group(); g.position.set(x, y, z);
      const beam = new THREE.Mesh(beaconGeo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.55, depthWrite: false })); beam.scale.y = 3.2; beam.position.y = 1.6; g.add(beam);
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.15; g.add(ring);
      const el = document.createElement('button');
      el.className = 'pin' + (MAJOR.has(p.id) ? ' major' : ''); el.style.setProperty('--c', c); el.dataset.id = p.id; el.dataset.kind = p.kind;
      el.innerHTML = `<span class="pin-ic">${ICONS[cats[p.kind].icon]}</span><span class="pin-t">${p.name}</span>`;
      el.addEventListener('pointerdown', e => e.stopPropagation());
      el.addEventListener('click', e => { e.stopPropagation(); this.onPick(p.id); });
      const lab = new CSS2DObject(el); lab.position.y = 3.6; g.add(lab);
      this.scene.add(g);
      this.markers[p.id] = { g, ring, beam, el, p };
      const ph = Math.random() * 6;
      this.anim.push((dt, t) => { const s = 1 + ((t * 0.8 + ph) % 1.6) * 0.9; ring.scale.setScalar(s); ring.material.opacity = Math.max(0, 0.9 - (s - 1) * 0.9); });
    }
  }
  setFilter(kinds) {
    for (const m of Object.values(this.markers)) { const on = kinds.has(m.p.kind); m.g.visible = on; m.el.style.display = on ? '' : 'none'; }
  }
  highlight(id, on = true) { const m = this.markers[id]; if (m) m.el.classList.toggle('hot', on); }
  pointPos(id) { const m = this.markers[id]; return m.g.position.clone(); }
  flyTo(id, dist = 34, dur = 1.6) {
    const p = this.pointPos(id);
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    dir.y = Math.max(dir.y, 0.55); dir.normalize();
    this.tweenTo(p.clone().add(dir.multiplyScalar(dist)), p, dur);
  }
  tweenTo(pos, target, dur = 1.5, done) {
    this.tween = { p0: this.camera.position.clone(), t0: this.controls.target.clone(), p1: pos, t1: target, k: 0, dur, done };
  }
  overview() { this.tweenTo(new THREE.Vector3(0, 92, 112), new THREE.Vector3(0, 0, 6), 1.6); }
  enter() { this.labels.domElement.style.display = ''; this.controls.enabled = !this.vehMode; this.active = true; }
  exit() { this.labels.domElement.style.display = 'none'; this.controls.enabled = false; this.active = false; this.keys = {}; }
  // ---------------- drone / e-car on the national map ----------------
  initVehicles() {
    if (this.vDrone) return;
    this.keys = {}; this.joy = { x: 0, y: 0 }; this.lift = 0;
    this.vDrone = M.drone(); this.vDrone.scale.setScalar(0.32);
    this.vCar = M.eCar(); this.vCar.scale.setScalar(0.32);
    this.vDrone.traverse(o => { if (o.isSpotLight) o.intensity = 0; }); this.vCar.traverse(o => { if (o.isSpotLight) o.intensity = 0; });
    this.vDrone.visible = this.vCar.visible = false; this.scene.add(this.vDrone, this.vCar);
    const [x, z] = toXZ(71.2, 50.9);
    this.veh = { pos: new THREE.Vector3(x, heightLL(71.2, 50.9) + 6, z), yaw: Math.PI, vel: new THREE.Vector3(), near: null };
    addEventListener('keydown', e => { if (!this.active || !this.vehMode || e.target.closest?.('input,textarea')) return; this.keys[e.code] = true; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (e.code === 'Enter' && this.veh.near) this.onPick(this.veh.near); });
    addEventListener('keyup', e => { if (this.keys) this.keys[e.code] = false; });
  }
  setVehicleMode(kind) { // null | 'drone' | 'car'
    this.initVehicles();
    this.vehMode = kind;
    this.vDrone.visible = kind === 'drone'; this.vCar.visible = kind === 'car';
    this.controls.enabled = !kind && this.active;
    if (!kind) { for (const m of Object.values(this.markers)) m.el.classList.remove('dim');
      if (this.veh.near) this.highlight(this.veh.near, false); this.veh.near = null; this.onNear?.(null); this.tweenTo(this.camera.position.clone().add(new THREE.Vector3(0, 20, 25)), this.veh.pos.clone(), 1.2); return; }
    const v = this.veh, [lon, lat] = toLL(v.pos.x, v.pos.z);
    if (!this.landOK(v.pos.x, v.pos.z)) { const [x, z] = toXZ(71.2, 50.9); v.pos.x = x; v.pos.z = z; }
    if (kind === 'car') v.pos.y = this.groundAt(v.pos.x, v.pos.z) + 0.1; else v.pos.y = Math.max(v.pos.y, this.groundAt(v.pos.x, v.pos.z) + 5);
    this.tween = null; this.snapCam = true;
  }
  teleport(id) { // move the vehicle next to a place
    const m = this.markers[id]; if (!m || !this.veh) return;
    const p = m.g.position; let x = p.x, z = p.z + 3;
    if (this.vehMode === 'car') { for (let r = 0; r < 12 && !this.landOK(x, z); r += 0.5) for (let a = 0; a < 6.28 && !this.landOK(x, z); a += 0.5) { x = p.x + Math.cos(a) * r; z = p.z + Math.sin(a) * r; } }
    this.veh.pos.set(x, this.groundAt(x, z) + (this.vehMode === 'car' ? 0.1 : 5), z); this.veh.yaw = Math.PI; this.veh.vel.set(0, 0, 0);
  }
  groundAt(x, z) { const [lon, lat] = toLL(x, z); return heightLL(lon, lat); }
  landOK(x, z) { if (!pip(x, z, this.poly)) return false; const [lon, lat] = toLL(x, z); return lakeDepth(lon, lat) < 0; }
  updateVehicle(dt) {
    const v = this.veh, k = this.keys, isCar = this.vehMode === 'car', obj = isCar ? this.vCar : this.vDrone;
    const fwd = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + this.joy.y;
    const turn = (k.KeyA || k.ArrowLeft ? 1 : 0) - (k.KeyD || k.ArrowRight ? 1 : 0) - this.joy.x;
    const up = isCar ? 0 : (k.Space || k.KeyE ? 1 : 0) - (k.ShiftLeft || k.ShiftRight || k.KeyQ ? 1 : 0) + this.lift;
    const boost = k.KeyB ? 2 : 1;
    v.yaw += turn * dt * 1.7;
    const sp = (isCar ? 9 : 14) * boost * fwd;
    v.vel.x = lerp(v.vel.x, Math.sin(v.yaw) * sp, Math.min(1, dt * 3)); v.vel.z = lerp(v.vel.z, Math.cos(v.yaw) * sp, Math.min(1, dt * 3));
    const nx = v.pos.x + v.vel.x * dt, nz = v.pos.z + v.vel.z * dt;
    if (isCar) { if (this.landOK(nx, nz)) { v.pos.x = nx; v.pos.z = nz; } else v.vel.set(0, 0, 0); }
    else { v.pos.x = clamp(nx, -95, 95); v.pos.z = clamp(nz, -55, 55); }
    const g = this.groundAt(v.pos.x, v.pos.z);
    if (isCar) v.pos.y = lerp(v.pos.y, g + 0.08, Math.min(1, dt * 12));
    else { v.pos.y = clamp(v.pos.y + up * 10 * dt, Math.max(g, -3) + 1.2, 45); }
    obj.position.copy(v.pos);
    if (isCar) {
      const e = 0.6, hf = this.groundAt(v.pos.x + Math.sin(v.yaw) * e, v.pos.z + Math.cos(v.yaw) * e), hb = this.groundAt(v.pos.x - Math.sin(v.yaw) * e, v.pos.z - Math.cos(v.yaw) * e);
      obj.rotation.set(Math.atan2(hb - hf, 2 * e), v.yaw, 0, 'YXZ');
      for (const w of obj.userData.wheels) w.children[0].rotation.x += dt * fwd * 12;
    } else {
      obj.rotation.set(fwd * 0.18, v.yaw, -turn * 0.25, 'YXZ'); obj.position.y += Math.sin(this.t * 2) * 0.05;
      for (const p of obj.userData.props) p.rotation.y += dt * 40;
    }
    // chase camera
    const dist = isCar ? 9 : 13, hgt = isCar ? 4 : 7;
    const cp = v.pos.clone().add(new THREE.Vector3(-Math.sin(v.yaw) * dist, hgt, -Math.cos(v.yaw) * dist));
    cp.y = Math.max(cp.y, this.groundAt(cp.x, cp.z) + 1.5);
    if (this.snapCam) { this.camera.position.copy(cp); this.snapCam = false; } else this.camera.position.lerp(cp, Math.min(1, dt * 4));
    const look = v.pos.clone().add(new THREE.Vector3(Math.sin(v.yaw) * 6, 1, Math.cos(v.yaw) * 6));
    this.camera.lookAt(look); this.controls.target.copy(look);
    // nearest place
    let best = null, bd = 5;
    for (const m of Object.values(this.markers)) { if (!m.g.visible) continue; const d = Math.hypot(m.g.position.x - v.pos.x, m.g.position.z - v.pos.z); m.el.classList.toggle('dim', d > 28); if (d < bd) { bd = d; best = m.p.id; } }
    if (best !== v.near) { if (v.near) this.highlight(v.near, false); v.near = best; if (best) this.highlight(best, true); this.onNear?.(best); }
    this.onHud?.({ alt: (v.pos.y - g) * 300, speed: v.vel.length() * 25 });
  }
  resize(w, h) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.labels.setSize(w, h); }
  update(dt) {
    this.t += dt;
    for (const f of this.anim) f(dt, this.t);
    if (this.tween) {
      const tw = this.tween; tw.k = Math.min(1, tw.k + dt / tw.dur); const e = tw.k < 0.5 ? 4 * tw.k ** 3 : 1 - Math.pow(-2 * tw.k + 2, 3) / 2;
      this.camera.position.lerpVectors(tw.p0, tw.p1, e); this.controls.target.lerpVectors(tw.t0, tw.t1, e);
      if (tw.k >= 1) { this.tween = null; tw.done && tw.done(); }
    }
    if (this.vehMode) { this.updateVehicle(dt); document.body.classList.toggle('far', false); return; }
    this.controls.update();
    // keep target over the island
    this.controls.target.x = clamp(this.controls.target.x, -90, 90); this.controls.target.z = clamp(this.controls.target.z, -50, 50);
    // label density: hide small labels when far
    const d = this.camera.position.distanceTo(this.controls.target);
    document.body.classList.toggle('far', d > 120);
  }
  render() { this.renderer.render(this.scene, this.camera); this.labels.render(this.scene, this.camera); }
}
