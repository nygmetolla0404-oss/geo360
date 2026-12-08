import * as THREE from 'three';
import { mat, box, cyl, sph, canvasTex, rng, shadowAll } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const GOLD = () => mat('#f2c14e', { m: 1, r: 0.22, e: '#6b4a00', ei: 0.35 });
const WHITE = () => mat('#f4f6fa', { r: 0.5 });

// ===================== ASTANA =====================
export function bayterek() {
  const g = new THREE.Group();
  // podium
  g.add(cyl(14, 16, 2, mat('#d8dde6', { r: 0.6 }), 32, 0, 1, 0));
  g.add(cyl(9, 10, 3, mat('#c7ced9', { r: 0.6 }), 32, 0, 3.5, 0));
  // white lattice: branches rising and flaring into a cup
  const N = 14, wm = WHITE();
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, tw = 0.35;
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12, y = 5 + t * 80;
      const r = 1.8 + Math.pow(t, 4) * 9 + Math.sin(t * Math.PI) * 0.4;
      const aa = a + t * tw;
      pts.push(V(Math.cos(aa) * r, y, Math.sin(aa) * r));
    }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.55, 6), wm);
    tube.castShadow = true; g.add(tube);
  }
  // inner shaft (lifts)
  g.add(cyl(1.6, 1.8, 82, mat('#e8ecf3', { r: 0.4, m: 0.3 }), 16, 0, 46, 0));
  // cup rim
  const rim = new THREE.Mesh(new THREE.TorusGeometry(11, 0.6, 8, 48), wm); rim.rotation.x = Math.PI / 2; rim.position.y = 85; g.add(rim);
  // golden sphere
  const gs = sph(11, GOLD(), 0, 95, 0, 48, 32); g.add(gs);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(11.1, 32, 16, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.16), mat('#b9e6ff', { m: 0.9, r: 0.05, e: '#3b8fd1', ei: 0.4 }));
  glass.position.y = 95; g.add(glass);
  g.userData.top = 106;
  return g;
}

export function nurAlem() {
  const g = new THREE.Group();
  g.add(cyl(30, 34, 6, mat('#cfd6df'), 48, 0, 3, 0));
  const glass = new THREE.MeshStandardMaterial({ color: '#7cc6ff', metalness: 0.95, roughness: 0.08, envMapIntensity: 1.4, emissive: '#0a3c78', emissiveIntensity: 0.25 });
  const s = sph(40, glass, 0, 46, 0, 64, 40); g.add(s);
  const ribs = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.SphereGeometry(40.3, 24, 14), 1), new THREE.LineBasicMaterial({ color: '#e9f6ff', transparent: true, opacity: 0.75 }));
  ribs.position.y = 46; g.add(ribs);
  // glowing floors inside visible through glass
  for (let i = 0; i < 6; i++) {
    const y = 18 + i * 9, r = Math.sqrt(Math.max(0, 40 * 40 - (y - 46) ** 2)) - 1;
    const f = new THREE.Mesh(new THREE.TorusGeometry(r, 0.5, 6, 64), mat('#7ef7ff', { e: '#39e0ff', ei: 1.4 }));
    f.rotation.x = Math.PI / 2; f.position.y = y; g.add(f);
  }
  g.userData.top = 88;
  return g;
}

export function khanShatyr() {
  const g = new THREE.Group();
  const tent = new THREE.Mesh(new THREE.ConeGeometry(70, 130, 64, 1, true), new THREE.MeshStandardMaterial({ color: '#cfe8f5', metalness: 0.3, roughness: 0.25, transparent: true, opacity: 0.82, side: THREE.DoubleSide, emissive: '#5aa9d6', emissiveIntensity: 0.15 }));
  tent.scale.set(1, 1, 0.75); tent.position.y = 65; tent.rotation.z = 0.06; g.add(tent);
  const lines = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.ConeGeometry(70.3, 130, 28, 6, true), 1), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5 }));
  lines.scale.copy(tent.scale); lines.position.copy(tent.position); lines.rotation.copy(tent.rotation); g.add(lines);
  const mast = cyl(0.8, 1.2, 30, mat('#dfe5ee', { m: 0.6, r: 0.3 }), 8, -6, 140, 0); mast.rotation.z = 0.1; g.add(mast);
  g.userData.top = 150;
  return g;
}

export function akorda() {
  const g = new THREE.Group(), w = WHITE();
  g.add(box(80, 26, 40, w, 0, 13, 0));
  for (let i = -3; i <= 3; i++) g.add(cyl(1.4, 1.4, 22, w, 12, i * 9, 12, 21));
  g.add(box(86, 3, 46, mat('#e3e7ee'), 0, 27, 0));
  const drum = cyl(13, 13, 10, w, 32, 0, 33, 0); g.add(drum);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(14, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), mat('#2f78d6', { m: 0.6, r: 0.25 })); dome.position.y = 38; g.add(dome);
  g.add(cyl(0.4, 1.2, 22, GOLD(), 8, 0, 60, 0));
  g.add(sph(1.6, GOLD(), 0, 70, 0));
  return shadowAll(g);
}

// ===================== HERITAGE =====================
function girihTex(base = '#1c8fb0', line = '#f2e3b3') {
  return canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    c.strokeStyle = line; c.lineWidth = 3;
    for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 64) {
      c.beginPath();
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8, r = k % 2 ? 14 : 28; c.lineTo(x + 32 + Math.cos(a) * r, y + 32 + Math.sin(a) * r); }
      c.closePath(); c.stroke();
      c.fillStyle = '#0d5f80'; c.beginPath(); c.arc(x + 32, y + 32, 6, 0, 7); c.fill();
    }
  }, [2, 2]);
}
function brickTex(col = '#c79d63') {
  return canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = col; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(80,50,20,.35)'; c.lineWidth = 2;
    for (let y = 0; y < h; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke();
      for (let x = (y / 16) % 2 ? 0 : 16; x < w; x += 32) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 16); c.stroke(); } }
    // turquoise ornamental bands (bannai)
    c.fillStyle = 'rgba(30,140,170,.85)';
    for (let y = 40; y < h; y += 96) for (let x = 0; x < w; x += 24) c.fillRect(x, y, 12, 6);
  }, [6, 3]);
}
function ribbedDome(r, h, ribs, m) {
  const pts = [];
  for (let i = 0; i <= 24; i++) { const t = i / 24, a = t * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r * (1 - t * 0.05), Math.sin(a) * h + (t > 0.9 ? (t - 0.9) * h * 1.5 : 0))); }
  const geo = new THREE.LatheGeometry(pts, 96);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = p.getY(i), a = Math.atan2(z, x), k = 1 + 0.045 * Math.pow(Math.abs(Math.cos(a * ribs / 2)), 0.5) * (1 - y / (h * 1.1));
    p.setX(i, x * k); p.setZ(i, z * k);
  }
  geo.computeVertexNormals();
  const o = new THREE.Mesh(geo, m); o.castShadow = true; return o;
}
export function yasawi() {
  const g = new THREE.Group();
  const bm = new THREE.MeshStandardMaterial({ map: brickTex(), roughness: 0.9 });
  const tile = new THREE.MeshStandardMaterial({ map: girihTex(), roughness: 0.4, metalness: 0.1 });
  const turq = mat('#29a9c2', { r: 0.25, m: 0.15 });
  // main block
  g.add(box(46, 20, 62, bm, 0, 10, 0));
  // huge portal (peshtak) facing +z
  const portal = box(50, 38, 8, bm, 0, 19, 34); g.add(portal);
  const niche = box(20, 28, 6, mat('#3a2c1e'), 0, 14, 36); g.add(niche);
  const archTop = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 6.2, 24, 1, false, 0, Math.PI), mat('#3a2c1e')); archTop.rotation.z = Math.PI / 2; archTop.rotation.y = Math.PI / 2; archTop.position.set(0, 28, 36); g.add(archTop);
  g.add(box(22, 3, 0.6, tile, 0, 34, 38.2));
  // corner towers (guldasta)
  for (const sx of [-1, 1]) { const t = cyl(3.2, 3.6, 40, bm, 20, sx * 24, 20, 37); g.add(t); g.add(sph(3.4, turq, sx * 24, 41, 37)); }
  for (const [x, z] of [[-22, -30], [22, -30]]) { g.add(cyl(3, 3.4, 22, bm, 20, x, 11, z)); }
  // main dome + drum
  g.add(cyl(15, 15, 8, tile, 48, 0, 24, -4));
  const d1 = ribbedDome(16, 18, 32, turq); d1.position.set(0, 28, -4); g.add(d1);
  g.add(cyl(0.3, 0.6, 6, GOLD(), 8, 0, 49, -4));
  // second smaller dome
  g.add(cyl(9, 9, 5, tile, 32, 0, 22.5, -22));
  const d2 = ribbedDome(9.5, 10, 24, turq); d2.position.set(0, 25, -22); g.add(d2);
  // side small domes
  for (const sx of [-1, 1]) { const d = new THREE.Mesh(new THREE.SphereGeometry(5, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), bm); d.position.set(sx * 14, 20, 12); g.add(d); }
  g.userData.top = 52;
  return shadowAll(g);
}
export function smallMausoleum(color = '#c9a56e') {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ map: brickTex(color), roughness: 0.9 });
  g.add(box(12, 9, 12, m, 0, 4.5, 0));
  g.add(cyl(5.5, 6, 3, m, 24, 0, 10.5, 0));
  const d = new THREE.Mesh(new THREE.ConeGeometry(6, 8, 24), m); d.position.y = 16; g.add(d);
  g.add(box(5, 7, 1, mat('#3a2c1e'), 0, 3.5, 6.1));
  return shadowAll(g);
}
export function yurt(scale = 1) {
  const g = new THREE.Group();
  const felt = canvasTex(512, 128, (c, w, h) => {
    c.fillStyle = '#f3ede0'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#b5302a'; c.fillRect(0, 50, w, 26);
    c.strokeStyle = '#f2c14e'; c.lineWidth = 3;
    for (let x = 0; x < w; x += 32) { c.beginPath(); c.moveTo(x, 63); c.quadraticCurveTo(x + 8, 52, x + 16, 63); c.quadraticCurveTo(x + 24, 74, x + 32, 63); c.stroke(); }
    c.fillStyle = '#1e5aa8'; c.fillRect(0, 0, w, 6); c.fillRect(0, h - 6, w, 6);
  });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 2.6, 32, 1, true), new THREE.MeshStandardMaterial({ map: felt, roughness: 0.9, side: THREE.DoubleSide }));
  wall.position.y = 1.3; g.add(wall);
  const roof = new THREE.Mesh(new THREE.SphereGeometry(4.15, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.32), mat('#efe7d6', { r: 0.95 }));
  roof.scale.y = 0.9; roof.position.y = 0.45; g.add(roof);
  const sh = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.12, 6, 20), mat('#8a5a2b')); sh.rotation.x = Math.PI / 2; sh.position.y = 4.15; g.add(sh);
  g.add(box(1.4, 1.9, 0.2, mat('#b5302a'), 0, 0.95, 4));
  g.scale.setScalar(scale);
  return shadowAll(g);
}

// ===================== ENERGY / INDUSTRY =====================
export function windTurbine(h = 80) {
  const g = new THREE.Group(), w = mat('#f5f7fa', { r: 0.35 });
  g.add(cyl(h * 0.022, h * 0.04, h, w, 16, 0, h / 2, 0));
  const nac = box(h * 0.06, h * 0.05, h * 0.14, w, 0, h + 1, -h * 0.03); g.add(nac);
  const rotor = new THREE.Group(); rotor.position.set(0, h + 1, h * 0.05);
  rotor.add(sph(h * 0.03, w, 0, 0, 0));
  const bl = new THREE.Shape(); const L = h * 0.55;
  bl.moveTo(0, 0); bl.quadraticCurveTo(h * 0.045, L * 0.15, h * 0.03, L * 0.5); bl.lineTo(h * 0.008, L); bl.lineTo(-h * 0.005, L); bl.quadraticCurveTo(-h * 0.015, L * 0.3, 0, 0);
  const bg = new THREE.ExtrudeGeometry(bl, { depth: h * 0.006, bevelEnabled: false });
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(bg, w); b.rotation.z = i * Math.PI * 2 / 3; b.castShadow = true; rotor.add(b); }
  rotor.children.slice(1).forEach(b => b.add(new THREE.Mesh(new THREE.BoxGeometry(h * 0.02, h * 0.02, h * 0.007), mat('#e23b3b')).translateY(L - h * 0.01)));
  g.add(rotor); g.userData.rotor = rotor;
  return shadowAll(g);
}
export function solarField(rows = 8, cols = 14, sp = 7) {
  const tex = canvasTex(128, 64, (c, w, h) => {
    c.fillStyle = '#0d2a5c'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#7fa6d9'; c.lineWidth = 1;
    for (let x = 0; x <= w; x += 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y <= h; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(0, 0, w, h / 2);
  });
  const pm = new THREE.MeshStandardMaterial({ map: tex, metalness: 0.6, roughness: 0.18, emissive: '#06173a', emissiveIntensity: 0.4 });
  const panels = new THREE.InstancedMesh(new THREE.BoxGeometry(5.6, 0.12, 3), pm, rows * cols);
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.12, 1.8, 6), mat('#9aa3ad', { m: 0.7 }), rows * cols);
  const d = new THREE.Object3D(); let i = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = (c - cols / 2) * sp, z = (r - rows / 2) * sp * 0.75;
    d.position.set(x, 1.9, z); d.rotation.set(-0.5, 0, 0); d.updateMatrix(); panels.setMatrixAt(i, d.matrix);
    d.position.set(x, 0.9, z); d.rotation.set(0, 0, 0); d.updateMatrix(); posts.setMatrixAt(i, d.matrix); i++;
  }
  panels.castShadow = true; panels.receiveShadow = true;
  const g = new THREE.Group(); g.add(panels, posts); g.userData.panels = panels;
  return g;
}
export function pumpjack() {
  const g = new THREE.Group(), m = mat('#e8b923', { m: 0.4, r: 0.5 }), dk = mat('#333a44', { m: 0.6, r: 0.5 });
  g.add(box(10, 0.6, 3, dk, 0, 0.3, 0));
  const a1 = box(0.4, 6, 0.4, m, -0.5, 3.3, 1); a1.rotation.z = 0.12; g.add(a1);
  const a2 = box(0.4, 6, 0.4, m, -0.5, 3.3, -1); a2.rotation.z = 0.12; g.add(a2);
  const beam = new THREE.Group(); beam.position.set(-0.2, 6.3, 0);
  beam.add(box(9, 0.6, 0.6, m, 0, 0, 0));
  const head = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.8, 16, 1, false, -Math.PI / 2, Math.PI), m); head.rotation.x = Math.PI / 2; head.position.set(-4.5, -0.2, 0); beam.add(head);
  g.add(beam);
  const crank = box(2.4, 1.4, 1.6, dk, 3.6, 2.2, 0); g.add(crank);
  g.add(cyl(0.08, 0.08, 6, dk, 6, -6, 3.2, 0));
  g.userData.beam = beam;
  return shadowAll(g);
}
export function oilTank(r = 6, h = 8) {
  const g = new THREE.Group();
  g.add(cyl(r, r, h, mat('#e9edf2', { m: 0.4, r: 0.4 }), 32, 0, h / 2, 0));
  g.add(cyl(r * 1.01, r * 1.01, 0.6, mat('#2f6fc7'), 32, 0, h * 0.75, 0));
  const top = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 8, 0, Math.PI * 2, 0, 0.35), mat('#dfe4ea', { m: 0.4 })); top.position.y = h - r * Math.cos(0.35); g.add(top);
  return shadowAll(g);
}
export function flare(h = 30) {
  const g = new THREE.Group();
  g.add(cyl(0.6, 0.9, h, mat('#c9cfd6', { m: 0.6 }), 10, 0, h / 2, 0));
  const fl = new THREE.Mesh(new THREE.ConeGeometry(1.6, 6, 12), new THREE.MeshBasicMaterial({ color: '#ffb02e', transparent: true, opacity: 0.9 }));
  fl.position.y = h + 3; g.add(fl); g.userData.flame = fl;
  const light = new THREE.PointLight('#ff9a2e', 2, 60); light.position.y = h + 3; g.add(light);
  return g;
}
export function offshorePlatform() {
  const g = new THREE.Group(), y = mat('#f0b429', { m: 0.4, r: 0.5 }), gr = mat('#55606d', { m: 0.7, r: 0.4 });
  for (const [x, z] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) g.add(cyl(1.6, 2, 34, gr, 12, x, 2, z));
  g.add(box(40, 3, 40, gr, 0, 19, 0));
  g.add(box(18, 8, 14, y, -8, 24.5, -8));
  g.add(box(12, 6, 10, mat('#f4f6fa'), 10, 23.5, 10));
  // derrick
  const der = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 5, 34, 4, 6, true), new THREE.MeshStandardMaterial({ color: '#d63c2f', wireframe: true }));
  der.position.set(8, 37, -8); der.rotation.y = Math.PI / 4; g.add(der);
  const hp = cyl(7, 7, 0.6, mat('#2b8a3e'), 24, 12, 27, 12); g.add(hp);
  const f = flare(24); f.position.set(-20, 20, 18); f.rotation.z = -0.5; g.add(f); g.userData.flame = f.userData.flame;
  return shadowAll(g);
}
export function chimney(h = 200) {
  const g = new THREE.Group();
  const tex = canvasTex(16, 256, (c, w, hh) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#f5f5f5' : '#d8322b'; c.fillRect(0, i * hh / 16, w, hh / 16); } });
  g.add(cyl(h * 0.03, h * 0.07, h, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }), 24, 0, h / 2, 0));
  const lamp = sph(h * 0.012, mat('#ff3b3b', { e: '#ff0000', ei: 2 }), 0, h + 1, 0); g.add(lamp);
  return shadowAll(g);
}
export function powerPlant() {
  const g = new THREE.Group(), c = mat('#c3c8cf');
  g.add(box(60, 30, 30, c, 0, 15, 0));
  for (const x of [-50, -80]) {
    const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(16 - Math.sin(t * Math.PI) * 5 - t * 3, t * 45)); }
    const t = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), mat('#d9dde3', { ds: true })); t.position.set(x, 0, 10); g.add(t);
  }
  return shadowAll(g);
}
export function dataCenter() {
  const g = new THREE.Group();
  const shell = box(90, 18, 50, mat('#dfe5ec', { m: 0.5, r: 0.35 }), 0, 9, 0); g.add(shell);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(90.4, 6, 50.4), new THREE.MeshStandardMaterial({ color: '#8fd8ff', transparent: true, opacity: 0.35, metalness: 0.9, roughness: 0.05 }));
  glass.position.y = 15; g.add(glass);
  g.add(box(30, 3, 2, mat('#1b2433'), -20, 12, 25.2));
  // side LED strip
  g.add(box(90.6, 0.6, 50.6, mat('#36f7ff', { e: '#00e5ff', ei: 2.5 }), 0, 18.2, 0));
  // mining containers with fans
  const led = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#121a26'; c.fillRect(0, 0, w, h);
    for (let x = 6; x < w; x += 14) for (let y = 6; y < h; y += 10) { c.fillStyle = Math.random() > 0.5 ? '#76ff6a' : '#3de1ff'; c.fillRect(x, y, 6, 3); } });
  const ledM = new THREE.MeshStandardMaterial({ color: '#ffffff', map: led, emissive: '#ffffff', emissiveMap: led, emissiveIntensity: 1.4, roughness: 0.4 });
  const cont = new THREE.MeshStandardMaterial({ color: '#2a6fd6', metalness: 0.5, roughness: 0.4 });
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Group(); c.position.set(-50 + i * 20, 0, 50);
    c.add(box(12, 6, 26, cont, 0, 3, 0));
    const f = new THREE.Mesh(new THREE.PlaneGeometry(11, 5), ledM); f.position.set(0, 3, 13.05); c.add(f);
    for (let k = 0; k < 3; k++) { const fan = cyl(2, 2, 0.5, mat('#1d232c', { m: 0.6 }), 16, 0, 6.3, -8 + k * 8); c.add(fan); }
    g.add(c);
  }
  // cooling towers small
  for (let i = 0; i < 4; i++) g.add(cyl(4, 5, 10, mat('#b8c2cc', { m: 0.4 }), 16, 55, 5, -18 + i * 12));
  g.userData.ledTex = led;
  return shadowAll(g);
}
export function serverHall(rows = 6, perRow = 10) {
  // interior racks (GPU) — glowing
  const g = new THREE.Group();
  const tex = canvasTex(64, 256, (c, w, h) => {
    c.fillStyle = '#0d1117'; c.fillRect(0, 0, w, h);
    for (let y = 4; y < h; y += 12) { c.fillStyle = '#1c2533'; c.fillRect(4, y, w - 8, 9); c.fillStyle = '#76ff2e'; c.fillRect(8, y + 3, 10, 3); c.fillStyle = Math.random() > 0.4 ? '#3de1ff' : '#76ff2e'; c.fillRect(w - 16, y + 3, 4, 3); }
  });
  const rm = new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 1.2, roughness: 0.5, metalness: 0.5 });
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 4.4, 2.2), rm, rows * perRow * 2);
  const d = new THREE.Object3D(); let i = 0;
  for (let r = 0; r < rows; r++) for (let k = 0; k < perRow; k++) for (const s of [-1, 1]) {
    d.position.set(-perRow * 0.8 + k * 1.6, 2.2, r * 7 + s * 1.3); d.rotation.y = s > 0 ? 0 : Math.PI; d.updateMatrix(); inst.setMatrixAt(i++, d.matrix);
  }
  g.add(inst);
  return g;
}
export function openPit(r = 120, levels = 8, color = '#5b4a3c') {
  // terraced pit as lathe
  const pts = [];
  for (let i = 0; i <= levels; i++) {
    const rr = r * (1 - i / (levels + 1)), y = -i * 7;
    pts.push(new THREE.Vector2(rr, y)); pts.push(new THREE.Vector2(rr - r / (levels + 1) * 0.6, y));
  }
  pts.push(new THREE.Vector2(0, -levels * 7));
  pts.reverse();
  const geo = new THREE.LatheGeometry(pts, 64);
  const m = mat(color, { r: 1, ds: true, flat: true });
  const o = new THREE.Mesh(geo, m); o.receiveShadow = true;
  return o;
}
export function dumpTruck(color = '#f2b705') {
  const g = new THREE.Group(), y = mat(color, { m: 0.3 }), d = mat('#20242a');
  g.add(box(4, 2.5, 7, y, 0, 3, -0.5)); g.add(box(4.2, 2, 2.4, y, 0, 3.6, 3.8));
  g.add(box(3.6, 1.2, 1.6, mat('#8fd3ff', { m: 0.6, r: 0.1 }), 0, 4.2, 3.8));
  for (const [x, z] of [[-2, -2.5], [2, -2.5], [-2, 3], [2, 3]]) { const w = cyl(1.3, 1.3, 1, d, 16, x, 1.3, z); w.rotation.z = Math.PI / 2; g.add(w); }
  return shadowAll(g);
}
export function rocket() {
  const g = new THREE.Group(), w = mat('#eef1f4', { r: 0.4 }), gr = mat('#3d6b4a', { r: 0.6 }), o = mat('#d9822b');
  g.add(cyl(1.5, 1.5, 28, w, 24, 0, 22, 0));
  g.add(cyl(1.5, 1.4, 10, gr, 24, 0, 41, 0));
  const fair = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 1.9, 9, 24), w); fair.position.y = 51; g.add(fair);
  g.add(cyl(1.9, 1.5, 4, w, 24, 0, 45.5, 0));
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, b = new THREE.Group(); b.position.set(Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6);
    b.add(cyl(0.4, 1.4, 20, w, 16, 0, 16, 0)); b.add(cyl(1.4, 1.2, 4, o, 16, 0, 4, 0));
    b.add(cyl(1.2, 0.9, 2, mat('#333'), 12, 0, 1, 0)); g.add(b);
  }
  g.add(cyl(1.3, 1, 2, mat('#333'), 12, 0, 7, 0));
  // KZ flag stripe
  g.add(cyl(1.52, 1.52, 3, mat('#00afca'), 24, 0, 30, 0));
  return shadowAll(g);
}
export function launchPad() {
  const g = new THREE.Group(), c = mat('#8c939c', { r: 0.9 }), r = mat('#c0392b', { m: 0.4 });
  g.add(box(60, 4, 60, c, 0, 2, 0));
  g.add(box(14, 6, 50, mat('#5c636b'), 0, 0, -26));
  for (const s of [-1, 1]) {
    const tw = new THREE.Mesh(new THREE.BoxGeometry(3, 50, 3, 1, 10, 1), new THREE.MeshStandardMaterial({ color: '#c0392b', wireframe: true }));
    tw.position.set(s * 7, 29, 0); g.add(tw);
    const arm = box(5, 1, 1, r, s * 4.5, 44, 0); g.add(arm);
  }
  return shadowAll(g);
}

// ===================== CITY =====================
export function windowsTex(night = false) {
  return canvasTex(128, 256, (c, w, h) => {
    c.fillStyle = night ? '#0a1730' : '#5d8fc4'; c.fillRect(0, 0, w, h);
    for (let y = 4; y < h; y += 10) for (let x = 4; x < w; x += 10) {
      const lit = Math.random();
      c.fillStyle = night ? (lit > 0.45 ? '#ffd98a' : '#14264a') : (lit > 0.5 ? '#bfe3ff' : '#86b6e6');
      c.fillRect(x, y, 7, 7);
    }
  }, [1, 1]);
}
export function skyscraper(h, w, d, kind = 0, tex) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ map: tex, metalness: 0.65, roughness: 0.18, emissive: '#1a3354', emissiveIntensity: 0.25 });
  if (kind === 1) { const t = cyl(w * 0.5, w * 0.6, h, m, 24, 0, h / 2, 0); g.add(t); g.add(cyl(0.3, 0.3, h * 0.15, mat('#dfe5ee'), 6, 0, h * 1.07, 0)); }
  else if (kind === 2) { g.add(box(w, h * 0.6, d, m, 0, h * 0.3, 0)); g.add(box(w * 0.7, h * 0.3, d * 0.7, m, 0, h * 0.75, 0)); g.add(box(w * 0.4, h * 0.15, d * 0.4, m, 0, h * 0.97, 0)); }
  else { g.add(box(w, h, d, m, 0, h / 2, 0)); g.add(box(w * 1.04, 1, d * 1.04, mat('#dfe5ee'), 0, h, 0)); }
  return shadowAll(g);
}
export function tvTower(h = 120) {
  const g = new THREE.Group(), r = mat('#e74c3c', { m: 0.5 }), w = mat('#f4f6fa');
  const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 8, h, 3, 12, true), new THREE.MeshStandardMaterial({ color: '#e5e8ec', wireframe: true }));
  tw.position.y = h / 2; g.add(tw);
  g.add(cyl(4, 4, 6, r, 16, 0, h * 0.7, 0)); g.add(cyl(0.3, 0.3, 30, w, 6, 0, h + 15, 0));
  return g;
}
export function lighthouse() {
  const g = new THREE.Group();
  const tex = canvasTex(16, 128, (c, w, h) => { for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#d8322b' : '#ffffff'; c.fillRect(0, i * h / 6, w, h / 6); } });
  g.add(cyl(2.2, 3.4, 26, new THREE.MeshStandardMaterial({ map: tex }), 20, 0, 13, 0));
  g.add(cyl(2.6, 2.6, 3, mat('#ffe9a8', { e: '#ffd24a', ei: 2 }), 16, 0, 27.5, 0));
  const cap = new THREE.Mesh(new THREE.ConeGeometry(3, 3, 16), mat('#d8322b')); cap.position.y = 30.5; g.add(cap);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(6, 60, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#fff3c0', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
  beam.rotation.z = Math.PI / 2; beam.position.set(30, 27.5, 0); const piv = new THREE.Group(); piv.position.y = 0; piv.add(beam); g.add(piv); g.userData.beam = piv;
  return shadowAll(g);
}
export function yacht() {
  const g = new THREE.Group();
  const hs = new THREE.Shape(); hs.moveTo(-8, 0); hs.lineTo(7, 0); hs.quadraticCurveTo(10, 0.5, 11, 2.5); hs.lineTo(-8, 2.5); hs.lineTo(-8, 0);
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(hs, { depth: 5, bevelEnabled: true, bevelSize: 0.6, bevelThickness: 0.6 }), mat('#f7f9fb', { r: 0.3 }));
  hull.position.z = -2.5; g.add(hull);
  g.add(box(10, 2.2, 4, mat('#ffffff'), -1, 4, 0)); g.add(box(9, 1, 3.6, mat('#1a2b44', { m: 0.6, r: 0.1 }), -1, 4.4, 0));
  g.add(box(6, 1.6, 3.4, mat('#ffffff'), -2, 6, 0)); g.add(box(18, 0.3, 5.2, mat('#1e5aa8'), 1, 0.8, 0));
  return shadowAll(g);
}
export function shipwreck() {
  const g = new THREE.Group(), rust = mat('#7a3f1f', { r: 1, flat: true });
  const hs = new THREE.Shape(); hs.moveTo(-14, 0); hs.lineTo(12, 0); hs.quadraticCurveTo(16, 2, 17, 6); hs.lineTo(-14, 6); hs.lineTo(-14, 0);
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(hs, { depth: 7, bevelEnabled: false }), rust); hull.position.z = -3.5; g.add(hull);
  g.add(box(8, 5, 6, rust, -6, 8.5, 0)); g.add(cyl(0.8, 1, 6, rust, 8, -4, 13, 0));
  g.rotation.z = 0.12; g.rotation.x = 0.08;
  return shadowAll(g);
}
export function bridge(len = 160) {
  const g = new THREE.Group(), w = mat('#e6e9ee'), s = mat('#2c74c9', { m: 0.6 });
  g.add(box(len, 1.5, 12, mat('#8b9199'), 0, 8, 0));
  for (let x = -len / 2 + 10; x < len / 2; x += 30) g.add(cyl(1.4, 1.8, 10, w, 10, x, 3, 0));
  const arch = []; for (let i = 0; i <= 20; i++) { const t = i / 20; arch.push(V((t - 0.5) * len * 0.8, 8 + Math.sin(t * Math.PI) * 24, 0)); }
  for (const z of [-6, 6]) { const a = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arch), 40, 0.7, 8), s); a.position.z = z; g.add(a); }
  return shadowAll(g);
}
export function dam(w = 200, h = 40) {
  const g = new THREE.Group();
  const s = new THREE.Shape(); s.moveTo(-6, 0); s.lineTo(6, 0); s.lineTo(1.5, h); s.lineTo(-1.5, h); s.lineTo(-6, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); geo.rotateY(Math.PI / 2); geo.translate(-w / 2, 0, 0);
  g.add(new THREE.Mesh(geo, mat('#b9bec5', { r: 0.9 })));
  g.add(box(30, 14, 14, mat('#e3e7ec'), 0, 7, 12));
  for (let i = -2; i <= 2; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(6, h * 0.8), new THREE.MeshBasicMaterial({ color: '#dff4ff', transparent: true, opacity: 0.75 })); f.position.set(i * 12, h * 0.4, 7); f.rotation.x = -0.15; g.add(f); }
  return shadowAll(g);
}

// ===================== VEGETATION (instancing-friendly geometries) =====================
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
function colored(geo, color) {
  const c = new THREE.Color(color), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}
const ng = g => (g.index ? g.toNonIndexed() : g);
export function geoSpruce() {
  const parts = [colored(ng(new THREE.CylinderGeometry(0.25, 0.4, 3, 6).translate(0, 1.5, 0)), '#5a3b22')];
  for (let i = 0; i < 5; i++) parts.push(colored(ng(new THREE.ConeGeometry(2.6 - i * 0.45, 3.2, 8).translate(0, 2.6 + i * 1.7, 0)), i % 2 ? '#1f5a35' : '#24683c'));
  return mergeGeometries(parts);
}
export function geoPine() {
  const parts = [colored(ng(new THREE.CylinderGeometry(0.25, 0.45, 9, 6).translate(0, 4.5, 0)), '#9a5a32')];
  for (const [x, y, z, r] of [[0, 10, 0, 2.6], [1.4, 9, 0.6, 1.8], [-1.2, 9.4, -0.8, 1.9], [0.3, 11.6, 0.2, 1.7]]) parts.push(colored(ng(new THREE.IcosahedronGeometry(r, 0).scale(1, 0.6, 1).translate(x, y, z)), '#2e6b3a'));
  return mergeGeometries(parts);
}
export function geoBirch() {
  const parts = [colored(ng(new THREE.CylinderGeometry(0.2, 0.3, 7, 6).translate(0, 3.5, 0)), '#ecebe5')];
  for (const [x, y, z, r] of [[0, 7.5, 0, 2.2], [1, 6.5, 0.5, 1.6], [-0.9, 6.8, -0.6, 1.7], [0.2, 9, 0.1, 1.5]]) parts.push(colored(ng(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z)), '#79b347'));
  return mergeGeometries(parts);
}
export function geoDeciduous(color = '#4f8f36') {
  const parts = [colored(ng(new THREE.CylinderGeometry(0.3, 0.5, 4, 6).translate(0, 2, 0)), '#6b4a2b')];
  for (const [x, y, z, r] of [[0, 5, 0, 2.6], [1.5, 4.4, 0.8, 1.9], [-1.4, 4.6, -0.7, 2], [0.4, 6.4, -0.3, 1.8]]) parts.push(colored(ng(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z)), color));
  return mergeGeometries(parts);
}
export function geoApple() {
  const g = [geoDeciduous('#5c9a3a')];
  const r = rng(7);
  for (let i = 0; i < 14; i++) { const a = r() * 6.28, h = 3.5 + r() * 3; g.push(colored(ng(new THREE.SphereGeometry(0.28, 6, 4).translate(Math.cos(a) * 2.4, h, Math.sin(a) * 2.4)), '#d8282d')); }
  return mergeGeometries(g);
}
export function geoSaxaul() {
  const parts = [], r = rng(3);
  for (let i = 0; i < 6; i++) {
    const a = r() * 6.28, l = 2 + r() * 2;
    const c = new THREE.CylinderGeometry(0.06, 0.18, l, 5); c.translate(0, l / 2, 0); c.rotateZ(0.5 + r() * 0.5); c.rotateY(a);
    parts.push(colored(ng(c), '#8a7a5c'));
    parts.push(colored(ng(new THREE.IcosahedronGeometry(0.9 + r() * 0.5, 0).translate(Math.cos(a) * l * 0.6, l * 0.8, -Math.sin(a) * l * 0.6)), '#8a9a6a'));
  }
  return mergeGeometries(parts);
}
export function geoBush(color = '#6f8f3c') {
  const parts = [];
  for (const [x, y, z, r] of [[0, 0.6, 0, 0.9], [0.7, 0.5, 0.3, 0.6], [-0.6, 0.5, -0.2, 0.7]]) parts.push(colored(ng(new THREE.IcosahedronGeometry(r, 0).translate(x, y, z)), color));
  return mergeGeometries(parts);
}
export function geoGrass(color = '#c9c49a') {
  const parts = [];
  for (let i = 0; i < 7; i++) { const b = new THREE.ConeGeometry(0.06, 1.2 + (i % 3) * 0.3, 3); b.translate(0, 0.6, 0); b.rotateZ((i - 3) * 0.12); b.rotateY(i * 0.9); parts.push(colored(ng(b), color)); }
  return mergeGeometries(parts);
}
export function geoTulip(color = '#e8202a') {
  const parts = [colored(ng(new THREE.CylinderGeometry(0.03, 0.04, 0.6, 4).translate(0, 0.3, 0)), '#3f8a2e')];
  parts.push(colored(ng(new THREE.SphereGeometry(0.13, 6, 6, 0, Math.PI * 2, 0, Math.PI * 0.65).scale(1, 1.4, 1).translate(0, 0.62, 0)), color));
  parts.push(colored(ng(new THREE.ConeGeometry(0.08, 0.35, 3).translate(0.08, 0.2, 0).rotateZ(-0.3)), '#4d9a3a'));
  return mergeGeometries(parts);
}
export function geoReed() {
  const parts = [];
  for (let i = 0; i < 6; i++) { const b = new THREE.CylinderGeometry(0.03, 0.05, 3, 3); b.translate(0, 1.5, 0); b.rotateZ((i - 3) * 0.06); b.rotateY(i); parts.push(colored(ng(b), '#9a9a5a'));
    parts.push(colored(ng(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 4).translate(0, 3, 0).rotateZ((i - 3) * 0.06).rotateY(i)), '#5b4630')); }
  return mergeGeometries(parts);
}
export function geoRock() {
  const g = new THREE.DodecahedronGeometry(1, 1), p = g.attributes.position, r = rng(11);
  for (let i = 0; i < p.count; i++) { const k = 0.75 + r() * 0.45; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.7, p.getZ(i) * k); }
  g.computeVertexNormals();
  return colored(ng(g), '#ffffff');
}
export function geoTrunk() { return colored(ng(new THREE.CylinderGeometry(0.25, 0.35, 8, 6).translate(0, 4, 0)), '#cfc8b8'); }

// ===================== VEHICLES =====================
export function drone() {
  const g = new THREE.Group();
  const shell = mat('#f4f7fb', { r: 0.25, m: 0.3 }), dark = mat('#1d2430', { r: 0.4, m: 0.6 }), blue = mat('#3de1ff', { e: '#18c8ff', ei: 2.2 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), shell); body.scale.set(1.3, 0.45, 1.8); g.add(body);
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.75, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#1a6fd6', { m: 0.7, r: 0.2 })); top.position.y = 0.2; top.scale.set(1.1, 0.6, 1.5); g.add(top);
  const strip = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.05, 6, 48), blue); strip.rotation.x = Math.PI / 2; strip.scale.set(1.12, 1.55, 1); g.add(strip);
  const props = [];
  for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const arm = box(0.18, 0.12, 2.3, dark, x * 1.05, 0.05, z * 1.05); arm.rotation.y = Math.atan2(x, z); g.add(arm);
    const mx = x * 1.95, mz = z * 1.95;
    g.add(cyl(0.22, 0.26, 0.4, dark, 16, mx, 0.15, mz));
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.04, 6, 32), shell); guard.rotation.x = Math.PI / 2; guard.position.set(mx, 0.38, mz); g.add(guard);
    const p = new THREE.Group(); p.position.set(mx, 0.42, mz);
    for (let k = 0; k < 2; k++) { const b = box(1.7, 0.02, 0.16, mat('#2a3340', { r: 0.3 })); b.rotation.y = k * Math.PI / 2; p.add(b); }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.9, 24), new THREE.MeshBasicMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })); disc.rotation.x = -Math.PI / 2; p.add(disc);
    g.add(p); props.push(p);
    g.add(sph(0.07, mat(z > 0 ? '#43ff6a' : '#ff3b3b', { e: z > 0 ? '#22ff55' : '#ff2222', ei: 3 }), mx, 0, mz + z * 0.25, 8, 6));
  }
  // gimbal camera
  g.add(cyl(0.12, 0.12, 0.3, dark, 8, 0, -0.5, 1.2));
  const cam = sph(0.32, dark, 0, -0.75, 1.2); g.add(cam);
  g.add(sph(0.15, mat('#0e4c8a', { m: 1, r: 0.05, e: '#1a6fd6', ei: 0.6 }), 0, -0.75, 1.48, 12, 8));
  // legs
  for (const s of [-1, 1]) { const l = box(0.08, 0.6, 0.08, dark, s * 0.7, -0.6, 0); g.add(l); g.add(box(0.1, 0.08, 1.6, dark, s * 0.7, -0.9, 0)); }
  const light = new THREE.SpotLight('#cfefff', 30, 70, 0.5, 0.6, 1.2); light.position.set(0, -0.8, 1.4); light.target.position.set(0, -10, 14); g.add(light, light.target);
  g.userData.props = props;
  g.userData.kind = 'drone';
  return shadowAll(g, true, false);
}
export function eCar() {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: '#0f5ad8', metalness: 0.85, roughness: 0.18 });
  const pearl = mat('#f2f6fb', { m: 0.5, r: 0.2 }), dark = mat('#11161d', { r: 0.5 }), glow = mat('#4ff3ff', { e: '#00e5ff', ei: 3 });
  const s = new THREE.Shape();
  s.moveTo(-2.4, 0.35); s.lineTo(2.3, 0.35); s.quadraticCurveTo(2.75, 0.4, 2.75, 0.8); s.quadraticCurveTo(2.6, 1.1, 1.6, 1.15);
  s.quadraticCurveTo(0.6, 1.95, -0.6, 1.9); s.quadraticCurveTo(-1.9, 1.75, -2.45, 1.2); s.lineTo(-2.5, 0.6); s.lineTo(-2.4, 0.35);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 1.9, bevelEnabled: true, bevelSize: 0.18, bevelThickness: 0.2, bevelSegments: 4, curveSegments: 16 });
  geo.translate(0, 0, -0.95); geo.rotateY(-Math.PI / 2);
  const body = new THREE.Mesh(geo, paint); g.add(body);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#9fdcff', metalness: 0.9, roughness: 0.05, transparent: true, opacity: 0.55, envMapIntensity: 2 }));
  canopy.scale.set(0.95, 0.62, 1.6); canopy.position.set(0, 1.45, -0.1); g.add(canopy);
  g.add(box(2.3, 0.08, 4.8, pearl, 0, 0.42, 0));
  // light bars
  const hl = box(1.9, 0.08, 0.06, glow, 0, 0.95, 2.86); g.add(hl);
  g.add(box(1.9, 0.08, 0.06, mat('#ff3355', { e: '#ff1144', ei: 3 }), 0, 1.05, -2.62));
  // wheels / hover pods
  const wheels = [];
  for (const [x, z] of [[1.15, 1.65], [-1.15, 1.65], [1.15, -1.6], [-1.15, -1.6]]) {
    const p = new THREE.Group(); p.position.set(x, 0.45, z);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.16, 10, 24), dark); tire.rotation.y = Math.PI / 2; p.add(tire);
    const rim = cyl(0.3, 0.3, 0.2, mat('#cfd6df', { m: 1, r: 0.2 }), 16); rim.rotation.z = Math.PI / 2; p.add(rim);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.035, 6, 24), glow); ring.rotation.y = Math.PI / 2; p.add(ring);
    g.add(p); wheels.push(p);
  }
  const under = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 4.4), new THREE.MeshBasicMaterial({ color: '#00e5ff', transparent: true, opacity: 0.35, depthWrite: false }));
  under.rotation.x = -Math.PI / 2; under.position.y = 0.2; g.add(under);
  const light = new THREE.SpotLight('#e6f7ff', 25, 60, 0.45, 0.5, 1.2); light.position.set(0, 1, 2.9); light.target.position.set(0, -2, 20); g.add(light, light.target);
  g.userData.wheels = wheels; g.userData.under = under;
  g.userData.kind = 'car';
  return shadowAll(g, true, false);
}
// small guide drone (AI guide) with hologram ring
export function guideDrone() {
  const g = new THREE.Group();
  const core = sph(0.6, mat('#ffffff', { m: 0.4, r: 0.2 })); g.add(core);
  const eye = sph(0.3, mat('#3de1ff', { e: '#00d4ff', ei: 3 }), 0, 0, 0.42, 16, 12); g.add(eye);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 40), mat('#f2c14e', { e: '#f2a400', ei: 1.5 })); ring.rotation.x = Math.PI / 2; g.add(ring);
  const holo = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#3de1ff', transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })); holo.position.y = -1.6; g.add(holo);
  const l = new THREE.PointLight('#5fe8ff', 4, 14); g.add(l);
  g.userData.ring = ring;
  return g;
}

// ===================== ЖАМБЫЛ ӨҢІРІ: Айша бибі, Ақыртас =====================
function terracottaTex() {
  return canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = '#c98a55'; c.fillRect(0, 0, w, h);
    const cell = 64;
    for (let y = 0; y < h; y += cell) for (let x = 0; x < w; x += cell) {
      const g = c.createLinearGradient(x, y, x + cell, y + cell); g.addColorStop(0, '#dfa06a'); g.addColorStop(1, '#a8693c');
      c.fillStyle = g; c.fillRect(x + 2, y + 2, cell - 4, cell - 4);
      c.strokeStyle = '#7a4524'; c.lineWidth = 3;
      // ою-өрнек: ромб + крест + бұрыштағы «қошқар мүйіз»
      c.beginPath(); c.moveTo(x + 32, y + 8); c.lineTo(x + 56, y + 32); c.lineTo(x + 32, y + 56); c.lineTo(x + 8, y + 32); c.closePath(); c.stroke();
      c.beginPath(); c.moveTo(x + 32, y + 18); c.lineTo(x + 32, y + 46); c.moveTo(x + 18, y + 32); c.lineTo(x + 46, y + 32); c.stroke();
      c.strokeStyle = 'rgba(255,220,170,.55)'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(x + 33, y + 10); c.lineTo(x + 55, y + 32); c.stroke();
      c.strokeStyle = '#7a4524'; c.lineWidth = 2;
      for (const [ox, oy, s] of [[x + 4, y + 4, 1], [x + 60, y + 60, -1]]) { c.beginPath(); c.arc(ox + 6 * s, oy + 6 * s, 5, 0, Math.PI * 1.5); c.stroke(); }
    }
  }, [3, 3]);
}
export function aishaBibi() {
  const g = new THREE.Group();
  const tc = new THREE.MeshStandardMaterial({ map: terracottaTex(), roughness: 0.82, color: '#ffffff' });
  const plain = mat('#b97a48', { r: 0.9 });
  g.add(box(16, 1.2, 16, mat('#9c8f7d', { r: 0.95 }), 0, 0.6, 0));
  g.add(box(10, 11, 10, tc, 0, 6.7, 0));
  // бұрыштағы қырлы бағаналар
  for (const [x, z] of [[-5.2, -5.2], [5.2, -5.2], [-5.2, 5.2], [5.2, 5.2]]) {
    const geo = new THREE.CylinderGeometry(1.15, 1.3, 12, 24, 6); const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.09 * Math.cos(a * 12); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    geo.computeVertexNormals(); const col = new THREE.Mesh(geo, tc); col.position.set(x, 7.2, z); g.add(col);
  }
  // аркалы порталдар (4 жақта)
  for (let k = 0; k < 4; k++) {
    const pg = new THREE.Group();
    pg.add(box(4.2, 6, 0.8, mat('#4a2c1a'), 0, 4.2, 5.05));
    const arch = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.82, 24, 1, false, 0, Math.PI), mat('#4a2c1a')); arch.rotation.set(0, 0, Math.PI / 2); arch.rotation.y = Math.PI / 2; arch.rotation.z = Math.PI / 2; arch.position.set(0, 7.2, 5.05); pg.add(arch);
    pg.add(box(6.4, 0.6, 0.5, plain, 0, 10.4, 5.2));
    pg.rotation.y = k * Math.PI / 2; g.add(pg);
  }
  // карниз + қабырғалы күмбез
  g.add(box(11, 0.8, 11, plain, 0, 12.6, 0));
  g.add(cyl(4.6, 5, 2, tc, 32, 0, 14, 0));
  const d = ribbedDome(4.8, 5.2, 16, new THREE.MeshStandardMaterial({ map: terracottaTex(), roughness: 0.75 })); d.position.y = 15; g.add(d);
  g.add(cyl(0.12, 0.3, 2, GOLD(), 8, 0, 21, 0));
  // қасындағы Бабаджа қатын кесенесі (кішкене, шатыр төбелі)
  const bb = new THREE.Group(); bb.add(box(5, 5, 5, plain, 0, 2.5, 0));
  const cone = new THREE.Mesh(new THREE.ConeGeometry(3.6, 5, 16, 1), plain); cone.position.y = 7.5; bb.add(cone);
  const ribs = new THREE.Mesh(new THREE.ConeGeometry(3.65, 5.02, 16, 1, true), new THREE.MeshStandardMaterial({ color: '#7a4524', wireframe: true })); ribs.position.y = 7.5; bb.add(ribs);
  bb.position.set(-14, 0.6, 4); g.add(bb);
  g.userData.top = 22;
  return shadowAll(g);
}
export function akyrtas() {
  const g = new THREE.Group(), r = rng(77);
  const stone = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, flatShading: true });
  const reds = ['#9b4a32', '#a85a3b', '#8a3f2b', '#b56a48'].map(stone);
  const block = (x, y, z, s) => { const geo = new THREE.BoxGeometry(s * (1 + r() * 0.6), s * 0.7, s, 2, 2, 2); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { p.setXYZ(i, p.getX(i) + (r() - .5) * s * .12, p.getY(i) + (r() - .5) * s * .1, p.getZ(i) + (r() - .5) * s * .12); } geo.computeVertexNormals(); const m = new THREE.Mesh(geo, reds[Math.floor(r() * 4)]); m.position.set(x, y, z); m.rotation.y = (r() - .5) * .15; g.add(m); };
  // тікбұрышты сарай қабырғалары 160×120 (масштабталған), биіктігі әртүрлі — бұзылған
  const W = 40, D = 30;
  for (const [ax, az, bx, bz] of [[-W, -D, W, -D], [W, -D, W, D], [W, D, -W, D], [-W, D, -W, -D], [-W, 0, W, 0], [0, -D, 0, 0]]) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.floor(L / 2.6);
    for (let i = 0; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, hgt = 1 + Math.floor(Math.abs(Math.sin(i * 0.7 + ax)) * 4 * r());
      for (let k = 0; k < hgt; k++) block(x, 0.9 + k * 1.7, z, 2.4); }
  }
  // баған тұғырлары
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { const c = cyl(1.1, 1.3, 1.2 + r(), stone('#c08a6a'), 10, -25 + i * 10, 0.6, -15 + j * 30 * 0.5); g.add(c); }
  return shadowAll(g);
}
export function quarryBench(r = 60) { return openPit(r, 7, '#b9a27d'); }
