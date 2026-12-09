// Киіз үй-сынып: шаңырақ, уықтар, кереге, текемет, ошақ; оқушылар шеңбер бойымен отырады, мұғалім — төрде.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { canvasTex, mat } from './util.js';

const R = 18, WALL = 4.4, ROOF = 10.4;
function ornament(c, x, y, s, col) { c.strokeStyle = col; c.lineWidth = s * .12; c.beginPath(); c.moveTo(x - s, y); c.quadraticCurveTo(x - s, y - s, x - s * .3, y - s * .7); c.quadraticCurveTo(x, y - s * .4, x, y); c.quadraticCurveTo(x, y - s * .4, x + s * .3, y - s * .7); c.quadraticCurveTo(x + s, y - s, x + s, y); c.stroke(); }
function tekemetTex() {
  return canvasTex(1024, 1024, (c, w, h) => {
    c.fillStyle = '#8f1f1f'; c.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;
    for (let k = 0; k < 6; k++) { c.strokeStyle = k % 2 ? '#f0d58e' : '#1f4f8f'; c.lineWidth = 14; c.beginPath(); c.arc(cx, cy, 120 + k * 70, 0, 7); c.stroke(); }
    for (let a = 0; a < 16; a++) { const an = a / 16 * Math.PI * 2; ornament(c, cx + Math.cos(an) * 290, cy + Math.sin(an) * 290, 34, '#f0d58e'); ornament(c, cx + Math.cos(an) * 430, cy + Math.sin(an) * 430, 26, '#f6efe0'); }
    c.fillStyle = '#1f4f8f'; c.beginPath(); c.arc(cx, cy, 95, 0, 7); c.fill();
    for (let a = 0; a < 8; a++) ornament(c, cx + Math.cos(a * .785) * 52, cy + Math.sin(a * .785) * 52, 18, '#f0d58e');
  });
}
function keregeTex() {
  return canvasTex(1024, 256, (c, w, h) => {
    c.fillStyle = '#efe5cf'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#a0632e'; c.lineWidth = 7;
    for (let x = -h; x < w + h; x += 38) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + h, h); c.stroke(); c.beginPath(); c.moveTo(x + h, 0); c.lineTo(x, h); c.stroke(); }
    c.fillStyle = '#7a4520'; for (let x = 0; x < w; x += 38) for (let y = 0; y < h; y += 38) { c.beginPath(); c.arc(x + 19, y + 19, 3.5, 0, 7); c.fill(); }
    // басқұр (өрнекті белдеу)
    c.fillStyle = '#b5302a'; c.fillRect(0, 8, w, 30); c.fillStyle = '#1e5aa8'; c.fillRect(0, 38, w, 6);
    for (let x = 0; x < w; x += 64) ornament(c, x + 32, 34, 14, '#f2c14e');
  }, [8, 1]);
}
function feltTex() { return canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#e9dcc0'; c.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { c.fillStyle = `rgba(120,90,50,${Math.random() * .08})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }, [6, 3]); }

function person(color, skin = '#e8b88f', teacher = false) {
  const g = new THREE.Group();
  const robe = new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .05 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.55, .95, 1.7, 24), robe); body.position.y = 1.05; g.add(body);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(.66, .07, 8, 24), mat('#d4ad52', { m: .8, r: .3 })); belt.rotation.x = Math.PI / 2; belt.position.y = 1.15; g.add(belt);
  const legs = new THREE.Mesh(new THREE.CapsuleGeometry(.32, 1.0, 6, 12), robe); legs.rotation.z = Math.PI / 2; legs.position.set(0, .35, .45); g.add(legs);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.44, 24, 18), new THREE.MeshStandardMaterial({ color: skin, roughness: .6 })); head.position.y = 2.25; g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(.46, 24, 12, 0, Math.PI * 2, 0, Math.PI * .5), mat('#2b1d14', { r: .7 })); hair.position.y = 2.3; hair.rotation.x = -.25; g.add(hair);
  if (teacher) { const hat = new THREE.Mesh(new THREE.CylinderGeometry(.42, .5, .45, 24), mat('#f5f0e6')); hat.position.y = 2.68; g.add(hat); const brim = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, .06, 24), mat('#1c1c1c')); brim.position.y = 2.48; g.add(brim); }
  for (const s of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.16, .8, 4, 8), robe); arm.position.set(s * .72, 1.25, .25); arm.rotation.x = -1.0; arm.rotation.z = s * .2; g.add(arm); g.userData[s < 0 ? 'armL' : 'armR'] = arm; }
  const cushion = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.2, .3, 28), mat(teacher ? '#7a1f1f' : '#1f4f8f', { r: .8 })); cushion.position.y = .15; g.add(cushion);
  const glow = new THREE.PointLight('#7dffb0', 0, 5); glow.position.y = 2.2; g.add(glow); g.userData.glow = glow;
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData.mats = []; g.traverse(o => { if (o.isMesh) g.userData.mats.push(o.material); });
  return g;
}

export class YurtWorld {
  constructor(renderer, onPick) {
    this.renderer = renderer; this.onPick = onPick; this.people = new Map(); this.t = 0;
    const s = this.scene = new THREE.Scene(); s.background = new THREE.Color('#2a1a10'); s.fog = new THREE.Fog('#2a1a10', 30, 70);
    this.camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, .1, 200); this.camera.position.set(0, 5.0, 15.6);
    this.labels = new CSS2DRenderer(); this.labels.domElement.className = 'labels yurt-labels'; this.labels.setSize(innerWidth, innerHeight); this.labels.domElement.style.display = 'none';
    document.getElementById('stage').appendChild(this.labels.domElement);
    this.controls = new OrbitControls(this.camera, this.labels.domElement); Object.assign(this.controls, { enableDamping: true, minDistance: 4, maxDistance: 17, maxPolarAngle: 1.42, enablePan: false }); this.controls.target.set(0, 1.4, -3); this.controls.enabled = false;
    this.build();
  }
  build() {
    const s = this.scene;
    s.add(new THREE.HemisphereLight('#ffe7c2', '#3b2414', .55));
    const sky = new THREE.SpotLight('#fff4dc', 120, 40, .55, .6, 1.4); sky.position.set(0, ROOF + 6, 0); sky.target.position.set(0, 0, 0); sky.castShadow = true; sky.shadow.mapSize.set(2048, 2048); s.add(sky, sky.target);
    this.fire = new THREE.PointLight('#ff9a3c', 30, 18, 1.6); this.fire.position.set(0, 1.4, 0); this.fire.castShadow = true; s.add(this.fire);
    // еден + текемет
    const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 96), mat('#6b4a2e', { r: 1 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.add(floor);
    const rug = new THREE.Mesh(new THREE.CircleGeometry(R * .82, 96), new THREE.MeshStandardMaterial({ map: tekemetTex(), roughness: .95 })); rug.rotation.x = -Math.PI / 2; rug.position.y = .02; rug.receiveShadow = true; s.add(rug);
    // кереге (тор қабырға)
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, WALL, 96, 1, true), new THREE.MeshStandardMaterial({ map: keregeTex(), side: THREE.BackSide, roughness: .9 })); wall.position.y = WALL / 2; wall.receiveShadow = true; s.add(wall);
    // уықтар
    const uyk = mat('#b4733a', { r: .6 }), N = 48, top = new THREE.Vector3(0, ROOF, 0);
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, p0 = new THREE.Vector3(Math.cos(a) * R * .99, WALL, Math.sin(a) * R * .99), p1 = new THREE.Vector3(Math.cos(a) * 2.2, ROOF - .1, Math.sin(a) * 2.2);
      const curve = new THREE.QuadraticBezierCurve3(p0, new THREE.Vector3(Math.cos(a) * R * .55, WALL + 4.4, Math.sin(a) * R * .55), p1);
      const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, .09, 6, false), uyk); m.castShadow = true; s.add(m); }
    // киіз жабын (ішкі беті)
    const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; const r = THREE.MathUtils.lerp(R * 1.01, 2.25, t), y = WALL + (ROOF - WALL) * Math.sin(t * Math.PI / 2) * .98 + .12; pts.push(new THREE.Vector2(r, y)); }
    const roof = new THREE.Mesh(new THREE.LatheGeometry(pts, 96), new THREE.MeshStandardMaterial({ map: feltTex(), side: THREE.BackSide, roughness: 1, color: '#d9c7a2' })); s.add(roof);
    // шаңырақ
    const sh = new THREE.Mesh(new THREE.TorusGeometry(2.25, .22, 12, 48), mat('#8a4f22', { r: .5 })); sh.rotation.x = Math.PI / 2; sh.position.y = ROOF; s.add(sh);
    for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.TorusGeometry(2.25, .09, 6, 32, Math.PI), mat('#8a4f22')); c.position.y = ROOF; c.rotation.y = k * Math.PI / 3; s.add(c); }
    const skyDisk = new THREE.Mesh(new THREE.CircleGeometry(2.1, 48), new THREE.MeshBasicMaterial({ color: '#bfe3ff' })); skyDisk.rotation.x = Math.PI / 2; skyDisk.position.y = ROOF + .25; s.add(skyDisk);
    // есік
    const door = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.2), new THREE.MeshStandardMaterial({ map: canvasTex(256, 340, (c, w, h) => { c.fillStyle = '#9b2c22'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f2c14e'; c.lineWidth = 8; c.strokeRect(14, 14, w - 28, h - 28); for (let y = 70; y < h; y += 100) ornament(c, w / 2, y, 50, '#f2c14e'); }) }));
    door.position.set(0, 1.6, R - .05); door.rotation.y = Math.PI; s.add(door);
    // ошақ + от
    const hearth = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, .5, 24), mat('#3a3633', { r: .9 })); hearth.position.y = .25; s.add(hearth);
    this.flames = [];
    for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(.3 + Math.random() * .2, 1.1 + Math.random() * .6, 8), new THREE.MeshBasicMaterial({ color: i % 2 ? '#ffb347' : '#ff6a1a', transparent: true, opacity: .85 })); f.position.set((Math.random() - .5) * .7, 1.0, (Math.random() - .5) * .7); s.add(f); this.flames.push(f); }
    // дастарқан + кесе, самаурын
    const dast = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, .5, 48), mat('#5a3a22', { r: .5 })); dast.position.set(0, .25, -7.6); dast.castShadow = true; s.add(dast);
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; const k = new THREE.Mesh(new THREE.CylinderGeometry(.22, .14, .22, 16), mat('#f7f3ea', { r: .2 })); k.position.set(Math.cos(a) * 1.8, .62, -7.6 + Math.sin(a) * 1.8); s.add(k); }
    const sam = new THREE.Mesh(new THREE.CylinderGeometry(.45, .6, 1.2, 24), mat('#d4ad52', { m: 1, r: .25 })); sam.position.set(0, 1.1, -7.6); s.add(sam);
    // кебеже, жүк (төрдегі сандықтар)
    for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 1.1), mat(['#7a2f1e', '#1f4f8f', '#7a2f1e'][i], { r: .6 })); b.position.set(-2.4 + i * 2.4, .55, -R + 1.1); b.castShadow = true; s.add(b);
      const t = new THREE.Mesh(new THREE.BoxGeometry(2.0, .9, 1), mat('#efe3c8')); t.position.set(-2.4 + i * 2.4, 1.55, -R + 1.1); s.add(t); }
    // домбыра
    const dom = new THREE.Group(); const bd = new THREE.Mesh(new THREE.SphereGeometry(.55, 16, 12), mat('#9b5a2a', { r: .4 })); bd.scale.set(1, 1.4, .35); dom.add(bd); const nk = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.8, .08), mat('#6b3a1a')); nk.position.y = 1.4; dom.add(nk);
    dom.position.set(R - .5, 2.4, -2); dom.rotation.set(0, -Math.PI / 2, .2); s.add(dom);
  }
  setPeople(list) { // list: [{id, name, online, teacher, color, sub}]
    const keep = new Set(list.map(p => p.id));
    for (const [id, o] of this.people) if (!keep.has(id)) { this.scene.remove(o.g); o.lab.element.remove(); this.people.delete(id); }
    const students = list.filter(p => !p.teacher); const n = Math.max(students.length, 1);
    list.forEach(p => {
      let o = this.people.get(p.id);
      if (!o) { const g = person(p.color, ['#e8b88f', '#d9a274', '#f0c9a0'][p.id.length % 3], p.teacher); const el = document.createElement('button'); el.className = 'ylab'; el.addEventListener('pointerdown', e => e.stopPropagation()); el.addEventListener('click', e => { e.stopPropagation(); this.onPick(p.id); });
        const lab = new CSS2DObject(el); lab.position.y = 3.3; g.add(lab); this.scene.add(g); o = { g, lab, ph: Math.random() * 6 }; this.people.set(p.id, o); }
      o.p = p;
      const el = o.lab.element; el.className = 'ylab ' + (p.online ? 'on' : 'off') + (p.teacher ? ' t' : ''); el.style.setProperty('--c', p.color); el.innerHTML = `<i></i>${p.name}`;
      if (p.teacher) { o.g.position.set(0, 0, -R + 4.2); o.g.rotation.y = 0; }
      else { const i = students.indexOf(p), rr = R * .7, side = i % 2 ? -1 : 1, k = Math.floor(i / 2), m = Math.ceil(n / 2), g0 = .62, g1 = Math.PI - .62; const f = m === 1 ? .5 : k / (m - 1); const a = g0 + f * (g1 - g0); o.g.position.set(Math.sin(a) * rr * side, 0, Math.cos(a) * rr); o.g.lookAt(0, 0, 0); }
      o.g.userData.mats.forEach(m => { if (!m.userData.base) m.userData.base = m.color.clone(); const gray = m.userData.base.clone().lerp(new THREE.Color('#8d8d8d'), .75); m.color.copy(p.online ? m.userData.base : gray); m.transparent = !p.online; m.opacity = p.online ? 1 : .55; });
      o.g.userData.glow.intensity = p.online ? 4 : 0;
    });
  }
  focus(id) { const o = this.people.get(id); if (!o) return; const p = o.g.position; this.tween = { from: this.camera.position.clone(), to: new THREE.Vector3(p.x * .4, 4.6, p.z * .4 + 2).add(new THREE.Vector3(0, 0, 0)), t0: this.controls.target.clone(), t1: new THREE.Vector3(p.x, 2, p.z), k: 0 }; }
  enter() { this.labels.domElement.style.display = ''; this.controls.enabled = true; this.active = true; this.shift = -1; setTimeout(() => this.updateShift(), 50); }
  exit() { this.labels.domElement.style.display = 'none'; this.controls.enabled = false; this.active = false; }
  resize(w, h) { this.camera.aspect = w / h; this.labels.setSize(w, h); this.shift = -1; this.updateShift(); }
  updateShift() { const el = document.getElementById('yurtLegend'); const sh = el && this.active ? Math.round(el.getBoundingClientRect().right / 2) : 0; if (sh === this.shift) return; this.shift = sh; this.camera.aspect = innerWidth / innerHeight; if (sh) this.camera.setViewOffset(innerWidth, innerHeight, -sh, 0, innerWidth, innerHeight); else this.camera.clearViewOffset(); this.camera.updateProjectionMatrix(); }
  update(dt) {
    this.t += dt; const t = this.t;
    if ((this._sf = (this._sf || 0) + 1) % 15 === 0) this.updateShift();
    this.fire.intensity = 26 + Math.sin(t * 13) * 4 + Math.sin(t * 7.3) * 3;
    this.flames.forEach((f, i) => { f.scale.y = 1 + Math.sin(t * 9 + i) * .25; f.rotation.y += dt * 2; });
    for (const o of this.people.values()) { if (o.p?.online) { o.g.children[0].position.y = 1.05 + Math.sin(t * 2 + o.ph) * .03; const arm = o.g.userData.armR; if (arm) arm.rotation.x = -1.0 + Math.max(0, Math.sin(t * 1.2 + o.ph)) * (o.p.teacher ? -.9 : -.5); } }
    if (this.tween) { const w = this.tween; w.k = Math.min(1, w.k + dt / 1.2); const e = w.k * w.k * (3 - 2 * w.k); this.camera.position.lerpVectors(w.from, w.to, e); this.controls.target.lerpVectors(w.t0, w.t1, e); if (w.k >= 1) this.tween = null; }
    this.controls.update();
    const c = this.camera.position, rr = Math.hypot(c.x, c.z); if (rr > R - .8) { c.x *= (R - .8) / rr; c.z *= (R - .8) / rr; } c.y = Math.max(1.2, Math.min(c.y, WALL + (ROOF - WALL) * Math.max(0, 1 - rr / R) * 1.6 - .3, ROOF - 1.2));
  }
  render() { this.renderer.render(this.scene, this.camera); this.labels.render(this.scene, this.camera); }
}
