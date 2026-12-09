// «Бәйтерек-музей»: 8 қабатты 3D мұражай. Әр қабат — дөңгелек зал, ортасында шыны лифт, айнала тірі экспонаттар және жасырын қазыналар.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mat, canvasTex, box, cyl, sph, shadowAll, disposeTree } from './util.js';
import * as M from './models.js';
import { createAnimal, modelBox } from './creatures.js';
import { BORDER } from './map.js';

const R = 18, H = 9, ER = 10.5;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.6, metalness: o.m ?? 0, emissive: o.e ?? 0x000000, emissiveIntensity: o.ei ?? 1,
  transparent: !!o.t, opacity: o.op ?? 1, side: o.ds ? THREE.DoubleSide : o.bs ? THREE.BackSide : THREE.FrontSide, map: o.map || null, depthWrite: o.dw ?? true, flatShading: !!o.flat });
const GOLD = () => std('#e9bd55', { m: 1, r: 0.26, e: '#4a3200', ei: 0.3 });
const MARBLE = () => std('#f3efe6', { r: 0.35 });
const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; };

// ---------- көмекші: мәтін-спрайт, өлшемге келтіру ----------
function textSprite(text, h = 0.5, o = {}) {
  const fs = 96, c = document.createElement('canvas'), g = c.getContext('2d');
  const font = `${o.weight || 700} ${fs}px ${o.font || 'Cormorant Garamond, Georgia, serif'}`; g.font = font;
  const w = Math.ceil(g.measureText(text).width + fs * 0.8); c.width = w; c.height = Math.round(fs * 1.4);
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (o.bg) { g.fillStyle = o.bg; const r = 30; g.beginPath(); g.roundRect(4, 4, w - 8, c.height - 8, r); g.fill(); }
  g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = o.bg ? 0 : 12; g.fillStyle = o.color || '#f0d58e'; g.fillText(text, w / 2, c.height / 2 + 4);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false })); s.scale.set(h * w / c.height, h, 1);
  s.userData.canvas = c; return s;
}
function fit(o, size, by = 'max') {
  const b = new THREE.Box3().setFromObject(o), s = b.getSize(V3());
  const k = size / (by === 'h' ? s.y : by === 'w' ? Math.max(s.x, s.z) : Math.max(s.x, s.y, s.z)); o.scale.multiplyScalar(k);
  const b2 = new THREE.Box3().setFromObject(o), c = b2.getCenter(V3()); o.position.x -= c.x; o.position.z -= c.z; o.position.y -= b2.min.y;
  const w = new THREE.Group(); w.add(o); return w;
}
function horn(c, x, y, s, rot) { c.save(); c.translate(x, y); c.rotate(rot); c.beginPath(); c.moveTo(-s, 0); c.bezierCurveTo(-s, -s, -s * 0.2, -s, 0, -s * 0.35); c.bezierCurveTo(s * 0.2, -s, s, -s, s, 0); c.moveTo(-s, 0); c.quadraticCurveTo(-s * 0.55, -s * 0.5, -s * 0.35, -s * 0.15); c.moveTo(s, 0); c.quadraticCurveTo(s * 0.55, -s * 0.5, s * 0.35, -s * 0.15); c.stroke(); c.restore(); }
function glowTex(col = '255,214,120') { return canvasTex(128, 128, (c, w) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, `rgba(${col},1)`); g.addColorStop(0.35, `rgba(${col},.45)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(0, 0, w, w); }); }
function starShape(r1, r0, n = 5) { const s = new THREE.Shape(); for (let i = 0; i <= n * 2; i++) { const a = Math.PI / 2 + i * Math.PI / n, r = i % 2 ? r0 : r1; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? s.lineTo(x, y) : s.moveTo(x, y); } return s; }
function kzTex(w = 1024, h = 512, land = '#f2c14e', sea = '#1d5f9e') {
  return canvasTex(w, h, (c) => {
    c.fillStyle = sea; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1.5;
    for (let lo = -180; lo <= 180; lo += 15) { const x = (lo + 180) / 360 * w; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let la = -75; la <= 75; la += 15) { const y = (90 - la) / 180 * h; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.strokeStyle = '#ff6b6b'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke();
    c.strokeStyle = 'rgba(255,230,150,.55)'; c.setLineDash([8, 6]); for (const la of [23.5, -23.5, 40, 55]) { const y = (90 - la) / 180 * h; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } c.setLineDash([]);
    c.fillStyle = land; c.strokeStyle = '#fff3c4'; c.lineWidth = 2; c.beginPath();
    BORDER.forEach(([lo, la], i) => { const x = (lo + 180) / 360 * w, y = (90 - la) / 180 * h; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); c.fill(); c.stroke();
  });
}

// ---------- зал текстуралары ----------
function floorTex(col) {
  return canvasTex(1024, 1024, (c, w, h) => {
    c.fillStyle = '#efe8da'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { c.strokeStyle = `rgba(140,128,105,${Math.random() * 0.13})`; c.lineWidth = 1 + Math.random() * 2; c.beginPath(); let x = Math.random() * w, y = Math.random() * h; c.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (Math.random() - 0.5) * 170; y += (Math.random() - 0.5) * 170; c.lineTo(x, y); } c.stroke(); }
    const cx = w / 2, cy = h / 2; c.strokeStyle = col;
    c.globalAlpha = 0.6; for (const [r, lw] of [[500, 10], [484, 3], [330, 8], [318, 3]]) { c.lineWidth = lw; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke(); }
    c.globalAlpha = 0.22; c.fillStyle = col; for (let k = 0; k < 2; k++) { c.save(); c.translate(cx, cy); c.rotate(k * Math.PI / 4); c.fillRect(-200, -200, 400, 400); c.restore(); }
    c.globalAlpha = 1; c.fillStyle = '#efe8da'; c.beginPath(); c.arc(cx, cy, 150, 0, TAU); c.fill();
    c.globalAlpha = 0.7; c.lineWidth = 6; for (let a = 0; a < 28; a++) { const an = a / 28 * TAU; horn(c, cx + Math.cos(an) * 408, cy + Math.sin(an) * 408, 30, an + Math.PI / 2); }
    c.globalAlpha = 1;
  });
}
function wallTex(col) {
  return canvasTex(2048, 512, (c, w, h) => {
    c.fillStyle = '#f6f2ea'; c.fillRect(0, 0, w, h);
    const n = 16, cw = w / n;
    for (let i = 0; i < n; i++) {
      const x = i * cw + cw * 0.18, ww = cw * 0.64, y0 = 70, y1 = 430;
      const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#5e9fe0'); g.addColorStop(0.62, '#cfe6f8'); g.addColorStop(0.63, '#c9cf9c'); g.addColorStop(1, '#a9b37a');
      c.fillStyle = g; c.beginPath(); c.moveTo(x, y1); c.lineTo(x, y0 + ww / 2); c.arc(x + ww / 2, y0 + ww / 2, ww / 2, Math.PI, 0); c.lineTo(x + ww, y1); c.closePath(); c.fill();
      c.save(); c.clip(); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 5; for (let k = -6; k < 8; k++) { c.beginPath(); c.moveTo(x + k * 26, y1); c.lineTo(x + k * 26 + 200, y0); c.stroke(); c.beginPath(); c.moveTo(x + k * 26, y0); c.lineTo(x + k * 26 + 200, y1); c.stroke(); } c.restore();
      c.strokeStyle = '#c9a24a'; c.lineWidth = 6; c.beginPath(); c.moveTo(x, y1); c.lineTo(x, y0 + ww / 2); c.arc(x + ww / 2, y0 + ww / 2, ww / 2, Math.PI, 0); c.lineTo(x + ww, y1); c.closePath(); c.stroke();
    }
    c.fillStyle = col; c.fillRect(0, 0, w, 26); c.fillRect(0, h - 40, w, 40);
    c.strokeStyle = '#f0d58e'; c.lineWidth = 4; for (let x = 0; x < w; x += 64) horn(c, x + 32, 22, 13, 0);
    c.fillStyle = '#c9a24a'; c.fillRect(0, 26, w, 5); c.fillRect(0, h - 46, w, 6);
  });
}
function ceilTex() {
  return canvasTex(512, 512, (c, w) => {
    c.fillStyle = '#e9e2d3'; c.fillRect(0, 0, w, w);
    for (let r = 240; r > 20; r -= 34) { c.strokeStyle = 'rgba(255,248,225,.95)'; c.lineWidth = 9; c.beginPath(); c.arc(256, 256, r, 0, TAU); c.stroke(); }
    c.strokeStyle = 'rgba(201,162,74,.7)'; c.lineWidth = 3; for (let a = 0; a < 16; a++) { const an = a / 16 * TAU; c.beginPath(); c.moveTo(256 + Math.cos(an) * 40, 256 + Math.sin(an) * 40); c.lineTo(256 + Math.cos(an) * 250, 256 + Math.sin(an) * 250); c.stroke(); }
  });
}
function strataTex(layers, w = 512, h = 256, extra) {
  return canvasTex(w, h, (c) => {
    let y = 0; for (const [col, f] of layers) { const hh = f * h; c.fillStyle = col; c.fillRect(0, y, w, hh + 1);
      for (let i = 0; i < 250 * f; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; c.fillRect(Math.random() * w, y + Math.random() * hh, 2 + Math.random() * 3, 2); }
      c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 2; c.beginPath(); for (let x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin(x * 0.03) * 2); c.stroke(); y += hh; }
    extra && extra(c, w, h);
  });
}

// =================== ЭКСПОНАТТАР ===================
// әр құрастырушы: (ctx) → { g, h, r, ped? , noScale?, fy? } ; ctx.anim(fn(dt,t)), ctx.animal(id, len)
const B = {};
// ---- 1. Ұлы дала холы ----
B.goldman = () => {
  const g = new THREE.Group(), gold = GOLD();
  const plates = canvasTex(256, 256, (c, w) => { c.fillStyle = '#6e1712'; c.fillRect(0, 0, w, w); c.fillStyle = '#f2c14e'; for (let y = 6; y < w; y += 22) for (let x = (y / 22 % 2) * 11; x < w; x += 22) c.fillRect(x, y, 12, 14); });
  const caftan = std('#ffffff', { map: plates, r: 0.45, m: 0.5 });
  for (const s of [-1, 1]) { g.add(mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.8, 12), std('#5b1410'), s * 0.17, 0.4, 0)); g.add(mesh(new THREE.BoxGeometry(0.2, 0.12, 0.34), gold, s * 0.17, 0.06, 0.06)); }
  g.add(mesh(new THREE.CylinderGeometry(0.36, 0.52, 1.15, 20), caftan, 0, 1.33, 0));
  const belt = mesh(new THREE.TorusGeometry(0.42, 0.05, 8, 24), gold, 0, 1.05, 0); belt.rotation.x = Math.PI / 2; g.add(belt);
  g.add(mesh(new THREE.SphereGeometry(0.4, 20, 12, 0, TAU, 0, Math.PI / 2), caftan, 0, 1.88, 0));
  for (const s of [-1, 1]) { const a = mesh(new THREE.CapsuleGeometry(0.1, 0.7, 4, 10), caftan, s * 0.46, 1.5, 0.05); a.rotation.z = s * 0.25; g.add(a); }
  g.add(mesh(new THREE.SphereGeometry(0.2, 20, 14), std('#d8a77a', { r: 0.6 }), 0, 2.12, 0));
  const hat = mesh(new THREE.ConeGeometry(0.17, 1.15, 16), gold, 0, 2.82, 0); g.add(hat);
  for (let i = 0; i < 4; i++) { const ar = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 4), gold, Math.cos(i * 1.57) * 0.1, 2.75, Math.sin(i * 1.57) * 0.1); ar.rotation.z = (i % 2 ? 1 : -1) * 0.25; g.add(ar); }
  for (const s of [-1, 1]) { const wing = mesh(new THREE.ShapeGeometry(starShape(0.16, 0.07, 4)), std('#e9bd55', { m: 1, r: 0.3, ds: true }), s * 0.2, 2.45, 0); wing.rotation.y = s * 0.5; g.add(wing); }
  const sword = mesh(new THREE.BoxGeometry(0.04, 0.6, 0.06), gold, 0.32, 0.8, 0.25); sword.rotation.z = 0.2; g.add(sword);
  return { g, h: 3.4, r: 0.8 };
};
B.baiterek = () => { const b = fit(M.bayterek(), 3.7, 'h'); const g = new THREE.Group(); g.add(b); const t = textSprite('97 м', 0.42, { color: '#0f5c4d', bg: 'rgba(251,248,241,.92)' }); t.position.set(1.0, 1.0, 0.4); g.add(t); return { g, h: 3.8, r: 0.8 }; };
B.silk = (ctx) => {
  const g = new THREE.Group();
  const sand = canvasTex(512, 512, (c, w) => { c.fillStyle = '#e1c48d'; c.fillRect(0, 0, w, w); for (let i = 0; i < 3000; i++) { c.fillStyle = `rgba(120,80,30,${Math.random() * 0.12})`; c.fillRect(Math.random() * w, Math.random() * w, 3, 3); } c.strokeStyle = '#a77b44'; c.setLineDash([18, 12]); c.lineWidth = 9; c.beginPath(); c.arc(256, 256, 166, 0, TAU); c.stroke(); });
  g.add(mesh(new THREE.CylinderGeometry(2, 2.1, 0.2, 48), std('#fff', { map: sand, r: 0.95 }), 0, 0.1, 0));
  for (let i = 0; i < 4; i++) { const d = mesh(new THREE.SphereGeometry(0.5, 16, 8), std('#d9b67a', { r: 1 }), Math.cos(i * 1.7 + 0.4) * 1.55, 0.12, Math.sin(i * 1.7 + 0.4) * 1.55); d.scale.set(1, 0.3, 0.7); g.add(d); }
  const city = new THREE.Group(); city.add(box(0.5, 0.35, 0.4, std('#b98a55'), 0, 0.37, 0), box(0.3, 0.5, 0.3, std('#a87a48'), 0.35, 0.45, 0.1), mesh(new THREE.SphereGeometry(0.16, 16, 8, 0, TAU, 0, Math.PI / 2), std('#2a8fb0', { r: 0.4 }), 0, 0.55, 0)); city.position.set(0, 0, -0.1); g.add(city);
  const lab = textSprite('Тараз', 0.26, { color: '#5b3510', bg: 'rgba(255,248,230,.9)' }); lab.position.set(0, 1.05, 0); g.add(lab);
  for (let k = 0; k < 3; k++) ctx.animal(g, 'camel', 0.75, { ring: 1.32, speed: 0.22, phase: k * 0.55 });
  return { g, h: 1.6, r: 2.1, ped: false, y0: 0.0 };
};
B.kiizui = () => ({ g: fit(M.yurt(1), 2.6, 'w'), h: 2.4, r: 1.3 });

// ---- 2. География ----
B.plates = (ctx) => {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(3.6, 0.7, 2.2), std('#b8360f', { e: '#ff4d12', ei: 0.55, r: 0.8 }), 0, 0.35, 0));
  const st = strataTex([['#6b8f45', 0.12], ['#b08a5a', 0.25], ['#8a6a48', 0.25], ['#6b5a4a', 0.38]]);
  const sm = std('#fff', { map: st, r: 0.9 });
  const L = new THREE.Group(), Rg = new THREE.Group();
  L.add(mesh(new THREE.BoxGeometry(1.7, 0.55, 2.2), sm, -0.85, 0.98, 0)); Rg.add(mesh(new THREE.BoxGeometry(1.7, 0.55, 2.2), sm, 0.85, 0.98, 0));
  const rock = std('#7d6e5f', { flat: true, r: 1 }), snow = std('#ffffff', { r: 0.6 });
  for (let i = 0; i < 4; i++) { const m = mesh(new THREE.ConeGeometry(0.32 + (i % 2) * 0.1, 0.7 + (i % 3) * 0.2, 6), rock, 1.35, 1.5, -0.8 + i * 0.5); Rg.add(m); const s = mesh(new THREE.ConeGeometry(0.12, 0.22, 6), snow, 1.35, 1.75 + (i % 3) * 0.1, -0.8 + i * 0.5); Rg.add(s); }
  g.add(L, Rg);
  const magma = mesh(new THREE.BoxGeometry(0.1, 0.56, 2.2), std('#ffb347', { e: '#ff7a00', ei: 1.6 }), 0, 0.97, 0); g.add(magma);
  const arrowM = std('#ffd08a', { e: '#ff8c1a', ei: 0.9, t: true, op: 0.8 });
  const arrows = [];
  for (const s of [-1, 1]) { const a = mesh(new THREE.TorusGeometry(0.42, 0.035, 6, 24, Math.PI * 1.5), arrowM, s * 0.95, 0.35, 1.12); arrows.push([a, s]); g.add(a); }
  const bub = []; for (let i = 0; i < 14; i++) { const b = mesh(new THREE.SphereGeometry(0.035, 8, 6), std('#ffe08a', { e: '#ff9d00', ei: 2 }), 0, 0.7, -1 + Math.random() * 2); b.userData.v = 0.3 + Math.random() * 0.4; bub.push(b); g.add(b); }
  const tl = textSprite('алшақтау ← → жаңа қабық', 0.2, { color: '#7a2a0a', bg: 'rgba(255,240,220,.9)', font: 'Inter, Arial', weight: 700 }); tl.position.set(0, 1.85, 1.1); g.add(tl);
  ctx.anim((dt, t) => { const gap = 0.06 + 0.32 * (0.5 + 0.5 * Math.sin(t * 0.5)); L.position.x = -gap / 2; Rg.position.x = gap / 2; magma.scale.x = Math.max(0.3, gap / 0.1); arrows.forEach(([a, s]) => a.rotation.z = s * t * 0.6);
    for (const b of bub) { b.position.y += dt * b.userData.v; b.position.x = (Math.random() - 0.5) * gap * 0.4; if (b.position.y > 1.2) b.position.y = 0.7; } });
  return { g, h: 2.0, r: 1.9 };
};
B.cyclone = (ctx) => {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(2.0, 2.05, 0.12, 48), std('#0b3b4f', { r: 0.4, m: 0.3 }), 0, 0.06, 0));
  const map = canvasTex(512, 512, (c, w) => { const g2 = c.createRadialGradient(256, 256, 20, 256, 256, 256); g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(0.15, 'rgba(255,255,255,.9)'); g2.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g2;
    for (let arm = 0; arm < 4; arm++) { c.beginPath(); for (let k = 0; k < 120; k++) { const t = k / 120, a = arm * Math.PI / 2 - t * 5.2, r = 30 + t * 220; c.lineTo(256 + Math.cos(a) * r, 256 + Math.sin(a) * r); } for (let k = 119; k >= 0; k--) { const t = k / 120, a = arm * Math.PI / 2 - t * 5.2 + 0.5 * (1 - t) + 0.25, r = 30 + t * 200; c.lineTo(256 + Math.cos(a) * r, 256 + Math.sin(a) * r); } c.fill(); } });
  const disk = mesh(new THREE.CircleGeometry(1.95, 64), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide }), 0, 0.7, 0); disk.rotation.x = -Math.PI / 2; disk.castShadow = false; g.add(disk);
  const N = 1400, pos = new Float32Array(N * 3), P = [];
  for (let i = 0; i < N; i++) P.push({ r: 0.2 + Math.random() * 1.75, a: Math.random() * TAU, y: Math.random() * 0.15 });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.05, color: '#e0f2fe', transparent: true, opacity: 0.9, depthWrite: false })); g.add(pts);
  const low = textSprite('Т', 0.55, { color: '#ef4444' }); low.position.set(0, 1.9, 0); g.add(low);
  const cap = textSprite('төмен қысым · сағат тіліне қарсы', 0.2, { color: '#083344', bg: 'rgba(224,242,254,.92)', font: 'Inter, Arial' }); cap.position.set(0, 2.35, 0); g.add(cap);
  ctx.anim((dt) => { disk.rotation.z += dt * 0.35;
    for (let i = 0; i < N; i++) { const p = P[i]; p.a += dt * (1.3 / (p.r + 0.25)); p.r -= dt * 0.07; if (p.r < 0.25) p.y += dt * 0.7; if (p.y > 1.3) { p.r = 1.95; p.y = Math.random() * 0.12; }
      pos[i * 3] = Math.cos(p.a) * p.r; pos[i * 3 + 1] = 0.45 + p.y + (1.95 - p.r) * 0.1; pos[i * 3 + 2] = -Math.sin(p.a) * p.r; }
    geo.attributes.position.needsUpdate = true; });
  return { g, h: 2.4, r: 2.0, ped: false };
};
B.water = (ctx) => {
  const g = new THREE.Group();
  g.add(box(3.6, 0.3, 2.2, std('#6b5a48'), 0, 0.15, 0));
  g.add(mesh(new THREE.BoxGeometry(1.7, 0.08, 2.2), std('#2b7fc1', { r: 0.15, m: 0.3, e: '#0b3b8a', ei: 0.25 }), -0.95, 0.34, 0));
  g.add(mesh(new THREE.BoxGeometry(1.9, 0.12, 2.2), std('#7c9a4a', { r: 0.95 }), 0.85, 0.36, 0));
  g.add(mesh(new THREE.ConeGeometry(0.7, 1.3, 7), std('#7d6e5f', { flat: true, r: 1 }), 1.1, 1.05, -0.2), mesh(new THREE.ConeGeometry(0.28, 0.4, 7), std('#fff'), 1.1, 1.55, -0.2));
  const rtex = canvasTex(256, 32, (c, w, h) => { c.fillStyle = '#2b7fc1'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.6)'; for (let x = 0; x < w; x += 32) c.fillRect(x, 10, 12, 10); }, [3, 1]);
  const river = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(1.0, 0.48, -0.0), V3(0.6, 0.44, 0.35), V3(0.2, 0.44, 0.2), V3(-0.15, 0.42, 0.45)]), 30, 0.07, 6), std('#fff', { map: rtex, e: '#0b3b8a', ei: 0.2 })); g.add(river);
  const cloud = new THREE.Group(); for (let i = 0; i < 6; i++) cloud.add(mesh(new THREE.SphereGeometry(0.22 + (i % 3) * 0.06, 14, 10), std('#f8fafc', { r: 0.9 }), (i - 2.5) * 0.17, (i % 2) * 0.1, (i % 3 - 1) * 0.1)); cloud.position.set(-1, 2.0, -0.1); g.add(cloud);
  const mk = (n, col) => { const p = new Float32Array(n * 3); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); const o = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.05, color: col, transparent: true, opacity: 0.9, depthWrite: false })); g.add(o); return { p, geo, o, s: Array.from({ length: n }, () => Math.random()) }; };
  const ev = mk(70, '#bfe3ff'), rain = mk(70, '#60a5fa');
  ctx.anim((dt, t) => { const k = (t * 0.12) % 1; cloud.position.x = -1.1 + k * 2.3; cloud.scale.setScalar(k < 0.1 ? k * 10 : k > 0.92 ? (1 - k) * 12 : 1); rtex.offset.x -= dt * 0.6;
    for (let i = 0; i < 70; i++) { ev.s[i] = (ev.s[i] + dt * 0.25) % 1; ev.p[i * 3] = -1.6 + (i % 10) * 0.13; ev.p[i * 3 + 1] = 0.4 + ev.s[i] * 1.5; ev.p[i * 3 + 2] = -0.9 + Math.floor(i / 10) * 0.28; }
    const raining = cloud.position.x > 0.3; rain.o.visible = raining;
    for (let i = 0; i < 70; i++) { rain.s[i] = (rain.s[i] + dt * 1.2) % 1; rain.p[i * 3] = cloud.position.x + ((i * 37) % 10 - 5) * 0.08; rain.p[i * 3 + 1] = 1.85 - rain.s[i] * 1.2; rain.p[i * 3 + 2] = -0.1 + ((i * 13) % 7 - 3) * 0.08; }
    ev.geo.attributes.position.needsUpdate = rain.geo.attributes.position.needsUpdate = true; });
  return { g, h: 2.4, r: 1.9 };
};
B.zones = (ctx) => {
  const g = new THREE.Group();
  const geo = new THREE.ConeGeometry(1.6, 2.9, 72, 32), p = geo.attributes.position, col = new Float32Array(p.count * 3);
  const bands = [[0.0, '#d6c27a'], [0.16, '#a8b85a'], [0.32, '#4f8f36'], [0.5, '#1f5b3a'], [0.66, '#8fbf6a'], [0.8, '#f7f7f7']]; const C = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), f = (y + 1.45) / 2.9; const a = Math.atan2(p.getZ(i), p.getX(i)); const k = 1 + Math.sin(a * 5 + y * 3) * 0.06 + Math.sin(a * 11) * 0.03; if (f < 0.99) { p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    let c = bands[0][1]; for (const [b, cc] of bands) if (f + Math.sin(a * 7) * 0.02 >= b) c = cc; C.set(c); col.set([C.r, C.g, C.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const mt = mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }), 0, 1.45, 0); g.add(mt);
  const rod = mesh(new THREE.CylinderGeometry(0.025, 0.025, 3, 8), GOLD(), 1.95, 1.5, 0); g.add(rod);
  [['≈ 3500 м · қар, мұз', 2.75], ['≈ 2800 м · шалғын', 2.2], ['≈ 1500 м · шырша', 1.5], ['≈ 900 м · дала', 0.75]].forEach(([s, y]) => { const t = textSprite(s, 0.19, { color: '#0f3d33', bg: 'rgba(251,248,241,.92)', font: 'Inter, Arial' }); t.position.set(2.6, y, 0); g.add(t); });
  ctx.anim((dt) => { mt.rotation.y += dt * 0.12; });
  return { g, h: 3.0, r: 2.0 };
};
B.globe = (ctx) => {
  const g = new THREE.Group(), tilt = new THREE.Group(); tilt.position.y = 1.35; tilt.rotation.z = THREE.MathUtils.degToRad(23.5); g.add(tilt);
  const earth = mesh(new THREE.SphereGeometry(1, 64, 32), std('#fff', { map: kzTex(), r: 0.5 })); earth.rotation.y = -1.9; tilt.add(earth);
  tilt.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.6, 8), GOLD()));
  const ring = mesh(new THREE.TorusGeometry(1.12, 0.03, 8, 64, Math.PI), GOLD()); ring.rotation.z = Math.PI / 2; ring.rotation.y = Math.PI / 2; tilt.add(ring);
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.6, 12), GOLD(), 0, 0.3, 0));
  const t = textSprite('23,5°', 0.3, { color: '#0f5c4d', bg: 'rgba(251,248,241,.92)', font: 'Inter, Arial' }); t.position.set(0.9, 2.75, 0); g.add(t);
  ctx.anim((dt) => { earth.rotation.y += dt * 0.25; });
  return { g, h: 2.7, r: 1.2 };
};

// ---- 3. Тірі табиғат (диорамалар) ----
function diorama(color, texFn) {
  const g = new THREE.Group();
  const tx = canvasTex(512, 512, (c, w) => { c.fillStyle = color; c.fillRect(0, 0, w, w); for (let i = 0; i < 2500; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.08})`; c.fillRect(Math.random() * w, Math.random() * w, 4, 4); } texFn && texFn(c, w); });
  g.add(mesh(new THREE.CylinderGeometry(2.35, 2.45, 0.35, 56), std('#fff', { map: tx, r: 1 }), 0, 0.175, 0));
  const rim = mesh(new THREE.TorusGeometry(2.4, 0.05, 8, 64), GOLD(), 0, 0.35, 0); rim.rotation.x = Math.PI / 2; g.add(rim);
  return g;
}
const vc = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
function scatter(g, geo, n, s, rmin, rmax, y = 0.35, seed = 1) { const m = vc(); let r = seed; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const a = rnd() * TAU, d = rmin + rnd() * (rmax - rmin); const o = mesh(geo, m, Math.cos(a) * d, y, Math.sin(a) * d); o.scale.setScalar(s * (0.7 + rnd() * 0.6)); o.rotation.y = rnd() * 6; g.add(o); } }
B.steppe = (ctx) => { const g = diorama('#b9b46a'); scatter(g, M.geoGrass('#d6cf8f'), 26, 0.28, 0.4, 2.2, 0.35, 3); scatter(g, M.geoTulip('#e11d2e'), 18, 0.7, 0.5, 2.1, 0.35, 7);
  ctx.animal(g, 'saiga', 0.8, { ring: 1.15, speed: 0.25, phase: 0 }); ctx.animal(g, 'saiga', 0.7, { ring: 1.15, speed: 0.25, phase: 0.6 }); ctx.animal(g, 'horse', 1.1, { ring: 1.75, speed: -0.18, phase: 2 }); return { g, h: 1.7, r: 2.4, ped: false }; };
B.mount = (ctx) => { const g = diorama('#8d918a'); const rock = vc();
  [[0, -1.25, 1.0, 1.9], [-1.0, -0.95, 0.75, 1.3], [1.05, -1.0, 0.8, 1.45]].forEach(([x, z, r, h]) => { g.add(mesh(new THREE.ConeGeometry(r, h, 7), std('#7d756b', { flat: true, r: 1 }), x, 0.35 + h / 2, z)); g.add(mesh(new THREE.ConeGeometry(r * 0.38, h * 0.38, 7), std('#ffffff', { flat: true, r: 0.7 }), x, 0.35 + h * 0.81, z)); });
  for (let i = 0; i < 4; i++) { const t = mesh(M.geoSpruce(), rock, -1.7 + i * 1.1, 0.35, 0.9 - (i % 2) * 1.6); t.scale.setScalar(0.11); g.add(t); }
  ctx.animal(g, 'irbis', 0.95, { ring: 1.0, speed: 0.22, phase: 0, arc: [-1.2, 1.9] }); ctx.animal(g, 'argali', 0.85, { ring: 1.6, speed: -0.16, phase: 1.5 }); return { g, h: 2.4, r: 2.4, ped: false }; };
B.desert = (ctx) => { const g = diorama('#e2c58c');
  for (let i = 0; i < 5; i++) { const d = mesh(new THREE.SphereGeometry(0.7, 20, 10), std('#dcb978', { r: 1 }), Math.cos(i * 1.3) * 1.6, 0.33, Math.sin(i * 1.3) * 1.6); d.scale.set(1, 0.32, 0.6); d.rotation.y = i; g.add(d); }
  for (let i = 0; i < 3; i++) { const s = mesh(M.geoSaxaul(), vc(), -1.4 + i * 1.4, 0.35, -1.2 + (i % 2) * 0.3); s.scale.setScalar(0.22); g.add(s); }
  ctx.animal(g, 'camel', 1.2, { ring: 1.2, speed: 0.12, phase: 0 }); ctx.animal(g, 'jeyran', 0.7, { ring: 1.8, speed: -0.3, phase: 1 }); ctx.animal(g, 'jeyran', 0.65, { ring: 1.8, speed: -0.3, phase: 1.5 }); return { g, h: 1.9, r: 2.4, ped: false }; };
B.lake = (ctx) => { const g = diorama('#7f965a');
  g.add(mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.06, 48), std('#4aa3d8', { r: 0.08, m: 0.4, e: '#0b4a7a', ei: 0.3 }), 0, 0.37, 0));
  scatter(g, M.geoReed(), 12, 0.22, 1.55, 2.2, 0.35, 5);
  ctx.animal(g, 'flamingo', 0.75, { ring: 0.8, speed: 0.4, phase: 0, y: 1.1 }); ctx.animal(g, 'flamingo', 0.7, { ring: 0.8, speed: 0.4, phase: 3.1, y: 1.3 }); ctx.animal(g, 'pelican', 0.7, { ring: 0.55, speed: -0.2, phase: 1, y: 0.4 }); return { g, h: 2.0, r: 2.4, ped: false }; };

// ---- 4. Жер қойнауы ----
B.satpayev = () => {
  const g = new THREE.Group(), bronze = std('#8c6239', { m: 0.85, r: 0.35 }), granite = std('#3b3633', { r: 0.4, m: 0.2 });
  g.add(box(1.0, 1.4, 1.0, granite, 0, 0.7, 0));
  const plate = canvasTex(512, 160, (c, w, h) => { c.fillStyle = '#3b3633'; c.fillRect(0, 0, w, h); c.fillStyle = '#f0d58e'; c.textAlign = 'center'; c.font = '700 54px Cormorant Garamond, Georgia, serif'; c.fillText('Қ. И. СӘТБАЕВ', w / 2, 70); c.font = '600 40px Cormorant Garamond, Georgia, serif'; c.fillText('1899 – 1964', w / 2, 128); });
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.29), new THREE.MeshStandardMaterial({ map: plate, metalness: 0.4, roughness: 0.4 })); pl.position.set(0, 1.0, 0.505); g.add(pl);
  const sh = mesh(new THREE.SphereGeometry(0.5, 24, 16), bronze, 0, 1.72, 0); sh.scale.set(1.45, 0.62, 0.8); g.add(sh);
  g.add(mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.4, 24), bronze, 0, 1.6, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.25, 16), bronze, 0, 2.05, 0));
  const head = mesh(new THREE.SphereGeometry(0.3, 28, 20), bronze, 0, 2.38, 0.02); head.scale.set(0.92, 1.12, 1); g.add(head);
  const hair = mesh(new THREE.SphereGeometry(0.31, 24, 12, 0, TAU, 0, Math.PI * 0.42), std('#5e3f22', { m: 0.8, r: 0.4 }), 0, 2.43, -0.02); hair.scale.set(0.93, 1.1, 1); g.add(hair);
  const bk = mesh(new THREE.BoxGeometry(0.55, 0.05, 0.38), std('#7a2f1e'), 0, 1.43, 0.25); bk.rotation.x = 0.3; g.add(bk);
  return { g, h: 2.8, r: 0.8, ped: false };
};
B.crystals = (ctx) => {
  const g = new THREE.Group();
  const base = mesh(M.geoRock(), std('#4a4038', { flat: true, r: 1 }), 0, 0.5, 0); base.scale.set(1.4, 0.8, 1.1); g.add(base);
  const spec = [['#22a06b', 1.3, 0.16, 0, 0.6, 0.5], ['#8b5cf6', 1.0, 0.13, 0, 0.5, 0.6], ['#dbeafe', 1.6, 0.17, 0, 0.9, 0.2], ['#f2c14e', 0.8, 0.12, 0.9, 0.25, 0.4], ['#3f3f46', 0.9, 0.14, 0.8, 0.3, 0.2], ['#bef264', 0.7, 0.11, 0, 0.6, 1.2], ['#dbeafe', 1.0, 0.12, 0, 0.9, 0.3], ['#22a06b', 0.7, 0.1, 0, 0.6, 0.8], ['#8b5cf6', 0.75, 0.1, 0, 0.5, 0.9]];
  const ms = [];
  spec.forEach(([col, h, r, m, ei, tl], i) => { const c = new THREE.Group(); const mt = std(col, { m, r: m ? 0.25 : 0.12, e: col, ei: ei * 0.5, t: col === '#dbeafe', op: col === '#dbeafe' ? 0.75 : 1 }); ms.push([mt, ei, i]);
    c.add(mesh(new THREE.CylinderGeometry(r, r, h, 6), mt, 0, h / 2, 0), mesh(new THREE.ConeGeometry(r, r * 1.6, 6), mt, 0, h + r * 0.8, 0));
    const a = i * 2.4; c.position.set(Math.cos(a) * 0.45 * (i % 3) * 0.6, 0.75, Math.sin(a) * 0.4 * (i % 3) * 0.6); c.rotation.set(Math.sin(a) * tl * 0.5, 0, Math.cos(a) * tl * 0.5); g.add(c); });
  const L = new THREE.PointLight('#a7f3d0', 4, 4); L.position.set(0, 1.6, 0.8); g.add(L);
  ctx.anim((dt, t) => { ms.forEach(([m, ei, i]) => m.emissiveIntensity = ei * (0.35 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.4 + i)))); L.color.setHSL((t * 0.05) % 1, 0.6, 0.6); });
  return { g, h: 2.4, r: 1.2 };
};
const PT = 'H,,,,,,,,,,,,,,,,,He|Li,Be,,,,,,,,,,,B,C,N,O,F,Ne|Na,Mg,,,,,,,,,,,Al,Si,P,S,Cl,Ar|K,Ca,Sc,Ti,V,Cr,Mn,Fe,Co,Ni,Cu,Zn,Ga,Ge,As,Se,Br,Kr|Rb,Sr,Y,Zr,Nb,Mo,Tc,Ru,Rh,Pd,Ag,Cd,In,Sn,Sb,Te,I,Xe|Cs,Ba,La,Hf,Ta,W,Re,Os,Ir,Pt,Au,Hg,Tl,Pb,Bi,Po,At,Rn|,,Ac,,,U';
const KZ_EL = ['U', 'Cr', 'Cu', 'Zn', 'Pb', 'Au', 'Fe', 'P', 'W', 'Ti', 'Mn', 'Ag'];
B.periodic = (ctx) => {
  const g = new THREE.Group();
  const tx = canvasTex(1800, 1100, (c, w, h) => {
    c.fillStyle = '#0b2a24'; c.fillRect(0, 0, w, h); c.fillStyle = '#f0d58e'; c.textAlign = 'center'; c.font = '700 70px Cormorant Garamond, Georgia, serif'; c.fillText('Қазақстан жер қойнауы · Менделеев кестесі', w / 2, 92);
    const cw = 92, ch = 118, x0 = (w - cw * 18) / 2, y0 = 140;
    PT.split('|').forEach((row, ri) => row.split(',').forEach((el, ci) => { if (!el) return; const x = x0 + ci * cw, y = y0 + ri * ch + (ri === 6 ? 24 : 0); const kz = KZ_EL.includes(el);
      c.fillStyle = kz ? '#f2c14e' : 'rgba(255,255,255,.08)'; if (kz) { c.shadowColor = '#f2c14e'; c.shadowBlur = 28; } c.fillRect(x + 4, y + 4, cw - 8, ch - 8); c.shadowBlur = 0;
      c.fillStyle = kz ? '#1d1606' : '#cfe2dc'; c.font = `${kz ? 800 : 600} 40px Inter, Arial`; c.fillText(el, x + cw / 2, y + ch / 2 + 14); }));
    c.fillStyle = '#cfe2dc'; c.font = '500 34px Inter, Arial'; c.textAlign = 'left'; c.fillText('Алтынмен белгіленгені — Қазақстанда өндірілетін маңызды элементтер', 70, h - 44);
  });
  const panel = mesh(new THREE.BoxGeometry(4.4, 2.7, 0.12), [std('#c9a24a', { m: 1 }), std('#c9a24a', { m: 1 }), std('#c9a24a', { m: 1 }), std('#c9a24a', { m: 1 }), new THREE.MeshStandardMaterial({ map: tx, emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: 0.45, roughness: 0.5 }), new THREE.MeshStandardMaterial({ map: tx, emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: 0.3, roughness: 0.5 })], 0, 2.0, 0);
  g.add(panel); for (const s of [-1, 1]) g.add(box(0.12, 0.7, 0.3, GOLD(), s * 1.9, 0.35, 0));
  const tiles = [];
  ['U', 'Cr', 'Cu', 'Au', 'P'].forEach((el, i) => { const t = canvasTex(128, 128, (c, w) => { c.fillStyle = '#f2c14e'; c.fillRect(0, 0, w, w); c.fillStyle = '#1d1606'; c.font = '800 62px Inter, Arial'; c.textAlign = 'center'; c.fillText(el, 64, 86); });
    const m = mesh(new THREE.BoxGeometry(0.42, 0.42, 0.08), [GOLD(), GOLD(), GOLD(), GOLD(), new THREE.MeshStandardMaterial({ map: t, metalness: 0.5, roughness: 0.3 }), GOLD()], -1.6 + i * 0.8, 0.75, 0.9); tiles.push(m); g.add(m); });
  ctx.anim((dt, t) => tiles.forEach((m, i) => { m.position.y = 0.85 + Math.sin(t * 1.5 + i) * 0.1; m.rotation.y = Math.sin(t * 0.8 + i) * 0.4; }));
  return { g, h: 3.4, r: 2.2, ped: false, noScale: true };
};
B.mine = (ctx) => {
  const g = new THREE.Group();
  const tx = strataTex([['#5f8a3e', 0.08], ['#c2a26a', 0.16], ['#9b7b58', 0.18], ['#b9b3a2', 0.18], ['#8a3b2a', 0.16], ['#5b5560', 0.24]], 512, 384, (c, w, h) => {
    c.fillStyle = '#1b1a1a'; c.fillRect(240, 0, 34, h * 0.86); c.fillRect(274, h * 0.45, 210, 30); c.fillRect(40, h * 0.68, 200, 30); c.fillRect(274, h * 0.8, 160, 26);
    c.fillStyle = 'rgba(242,193,78,.9)'; for (let i = 0; i < 40; i++) c.fillRect(Math.random() * w, h * 0.42 + Math.random() * h * 0.16, 4, 4); });
  g.add(mesh(new THREE.BoxGeometry(3.2, 2.4, 1), [std('#6b5a4a'), std('#6b5a4a'), std('#5f8a3e'), std('#6b5a4a'), std('#fff', { map: tx, r: 0.9 }), std('#6b5a4a')], 0, 1.2, 0));
  const cage = box(0.16, 0.24, 0.1, std('#f2c14e', { m: 0.6, e: '#7a5500', ei: 0.4 }), -0.12, 1.5, 0.55); g.add(cage);
  const cart = box(0.28, 0.13, 0.1, std('#b45309', { m: 0.5 }), 0.4, 1.23, 0.55); g.add(cart);
  const fr = std('#4b5563', { m: 0.7, r: 0.4 });
  for (const s of [-1, 1]) { const l = box(0.06, 1.2, 0.06, fr, -0.12 + s * 0.28, 2.95, 0.25); l.rotation.z = -s * 0.2; g.add(l); }
  const wheel = mesh(new THREE.TorusGeometry(0.18, 0.03, 8, 24), fr, -0.12, 3.5, 0.25); g.add(wheel);
  ctx.anim((dt, t) => { cage.position.y = 1.2 + (0.5 + 0.5 * Math.sin(t * 0.7)) * 1.1; wheel.rotation.z = t * 2; cart.position.x = 0.25 + (0.5 + 0.5 * Math.sin(t * 0.9)) * 1.0; });
  return { g, h: 3.6, r: 1.7, ped: false };
};

// ---- 5. Ғарыш ----
B.orrery = (ctx) => {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(1.0, 1.15, 0.15, 40), std('#1e1b4b', { m: 0.5, r: 0.3 }), 0, 0.08, 0), mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.45, 10), GOLD(), 0, 0.8, 0));
  const top = new THREE.Group(); top.position.y = 1.6; g.add(top);
  top.add(mesh(new THREE.SphereGeometry(0.3, 32, 20), new THREE.MeshBasicMaterial({ color: '#ffb02e' })));
  const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('255,180,60'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); gl.scale.setScalar(1.4); top.add(gl);
  top.add(new THREE.PointLight('#ffd27a', 6, 6));
  const P = [[0.52, 0.045, '#a8a29e'], [0.72, 0.07, '#e9c46a'], [0.95, 0.075, '#3b82f6'], [1.16, 0.06, '#c2410c'], [1.5, 0.17, '#d9a066'], [1.86, 0.14, '#e3c58b'], [2.12, 0.1, '#7dd3fc'], [2.36, 0.1, '#3b5bdb']];
  const pl = P.map(([r, s, c], i) => { const o = mesh(new THREE.SphereGeometry(s, 20, 14), std(c, { r: 0.6 })); top.add(o);
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.006, r + 0.006, 96), new THREE.MeshBasicMaterial({ color: '#f0d58e', transparent: true, opacity: 0.35, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; top.add(ring);
    if (i === 5) { const sr = new THREE.Mesh(new THREE.RingGeometry(s * 1.3, s * 2.1, 40), std('#e8d6a8', { ds: true, t: true, op: 0.85 })); sr.rotation.x = -Math.PI / 2 + 0.4; o.add(sr); }
    if (i === 2) { const moon = mesh(new THREE.SphereGeometry(0.022, 10, 8), std('#ddd')); moon.position.x = 0.13; o.add(moon); o.userData.moon = moon; }
    return { o, r, w: 0.9 / Math.pow(r, 1.5), a: i * 1.3 }; });
  ctx.anim((dt) => pl.forEach(p => { p.a += dt * p.w; p.o.position.set(Math.cos(p.a) * p.r, 0, -Math.sin(p.a) * p.r); p.o.rotation.y += dt; }));
  return { g, h: 2.0, r: 2.4, ped: false };
};
B.rocket = (ctx) => {
  const g = new THREE.Group();
  g.add(box(1.6, 0.25, 1.6, std('#6b7280', { r: 0.8 }), 0, 0.125, 0));
  const tower = new THREE.Group(); const tm = std('#b91c1c', { m: 0.4 }); for (const [x, z] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) tower.add(box(0.05, 3.4, 0.05, tm, x, 1.95, z)); for (let y = 0.5; y < 3.6; y += 0.4) tower.add(box(0.34, 0.03, 0.34, tm, 0, y, 0)); tower.position.set(-0.65, 0, -0.1); g.add(tower);
  const rk = fit(M.rocket(), 3.0, 'h'); rk.position.y = 0.25; g.add(rk);
  const flame = mesh(new THREE.ConeGeometry(0.16, 0.8, 16), new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); flame.rotation.x = Math.PI; flame.castShadow = false; rk.add(flame); flame.position.y = -0.4;
  const smoke = []; for (let i = 0; i < 26; i++) { const s = mesh(new THREE.SphereGeometry(0.18, 10, 8), std('#e5e7eb', { t: true, op: 0.6, r: 1 })); s.castShadow = false; s.visible = false; g.add(s); smoke.push({ s, v: V3((Math.random() - 0.5) * 0.9, Math.random() * 0.2, (Math.random() - 0.5) * 0.9), age: Math.random() }); }
  ctx.anim((dt, t) => { const k = t % 16; let y = 0.25, fl = 0;
    if (k > 3 && k < 4.5) fl = (k - 3) / 1.5; if (k >= 4.5 && k < 10) { const u = k - 4.5; y = 0.25 + 0.25 * u * u; fl = 1; }
    rk.position.y = y; rk.visible = k < 9.6; flame.visible = fl > 0; flame.scale.set(1, fl * (1 + Math.random() * 0.3), 1);
    for (const p of smoke) { p.s.visible = fl > 0 && k < 9; if (!p.s.visible) continue; p.age += dt * 0.6; if (p.age > 1) { p.age = 0; p.s.position.set(0, 0.3, 0); } p.s.position.addScaledVector(p.v, dt); p.s.scale.setScalar(0.5 + p.age * 1.8); p.s.material.opacity = 0.6 * (1 - p.age); } });
  return { g, h: 3.6, r: 1.0, ped: false };
};
B.pendulum = (ctx) => {
  const g = new THREE.Group(), L = H - 0.15 - 1.0;
  const tx = canvasTex(512, 512, (c, w) => { c.fillStyle = '#efe8da'; c.fillRect(0, 0, w, w); c.strokeStyle = '#4338ca'; c.fillStyle = '#4338ca'; c.textAlign = 'center'; c.font = '600 22px Inter';
    for (let d = 0; d < 360; d += 5) { const a = d * Math.PI / 180, r0 = d % 30 ? 225 : 205; c.lineWidth = d % 30 ? 2 : 4; c.beginPath(); c.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0); c.lineTo(256 + Math.cos(a) * 245, 256 + Math.sin(a) * 245); c.stroke(); if (d % 30 === 0) c.fillText(d + '°', 256 + Math.cos(a) * 180, 264 + Math.sin(a) * 180); }
    c.lineWidth = 3; c.beginPath(); c.arc(256, 256, 250, 0, TAU); c.stroke(); });
  const base = mesh(new THREE.CylinderGeometry(1.75, 1.85, 0.2, 64), [std('#c9a24a', { m: 1 }), std('#fff', { map: tx }), std('#c9a24a')], 0, 0.1, 0); g.add(base);
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; g.add(mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.18, 8), std('#b91c1c'), Math.cos(a) * 1.5, 0.29, Math.sin(a) * 1.5)); }
  const plane = new THREE.Group(); plane.position.y = H - 0.15; g.add(plane);
  const arm = new THREE.Group(); plane.add(arm);
  const wire = mesh(new THREE.CylinderGeometry(0.008, 0.008, L, 4), std('#555'), 0, -L / 2, 0); arm.add(wire);
  arm.add(mesh(new THREE.SphereGeometry(0.26, 32, 20), std('#b87333', { m: 0.9, r: 0.25 }), 0, -L, 0));
  arm.add(mesh(new THREE.ConeGeometry(0.06, 0.18, 12), std('#b87333', { m: 0.9 }), 0, -L - 0.3, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 16), GOLD(), 0, H - 0.1, 0));
  const T = TAU * Math.sqrt(L / 9.8);
  ctx.anim((dt, t) => { arm.rotation.z = 0.17 * Math.sin(t * TAU / T); plane.rotation.y = t * 0.06; });
  return { g, h: 2.2, r: 1.8, ped: false, noScale: true, fy: 1.0 };
};
B.seasons = (ctx) => {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(2.0, 2.1, 0.12, 48), std('#1e1b4b', { m: 0.4, r: 0.35 }), 0, 0.06, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.25, 10), GOLD(), 0, 0.68, 0));
  const sun = mesh(new THREE.SphereGeometry(0.28, 28, 18), new THREE.MeshBasicMaterial({ color: '#ffc04d' }), 0, 1.35, 0); sun.castShadow = false; g.add(sun);
  const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('255,190,80'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); gl.scale.setScalar(1.3); gl.position.y = 1.35; g.add(gl);
  const L = new THREE.PointLight('#fff1c9', 8, 5, 1.5); L.position.y = 1.35; g.add(L);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.49, 1.51, 96), new THREE.MeshBasicMaterial({ color: '#f0d58e', transparent: true, opacity: 0.5, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 1.35; g.add(ring);
  const tilt = new THREE.Group(); tilt.rotation.z = THREE.MathUtils.degToRad(23.5); g.add(tilt);
  const earth = mesh(new THREE.SphereGeometry(0.2, 32, 20), std('#fff', { map: kzTex(512, 256), r: 0.6 })); tilt.add(earth); tilt.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.6, 6), GOLD()));
  [['Маусым · жаз', 0], ['Қыркүйек', Math.PI / 2], ['Желтоқсан · қыс', Math.PI], ['Наурыз', Math.PI * 1.5]].forEach(([s, a]) => { const t = textSprite(s, 0.17, { color: '#e0e7ff', bg: 'rgba(30,27,75,.85)', font: 'Inter, Arial' }); t.position.set(Math.cos(a) * 1.95, 1.75, -Math.sin(a) * 1.95); g.add(t); });
  let th = 0; ctx.anim((dt) => { th += dt * 0.25; tilt.position.set(Math.cos(th) * 1.5, 1.35, -Math.sin(th) * 1.5); earth.rotation.y += dt * 1.5; });
  return { g, h: 2.1, r: 2.1, ped: false };
};

// ---- 6. Тәуелсіздік ----
function flagTex() {
  return canvasTex(1200, 600, (c, w, h) => {
    c.fillStyle = '#00afca'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fec50c'; c.strokeStyle = '#fec50c'; c.lineWidth = 7;
    for (let y = 18; y < h; y += 72) { horn(c, 52, y + 36, 26, 0); horn(c, 52, y + 36, 26, Math.PI); }
    const cx = 600, cy = 250; c.beginPath(); c.arc(cx, cy, 82, 0, TAU); c.fill();
    for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, a1 = a - 0.05, a2 = a + 0.05; c.beginPath(); c.moveTo(cx + Math.cos(a1) * 100, cy + Math.sin(a1) * 100); c.lineTo(cx + Math.cos(a) * 150, cy + Math.sin(a) * 150); c.lineTo(cx + Math.cos(a2) * 100, cy + Math.sin(a2) * 100); c.fill(); }
    c.beginPath(); c.moveTo(600, 430); c.bezierCurveTo(520, 380, 430, 395, 360, 365); c.bezierCurveTo(430, 425, 520, 445, 585, 460); c.lineTo(600, 500); c.lineTo(615, 460);
    c.bezierCurveTo(680, 445, 770, 425, 840, 365); c.bezierCurveTo(770, 395, 680, 380, 600, 430); c.fill();
  });
}
B.flag = (ctx) => {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.25, 32), MARBLE(), 0, 0.125, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.04, 0.055, 4.8, 12), std('#d1d5db', { m: 0.9, r: 0.25 }), -1.25, 2.4, 0), mesh(new THREE.SphereGeometry(0.09, 16, 12), GOLD(), -1.25, 4.85, 0));
  const geo = new THREE.PlaneGeometry(2.4, 1.2, 40, 20), base = geo.attributes.position.array.slice();
  const fl = mesh(geo, new THREE.MeshStandardMaterial({ map: flagTex(), side: THREE.DoubleSide, roughness: 0.7 }), -0.03, 4.1, 0); g.add(fl);
  ctx.anim((dt, t) => { const p = geo.attributes.position.array; for (let i = 0; i < p.length; i += 3) { const x = base[i] + 1.2; p[i + 2] = Math.sin(x * 2.6 - t * 3.2) * 0.09 * x + Math.sin(base[i + 1] * 3 + t * 2) * 0.02 * x; } geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); });
  return { g, h: 4.9, r: 1.4, ped: false, fy: 3.4 };
};
function pillar(year, top, ctx) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.6, 0.65, 0.15, 32), GOLD(), 0, 0.075, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.9, 32), std('#cffafe', { t: true, op: 0.35, m: 0.2, r: 0.05 }), 0, 1.1, 0));
  const core = mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.85, 16), std('#22d3ee', { e: '#06b6d4', ei: 1.4 }), 0, 1.1, 0); g.add(core);
  g.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 32), GOLD(), 0, 2.08, 0));
  const t = textSprite(String(year), 0.42); t.position.set(0, 3.15, 0); g.add(t);
  const o = top(); o.position.y = 2.15; g.add(o);
  ctx.anim((dt, tt) => { o.rotation.y += dt * 0.6; core.material.emissiveIntensity = 1 + 0.6 * Math.sin(tt * 2 + year); });
  return { g, h: 3.4, r: 0.7, ped: false };
}
B.y1991 = (ctx) => pillar(1991, () => { const s = mesh(new THREE.ExtrudeGeometry(starShape(0.32, 0.14), { depth: 0.08, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }), GOLD(), 0, 0.4, 0); return s; }, ctx);
B.y1993 = (ctx) => pillar(1993, () => { const c = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 40), GOLD(), 0, 0.38, 0); c.rotation.x = Math.PI / 2; const w = new THREE.Group(); w.add(c); return w; }, ctx);
B.y1995 = (ctx) => pillar(1995, () => { const w = new THREE.Group(); w.add(box(0.42, 0.55, 0.1, std('#1e40af', { r: 0.5 }), 0, 0.35, 0), box(0.2, 0.2, 0.11, GOLD(), 0, 0.4, 0)); return w; }, ctx);
B.y1997 = (ctx) => pillar(1997, () => fit(M.bayterek(), 0.95, 'h'), ctx);
B.y2017 = (ctx) => pillar(2017, () => { const w = new THREE.Group(); w.add(mesh(new THREE.SphereGeometry(0.36, 32, 20), std('#bae6fd', { m: 0.9, r: 0.08, t: true, op: 0.8 }), 0, 0.4, 0), mesh(new THREE.SphereGeometry(0.37, 16, 10), new THREE.MeshBasicMaterial({ color: '#0ea5e9', wireframe: true }), 0, 0.4, 0)); return w; }, ctx);
B.y2026 = (ctx) => pillar(2026, () => { const w = new THREE.Group(); const s = textSprite('35', 0.85, { color: '#f2c14e' }); s.position.y = 0.45; w.add(s); return w; }, ctx);

// ---- 7. Экология ----
B.aral = (ctx) => {
  const g = new THREE.Group();
  const sand = canvasTex(512, 512, (c, w) => { c.fillStyle = '#d8c08a'; c.fillRect(0, 0, w, w); for (let i = 0; i < 1600; i++) { c.fillStyle = `rgba(255,255,255,${Math.random() * 0.4})`; c.fillRect(Math.random() * w, Math.random() * w, 3, 3); } });
  g.add(mesh(new THREE.CylinderGeometry(1.95, 2.05, 0.4, 56), std('#fff', { map: sand, r: 1 }), 0, 0.2, 0));
  const wm = std('#2b86c5', { r: 0.12, m: 0.3, e: '#0b3b8a', ei: 0.25 });
  const south = mesh(new THREE.CircleGeometry(1, 48), wm, 0.15, 0.41, 0.35); south.rotation.x = -Math.PI / 2; g.add(south);
  const north = mesh(new THREE.CircleGeometry(0.5, 40), wm, -0.25, 0.415, -0.95); north.rotation.x = -Math.PI / 2; g.add(north);
  const dam = box(0.5, 0.08, 0.06, GOLD(), -0.15, 0.45, -0.45); g.add(dam);
  const wrecks = []; for (let i = 0; i < 3; i++) { const w = box(0.22, 0.07, 0.07, std('#7c2d12', { m: 0.4 }), 0.6 + i * 0.25 - 0.3, 0.44, 0.1 + i * 0.35); w.rotation.y = i; wrecks.push(w); g.add(w); }
  const lab = textSprite('1960', 0.36, { color: '#0f5c4d', bg: 'rgba(251,248,241,.92)', font: 'Inter, Arial' }); lab.position.set(0, 1.4, 0); g.add(lab);
  const setLab = (s) => { if (lab.userData.s === s) return; lab.userData.s = s; const c = lab.userData.canvas, x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.fillStyle = 'rgba(251,248,241,.92)'; x.beginPath(); x.roundRect(4, 4, c.width - 8, c.height - 8, 30); x.fill(); x.fillStyle = '#0f5c4d'; x.font = '700 72px Inter, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, c.width / 2, c.height / 2 + 4); lab.material.map.needsUpdate = true; };
  ctx.anim((dt, t) => { const k = t % 26; let sS, nS, y;
    if (k < 12) { const u = k / 12; sS = 1 - 0.68 * u; nS = 1 - 0.35 * u; y = u < 0.33 ? '1960' : u < 0.66 ? '1985' : '2000'; }
    else if (k < 14) { sS = 0.32; nS = 0.65; y = '2005 · Көкарал'; }
    else if (k < 21) { const u = (k - 14) / 7; sS = 0.32; nS = 0.65 + 0.35 * u; y = 'Солтүстік Арал толуда'; }
    else { sS = 0.32; nS = 1; y = '2026'; }
    south.scale.set(1.25 * sS, 1.0 * sS, 1); north.scale.setScalar(nS); dam.visible = k >= 12; wrecks.forEach((w, i) => w.visible = sS < 0.85 - i * 0.12); setLab(y); });
  return { g, h: 1.8, r: 2.0 };
};
B.energy = (ctx) => {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(2.0, 2.1, 0.15, 48), std('#7fa35a', { r: 1 }), 0, 0.075, 0));
  const rot = []; [[-1.1, -0.7], [0, -1.15], [1.1, -0.7]].forEach(([x, z]) => { const wt = M.windTurbine(80); const w = fit(wt, 2.7, 'h'); w.position.set(x, 0.15, z); g.add(w); rot.push(wt.userData.rotor); });
  const sf = fit(M.solarField(3, 5, 7), 1.7, 'w'); sf.position.set(-0.45, 0.15, 0.8); g.add(sf);
  const house = new THREE.Group(); house.add(box(0.45, 0.35, 0.4, std('#f5f0e6'), 0, 0.33, 0)); const roof = mesh(new THREE.ConeGeometry(0.36, 0.25, 4), std('#b45309'), 0, 0.62, 0); roof.rotation.y = Math.PI / 4; house.add(roof); house.add(box(0.12, 0.1, 0.02, std('#fde68a', { e: '#f59e0b', ei: 1.2 }), 0.08, 0.36, 0.21)); house.position.set(1.0, 0, 0.8); g.add(house);
  ctx.anim((dt) => rot.forEach(r => r.rotation.z += dt * 1.8));
  return { g, h: 2.9, r: 2.0, ped: false };
};
B.recycle = (ctx) => {
  const g = new THREE.Group();
  const bins = [['#facc15', 'Пластик'], ['#3b82f6', 'Қағаз'], ['#22c55e', 'Шыны'], ['#9ca3af', 'Металл']];
  const items = [];
  bins.forEach(([c, n], i) => { const x = -1.35 + i * 0.9; g.add(box(0.62, 0.85, 0.6, std(c, { r: 0.5 }), x, 0.425, 0), box(0.66, 0.06, 0.64, std('#1f2937'), x, 0.88, 0));
    const t = textSprite(n, 0.2, { color: '#111827', bg: 'rgba(255,255,255,.92)', font: 'Inter, Arial' }); t.position.set(x, 1.15, 0.3); g.add(t);
    const geo = [new THREE.CylinderGeometry(0.06, 0.07, 0.28, 12), new THREE.BoxGeometry(0.24, 0.02, 0.18), new THREE.CylinderGeometry(0.08, 0.08, 0.2, 12), new THREE.CylinderGeometry(0.06, 0.06, 0.16, 12)][i];
    const m = mesh(geo, [std('#7dd3fc', { t: true, op: 0.7 }), std('#f8fafc'), std('#4ade80', { t: true, op: 0.7 }), std('#cbd5e1', { m: 1, r: 0.3 })][i], x, 2, 0); g.add(m); items.push({ m, x, ph: i * 0.6 }); });
  ctx.anim((dt, t) => items.forEach(it => { const k = ((t * 0.45 + it.ph) % 1); it.m.position.y = 2.3 - k * 1.55; it.m.rotation.set(t * 2 + it.ph, t, 0); it.m.visible = k < 0.97; }));
  return { g, h: 2.4, r: 1.9, ped: false };
};
function leafTree(ctx, leafCols, ribbons) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.9, 1.0, 0.2, 32), MARBLE(), 0, 0.1, 0));
  const bark = std('#6b4a2b', { r: 0.9 });
  g.add(mesh(new THREE.CylinderGeometry(0.1, 0.2, 1.8, 10), bark, 0, 1.1, 0));
  for (let i = 0; i < 4; i++) { const b = mesh(new THREE.CylinderGeometry(0.04, 0.08, 1.0, 6), bark, Math.cos(i * 1.6) * 0.25, 2.1, Math.sin(i * 1.6) * 0.25); b.rotation.set(Math.sin(i * 1.6) * 0.7, 0, -Math.cos(i * 1.6) * 0.7); g.add(b); }
  const leaves = [], geo = new THREE.IcosahedronGeometry(0.09, 0);
  for (let i = 0; i < 150; i++) { const u = Math.random(), v = Math.random(), th = u * TAU, ph = Math.acos(2 * v - 1) * 0.8; const r = 0.9 + Math.random() * 0.25;
    const col = leafCols[i % leafCols.length]; const m = std(col, { e: col, ei: 0.3, r: 0.5, flat: true });
    const l = mesh(geo, m, Math.sin(ph) * Math.cos(th) * r, 2.75 + Math.cos(ph) * r * 0.7, Math.sin(ph) * Math.sin(th) * r); leaves.push(l); g.add(l); }
  if (ribbons) for (let i = 0; i < 10; i++) { const a = i * 0.63; const rb = mesh(new THREE.PlaneGeometry(0.05, 0.45), std(['#ef4444', '#3b82f6', '#f2c14e', '#22c55e', '#ffffff'][i % 5], { ds: true }), Math.cos(a) * 0.75, 2.2, Math.sin(a) * 0.75); rb.castShadow = false; g.add(rb); }
  ctx.anim((dt, t) => leaves.forEach((l, i) => l.material.emissiveIntensity = 0.2 + 0.5 * Math.max(0, Math.sin(t * 1.5 - l.position.y * 2 + i * 0.05))));
  return g;
}
B.adal = (ctx) => ({ g: leafTree(ctx, ['#22c55e', '#16a34a', '#84cc16', '#f2c14e']), h: 3.8, r: 1.2, ped: false });

// ---- 8. Бәйтерек шары ----
B.panorama = () => {
  const g = new THREE.Group(), m = GOLD();
  g.add(mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.12, 24), m, 0, 0.06, 0), mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.2, 12), m, 0, 0.7, 0));
  const head = new THREE.Group(); head.position.y = 1.4; head.rotation.x = -0.15;
  head.add(box(0.5, 0.3, 0.4, std('#0f5c4d', { m: 0.5, r: 0.35 }), 0, 0, 0));
  for (const s of [-1, 1]) { const tb = mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.4, 16), m, s * 0.13, 0, 0.35); tb.rotation.x = Math.PI / 2; head.add(tb); }
  g.add(head);
  return { g, h: 1.8, r: 0.6 };
};
B.digital = (ctx) => {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(1.2, 1.3, 0.15, 48), std('#0b2a3a', { m: 0.5 }), 0, 0.075, 0));
  const ring = mesh(new THREE.TorusGeometry(1.1, 0.03, 8, 64), std('#22d3ee', { e: '#22d3ee', ei: 2 }), 0, 0.17, 0); ring.rotation.x = Math.PI / 2; g.add(ring);
  const holo = new THREE.Group(); holo.position.y = 1.6; g.add(holo);
  holo.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 3), new THREE.MeshBasicMaterial({ color: '#67e8f9', wireframe: true, transparent: true, opacity: 0.55 })));
  holo.add(new THREE.Mesh(new THREE.SphereGeometry(0.86, 48, 24), new THREE.MeshBasicMaterial({ map: kzTex(1024, 512, '#f2c14e', '#0e3a4a'), transparent: true, opacity: 0.85 })));
  const arcs = []; for (let i = 0; i < 6; i++) { const a0 = i * 1.05, a1 = a0 + 1.2 + Math.random(); const p0 = V3(Math.cos(a0) * 0.88, 0.3 - i * 0.08, Math.sin(a0) * 0.88), p1 = V3(Math.cos(a1) * 0.88, -0.2 + i * 0.07, Math.sin(a1) * 0.88); const mid = p0.clone().add(p1).normalize().multiplyScalar(1.5);
    const tm = new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0.8 }); const a = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p0, mid, p1), 24, 0.012, 5), tm); holo.add(a); arcs.push(tm); }
  const sats = []; for (let i = 0; i < 3; i++) { const s = new THREE.Group(); s.add(box(0.1, 0.1, 0.14, std('#e5e7eb', { m: 0.8 })), box(0.42, 0.01, 0.12, std('#1d4ed8', { m: 0.6, e: '#1e3a8a', ei: 0.5 }))); holo.add(s); sats.push([s, 1.25 + i * 0.12, i * 2.1, 0.5 + i * 0.2]); }
  ctx.anim((dt, t) => { holo.rotation.y += dt * 0.25; arcs.forEach((m, i) => m.opacity = 0.3 + 0.6 * (0.5 + 0.5 * Math.sin(t * 2 + i))); sats.forEach(([s, r, ph, w]) => { const a = t * w + ph; s.position.set(Math.cos(a) * r, Math.sin(a * 0.7) * 0.4, Math.sin(a) * r); s.lookAt(0, 0, 0); }); });
  return { g, h: 2.7, r: 1.3, ped: false };
};
B.wish = (ctx) => ({ g: leafTree(ctx, ['#f2c14e', '#fde68a', '#d4ad52', '#fbbf24'], true), h: 3.8, r: 1.2, ped: false });
B.chest = (ctx) => {
  const g = new THREE.Group(), wood = std('#7a3e1d', { r: 0.6 }), gold = GOLD();
  g.add(box(1.0, 0.55, 0.65, wood, 0, 0.275, 0)); for (const x of [-0.42, 0, 0.42]) g.add(box(0.06, 0.57, 0.67, gold, x, 0.28, 0));
  const lid = new THREE.Group(); lid.position.set(0, 0.55, -0.325); g.add(lid);
  const lc = mesh(new THREE.CylinderGeometry(0.325, 0.325, 1.0, 24, 1, false, 0, Math.PI), wood, 0, 0, 0.325); lc.rotation.z = Math.PI / 2; lc.rotation.y = Math.PI / 2; lid.add(lc);
  const lock = box(0.12, 0.16, 0.05, gold, 0, 0.42, 0.34); g.add(lock);
  const glow = new THREE.PointLight('#ffd27a', 0, 3); glow.position.y = 0.8; g.add(glow);
  const coins = mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.12, 24), std('#f2c14e', { m: 1, r: 0.2, e: '#8a5a00', ei: 0.6 }), 0, 0.5, 0); g.add(coins);
  const st = { open: 0, want: 0 };
  ctx.anim((dt) => { st.open += (st.want - st.open) * Math.min(1, dt * 3); lid.rotation.x = -st.open * 1.9; glow.intensity = st.open * 6; lock.visible = st.open < 0.1; });
  g.userData.open = () => { st.want = 1; };
  return { g, h: 1.4, r: 0.8 };
};

// =================== ҚАЗЫНАЛАР ===================
function treasure(t) {
  const g = new THREE.Group(), gold = GOLD();
  if (t.type === 'book') { g.add(box(0.46, 0.1, 0.34, std(['#7a1d1d', '#1e3a8a', '#14532d'][t.id.length % 3], { r: 0.5 }), 0, 0.05, 0), box(0.42, 0.08, 0.3, std('#f8f1dc'), 0.02, 0.05, 0), box(0.2, 0.012, 0.12, gold, 0, 0.106, 0)); g.rotation.y = 0.5; }
  else if (t.type === 'formula') { const tx = canvasTex(256, 96, (c, w, h) => { c.fillStyle = '#f5ebcf'; c.fillRect(0, 0, w, h); c.fillStyle = '#5b3510'; c.font = '700 30px Inter, Arial'; c.textAlign = 'center'; c.fillText(t.t.split('.')[0].slice(0, 16), w / 2, 60); });
    const p = mesh(new THREE.PlaneGeometry(0.5, 0.2), std('#fff', { map: tx, ds: true }), 0, 0.25, 0); g.add(p); for (const s of [-1, 1]) { const r = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 10), std('#a16207'), s * 0.26, 0.25, 0); g.add(r); } g.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 4), gold, 0, 0.12, 0)); }
  else if (t.type === 'crystal') { const c = t.color || '#a78bfa'; g.add(mesh(new THREE.OctahedronGeometry(0.2, 0), std(c, { e: c, ei: 0.7, r: 0.1, m: 0.2, flat: true }), 0, 0.25, 0)); }
  else if (t.type === 'map') { const r = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 14), std('#e9d8a6', { r: 0.8 }), 0, 0.08, 0); r.rotation.z = Math.PI / 2; g.add(r); const rib = mesh(new THREE.TorusGeometry(0.075, 0.012, 6, 16), std('#b91c1c'), 0, 0.08, 0); rib.rotation.y = Math.PI / 2; g.add(rib); }
  else if (t.type === 'coin') { const c = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.035, 32), gold, 0, 0.22, 0); c.rotation.x = Math.PI / 2; g.add(c); }
  else { g.add(mesh(new THREE.ExtrudeGeometry(starShape(0.2, 0.09), { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015 }), std('#ef4444', { m: 0.3, r: 0.3, e: '#7f1d1d', ei: 0.4 }), 0, 0.25, 0)); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(0.9); s.position.y = 0.2; g.add(s);
  shadowAll(g, true, false); s.castShadow = false;
  return g;
}

// =================== ӘЛЕМ ===================
export class MuseumWorld {
  constructor(renderer, data, hooks) {
    this.renderer = renderer; this.data = data; this.hooks = hooks; this.t = 0;
    this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(renderer); this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    this.camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 3000);
    this.labels = new CSS2DRenderer(); this.labels.domElement.className = 'labels museum-labels'; this.labels.setSize(innerWidth, innerHeight); this.labels.domElement.style.display = 'none';
    document.getElementById('stage').appendChild(this.labels.domElement);
    this.controls = new OrbitControls(this.camera, this.labels.domElement);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, minDistance: 3, maxDistance: 15.5, maxPolarAngle: 1.5, minPolarAngle: 0.25, enablePan: false, rotateSpeed: 0.6 }); this.controls.enabled = false;
    this.home();
    const el = this.labels.domElement; let down = null;
    el.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
    el.addEventListener('pointerup', e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) this.pick(e); down = null; });
    this.keys = {};
    addEventListener('keydown', e => { if (!this.active || e.target.closest?.('input,textarea')) return; this.keys[e.code] = true; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault(); });
    addEventListener('keyup', e => { this.keys[e.code] = false; });
    this.root = null; this.labelsList = []; this.ex = new Map(); this.tr = new Map(); this.pickables = []; this.anim = [];
  }
  home(snap) { const cam = V3(0, 8.1, 16.9), tgt = V3(0, 0.4, 4.2); if (snap) { this.camera.position.copy(cam); this.controls.target.copy(tgt); this.tw = null; } else this.tw = { from: this.camera.position.clone(), to: cam, t0: this.controls.target.clone(), t1: tgt, k: 0 }; this.controls.maxDistance = 15.5; this.controls.minDistance = 3; }
  clear() {
    if (this.root) { this.scene.remove(this.root); disposeTree(this.root); }
    for (const l of this.labelsList) l.element.remove();
    this.labelsList = []; this.ex.clear(); this.tr.clear(); this.pickables = []; this.anim = []; this.focused = null;
    this.scene.children.slice().forEach(c => this.scene.remove(c));
  }
  async loadFloor(F, have = []) {
    this.clear(); this.F = F; const s = this.scene, top = F.id === 'top';
    const root = this.root = new THREE.Group(); s.add(root); s.environment = this.env; s.environmentIntensity = 0.8;
    s.background = new THREE.Color(top ? '#a9d3f2' : '#efe8da'); s.fog = top ? new THREE.Fog('#bcdcf3', 120, 900) : null;
    s.add(new THREE.HemisphereLight('#fffaf0', '#cbbd9f', top ? 1.1 : 0.95));
    const sun = new THREE.DirectionalLight('#fff3dc', top ? 2.2 : 1.5); sun.position.set(8, 22, 10); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 60 }); sun.shadow.bias = -0.0005; s.add(sun, sun.target);
    const tint = new THREE.PointLight(F.color, 18, 30, 1.6); tint.position.set(0, H - 1, 0); s.add(tint);
    this.buildShell(F, top);
    // экспонаттар
    const n = F.ex.length, pend = [];
    F.ex.forEach((e, i) => {
      const a = Math.PI / 2 + i * TAU / n, x = Math.cos(a) * ER, z = Math.sin(a) * ER;
      const ctx = { anim: f => this.anim.push(f), animal: (g, id, len, o) => pend.push(this.addAnimal(g, id, len, o)) };
      const b = (B[e.id] || B.panorama)(ctx);
      const hold = new THREE.Group(); hold.position.set(x, 0, z); hold.rotation.y = Math.atan2(x, z); root.add(hold);
      let y0 = 0; if (b.ped !== false) { y0 = 0.9; hold.add(cyl(1.45, 1.6, 0.9, MARBLE(), 40, 0, 0.45, 0)); const rr = mesh(new THREE.TorusGeometry(1.46, 0.04, 8, 48), GOLD(), 0, 0.9, 0); rr.rotation.x = Math.PI / 2; hold.add(rr); }
      b.g.position.y = y0; hold.add(b.g); shadowAll(b.g);
      const el = document.createElement('button'); el.className = 'mtag'; el.style.setProperty('--c', F.color); el.innerHTML = `<i>${i + 1}</i>${e.name}`;
      el.addEventListener('pointerdown', ev => ev.stopPropagation()); el.addEventListener('click', ev => { ev.stopPropagation(); this.hooks.onPick({ type: 'ex', id: e.id }); });
      const lab = new CSS2DObject(el); lab.position.set(0, y0 + b.h + 0.35, 0); hold.add(lab); this.labelsList.push(lab);
      hold.userData.pick = { type: 'ex', id: e.id }; this.pickables.push(hold);
      this.ex.set(e.id, { hold, g: b.g, h: b.h, r: b.r, y0, noScale: b.noScale, fy: b.fy, open: b.g.userData.open });
    });
    // қазыналар (әр қабатта 3)
    const fi = F.n;
    F.tr.forEach((t, j) => {
      if (have.includes(t.id)) return;
      const a = Math.PI / 2 + (2 * j + 1) * Math.PI / n + fi * 0.23, r = [16.2, 3.5, 13.6][j];
      const o = treasure(t); o.position.set(Math.cos(a) * r, 0.05, Math.sin(a) * r); o.userData.pick = { type: 'tr', id: t.id }; o.userData.base = o.position.y; o.userData.ph = j * 2;
      root.add(o); this.pickables.push(o); this.tr.set(t.id, o);
    });
    await Promise.all(pend);
    this.home(true); this.setLiftNumber(F.n);
  }
  buildShell(F, top) {
    const root = this.root;
    const floor = mesh(new THREE.CircleGeometry(R, 96), std('#fff', { map: floorTex(F.color), r: 0.25, m: 0.05 })); floor.rotation.x = -Math.PI / 2; floor.castShadow = false; root.add(floor);
    if (!top) {
      const wt = wallTex(F.color);
      root.add(mesh(new THREE.CylinderGeometry(R, R, H, 96, 1, true), new THREE.MeshStandardMaterial({ map: wt, emissive: '#ffffff', emissiveMap: wt, emissiveIntensity: 0.32, side: THREE.BackSide, roughness: 0.7 }), 0, H / 2, 0));
      const ct = ceilTex(); const ceil = mesh(new THREE.CircleGeometry(R, 96), new THREE.MeshStandardMaterial({ map: ct, emissive: '#fff8e6', emissiveMap: ct, emissiveIntensity: 0.6, side: THREE.DoubleSide }), 0, H, 0); ceil.rotation.x = Math.PI / 2; ceil.castShadow = false; root.add(ceil);
      for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.1), new THREE.MeshBasicMaterial({ map: this.bannerTex(F), transparent: true, side: THREE.DoubleSide })); const a = i * TAU / 4 + Math.PI / 4; b.position.set(Math.cos(a) * (R - 0.25), H - 1.0, Math.sin(a) * (R - 0.25)); b.lookAt(0, H - 1.0, 0); root.add(b); }
    } else {
      // алтын шар: шыны күмбез + меридиан қабырғалар, сыртта — Астана
      const glass = new THREE.Mesh(new THREE.SphereGeometry(19, 64, 32, 0, TAU, 0, 1.73), new THREE.MeshStandardMaterial({ color: '#ffe7a8', metalness: 0.6, roughness: 0.05, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })); glass.position.y = 3; root.add(glass);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(19.05, 48, 16, 0, TAU, 0, 0.62), new THREE.MeshStandardMaterial({ color: '#e9bd55', metalness: 1, roughness: 0.25, side: THREE.BackSide, emissive: '#5a3b00', emissiveIntensity: 0.4 })); cap.position.y = 3; root.add(cap);
      const gm = GOLD(); for (let i = 0; i < 28; i++) { const a = i / 28 * TAU, pts = []; for (let k = 0; k <= 16; k++) { const th = 0.6 + k / 16 * 1.13, rr = 19 * Math.sin(th); pts.push(V3(Math.cos(a + k * 0.02) * rr, 3 + 19 * Math.cos(th), Math.sin(a + k * 0.02) * rr)); } root.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.07, 5), gm)); }
      const rail = mesh(new THREE.TorusGeometry(17.4, 0.05, 8, 96), gm, 0, 1.1, 0); rail.rotation.x = Math.PI / 2; root.add(rail);
      this.city();
    }
    // орталық шыны лифт
    const shaft = new THREE.Group();
    shaft.add(mesh(new THREE.CylinderGeometry(2.3, 2.3, H, 48, 1, true), new THREE.MeshStandardMaterial({ color: '#d7eef8', metalness: 0.9, roughness: 0.05, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }), 0, H / 2, 0));
    const gm = GOLD(); for (const y of [0.06, H - 0.06, 3.2]) { const r = mesh(new THREE.TorusGeometry(2.3, 0.07, 8, 64), gm, 0, y, 0); r.rotation.x = Math.PI / 2; shaft.add(r); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; shaft.add(box(0.08, H, 0.08, gm, Math.cos(a) * 2.32, H / 2, Math.sin(a) * 2.32)); }
    shaft.add(box(2.4, 0.12, 2.4, gm, 0, 3.1, 0), box(2.4, 0.08, 2.4, gm, 0, 0.04, 0));
    for (const [x, z] of [[-1.15, -1.15], [1.15, -1.15], [-1.15, 1.15], [1.15, 1.15]]) shaft.add(box(0.07, 3.1, 0.07, gm, x, 1.55, z));
    shaft.add(box(2.3, 3.0, 0.04, std('#fff6dc', { e: '#fff1c9', ei: 0.35, t: true, op: 0.55 }), 0, 1.55, -1.15));
    this.liftTex = canvasTex(256, 128, () => { }); this.liftCanvas = this.liftTex.image;
    const disp = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshBasicMaterial({ map: this.liftTex })); disp.position.set(0, 3.75, 2.36); shaft.add(disp);
    for (const s2 of [-1, 1]) shaft.add(box(0.6, 2.7, 0.03, std('#e9cf8a', { m: 0.8, r: 0.2, t: true, op: 0.7 }), s2 * 0.31, 1.45, 1.2));
    shaft.scale.set(0.72, 1, 0.72); shaft.userData.pick = { type: 'lift' }; this.pickables.push(shaft); root.add(shaft);
    const el = document.createElement('button'); el.className = 'mtag lift'; el.innerHTML = '<i>⇅</i>Лифт'; el.addEventListener('pointerdown', ev => ev.stopPropagation()); el.addEventListener('click', ev => { ev.stopPropagation(); this.hooks.onPick({ type: 'lift' }); });
    const lab = new CSS2DObject(el); lab.position.set(0, 4.5, 2.4); shaft.add(lab); this.labelsList.push(lab);
  }
  bannerTex(F) { return this._ban && this._ban.f === F.id ? this._ban.t : (this._ban = { f: F.id, t: canvasTex(1800, 220, (c, w, h) => { c.fillStyle = F.color; c.globalAlpha = 0.92; c.fillRect(0, 0, w, h); c.globalAlpha = 1; c.strokeStyle = '#f0d58e'; c.lineWidth = 6; c.strokeRect(10, 10, w - 20, h - 20); c.fillStyle = '#fff8e6'; c.font = '700 110px Cormorant Garamond, Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(F.id === 'indep' ? 'ТӘУЕЛСІЗДІККЕ 35 ЖЫЛ · 1991–2026' : `${F.n} · ${F.title.toUpperCase()}`, w / 2, h / 2 + 6); }) }).t; }
  city() {
    const s = this.root, y = -80;
    const gr = mesh(new THREE.CircleGeometry(1400, 64), std('#9fb27a', { r: 1 }), 0, y, 0); gr.rotation.x = -Math.PI / 2; gr.castShadow = false; s.add(gr);
    const river = mesh(new THREE.PlaneGeometry(2600, 60), std('#3b82c4', { r: 0.1, m: 0.4 }), 0, y + 0.3, 160); river.rotation.x = -Math.PI / 2; river.rotation.z = 0.25; s.add(river);
    const place = (o, x, z, k = 1) => { o.scale.multiplyScalar(k); o.position.set(x, y, z); s.add(o); };
    place(M.khanShatyr(), -260, -420, 1); place(M.nurAlem(), 380, -300, 1); place(M.akorda(), 60, 420, 1.2);
    const wt = M.windowsTex(false); for (let i = 0; i < 46; i++) { const a = i / 46 * TAU, d = 230 + (i % 5) * 70; const h = 40 + (i * 37 % 90); place(M.skyscraper(h, 26, 26, i % 3, wt), Math.cos(a) * d, Math.sin(a) * d); }
  }
  setLiftNumber(n) { const c = this.liftCanvas, g = c.getContext('2d'); g.fillStyle = '#0b2a24'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#f0d58e'; g.font = '800 92px Inter, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n + ' ⇅', c.width / 2, c.height / 2 + 4); this.liftTex.needsUpdate = true; }
  async addAnimal(g, id, len, o) {
    const fa = this.data.fauna.find(f => f.id === id); if (!fa) return;
    let a; try { a = await createAnimal(fa); } catch (e) { console.warn(e); return; }
    const obj = a.obj; const bb = modelBox(obj), s = bb.getSize(V3()); obj.scale.multiplyScalar(len / Math.max(s.x, s.z, 0.01));
    g.add(obj); shadowAll(obj);
    let ang = o.phase || 0; const fly = a.flyer;
    this.anim.push((dt) => { ang += dt * o.speed; const r = o.ring; obj.position.set(Math.cos(ang) * r, (o.y ?? 0.35) + (fly ? Math.sin(ang * 3) * 0.08 : 0), -Math.sin(ang) * r);
      obj.rotation.y = Math.atan2(-Math.sin(ang) * Math.sign(o.speed), -Math.cos(ang) * Math.sign(o.speed)); a.update(dt, true, fly); });
  }
  pick(e) {
    const rc = new THREE.Raycaster(), m = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); rc.setFromCamera(m, this.camera);
    const hits = rc.intersectObjects(this.pickables, true);
    for (const h of hits) { let o = h.object; while (o && !o.userData.pick) o = o.parent; if (o) { this.hooks.onPick(o.userData.pick); return; } }
  }
  focus(id) {
    const E = this.ex.get(id); if (!E) return; this.focused = E;
    const p = E.hold.position, dir = V3(p.x, 0, p.z).normalize(), k = E.noScale ? 1 : 1.3;
    const fy = (E.fy ?? (E.y0 + E.h * 0.5)) * (E.noScale ? 1 : k * 0.92);
    const d = Math.min(7.2, Math.max(3.6, Math.max(E.r, E.h * 0.6) * k * 2.3));
    const tgt = V3(p.x, fy, p.z), cam = tgt.clone().addScaledVector(dir, d); cam.y = Math.min(H - 0.8, tgt.y + d * 0.32);
    const rr = Math.hypot(cam.x, cam.z); if (rr > R - 1) { cam.x *= (R - 1) / rr; cam.z *= (R - 1) / rr; }
    this.tw = { from: this.camera.position.clone(), to: cam, t0: this.controls.target.clone(), t1: tgt, k: this.instant ? 0.999 : 0 };
    if (this.focused && !E.noScale && this.instant) E.g.scale.setScalar(1.3);
    this.controls.minDistance = 1.5; this.controls.maxDistance = 9;
  }
  unfocus() { this.focused = null; this.home(); }
  collect(id) { const o = this.tr.get(id); if (!o) return; this.pickables = this.pickables.filter(x => x !== o); this.tr.delete(id); o.userData.fly = 0; this.flying = (this.flying || []).concat(o); }
  openChest() { this.ex.get('chest')?.open?.(); }
  enter() { this.labels.domElement.style.display = ''; this.controls.enabled = true; this.active = true; this.shift = -1; setTimeout(() => this.updateShift(), 50); }
  exit() { this.labels.domElement.style.display = 'none'; this.controls.enabled = false; this.active = false; this.keys = {}; }
  resize(w, h) { this.camera.aspect = w / h; this.labels.setSize(w, h); this.shift = -1; this.updateShift(); }
  // 3D көріністің ортасын сол жақ панельдерден оңға жылжыту
  updateShift() { const el = document.querySelector('.m-left'), card = document.getElementById('mCard'); const l = el && this.active ? el.getBoundingClientRect().right : 0; const r = card && !card.hidden && this.active ? innerWidth - card.getBoundingClientRect().left : 0; const sh = Math.round((l - r) / 2);
    if (sh === this.shift) return; this.shift = sh; this.camera.aspect = innerWidth / innerHeight; if (sh) this.camera.setViewOffset(innerWidth, innerHeight, -sh, 0, innerWidth, innerHeight); else this.camera.clearViewOffset(); this.camera.updateProjectionMatrix(); }
  update(dt) {
    this.t += dt; const t = this.t;
    if ((this._sf = (this._sf || 0) + 1) % 15 === 0) this.updateShift();
    for (const f of this.anim) f(dt, t);
    for (const [, E] of this.ex) { if (E.noScale) continue; const want = E === this.focused ? 1.3 : 1; const s = E.g.scale.x + (want - E.g.scale.x) * Math.min(1, dt * 3); E.g.scale.setScalar(s); }
    for (const [, o] of this.tr) { o.position.y = o.userData.base + 0.06 + Math.sin(t * 2 + o.userData.ph) * 0.05; o.rotation.y += dt * 0.8; }
    if (this.flying) this.flying = this.flying.filter(o => { o.userData.fly += dt; o.position.y += dt * 3; o.rotation.y += dt * 8; o.scale.setScalar(Math.max(0.01, 1 + o.userData.fly * 1.5 - o.userData.fly * o.userData.fly * 3)); if (o.userData.fly > 0.9) { this.root.remove(o); return false; } return true; });
    if (this.tw) { const w = this.tw; w.k = Math.min(1, w.k + dt / 1.1); const e = w.k * w.k * (3 - 2 * w.k); this.camera.position.lerpVectors(w.from, w.to, e); this.controls.target.lerpVectors(w.t0, w.t1, e); if (w.k >= 1) this.tw = null; }
    // пернетақтамен жүру: W/S (↑/↓) — алға/артқа, A/D (←/→) — бұрылу
    const k = this.keys, fwd = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0), turn = (k.KeyA || k.ArrowLeft ? 1 : 0) - (k.KeyD || k.ArrowRight ? 1 : 0);
    const cam = this.camera.position, tg = this.controls.target;
    if (fwd || turn) {
      this.tw = null;
      if (turn) { const o = cam.clone().sub(tg).applyAxisAngle(V3(0, 1, 0), turn * dt * 1.0); cam.copy(tg).add(o); }
      if (fwd) { const d = tg.clone().sub(cam); d.y = 0; d.normalize().multiplyScalar(fwd * dt * 5); tg.add(d); cam.add(d); }
      const tr = Math.hypot(tg.x, tg.z), tl = R - 2.5; if (tr > tl) { const f = tl / tr, dx = tg.x * (f - 1), dz = tg.z * (f - 1); tg.x += dx; tg.z += dz; cam.x += dx; cam.z += dz; }
    }
    this.controls.update();
    // қабырғадан шықпау: камераны нысанаға қарай сәулемен жақындатамыз (бағыт өзгермейді — дірілдемейді)
    const lim = R - 0.7, top = this.F?.id === 'top' ? 16 : H - 0.4, O = cam.clone().sub(tg);
    let s = 1; const a = O.x * O.x + O.z * O.z, b = 2 * (tg.x * O.x + tg.z * O.z), cc = tg.x * tg.x + tg.z * tg.z - lim * lim;
    if (a > 1e-6 && Math.hypot(cam.x, cam.z) > lim) { const q = (-b + Math.sqrt(Math.max(0, b * b - 4 * a * cc))) / (2 * a); s = Math.min(s, Math.max(0.05, q)); }
    if (O.y > 1e-6 && tg.y + O.y > top) s = Math.min(s, (top - tg.y) / O.y);
    if (O.y < -1e-6 && tg.y + O.y < 0.6) s = Math.min(s, (0.6 - tg.y) / O.y);
    if (s < 1) cam.copy(tg).addScaledVector(O, Math.max(0.05, s));
  }
  render() { if (!this.root) return; this.renderer.render(this.scene, this.camera); this.labels.render(this.scene, this.camera); }
}
