// GEO 360° — негізгі қосымша: 3D карта, 360° линза, портал, квесттер, киіз үй, беттер, кіру
import * as THREE from 'three';
import DATA from './data.js';
import IMAGES from './images.js';
import C from './content.js';
import { ICONS } from './icons.js';
import { MapWorld, toXZ } from './map.js';
import { ExploreWorld } from './explore.js';
import { YurtWorld } from './yurt.js';
import { MuseumWorld } from './museum.js';
import { initMuseum, showMuseum, forceOpen } from './museumui.js';
import * as S from './store.js';
import * as V from './voice.js';
import * as CL from './cloud.js';
import { checkBadges, nextStep, routeProgress, shuffleIdx, scoreDiag, buildRoute } from './progress.js';
import { renderDiag } from './diag.js';
import { renderTeacher } from './teacher.js';
import { openSim } from './sims.js';
import { renderRoute, renderQuests, renderSims, renderPed, renderAuthor, renderShare, stepInfo, goStep } from './pages.js';
import { $, $$, esc, icons, ic, toast, wait, app, initials, colorOf, optsHTML } from './ui.js';

const Q = new URLSearchParams(location.search), TEST = Q.get('test');
if (Q.has('debug') || TEST) addEventListener('error', e => { const el = $('#err'); el.hidden = false; el.textContent += (e.message || e) + ' @' + (e.lineno || '') + '\n'; });
if (TEST) document.body.classList.add('notrans');
icons();
const P = Object.fromEntries(DATA.points.map(p => [p.id, p]));
const CATS = DATA.categories;
const LENS = C.lenses, LID = Object.fromEntries(LENS.map(l => [l.id, l]));
const QD = Object.fromEntries(C.quests.map(q => [q.id, q]));
const imgs = id => IMAGES[id] || [];

// ---------------- renderer + әлемдер ----------------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!TEST });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02; renderer.outputColorSpace = THREE.SRGBColorSpace;
$('#stage').prepend(renderer.domElement);
const map = new MapWorld(renderer, DATA, IMAGES, id => onMapPick(id));
// 360° компас сақинасы (алтын)
const compass = new THREE.Group(); {
  const gold = new THREE.MeshStandardMaterial({ color: '#d9b45a', metalness: 1, roughness: .28, emissive: '#3a2a05', emissiveIntensity: .25 });
  const R = 112; const ring = new THREE.Mesh(new THREE.TorusGeometry(R, .9, 16, 220), gold); ring.rotation.x = Math.PI / 2; compass.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(R + 7, .35, 8, 220), gold); ring2.rotation.x = Math.PI / 2; compass.add(ring2);
  const ticks = new THREE.Group(); for (let d = 0; d < 360; d += 5) { const big = d % 30 === 0; const t = new THREE.Mesh(new THREE.BoxGeometry(big ? .9 : .4, .4, big ? 6 : 3), gold); const a = d * Math.PI / 180; t.position.set(Math.sin(a) * (R + 3.5), 0, -Math.cos(a) * (R + 3.5)); t.rotation.y = -a; ticks.add(t); }
  compass.add(ticks);
  const mk = (txt, a, big) => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.font = `700 ${big ? 96 : 54}px Cormorant Garamond, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f3d98f'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 10; g.fillText(txt, 128, 64);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false })); s.scale.set(big ? 22 : 16, big ? 11 : 8, 1); const r = R + 18; s.position.set(Math.sin(a) * r, 4, -Math.cos(a) * r); compass.add(s); };
  mk('С', 0, true); mk('Ш', Math.PI / 2, true); mk('О', Math.PI, true); mk('Б', Math.PI * 1.5, true);
  for (const d of [30, 60, 120, 150, 210, 240, 300, 330]) mk(d + '°', d * Math.PI / 180, false);
  compass.position.set(0, -3, 4); compass.scale.set(1, 1, .62); map.scene.add(compass);
  compass.userData.ticks = ticks;
}
const explore = new ExploreWorld(renderer, DATA, IMAGES, {
  onInfo: (kind, id) => { if (kind === 'launch') return launch(); if (kind === 'point' || kind === 'mineral') { openCard(id, curLens); } else showCreature(kind, id); },
  onCrystal: (n, total) => { const u = S.me(); if (u) { u.points += 3; S.persist(u); refreshUser(); } V.blip(); toast(`Білім кристалы: ${n}/${total} · +3 ұпай`); $('#gCr').textContent = `${n}/${total}`; },
  onHud: (() => { let last = 0; return h => { const t = performance.now(); if (t - last < 120) return; last = t; $('#gAlt').textContent = Math.round(h.alt); $('#gSpd').textContent = Math.round(h.speed); }; })(),
  onTourStep: (i, n) => { $('#tourStep').textContent = `${i + 1}/${n}`; },
  onTourArrive: s => tourArrive(s),
  onTourEnd: () => { clearTimeout(tourTimer); tourOn = false; $('#tourCtl').hidden = true; $('#tourBtn').hidden = false; },
  onVehicleFallback: () => { toast('Бұл жерде тек су — дронмен ұшамыз'); setTimeout(vehButtons, 0); },
});
const yurt = new YurtWorld(renderer, id => yurtPick(id));
const museum = new MuseumWorld(renderer, DATA, { onPick: () => { } });
initMuseum(museum);
map.exit(); explore.exit(); yurt.exit(); museum.exit();
// басқару пернелері: батырма фокуста қалса, Space/Enter оны қайта баспасын; терезеден шыққанда перне «жабысып» қалмасын
const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyE', 'KeyQ', 'ShiftLeft', 'ShiftRight']);
addEventListener('keydown', e => { const a = document.activeElement; if (MOVE_KEYS.has(e.code) && a && a !== document.body && a.matches?.('button,a,[tabindex]') && !a.closest('input,textarea,select,form')) a.blur(); }, true);
addEventListener('blur', () => { for (const w of [map, explore, museum]) if (w.keys) for (const k in w.keys) w.keys[k] = false; });

let view = 'hero', world = 'map', heroT = 0;
const clock = new THREE.Clock(); let frameSkip = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), .05);
  if (view === 'sim') return;
  if (view === 'page' || view === 'diag') { if ((frameSkip = (frameSkip + 1) % 3)) return; }
  if (world === 'map') {
    if (view === 'hero') { heroT += dt * .05; const a = heroT + .6; map.tween = null; map.camera.position.set(Math.sin(a) * 150 - 40, 70 + Math.sin(heroT * 2) * 6, Math.cos(a) * 120 + 10); map.controls.target.set(-10, 0, 6); map.camera.lookAt(map.controls.target); }
    compass.userData.ticks.rotation.y += dt * .02;
    map.update(dt); map.render();
  } else if (world === 'explore') { explore.update(dt); explore.render(); }
  else if (world === 'yurt') { yurt.update(dt); yurt.render(); }
  else if (world === 'museum') { museum.update(dt); museum.render(); }
});
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); map.resize(innerWidth, innerHeight); explore.resize(innerWidth, innerHeight); yurt.resize(innerWidth, innerHeight); museum.resize(innerWidth, innerHeight); });
function setWorld(w) {
  if (world === w) return;
  if (world === 'map') map.exit(); if (world === 'explore') explore.exit(); if (world === 'yurt') yurt.exit(); if (world === 'museum') museum.exit();
  world = w;
  if (w === 'map') map.enter(); if (w === 'explore') explore.enter(); if (w === 'yurt') yurt.enter(); if (w === 'museum') museum.enter();
}

// ---------------- навигация ----------------
let simCleanup = null;
function go(v, arg) {
  if (simCleanup) { try { simCleanup(); } catch { } simCleanup = null; }
  V.stop();
  const page = $('#page'), root = $('#pageIn');
  $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.go === v || (v === 'sim' && b.dataset.go === 'sims') || (v === 'diag' && b.dataset.go === 'route')));
  $('#yurtUI').hidden = v !== 'yurt'; $('#museumUI').hidden = v !== 'museum'; $('#hud').hidden = true; $('#touchctl').hidden = true;
  if (v !== 'map') closeCard();
  if (v === 'hero') { setWorld('map'); map.controls.enabled = false; view = 'hero'; page.hidden = true; document.body.dataset.view = 'hero'; return; }
  if (v === 'map') { if (world === 'explore') backToMap(true); setWorld('map'); if (!map.active) map.enter(); view = 'map'; page.hidden = true; document.body.dataset.view = 'map'; map.controls.enabled = !map.vehMode; if (heroT) { map.overview(); heroT = 0; } updateNextBar(); return; }
  if (v === 'museum') { if (world === 'explore') backToMap(true); setWorld('museum'); view = 'museum'; page.hidden = true; document.body.dataset.view = 'museum'; showMuseum(arg); if (!TEST && !sessionStorage.mk) { sessionStorage.mk = 1; toast('Музейде жүру: W/S (↑/↓) — алға/артқа, A/D (←/→) — бұрылу, тышқанмен — айналдыру', 5000); } return; }
  if (v === 'yurt') { setWorld('yurt'); view = 'yurt'; page.hidden = true; document.body.dataset.view = 'yurt'; renderYurt(); V.say(C.sections.yurt, 'Киіз үй-сынып'); return; }
  if (world !== 'map') setWorld('map');
  map.controls.enabled = false;
  view = v === 'sim' ? 'sim' : v === 'diag' ? 'diag' : 'page'; page.hidden = false; document.body.dataset.view = view; page.scrollTop = 0; root.innerHTML = '';
  if (v === 'route') renderRoute(root);
  else if (v === 'quests') renderQuests(root);
  else if (v === 'sims') renderSims(root);
  else if (v === 'sim') simCleanup = openSim(root, arg);
  else if (v === 'ped') { renderPed(root); }
  else if (v === 'author') renderAuthor(root);
  else if (v === 'share') renderShare(root);
  else if (v === 'teacher') renderTeacher(root);
  else if (v === 'diag') renderDiag(root, arg || 'A');
  curPage = v; curArg = arg;
}
let curPage = '', curArg = null;
$$('[data-go]').forEach(b => b.addEventListener('click', () => go(b.dataset.go)));
Object.assign(app, { go, openPoint: (id, l) => { go('map'); openCard(id, l || 'geo'); map.flyTo(id, 30, 1.2); }, startQuest, startFind, openAuth, refreshUser, questSimDone, seedDemo });

// ---------------- бүйір мәзір және жиылатын панельдер ----------------
const FOLDS = JSON.parse(localStorage.getItem('geo360-folds') || '{}');
for (const id in FOLDS) if (FOLDS[id]) document.getElementById(id)?.classList.add('folded');
document.addEventListener('click', e => { const b = e.target.closest('[data-fold]'); if (!b) return; e.stopPropagation(); const el = document.getElementById(b.dataset.fold); if (!el) return; const f = el.classList.toggle('folded'); FOLDS[b.dataset.fold] = f; localStorage.setItem('geo360-folds', JSON.stringify(FOLDS)); });
const sbSaved = localStorage.getItem('geo360-sb'); document.body.classList.toggle('sb-fold', sbSaved ? sbSaved === '1' : innerWidth < 1280);
$('#sideFold').onclick = () => { const f = document.body.classList.toggle('sb-fold'); localStorage.setItem('geo360-sb', f ? '1' : '0'); };
$('#menuBtn').onclick = () => document.body.classList.toggle('sb-open');
$$('#nav button').forEach(b => b.addEventListener('click', () => document.body.classList.toggle('sb-open', false)));

// ---------------- hero ----------------
$('#heroLenses').innerHTML = LENS.map(l => `<span class="lens-chip" style="--c:${l.color}"><i>${ic(l.icon)}</i>${l.name}</span>`).join('');
$('#heroStats').innerHTML = [[DATA.points.length, '3D нысан'], [6, 'пәндік линза'], [C.diagA.length * 2, 'диагностикалық тапсырма'], [C.quests.length, 'квест-маршрут'], [C.sims.length, 'симуляциялық ойын'], [C.museum.floors.length, 'қабатты Бәйтерек-музей'], [Object.keys(window.AUDIO_KEYS || {}).length, 'қазақша аудиогид']].map(([n, t]) => `<div><b>${n}</b><small>${t}</small></div>`).join('');
$('#loading').hidden = true;
$('#heroStart').onclick = () => { const u = S.me(); if (S.isTeacher()) go('teacher'); else if (u && !S.isGuest()) go(u.diagA ? 'route' : 'diag', 'A'); else openAuth(); };
$('#heroGuest').onclick = () => { S.setWho('guest'); refreshUser(); go('map'); V.say(C.sections.guest, 'Қонақ режимі'); };

// ---------------- кіру ----------------
function openAuth(tab = 'login') { $('#auth').hidden = false; setAuthTab(tab); $('#authErr').hidden = true; V.say(C.sections.welcome, 'GEO 360°'); }
function setAuthTab(t) { $$('[data-at]').forEach(b => b.classList.toggle('on', b.dataset.at === t)); $('#fLogin').hidden = t !== 'login'; $('#fReg').hidden = t !== 'reg'; }
$$('[data-at]').forEach(b => b.onclick = () => setAuthTab(b.dataset.at));
$$('[data-close]').forEach(b => b.onclick = () => { $('#' + b.dataset.close).hidden = true; V.stop(); });
const authErr = m => { const e = $('#authErr'); e.textContent = m; e.hidden = false; };
$('#fLogin').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target);
  try { if (CL.enabled()) await CL.pullAll(); const w = await S.login(f.get('l'), f.get('p')); $('#auth').hidden = true; e.target.reset(); refreshUser();
    if (w === 'teacher') { if (CL.enabled()) CL.watch(); go('teacher'); toast('Қош келдіңіз, ұстаз!'); } else { const u = S.me(); toast(`Сәлем, ${u.name.split(' ')[0]}!`); go(u.diagA ? 'route' : 'diag', 'A'); } } catch (err) { authErr(err.message); } };
$('#fReg').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target);
  try { if (CL.enabled()) await CL.pullAll(); await S.register({ name: f.get('n'), cls: f.get('c'), login: f.get('l'), pass: f.get('p') }); S.setWho(String(f.get('l')).trim().toLowerCase()); $('#auth').hidden = true; e.target.reset(); refreshUser(); go('diag', 'A'); } catch (err) { authErr(err.message); } };
$('#authGuest').onclick = () => { $('#auth').hidden = true; $('#heroGuest').click(); };
$('#userChip').onclick = () => {
  const w = S.current(); if (!w) return openAuth();
  if (confirm((S.isTeacher() ? 'Мұғалім кабинетінен' : S.isGuest() ? 'Қонақ режимінен' : 'Аккаунттан') + ' шығу керек пе?')) { S.logout(); refreshUser(); go('hero'); toast('Сіз шықтыңыз'); }
};
function refreshUser() {
  const w = S.current(), u = S.me();
  document.body.classList.toggle('is-teacher', S.isTeacher());
  if (S.isTeacher()) { $('#userAv').textContent = 'Р'; $('#userName').textContent = 'Мұғалім'; $('#userSub').textContent = 'кабинет · шығу'; }
  else if (u) { $('#userAv').textContent = initials(u.name); $('#userName').textContent = u.name; $('#userSub').textContent = `${u.points} ұпай${u.route ? ' · маршрут ' + routeProgress(u) + '%' : ''}`; }
  else { $('#userAv').textContent = '?'; $('#userName').textContent = 'Кіру'; $('#userSub').textContent = 'тіркелу / кіру'; }
  for (const id in map.markers) map.markers[id].el.classList.toggle('done', !!u?.prog.visited.includes(id));
}
S.onChange(remote => { refreshUser(); if (view === 'yurt') renderYurt(); if (remote && curPage === 'teacher' && view === 'page' && !document.activeElement?.closest('#pageIn form')) renderTeacher($('#pageIn')); });
setInterval(() => { S.heartbeat(); if (view === 'yurt') renderYurt(); }, 30000); S.heartbeat();
$('#muteBtn').onclick = () => { V.setMuted(!V.isMuted()); $('#muteBtn').innerHTML = ICONS[V.isMuted() ? 'mute' : 'sound']; toast(V.isMuted() ? 'Аудиогид өшірілді' : 'Аудиогид қосылды'); };
$('#muteBtn').innerHTML = ICONS[V.isMuted() ? 'mute' : 'sound'];
$('#subsPlay').onclick = () => V.toggle(); $('#subsClose').onclick = () => V.stop();

// ---------------- карта: санаттар, іздеу ----------------
const active = new Set(Object.keys(CATS));
$('#railCount').textContent = DATA.points.length + ' нысан · ' + Object.keys(CATS).length + ' санат';
$('#cats').innerHTML = Object.entries(CATS).map(([k, c]) => `<button class="cat" data-k="${k}" style="--c:${c.color}"><span class="ci">${ic(c.icon)}</span><span class="t">${esc(c.name)}</span><small>${DATA.points.filter(p => p.kind === k).length}</small></button>`).join('');
$$('#cats .cat').forEach(b => b.onclick = () => showCatList(b.dataset.k));
function listHTML(list, title, color) {
  return `<div class="cl-h"><button class="ibtn sm" id="clBack" style="background:var(--sand);color:var(--em)">${ic('back')}</button><b style="color:${color || 'var(--em)'}">${esc(title)}</b>${color ? '<button class="btn ghost sm" id="clOnly">Тек осы</button>' : ''}</div>` +
    list.map(p => `<button class="cl-item" data-id="${p.id}"><span class="cl-ph" style="background-image:url('${imgs(p.id)[0]?.src || ''}')"></span><span><b>${esc(p.name)}</b><small>${esc(p.region || '')}</small></span></button>`).join('');
}
function bindList(k) {
  $('#catList').querySelectorAll('.cl-item').forEach(b => b.onclick = () => { const id = b.dataset.id; if (!active.has(P[id].kind)) { active.add(P[id].kind); map.setFilter(active); } map.flyTo(id, 46, 1.2); map.highlight(id, true); setTimeout(() => map.highlight(id, false), 2500); openCard(id); });
  $('#clBack').onclick = () => { $('#catList').hidden = true; $('#cats').hidden = false; $('#search').value = ''; };
  $('#clOnly')?.addEventListener('click', () => { const only = active.size === 1 && active.has(k); active.clear(); (only ? Object.keys(CATS) : [k]).forEach(x => active.add(x)); map.setFilter(active); $$('#cats .cat').forEach(x => x.classList.toggle('off', !active.has(x.dataset.k))); toast(only ? 'Барлық санат көрсетілді' : 'Картада тек «' + CATS[k].name + '»'); });
}
function showCatList(k) { $('#cats').hidden = true; const L = $('#catList'); L.hidden = false; L.innerHTML = listHTML(DATA.points.filter(p => p.kind === k), CATS[k].name, CATS[k].color); bindList(k); }
$('#search').oninput = e => { const q = e.target.value.trim().toLowerCase(); if (!q) { $('#catList').hidden = true; $('#cats').hidden = false; return; } $('#cats').hidden = true; const L = $('#catList'); L.hidden = false; L.innerHTML = listHTML(DATA.points.filter(p => (p.name + ' ' + (p.region || '')).toLowerCase().includes(q)), `Іздеу: «${q}»`); bindList(); };
$('#railFold').onclick = () => $('#rail').classList.toggle('fold');
// көлік
map.onNear = id => { const b = $('#nearGo'); if (id) { b.hidden = false; b.innerHTML = `${ic('globe')}Кіру: ${esc(P[id].name)} <kbd>Enter</kbd>`; b.onclick = () => enterPortal(id); } else b.hidden = true; };
map.onHud = () => { };
$$('#mapTools [data-mv]').forEach(b => b.onclick = () => { const k = b.dataset.mv || null; map.setVehicleMode(k); $$('#mapTools [data-mv]').forEach(x => x.classList.toggle('on', x === b)); $('#touchctl').hidden = !k; $('#liftbtns').hidden = k === 'car'; if (k) toast(k === 'drone' ? 'Дрон: W/S — алға/артқа, A/D — бұрылу, Space/Shift — биіктік, Enter — порталға кіру' : 'Электромобиль: W/S, A/D, нысанға жақындап Enter', 4500); });
$('#mvOver').classList.add('on');
function updateNextBar() {
  const u = S.me(), bar = $('#nextBar'); const s = u && u.route ? nextStep(u) : null;
  if (!s || quest) { bar.hidden = true; return; }
  const inf = stepInfo(s); bar.hidden = false; bar.innerHTML = `${ic('route')}<span>Маршруттың келесі қадамы: <b>${esc(inf.t)}</b></span><button class="btn gold sm" id="nbGo">Бару</button>`;
  $('#nbGo').onclick = () => goStep(s);
}

// ---------------- нысан картасы + 360° линза ----------------
let cardId = null, curLens = 'geo', creature = null;
function wheelSVG(sel, done) {
  const n = LENS.length, cx = 75, cy = 75, R = 70, r = 38; let g = '';
  LENS.forEach((l, i) => { const a0 = -Math.PI / 2 + i / n * Math.PI * 2 + .03, a1 = a0 + Math.PI * 2 / n - .06; const p = (a, rr) => `${(cx + Math.cos(a) * rr).toFixed(2)},${(cy + Math.sin(a) * rr).toFixed(2)}`;
    const am = (a0 + a1) / 2; g += `<g class="seg ${l.id === sel ? '' : 'off'}" data-l="${l.id}"><path d="M${p(a0, R)} A${R},${R} 0 0 1 ${p(a1, R)} L${p(a1, r)} A${r},${r} 0 0 0 ${p(a0, r)}Z" fill="${l.color}"/><g transform="translate(${(cx + Math.cos(am) * 54 - 8).toFixed(1)},${(cy + Math.sin(am) * 54 - 8).toFixed(1)}) scale(.9)" color="#fff">${ic(l.icon)}</g>${done[l.id] ? `<circle cx="${(cx + Math.cos(am) * 66).toFixed(1)}" cy="${(cy + Math.sin(am) * 66).toFixed(1)}" r="5" fill="#fff" stroke="${l.color}" stroke-width="2"/>` : ''}</g>`; });
  const cnt = Object.values(done).filter(Boolean).length;
  g += `<circle cx="${cx}" cy="${cy}" r="33" fill="#0b2a24"/><text x="${cx}" y="${cy - 2}" text-anchor="middle" fill="#f0d58e" font-family="Cormorant Garamond,serif" font-weight="700" font-size="22">360°</text><text x="${cx}" y="${cy + 15}" text-anchor="middle" fill="#cfe2dc" font-size="10" font-weight="700">${cnt}/6</text>`;
  return `<svg viewBox="0 0 150 150">${g}</svg>`;
}
function openCard(id, lens) {
  const p = P[id]; if (!p) return; creature = null; cardId = id; curLens = lens || curLens || 'geo'; if (!p.lens[curLens]) curLens = 'geo';
  const c = CATS[p.kind], list = imgs(id);
  $('#card').hidden = false; $('#card').style.setProperty('--c', c.color);
  $('#cardPh').innerHTML = (list[0] ? `<img src="${list[0].src}" alt="${esc(p.name)}">` : '') + (list.length > 1 ? `<div class="thumbs">${list.slice(0, 4).map((x, i) => `<button class="${i ? '' : 'on'}" data-i="" style="background-image:url('${x.src}')" data-k="${i}"></button>`).join('')}</div>` : '');
  $('#cardPh').querySelectorAll('.thumbs button').forEach(b => b.onclick = () => { $('#cardPh img').src = list[+b.dataset.k].src; $('#cardPh').querySelectorAll('.thumbs button').forEach(x => x.classList.toggle('on', x === b)); });
  $('#cardKind').innerHTML = `<i></i>${esc(c.name)}`; $('#cardKind').style.setProperty('--c', c.color);
  $('#cardTitle').textContent = p.name; $('#cardSub').textContent = `${p.region || ''} · ${p.lat.toFixed(2)}° с.е., ${p.lon.toFixed(2)}° ш.б.`;
  $('#portalBtn').hidden = world === 'explore' && explore.point?.id === id; $('#portalBtn').onclick = () => enterPortal(id);
  $('#listenBtn').onclick = () => V.say(p.lens[curLens].t, `${p.name} · ${LID[curLens].name}`);
  $('#cardCredit').innerHTML = list.length ? `Фото: <a href="${list[0].page}" target="_blank" rel="noopener">Wikimedia Commons / Wikipedia</a> (CC BY-SA)` : '';
  $('.lens-wrap').hidden = false;
  renderLens();
  const u = S.me(); if (u && !u.prog.visited.includes(id) && world === 'map') { /* картадан ашу — тек көру */ }
}
function renderLens() {
  const p = P[cardId], u = S.me(), L = LID[curLens], data = p.lens[curLens];
  const done = Object.fromEntries(LENS.map(l => [l.id, u?.prog.lens[cardId + ':' + l.id] === 1]));
  $('#wheel').innerHTML = wheelSVG(curLens, done) + `<div class="lbls">${LENS.map(l => `<button style="--c:${l.color}" class="${l.id === curLens ? 'on' : ''} ${done[l.id] ? 'ok' : ''}" data-l="${l.id}"><i></i>${l.name}</button>`).join('')}</div>`;
  $('#wheel').querySelectorAll('[data-l]').forEach(b => b.onclick = () => { curLens = b.dataset.l; renderLens(); V.say(P[cardId].lens[curLens].t, `${P[cardId].name} · ${LID[curLens].name}`); });
  const order = shuffleIdx(data.q.a.length, cardId.length * 13 + curLens.length * 7);
  const prev = u?.prog.lens[cardId + ':' + curLens];
  $('#lensBody').style.setProperty('--c', L.color);
  $('#lensBody').innerHTML = `<h4>${ic(L.icon)}${L.name} линзасы<button class="btn ghost sm" id="lensListen">${ic('headphones')}</button></h4>
    ${curLens === 'geo' ? `<ul class="facts">${p.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}<p>${esc(data.t)}</p>
    <div class="task" style="--c:${L.color}"><div class="tq"><span>Тапсырма</span>${esc(data.q.q)}</div><div class="opts">${optsHTML(data.q.a, order)}</div><div class="fb" id="lensFb">${prev === 1 ? '✓ Бұл тапсырма орындалған' : ''}</div></div>`;
  $('#lensListen').onclick = () => V.say(data.t, `${p.name} · ${L.name}`);
  const opts = $('#lensBody .opts');
  opts.querySelectorAll('.opt').forEach(b => b.onclick = () => {
    const ok = +b.dataset.j === 0; V.blip(ok); b.classList.add(ok ? 'ok' : 'bad');
    const fb = $('#lensFb'); fb.className = 'fb ' + (ok ? 'ok' : 'bad');
    const k = cardId + ':' + curLens;
    if (ok) { opts.classList.add('done'); if (u) { const first = u.prog.lens[k] === undefined; if (u.prog.lens[k] !== 1) { u.prog.lens[k] = 1; const pts = first ? 5 : 2; u.points += pts; u.log.push({ t: Date.now(), why: `${p.name} · ${L.name}`, n: pts }); checkBadges(u, toast); S.persist(u); refreshUser(); fb.textContent = `Дұрыс! +${pts} ұпай`; } else fb.textContent = 'Дұрыс!'; } else fb.textContent = 'Дұрыс! (Ұпай жинау үшін кіріңіз)'; setTimeout(() => { if (cardId === p.id) renderLensWheelOnly(); }, 50); updateNextBar(); }
    else { b.disabled = true; fb.textContent = 'Қате. Мәтінді қайта оқып, тағы таңда.'; if (u && u.prog.lens[k] === undefined) { u.prog.lens[k] = 0; S.persist(u); } }
  });
}
function renderLensWheelOnly() { const u = S.me(); const done = Object.fromEntries(LENS.map(l => [l.id, u?.prog.lens[cardId + ':' + l.id] === 1])); const w = $('#wheel'); w.querySelector('svg').outerHTML = wheelSVG(curLens, done); w.querySelectorAll('.lbls button').forEach(b => b.classList.toggle('ok', done[b.dataset.l])); w.querySelectorAll('svg [data-l]').forEach(b => b.onclick = () => { curLens = b.dataset.l; renderLens(); }); }
function closeCard() { $('#card').hidden = true; cardId = null; explore.unfocus?.(); }
$('#cardClose').onclick = () => { closeCard(); V.stop(); };
function showCreature(kind, id) {
  const src = kind === 'fauna' ? DATA.fauna : kind === 'flora' ? DATA.flora : DATA.expo; const f = src.find(x => x.id === id); if (!f) return;
  cardId = null; $('#card').hidden = false; $('#card').classList.toggle('folded', false); const list = imgs(id);
  if (world === 'explore' && (kind === 'fauna' || kind === 'flora')) explore.focusOn(kind, id);
  $('#cardPh').innerHTML = list[0] ? `<img src="${list[0].src}" alt="${esc(f.name)}">` : '';
  $('#cardKind').innerHTML = `<i></i>${kind === 'fauna' ? 'Фауна' : kind === 'flora' ? 'Флора' : 'EXPO · Цифрлық Қазақстан'}${f.red ? ' · Қызыл кітап' : ''}`; $('#cardKind').style.setProperty('--c', kind === 'flora' ? '#16a34a' : '#b45309');
  $('#cardTitle').textContent = f.name; $('#cardSub').textContent = f.latin || '';
  $('#portalBtn').hidden = true; $('.lens-wrap').hidden = false;
  $('#wheel').innerHTML = ''; $('#lensBody').innerHTML = `<p>${esc(f.text)}</p>${f.facts ? `<ul class="facts">${f.facts.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}`;
  $('#listenBtn').onclick = () => playOld(id, f.text, f.name);
  $('#cardCredit').innerHTML = list.length ? `Фото: <a href="${list[0].page}" target="_blank" rel="noopener">Wikimedia</a>` : '';
  playOld(id, f.text, f.name);
}
const oldAudio = new Audio();
function playOld(id, text, who) { V.stop(); if (V.isMuted()) return; oldAudio.src = `assets/audio/old/${id}.mp3`; oldAudio.play().catch(() => { }); $('#subs').hidden = false; $('#subsWho').textContent = who; $('#subsText').textContent = text; oldAudio.onended = () => $('#subs').hidden = true; }

// ---------------- портал + 3D әлем ----------------
let busy = false, tourOn = false, tourTimer = 0;
function onMapPick(id) { if (findState === 'end') findState = null; else if (findState) return findAnswer(id); openCard(id); map.highlight(id, true); setTimeout(() => map.highlight(id, false), 1500); V.say(P[id].lens[curLens]?.t || P[id].text, `${P[id].name} · ${LID[curLens].name}`); questArrive(id); }
async function enterPortal(id) {
  if (busy) return; busy = true; const p = P[id]; V.stop(); closeCard();
  if (world === 'map' && !map.vehMode && view === 'map') { map.highlight(id, true); map.flyTo(id, 10, 1.0); await wait(900); }
  $('#portalName').textContent = p.name; $('#portal').hidden = false; V.blip();
  await wait(400);
  try { await explore.load(p); } catch (e) { console.error(e); toast('Порталды ашу мүмкін болмады'); $('#portal').hidden = true; busy = false; return; }
  map.highlight(id, false); setWorld('explore'); view = 'explore'; document.body.dataset.view = 'explore';
  $('#hud').hidden = false; $('#placeChip').textContent = p.name; $('#launchBtn').hidden = p.scene !== 'space'; $('#gCr').textContent = '0/6'; $('#tourCtl').hidden = true; $('#tourBtn').hidden = false; tourOn = false;
  $('#touchctl').hidden = false; vehButtons();
  const u = S.me(); if (u && !u.prog.visited.includes(id)) { u.prog.visited.push(id); u.points += 3; checkBadges(u, toast); S.persist(u); refreshUser(); }
  await wait(600); $('#portal').hidden = true; busy = false;
  openCard(id, 'geo'); V.say(p.text, 'AI-гид · ' + p.name); questArrive(id);
}
function backToMap(silent) {
  if (world !== 'explore') return; V.stop(); closeCard(); explore.exit(); world = 'none'; setWorld('map'); view = 'map'; document.body.dataset.view = 'map'; $('#hud').hidden = true; $('#touchctl').hidden = true; tourOn = false;
  const id = explore.point?.id; if (id && !silent) map.flyTo(id, 60, 1.2);
}
$('#backBtn').onclick = () => { backToMap(); updateNextBar(); };
$('#hudLens').onclick = () => openCard(explore.point.id, curLens);
function vehButtons() { $('#vDrone').classList.toggle('on', explore.vehicleKind === 'drone'); $('#vCar').classList.toggle('on', explore.vehicleKind === 'car'); $('#liftbtns').hidden = explore.vehicleKind === 'car'; }
$('#vDrone').onclick = () => { explore.setVehicle('drone'); vehButtons(); };
$('#vCar').onclick = () => { if (!explore.setVehicle('car')) { toast('Мұнда құрлық жоқ — электромобиль тек жер бетімен жүреді'); return; } vehButtons(); };
$('#launchBtn').onclick = launch;
function launch() { if (explore.point?.scene !== 'space') return; explore.launchRocket(); toast('10, 9, 8 … Старт!'); }
$('#tourBtn').onclick = () => { tourOn = true; closeCard(); $('#tourBtn').hidden = true; $('#tourCtl').hidden = false; explore.startTour(); };
function tourArrive(s) {
  clearTimeout(tourTimer);
  const next = () => { if (tourOn) tourTimer = setTimeout(() => explore.nextStop(), 900); };
  if (s.kind === 'launch') { launch(); tourTimer = setTimeout(() => tourOn && explore.nextStop(), 14000); return; }
  if (s.kind === 'point' || s.kind === 'mineral') { openCard(s.id, 'geo'); toast(s.title || P[s.id].name, 3000); tourTimer = setTimeout(() => tourOn && explore.nextStop(), 5000); return; }
  showCreature(s.kind, s.id); oldAudio.onended = () => { $('#subs').hidden = true; next(); }; if (V.isMuted()) next();
}
$('#tourNext').onclick = () => { clearTimeout(tourTimer); V.stop(); explore.nextStop(); };
$('#tourStop').onclick = () => { clearTimeout(tourTimer); V.stop(); explore.stopTour(); };
(() => { // джойстик
  const j = $('#joy'), k = j.querySelector('.knob'); let pid = null;
  const T = () => world === 'explore' ? explore : map;
  const set = e => { const r = j.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } k.style.transform = `translate(${x * 36}px,${y * 36}px)`; const t = T(); if (t.joy) { t.joy.x = x; t.joy.y = -y; } };
  j.addEventListener('pointerdown', e => { pid = e.pointerId; j.setPointerCapture(pid); set(e); }); j.addEventListener('pointermove', e => { if (e.pointerId === pid) set(e); });
  const end = () => { pid = null; k.style.transform = ''; explore.joy.x = explore.joy.y = 0; if (map.joy) map.joy.x = map.joy.y = 0; }; j.addEventListener('pointerup', end); j.addEventListener('pointercancel', end);
  for (const [b, v] of [['#upBtn', 1], ['#downBtn', -1]]) { const el = $(b); el.addEventListener('pointerdown', () => { T().lift = v; }); for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(ev, () => { explore.lift = 0; map.lift = 0; }); }
})();

// ---------------- квест жүргізуші ----------------
let quest = null; // {id, i}
function startQuest(id) {
  const q = QD[id], u = S.me(); const st = u?.prog.quests[id];
  quest = { id, i: st && !st.done ? st.step || 0 : 0 };
  go('map'); V.say(q.intro, q.title, () => {}); showQuestStep(true);
}
function questSave() { const u = S.me(); if (!u || !quest) return; u.prog.quests[quest.id] = { ...(u.prog.quests[quest.id] || {}), step: quest.i }; S.persist(u); }
function showQuestStep(intro) {
  const q = QD[quest.id], s = q.steps[quest.i], bar = $('#questBar'); bar.hidden = false; $('#nextBar').hidden = true;
  const head = `<div class="qb-h"><span class="tag" style="--c:${q.color}">${ic(q.icon)} ${quest.i + 1}/5</span><b>${esc(q.title)}</b><button class="btn ghost sm" id="qbL">${ic('headphones')}</button><button class="btn ghost sm" data-fold="questBar" title="Жию / ашу">${ic('fold')}</button><button class="btn ghost sm" id="qbX">${ic('x')}</button></div>`;
  if (s.type === 'sim') {
    bar.innerHTML = head + `<p>${esc(s.story)}</p><button class="btn gold" id="qbSim">${ic('game')}Симуляцияны ашу</button>`;
    $('#qbSim').onclick = () => { go('sim', s.sim); };
  } else {
    const p = P[s.p];
    bar.innerHTML = head + `<p>${esc(s.story)}</p><div id="qbTask"><button class="btn gold" id="qbGo">${ic('globe')}${esc(p.name)} — нысанға бару</button></div>`;
    $('#qbGo').onclick = () => { map.flyTo(s.p, 26, 1.3); openCard(s.p, 'geo'); setTimeout(() => questArrive(s.p), 900); };
  }
  $('#qbL').onclick = () => V.say(intro ? q.intro : s.say || s.story, q.title);
  $('#qbX').onclick = () => { quest = null; bar.hidden = true; updateNextBar(); };
  if (!intro) V.say(s.say || s.story, q.title);
}
function questArrive(id) {
  if (!quest) return; const q = QD[quest.id], s = q.steps[quest.i]; if (!s || s.p !== id || !$('#qbTask')) return;
  const order = shuffleIdx(s.a.length, quest.i * 11 + id.length);
  $('#qbTask').innerHTML = `<div class="tq" style="font-weight:700;margin-bottom:6px">${esc(s.q)}</div><div class="opts">${optsHTML(s.a, order)}</div><div class="fb" id="qbFb"></div>`;
  $('#qbTask').querySelectorAll('.opt').forEach(b => b.onclick = () => {
    const ok = +b.dataset.j === 0; V.blip(ok); b.classList.add(ok ? 'ok' : 'bad');
    if (!ok) { b.disabled = true; $('#qbFb').className = 'fb bad'; $('#qbFb').textContent = 'Тағы ойлан — нысан туралы мәтінді оқы.'; return; }
    $('#qbTask .opts').classList.add('done'); $('#qbFb').className = 'fb ok'; $('#qbFb').textContent = 'Дұрыс! +10 ұпай';
    const u = S.me(); if (u) { u.points += 10; u.log.push({ t: Date.now(), why: `Квест «${q.title}» · ${quest.i + 1}`, n: 10 }); }
    setTimeout(questNext, 1300);
  });
}
function questNext() {
  const q = QD[quest.id]; quest.i++;
  if (quest.i >= q.steps.length) {
    const u = S.me(); if (u) { const was = u.prog.quests[q.id]?.done; u.prog.quests[q.id] = { done: true, step: 5, t: Date.now() }; if (!was) u.points += 20; checkBadges(u, toast); S.persist(u); refreshUser(); }
    $('#questBar').innerHTML = `<div class="qb-h"><span class="tag" style="--c:${q.color}">${ic('medal')} Мөр басылды</span><b>${esc(q.title)} — аяқталды!</b><button class="btn ghost sm" data-fold="questBar" title="Жию / ашу">${ic('fold')}</button><button class="btn ghost sm" id="qbX">${ic('x')}</button></div><p>${esc(q.final)}</p><button class="btn gold sm" id="qbR">${ic('route')}Менің маршрутым</button>`;
    $('#qbX').onclick = () => { $('#questBar').hidden = true; updateNextBar(); }; $('#qbR').onclick = () => { $('#questBar').hidden = true; go('route'); };
    V.say(q.final, q.title); quest = null; return;
  }
  questSave(); refreshUser(); showQuestStep(false);
}
function questSimDone(simId) { if (quest && QD[quest.id].steps[quest.i]?.type === 'sim' && QD[quest.id].steps[quest.i].sim === simId) { setTimeout(() => { go('map'); questNext(); }, 3500); } }

// ---------------- «Картадан тап» ойыны ----------------
let findState = null;
function startFind() {
  go('map'); map.overview();
  const pool = DATA.points.filter(p => !['kashagan'].includes(p.id)); const pick = []; while (pick.length < 5) { const p = pool[Math.floor(Math.random() * pool.length)]; if (!pick.includes(p)) pick.push(p); }
  findState = { list: pick, i: 0, miss: 0 }; active.clear(); Object.keys(CATS).forEach(k => active.add(k)); map.setFilter(active);
  for (const id in map.markers) map.markers[id].el.querySelector('.pin-t').style.visibility = 'hidden';
  findAsk();
}
function findAsk() { const f = findState, p = f.list[f.i]; const bar = $('#questBar'); bar.hidden = false; bar.innerHTML = `<div class="qb-h"><span class="tag" style="--c:#0e7490">${ic('target')} ${f.i + 1}/5</span><b>Картадан тап: ${esc(p.name)}</b><button class="btn ghost sm" data-fold="questBar" title="Жию / ашу">${ic('fold')}</button><button class="btn ghost sm" id="qbX">${ic('x')}</button></div><p>Белгінің атауы жасырылған. ${esc(CATS[p.kind].name)} санатынан ізде. Қате: ${f.miss}</p>`; $('#qbX').onclick = endFind; }
function findAnswer(id) {
  const f = findState, p = f.list[f.i];
  if (id === p.id) { V.blip(true); toast('Дұрыс! ' + p.name); map.flyTo(id, 40, 1); f.i++; if (f.i >= 5) { const u = S.me(); const win = f.miss <= 5; if (u && win) { if (!u.prog.games.find) u.points += 15; u.prog.games.find = 1; checkBadges(u, toast); S.persist(u); refreshUser(); } $('#questBar').innerHTML = `<div class="qb-h"><b>Ойын аяқталды: қате саны ${f.miss}</b><button class="btn ghost sm" data-fold="questBar" title="Жию / ашу">${ic('fold')}</button><button class="btn ghost sm" id="qbX">${ic('x')}</button></div><p>${win ? 'Жарайсың, карта шебері! +15 ұпай' : 'Қате көп болды (5-тен аспауы керек). Қайта ойна!'}</p>`; $('#qbX').onclick = endFind; findState = 'end'; restorePins(); return; } findAsk(); }
  else { V.blip(false); f.miss++; toast('Бұл — ' + P[id].name + '. Тағы ізде!'); findAsk(); }
}
function restorePins() { for (const id in map.markers) map.markers[id].el.querySelector('.pin-t').style.visibility = ''; }
function endFind() { findState = null; restorePins(); $('#questBar').hidden = true; updateNextBar(); }

// ---------------- киіз үй ----------------
function renderYurt() {
  const D = S.db(), users = Object.values(D.users).sort((a, b) => a.name.localeCompare(b.name, 'kk'));
  const meU = S.me();
  let list = users.map(u => ({ id: u.login, name: u.name.split(' ')[0], full: u.name, online: S.isOnline(u) || (meU && meU.login === u.login), color: colorOf(u.login), u }));
  if (meU && S.isGuest()) list.unshift({ id: 'guest', name: 'Қонақ (сен)', full: 'Қонақ', online: true, color: '#0e7490', u: meU });
  const demo = !list.length;
  if (demo) list = ['Әлия', 'Нұрсұлтан', 'Аружан', 'Ерасыл', 'Дана', 'Алихан', 'Томирис', 'Бекзат'].map((n, i) => ({ id: 'demo' + i, name: n, full: n + ' (үлгі)', online: i % 3 !== 2, color: colorOf('d' + i), demo: true }));
  const people = [{ id: 'teacher', name: 'Руслан ағай', full: D.teacher.name, online: S.isTeacher() || true, teacher: true, color: '#0f5c4d' }, ...list.slice(0, 22)];
  yurt.setPeople(people);
  $('#yurtCls').textContent = D.cls.name + (demo ? ' · үлгі көрініс' : '');
  $('#yurtOn').textContent = list.filter(p => p.online).length; $('#yurtAll').textContent = list.length;
  $('#yurtList').innerHTML = people.map(p => `<div class="yl-item ${p.online ? 'on' : ''}" data-y="${p.id}" style="--c:${p.color}"><span class="av">${initials(p.full)}</span><div><b>${esc(p.full)}</b><small>${p.teacher ? 'мұғалім · төрде' : p.online ? 'желіде' : 'желіден тыс'}${p.u ? ` · ${p.u.points} ұпай` : ''}</small></div></div>`).join('') + (demo ? '<p class="muted" style="font-size:12px;margin-top:10px">Оқушылар тіркелгенде, олар осында өз орнында пайда болады.</p>' : '');
  $('#yurtList').querySelectorAll('[data-y]').forEach(el => el.onclick = () => yurtPick(el.dataset.y));
  yurt._people = Object.fromEntries(people.map(p => [p.id, p]));
}
function yurtPick(id) {
  const p = yurt._people?.[id]; if (!p) return; yurt.focus(id);
  const u = p.u, card = $('#yurtCard'); card.hidden = false;
  card.innerHTML = `<div class="ph-row"><b style="font:700 22px var(--disp);color:var(--em)">${esc(p.full)}</b><button class="ibtn sm" id="ycX" style="background:var(--sand);color:var(--em)">${ic('x')}</button></div>
    <p class="muted" style="margin:4px 0 10px">${p.teacher ? 'Мұғалім · ' + esc(C.author.org) : p.online ? '🟢 Қазір желіде' : 'Желіден тыс'}</p>
    ${u ? `<div class="meters"><div class="meter" style="--c:#d4ad52"><span>Ұпай</span><div class="bar"><i style="width:${Math.min(100, u.points / 3)}%"></i></div><b>${u.points}</b></div><div class="meter" style="--c:#13806a"><span>Маршрут</span><div class="bar"><i style="width:${routeProgress(u)}%"></i></div><b>${routeProgress(u)}%</b></div><div class="meter" style="--c:#7c3aed"><span>Кіріс</span><div class="bar"><i style="width:${u.diagA?.total || 0}%"></i></div><b>${u.diagA ? u.diagA.total + '%' : '—'}</b></div><div class="meter" style="--c:#0369a1"><span>Белгілер</span><div class="bar"><i style="width:${u.badges.length * 10}%"></i></div><b>${u.badges.length}</b></div></div>` : p.teacher ? `<p style="font-size:13.5px">«${esc(C.author.credo)}»</p>` : '<p class="muted" style="font-size:13px">Үлгі оқушы</p>'}`;
  $('#ycX').onclick = () => card.hidden = true;
}
$('#yurtSound').onclick = () => V.say(C.sections.yurt, 'Киіз үй-сынып');

// ---------------- демо сынып (таныстыру үшін) ----------------
async function seedDemo() {
  const names = ['Әлия Серікқызы', 'Нұрсұлтан Ерланұлы', 'Аружан Болатқызы', 'Ерасыл Қайратұлы', 'Дана Маратқызы', 'Алихан Нұрланұлы', 'Томирис Асқарқызы', 'Бекзат Дәуренұлы', 'Мадина Ғалымқызы', 'Санжар Тимурұлы'];
  for (const n of names) {
    const r = await S.addStudent(n, S.db().cls.name); const u = S.db().users[r.login];
    const skill = .35 + Math.random() * .45; const ansA = C.diagA.map(it => ({ ok: Math.random() < skill * (it.lvl === 3 ? .8 : 1) }));
    const A = scoreDiag(C.diagA, ansA); u.diagA = { ...A, answers: [], t: Date.now() - 864e5 * 30 }; u.route = buildRoute(A.score);
    if (Math.random() < .7) { const ansB = C.diagB.map(it => ({ ok: Math.random() < Math.min(.95, skill + .18) })); const B = scoreDiag(C.diagB, ansB); u.diagB = { ...B, answers: [], t: Date.now() - 864e5 }; }
    u.points = 40 + Math.floor(Math.random() * 160); u.prog.visited = DATA.points.slice(0, 3 + Math.floor(Math.random() * 12)).map(p => p.id);
    u.sessions = [{ in: Date.now() - 864e5 * 2, out: Date.now() - 864e5 * 2 + 2400000 }, { in: Date.now() - 3600000 * Math.random() * 5, out: 0 }];
    u.last = Math.random() < .5 ? Date.now() : Date.now() - 864e5; u.upd = Date.now();
  }
  S.save(); toast('Демо сынып қосылды: 10 оқушы');
}

// ---------------- іске қосу ----------------
refreshUser();
if (S.current()) { /* сессия жалғасады */ }
if (TEST) {
  (async () => {
    if (Q.has('demo') && !Object.keys(S.db().users).length) await seedDemo();
    if (Q.get('as')) { S.setWho(Q.get('as')); refreshUser(); }
    await wait(300);
    const [v, arg] = TEST.split(':');
    if (v === 'card') { go('map'); openCard(arg || 'karatau', Q.get('lens') || 'geo'); map.flyTo(arg || 'karatau', 30, .01); }
    else if (v === 'world') { go('map'); await enterPortal(arg || 'aishabibi'); }
    else if (v === 'quest') startQuest(arg || 'silk');
    else if (v === 'museum') { museum.instant = true; if (arg) forceOpen(+arg); go('museum', arg ? +arg : undefined); await wait(400); if (Q.get('ex')) museum.hooks.onPick({ type: 'ex', id: Q.get('ex') }); if (Q.get('lock')) $('#mFloors .lf.next')?.click(); await wait(1500); }
    else if (v === 'creature') { go('map'); await enterPortal(arg || 'altai'); const a = explore.animals[0]; if (a) showCreature('fauna', a.id); await wait(2500); }
    else if (v === 'auth') openAuth(arg || 'login');
    else go(v, arg);
    if (Q.get('veh') && v === 'map') { $(`#mapTools [data-mv="${Q.get('veh')}"]`)?.click(); await wait(300); }
    if (Q.get('press')) { // тест: нақты пернелерді басып, көліктің жылжығанын тексеру
      const P = () => { const p = world === 'explore' ? explore.pos : world === 'map' ? map.veh?.pos : (world === 'museum' ? museum.camera : null)?.position; return p ? [p.x, p.y, p.z].map(n => n.toFixed(1)).join(',') : '-'; };
      if (Q.get('tour') && world === 'explore') { $('#tourBtn').click(); for (let i = 0; i < 20; i++) explore.update(0.05); }
      const tourBefore = explore.tour ? 'tourOn' : 'tourOff';
      const before = P() + ';' + tourBefore; const tgt = Q.get('tgt') === 'btn' ? ($('#mapTools [data-mv].on') || document.body) : document.body; tgt.focus?.();
      for (const c of Q.get('press').split(',')) tgt.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: c, bubbles: true }));
      const W = world === 'explore' ? explore : world === 'map' ? map : museum; for (let i = 0; i < 40; i++) W.update(0.05); // 2 с ойын уақыты
      const mid = P() + ';k=' + JSON.stringify(map.keys) + ';v=' + (map.veh ? map.veh.vel.toArray().map(n => n.toFixed(2)) : '') + ';t=' + (map.t || 0).toFixed(2) + ';et=' + (explore.t || 0).toFixed(2); for (const c of Q.get('press').split(',')) tgt.dispatchEvent(new KeyboardEvent('keyup', { code: c, key: c, bubbles: true }));
      document.body.dataset.probe = `${world}|${before}|${mid}|${explore.tour ? "tour" : ""}|${map.vehMode || ""}|act=${map.active}|keys=${JSON.stringify(map.keys)}|view=${view}`;
    }
    V.stop(); document.body.dataset.ready = '1';
  })();
} else document.body.dataset.ready = '1';
