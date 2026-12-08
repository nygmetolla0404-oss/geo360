// Симуляциялық ойындар: Аралды құтқару · Биіктік пен климат · Қаратау кен орны менеджері · Уақыт пен Күн
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import C from './content.js';
import * as S from './store.js';
import * as V from './voice.js';
import * as M from './models.js';
import { BORDER } from './map.js';
import { mat, canvasTex, rng, makeSky, waterMaterial, fbm, ridged, smooth } from './util.js';
import { checkBadges } from './progress.js';
import { $, esc, icons, toast, app } from './ui.js';

const SIM = Object.fromEntries(C.sims.map(s => [s.id, s]));
// ---------- шағын 3D көрініс ----------
function view3d(el, { cam = [0, 60, 120], target = [0, 0, 0], bg = '#cfe6f5', fog = null } = {}) {
  const r = new THREE.WebGLRenderer({ antialias: true }); r.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  el.prepend(r.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(bg); if (fog) scene.fog = new THREE.Fog(bg, fog[0], fog[1]);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.5, 5000); camera.position.set(...cam);
  const ctl = new OrbitControls(camera, r.domElement); ctl.target.set(...target); ctl.enableDamping = true; ctl.maxPolarAngle = 1.45; ctl.update();
  scene.add(new THREE.HemisphereLight('#e8f4ff', '#6b5a40', 1.1));
  const sun = new THREE.DirectionalLight('#fff3dc', 2.4); sun.position.set(80, 120, 60); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 150, bottom: -150, far: 500 }); scene.add(sun);
  const pm = new THREE.PMREMGenerator(r); const es = new THREE.Scene(); es.add(makeSky('#3d7fd6', '#b8dcff', '#f2f7ff', new THREE.Vector3(.4, .6, .3), 50)); scene.environment = pm.fromScene(es, 0.02).texture;
  const anim = []; let alive = true, t = 0; const clock = new THREE.Clock();
  const size = () => { const w = el.clientWidth || 600, h = el.clientHeight || 460; r.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(size); ro.observe(el); size();
  r.setAnimationLoop(() => { if (!alive) return; const dt = Math.min(clock.getDelta(), .05); t += dt; anim.forEach(f => f(dt, t)); ctl.update(); r.render(scene, camera); });
  return { scene, camera, ctl, anim, sun, dispose() { alive = false; ro.disconnect(); r.setAnimationLoop(null); r.dispose(); r.forceContextLoss?.(); r.domElement.remove(); } };
}
function winSim(id, win) {
  const u = S.me(); const s = SIM[id];
  if (win) { if (u) { const was = u.prog.sims[id]?.done; u.prog.sims[id] = { done: true, t: Date.now() }; if (!was) u.points += 20; checkBadges(u, toast); S.persist(u); app.refreshUser?.(); app.questSimDone?.(id); } V.say(s.win, s.title); }
  else V.say(s.lose, s.title);
}
function chart(cv, series, x0, x1, yMax) {
  const c = cv.getContext('2d'), W = cv.width = cv.clientWidth * 2, H = cv.height = cv.clientHeight * 2; c.clearRect(0, 0, W, H);
  c.strokeStyle = '#efe7d6'; c.lineWidth = 2; c.font = '20px Inter'; c.fillStyle = '#8a958f';
  for (let k = 0; k <= 4; k++) { const y = 16 + (H - 46) * k / 4; c.beginPath(); c.moveTo(50, y); c.lineTo(W - 10, y); c.stroke(); }
  for (let yr = Math.ceil(x0 / 20) * 20; yr <= x1; yr += 20) { const x = 50 + (W - 60) * (yr - x0) / (x1 - x0); c.fillText(yr, x - 22, H - 6); }
  for (const s of series) { c.strokeStyle = s.color; c.lineWidth = 4; c.beginPath(); s.pts.forEach(([x, y], i) => { const px = 50 + (W - 60) * (x - x0) / (x1 - x0), py = 16 + (H - 46) * (1 - Math.min(1, y / s.max)); i ? c.lineTo(px, py) : c.moveTo(px, py); }); c.stroke(); }
  if (series[0].goal != null) { const py = 16 + (H - 46) * (1 - series[0].goal / series[0].max); c.setLineDash([10, 8]); c.strokeStyle = '#16a34a'; c.lineWidth = 2; c.beginPath(); c.moveTo(50, py); c.lineTo(W - 10, py); c.stroke(); c.setLineDash([]); }
}
function frame(root, id, ctlHTML) {
  const s = SIM[id];
  root.innerHTML = `<div class="pg-head"><div><div class="eyebrow">Симуляция · ${esc(s.sub)}</div><h2>${esc(s.title)}</h2><p>${esc(s.intro)}</p></div><div class="sp"></div>
    <button class="btn ghost" id="simBack"><span data-i="back"></span>Барлық симуляциялар</button><button class="btn gold" id="simListen"><span data-i="headphones"></span>Тыңдау</button></div>
    <div class="sim-wrap"><div class="sim-view" id="simView"><div class="sim-ov" id="simOv"></div></div><div class="sim-ctl" id="simCtl">${ctlHTML}</div></div>`;
  icons(root);
  root.querySelector('#simBack').onclick = () => app.go('sims');
  root.querySelector('#simListen').onclick = () => V.say(s.intro, s.title);
}

// ================= 1. АРАЛ =================
function aral(root) {
  frame(root, 'aral', `
    <div class="ctl"><label>Сырдария суын суаруға алу <span class="val" id="vW">25 км³/жыл</span></label><input type="range" id="w" min="0" max="30" step="1" value="25"></div>
    <div class="ctl"><label class="toggle"><input type="checkbox" id="drip"> Тамшылатып суаруға көшу (суды 40 % үнемдейді)</label></div>
    <div class="ctl"><label class="toggle"><input type="checkbox" id="dam"> Көкарал бөгетін салу</label><label style="margin-top:8px">Салынған жылы <span class="val" id="vY">2005</span></label><input type="range" id="dy" min="1965" max="2035" step="1" value="2005"></div>
    <canvas class="sim-chart" id="ch"></canvas>
    <div style="display:flex;gap:8px"><button class="btn gold" id="run" style="flex:1"><span data-i="play"></span>1960 → 2040</button><button class="btn ghost" id="reset"><span data-i="refresh"></span></button></div>
    <div id="res"></div>`);
  const el = root.querySelector('#simView'), v = view3d(el, { cam: [0, 120, 170], bg: '#d7ecfa', fog: [300, 900] });
  const sc = v.scene;
  // жер беті: құм + тұзды табан
  const ground = new THREE.Mesh(new THREE.CircleGeometry(400, 96), new THREE.MeshStandardMaterial({ map: canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#d9c08d'; c.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { c.fillStyle = `rgba(${150 + Math.random() * 60},${120 + Math.random() * 50},${80 + Math.random() * 40},.25)`; c.fillRect(Math.random() * w, Math.random() * h, 3, 3); } }, [6, 6]), roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; sc.add(ground);
  const salt = new THREE.Mesh(new THREE.CircleGeometry(100, 96), new THREE.MeshStandardMaterial({ color: '#efe9dc', roughness: .9 })); salt.rotation.x = -Math.PI / 2; salt.position.y = .05; salt.scale.set(1, .62, 1); sc.add(salt);
  const wm = waterMaterial('#2fa6d8', '#0d4f8a', .94); v.anim.push(dt => wm.uniforms.t.value += dt);
  const lake = new THREE.Mesh(new THREE.CircleGeometry(100, 96), wm); lake.rotation.x = -Math.PI / 2; lake.position.y = .4; lake.scale.set(1, .62, 1); sc.add(lake);
  const r = rng(4);
  for (let i = 0; i < 6; i++) { const a = r() * 6.28, d = 72 + r() * 26, w = M.shipwreck(); w.position.set(Math.cos(a) * d, 0, Math.sin(a) * d * .62); w.scale.setScalar(.55); w.rotation.y = r() * 6; sc.add(w); }
  const dam = new THREE.Mesh(new THREE.BoxGeometry(80, 4, 5), mat('#a7a091', { r: .8 })); dam.position.set(0, 2, -10); dam.rotation.y = .2; dam.visible = false; dam.castShadow = true; sc.add(dam);
  for (let i = 0; i < 5; i++) { const y = M.yurt(3); const a = -0.6 + i * 0.25; y.position.set(Math.cos(a) * 150, 0, Math.sin(a) * 150 * .62 + 30); sc.add(y); }
  const boat = M.yacht(); boat.scale.setScalar(.8); sc.add(boat); v.anim.push((dt, t) => { const s = lake.scale.x; boat.visible = s > .35; boat.position.set(Math.cos(t * .2) * 50 * s, .6, Math.sin(t * .2) * 30 * s); boat.rotation.y = -t * .2; });
  const ov = root.querySelector('#simOv'), $c = s => root.querySelector(s);
  let st = null, hist = [], timer = 0;
  const reset = () => { st = { y: 1960, V: 100, S: 1000 }; hist = [[1960, 6000, 10]]; draw(); root.querySelector('#res').innerHTML = ''; };
  const area = V_ => 6000 * Math.pow(Math.max(V_, 0.5) / 100, 0.7);
  const draw = () => {
    const A = area(st.V), s = st.S / st.V; const k = Math.sqrt(A / 6000);
    lake.scale.set(k, k * .62, k); dam.visible = $c('#dam').checked && st.y >= +$c('#dy').value;
    ov.innerHTML = `<div class="chip">Жыл<b>${st.y}</b></div><div class="chip">Кіші Арал ауданы<b>${Math.round(A).toLocaleString('ru')} км²</b></div><div class="chip">Тұздылық<b>${s.toFixed(1)} г/л</b></div><div class="chip">Су көлемі<b>${st.V.toFixed(0)} км³</b></div>`;
    chart($c('#ch'), [{ color: '#0f7ab8', max: 7000, goal: 3000, pts: hist.map(h => [h[0], h[1]]) }, { color: '#dc2626', max: 70, pts: hist.map(h => [h[0], h[2]]) }], 1960, 2040);
  };
  const step = () => {
    const W = +$c('#w').value * ($c('#drip').checked ? .6 : 1), dam_ = $c('#dam').checked && st.y >= +$c('#dy').value;
    const I = Math.max(0, 30 - W), A = area(st.V), E = A / 1000, D = dam_ ? 0 : .08 * st.V, s = st.S / st.V;
    st.V = Math.min(100, Math.max(1, st.V + I - E - D)); st.S = Math.max(50, st.S - D * s + I * 1); st.y++;
    hist.push([st.y, area(st.V), st.S / st.V]); draw();
  };
  $c('#w').oninput = () => { $c('#vW').textContent = $c('#w').value + ' км³/жыл'; };
  $c('#dy').oninput = () => { $c('#vY').textContent = $c('#dy').value; };
  $c('#reset').onclick = () => { clearInterval(timer); reset(); };
  $c('#run').onclick = () => {
    clearInterval(timer); reset(); V.stop();
    timer = setInterval(() => {
      step();
      if (st.y >= 2040) { clearInterval(timer); const A = area(st.V), s = st.S / st.V, win = A > 3000 && s <= 15;
        root.querySelector('#res').innerHTML = `<div class="result ${win ? 'win' : 'lose'}">${win ? 'Жеңіс!' : 'Мақсатқа жетпеді.'} 2040: ауданы ${Math.round(A)} км², тұздылық ${s.toFixed(1)} г/л. Мақсат: > 3000 км² және ≤ 15 г/л.</div>`; winSim('aral', win); }
    }, 90);
  };
  reset(); const off = v.dispose; return () => { clearInterval(timer); off(); };
}

// ================= 2. БИІКТІК ПЕН КЛИМАТ =================
function alt(root) {
  frame(root, 'alt', `
    <div class="ctl"><b>Тапсырма <span id="rn">1</span> / 3</b><p id="task" style="margin:6px 0 0;font-size:14px"></p></div>
    <div class="ctl"><label>Сенің болжамың (°C)<input class="inp" id="guess" type="number" step="0.5" style="width:110px"></label><button class="btn gold wide" id="check" style="margin-top:8px"><span data-i="check"></span>Тексеру</button><div id="fb" class="fb"></div></div>
    <div class="ctl"><label>Альпинистті жылжыту: биіктік <span class="val" id="vh">1000 м</span></label><input type="range" id="h" min="1000" max="7000" step="100" value="1000"><div class="muted" style="font-size:12.5px;margin-top:6px">Табиғат белдеуі: <b id="zone"></b></div></div>
    <div class="ctl muted" style="font-size:12.5px">Формула: T = T₀ − 6 · (h − 1000) / 1000</div>`);
  const el = root.querySelector('#simView'), v = view3d(el, { cam: [150, 90, 170], target: [0, 45, 0], bg: '#bcdcf7', fog: [400, 1200] });
  const geo = new THREE.ConeGeometry(110, 140, 160, 60, false); geo.translate(0, 70, 0);
  const p = geo.attributes.position, col = []; const cc = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = ridged(x * .03 + 3, z * .03, 4) * 14 * (y / 140) * (1 - y / 150) + fbm(x * .05, z * .05) * 4; const k = 1 + n / 40; p.setX(i, x * k); p.setZ(i, z * k); p.setY(i, y + n * .4);
    const hm = 1000 + (y / 140) * 6000; cc.set(hm < 1200 ? '#c9b77b' : hm < 1700 ? '#7aa04a' : hm < 2800 ? '#2f6a3a' : hm < 3500 ? '#8fa36a' : hm < 4200 ? '#7b6f63' : '#f5f8ff'); col.push(cc.r, cc.g, cc.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const mtn = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, flatShading: true })); mtn.castShadow = mtn.receiveShadow = true; v.scene.add(mtn);
  const base = new THREE.Mesh(new THREE.CircleGeometry(500, 64), mat('#b7a777', { r: 1 })); base.rotation.x = -Math.PI / 2; base.receiveShadow = true; v.scene.add(base);
  const climber = new THREE.Group(); climber.add(new THREE.Mesh(new THREE.CapsuleGeometry(1.6, 3, 6, 12), mat('#e4572e', { r: .5 }))); const hd = new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 12), mat('#f1c27d')); hd.position.y = 3.6; climber.add(hd);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.6), mat('#00afca', { ds: true })); flag.position.set(2.2, 6, 0); climber.add(flag); climber.scale.setScalar(1.6); v.scene.add(climber);
  const ray = new THREE.Raycaster();
  const place = h => { const y = (h - 1000) / 6000 * 140; ray.set(new THREE.Vector3(200, y + 2, 60), new THREE.Vector3(-1, 0, -.3).normalize()); const hit = ray.intersectObject(mtn)[0]; if (hit) climber.position.copy(hit.point); else climber.position.set(0, 140, 0); v.ctl.target.set(climber.position.x * .5, Math.max(30, climber.position.y), climber.position.z * .5); };
  const zone = h => h < 1200 ? 'шөлейт дала' : h < 1700 ? 'жапырақты орман, алма' : h < 2800 ? 'шырша ормандары' : h < 3500 ? 'альпі шалғыны' : h < 4200 ? 'жалаңаш жартас' : 'мәңгі қар мен мұздық';
  const $c = s => root.querySelector(s); let round = 0, okN = 0, T0, H;
  const newTask = () => { T0 = [18, 22, 26, 30][Math.floor(Math.random() * 4)]; H = [2500, 3200, 4000, 4800, 5500, 6400, 6995][Math.floor(Math.random() * 7)];
    $c('#rn').textContent = round + 1; $c('#task').innerHTML = `Тау етегінде (1000 м) ауа температурасы <b>+${T0} °C</b>. Альпинист <b>${H} м</b> биіктікке көтерілді. Мұндағы температура қанша?`; $c('#guess').value = ''; $c('#fb').textContent = ''; };
  $c('#h').oninput = () => { const h = +$c('#h').value; $c('#vh').textContent = h + ' м'; $c('#zone').textContent = zone(h); place(h); };
  $c('#check').onclick = () => {
    const g = parseFloat(String($c('#guess').value).replace(',', '.')); if (isNaN(g)) return;
    const real = T0 - 6 * (H - 1000) / 1000; $c('#h').value = H; $c('#h').oninput();
    const ok = Math.abs(g - real) <= 1.5; if (ok) okN++; V.blip(ok);
    $c('#fb').className = 'fb ' + (ok ? 'ok' : 'bad'); $c('#fb').textContent = (ok ? 'Дұрыс! ' : 'Қате. ') + `T = ${T0} − 6 · ${(H - 1000) / 1000} = ${real.toFixed(1)} °C · ${zone(H)}`;
    round++;
    setTimeout(() => { if (round >= 3) { const win = okN >= 3; $c('#task').innerHTML = `<div class="result ${win ? 'win' : 'lose'}">${okN} / 3 дұрыс болжам. ${win ? 'Шың бағындырылды!' : 'Қайта көріңіз — үш болжам да дұрыс болуы керек.'}</div><button class="btn ghost sm" id="again" style="margin-top:8px">Қайта бастау</button>`; winSim('alt', win); $c('#again').onclick = () => { round = 0; okN = 0; newTask(); }; } else newTask(); }, 2200);
  };
  $c('#h').oninput(); newTask();
  return v.dispose;
}

// ================= 3. ҚАРАТАУ КЕН ОРНЫ МЕНЕДЖЕРІ =================
function mine(root) {
  frame(root, 'mine', `
    <div class="ctl"><b>Жыл <span id="yr">1</span> / 8</b> <span class="muted" id="evt" style="font-size:12.5px"></span></div>
    <div class="ctl"><small class="muted">Өндіріс көлемі</small><div class="choice-row" data-g="p"><button data-v="1">Аз</button><button data-v="2" class="on">Орташа</button><button data-v="3">Көп</button></div></div>
    <div class="ctl"><small class="muted">Шаң сүзгісі мен су тазарту</small><div class="choice-row" data-g="f"><button data-v="0" class="on">Жоқ</button><button data-v="1">Орнату</button><button data-v="2">Жерді қалпына келтіру</button></div></div>
    <div class="ctl"><small class="muted">Қоғамға көмек</small><div class="choice-row" data-g="c"><button data-v="0" class="on">Жоқ</button><button data-v="1">Мектеп</button><button data-v="2">Жол мен су</button></div></div>
    <div class="ctl"><small class="muted">Экологиялық есеп</small><div class="choice-row" data-g="h" style="grid-template-columns:1fr 1fr"><button data-v="1" class="on">Адал есеп</button><button data-v="0">Ластауды жасыру</button></div></div>
    <div class="meters" id="mt"></div>
    <button class="btn gold wide" id="next"><span data-i="arrow"></span>Жылды аяқтау</button><div id="res"></div>`);
  const el = root.querySelector('#simView'), v = view3d(el, { cam: [120, 110, 160], target: [0, 0, 0], bg: '#d6e6f2', fog: [300, 900] });
  const sc = v.scene, r = rng(9);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(800, 800, 80, 80), mat('#b9a77a', { r: 1, flat: true })); const gp = g.geometry.attributes.position;
  for (let i = 0; i < gp.count; i++) { const x = gp.getX(i), y = gp.getY(i); gp.setZ(i, Math.max(0, ridged(x * .006, y * .006, 4) * 60 * smooth(160, 380, Math.hypot(x, y)))); } g.geometry.computeVertexNormals();
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; sc.add(g);
  let pit = M.openPit(60, 3, '#c9b083'); sc.add(pit);
  const trees = []; for (let i = 0; i < 70; i++) { const t = new THREE.Mesh(M.geoDeciduous('#4f8f36'), new THREE.MeshStandardMaterial({ vertexColors: true })); const a = r() * 6.28, d = 80 + r() * 90; t.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); t.scale.setScalar(.9 + r() * .6); t.castShadow = true; sc.add(t); trees.push(t); }
  const houses = []; for (let i = 0; i < 10; i++) { const h = new THREE.Group(); h.add(new THREE.Mesh(new THREE.BoxGeometry(8, 6, 8), mat('#efe6d2'))); const rf = new THREE.Mesh(new THREE.ConeGeometry(7, 4, 4), mat('#a63d2a')); rf.position.y = 5; rf.rotation.y = Math.PI / 4; h.add(rf); const w = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2), new THREE.MeshStandardMaterial({ color: '#333', emissive: '#ffcf6b', emissiveIntensity: 0 })); w.position.set(0, 0, 4.05); h.add(w); h.userData.w = w; h.position.set(-120 + (i % 5) * 16, 3, 110 + Math.floor(i / 5) * 18); sc.add(h); houses.push(h); }
  const school = new THREE.Group(); school.add(new THREE.Mesh(new THREE.BoxGeometry(26, 9, 14), mat('#f2c14e'))); school.position.set(-30, 4.5, 140); school.visible = false; sc.add(school);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(10, 240), mat('#555b60')); road.rotation.x = -Math.PI / 2; road.rotation.z = .5; road.position.set(-40, .2, 60); road.visible = false; sc.add(road);
  const trucks = [0, 1, 2].map(i => { const t = M.dumpTruck(); t.scale.setScalar(1.2); sc.add(t); return t; });
  v.anim.push((dt, tt) => trucks.forEach((t, i) => { const a = tt * .3 + i * 2.1; t.position.set(Math.cos(a) * 75, 0, Math.sin(a) * 75); t.rotation.y = -a; }));
  const dustTex = canvasTex(64, 64, (c, w, h) => { const gr = c.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(200,180,140,.9)'); gr.addColorStop(1, 'rgba(200,180,140,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const dust = []; for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, transparent: true, depthWrite: false, opacity: 0 })); s.scale.setScalar(30); s.position.set((r() - .5) * 80, 10 + r() * 50, (r() - .5) * 80); sc.add(s); dust.push(s); }
  v.anim.push((dt) => dust.forEach(s => { s.position.y += dt * 6; s.position.x += dt * 4; if (s.position.y > 90) { s.position.y = 8; s.position.x = (r() - .5) * 80; } }));
  const $c = s => root.querySelector(s);
  let st, done = false;
  const reset = () => { st = { y: 1, money: 1.5, eco: 80, trust: 60, res: 20, mined: 0, road: false, school: false, hid: 0, caught: 0 }; done = false; render(); };
  const pick = gname => +root.querySelector(`[data-g="${gname}"] .on`).dataset.v;
  root.querySelectorAll('.choice-row').forEach(row => row.querySelectorAll('button').forEach(b => b.onclick = () => { row.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); }));
  const render = () => {
    $c('#yr').textContent = Math.min(st.y, 8);
    const M_ = [['Бюджет', Math.max(0, st.money) / 6 * 100, st.money.toFixed(1) + ' млрд', '#d4ad52'], ['Экология', st.eco, Math.round(st.eco), '#16a34a'], ['Халық сенімі', st.trust, Math.round(st.trust), '#0369a1'], ['Кен қоры', st.res / 20 * 100, st.res, '#7c3aed']];
    $c('#mt').innerHTML = M_.map(([n, p, val, c]) => `<div class="meter" style="--c:${c}"><span>${n}</span><div class="bar"><i style="width:${Math.max(0, Math.min(100, p))}%"></i></div><b>${val}</b></div>`).join('');
    root.querySelector('#simOv').innerHTML = `<div class="chip">Жыл<b>${Math.min(st.y, 8)} / 8</b></div><div class="chip">Өндірілді<b>${st.mined} млн т</b></div><div class="chip">Экология<b>${Math.round(st.eco)}</b></div><div class="chip">Сенім<b>${Math.round(st.trust)}</b></div>`;
    const lv = Math.round(st.eco / 100 * trees.length); trees.forEach((t, i) => t.visible = i < lv);
    houses.forEach(h => h.userData.w.material.emissiveIntensity = st.trust / 60);
    sc.remove(pit); pit = M.openPit(60 + st.mined * 1.2, 3 + Math.floor(st.mined / 3), '#c9b083'); sc.add(pit);
    school.visible = st.school; road.visible = st.road;
  };
  $c('#next').onclick = () => {
    if (done) { reset(); $c('#res').innerHTML = ''; $c('#next').innerHTML = `${'<span data-i="arrow"></span>'}Жылды аяқтау`; icons(root); return; }
    const p = Math.min(pick('p'), st.res), f = pick('f'), c = pick('c'), h = pick('h'); let ev = '';
    st.res -= p; st.mined += p;
    st.money += p * 1.25 - 0.8 - (f === 1 ? .6 : f === 2 ? .9 : 0) - (c === 1 ? .5 : c === 2 ? .7 : 0) + (st.road ? .25 : 0);
    st.eco += -p * 6 + (f === 1 ? 9 : f === 2 ? 14 : 0) + 1.5;
    st.trust += (c === 1 ? 8 : c === 2 ? 7 : 0) + (h ? 3 : 0) - (st.eco < 35 ? 10 : 0) - (p === 3 && f === 0 ? 4 : 0);
    if (c === 1) st.school = true; if (c === 2) st.road = true;
    if (!h) { st.hid++; if (Math.random() < .45) { st.money -= 2.5; st.trust -= 25; st.caught++; ev = 'Тексеру ластауды анықтады: айыппұл 2,5 млрд, сенім күрт төмендеді!'; } else ev = 'Ластау жасырылды… әзірге.'; }
    const rnd = Math.random(); if (!ev) ev = rnd < .25 ? 'Фосфор бағасы өсті: +0,5 млрд' : rnd < .4 ? 'Құрғақшылық: экология −5' : 'Тыныш жыл.'; if (ev.startsWith('Фосфор')) st.money += .5; if (ev.startsWith('Құрғақ')) st.eco -= 5;
    st.eco = Math.max(0, Math.min(100, st.eco)); st.trust = Math.max(0, Math.min(100, st.trust)); st.y++;
    dust.forEach(s => s.material.opacity = f === 0 ? .12 * p : .03);
    $c('#evt').textContent = '· ' + ev; render();
    if (st.y > 8 || st.money < -2) {
      done = true; const win = st.money >= 3 && st.eco >= 50 && st.trust >= 60;
      $c('#res').innerHTML = `<div class="result ${win ? 'win' : 'lose'}">${win ? 'Тұрақты даму! ' : 'Мақсатқа жетпедің. '}Бюджет ${st.money.toFixed(1)} млрд (≥ 3), экология ${Math.round(st.eco)} (≥ 50), сенім ${Math.round(st.trust)} (≥ 60).${st.hid ? ` Ластау ${st.hid} рет жасырылды — адал есеп әрқашан тиімдірек.` : ' Сен барлық жылы адал есеп бердің!'}</div>`;
      $c('#next').innerHTML = '<span data-i="refresh"></span>Қайта ойнау'; icons(root); winSim('mine', win);
    }
  };
  reset(); return v.dispose;
}

// ================= 4. УАҚЫТ ПЕН КҮН =================
function time(root) {
  const Q = [
    { q: 'Әлемдік уақыт UTC бойынша 07:00. Астанада сағат неше (UTC+5)?', a: ['12:00', '02:00', '07:00', '10:00'] },
    { q: 'Ұшақ Астанадан 10:00-де ұшып, Лондонға 6 сағатта жетеді. Лондон UTC+0. Лондонда жергілікті уақыт неше?', a: ['11:00', '16:00', '10:00', '21:00'] },
    { q: 'Бойлықтар айырмасы 15 градус болса, күн уақыты неше сағатқа ерекшеленеді?', a: ['1 сағат', '15 сағат', '24 сағат', '0,5 сағат'] },
    { q: 'Ақтау (51° ш.б.) мен Өскемен (82,6° ш.б.) арасындағы күн уақытының айырмасы шамамен қанша?', a: ['≈ 2 сағат', '≈ 31 сағат', '≈ 5 сағат', 'Айырма жоқ'] },
  ];
  frame(root, 'time', `
    <div class="ctl"><label>Әлемдік уақыт (UTC) <span class="val" id="vu">07:00</span></label><input type="range" id="u" min="0" max="23.5" step="0.5" value="7"></div>
    <div class="ctl" id="clocks" style="font-size:13px;display:grid;grid-template-columns:1fr 1fr;gap:4px"></div>
    <div class="ctl" id="qbox"></div><div id="res"></div>`);
  const el = root.querySelector('#simView'), v = view3d(el, { cam: [0, 40, 260], bg: '#061a2c' });
  v.scene.environment = null; v.scene.children.filter(o => o.isLight).forEach(o => v.scene.remove(o));
  // жұлдыздар
  const sg = new THREE.BufferGeometry(), sp = []; const r = rng(3); for (let i = 0; i < 1500; i++) { const a = r() * 6.28, b = Math.acos(2 * r() - 1), d = 1500; sp.push(d * Math.sin(b) * Math.cos(a), d * Math.cos(b), d * Math.sin(b) * Math.sin(a)); }
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); v.scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#fff', size: 2 })));
  // глобус текстурасы: ендік/бойлық торы + Қазақстан + қалалар
  const CITIES = [['Астана', 71.43, 51.13, 5], ['Ақтау', 51.16, 43.65, 5], ['Лондон', -0.12, 51.5, 0], ['Мәскеу', 37.6, 55.75, 3], ['Пекин', 116.4, 39.9, 8], ['Токио', 139.7, 35.7, 9], ['Дубай', 55.3, 25.2, 4], ['Нью-Йорк', -74, 40.7, -5]];
  const tex = canvasTex(2048, 1024, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#16507a'); g.addColorStop(.5, '#1d6fa3'); g.addColorStop(1, '#16507a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const X = lon => (lon + 180) / 360 * w, Y = lat => (90 - lat) / 180 * h;
    // шартты құрлықтар (стильдендірілген эллипстер)
    c.fillStyle = '#5f8a4c'; [[20, 50, 70, 22], [80, 45, 90, 25], [100, 20, 40, 18], [20, 5, 30, 32], [-100, 45, 50, 22], [-60, -15, 30, 35], [135, -25, 30, 15]].forEach(([lo, la, rw, rh]) => { c.beginPath(); c.ellipse(X(lo), Y(la), rw / 360 * w, rh / 180 * h, 0, 0, 7); c.fill(); });
    c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1.5; for (let lo = -180; lo <= 180; lo += 15) { c.beginPath(); c.moveTo(X(lo), 0); c.lineTo(X(lo), h); c.stroke(); } for (let la = -75; la <= 75; la += 15) { c.beginPath(); c.moveTo(0, Y(la)); c.lineTo(w, Y(la)); c.stroke(); }
    c.fillStyle = '#d4ad52'; c.strokeStyle = '#fff3c4'; c.lineWidth = 3; c.beginPath(); BORDER.forEach(([lo, la], i) => i ? c.lineTo(X(lo), Y(la)) : c.moveTo(X(lo), Y(la))); c.closePath(); c.fill(); c.stroke();
    c.font = 'bold 22px Inter'; CITIES.forEach(([n, lo, la]) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(X(lo), Y(la), 6, 0, 7); c.fill(); c.fillText(n, X(lo) + 9, Y(la) - 8); });
  });
  const sunDir = new THREE.Vector3(1, 0, 0);
  const gm = new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, sun: { value: sunDir } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; void main(){ vUv=uv; vN=normalize((modelMatrix*vec4(normal,0.)).xyz); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform sampler2D map; uniform vec3 sun; varying vec2 vUv; varying vec3 vN; void main(){ vec3 c=texture2D(map,vUv).rgb; float d=dot(normalize(vN),normalize(sun)); float k=smoothstep(-.08,.12,d); vec3 night=c*.18+vec3(.02,.03,.08); gl_FragColor=vec4(mix(night,c*(.75+.35*max(d,0.)),k),1.); }' });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(80, 96, 64), gm); v.scene.add(globe);
  const atm = new THREE.Mesh(new THREE.SphereGeometry(84, 64, 48), new THREE.MeshBasicMaterial({ color: '#6fc3ff', transparent: true, opacity: .12, side: THREE.BackSide })); v.scene.add(atm);
  globe.rotation.y = -Math.PI / 2 - THREE.MathUtils.degToRad(71); // Қазақстан алдыңғы жақта
  const $c = s => root.querySelector(s); const pad = n => String(Math.floor(n)).padStart(2, '0') + ':' + (n % 1 ? '30' : '00');
  const upd = () => { const U = +$c('#u').value; $c('#vu').textContent = pad(U);
    // UTC=U кезінде Күн тура төбеде тұратын бойлық: 180 − 15·U
    const lon = THREE.MathUtils.degToRad(180 - 15 * U); const local = new THREE.Vector3(Math.cos(lon), 0.2, -Math.sin(lon)).normalize(); sunDir.copy(local.applyAxisAngle(new THREE.Vector3(0, 1, 0), globe.rotation.y));
    $c('#clocks').innerHTML = CITIES.map(([n, , , z]) => `<div><b>${n}</b> <span class="muted">UTC${z >= 0 ? '+' : ''}${z}</span> · ${pad(((U + z) % 24 + 24) % 24)}</div>`).join(''); };
  $c('#u').oninput = upd; upd();
  let i = 0, ok = 0;
  const ask = () => { if (i >= Q.length) { const win = ok >= 3; $c('#qbox').innerHTML = `<div class="result ${win ? 'win' : 'lose'}">${ok} / ${Q.length} дұрыс. ${win ? 'Уақыт шебері!' : 'Кемінде 3 дұрыс жауап керек.'}</div><button class="btn ghost sm" id="again" style="margin-top:8px">Қайта</button>`; $c('#again').onclick = () => { i = 0; ok = 0; ask(); }; winSim('time', win); return; }
    const q = Q[i], order = [0, 1, 2, 3].sort(() => Math.random() - .5);
    $c('#qbox').innerHTML = `<b>Сұрақ ${i + 1} / ${Q.length}</b><p style="margin:6px 0 8px;font-size:14px">${esc(q.q)}</p><div class="opts">${order.map(j => `<button class="opt" data-j="${j}">${esc(q.a[j])}</button>`).join('')}</div>`;
    $c('#qbox').querySelectorAll('.opt').forEach(b => b.onclick = () => { const good = +b.dataset.j === 0; if (good) ok++; V.blip(good); b.classList.add(good ? 'ok' : 'bad'); if (!good) $c(`#qbox .opt[data-j="0"]`).classList.add('ok'); $c('#qbox .opts').classList.add('done'); setTimeout(() => { i++; ask(); }, 1500); });
  };
  ask(); v.anim.push(dt => { atm.rotation.y += dt * .02; });
  return v.dispose;
}

const IMPL = { aral, alt, mine, time };
export function openSim(root, id) { const f = IMPL[id]; return f ? f(root) : null; }
