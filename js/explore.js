import * as THREE from 'three';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { fbm, ridged, noise2, clamp, smooth, lerp, mat, makeSky, waterMaterial, canvasTex, rng, disposeTree } from './util.js';
import * as M from './models.js';
import { createAnimal, createPlant, modelBox } from './creatures.js';

const S = 1600, SEG = 220;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const FLORA_GEO = {
  schrenk: () => M.geoSpruce(), pine: () => M.geoPine(), birch: () => M.geoBirch(), sievers: () => M.geoApple(), saxaul: () => M.geoSaxaul(),
  stipa: () => M.geoGrass('#d6cf9e'), greigii: () => M.geoTulip('#e8202a'), schrenktulip: () => M.geoTulip('#f6a3c4'), wormwood: () => M.geoBush('#a8b59a'),
  ash: () => M.geoDeciduous('#5a8f3a'), turanga: () => M.geoDeciduous('#8fae4e'), juniper: () => M.geoBush('#3f6b43'), rosehip: () => M.geoBush('#6d8f3e'),
  licorice: () => M.geoBush('#6f8f3c'), edelweiss: () => M.geoTulip('#f4f2ea'), rhodiola: () => M.geoTulip('#f2c230'), hypericum: () => M.geoTulip('#f5d23b'), chamomile: () => M.geoTulip('#ffffff')
};
const FLORA_SCALE = { schrenk: 2.2, pine: 1.8, birch: 1.6, sievers: 1.5, saxaul: 1.6, stipa: 1.4, greigii: 2.2, schrenktulip: 2.2, wormwood: 1.2, ash: 2, turanga: 1.9, juniper: 1.4, rosehip: 1.3, licorice: 1.1, edelweiss: 2, rhodiola: 2, hypericum: 2, chamomile: 2 };
const FLORA_WHERE = { // preferred habitat test (h=height, s=slope 0..1, w=water level)
  schrenk: (h, s, c) => h > c.treeLo && h < c.treeHi && s < 0.75, pine: (h, s, c) => s < 0.5, birch: (h, s) => s < 0.4,
  sievers: (h, s, c) => h < c.treeLo + 40 && s < 0.5, saxaul: (h, s) => s < 0.3, stipa: (h, s) => s < 0.35, greigii: (h, s) => s < 0.5,
  schrenktulip: (h, s) => s < 0.35, wormwood: (h, s) => s < 0.4, ash: (h, s, c) => s < 0.3, turanga: (h, s) => s < 0.3,
  juniper: (h, s) => s < 0.8, rosehip: (h, s) => s < 0.5, licorice: (h, s) => s < 0.3, edelweiss: (h, s, c) => h > c.treeHi - 20, rhodiola: (h, s, c) => h > c.treeLo,
  hypericum: (h, s) => s < 0.4, chamomile: (h, s) => s < 0.35
};

function meander(z, a = 120, b = 50) { return Math.sin(z * 0.004) * a + Math.sin(z * 0.011 + 1.3) * b; }

// ---------------- scene configs ----------------
function config(p) {
  const T = p.scene, F = new Set(p.feat || []);
  const C = { sky: ['#2f74da', '#9fd0ff', '#e6f5ff'], fog: ['#cfe7ff', 300, 1500], water: null, treeLo: -1e9, treeHi: 1e9, start: [0, 0, 420], flats: [], density: 1 };
  const pal = (...cols) => cols.map(c => new THREE.Color(c));
  const FL = { astana: [0, 0, 520, 4], city: [0, 0, 420, 4], futurecity: [0, 0, 350, 4], space: [0, 0, 120, 7], datacenter: [0, 0, 180, 7] };
  if (FL[T]) C.flats.push({ x: FL[T][0], z: FL[T][1], r: FL[T][2], h: FL[T][3] });
  if (T === 'heritage' && (F.has('aishabibi') || F.has('akyrtas'))) C.flats.push({ x: 0, z: 0, r: 200, h: 8 });
  switch (T) {
    case 'mountain': {
      const peak = F.has('peak');
      C.h = (x, z) => {
        const v = Math.abs(x - meander(z, 90, 40));
        let h = 18 + ridged(x * 0.0035, z * 0.0035, 6) * 300 * smooth(40, 380, v) + fbm(x * 0.01, z * 0.01) * 8;
        if (peak) h += 620 * Math.exp(-Math.pow(Math.hypot(x, z + 560) / 240, 1.25));
        if (F.has('canyon')) h -= 70 * Math.exp(-(((x - meander(z) * 0.5) / 18) ** 2));
        return h;
      };
      C.treeLo = 30; C.treeHi = peak ? 150 : 170; C.snow = peak ? 170 : 200;
      C.col = (x, z, h, s) => {
        const c = new THREE.Color('#6da64a').lerp(new THREE.Color('#2f6a3a'), smooth(C.treeLo, C.treeLo + 30, h) * (1 - smooth(C.treeHi, C.treeHi + 20, h)));
        c.lerp(new THREE.Color('#8f9a6a'), smooth(C.treeHi, C.treeHi + 30, h));
        c.lerp(new THREE.Color('#7c6f63'), smooth(0.55, 0.85, s));
        c.lerp(new THREE.Color('#f4f8ff'), smooth(C.snow, C.snow + 25, h + noise2(x * 0.02, z * 0.02) * 20) * (1 - smooth(0.85, 1.1, s) * 0.5));
        return c;
      };
      C.water = F.has('glacier') ? null : 10; C.riverline = true;
      C.veg = [['schrenk', 1800], ['juniper', 300], ['edelweiss', 250], ['greigii', 300], ['rhodiola', 150], ['sievers', 120]];
      C.start = [meander(400, 90, 40), 0, 400]; C.startAlt = 110;
      break;
    }
    case 'canyon': {
      const red = p.palette !== 'white';
      C.sky = red ? ['#2a6ad1', '#9ccfff', '#ffe9cf'] : ['#3a7ee0', '#b6dcff', '#fff5e6'];
      C.fog = [red ? '#ffe2c4' : '#f6efe2', 400, 1700];
      const W = F.has('salt') ? 520 : 140;
      C.h = (x, z) => {
        const d = Math.abs(x - meander(z, 140, 60));
        let h = 90 + fbm(x * 0.004, z * 0.004, 4) * 25;
        const t = clamp(d / W, 0, 1), step = Math.floor(t * 6) / 6 + smooth(0, 1, (t * 6) % 1) / 6;
        h = lerp(4, h, Math.pow(step, 1.6));
        if (F.has('fangs')) { h += 120 * Math.exp(-Math.pow(Math.hypot(x - 90, z + 120) / 34, 2)) + 110 * Math.exp(-Math.pow(Math.hypot(x - 150, z + 150) / 30, 2)); }
        if (F.has('chink')) { h += 150 * smooth(-60, 60, x - 240 - noise2(z * 0.01, 1) * 60); }
        return h;
      };
      const P = red ? pal('#b5532c', '#d9824a', '#c46a3a', '#e8a46a', '#a64a2a', '#efc08a') : pal('#f2ece0', '#e3d6bd', '#f7f2e8', '#d9c7a4', '#efe2c8', '#c9b28a');
      C.col = (x, z, h, s) => { const c = P[Math.floor((h + noise2(x * 0.01, z * 0.01) * 4) / 9) % P.length].clone(); if (h < 8) c.lerp(new THREE.Color(F.has('salt') ? '#f4f1ea' : '#6f9a4a'), 0.6); if (s < 0.2 && h > 60) c.lerp(new THREE.Color(red ? '#c9a46a' : '#e9dcc0'), 0.5); return c; };
      C.water = F.has('river') ? 6 : null;
      C.veg = red ? [['ash', 220], ['saxaul', 150], ['wormwood', 300]] : [['wormwood', 400], ['saxaul', 120]];
      C.vegFilter = (x, z, h) => red ? (h < 12) : true;
      C.start = [meander(420, 140, 60), 0, 420];
      C.castles = F.has('castles');
      break;
    }
    case 'lake': {
      const mount = F.has('mountainlake'), forest = F.has('forestlake');
      C.water = 0;
      C.h = (x, z) => {
        const a = Math.atan2(z, x), R = (mount ? 160 : forest ? 260 : 420) + noise2(Math.cos(a) * 2, Math.sin(a) * 2) * 70;
        const r = mount ? Math.abs(x - meander(z, 40, 20)) * 1.2 + Math.max(0, Math.abs(z) - 380) : Math.hypot(x, z);
        let h = (r - R) * (mount ? 0.5 : forest ? 0.12 : 0.03);
        if (mount) h += ridged(x * 0.004, z * 0.004, 5) * 260 * smooth(R, R + 300, r);
        if (forest) h += ridged(x * 0.006, z * 0.006, 4) * 70 * smooth(R, R + 200, r) + (fbm(x * 0.02, z * 0.02) * 8);
        if (!mount && !forest) h += fbm(x * 0.006, z * 0.006) * 8 * smooth(R, R + 200, r);
        return h;
      };
      C.treeLo = 2; C.treeHi = mount ? 220 : 400; C.snow = 260;
      C.col = (x, z, h, s) => {
        if (h < 1.2) return new THREE.Color(forest || mount ? '#bfae86' : '#e6dcc0');
        const c = new THREE.Color(mount ? '#3f7a3c' : forest ? '#5a8f3e' : '#b5bd6a');
        c.lerp(new THREE.Color('#7a6f66'), smooth(0.55, 0.9, s)); if (mount) c.lerp(new THREE.Color('#f4f8ff'), smooth(C.snow, C.snow + 30, h));
        return c;
      };
      C.veg = mount ? [['schrenk', 2200], ['juniper', 200], ['rosehip', 100], ['edelweiss', 80]] : forest ? [['pine', 1500], ['birch', 900], ['rosehip', 150], ['chamomile', 200]] : [['stipa', 1300], ['wormwood', 500], ['schrenktulip', 300], ['licorice', 200]];
      C.reeds = F.has('reeds') || F.has('steppelake');
      C.sunken = F.has('sunkentrees');
      C.start = mount ? [meander(380, 40, 20), 0, 380] : [0, 0, forest ? 330 : 470];
      if (F.has('okzhetpes')) C.okzhetpes = true;
      break;
    }
    case 'sea': case 'offshore': {
      C.water = 0; C.sky = ['#2a6fd6', '#a6d6ff', '#e8f6ff'];
      const cliffs = F.has('cliffs') || F.has('lighthouse');
      C.h = (x, z) => {
        const coast = z - 140 - noise2(x * 0.004, 3) * 120;
        if (T === 'offshore') return -25 + fbm(x * 0.01, z * 0.01) * 4;
        let h = coast * 0.06 + fbm(x * 0.008, z * 0.008) * 6;
        if (cliffs) h = lerp(h, 18 + fbm(x * 0.01, z * 0.01) * 3, smooth(10, 40, coast));
        return h;
      };
      C.col = (x, z, h, s) => h < 1.5 ? new THREE.Color('#e8d7ae') : new THREE.Color(cliffs ? '#e7dcc4' : '#c9b98a').lerp(new THREE.Color('#d6c69a'), smooth(0.4, 0.8, s));
      C.veg = [['wormwood', 400], ['licorice', 100]];
      C.start = [0, 0, T === 'offshore' ? 300 : 360];
      break;
    }
    case 'aral': {
      C.water = 0; C.sky = ['#4b84d6', '#c4def5', '#f3eee4']; C.fog = ['#efe7da', 300, 1400];
      C.h = (x, z) => 1.2 + z * 0.004 + fbm(x * 0.01, z * 0.01) * 2 - smooth(0, -400, z) * 4;
      C.col = (x, z, h) => new THREE.Color('#e9e1cf').lerp(new THREE.Color('#d6c39a'), smooth(-0.3, 0.6, noise2(x * 0.01, z * 0.01)));
      C.veg = [['saxaul', 900], ['wormwood', 400]];
      C.start = [0, 0, 380]; C.wrecks = true;
      break;
    }
    case 'desert': {
      C.sky = ['#2f6fd6', '#a9d3ff', '#fff0d6']; C.fog = ['#f6e2c0', 350, 1600];
      const clay = F.has('clay');
      C.h = (x, z) => {
        if (clay) return 6 + fbm(x * 0.004, z * 0.004) * 14;
        const w = Math.sin(x * 0.018 + noise2(x * 0.003, z * 0.003) * 4) * 0.5 + 0.5;
        let h = 10 + Math.pow(w, 2.5) * 22 * (0.6 + fbm(x * 0.003, z * 0.003)) + fbm(x * 0.01, z * 0.01) * 4;
        if (F.has('singingdune')) h += 150 * Math.exp(-(((x - 0) / 80) ** 2) - (((z + 250) / 420) ** 2)) * (1 - 0.3 * Math.abs(noise2(z * 0.01, 0)));
        return h;
      };
      C.col = (x, z, h, s) => clay ? new THREE.Color('#cbb08a').lerp(new THREE.Color('#e0cfae'), noise2(x * 0.02, z * 0.02) * 0.5 + 0.5) : new THREE.Color('#e7c48a').lerp(new THREE.Color('#d39f63'), smooth(0.1, 0.5, s) + noise2(x * 0.05, z * 0.05) * 0.2);
      C.veg = clay ? [['wormwood', 900], ['saxaul', 300], ['stipa', 300]] : [['saxaul', 600], ['wormwood', 300]];
      C.start = [0, 0, 420];
      break;
    }
    case 'steppe': case 'wind': case 'solar': case 'space': case 'oil': case 'heritage': case 'turkistan': case 'datacenter': {
      const rocky = F.has('granite');
      const warm = ['solar', 'space', 'oil', 'turkistan', 'heritage'].includes(T);
      C.h = (x, z) => {
        let h = 6 + fbm(x * 0.003, z * 0.003, 4) * (T === 'wind' ? 50 : 26);
        if (rocky) h += ridged(x * 0.005, z * 0.005, 4) * 110 * smooth(150, 450, Math.hypot(x, z - 100));
        if (F.has('mountains') || T === 'heritage' && F.has('petroglyphs')) h += ridged(x * 0.004, z * 0.004, 5) * 200 * smooth(250, 600, -z + Math.abs(x) * 0.2);
        return h;
      };
      C.water = F.has('lakes') ? 3 : null;
      const base = warm ? '#cdbb7a' : T === 'datacenter' ? '#b3bb6c' : '#a9b85e';
      C.col = (x, z, h, s) => new THREE.Color(base).lerp(new THREE.Color(warm ? '#dcc58e' : '#c9c27a'), noise2(x * 0.01, z * 0.01) * 0.5 + 0.5).lerp(new THREE.Color('#8b7d6a'), smooth(0.45, 0.8, s));
      const fl = p.flora?.length ? p.flora : ['stipa'];
      C.veg = fl.map(f => [f, f === 'stipa' ? 1500 : f === 'pine' ? 900 : f === 'birch' ? 500 : 400]);
      if (T === 'steppe' || T === 'wind') C.veg.push(['schrenktulip', 300], ['greigii', 120]);
      C.start = [0, 0, 380];
      if (T === 'turkistan') C.flats.push({ x: 0, z: 0, r: 170, h: C.h(0, 0) });
      if (T === 'turkistan' || T === 'space' || T === 'heritage') C.start = [0, 0, 260];
      break;
    }
    case 'mine': {
      C.h = (x, z) => 8 + fbm(x * 0.003, z * 0.003) * 18;
      C.col = (x, z, h, s) => new THREE.Color('#b9b06f').lerp(new THREE.Color('#9d8f74'), noise2(x * 0.01, z * 0.01) * 0.5 + 0.5);
      C.veg = [['stipa', 900], ['wormwood', 300]]; C.start = [0, 0, 380]; C.flats.push({ x: 0, z: 0, r: 260, h: 8 });
      break;
    }
    case 'river': case 'dam': {
      C.water = 2;
      C.h = (x, z) => { const d = Math.abs(x - meander(z, 160, 60)); return Math.max(-6, (d - 55) * 0.25) + fbm(x * 0.004, z * 0.004) * 20 * smooth(60, 300, d) + (T === 'dam' ? ridged(x * 0.004, z * 0.004) * 160 * smooth(120, 500, d) : 0); };
      C.col = (x, z, h, s) => h < 3 ? new THREE.Color('#c9b98a') : new THREE.Color(F.has('rice') ? '#8dbb4a' : '#79a548').lerp(new THREE.Color('#8b7d6a'), smooth(0.45, 0.8, s));
      C.veg = (p.flora || ['turanga']).map(f => [f, 900]).concat([['licorice', 200]]);
      C.start = [meander(400, 160, 60) + 60, 0, 400]; C.riverline = true;
      break;
    }
    case 'city': case 'astana': case 'futurecity': {
      C.water = T === 'futurecity' ? 1 : null;
      C.h = (x, z) => {
        let h = 4;
        if (T === 'astana') h -= 8 * Math.exp(-(((x - meander(z, 60, 30) - 330) / 45) ** 2));
        if (F.has('mountains')) h += ridged(x * 0.0035, z * 0.0035, 5) * 420 * smooth(300, 650, -z);
        if (F.has('hills')) h += fbm(x * 0.004, z * 0.004) * 40 * smooth(250, 600, Math.hypot(x, z));
        if (T === 'futurecity') h = z < -220 ? -6 : 4;
        return h;
      };
      if (T === 'astana') C.water = 0.5;
      C.col = (x, z, h, s) => h > 30 ? new THREE.Color('#5d8a46').lerp(new THREE.Color('#f4f8ff'), smooth(280, 330, h)) : new THREE.Color('#7fa55a');
      C.veg = [['birch', 300], ['sievers', 150]]; C.start = [0, 0, 430];
      if (T === 'futurecity') C.sky = ['#1a3f9c', '#7fb8ff', '#ffd9b0'];
      break;
    }
    default: C.h = () => 5; C.col = () => new THREE.Color('#a9b85e'); C.veg = [['stipa', 800]];
  }
  return C;
}

export class ExploreWorld {
  constructor(renderer, data, images, hooks) {
    this.renderer = renderer; this.data = data; this.images = images; this.hooks = hooks;
    this.camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.3, 6000);
    this.labels = new CSS2DRenderer(); this.labels.domElement.className = 'labels explore-labels';
    this.labels.setSize(innerWidth, innerHeight); this.labels.domElement.style.display = 'none'; this.labels.domElement.style.touchAction = 'none';
    document.getElementById('stage').appendChild(this.labels.domElement);
    this.keys = {}; this.joy = { x: 0, y: 0 }; this.lift = 0;
    this.camYaw = 0; this.camPitch = 0.24; this.camDist = 28;
    this.vehicleKind = 'drone'; this.active = false; this.t = 0;
    this.fauna = Object.fromEntries(data.fauna.map(f => [f.id, f]));
    this.flora = Object.fromEntries(data.flora.map(f => [f.id, f]));
    this.bindInput();
  }
  bindInput() {
    addEventListener('keydown', e => { if (!this.active || e.target.closest?.('input,textarea')) return; this.keys[e.code] = true; if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); });
    addEventListener('keyup', e => { this.keys[e.code] = false; });
    const el = this.labels.domElement;
    let drag = null;
    el.addEventListener('pointerdown', e => { if (e.target !== el) return; drag = { x: e.clientX, y: e.clientY, moved: 0 }; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; this.camYaw -= dx * 0.006; this.camPitch = clamp(this.camPitch + dy * 0.004, -0.2, 1.3); });
    el.addEventListener('pointerup', e => { if (drag && drag.moved < 6) this.pick(e); drag = null; });
    el.addEventListener('wheel', e => { this.camDist = clamp(this.camDist * (1 + Math.sign(e.deltaY) * 0.1), 6, 90); }, { passive: true });
  }
  // ---------------- build ----------------
  async load(point) {
    this.dispose();
    this.point = point; const C = this.cfg = config(point);
    const scene = this.scene = new THREE.Scene();
    this.anim = []; this.pickables = []; this.animals = []; this.hotspots = []; this.crystals = []; this.tourStops = [];
    scene.fog = new THREE.Fog(C.fog[0], C.fog[1], C.fog[2]);
    scene.background = new THREE.Color(C.sky[1]);
    const sunDir = V3(0.5, 0.75, 0.35).normalize();
    scene.add(makeSky(C.sky[0], C.sky[1], C.sky[2], sunDir, 4500));
    scene.add(new THREE.HemisphereLight('#e2f1ff', '#7a6a4a', 1.15));
    const sun = this.sun = new THREE.DirectionalLight('#fff2da', 2.6); sun.castShadow = true; this.sunDir = sunDir;
    Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 150, bottom: -150, near: 1, far: 900 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
    scene.add(sun, sun.target);
    const pmrem = new THREE.PMREMGenerator(this.renderer); const es = new THREE.Scene(); es.add(makeSky(C.sky[0], C.sky[1], C.sky[2], sunDir, 50));
    scene.environment = pmrem.fromScene(es, 0.02).texture;

    this.buildTerrain();
    if (C.water !== null) this.buildWater();
    await this.buildFeatures();
    this.buildVegetation();
    await this.buildAnimals();
    this.buildCrystals();
    this.buildVehicle();
    this.guide = M.guideDrone(); scene.add(this.guide);
    const gl = document.createElement('div'); gl.className = 'guide-tag'; gl.innerHTML = '<b>AI-гид</b>'; this.guideLabel = new CSS2DObject(gl); this.guideLabel.position.y = 2.2; this.guide.add(this.guideLabel);
    this.tour = null;
  }
  height(x, z) {
    let h = this.cfg.h(x, z);
    for (const f of this.cfg.flats) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r * 1.5) h = lerp(h, f.h, 1 - smooth(f.r, f.r * 1.5, d)); }
    return h;
  }
  buildTerrain() {
    const C = this.cfg, g = new THREE.PlaneGeometry(S, S, SEG, SEG); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) p.setY(i, this.height(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), h = p.getY(i), s = 1 - n.getY(i);
      const c = C.col(x, z, h, s * 2.2); const k = 0.92 + noise2(x * 0.08, z * 0.08) * 0.08; col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const t = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); t.receiveShadow = true;
    this.scene.add(t); this.terrain = t;
    // far ground ring to avoid edge
    const ring = new THREE.Mesh(new THREE.RingGeometry(S * 0.7, S * 3, 64), mat('#9fb06a', { r: 1 })); ring.rotation.x = -Math.PI / 2; ring.position.y = -2; this.scene.add(ring);
    ring.material = new THREE.MeshStandardMaterial({ color: C.col(0, 0, 5, 0) });
  }
  buildWater() {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(S * 3, S * 3, 1, 1), waterMaterial(this.point.id === 'kaindy' || this.point.id === 'kolsai' || this.point.id === 'ilealatau' ? '#35c5d8' : '#2c8fe6', '#0b4a9c', 0.88));
    w.rotation.x = -Math.PI / 2; w.position.y = this.cfg.water; this.scene.add(w); this.water = w;
    this.anim.push(dt => w.material.uniforms.t.value += dt);
  }
  ground(x, z) { const h = this.height(x, z); return this.cfg.water !== null ? Math.max(h, this.cfg.water) : h; }
  addHotspot(pos, title, kind, id, narrate = true) {
    const el = document.createElement('button'); el.className = 'hs'; el.innerHTML = `<i></i><span>${title}</span>`;
    el.addEventListener('pointerdown', e => e.stopPropagation());
    el.addEventListener('click', e => { e.stopPropagation(); this.hooks.onInfo(kind, id); });
    const o = new CSS2DObject(el); o.position.copy(pos); this.scene.add(o);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.15, 8, 32), mat('#ffd34d', { e: '#ffb300', ei: 2 })); ring.position.copy(pos).add(V3(0, -3, 0)); ring.rotation.x = Math.PI / 2; this.scene.add(ring);
    this.anim.push((dt, t) => { ring.rotation.z += dt; ring.position.y = pos.y - 3 + Math.sin(t * 2) * 0.4; });
    this.hotspots.push({ pos, title, kind, id, el });
    this.tourStops.push({ pos: pos.clone(), kind, id, title });
  }
  put(obj, x, z, s = 1, rot = 0, dy = 0) { obj.position.set(x, this.height(x, z) + dy, z); obj.scale.setScalar(s); obj.rotation.y = rot; this.scene.add(obj); return obj; }
  async buildFeatures() {
    const C = this.cfg, p = this.point, F = new Set(p.feat || []), T = p.scene, r = rng(p.id.length * 31 + 7);
    const flat = () => {}; // flats are declared in config() so the terrain is built flattened
    const hs = (obj, title, kind, id, up = 10) => { const b = new THREE.Box3().setFromObject(obj); this.addHotspot(V3((b.min.x + b.max.x) / 2, b.max.y + up, (b.min.z + b.max.z) / 2), title, kind, id); };
    if (T === 'astana') {
      const tex = M.windowsTex(false);
      // main axis along z: Akorda (front) — Bayterek — Khan Shatyr (far end)
      const ak = this.put(M.akorda(), 0, 430, 1, Math.PI); hs(ak, 'Ақорда', 'point', 'astana', 6);
      const bt = this.put(M.bayterek(), 0, -40, 1.15); hs(bt, 'Бәйтерек · 97 м', 'expo', 'bayterek');
      const ks = this.put(M.khanShatyr(), 0, -470, 1); hs(ks, 'Хан Шатыр', 'expo', 'khanshatyr');
      const na = this.put(M.nurAlem(), 270, 120, 1); hs(na, 'EXPO · Нұр Әлем', 'expo', 'nuralem');
      // Alem.ai — glass drum with floating halos
      const alem = new THREE.Group();
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(30, 34, 50, 40), new THREE.MeshStandardMaterial({ color: '#9fd8ff', metalness: 0.95, roughness: 0.08, emissive: '#0b3a7a', emissiveIntensity: 0.4 })); drum.position.y = 25; drum.castShadow = true; alem.add(drum);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(42, 2.2, 12, 80), mat('#4df0ff', { e: '#00e1ff', ei: 2.5 })); halo.rotation.x = Math.PI / 2; halo.position.y = 58; alem.add(halo);
      const halo2 = halo.clone(); halo2.scale.setScalar(0.7); halo2.position.y = 68; alem.add(halo2);
      this.anim.push((dt, t) => { halo.rotation.z += dt * 0.4; halo2.rotation.z -= dt * 0.6; halo.position.y = 58 + Math.sin(t) * 2; });
      this.put(alem, -270, 120); hs(alem, 'Alem.ai · ЖИ орталығы', 'expo', 'alemai');
      // supercomputer pavilion (GPU racks under glass)
      const sc = new THREE.Group(); const hall = M.serverHall(4, 8); hall.position.set(0, 0.3, -10); sc.add(hall);
      sc.add(new THREE.Mesh(new THREE.BoxGeometry(34, 0.5, 40), mat('#1d2633')));
      const glass = new THREE.Mesh(new THREE.BoxGeometry(34, 12, 40), new THREE.MeshStandardMaterial({ color: '#7fd0ff', transparent: true, opacity: 0.22, metalness: 0.9, roughness: 0.05, depthWrite: false })); glass.position.y = 6; sc.add(glass);
      this.put(sc, -250, -170, 1.6); this.addHotspot(V3(-250, 34, -170), 'Суперкомпьютер · NVIDIA', 'expo', 'supercomputer');
      const hub = M.skyscraper(40, 30, 30, 2, tex); this.put(hub, 250, -190); hs(hub, 'Astana Hub', 'expo', 'astanahub');
      this.addHotspot(V3(-200, 40, -60), 'KazLLM', 'expo', 'kazllm');
      // exhibition gallery arc in front of Nur Alem (photo panels)
      const ids = ['address2025', 'adal', 'bayterek', 'nuralem', 'alemai', 'supercomputer', 'kazllm', 'astanahub', 'khanshatyr'];
      ids.forEach((id, i) => {
        const a = -Math.PI * 0.42 + (i / (ids.length - 1)) * Math.PI * 0.84, R = 92, x = 270 + Math.sin(a) * R * -1, z = 120 + Math.cos(a) * R;
        const panel = this.photoPanel(id); this.put(panel, x, z, 1, Math.atan2(x - 270, z - 120), 0);
        panel.userData.pick = { type: 'expo', id }; this.pickables.push(panel);
      });
      this.addHotspot(V3(200, 26, 200), 'Президент Жолдауы · 2025', 'expo', 'address2025');
      this.addHotspot(V3(330, 22, 210), '«Адал азамат»', 'expo', 'adal');
      // skyscrapers on both sides of the axis
      for (let i = 0; i < 60; i++) {
        const side = i % 2 ? 1 : -1, z = -480 + r() * 900, x = side * (90 + r() * 330);
        const busy = [[270, 120, 150], [-270, 120, 70], [-250, -170, 60], [250, -190, 40], [0, 430, 70], [0, -470, 90], [0, 300, 40]];
        if (busy.some(([bx, bz, br]) => Math.hypot(x - bx, z - bz) < br)) continue;
        this.put(M.skyscraper(30 + r() * 120, 18 + r() * 14, 18 + r() * 14, Math.floor(r() * 3), tex), x, z, 1, r() * 0.3);
      }
      const blv = new THREE.Mesh(new THREE.PlaneGeometry(44, 1000), mat('#d9dde3', { r: 0.7 })); blv.rotation.x = -Math.PI / 2; blv.position.set(0, 4.1, -60); blv.receiveShadow = true; this.scene.add(blv);
      for (let i = 0; i < 26; i++) { const f = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 0.6, 16), mat('#7ed0ff', { e: '#2aa9ff', ei: 0.6 })); f.position.set(i % 2 ? 26 : -26, 4.3, 200 - i * 26); this.scene.add(f); }
      C.start = [0, 0, 300]; C.startAlt = 70;
    }
    if (T === 'city') {
      flat(0, 0, 420, 4);
      const tex = M.windowsTex(false);
      for (let gx = -6; gx <= 6; gx++) for (let gz = -5; gz <= 4; gz++) {
        if (r() < 0.2) continue; const x = gx * 60 + r() * 10, z = gz * 60 + r() * 10; if (Math.hypot(x, z) > 420) continue;
        const h = 20 + Math.pow(r(), 2) * (p.id === 'almaty' ? 150 : 90);
        this.put(M.skyscraper(h, 20 + r() * 12, 20 + r() * 12, Math.floor(r() * 3), tex), x, z, 1, 0);
      }
      const roads = new THREE.Mesh(new THREE.PlaneGeometry(860, 860, 1, 1), new THREE.MeshStandardMaterial({ map: canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#7fa55a'; c.fillRect(0, 0, w, h); c.fillStyle = '#5c6066'; for (let i = 0; i < w; i += 36) { c.fillRect(i, 0, 6, h); c.fillRect(0, i, w, 6); } }), roughness: 0.9 }));
      roads.rotation.x = -Math.PI / 2; roads.position.y = 4.05; roads.receiveShadow = true; this.scene.add(roads);
      if (F.has('koktobe')) { const tv = this.put(M.tvTower(140), 120, -480, 1); hs(tv, 'Көктөбе', 'point', p.id); }
    }
    if (T === 'futurecity') {
      flat(0, 0, 350, 4);
      const tex = M.windowsTex(true);
      for (let i = 0; i < 40; i++) { const a = r() * 6.28, d = 60 + r() * 260; const b = M.skyscraper(40 + r() * 140, 16 + r() * 10, 16 + r() * 10, 1, tex); this.put(b, Math.cos(a) * d, Math.sin(a) * d + 60, 1); }
      const loop = new THREE.Mesh(new THREE.TorusGeometry(200, 2, 8, 120), mat('#4df0ff', { e: '#00e1ff', ei: 2 })); loop.rotation.x = Math.PI / 2; loop.position.set(0, 40, 60); this.scene.add(loop);
      const pod = new THREE.Mesh(new THREE.CapsuleGeometry(3, 10, 4, 12), mat('#ffffff', { m: 0.6, r: 0.2 })); this.scene.add(pod);
      this.anim.push((dt, t) => { const a = t * 0.4; pod.position.set(Math.cos(a) * 200, 42, 60 + Math.sin(a) * 200); pod.rotation.y = -a; pod.rotation.x = Math.PI / 2; });
      this.addHotspot(V3(0, 60, 60), 'Alatau City', 'point', p.id);
      for (let i = 0; i < 6; i++) { const sf = M.solarField(3, 6, 7); this.put(sf, -300 + i * 120, 330, 1); }
    }
    if (T === 'turkistan') {
      flat(0, 0, 160, this.cfg.h(0, 0));
      const y = this.put(M.yasawi(), 0, 0, 1.4, Math.PI); hs(y, 'Қожа Ахмет Ясауи кесенесі', 'point', 'turkistan', 8);
      const plaza = new THREE.Mesh(new THREE.CircleGeometry(150, 48), new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#d9c9a6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c1ad86'; for (let i = 0; i < w; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); } }, [8, 8]) }));
      plaza.rotation.x = -Math.PI / 2; plaza.position.y = this.height(0, 0) + 0.15; plaza.receiveShadow = true; this.scene.add(plaza);
      for (let i = 0; i < 8; i++) this.put(M.yurt(1.6), -260 + i * 26, 220, 1, r() * 6);
      this.put(M.smallMausoleum(), 220, -60, 2);
    }
    if (F.has('aishabibi')) {
      const ab = this.put(M.aishaBibi(), T === 'city' ? 260 : 0, T === 'city' ? 260 : 0, T === 'city' ? 2.6 : 4, Math.PI * 0.15); hs(ab, 'Айша бибі кесенесі · XI–XII ғ.', 'point', 'aishabibi', 8);
      for (let i = 0; i < 6; i++) this.put(M.yurt(1.8), -200 + i * 30, 240, 1, r() * 6);
    }
    if (F.has('akyrtas')) { const ak = this.put(M.akyrtas(), 0, 0, 3.2, 0.2); hs(ak, 'Ақыртас сарай кешені · VIII ғ.', 'point', p.id, 10); }
    if (T === 'heritage') {
      if (F.has('petroglyphs')) {
        for (let i = 0; i < 9; i++) {
          const rock = new THREE.Mesh(new THREE.BoxGeometry(14, 10, 3, 4, 4, 1), new THREE.MeshStandardMaterial({ color: '#5b3e2e', roughness: 0.9, map: canvasTex(256, 180, (c, w, h) => {
            c.fillStyle = '#5b3e2e'; c.fillRect(0, 0, w, h); for (let k = 0; k < 400; k++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.2})`; c.fillRect(Math.random() * w, Math.random() * h, 4, 4); }
            c.strokeStyle = '#d8b48a'; c.lineWidth = 4; c.lineCap = 'round';
            const fig = (x, y, s) => { c.beginPath(); c.moveTo(x - 20 * s, y); c.lineTo(x + 20 * s, y); c.moveTo(x - 14 * s, y); c.lineTo(x - 18 * s, y + 20 * s); c.moveTo(x - 6 * s, y); c.lineTo(x - 8 * s, y + 20 * s); c.moveTo(x + 8 * s, y); c.lineTo(x + 10 * s, y + 20 * s); c.moveTo(x + 16 * s, y); c.lineTo(x + 18 * s, y + 20 * s); c.moveTo(x + 20 * s, y); c.lineTo(x + 26 * s, y - 14 * s); c.moveTo(x + 22 * s, y - 10 * s); c.quadraticCurveTo(x + 40 * s, y - 40 * s, x + 10 * s, y - 30 * s); c.stroke(); };
            fig(70, 70, 1.1); fig(170, 120, 0.8);
            c.beginPath(); c.arc(190, 50, 18, 0, 7); for (let a = 0; a < 6.28; a += 0.5) { c.moveTo(190 + Math.cos(a) * 20, 50 + Math.sin(a) * 20); c.lineTo(190 + Math.cos(a) * 30, 50 + Math.sin(a) * 30); } c.stroke();
            c.beginPath(); c.arc(60, 140, 8, 0, 7); c.moveTo(60, 148); c.lineTo(60, 170); c.moveTo(44, 155); c.lineTo(76, 155); c.stroke();
          }) }));
          const a = i * 0.5 - 2, x = Math.sin(a) * 120, z = -Math.cos(a) * 120 - 40; rock.position.set(x, this.height(x, z) + 5, z); rock.lookAt(0, rock.position.y, 200); rock.castShadow = true; this.scene.add(rock);
          if (i % 3 === 0) this.addHotspot(rock.position.clone().add(V3(0, 10, 0)), 'Петроглиф', 'point', p.id);
        }
      }
      if (F.has('ruins')) {
        const adobe = mat('#c8a676', { r: 1, flat: true });
        for (let i = 0; i < 40; i++) { const x = (r() - 0.5) * 300, z = (r() - 0.5) * 300; const w = box(4 + r() * 20, 2 + r() * 6, 2 + r() * 2, adobe); w.rotation.y = Math.floor(r() * 2) * Math.PI / 2; this.put(w, x, z, 1, w.rotation.y, 1); }
        const m = this.put(M.smallMausoleum('#d2b07c'), 160, -100, 2.2); hs(m, 'Арыстан баб кесенесі', 'point', p.id);
        this.addHotspot(V3(0, 30, 0), 'Отырар қалашығы', 'point', p.id);
      }
      if (F.has('kurgans')) {
        for (let i = 0; i < 7; i++) { const k = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#9aaa5a')); k.scale.y = 0.35; this.put(k, -250 + i * 80, -100 + (i % 2) * 60, 1); }
        const gm = new THREE.Group(), gold = mat('#f2c14e', { m: 1, r: 0.25, e: '#6b4a00', ei: 0.3 });
        gm.add(box(3, 6, 2, gold, 0, 7, 0)); gm.add(sph2(1.3, gold, 0, 11.3, 0)); const hat = new THREE.Mesh(new THREE.ConeGeometry(1.1, 6, 12), gold); hat.position.y = 15; gm.add(hat);
        for (const sx of [-1, 1]) { gm.add(box(1, 5, 1, gold, sx * 1.1, 2, 0)); gm.add(box(0.8, 4.5, 0.8, gold, sx * 2, 7, 0)); }
        gm.add(box(5, 1, 3, mat('#d6c39a'), 0, 0.5, 0));
        const gmm = this.put(gm, 0, 60, 2.4); hs(gmm, '«Алтын адам»', 'point', p.id);
      }
    }
    if (T === 'space') {
      flat(0, 0, 120);
      const pad = this.put(M.launchPad(), 0, 0, 1.4);
      const rk = this.put(M.rocket(), 0, 0, 1.4, 0, 5.6); this.rocket = rk; this.rocketY = rk.position.y;
      this.addHotspot(V3(0, 95, 0), 'Зымыранды ұшыру', 'launch', 'baikonur');
      const gag = this.put(box(30, 14, 18, mat('#e8ecf1')), 180, -60, 1); hs(gag, 'Гагарин ұшқан алаң', 'point', 'baikonur');
    }
    if (T === 'oil') {
      for (let i = 0; i < 16; i++) { const x = (i % 4) * 60 - 90, z = Math.floor(i / 4) * 60 - 120; const pj = this.put(M.pumpjack(), x, z, 1.6, r() * 0.5); this.anim.push((dt, t) => pj.userData.beam.rotation.z = Math.sin(t * 1.8 + i) * 0.28); }
      for (let i = 0; i < 4; i++) this.put(M.oilTank(10, 14), 160 + (i % 2) * 30, -60 + Math.floor(i / 2) * 30, 1);
      const fl = this.put(M.flare(40), -200, -160, 1); this.anim.push((dt, t) => fl.userData.flame.scale.set(1 + Math.sin(t * 13) * 0.15, 1 + Math.sin(t * 9) * 0.25, 1));
      this.addHotspot(V3(-30, 26, -60), p.mineral + ' · ' + p.formula, 'mineral', p.id);
      this.mineralCrystal(p, V3(60, this.height(60, 60) + 14, 60));
    }
    if (T === 'offshore') {
      const pl = M.offshorePlatform(); pl.position.set(0, -25, -40); pl.scale.setScalar(1.6); this.scene.add(pl);
      this.anim.push((dt, t) => pl.userData.flame.scale.set(1 + Math.sin(t * 13) * 0.15, 1 + Math.sin(t * 9) * 0.25, 1));
      this.addHotspot(V3(0, 70, -40), 'Қашаған · ' + p.formula, 'mineral', p.id);
      for (let i = 0; i < 12; i++) { const ice = new THREE.Mesh(new THREE.CylinderGeometry(8 + r() * 10, 9 + r() * 10, 1.2, 7), mat('#f2f8ff', { r: 0.4 })); ice.position.set((r() - 0.5) * 500, 0.3, 80 + r() * 300); this.scene.add(ice); }
      this.mineralCrystal(p, V3(60, 16, 120));
    }
    if (T === 'mine') {
      const colors = { coal: '#2f2a28', copper: '#7b5a3a', iron: '#5a3a30', chrome: '#4c4a4a', gold: '#8a7350', uranium: '#a49a6a', polymetal: '#6a6460', phosphor: '#9a8f7a' };
      const key = Object.keys(colors).find(k => F.has(k)) || 'coal';
      if (key === 'uranium') {
        for (let i = 0; i < 30; i++) { const x = (i % 6) * 40 - 100, z = Math.floor(i / 6) * 40 - 80; this.put(box(3, 4, 3, mat('#d9dee5', { m: 0.4 })), x, z, 1, 0, 2); }
        const pipe = new THREE.Mesh(new THREE.BoxGeometry(260, 1.2, 1.2), mat('#2f6fc7', { m: 0.5 })); pipe.position.set(0, this.height(0, 0) + 2, 120); this.scene.add(pipe);
        this.put(M.dataCenter(), 0, 220, 0.6);
      } else {
        const pit = M.openPit(240, 9, colors[key]); pit.position.set(0, 8.2, 0); this.scene.add(pit);
        for (let i = 0; i < 4; i++) { const tr = M.dumpTruck(); this.scene.add(tr); const ph = i * 1.6, lv = 2 + i; this.anim.push((dt, t) => { const a = t * 0.08 + ph, rr = 240 * (1 - lv / 10) - 8; tr.position.set(Math.cos(a) * rr, 8 - lv * 7 + 0.3, Math.sin(a) * rr); tr.rotation.y = -a; }); }
      }
      if (F.has('chimney')) { this.put(M.chimney(420), -320, -320, 1); this.put(M.powerPlant(), -250, -330, 1.5); this.addHotspot(V3(-320, 440, -320), 'ГРЭС-2 мұржасы · 419,7 м', 'point', p.id); }
      if (F.has('shaft')) { const tw = this.put(box(14, 50, 14, mat('#8c5a3c')), 300, -100, 1); tw.position.y += 25; const wheel = new THREE.Mesh(new THREE.TorusGeometry(8, 0.8, 8, 24), mat('#c0392b', { m: 0.5 })); wheel.position.set(300, this.height(300, -100) + 56, -100); this.scene.add(wheel); this.anim.push(dt => wheel.rotation.z += dt); }
      this.addHotspot(V3(0, 60, 0), p.mineral + ' · ' + p.formula, 'mineral', p.id);
      this.mineralCrystal(p, V3(250, this.height(250, 120) + 16, 120));
    }
    if (T === 'wind') {
      for (let i = 0; i < 24; i++) {
        const x = (i % 6) * 130 - 330 + r() * 30, z = Math.floor(i / 6) * 160 - 260 + r() * 30;
        const wt = this.put(M.windTurbine(90), x, z, 1, -0.3); const sp = 0.8 + r() * 0.5; this.anim.push(dt => wt.userData.rotor.rotation.z += dt * sp);
        if (i === 8) hs(wt, 'Жел турбинасы: кинетикалық энергия → электр', 'point', p.id, 6);
      }
      this.put(M.solarField(4, 8, 7), 200, 300, 1);
    }
    if (T === 'solar') {
      for (let k = 0; k < 6; k++) { const sf = this.put(M.solarField(10, 16, 7), (k % 3) * 130 - 130, Math.floor(k / 3) * 90 - 50, 1); if (k === 1) hs(sf, 'Фотоэффект: жарық → электр тогы', 'point', p.id, 6); }
      const sub = this.put(box(30, 12, 20, mat('#cfd6df', { m: 0.4 })), 0, 200, 1); sub.position.y += 6;
      for (let i = 0; i < 8; i++) { const wt = this.put(M.windTurbine(70), -350 + i * 100, -300, 1, -0.2); this.anim.push(dt => wt.userData.rotor.rotation.z += dt); }
    }
    if (T === 'dam') {
      const d = M.dam(260, 60); const x = meander(0, 160, 60); d.position.set(x, -2, 0); d.rotation.y = Math.atan(Math.cos(0) * 0.004 * 160); this.scene.add(d);
      hs(d, 'Су энергиясы: потенциалдық → электр', 'point', p.id, 6);
    }
    if (T === 'datacenter') {
      flat(0, 0, 180);
      const dc = this.put(M.dataCenter(), 0, 0, 2); hs(dc, 'Деректер орталығы', 'point', p.id, 6);
      const hall = M.serverHall(8, 14); hall.scale.setScalar(2.2); this.put(hall, -10, -40, 2.2, 0, 1);
      this.addHotspot(V3(-10, 22, -20), 'GPU сервер қатарлары', 'expo', 'supercomputer');
      this.put(M.chimney(420), -420, -380, 1); this.put(M.powerPlant(), -340, -400, 1.5);
      for (let i = 0; i < 8; i++) { const wt = this.put(M.windTurbine(80), 260 + (i % 4) * 80, -300 + Math.floor(i / 4) * 120, 1, -0.4); this.anim.push(dt => wt.userData.rotor.rotation.z += dt * 1.1); }
      this.put(M.solarField(6, 12, 7), 300, 250, 1);
      this.addHotspot(V3(300, 30, 250), 'Жасыл энергия → майнинг', 'point', p.id);
    }
    if (T === 'steppe' && (F.has('yurts') || p.id === 'ulytau')) {
      for (let i = 0; i < 6; i++) this.put(M.yurt(1.6), -60 + (i % 3) * 30, 80 + Math.floor(i / 3) * 30, 1, r() * 6);
      const ms = this.put(M.smallMausoleum(), 140, -40, 2.4); hs(ms, 'Жошы хан кесенесі', 'point', p.id);
    }
    if (T === 'lake' && C.okzhetpes) {
      const gr = mat('#9c9184', { r: 0.9, flat: true });
      for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.DodecahedronGeometry(10 - i * 0.7, 1), gr); b.scale.y = 0.75; b.position.set(240 + Math.sin(i) * 3, this.height(240, -60) + i * 12 + 4, -60 + Math.cos(i) * 3); b.castShadow = true; this.scene.add(b); }
      this.addHotspot(V3(240, this.height(240, -60) + 120, -60), 'Оқжетпес жартасы', 'point', p.id);
      const zh = new THREE.Mesh(new THREE.DodecahedronGeometry(9, 1), gr); zh.position.set(0, 3, 0); zh.scale.set(1.2, 0.8, 1); this.scene.add(zh);
      this.addHotspot(V3(0, 18, 0), 'Жұмбақтас', 'point', p.id);
    }
    if (C.sunken) {
      const trunk = M.geoTrunk(), m = mat('#d9d2c2', { vc: true });
      const inst = new THREE.InstancedMesh(trunk, m, 80); const d = new THREE.Object3D();
      for (let i = 0; i < 80; i++) { const z = -300 + r() * 600, x = meander(z, 40, 20) + (r() - 0.5) * 120; d.position.set(x, -14, z); d.rotation.set((r() - 0.5) * 0.15, r() * 6, (r() - 0.5) * 0.15); d.scale.set(1.3, 2.2 + r(), 1.3); d.updateMatrix(); inst.setMatrixAt(i, d.matrix); }
      this.scene.add(inst); this.addHotspot(V3(meander(0, 40, 20), 18, 0), 'Су астындағы орман', 'point', p.id);
    }
    if (C.castles) {
      const strata = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true, map: canvasTex(32, 256, (c, w, h) => { const P = ['#b5532c', '#d9824a', '#c46a3a', '#e8a46a', '#a64a2a', '#efc08a']; for (let i = 0; i < 16; i++) { c.fillStyle = P[i % 6]; c.fillRect(0, i * 16, w, 16); } }) });
      for (let i = 0; i < 70; i++) {
        const z = -500 + r() * 1000, side = r() > 0.5 ? 1 : -1, x = meander(z, 140, 60) + side * (30 + r() * 70), h = 25 + r() * 60;
        const geo = new THREE.CylinderGeometry(4 + r() * 5, 8 + r() * 7, h, 9, 8); const gp = geo.attributes.position, sd = r() * 50;
        for (let k = 0; k < gp.count; k++) { const px = gp.getX(k), py = gp.getY(k), pz = gp.getZ(k), a = Math.atan2(pz, px), n = 1 + noise2(a * 1.5 + sd, py * 0.08) * 0.35 + Math.sin(py * 0.9) * 0.05; gp.setX(k, px * n); gp.setZ(k, pz * n); }
        geo.computeVertexNormals();
        const t = new THREE.Mesh(geo, strata); t.position.set(x, this.height(x, z) + h / 2 - 3, z); t.rotation.y = r() * 6; t.castShadow = true; this.scene.add(t);
      }
      this.addHotspot(V3(meander(150, 140, 60), 70, 150), 'Қамалдар аңғары', 'point', p.id);
    }
    if (C.wrecks) {
      for (let i = 0; i < 4; i++) { const w = this.put(M.shipwreck(), -150 + i * 110, 120 - i * 70, 1.6, r() * 3, 0); if (!i) hs(w, 'Кеме зираты', 'point', p.id); }
      const dm = this.put(box(600, 8, 14, mat('#b9b1a0')), 0, -420, 1); dm.position.y = 4; this.addHotspot(V3(0, 30, -420), 'Көкарал бөгеті', 'point', p.id);
    }
    if (F.has('lighthouse')) { const lh = this.put(M.lighthouse(), 80, 230, 1.6); this.anim.push(dt => lh.userData.beam.rotation.y += dt); hs(lh, 'Ақтау шамшырағы', 'point', p.id); }
    if (F.has('yacht') || F.has('lighthouse')) { const y = M.yacht(); y.position.set(-50, 0, -60); y.scale.setScalar(1.4); this.scene.add(y); this.anim.push((dt, t) => { y.position.x = -50 + Math.sin(t * 0.05) * 200; y.rotation.y = Math.cos(t * 0.05) > 0 ? 0 : Math.PI; y.position.y = Math.sin(t * 1.3) * 0.3; }); }
    if (F.has('bridge')) { const b = M.bridge(200); b.position.set(meander(-150, 160, 60), 0, -150); b.rotation.y = Math.PI / 2; this.scene.add(b); }
    if (F.has('ski')) {
      const pts = []; for (let i = 0; i <= 12; i++) { const z = 360 - i * 60, x = meander(z, 90, 40) + 140; pts.push(V3(x, this.height(x, z), z)); }
      for (const pt of pts) { const t = this.put(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 16, 8), mat('#d0d4da', { m: 0.6 })), pt.x, pt.z, 1, 0, 8); }
      const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => p.clone().add(V3(0, 16, 0)))), 100, 0.15, 4), mat('#333')); this.scene.add(cable);
      const cab = box(3, 3, 3, mat('#e74c3c', { m: 0.3 })); this.scene.add(cab); const cc = new THREE.CatmullRomCurve3(pts.map(p => p.clone().add(V3(0, 13, 0))));
      this.anim.push((dt, t) => cab.position.copy(cc.getPointAt((t * 0.02) % 1)));
      this.addHotspot(pts[6].clone().add(V3(0, 30, 0)), 'Аспалы жол', 'point', p.id);
    }
    if (F.has('waterfall')) { const wf = new THREE.Mesh(new THREE.PlaneGeometry(14, 60), new THREE.MeshBasicMaterial({ color: '#e8f8ff', transparent: true, opacity: 0.8 })); const x = meander(-100, 90, 40) + 70; wf.position.set(x, this.height(x, -100) + 25, -100); wf.lookAt(0, wf.position.y, 400); this.scene.add(wf); this.addHotspot(wf.position.clone().add(V3(0, 40, 0)), 'Көккөл сарқырамасы', 'point', p.id); }
    if (F.has('singingdune')) this.addHotspot(V3(0, 175, -250), 'Әнші құм · 150 м', 'point', p.id);
    if (F.has('fangs')) this.addHotspot(V3(120, 150, -130), '«Азу тістер»', 'point', p.id);
    if (F.has('peak')) this.addHotspot(V3(0, 680, -560), 'Хан Тәңірі · 7010 м', 'point', p.id);
    if (F.has('salt')) this.addHotspot(V3(meander(0, 140, 60), 20, 0), '−132 м · ең төмен нүкте', 'point', p.id);
    if (F.has('rice')) { const pad = new THREE.Mesh(new THREE.PlaneGeometry(400, 300), new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#7fbf4a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#4f8f3a'; c.lineWidth = 6; for (let i = 0; i < w; i += 32) { c.strokeRect(i, i % 64, 32, 32); } }, [4, 4]) })); pad.rotation.x = -Math.PI / 2; pad.position.set(meander(0, 160, 60) + 300, 3.5, 0); this.scene.add(pad); }
    // generic point hotspot near start
    if (!this.hotspots.some(h => h.kind === 'point' && h.id === p.id)) this.addHotspot(V3(C.start[0], this.ground(C.start[0], C.start[2] - 120) + 40, C.start[2] - 120), p.name, 'point', p.id);
  }
  photoPanel(id) {
    const g = new THREE.Group(), list = this.images[id] || [];
    g.add(box(16, 11, 0.8, mat('#0d2a5c', { m: 0.4, r: 0.4 }), 0, 9, 0));
    g.add(box(0.8, 4, 0.8, mat('#c9d2de', { m: 0.7 }), 0, 2, 0));
    const frame = box(16.4, 11.4, 0.5, mat('#f2c14e', { m: 1, r: 0.3, e: '#6b4a00', ei: 0.3 }), 0, 9, -0.2); g.add(frame);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(15, 8.4), mat('#1b4d9c', { e: '#0b2a6b', ei: 0.6 })); scr.position.set(0, 9.6, 0.45); g.add(scr);
    if (list.length && location.protocol !== 'file:') new THREE.TextureLoader().load(list[0].src, t => { t.colorSpace = THREE.SRGBColorSpace; scr.material = new THREE.MeshBasicMaterial({ map: t }); });
    const ex = this.data.expo.find(e => e.id === id);
    const cap = new THREE.Mesh(new THREE.PlaneGeometry(15, 1.8), new THREE.MeshBasicMaterial({ map: canvasTex(512, 64, (c, w, h) => { c.fillStyle = '#0d2a5c'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd34d'; c.font = 'bold 30px Montserrat, Arial'; c.textAlign = 'center'; c.fillText(ex ? ex.name : id, w / 2, 42); }) }));
    cap.position.set(0, 4.5, 0.45); g.add(cap);
    return g;
  }
  mineralCrystal(p, pos) {
    const colors = { 'Мұнай': '#2b2b2b', 'Табиғи газ': '#7fd8ff', 'Көмір': '#222', 'Кокстелетін көмір': '#222', 'Уран': '#b6ff4a', 'Алтын': '#ffd34d', 'Мыс': '#d9824a', 'Темір кені': '#6b6f78', 'Хром': '#9aa3ad', 'Мырыш, қорғасын': '#b8c0c8', 'Фосфорит': '#e8dcc0' };
    const c = colors[p.mineral] || '#c79bff';
    const g = new THREE.Group();
    for (let i = 0; i < 7; i++) { const cr = new THREE.Mesh(new THREE.OctahedronGeometry(3 + (i === 0 ? 3 : Math.random() * 2), 0), new THREE.MeshStandardMaterial({ color: c, metalness: 0.8, roughness: 0.15, emissive: c, emissiveIntensity: 0.25 })); cr.scale.y = 1.8; cr.position.set(i ? (Math.random() - 0.5) * 8 : 0, i ? 1 : 3, i ? (Math.random() - 0.5) * 8 : 0); cr.rotation.set(Math.random() * 0.5, Math.random() * 3, Math.random() * 0.5); g.add(cr); }
    const holo = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 0.4, 40), mat('#4df0ff', { e: '#00e1ff', ei: 1.5, t: true, op: 0.6 })); holo.position.y = -4; g.add(holo);
    g.position.copy(pos); this.scene.add(g);
    this.anim.push((dt, t) => { g.rotation.y += dt * 0.4; g.position.y = pos.y + Math.sin(t * 1.2) * 1.2; });
    this.addHotspot(pos.clone().add(V3(0, 16, 0)), 'Химия: ' + p.formula, 'mineral', p.id);
  }
  buildVegetation() {
    const C = this.cfg, r = rng(this.point.id.length * 13 + 1), d = new THREE.Object3D();
    const known = new Set(this.data.flora.map(f => f.id));
    const veg = [...C.veg];
    for (const f of this.point.flora || []) if (!veg.some(v => v[0] === f)) veg.push([f, 300]);
    for (const [id, count] of veg) {
      if (!FLORA_GEO[id]) continue;
      const inst = new THREE.InstancedMesh(FLORA_GEO[id](), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), count);
      inst.castShadow = !['stipa', 'greigii', 'schrenktulip', 'edelweiss', 'rhodiola', 'hypericum', 'chamomile', 'wormwood'].includes(id); inst.receiveShadow = true;
      let n = 0, tries = 0; const sc = FLORA_SCALE[id] || 1, where = FLORA_WHERE[id] || (() => true);
      const near = ['greigii', 'schrenktulip', 'edelweiss', 'rhodiola', 'hypericum', 'chamomile'].includes(id);
      while (n < count && tries < count * 12) {
        tries++;
        let x, z;
        if (near || r() < 0.15) { const a = r() * 6.28, dd = 30 + r() * 380; x = C.start[0] + Math.cos(a) * dd; z = C.start[2] - 200 + Math.sin(a) * dd; }
        else { x = (r() - 0.5) * S * 0.92; z = (r() - 0.5) * S * 0.92; }
        const h = this.height(x, z);
        if (C.water !== null && h < C.water + 0.6) continue;
        const e = 2, s = Math.min(1, (Math.abs(this.height(x + e, z) - h) + Math.abs(this.height(x, z + e) - h)) / e * 0.6);
        if (!where(h, s, C)) continue; if (C.vegFilter && !C.vegFilter(x, z, h)) continue;
        if (C.flats.some(f => f.r > 0 && Math.hypot(x - f.x, z - f.z) < f.r * 0.9) && !near) continue;
        d.position.set(x, h - 0.2, z); d.rotation.set(0, r() * 6.28, 0); d.scale.setScalar(sc * (0.7 + r() * 0.6)); d.updateMatrix(); inst.setMatrixAt(n++, d.matrix);
      }
      inst.count = n; inst.computeBoundingSphere();
      if (known.has(id)) { inst.userData.pick = { type: 'flora', id }; this.pickables.push(inst); }
      this.scene.add(inst);
    }
    if (C.reeds) {
      const inst = new THREE.InstancedMesh(M.geoReed(), new THREE.MeshStandardMaterial({ vertexColors: true }), 900); let n = 0;
      for (let k = 0; k < 9000 && n < 900; k++) { const x = (r() - 0.5) * S * 0.8, z = (r() - 0.5) * S * 0.8, h = this.height(x, z); if (h > -1.2 && h < 0.8) { d.position.set(x, h, z); d.scale.setScalar(1.5 + r()); d.updateMatrix(); inst.setMatrixAt(n++, d.matrix); } }
      inst.count = n; this.scene.add(inst);
    }
    // rocks
    const rocks = new THREE.InstancedMesh(M.geoRock(), new THREE.MeshStandardMaterial({ vertexColors: true, color: '#9a8c7c', roughness: 1, flatShading: true }), 220); let n = 0;
    for (let k = 0; k < 220; k++) { const x = (r() - 0.5) * S * 0.9, z = (r() - 0.5) * S * 0.9, h = this.height(x, z); if (C.flats.some(f => f.r > 0 && Math.hypot(x - f.x, z - f.z) < f.r)) continue; d.position.set(x, h, z); d.rotation.set(r(), r() * 6, r()); d.scale.setScalar(1 + r() * 4); d.updateMatrix(); rocks.setMatrixAt(n++, d.matrix); }
    rocks.count = n; rocks.castShadow = true; this.scene.add(rocks);
  }
  async buildAnimals() {
    const C = this.cfg, list = this.point.fauna || [], r = rng(99);
    for (const id of list) {
      const fa = this.fauna[id]; if (!fa) continue;
      const n = ['flamingo', 'saiga', 'horse', 'jeyran', 'kulan', 'pelican'].includes(id) ? 5 : ['eagle', 'bear', 'irbis', 'lynx'].includes(id) ? 1 : 2;
      for (let k = 0; k < n; k++) {
        let a; try { a = await createAnimal(fa); } catch (e) { console.warn(e); continue; }
        const aqua = fa.model === 'fish' || fa.model === 'seal';
        const glbFly = a.glb && a.flyer; // flamingo/stork glb are flying animations
        let hx = C.start[0] + (r() - 0.5) * 160, hz = C.start[2] - 120 - r() * 160;
        if (aqua && C.water !== null) { for (let t = 0; t < 200; t++) { const x = (r() - 0.5) * 700, z = (r() - 0.5) * 700; const h = this.height(x, z); if (fa.model === 'fish' ? h < C.water - 4 : Math.abs(h - C.water) < 1.5) { hx = x; hz = z; break; } } }
        if (!aqua && C.water !== null) { for (let t = 0; t < 60 && this.height(hx, hz) < C.water + 0.5; t++) { hx = C.start[0] + (r() - 0.5) * 300; hz = C.start[2] - 60 - r() * 300; } }
        const big = fa.model === 'fish' ? 4 : fa.model === 'marmot' ? 3 : glbFly ? 1.6 : ['saiga', 'gazelle', 'dog', 'lynx', 'cat'].includes(fa.model) ? 2.2 : 1.6;
        const o = a.obj; o.scale.setScalar(big); this.scene.add(o);
        o.userData.pick = { type: 'fauna', id };
        o.position.set(hx, this.height(hx, hz), hz);
        const tag = document.createElement('div'); tag.className = 'atag'; tag.textContent = fa.name.split('(')[0].trim(); tag.addEventListener('click', e => { e.stopPropagation(); this.hooks.onInfo('fauna', id); }); tag.addEventListener('pointerdown', e => e.stopPropagation());
        const lab = new CSS2DObject(tag); lab.position.y = (fa.model === 'camel' || fa.model === 'deer' ? 3.6 : 2.2); o.add(lab);
        const ani = { a, o, id, home: V3(hx, 0, hz), target: V3(hx, 0, hz), wait: r() * 3, aqua, fly: (a.flyer && !a.glb) || glbFly, phase: r() * 6, lab, fish: fa.model === 'fish' };
        this.animals.push(ani); this.pickables.push(o);
        if (k === 0) this.tourStops.push({ animal: ani, kind: 'fauna', id, title: fa.name });
      }
    }
    // flora tour stops (closest instance)
    for (const id of (this.point.flora || []).slice(0, 2)) this.tourStops.push({ flora: id, kind: 'flora', id, title: this.flora[id]?.name });
  }
  buildCrystals() {
    const C = this.cfg, r = rng(this.point.id.length * 7 + 3), m = new THREE.MeshStandardMaterial({ color: '#6ff7ff', emissive: '#14d8ff', emissiveIntensity: 1.6, metalness: 0.3, roughness: 0.1, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.28 + r(), d = 120 + r() * 260, x = C.start[0] + Math.cos(a) * d, z = C.start[2] - 220 + Math.sin(a) * d;
      const y = this.ground(x, z) + 12 + r() * 30;
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(2.2, 0), m); c.scale.y = 1.6; c.position.set(x, y, z); this.scene.add(c);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.12, 6, 32), mat('#ffd34d', { e: '#ffb300', ei: 2 })); c.add(halo);
      this.crystals.push(c);
      this.anim.push((dt, t) => { c.rotation.y += dt * 1.5; halo.rotation.x = t; c.position.y = y + Math.sin(t * 2 + i) * 1; });
    }
  }
  buildVehicle() {
    const C = this.cfg;
    this.drone = M.drone(); this.car = M.eCar();
    this.drone.scale.setScalar(1.6); this.car.scale.setScalar(1.6);
    this.scene.add(this.drone, this.car);
    const [x, , z] = C.start;
    this.pos = V3(x, this.ground(x, z) + (C.startAlt || 45), z); this.vel = V3(); this.yaw = Math.PI; this.camYaw = 0;
    if (!this.setVehicle(this.vehicleKind, true)) { this.setVehicle('drone', true); this.hooks.onVehicleFallback?.(); }
    this.snapCam = true;
  }
  isLand(x, z) { return this.cfg.water === null || this.height(x, z) > this.cfg.water + 0.4; }
  findLand(x, z) {
    if (this.isLand(x, z)) return [x, z];
    for (let r = 10; r < S / 2; r += 10) for (let a = 0; a < 6.28; a += 0.25) { const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (Math.abs(px) < S / 2 - 50 && Math.abs(pz) < S / 2 - 50 && this.isLand(px, pz) && this.height(px, pz) - (this.cfg.water ?? -1e9) > 1) return [px, pz]; }
    return null;
  }
  setVehicle(kind, silent) {
    if (this.drone && kind === 'car') {
      const l = this.findLand(this.pos.x, this.pos.z);
      if (!l) return false; // nothing to drive on (open sea)
      this.pos.x = l[0]; this.pos.z = l[1]; this.pos.y = this.height(l[0], l[1]) + 0.3; this.vel.set(0, 0, 0);
    }
    if (this.drone && kind === 'drone' && this.vehicleKind === 'car') this.pos.y += 25;
    this.vehicleKind = kind;
    if (!this.drone) return true;
    this.drone.visible = kind === 'drone'; this.car.visible = kind === 'car';
    this.camDist = kind === 'drone' ? 28 : 27; this.camPitch = kind === 'drone' ? 0.24 : 0.3;
    for (const wh of this.car.userData.wheels) wh.rotation.z = 0;
    return true;
  }
  get vehicle() { return this.vehicleKind === 'drone' ? this.drone : this.car; }
  // ---------------- picking ----------------
  pick(e) {
    const rc = new THREE.Raycaster(), m = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    rc.setFromCamera(m, this.camera);
    const hits = rc.intersectObjects(this.pickables, true);
    for (const h of hits) {
      let o = h.object; while (o && !o.userData.pick) o = o.parent;
      if (o) { const pk = o.userData.pick; this.hooks.onInfo(pk.type, pk.id); return; }
    }
  }
  // ---------------- фокус: гид айтып тұрған нысан үлкейеді, камера жақындайды ----------------
  focusOn(kind, id) {
    this.unfocus();
    let obj = null, A = null, temp = false;
    if (kind === 'fauna') {
      A = this.animals.filter(a => a.id === id).sort((a, b) => a.o.position.distanceTo(this.pos) - b.o.position.distanceTo(this.pos))[0];
      if (A) obj = A.o;
    } else if (kind === 'flora' && this.flora[id]) {
      obj = createPlant(this.flora[id]); temp = true;
      const ahead = this.pos.clone().add(V3(Math.sin(this.yaw) * 14, 0, Math.cos(this.yaw) * 14));
      if (this.cfg.water !== null && this.height(ahead.x, ahead.z) < this.cfg.water + 0.5) ahead.copy(this.pos);
      obj.position.set(ahead.x, this.height(ahead.x, ahead.z), ahead.z); obj.scale.setScalar(0.01); this.scene.add(obj);
    }
    if (!obj) return false;
    const base = temp ? 1 : obj.scale.x;
    obj.scale.setScalar(temp ? 1 : base); const bb = modelBox(obj), sz = bb.getSize(V3());
    const size = Math.max(sz.x, sz.y, sz.z) / (temp ? 1 : 1);
    const want = temp ? Math.max(1, 7 / Math.max(size, 0.1)) : base * Math.max(2.2, Math.min(4, 9 / Math.max(size, 0.1)));
    if (!temp) obj.scale.setScalar(base);
    this.focusF = { obj, A, base, temp, want, size0: size / (temp ? 1 : base), ang: this.yaw + Math.PI * 0.8, k: 0, look: obj.position.clone() };
    if (A) A.focus = true;
    this.vel.set(0, 0, 0);
    return true;
  }
  unfocus() {
    const F = this.focusF; if (!F) return; this.focusF = null;
    if (F.temp) { this.scene.remove(F.obj); disposeTree(F.obj); }
    else { F.obj.scale.setScalar(F.base); if (F.A) F.A.focus = false; }
    this.snapBack = true;
  }
  // ---------------- tour ----------------
  startTour() {
    const [sx, , sz] = this.cfg.start;
    const stops = [{ pos: V3(sx, this.ground(sx, sz - 150) + 60, sz - 150), kind: 'point', id: this.point.id }];
    const seen = new Set([this.point.id]);
    for (const st of this.tourStops) { const key = st.kind + ':' + st.id + ':' + (st.title || ''); if (st.kind === 'point' && st.id === this.point.id && seen.has(st.id) && !st.title) continue; if (seen.has(key)) continue; seen.add(key); stops.push(st); }
    this.tour = { stops: stops.slice(0, 12), i: -1, moving: false };
    this.nextStop();
  }
  stopTour() { this.tour = null; this.hooks.onTourEnd?.(false); }
  nextStop() {
    const T = this.tour; if (!T) return; this.unfocus();
    T.i++;
    if (T.i >= T.stops.length) { this.tour = null; this.hooks.onTourEnd?.(true); return; }
    const s = T.stops[T.i];
    let target;
    if (s.animal) target = s.animal.o.position.clone();
    else if (s.flora) { const inst = this.pickables.find(p => p.userData.pick?.id === s.flora && p.isInstancedMesh); const mtx = new THREE.Matrix4(); if (inst && inst.count) { inst.getMatrixAt(0, mtx); target = V3().setFromMatrixPosition(mtx); } else target = this.pos.clone(); }
    else target = s.pos.clone();
    T.target = target; T.moving = true; T.cur = s;
    this.hooks.onTourStep?.(T.i, T.stops.length, s);
  }
  // ---------------- update ----------------
  update(dt) {
    if (!this.scene) return;
    this.t += dt; const t = this.t;
    for (const f of this.anim) f(dt, t);
    const C = this.cfg, k = this.keys;
    // ---- vehicle control
    const v = this.vehicle; const isCar = this.vehicleKind === 'car';
    let fwd = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + this.joy.y;
    let turn = (k.KeyA || k.ArrowLeft ? 1 : 0) - (k.KeyD || k.ArrowRight ? 1 : 0) - this.joy.x;
    let up = (k.Space || k.KeyE || k.KeyR ? 1 : 0) - (k.ShiftLeft || k.ShiftRight || k.KeyQ || k.KeyF ? 1 : 0) + this.lift;
    const boost = (k.ControlLeft || k.KeyB) ? 2 : 1;
    const gy = this.ground(this.pos.x, this.pos.z);
    const manual = Math.abs(fwd) > 0.1 || Math.abs(turn) > 0.1 || Math.abs(up) > 0.1;
    if (this.focusF && manual) { this.unfocus(); this.hooks.onUnfocus?.(); }
    if (this.tour && manual) this.stopTour(); // оқушы өзі басқарса — гид-тур тоқтайды, көлік енді тек оған бағынады
    if (this.tour && this.tour.moving) {
      const T = this.tour, tg = T.target.clone(); const off = V3(Math.sin(t * 0.2) * 20, 0, 30);
      const want = tg.clone().add(off); want.y = isCar ? this.pos.y : Math.max(tg.y, this.ground(want.x, want.z)) + 14;
      const d = want.clone().sub(this.pos); if (isCar) d.y = 0; let dist = d.length();
      if (isCar) { T.stuck = (T.stuck || 0) + dt; if (T.last && T.last.distanceTo(this.pos) > 0.5) { T.stuck = 0; } T.last = this.pos.clone(); if (dist < 25 || T.stuck > 2.5) dist = 0; }
      if (dist > 3) { d.normalize(); this.vel.lerp(d.multiplyScalar(Math.min(45, dist * 0.8 + 8)), Math.min(1, dt * 2)); }
      else this.vel.multiplyScalar(0.9);
      const look = tg.clone().sub(this.pos); this.yaw = lerpAngle(this.yaw, Math.atan2(look.x, look.z), dt * 2.5);
      if (dist < 6 && T.moving) { T.moving = false; T.stuck = 0; this.hooks.onTourArrive?.(T.cur); }
      fwd = turn = up = 0;
    } else {
      this.yaw += turn * dt * 1.8;
      const sp = (isCar ? 34 : 30) * boost;
      const f = V3(Math.sin(this.yaw), 0, Math.cos(this.yaw)).multiplyScalar(fwd * sp);
      this.vel.x = lerp(this.vel.x, f.x, Math.min(1, dt * 2.2)); this.vel.z = lerp(this.vel.z, f.z, Math.min(1, dt * 2.2));
      this.vel.y = lerp(this.vel.y, up * 18 * boost, Math.min(1, dt * 3));
    }
    if (isCar) {
      // the e-car drives on the ground only: no lift, no driving into water
      this.vel.y = 0;
      const nx = this.pos.x + this.vel.x * dt, nz = this.pos.z + this.vel.z * dt;
      if (this.isLand(nx, nz)) { this.pos.x = nx; this.pos.z = nz; } else { this.vel.x = this.vel.z = 0; }
      this.pos.y = this.height(this.pos.x, this.pos.z) + 0.3;
    } else this.pos.addScaledVector(this.vel, dt);
    const lim = S / 2 - 40; this.pos.x = clamp(this.pos.x, -lim, lim); this.pos.z = clamp(this.pos.z, -lim, lim);
    const minY = isCar ? this.pos.y : this.ground(this.pos.x, this.pos.z) + 2.5;
    if (this.pos.y < minY) { this.pos.y = minY; if (this.vel.y < 0) this.vel.y = 0; }
    this.pos.y = Math.min(this.pos.y, minY + 700);
    const alt = this.pos.y - this.ground(this.pos.x, this.pos.z);
    v.position.copy(this.pos);
    if (!isCar) v.position.y += Math.sin(t * 2) * 0.12;
    const localV = this.vel.clone().applyAxisAngle(V3(0, 1, 0), -this.yaw);
    if (isCar) {
      const e = 3, sx = Math.sin(this.yaw) * e, sz = Math.cos(this.yaw) * e, rx = Math.cos(this.yaw) * e, rz = -Math.sin(this.yaw) * e;
      const pitch = Math.atan2(this.height(this.pos.x - sx, this.pos.z - sz) - this.height(this.pos.x + sx, this.pos.z + sz), 2 * e);
      const roll = Math.atan2(this.height(this.pos.x + rx, this.pos.z + rz) - this.height(this.pos.x - rx, this.pos.z - rz), 2 * e);
      v.rotation.set(clamp(pitch, -0.6, 0.6), this.yaw, clamp(roll, -0.5, 0.5), 'YXZ');
    } else v.rotation.set(clamp(localV.z * 0.012, -0.35, 0.35), this.yaw, clamp(-localV.x * 0.012 - turn * 0.15, -0.4, 0.4), 'YXZ');
    if (!isCar) for (const p of this.drone.userData.props) p.rotation.y += dt * 40;
    else {
      for (const wh of this.car.userData.wheels) { wh.rotation.z = 0; wh.children[0].rotation.x += dt * localV.z * 0.8; }
      this.car.userData.under.material.opacity = 0.15;
    }
    this.hooks.onHud?.({ alt, speed: this.vel.length() * 3.6, kind: this.vehicleKind });
    // ---- camera
    const camYaw = this.yaw + Math.PI + this.camYaw;
    const cd = this.camDist * (isCar ? 1 : 1);
    const ahead = isCar ? 4 : 12, lift = isCar ? 3 : 6;
    const target = this.pos.clone().add(V3(Math.sin(this.yaw) * ahead, lift, Math.cos(this.yaw) * ahead));
    const cp = target.clone().add(V3(Math.sin(camYaw) * Math.cos(this.camPitch) * cd, Math.sin(this.camPitch) * cd + 2, Math.cos(camYaw) * Math.cos(this.camPitch) * cd));
    cp.y = Math.max(cp.y, this.ground(cp.x, cp.z) + 2);
    if (this.snapCam) { this.camera.position.copy(cp); this.snapCam = false; } else this.camera.position.lerp(cp, Math.min(1, dt * 6));
    this.camera.lookAt(target);
    if (this.focusF) {
      const F = this.focusF; F.k = Math.min(1, F.k + dt * 1.2);
      const sc = F.obj.scale.x + (F.want - F.obj.scale.x) * Math.min(1, dt * 2.5); F.obj.scale.setScalar(sc);
      const size = F.size0 * sc, c = F.obj.position.clone().add(V3(0, size * 0.45, 0));
      if (!this.dragging) F.ang += dt * 0.18; else F.ang = this.yaw + Math.PI + this.camYaw;
      const d = size * 1.7 + 4;
      const want = c.clone().add(V3(Math.sin(F.ang) * d, size * 0.35 + 2, Math.cos(F.ang) * d)); want.y = Math.max(want.y, this.ground(want.x, want.z) + 1.5);
      F.cam = (F.cam || this.camera.position.clone()).lerp(want, Math.min(1, dt * 2.2)); F.look.lerp(c, Math.min(1, dt * 3));
      this.camera.position.copy(F.cam); this.camera.lookAt(F.look);
    }
    if (!this.dragging) this.camYaw = lerpAngle(this.camYaw, 0, dt * 0.4 * (Math.abs(fwd) > 0.1 ? 3 : 0));
    // ---- sun follows
    this.sun.position.copy(this.pos).addScaledVector(this.sunDir, 400); this.sun.target.position.copy(this.pos);
    // ---- guide drone: leads ahead / hovers near
    const gt = this.tour?.target ? this.tour.target.clone().add(V3(0, 22, 0)) : this.pos.clone().add(V3(Math.sin(this.yaw + 0.6) * 9, 5 + Math.sin(t * 1.5), Math.cos(this.yaw + 0.6) * 9));
    if (this.tour?.target && this.tour.moving) gt.lerp(this.pos, 0.0).add(V3(0, 0, 0));
    this.guide.position.lerp(gt, Math.min(1, dt * (this.tour ? 0.9 : 2.5)));
    this.guide.lookAt(this.camera.position); this.guide.userData.ring.rotation.z += dt * 2;
    // ---- animals
    for (const A of this.animals) this.updateAnimal(A, dt, t);
    // ---- crystals
    for (let i = this.crystals.length - 1; i >= 0; i--) { const c = this.crystals[i]; if (c.position.distanceTo(this.pos) < 9) { this.scene.remove(c); this.crystals.splice(i, 1); this.hooks.onCrystal?.(6 - this.crystals.length, 6); } }
    // ---- label visibility by distance
    for (const A of this.animals) A.lab.element.style.opacity = A.o.position.distanceTo(this.pos) < 140 ? 1 : 0;
    for (const h of this.hotspots) h.el.classList.toggle('far', h.pos.distanceTo(this.pos) > 520);
  }
  updateAnimal(A, dt, t) {
    const C = this.cfg, o = A.o;
    if (A.focus) { A.a.update(dt, !!A.fly, !!A.fly); if (!A.fly) o.position.y = A.aqua ? Math.max(this.height(o.position.x, o.position.z), (C.water ?? 0) - 0.3) : this.height(o.position.x, o.position.z); return; }
    if (A.fly) {
      const R = 40 + (A.phase % 3) * 15, sp = 0.25 + (A.phase % 1) * 0.1, a = t * sp + A.phase;
      const cy = Math.max(this.ground(A.home.x, A.home.z), C.water ?? -1e9) + (A.a.glb ? 9 : 30 + (A.phase % 2) * 15);
      o.position.set(A.home.x + Math.cos(a) * R, cy + Math.sin(t * 0.7 + A.phase) * 3, A.home.z + Math.sin(a) * R);
      o.rotation.set(0, -a, 0); o.rotateY(Math.PI); o.rotation.z = 0.25;
      A.a.update(dt, true, true); return;
    }
    if (A.fish) {
      const a = t * 0.15 + A.phase, R = 20; o.position.set(A.home.x + Math.cos(a) * R, (C.water ?? 0) - 2.5, A.home.z + Math.sin(a) * R); o.rotation.y = -a + Math.PI; A.a.update(dt, true); return;
    }
    A.wait -= dt;
    const pos = o.position, d = V3(A.target.x - pos.x, 0, A.target.z - pos.z), dist = d.length();
    let moving = false;
    if (A.wait <= 0 && dist > 1.5) {
      moving = true; d.normalize();
      const sp = (A.a.speed || 1.5) * (A.aqua ? 0.4 : 1) * o.scale.x * 0.7;
      pos.x += d.x * sp * dt; pos.z += d.z * sp * dt;
      const want = Math.atan2(d.x, d.z); o.rotation.y = lerpAngle(o.rotation.y, want, dt * 3);
    } else if (A.wait <= 0) {
      A.wait = 2 + Math.random() * 5;
      for (let i = 0; i < 10; i++) {
        const tx = A.home.x + (Math.random() - 0.5) * 120, tz = A.home.z + (Math.random() - 0.5) * 120, h = this.height(tx, tz);
        if (C.water === null || (A.aqua ? Math.abs(h - C.water) < 2 : h > C.water + 0.5)) { A.target.set(tx, 0, tz); break; }
      }
    }
    pos.y = A.aqua ? Math.max(this.height(pos.x, pos.z), (C.water ?? 0) - 0.3) : this.height(pos.x, pos.z);
    A.a.update(dt, moving);
  }
  enter() { this.active = true; this.labels.domElement.style.display = ''; }
  exit() { this.unfocus(); this.active = false; this.labels.domElement.style.display = 'none'; this.tour = null; this.keys = {}; }
  resize(w, h) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.labels.setSize(w, h); }
  render() { if (this.scene) { this.renderer.render(this.scene, this.camera); this.labels.render(this.scene, this.camera); } }
  dispose() {
    if (!this.scene) return;
    // remove CSS2D elements
    this.scene.traverse(o => { if (o.isCSS2DObject && o.element.parentNode) o.element.parentNode.removeChild(o.element); });
    disposeTree(this.scene); this.scene = null;
  }
  launchRocket() {
    if (!this.rocket || this.launching) return; this.launching = true;
    const rk = this.rocket, y0 = this.rocketY;
    const smoke = [], sm = new THREE.MeshStandardMaterial({ color: '#f2f2f2', transparent: true, opacity: 0.85, roughness: 1 });
    const fire = new THREE.Mesh(new THREE.ConeGeometry(3, 18, 16), new THREE.MeshBasicMaterial({ color: '#ffb02e', transparent: true, opacity: 0.9 })); fire.rotation.x = Math.PI; fire.position.y = -8; rk.add(fire); fire.visible = false;
    const light = new THREE.PointLight('#ffae3d', 0, 300); rk.add(light);
    let tt = 0;
    const f = (dt) => {
      tt += dt; if (tt < 10) return; // countdown (audio)
      fire.visible = true; light.intensity = 30; fire.scale.y = 1 + Math.sin(tt * 30) * 0.15;
      const k = tt - 10; rk.position.y = y0 + k * k * 4; rk.rotation.z = Math.min(0.25, k * 0.01);
      if (smoke.length < 160 && Math.random() < 0.9) { const s = new THREE.Mesh(new THREE.SphereGeometry(4 + Math.random() * 5, 8, 6), sm); s.position.set(rk.position.x + (Math.random() - 0.5) * 8, Math.max(this.rocketY, rk.position.y - 10), rk.position.z + (Math.random() - 0.5) * 8); s.userData.v = V3((Math.random() - 0.5) * 12, Math.random() * 2, (Math.random() - 0.5) * 12); this.scene.add(s); smoke.push(s); }
      for (const s of smoke) { s.position.addScaledVector(s.userData.v, dt); s.scale.multiplyScalar(1 + dt * 0.25); }
      if (k > 30) { this.anim.splice(this.anim.indexOf(f), 1); smoke.forEach(s => this.scene.remove(s)); rk.position.y = y0; rk.rotation.z = 0; fire.visible = false; light.intensity = 0; this.launching = false; }
    };
    this.anim.push(f);
    // move camera to good spot
    this.pos.set(160, this.ground(160, 160) + 40, 160); this.yaw = Math.atan2(-160, -160); this.camYaw = 0; this.camPitch = 0.05;
  }
}
function lerpAngle(a, b, t) { let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI; if (d < -Math.PI) d += Math.PI * 2; return a + d * Math.min(1, t); }
function box(w, h, d, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; }
function sph2(r, m, x, y, z) { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), m); o.position.set(x, y, z); return o; }
