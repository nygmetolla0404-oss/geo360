import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { canvasTex, rng, mat } from './util.js';
import * as M from './models.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- fur texture ----------
const furCache = new Map();
function furTex(base, belly, pattern = 'none', seed = 1, spotColor = '#2b2116') {
  const k = [base, belly, pattern, spotColor].join();
  if (furCache.has(k)) return furCache.get(k);
  const r = rng(seed * 97 + 3);
  const t = canvasTex(512, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, base); g.addColorStop(0.55, base); g.addColorStop(0.85, belly); g.addColorStop(1, belly);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    // fur strokes
    for (let i = 0; i < 5000; i++) {
      const x = r() * w, y = r() * h, l = 3 + r() * 5;
      c.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.08)';
      c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 2, y + l); c.stroke();
    }
    if (pattern === 'rosettes' || pattern === 'spots') {
      for (let i = 0; i < (pattern === 'rosettes' ? 140 : 220); i++) {
        const x = r() * w, y = r() * h * 0.82, s = pattern === 'rosettes' ? 7 + r() * 9 : 2 + r() * 4;
        c.save(); c.translate(x, y); c.rotate(r() * 3);
        if (pattern === 'rosettes') {
          c.strokeStyle = spotColor; c.lineWidth = 3 + r() * 2;
          c.beginPath(); for (let a = 0; a < 6.2; a += 0.9 + r() * 0.5) { c.moveTo(Math.cos(a) * s, Math.sin(a) * s * 0.8); c.arc(0, 0, s, a, a + 0.6); } c.stroke();
        } else { c.fillStyle = spotColor; c.beginPath(); c.ellipse(0, 0, s, s * 0.7, 0, 0, 7); c.fill(); }
        c.restore();
      }
    }
    if (pattern === 'saddle') { c.fillStyle = 'rgba(60,40,20,.35)'; c.fillRect(0, h * 0.15, w, h * 0.25); }
    if (pattern === 'stripe') { c.fillStyle = 'rgba(40,25,15,.55)'; c.fillRect(0, h * 0.62, w, h * 0.05); }
  });
  furCache.set(k, t);
  return t;
}
function furTexAround(base, belly, pattern, seed, spotColor = '#2b2116') {
  const k = ['A', base, belly, pattern, spotColor].join();
  if (furCache.has(k)) return furCache.get(k);
  const r = rng(seed * 31 + 9), cb = new THREE.Color(base), cl = new THREE.Color(belly);
  const t = canvasTex(512, 256, (c, w, h) => {
    for (let x = 0; x < w; x++) { const u = x / w, k2 = Math.min(1, Math.max(0, (Math.abs(u - 0.5) - 0.2) / 0.18)); const col = cb.clone().lerp(cl, k2 * k2 * (3 - 2 * k2)); c.fillStyle = '#' + col.getHexString(); c.fillRect(x, 0, 1, h); }
    for (let i = 0; i < 6000; i++) { const x = r() * w, y = r() * h, l = 3 + r() * 6; c.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.09)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y + (r() - 0.5) * 2); c.stroke(); }
    if (pattern === 'rosettes' || pattern === 'spots') {
      for (let i = 0; i < (pattern === 'rosettes' ? 120 : 260); i++) {
        const x = w * (0.18 + r() * 0.64), y = r() * h, s = pattern === 'rosettes' ? 8 + r() * 9 : 2 + r() * 4;
        c.save(); c.translate(x, y); c.rotate(r() * 3);
        if (pattern === 'rosettes') { c.strokeStyle = spotColor; c.lineWidth = 3 + r() * 2; c.beginPath(); for (let a = 0; a < 6.2; a += 0.9 + r() * 0.5) { c.moveTo(Math.cos(a) * s, Math.sin(a) * s * 0.8); c.arc(0, 0, s, a, a + 0.6); } c.stroke(); }
        else { c.fillStyle = spotColor; c.beginPath(); c.ellipse(0, 0, s, s * 0.7, 0, 0, 7); c.fill(); }
        c.restore();
      }
    }
    if (pattern === 'saddle') { c.fillStyle = 'rgba(50,35,20,.35)'; c.fillRect(w * 0.38, 0, w * 0.24, h); }
    if (pattern === 'stripe') { c.fillStyle = 'rgba(40,25,15,.55)'; c.fillRect(w * 0.27, 0, w * 0.025, h); c.fillRect(w * 0.705, 0, w * 0.025, h); }
  });
  furCache.set(k, t);
  return t;
}
function furMat(spec, seed) {
  return new THREE.MeshStandardMaterial({ map: furTex(spec.color, spec.belly || spec.color, spec.pattern, seed, spec.spot), roughness: 0.92 });
}
function ell(rx, ry, rz, m, x, y, z, seg = 28) {
  const o = new THREE.Mesh(new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)), m);
  o.scale.set(rx, ry, rz); o.position.set(x, y, z); o.castShadow = true; return o;
}
function limb(r0, r1, len, m) {
  // tapered capsule hanging down from origin
  const g = new THREE.CylinderGeometry(r1, r0, len, 12, 1); g.translate(0, -len / 2, 0);
  const o = new THREE.Mesh(g, m); o.castShadow = true;
  const k = new THREE.Mesh(new THREE.SphereGeometry(r0, 12, 8), m); o.add(k);
  return o;
}
function taperTube(points, r0, r1, m, seg = 40, radial = 10, rings = 0) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, seg, 1, radial, false);
  const p = geo.attributes.position, fr = curve.computeFrenetFrames(seg, false);
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, c = curve.getPointAt(t);
    let r = r0 + (r1 - r0) * t;
    if (rings) r *= 1 + 0.12 * Math.max(0, Math.sin(t * rings * Math.PI * 2));
    for (let j = 0; j <= radial; j++) {
      const idx = i * (radial + 1) + j, v = V(p.getX(idx), p.getY(idx), p.getZ(idx)).sub(c).multiplyScalar(r).add(c);
      p.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  const o = new THREE.Mesh(geo, m); o.castShadow = true; return o;
}

// ---------- quadruped species specs (meters) ----------
const SPECS = {
  cat:    { len: 1.25, h: 0.55, w: 0.5, leg: 0.48, neck: 0.25, neckA: 0.5, head: 0.24, snout: 0.1, color: '#d9d4c8', belly: '#f2efe7', pattern: 'rosettes', spot: '#4a443a', ears: 'round', tail: 'long', thick: 1.15, paw: true, eye: '#9ec46a' },
  lynx:   { len: 1.0, h: 0.5, w: 0.42, leg: 0.6, neck: 0.22, neckA: 0.6, head: 0.22, snout: 0.09, color: '#b99a6f', belly: '#ece0c8', pattern: 'spots', spot: '#5b4128', ears: 'tuft', tail: 'stub', paw: true, eye: '#d6b84a', beard: true },
  dog:    { len: 1.15, h: 0.5, w: 0.4, leg: 0.68, neck: 0.32, neckA: 0.75, head: 0.24, snout: 0.2, color: '#8d8577', belly: '#d9d3c6', pattern: 'saddle', ears: 'pointy', tail: 'bushy', paw: true, eye: '#d9a63a' },
  bear:   { len: 1.7, h: 0.95, w: 0.9, leg: 0.6, neck: 0.25, neckA: 0.3, head: 0.34, snout: 0.16, color: '#a07a50', belly: '#8a6640', ears: 'round', tail: 'stub', paw: true, hump: 0.3, thick: 1.6, eye: '#2a1a0a', claws: true },
  saiga:  { len: 1.1, h: 0.55, w: 0.45, leg: 0.62, neck: 0.25, neckA: 0.6, head: 0.26, snout: 0.12, color: '#c9a877', belly: '#f1e7d2', ears: 'small', tail: 'short', horns: 'saiga', nose: true, eye: '#1a1208' },
  gazelle:{ len: 1.0, h: 0.45, w: 0.38, leg: 0.75, neck: 0.38, neckA: 0.95, head: 0.22, snout: 0.12, color: '#c99e66', belly: '#f6efe1', pattern: 'stripe', ears: 'long', tail: 'black', horns: 'lyre', eye: '#1a1208' },
  sheep:  { len: 1.5, h: 0.75, w: 0.62, leg: 0.8, neck: 0.32, neckA: 0.7, head: 0.3, snout: 0.15, color: '#9b7b56', belly: '#f1e9da', ears: 'small', tail: 'short', horns: 'spiral', ruff: '#efe6d6', eye: '#3a2a10' },
  goat:   { len: 1.3, h: 0.65, w: 0.52, leg: 0.72, neck: 0.32, neckA: 0.8, head: 0.28, snout: 0.14, color: '#9a8a70', belly: '#d8cdb8', ears: 'small', tail: 'short', horns: 'curved', beardG: true, eye: '#3a2a10' },
  deer:   { len: 1.9, h: 0.85, w: 0.65, leg: 1.0, neck: 0.55, neckA: 0.95, head: 0.42, snout: 0.2, color: '#8a6a48', belly: '#c4a882', ears: 'long', tail: 'short', antlers: true, mane: '#5a412a', rump: '#e5d3b0', eye: '#1a1208' },
  camel:  { len: 2.4, h: 0.9, w: 0.8, leg: 1.3, neck: 0.85, neckA: 0.35, head: 0.45, snout: 0.22, color: '#b48a5a', belly: '#c9a374', ears: 'small', tail: 'tuft', humps: 2, eye: '#1a1208', neckS: true },
  marmot: { len: 0.55, h: 0.35, w: 0.35, leg: 0.12, neck: 0.08, neckA: 0.6, head: 0.15, snout: 0.05, color: '#a8875a', belly: '#d8c098', ears: 'round', tail: 'short', paw: true, eye: '#000' }
};
const SCALE = { cat: 1, lynx: 1, dog: 1, bear: 1, saiga: 1, gazelle: 1, sheep: 1, goat: 1, deer: 1, camel: 1, marmot: 1 };

function buildQuadruped(kind, tint) {
  const s = { ...SPECS[kind] }; if (tint) s.color = tint;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const fm = furMat(s, kind.length * 13), legM = new THREE.MeshStandardMaterial({ color: '#e2e2e2', roughness: 0.9, map: furTex(s.color, s.color, s.pattern === 'rosettes' || s.pattern === 'spots' ? 'spots' : 'none', 5, s.spot) });
  const by = s.leg + s.h * 0.5, th = s.thick || 1;
  // torso: one smooth surface of revolution (rear -> chest), squashed to the body's width
  const prof = [];
  for (let i = 0; i <= 28; i++) {
    const t = i / 28, ends = Math.pow(Math.sin(Math.PI * t), 0.55);
    const r = (s.h * 0.5) * (0.12 + 0.88 * ends) * (0.92 + 0.12 * t + (s.thick ? 0.1 * Math.sin(Math.PI * t) : 0));
    prof.push(new THREE.Vector2(Math.max(0.001, r), (t - 0.5) * s.len));
  }
  const tg = new THREE.LatheGeometry(prof, 40); tg.rotateX(Math.PI / 2);
  const bodyMat = new THREE.MeshStandardMaterial({ map: furTexAround(s.color, s.belly || s.color, s.pattern, kind.length * 13, s.spot), roughness: 0.92 });
  const torso = new THREE.Mesh(tg, bodyMat); torso.scale.set((s.w / s.h) * th, 1, 1); torso.position.set(0, by, 0); torso.castShadow = true; body.add(torso);
  // shoulders / haunches give a muscular silhouette
  for (const z of [s.len * 0.3, -s.len * 0.28]) body.add(ell(s.w * 0.4 * th, s.h * 0.4, s.len * 0.17, fm, 0, by + s.h * 0.06, z));
  if (s.hump) body.add(ell(s.w * 0.4, s.hump * 0.6, s.len * 0.16, fm, 0, by + s.h * 0.45, s.len * 0.22));
  if (s.humps) for (const z of [0.2, -0.15]) body.add(ell(s.w * 0.34, 0.42, s.len * 0.13, fm, 0, by + s.h * 0.55, z * s.len));
  if (s.rump) body.add(ell(s.w * 0.38, s.h * 0.36, 0.08, mat(s.rump), 0, by + s.h * 0.05, -s.len * 0.47));
  // neck + head
  const neck = new THREE.Group(); neck.position.set(0, by + s.h * 0.2, s.len * 0.38); body.add(neck);
  const nL = s.neck + 0.05, nA = s.neckA;
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(s.w * 0.22 * th, s.w * 0.33 * th, nL, 14), fm);
  neckMesh.rotation.x = nA; neckMesh.position.set(0, Math.cos(nA) * nL / 2, Math.sin(nA) * nL / 2); neckMesh.castShadow = true; neck.add(neckMesh);
  if (s.mane) { const mn = ell(s.w * 0.27, s.w * 0.27, nL * 0.55, mat(s.mane, { r: 1 }), 0, Math.cos(nA) * nL * 0.45, Math.sin(nA) * nL * 0.45 + 0.03); mn.rotation.x = nA - Math.PI / 2; neck.add(mn); }
  if (s.ruff) { const rf = ell(s.w * 0.3, s.w * 0.3, nL * 0.5, mat(s.ruff, { r: 1 }), 0, Math.cos(nA) * nL * 0.4 - 0.05, Math.sin(nA) * nL * 0.4 + 0.05); rf.rotation.x = nA - Math.PI / 2; neck.add(rf); }
  const head = new THREE.Group(); head.position.set(0, Math.cos(nA) * nL, Math.sin(nA) * nL); neck.add(head);
  const hs = s.head;
  head.add(ell(hs * 0.62, hs * 0.6, hs * 0.75, fm, 0, 0, 0));
  const sn = ell(hs * 0.42, hs * 0.38, s.snout + hs * 0.25, fm, 0, -hs * 0.18, hs * 0.55); head.add(sn);
  head.add(ell(hs * 0.12, hs * 0.08, 0.04, mat('#1b1410', { r: 0.4 }), 0, -hs * 0.08, hs * 0.55 + s.snout + hs * 0.22, 10));
  if (s.nose) { head.add(ell(hs * 0.38, hs * 0.36, hs * 0.32, fm, 0, -hs * 0.12, hs * 0.75 + s.snout)); }
  for (const sx of [-1, 1]) {
    const eye = ell(hs * 0.1, hs * 0.1, hs * 0.07, mat(s.eye, { r: 0.1, m: 0.2 }), sx * hs * 0.45, hs * 0.12, hs * 0.42, 12); head.add(eye);
    head.add(ell(hs * 0.04, hs * 0.04, hs * 0.03, mat('#ffffff', { e: '#ffffff', ei: 0.6 }), sx * hs * 0.5, hs * 0.16, hs * 0.48, 6));
    let ear;
    if (s.ears === 'round') { ear = ell(hs * 0.2, hs * 0.2, hs * 0.08, fm, sx * hs * 0.42, hs * 0.5, -hs * 0.1, 12); }
    else {
      const el = s.ears === 'long' ? hs * 0.7 : s.ears === 'small' ? hs * 0.3 : hs * 0.45;
      ear = new THREE.Mesh(new THREE.ConeGeometry(hs * (s.ears === 'long' ? 0.16 : 0.18), el, 8), fm);
      ear.scale.z = 0.45; ear.position.set(sx * hs * 0.36, hs * 0.5 + el * 0.35, -hs * 0.15); ear.rotation.z = -sx * (s.ears === 'long' ? 0.9 : 0.35);
      if (s.ears === 'tuft') { const tf = new THREE.Mesh(new THREE.ConeGeometry(0.012, hs * 0.35, 4), mat('#1b1410')); tf.position.y = el * 0.6; ear.add(tf); }
    }
    ear.castShadow = true; head.add(ear);
  }
  if (s.beard) for (const sx of [-1, 1]) { const b = new THREE.Mesh(new THREE.ConeGeometry(hs * 0.18, hs * 0.5, 6), mat('#efe6d6', { r: 1 })); b.position.set(sx * hs * 0.5, -hs * 0.3, hs * 0.1); b.rotation.z = sx * 2.3; head.add(b); }
  if (s.beardG) { const b = new THREE.Mesh(new THREE.ConeGeometry(hs * 0.12, hs * 0.55, 6), mat('#4a3a28', { r: 1 })); b.position.set(0, -hs * 0.6, hs * 0.55); b.rotation.x = Math.PI; head.add(b); }
  // horns
  const hornM = mat('#5b4a37', { r: 0.6 }), amber = mat('#d8c48a', { r: 0.35, m: 0.1 });
  if (s.horns === 'spiral') for (const sx of [-1, 1]) {
    const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16, a = t * Math.PI * 1.55; pts.push(V(sx * (hs * 0.3 + t * hs * 0.55), hs * 0.4 + Math.sin(a) * hs * 0.7, -hs * 0.1 - Math.sin(a * 0.5) * hs * 0.4 - (1 - Math.cos(a)) * hs * 0.4 + t * hs * 0.9)); }
    head.add(taperTube(pts, hs * 0.2, hs * 0.04, mat('#bda07a', { r: 0.7 }), 48, 10, 10));
  }
  if (s.horns === 'curved') for (const sx of [-1, 1]) {
    const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(V(sx * (hs * 0.18 + t * hs * 0.25), hs * 0.4 + Math.sin(t * 2.2) * hs * 1.6, -hs * 0.1 - t * t * hs * 2.4)); }
    head.add(taperTube(pts, hs * 0.11, hs * 0.03, hornM, 40, 8, 9));
  }
  if (s.horns === 'lyre' || s.horns === 'saiga') for (const sx of [-1, 1]) {
    const L = s.horns === 'saiga' ? 0.9 : 1.1;
    const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(V(sx * (hs * 0.15 + Math.sin(t * 2.6) * hs * 0.28), hs * 0.4 + t * hs * L * 1.4, -hs * 0.1 - Math.sin(t * 1.6) * hs * 0.4 + t * t * hs * 0.4)); }
    head.add(taperTube(pts, hs * 0.07, hs * 0.02, s.horns === 'saiga' ? amber : mat('#2a2018'), 30, 8, 7));
  }
  if (s.antlers) for (const sx of [-1, 1]) {
    const main = []; for (let i = 0; i <= 10; i++) { const t = i / 10; main.push(V(sx * (hs * 0.2 + t * hs * 1.1), hs * 0.4 + t * hs * 2.4, -hs * 0.2 - Math.sin(t * 2.2) * hs * 0.9)); }
    const am = mat('#8a6d4b', { r: 0.7 });
    head.add(taperTube(main, hs * 0.08, hs * 0.03, am, 30, 8));
    for (const tt of [0.18, 0.35, 0.55, 0.75, 0.92]) {
      const p0 = new THREE.CatmullRomCurve3(main).getPointAt(tt);
      const tine = [p0, p0.clone().add(V(sx * hs * 0.1, hs * 0.35, hs * 0.5 * (tt < 0.4 ? 1 : 0.4))), p0.clone().add(V(sx * hs * 0.12, hs * 0.65, hs * 0.55 * (tt < 0.4 ? 1 : 0.2)))];
      head.add(taperTube(tine, hs * 0.05, hs * 0.015, am, 10, 6));
    }
  }
  // legs (pivot groups)
  const legs = [], lr = s.w * 0.14 * th;
  for (const [x, z, front] of [[s.w * 0.28, s.len * 0.32, 1], [-s.w * 0.28, s.len * 0.32, 1], [s.w * 0.28, -s.len * 0.3, 0], [-s.w * 0.28, -s.len * 0.3, 0]]) {
    const pv = new THREE.Group(); pv.position.set(x, s.leg + s.h * 0.15, z);
    const up = limb(lr * (front ? 1.15 : 1.4), lr * 0.85, s.leg * 0.55, legM); pv.add(up);
    const knee = new THREE.Group(); knee.position.y = -s.leg * 0.55; pv.add(knee);
    const lo = limb(lr * 0.8, lr * 0.6, s.leg * 0.55, legM); knee.add(lo);
    const foot = s.paw ? ell(lr * 1.1, lr * 0.6, lr * 1.4, legM, 0, -s.leg * 0.56, lr * 0.4, 12) : ell(lr * 0.75, lr * 0.55, lr * 0.85, mat('#2a2018', { r: 0.5 }), 0, -s.leg * 0.57, 0, 10);
    knee.add(foot);
    body.add(pv); legs.push({ pv, knee, front, ph: (front ? 0 : Math.PI) + (x > 0 ? 0 : Math.PI) });
  }
  // tail
  const tail = new THREE.Group(); tail.position.set(0, by + s.h * 0.2, -s.len * 0.47); body.add(tail);
  if (s.tail === 'long') tail.add(taperTube([V(0, 0, 0), V(0, -0.2, -0.35), V(0, -0.35, -0.75), V(0, -0.15, -1.05), V(0, 0.1, -1.15)], 0.075, 0.07, fm, 30, 10));
  else if (s.tail === 'bushy') tail.add(taperTube([V(0, 0, 0), V(0, -0.15, -0.2), V(0, -0.35, -0.38), V(0, -0.45, -0.45)], 0.07, 0.05, fm, 16, 8), ell(0.08, 0.08, 0.22, fm, 0, -0.3, -0.35));
  else if (s.tail === 'tuft') { tail.add(taperTube([V(0, 0, 0), V(0, -0.3, -0.12), V(0, -0.6, -0.15)], 0.04, 0.03, fm, 10, 6)); tail.add(ell(0.06, 0.12, 0.06, mat('#3a2a18'), 0, -0.65, -0.15)); }
  else if (s.tail === 'black') tail.add(ell(0.05, 0.12, 0.05, mat('#1b1410'), 0, -0.05, -0.04));
  else tail.add(ell(0.06, 0.07, 0.1, fm, 0, -0.02, -0.04));
  root.userData = { legs, neck, head, tail, leg: s.leg, speed: kind === 'marmot' ? 0.6 : 1.2 + s.leg };
  return root;
}

// ---------- birds ----------
const BIRDS = {
  eagle:   { body: '#4a3423', head: '#b98a4a', beak: '#e1b33a', wing: 1.0, neck: 0.12, leg: 0.15, size: 0.45, belly: '#3b2a1c', tip: '#2a1d13' },
  pelican: { body: '#f2efe8', head: '#f6f3ee', beak: '#e8a23a', wing: 1.4, neck: 0.3, leg: 0.25, size: 0.7, belly: '#eae5dc', tip: '#2a2a2a', pouch: true, crest: true },
  bustard: { body: '#b48a55', head: '#9aa3ad', beak: '#c8b28a', wing: 0.9, neck: 0.25, leg: 0.4, size: 0.5, belly: '#f2efe8', tip: '#2b2b2b', bars: true },
  crane:   { body: '#a9b0b8', head: '#2a2a2a', beak: '#c6b58a', wing: 0.85, neck: 0.5, leg: 0.75, size: 0.38, belly: '#a9b0b8', tip: '#3a3a3a', tuft: true }
};
function featherTex(c1, c2, bars) {
  return canvasTex(256, 128, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, c1); g.addColorStop(0.7, c1); g.addColorStop(1, c2);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 2;
    for (let x = 10; x < w; x += 14) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 10, h); c.stroke(); }
    if (bars) { c.fillStyle = 'rgba(40,25,10,.4)'; for (let y = 6; y < h; y += 16) c.fillRect(0, y, w * 0.7, 4); }
  });
}
function buildBird(kind) {
  const s = BIRDS[kind], root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const bm = new THREE.MeshStandardMaterial({ map: featherTex(s.body, s.belly, s.bars), roughness: 0.9 });
  const z = s.size, y0 = s.leg + z * 0.5;
  body.add(ell(z * 0.45, z * 0.42, z * 0.85, bm, 0, y0, 0));
  const neckPts = [V(0, y0 + z * 0.2, z * 0.6), V(0, y0 + z * 0.2 + s.neck * 0.7, z * 0.7 + s.neck * 0.2), V(0, y0 + z * 0.3 + s.neck, z * 0.85 + s.neck * 0.25)];
  body.add(taperTube(neckPts, z * 0.2, z * 0.14, mat(kind === 'crane' ? '#2d2d2d' : s.head), 16, 10));
  const head = new THREE.Group(); head.position.copy(neckPts[2]); body.add(head);
  head.add(ell(z * 0.2, z * 0.19, z * 0.25, mat(s.head, { r: 0.8 }), 0, 0, 0));
  const bl = kind === 'pelican' ? z * 1.5 : kind === 'crane' ? z * 0.6 : z * 0.35;
  const beak = new THREE.Mesh(new THREE.ConeGeometry(z * 0.08, bl, 8), mat(s.beak, { r: 0.4 })); beak.rotation.x = Math.PI / 2 + (kind === 'eagle' ? 0.35 : 0.1); beak.position.set(0, -z * 0.03, z * 0.2 + bl / 2); head.add(beak);
  if (s.pouch) head.add(ell(z * 0.1, z * 0.16, bl * 0.42, mat('#f0b25a', { r: 0.6 }), 0, -z * 0.15, z * 0.2 + bl * 0.45));
  if (s.crest) head.add(ell(z * 0.06, z * 0.2, z * 0.12, mat('#ffffff', { r: 1 }), 0, z * 0.18, -z * 0.1));
  if (s.tuft) for (const sx of [-1, 1]) head.add(ell(z * 0.04, z * 0.04, z * 0.32, mat('#ffffff'), sx * z * 0.12, 0, -z * 0.25));
  for (const sx of [-1, 1]) head.add(ell(z * 0.04, z * 0.04, z * 0.03, mat(kind === 'eagle' ? '#d68a1a' : '#111', { r: 0.1 }), sx * z * 0.15, z * 0.04, z * 0.1, 8));
  // wings
  const wm = new THREE.MeshStandardMaterial({ map: featherTex(s.body, s.tip, s.bars), roughness: 0.9, side: THREE.DoubleSide });
  const wings = [];
  for (const sx of [-1, 1]) {
    const pv = new THREE.Group(); pv.position.set(sx * z * 0.35, y0 + z * 0.2, z * 0.1); body.add(pv);
    const sh = new THREE.Shape(), W = s.wing * z * 2.2;
    sh.moveTo(0, z * 0.35); sh.quadraticCurveTo(W * 0.5, z * 0.5, W, z * 0.1); sh.lineTo(W * 0.95, -z * 0.25);
    for (let k = 0; k < 6; k++) sh.lineTo(W * (0.9 - k * 0.12), -z * (0.4 + (k % 2) * 0.12));
    sh.lineTo(0, -z * 0.4); sh.lineTo(0, z * 0.35);
    const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); if (sx < 0) g.scale(-1, 1, 1);
    const w = new THREE.Mesh(g, wm); w.castShadow = true; pv.add(w); wings.push({ pv, sx });
  }
  // tail fan
  const tf = new THREE.Mesh(new THREE.CircleGeometry(z * 0.45, 12, Math.PI * 1.2, Math.PI * 0.6), wm); tf.rotation.x = -Math.PI / 2; tf.position.set(0, y0 + z * 0.05, -z * 0.7); body.add(tf);
  // legs
  const legs = [];
  for (const sx of [-1, 1]) {
    const pv = new THREE.Group(); pv.position.set(sx * z * 0.15, s.leg + z * 0.15, 0); body.add(pv);
    pv.add(limb(z * 0.04, z * 0.03, s.leg + z * 0.15, mat(kind === 'eagle' ? '#e1b33a' : '#3a3a3a')));
    legs.push({ pv, knee: null, front: sx > 0, ph: sx > 0 ? 0 : Math.PI });
  }
  root.userData = { legs, wings, head, bird: true, flyer: kind === 'eagle' || kind === 'pelican', leg: s.leg, speed: 1 };
  return root;
}

// ---------- aquatic ----------
function buildSeal() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const m = new THREE.MeshStandardMaterial({ map: furTex('#8f8a80', '#c9c4b8', 'spots', 4, '#4d4a44'), roughness: 0.5, metalness: 0.1 });
  const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(new THREE.Vector2(Math.sin(t * Math.PI) * (0.32 - 0.12 * t) + 0.02, t * 1.4)); }
  const g = new THREE.LatheGeometry(pts, 24); g.rotateX(Math.PI / 2); g.translate(0, 0.32, -0.6);
  const b = new THREE.Mesh(g, m); b.castShadow = true; body.add(b);
  const head = new THREE.Group(); head.position.set(0, 0.42, 0.8); body.add(head);
  head.add(ell(0.2, 0.18, 0.22, m, 0, 0, 0)); head.add(ell(0.1, 0.08, 0.1, m, 0, -0.04, 0.18));
  for (const sx of [-1, 1]) { head.add(ell(0.045, 0.05, 0.03, mat('#050505', { r: 0.05, m: 0.4 }), sx * 0.09, 0.06, 0.16, 10));
    const fl = ell(0.06, 0.03, 0.18, m, sx * 0.3, 0.12, 0.35); fl.rotation.y = sx * 0.6; body.add(fl); }
  const tail = new THREE.Group(); tail.position.set(0, 0.3, -0.62); body.add(tail);
  for (const sx of [-1, 1]) { const f = ell(0.08, 0.025, 0.18, m, sx * 0.08, 0, -0.12); f.rotation.y = sx * 0.4; tail.add(f); }
  root.userData = { legs: [], head, tail, seal: true, speed: 0.6 };
  return root;
}
function buildFish() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const tex = canvasTex(256, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3e4a52'); g.addColorStop(0.6, '#7d8a90'); g.addColorStop(1, '#e8e4d8'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.3 });
  const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push(new THREE.Vector2(Math.max(0.005, Math.sin(Math.pow(t, 0.7) * Math.PI) * 0.16 * (1 - t * 0.5)), t * 1.6)); }
  const g = new THREE.LatheGeometry(pts, 20); g.rotateX(-Math.PI / 2); g.translate(0, 0, 0.8);
  body.add(new THREE.Mesh(g, m));
  // scutes
  const sc = mat('#d9d2bf', { r: 0.6 });
  for (let i = 0; i < 12; i++) { const z = 0.55 - i * 0.1, r = 0.16 * Math.sin(Math.pow((0.8 - z) / 1.6, 0.7) * Math.PI); const s = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.05, 4), sc); s.position.set(0, r + 0.01, z); body.add(s);
    for (const sx of [-1, 1]) { const s2 = s.clone(); s2.position.set(sx * r * 0.9, 0, z); s2.rotation.z = -sx * Math.PI / 2; body.add(s2); } }
  const tail = new THREE.Group(); tail.position.z = -0.8; body.add(tail);
  const ts = new THREE.Shape(); ts.moveTo(0, 0); ts.lineTo(-0.35, 0.28); ts.lineTo(-0.2, 0); ts.lineTo(-0.28, -0.14); ts.lineTo(0, 0);
  const tg = new THREE.ShapeGeometry(ts); tg.rotateY(Math.PI / 2); tail.add(new THREE.Mesh(tg, mat('#55626a', { ds: true })));
  for (const sx of [-1, 1]) { const f = ell(0.12, 0.01, 0.06, mat('#55626a'), sx * 0.15, -0.06, 0.45); f.rotation.z = sx * 0.4; body.add(f); }
  body.add(ell(0.02, 0.06, 0.02, mat('#d9d2bf'), 0, -0.12, 0.72));
  body.position.y = 0.3;
  root.userData = { legs: [], tail, fish: true, speed: 1 };
  return root;
}

// ---------- glTF models ----------
const loader = new GLTFLoader();
const glbCache = {};
function loadGLB(name) {
  if (!glbCache[name]) glbCache[name] = new Promise((res, rej) => {
    const b64 = window.GLB64 && window.GLB64[name];
    if (b64) { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); loader.parse(u.buffer, '', res, rej); }
    else loader.load(`assets/models/${name}.glb`, res, undefined, rej);
  });
  return glbCache[name];
}
const GLB = { horse: ['Horse', 2.3], flamingo: ['Flamingo', 1.2], stork: ['Stork', 1.0], fox: ['Fox', 0.8] };

export function isGLB(model) { return !!GLB[model]; }
// bounding box of the rest pose (morph-target geometry inflates Box3.setFromObject)
export function modelBox(obj) {
  obj.updateMatrixWorld(true);
  let bb = new THREE.Box3(), skinned = false;
  obj.traverse(c => { if (c.isSkinnedMesh) skinned = true; if (c.isMesh && !c.isSkinnedMesh && c.geometry.morphAttributes?.position) bb.union(new THREE.Box3().setFromBufferAttribute(c.geometry.attributes.position).applyMatrix4(c.matrixWorld)); else if (c.isMesh && !c.isSkinnedMesh) { c.geometry.computeBoundingBox(); bb.union(c.geometry.boundingBox.clone().applyMatrix4(c.matrixWorld)); } });
  if (skinned || bb.isEmpty()) bb = new THREE.Box3().setFromObject(obj);
  return bb;
}

// Returns { obj, update(dt, moving) } — async for glb
export async function createAnimal(fa) {
  const model = fa.model;
  if (GLB[model]) {
    const [file, len] = GLB[model];
    const gltf = await loadGLB(file);
    const obj = SkeletonUtils.clone(gltf.scene);
    obj.updateMatrixWorld(true);
    let bb = new THREE.Box3(), skinned = false;
    obj.traverse(c => { if (c.isSkinnedMesh) skinned = true; if (c.isMesh && !c.isSkinnedMesh) bb.union(new THREE.Box3().setFromBufferAttribute(c.geometry.attributes.position).applyMatrix4(c.matrixWorld)); });
    if (skinned || bb.isEmpty()) bb = new THREE.Box3().setFromObject(obj);
    const size = bb.getSize(new THREE.Vector3());
    const k = len / Math.max(size.x, size.z);
    const wrap = new THREE.Group(); obj.scale.setScalar(k); obj.position.y = -bb.min.y * k; wrap.add(obj);
    obj.traverse(c => { if (c.isMesh) { c.castShadow = true; c.frustumCulled = false; if (fa.tint) { c.material = c.material.clone(); c.material.color = new THREE.Color(fa.tint).multiplyScalar(1.6); } } });
    const mixer = new THREE.AnimationMixer(obj);
    const clips = gltf.animations;
    const walk = clips.find(c => /walk/i.test(c.name)) || clips[0];
    const idle = clips.find(c => /survey|idle/i.test(c.name));
    const aWalk = mixer.clipAction(walk); aWalk.play();
    const aIdle = idle ? mixer.clipAction(idle) : null; if (aIdle) { aIdle.play(); aIdle.weight = 0; }
    const flyer = model === 'flamingo' || model === 'stork';
    // flamingo/stork glbs are flying birds; for ground display we keep the flap slow
    if (flyer) aWalk.timeScale = 0.9;
    return { obj: wrap, glb: true, flyer, speed: model === 'horse' ? 3.2 : model === 'fox' ? 2 : 4,
      update(dt, moving) {
        if (aIdle) { aWalk.weight = moving ? 1 : 0.0; aIdle.weight = moving ? 0 : 1; }
        else aWalk.timeScale = flyer ? 0.9 : (moving ? 1 : 0.15);
        mixer.update(dt);
      } };
  }
  let obj;
  if (BIRDS[model]) obj = buildBird(model);
  else if (model === 'seal') obj = buildSeal();
  else if (model === 'fish') obj = buildFish();
  else obj = buildQuadruped(SPECS[model] ? model : 'dog', fa.tint);
  const u = obj.userData; let t = Math.random() * 10;
  return { obj, glb: false, flyer: !!u.flyer, speed: u.speed || 1.5,
    update(dt, moving, flying) {
      t += dt * (moving ? 7 : 1.5);
      for (const l of u.legs) {
        const a = moving ? Math.sin(t + l.ph) * 0.5 : 0;
        l.pv.rotation.x = a; if (l.knee) l.knee.rotation.x = moving ? Math.max(0, -Math.sin(t + l.ph + 0.8)) * 0.7 * (l.front ? 1 : -1) : 0;
      }
      if (u.wings) for (const w of u.wings) w.pv.rotation.z = flying ? Math.sin(t * 0.9) * 0.6 * w.sx : (moving ? 0.05 : -0.05) * w.sx * Math.sin(t * 0.3);
      if (u.head) u.head.rotation.y = Math.sin(t * 0.13) * (moving ? 0.1 : 0.45);
      if (u.tail) u.tail.rotation.y = Math.sin(t * (u.fish ? 1 : 0.5)) * (u.fish || u.seal ? 0.45 : 0.25);
      if (u.seal || u.fish) obj.children[0].rotation.y = Math.sin(t * 0.5) * 0.08;
    } };
}

// ---------- plants (large display models) ----------
export function createPlant(fl) {
  const vc = mat('#ffffff', { vc: true, r: 0.85 });
  const g = new THREE.Group();
  const add = (geo, s = 1) => { const m = new THREE.Mesh(geo, vc); m.scale.setScalar(s); m.castShadow = true; g.add(m); return m; };
  switch (fl.model) {
    case 'spruce': add(M.geoSpruce(), 1); break;
    case 'pine': add(M.geoPine(), 0.9); break;
    case 'birch': add(M.geoBirch(), 1); break;
    case 'apple': add(M.geoApple(), 1); break;
    case 'saxaul': add(M.geoSaxaul(), 1.6); break;
    case 'tree': add(M.geoDeciduous(fl.color || '#4f8f36'), 1); break;
    case 'grass': for (let i = 0; i < 9; i++) { const m = add(M.geoGrass('#d8d3b4'), 1.6); m.position.set((i % 3 - 1) * 0.8, 0, (Math.floor(i / 3) - 1) * 0.8); m.rotation.y = i; } break;
    case 'bush': { add(M.geoBush(fl.id === 'rosehip' ? '#4f7f3a' : (fl.color || '#6f8f3c')), 1.6); if (fl.id === 'rosehip') for (let i = 0; i < 18; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), mat('#d9314a', { r: 0.3 })); const a = i * 2.4; b.position.set(Math.cos(a) * 1.3, 0.6 + (i % 5) * 0.25, Math.sin(a) * 1.3); g.add(b); } break; }
    case 'tulip': {
      const petal = mat(fl.color, { r: 0.45, ds: true });
      for (let k = 0; k < 5; k++) {
        const fg = new THREE.Group(); fg.position.set((k - 2) * 0.55, 0, (k % 2) * 0.4);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.4, 8), mat('#3f8a2e')); stem.position.y = 0.7; fg.add(stem);
        for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10, 0, Math.PI * 0.7, 0, Math.PI * 0.62), petal); p.scale.set(1, 1.5, 0.6); p.position.y = 1.32; p.rotation.y = i * Math.PI / 3; fg.add(p); }
        for (const sx of [-1, 1]) { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), new THREE.MeshStandardMaterial({ color: '#4f8a3c', map: fl.id === 'greigii' ? canvasTex(64, 64, (c) => { c.fillStyle = '#4f8a3c'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#6b2a4a'; for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(Math.random() * 64, Math.random() * 64, 5, 3, 0, 0, 7); c.fill(); } }) : null })); lf.scale.set(0.25, 1.1, 0.08); lf.position.set(sx * 0.13, 0.4, 0); lf.rotation.z = -sx * 0.35; fg.add(lf); }
        fg.rotation.y = k; g.add(fg);
      }
      break;
    }
    default: { // flower
      const petal = mat(fl.color || '#ffffff', { r: 0.6, ds: true });
      for (let k = 0; k < 7; k++) {
        const fg = new THREE.Group(); const a = k * 0.9, r = k ? 0.6 + (k % 2) * 0.3 : 0; fg.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        const h = 0.7 + (k % 3) * 0.2;
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, h, 6), mat('#4f8a3c')); st.position.y = h / 2; fg.add(st);
        const head = new THREE.Group(); head.position.y = h; fg.add(head);
        const n = fl.id === 'edelweiss' ? 7 : 10;
        for (let i = 0; i < n; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), petal); p.scale.set(fl.id === 'edelweiss' ? 0.6 : 0.45, 0.12, 1.4); p.position.set(Math.cos(i / n * 6.28) * 0.13, 0, Math.sin(i / n * 6.28) * 0.13); p.rotation.y = -i / n * 6.28 + Math.PI / 2; head.add(p); }
        head.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), mat(fl.id === 'rhodiola' ? '#e4a020' : '#f2c230')));
        g.add(fg);
      }
    }
  }
  g.traverse(c => { if (c.isMesh) c.castShadow = true; });
  return g;
}
