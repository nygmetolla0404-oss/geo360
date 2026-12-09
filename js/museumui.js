// Бәйтерек-музей интерфейсі: лифт пен шифр, қазына қоржыны, экспонат карточкасы, тілек ағашы, қазына сандығы.
import C from './content.js';
import * as S from './store.js';
import * as V from './voice.js';
import { checkBadges } from './progress.js';
import { $, $$, esc, ic, icons, toast, wait, app } from './ui.js';

const MU = C.museum, FL = MU.floors, TOTAL = FL.reduce((a, f) => a + f.tr.length, 0);
const TR_IC = { book: 'book', formula: 'flask', crystal: 'gem', map: 'map', coin: 'medal', star: 'star' };
let world = null, cur = 0, busy = false, guest = null, wrong = 0;

export function mstate() {
  const u = S.me();
  if (u) { u.prog.museum ||= { open: [1], items: [], seen: [], wish: '', last: 1 }; return u.prog.museum; }
  if (!guest) { try { guest = JSON.parse(localStorage.getItem('geo360-museum')); } catch { } guest ||= { open: [1], items: [], seen: [], wish: '', last: 1 }; }
  return guest;
}
function save() { const u = S.me(); if (u) S.persist(u); else localStorage.setItem('geo360-museum', JSON.stringify(guest)); }
function addPts(n, why) { const u = S.me(); if (!u) return; u.points += n; u.log.push({ t: Date.now(), why, n }); checkBadges(u, toast); app.refreshUser?.(); }
const maxOpen = () => Math.max(...mstate().open);
const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^0-9a-zа-яәғқңөұүһі]/g, '');

export function initMuseum(w) {
  world = w;
  w.hooks.onPick = onPick;
  $('#mListen').onclick = () => { const F = FL[cur - 1]; F && V.say(F.intro, F.title); };
  $('#mHall').onclick = () => { closeCard(); world.unfocus(); };
  $('#mBagBtn').onclick = openBag;
  $('#mLockForm').onsubmit = e => { e.preventDefault(); tryLock(); };
  $('#mLockHint').onclick = () => { $('#mLockHintT').hidden = false; };
  $('#mLockListen').onclick = () => { const F = FL[+$('#mLock').dataset.n - 1]; V.say(F.lock.q, 'Лифт шифры'); };
  $$('[data-mclose]').forEach(b => b.onclick = () => { $('#' + b.dataset.mclose).hidden = true; });
}
export async function showMuseum(n) { const ms = mstate(); if (n) await enterFloor(n, false); else if (!cur) await enterFloor(Math.min(ms.last || 1, maxOpen()), false); else { renderLift(); renderCount(); } }
export function museumFloor() { return cur; }
export function forceOpen(n) { const ms = mstate(); for (let k = 1; k <= n; k++) if (!ms.open.includes(k)) ms.open.push(k); }

async function enterFloor(n, ride = true) {
  if (busy) return; busy = true; V.stop(); closeCard();
  const F = FL[n - 1], ms = mstate(), el = $('#mRide');
  el.hidden = false; el.style.setProperty('--c', F.color); $('#mRideT').textContent = F.title;
  const from = cur || n, steps = Math.abs(n - from);
  for (let k = 0; k <= steps; k++) { $('#mRideN').textContent = from + Math.sign(n - from) * k; if (ride && steps) await wait(Math.max(140, 640 / (steps + 1))); }
  await wait(30);
  try { await world.loadFloor(F, ms.items); } catch (e) { console.error(e); toast('Қабатты жүктеу мүмкін болмады'); }
  el.hidden = true; cur = n; ms.last = n; save();
  renderHead(); renderLift(); renderCount();
  V.say(F.intro, F.title);
  busy = false;
}
function renderHead() {
  const F = FL[cur - 1]; $('#museumUI').style.setProperty('--mc', F.color);
  $('#mNum').textContent = F.n; $('#mTitle').textContent = F.title; $('#mOf').textContent = `${F.n}/${FL.length}`;
}
function renderLift() {
  const ms = mstate(), mx = maxOpen();
  $('#mFloors').innerHTML = FL.slice().reverse().map(F => { const open = ms.open.includes(F.n), st = F.n === cur ? 'cur' : open ? 'open' : F.n === mx + 1 ? 'next' : 'locked';
    const found = F.tr.filter(t => ms.items.includes(t.id)).length;
    return `<button class="lf ${st}" data-n="${F.n}" style="--c:${F.color}"><b>${F.n}</b><span>${esc(F.title)}<small>${open ? `қазына ${found}/${F.tr.length}` : st === 'next' ? 'шифр қажет' : 'жабық'}</small></span>${open ? '' : ic('lock')}</button>`; }).join('');
  $$('#mFloors .lf').forEach(b => b.onclick = () => liftTo(+b.dataset.n));
}
function renderCount() {
  const ms = mstate(), F = FL[cur - 1];
  $('#mBagN').textContent = `${ms.items.length}/${TOTAL}`;
  $('#mFloorT').textContent = F ? `Осы қабатта: ${F.tr.filter(t => ms.items.includes(t.id)).length}/${F.tr.length} қазына` : '';
}
function liftTo(n) {
  const ms = mstate();
  if (n === cur) return toast('Сен осы қабаттасың');
  if (ms.open.includes(n)) return enterFloor(n);
  if (n === maxOpen() + 1) return openLock(n);
  toast(`Алдымен ${maxOpen() + 1}-қабаттың шифрын тап`);
}
function openLock(n) {
  const F = FL[n - 1], d = $('#mLock'); d.hidden = false; d.dataset.n = n; wrong = 0;
  $('#mLockT').textContent = `${n}-қабат: ${F.title}`; $('#mLockQ').textContent = F.lock.q; $('#mLockHintT').textContent = 'Кеңес: ' + F.lock.hint; $('#mLockHintT').hidden = true;
  $('#mLockErr').hidden = true; const inp = $('#mLockIn'); inp.value = ''; setTimeout(() => inp.focus(), 60);
  V.say(F.lock.q, 'Лифт шифры');
}
function tryLock() {
  const n = +$('#mLock').dataset.n, F = FL[n - 1], v = norm($('#mLockIn').value); if (!v) return;
  const ok = F.lock.a.some(a => { const x = norm(a); return x === v || (x.length >= 4 && v.endsWith(x)); });
  if (!ok) { wrong++; V.blip(false); const e = $('#mLockErr'); e.hidden = false; e.textContent = wrong >= 2 ? 'Қате. Кеңесті оқы — жауап алдыңғы қабатта жасырылған.' : 'Шифр қате. Тағы ойлан!'; if (wrong >= 2) $('#mLockHintT').hidden = false; $('#mLockCard').classList.remove('shake'); void $('#mLockCard').offsetWidth; $('#mLockCard').classList.add('shake'); return; }
  const ms = mstate(); if (!ms.open.includes(n)) ms.open.push(n);
  addPts(10, `Бәйтерек-музей: ${n}-қабат ашылды`); save(); V.blip(true);
  $('#mLock').hidden = true; toast(`Лифт ашылды! ${n}-қабатқа көтерілеміз · +10 ұпай`);
  enterFloor(n);
}
function onPick(p) {
  if (busy) return;
  if (p.type === 'lift') { $('#mLift').classList.remove('folded'); $('#mLift').classList.add('flash'); setTimeout(() => $('#mLift').classList.remove('flash'), 1200); toast('Лифт: қабатты таңда'); return; }
  if (p.type === 'ex') return showExhibit(p.id);
  if (p.type === 'tr') return collect(p.id);
}
function card(html, color) { const c = $('#mCard'); c.hidden = false; c.classList.remove('folded'); c.style.setProperty('--c', color || FL[cur - 1].color); $('#mCardB').innerHTML = html; icons(c); }
function closeCard() { $('#mCard').hidden = true; }
function showExhibit(id) {
  const F = FL[cur - 1], e = F.ex.find(x => x.id === id); if (!e) return; const ms = mstate();
  world.focus(id); if (!ms.seen.includes(id)) { ms.seen.push(id); save(); }
  let extra = '';
  if (id === 'wish') extra = `<label class="m-wish">Менің арманым:<textarea id="mWish" rows="3" maxlength="300" placeholder="Мысалы: Аралды қайта толтыратын инженер болғым келеді">${esc(ms.wish || '')}</textarea></label><button class="btn gold sm" id="mWishSave">${ic('check')}Ағашқа ілу</button>`;
  if (id === 'chest') { const need = FL.slice(0, 7).flatMap(f => f.tr.map(t => t.id)), got = need.filter(x => ms.items.includes(x)).length;
    extra = ms.chest ? `<div class="fb ok">Сандық ашылған: сен — «Бәйтерек білгірісің»!</div>` : got >= need.length ? `<button class="btn gold" id="mChest">${ic('star')}Сандықты ашу</button>` : `<div class="m-prog"><div class="bar"><i style="width:${got / need.length * 100}%"></i></div><small>Төменгі қабаттардың қазынасы: ${got}/${need.length}</small></div>`; }
  card(`<div class="m-k">${ic('target')}Экспонат · ${F.n}-қабат</div><h3>${esc(e.name)}</h3><p>${esc(e.t)}</p>${extra}
    <div class="m-act"><button class="btn em sm" id="mExL">${ic('headphones')}Тыңдау</button><button class="btn ghost sm" id="mExBack">${ic('back')}Залға оралу</button></div>`);
  $('#mExL').onclick = () => V.say(e.t, e.name); $('#mExBack').onclick = () => { closeCard(); world.unfocus(); V.stop(); };
  $('#mWishSave')?.addEventListener('click', () => { ms.wish = $('#mWish').value.trim(); save(); toast(ms.wish ? 'Тілегің ағашқа ілінді!' : 'Тілек өшірілді'); });
  $('#mChest')?.addEventListener('click', () => { ms.chest = true; world.openChest(); addPts(30, 'Бәйтерек-музей: қазына сандығы'); save(); toast('Сандық ашылды! «Бәйтерек білгірі» · +30 ұпай', 4000); showExhibit('chest'); });
  if (id === 'chest' && ms.chest) world.openChest();
  V.say(e.t, e.name);
}
function collect(id) {
  const F = FL[cur - 1], t = F.tr.find(x => x.id === id), ms = mstate(); if (!t || ms.items.includes(id)) return;
  world.collect(id); ms.items.push(id); addPts(3, `Музей қазынасы: ${t.name}`); save(); V.blip(true);
  const left = F.tr.filter(x => !ms.items.includes(x.id)).length;
  toast(`Қазына табылды: ${t.name} · +3 ұпай${left ? '' : ' · Бұл қабаттың барлық қазынасы табылды!'}`, 3200);
  card(`<div class="m-k">${ic(TR_IC[t.type])}Қазына · ${esc(MU.types[t.type])}</div><h3>${esc(t.name)}</h3><p>${esc(t.t)}</p><div class="m-act"><button class="btn em sm" id="mTrL">${ic('headphones')}Тыңдау</button><button class="btn gold sm" id="mTrBag">${ic('star')}Қоржынды ашу</button></div>`, '#b8892b');
  $('#mTrL').onclick = () => V.say(t.t, t.name); $('#mTrBag').onclick = openBag;
  renderCount(); renderLift();
  V.say(t.t, t.name);
}
function openBag() {
  const ms = mstate(); $('#mBag').hidden = false;
  $('#mBagBody').innerHTML = `<p class="muted">Табылғаны: <b>${ms.items.length}/${TOTAL}</b>. Қазыналар залдың түкпірінде, лифттің артында, қабырға жанында жасырылған — камераны айналдырып ізде!</p>` +
    FL.map(F => `<div class="bag-row" style="--c:${F.color}"><div class="bag-f"><b>${F.n}</b><span>${esc(F.title)}</span></div><div class="bag-items">${F.tr.map(t => ms.items.includes(t.id)
      ? `<div class="bag-it on" title="${esc(t.t)}"><i>${ic(TR_IC[t.type])}</i><span><b>${esc(t.name)}</b><small>${esc(t.t)}</small></span></div>`
      : `<div class="bag-it"><i>?</i><span><b>${esc(MU.types[t.type])}</b><small>${ms.open.includes(F.n) ? 'әлі табылмады' : 'қабат жабық'}</small></span></div>`).join('')}</div></div>`).join('');
  icons($('#mBag'));
}
