// Беттер: Менің маршрутым · Квесттер · Симуляциялар · Педидея · Автор · Бөлісу (QR)
import C from './content.js';
import DATA from './data.js';
import * as S from './store.js';
import * as V from './voice.js';
import { radarSVG, routeProgress, nextStep, stepDone, BADGES, DOM, levelName } from './progress.js';
import { $, esc, icons, ic, toast, app } from './ui.js';

const P = Object.fromEntries(DATA.points.map(p => [p.id, p]));
const LENS = Object.fromEntries(C.lenses.map(l => [l.id, l]));
const Q = Object.fromEntries(C.quests.map(q => [q.id, q]));
const SM = Object.fromEntries(C.sims.map(s => [s.id, s]));
export const SITE_URL = 'https://nygmetolla0404-oss.github.io/geo360/';

export function stepInfo(s) {
  if (s.k === 'lens') return { t: `${P[s.p].name}: «${LENS[s.l].name}» линзасы`, d: 'Нысанды ашып, линза тапсырмасын дұрыс орында', ic: LENS[s.l].icon };
  if (s.k === 'quest') return { t: `«${Q[s.id].title}» квесті`, d: Q[s.id].sub, ic: 'quest' };
  if (s.k === 'sim') return { t: `«${SM[s.id].title}» симуляциясы`, d: SM[s.id].sub, ic: 'game' };
  if (s.k === 'game') return { t: '«Картадан тап» ойыны', d: '5 нысанды картадан тап', ic: 'target' };
  return { t: 'Шығыс диагностикасы', d: 'Мұғалім ашқан күні тапсыр — өсуіңді көр', ic: 'chart' };
}
export function goStep(s) {
  if (s.k === 'lens') app.openPoint(s.p, s.l);
  else if (s.k === 'quest') app.startQuest(s.id);
  else if (s.k === 'sim') app.go('sim', s.id);
  else if (s.k === 'game') app.startFind();
  else if (s.k === 'exit') { if (S.exitAvailable()) app.go('diag', 'B'); else toast('Шығыс диагностикасын мұғалім әлі ашқан жоқ'); }
}

export function renderRoute(root) {
  const u = S.me();
  if (!u) { root.innerHTML = `<div class="pg-head"><div><div class="eyebrow">Жеке маршрут</div><h2>Маршрут құру үшін кір</h2><p>Тіркеліп, кіріс диагностикасын тапсырсаң, жүйе саған жеке маршрут құрады.</p></div></div><button class="btn gold lg" id="rIn"><span data-i="compass"></span>Кіру / тіркелу</button>`; icons(root); root.querySelector('#rIn').onclick = () => app.openAuth(); return; }
  if (!u.diagA) { root.innerHTML = `<div class="pg-head"><div><div class="eyebrow">Жеке маршрут</div><h2>Алдымен — кіріс диагностикасы</h2><p>24 қысқа тапсырма функционалдық сауаттылығыңның қай жағында олқылық бар екенін анықтайды.</p></div></div><button class="btn gold lg" id="rD"><span data-i="play"></span>Диагностиканы бастау</button>`; icons(root); root.querySelector('#rD').onclick = () => app.go('diag', 'A'); return; }
  const A = u.diagA, B = u.diagB, nx = nextStep(u), pr = routeProgress(u);
  const series = [{ v: A.score, color: '#0f5c4d', fill: 'rgba(19,128,106,.22)' }]; if (B) series.push({ v: B.score, color: '#d4ad52', fill: 'rgba(212,173,82,.28)' });
  root.innerHTML = `<div class="pg-head"><div><div class="eyebrow">Жеке оқу маршруты · ${esc(u.name)}</div><h2>Менің маршрутым</h2><p>Маршрут кіріс диагностикасы бойынша құрылды. Басты назар: ${u.route.weak.map(w => `<b>${esc(DOM[w].name)}</b>`).join(', ')}.</p></div><div class="sp"></div>
    <button class="btn ghost" id="rListen"><span data-i="headphones"></span>Тыңдау</button>${nx ? `<button class="btn gold" id="rNext"><span data-i="arrow"></span>Келесі қадам</button>` : ''}</div>
    <div class="route-top"><div class="panel">${radarSVG(series)}<div class="legend"><span><i style="background:#13806a"></i>Кіріс ${A.total}%</span>${B ? `<span><i style="background:#d4ad52"></i>Шығыс ${B.total}%</span>` : ''}</div>
      <div style="display:flex;gap:8px;justify-content:center;margin-top:12px"><button class="btn ghost sm" id="rRes"><span data-i="chart"></span>Толық нәтиже</button>${S.exitAvailable() && !B ? '<button class="btn gold sm" id="rExit"><span data-i="clock"></span>Шығысты тапсыру</button>' : ''}</div></div>
    <div class="panel"><div class="ph-row"><h3><span data-i="route"></span>Маршрут прогресі</h3><b style="font:700 30px var(--disp);color:var(--em)">${pr}%</b></div><div class="progress" style="margin-bottom:14px"><i style="width:${pr}%"></i></div>
      <div class="steps">${u.route.steps.map((s, i) => { const inf = stepInfo(s), d = stepDone(u, s), isN = nx === s; return `<div class="step ${d ? 'done' : ''} ${isN ? 'next' : ''}"><div class="n">${d ? ic('check') : i + 1}</div><div><b>${esc(inf.t)}</b><small>${s.dom !== 'all' ? `<span class="tag" style="--c:${DOM[s.dom].color}">${esc(DOM[s.dom].short)}</span> ` : ''}${esc(inf.d)}</small></div><button class="btn ${isN ? 'gold' : 'ghost'} sm" data-s="${i}">${d ? 'Қайталау' : 'Бару'}</button></div>`; }).join('')}</div></div></div>
    <div class="grid g2"><div class="panel"><h3><span data-i="medal"></span>Белгілер · ${u.badges.length}/${BADGES.length}</h3><div class="badges">${BADGES.map(b => `<div class="badge ${u.badges.includes(b.id) ? 'on' : ''}"><div class="bi">${ic(b.ic)}</div><b>${esc(b.name)}</b>${esc(b.d)}</div>`).join('')}</div></div>
    <div class="panel"><h3><span data-i="share"></span>Нәтиже коды</h3><p class="muted" style="font-size:13.5px">Үйден немесе телефоннан жұмыс істесең, бұл кодты көшіріп, мұғаліміңе жібер — нәтижең сынып журналына түседі.</p>
      ${S.isGuest() ? '<p class="muted">Қонақ режимінде нәтиже сақталмайды.</p>' : `<textarea class="code-box" readonly id="rCode">${S.exportCode(u)}</textarea><button class="btn gold sm" id="rCopy" style="margin-top:8px"><span data-i="copy"></span>Көшіру</button>`}
      <h3 style="margin-top:16px"><span data-i="star"></span>Ұпай: ${u.points}</h3></div></div>`;
  icons(root);
  root.querySelectorAll('[data-s]').forEach(b => b.onclick = () => goStep(u.route.steps[+b.dataset.s]));
  root.querySelector('#rNext')?.addEventListener('click', () => goStep(nx));
  root.querySelector('#rRes').onclick = () => app.go('diag', B ? 'B' : 'A');
  root.querySelector('#rExit')?.addEventListener('click', () => app.go('diag', 'B'));
  root.querySelector('#rListen').onclick = () => V.say(C.sections.route, 'Менің маршрутым');
  root.querySelector('#rCopy')?.addEventListener('click', () => { const t = root.querySelector('#rCode'); t.select(); navigator.clipboard?.writeText(t.value); toast('Код көшірілді'); });
}

export function renderQuests(root) {
  const u = S.me();
  root.innerHTML = `<div class="pg-head"><div><div class="eyebrow">Сюжетті маршруттар · 5 квест · 25 бекет</div><h2>Квесттер</h2><p>${esc(C.sections.quests)}</p></div><div class="sp"></div><button class="btn ghost" id="qL"><span data-i="headphones"></span>Тыңдау</button></div>
    <div class="grid g3">${C.quests.map(q => { const st = u?.prog.quests[q.id]; const n = st?.done ? 5 : st?.step || 0; return `<div class="big-card" style="--c:${q.color}"><div class="deco"></div>${st?.done ? '<span class="done-b">✓ Аяқталды</span>' : ''}<div class="bc-ic">${ic(q.icon)}</div><h3>${esc(q.title)}</h3><p>${esc(q.sub)}<br><span style="opacity:.8">${q.dom.map(d => DOM[d].short).join(' · ')}</span></p>
      <div class="bc-f"><button class="btn sm" data-q="${q.id}"><span data-i="play"></span>${st?.done ? 'Қайта өту' : n ? 'Жалғастыру' : 'Бастау'}</button><div class="dots">${[0, 1, 2, 3, 4].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div></div></div>`; }).join('')}
      <div class="big-card" style="--c:#0e7490"><div class="deco"></div><div class="bc-ic">${ic('target')}</div><h3>Картадан тап</h3><p>Жылдамдық ойыны: аталған нысанды 3D картадан тауып бас. Цифрлық сауаттылық пен картамен жұмыс.</p><div class="bc-f"><button class="btn sm" id="qFind"><span data-i="play"></span>Ойнау</button></div></div></div>`;
  icons(root);
  root.querySelectorAll('[data-q]').forEach(b => b.onclick = () => app.startQuest(b.dataset.q));
  root.querySelector('#qFind').onclick = () => app.startFind();
  root.querySelector('#qL').onclick = () => V.say(C.sections.quests, 'Квесттер');
}
export function renderSims(root) {
  const u = S.me();
  root.innerHTML = `<div class="pg-head"><div><div class="eyebrow">Ойын арқылы модельдеу · 4 симуляция</div><h2>Симуляциялар</h2><p>${esc(C.sections.sims)}</p></div><div class="sp"></div><button class="btn ghost" id="sL"><span data-i="headphones"></span>Тыңдау</button></div>
    <div class="grid g2">${C.sims.map(s => `<div class="big-card" style="--c:${s.color};min-height:250px"><div class="deco"></div>${u?.prog.sims[s.id]?.done ? '<span class="done-b">✓ Жеңіс</span>' : ''}<div class="bc-ic">${ic({ aral: 'drop', alt: 'geo', mine: 'gem', time: 'clock' }[s.id])}</div><h3>${esc(s.title)}</h3><p><b>${esc(s.sub)}</b><br>${esc(s.intro.slice(0, 170))}…</p><div class="bc-f"><button class="btn sm" data-s="${s.id}"><span data-i="play"></span>Іске қосу</button><span style="font-size:12px;opacity:.85">${s.dom.map(d => DOM[d].short).join(' · ')}</span></div></div>`).join('')}</div>`;
  icons(root);
  root.querySelectorAll('[data-s]').forEach(b => b.onclick = () => app.go('sim', b.dataset.s));
  root.querySelector('#sL').onclick = () => V.say(C.sections.sims, 'Симуляциялар');
}

function modelSVG() {
  const L = C.lenses, cx = 260, cy = 260; let g = '';
  g += `<defs><radialGradient id="mg" cx="50%" cy="45%"><stop offset="0" stop-color="#17705e"/><stop offset="1" stop-color="#062621"/></radialGradient></defs>`;
  const stages = ['Диагностика', 'Жеке маршрут', 'Зерттеу', 'Рефлексия · шығыс'];
  stages.forEach((s, i) => { const a0 = -Math.PI / 2 + i * Math.PI / 2 + .04, a1 = a0 + Math.PI / 2 - .08, R = 240, r = 206; const p = (a, rr) => `${(cx + Math.cos(a) * rr).toFixed(1)},${(cy + Math.sin(a) * rr).toFixed(1)}`;
    g += `<path d="M${p(a0, R)} A${R},${R} 0 0 1 ${p(a1, R)} L${p(a1, r)} A${r},${r} 0 0 0 ${p(a0, r)}Z" fill="${['#0f5c4d', '#13806a', '#d4ad52', '#a8822e'][i]}" opacity=".92"/>`;
    const am = (a0 + a1) / 2; g += `<text x="${cx + Math.cos(am) * 223}" y="${cy + Math.sin(am) * 223}" text-anchor="middle" dominant-baseline="middle" fill="#fff" font-size="13" font-weight="700" transform="rotate(${(am * 180 / Math.PI + 90 + (Math.sin(am) > 0 ? 180 : 0)).toFixed(1)} ${cx + Math.cos(am) * 223} ${cy + Math.sin(am) * 223})">${i + 1}. ${s}</text>`; });
  L.forEach((l, i) => { const a = -Math.PI / 2 + i / L.length * Math.PI * 2, x = cx + Math.cos(a) * 140, y = cy + Math.sin(a) * 140;
    g += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="${l.color}" stroke-width="2" stroke-dasharray="4 4"/><circle cx="${x}" cy="${y}" r="48" fill="#fff" stroke="${l.color}" stroke-width="4"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11.5" font-weight="800" fill="${l.color}">${l.name.split(' ')[0]}</text>${l.name.includes(' ') ? `<text x="${x}" y="${y + 19}" text-anchor="middle" font-size="12" font-weight="800" fill="${l.color}">${l.name.split(' ')[1]}</text>` : ''}`; });
  g += `<circle cx="${cx}" cy="${cy}" r="70" fill="url(#mg)" stroke="#d4ad52" stroke-width="3"/><text x="${cx}" y="${cy - 4}" text-anchor="middle" font-family="Cormorant Garamond,serif" font-size="28" font-weight="700" fill="#f0d58e">GEO 360°</text><text x="${cx}" y="${cy + 20}" text-anchor="middle" font-size="11" fill="#e8f1ee">71 нысан · 6 линза</text>`;
  return `<svg viewBox="0 0 520 520" role="img" aria-label="GEO 360° моделі">${g}</svg>`;
}
export function renderPed(root) {
  const D = C.ped;
  root.innerHTML = `<div class="pg-head"><div><div class="eyebrow">Педагогикалық идея · ${esc(D.dir)}</div><h2>Педидея</h2></div><div class="sp"></div><button class="btn gold" id="pAll"><span data-i="headphones"></span>Аннотацияны тыңдау</button></div>
    <div class="ped-hero"><div class="panel"><span class="tag">Тақырыбы</span><div class="ped-title">${esc(D.title)}</div>
      <div class="annot-tabs"><button class="on" data-a="kz">Аннотация · қазақша</button><button data-a="ru">Аннотация · орысша</button></div><p id="annot">${esc(D.annot_kz)}</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px"><span class="tag">Автор: ${esc(C.author.name)}</span><span class="tag" style="--c:#a8822e">${esc(C.author.org)}</span></div></div>
      <div class="panel model">${modelSVG()}</div></div>
    <div class="blocks">${D.blocks.map(b => `<div class="panel"><div class="ph-row"><h3>${esc(b.h)}</h3><button class="btn ghost sm" data-b="${b.id}"><span data-i="headphones"></span></button></div>${b.t ? `<p>${esc(b.t)}</p>` : `<ul>${b.list.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`}</div>`).join('')}</div>
    <div class="panel" style="margin-top:4px"><h3><span data-i="download"></span>Конкурстық құжаттар</h3><div style="display:flex;gap:8px;flex-wrap:wrap">${[['02_Педагогикалық_идея_GEO360.docx', 'Педагогикалық идея (Word)'], ['03_Аннотация_KZ_RU.docx', 'Аннотация KZ/RU'], ['04_Тезистер.docx', 'Тезистер'], ['07_Мұғалімге_нұсқаулық.docx', 'Мұғалімге нұсқаулық']].map(([f, n]) => `<a class="btn ghost sm" href="docs/${f}" download><span data-i="download"></span>${n}</a>`).join('')}</div></div>`;
  icons(root);
  root.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { root.querySelectorAll('[data-a]').forEach(x => x.classList.toggle('on', x === b)); root.querySelector('#annot').textContent = b.dataset.a === 'kz' ? D.annot_kz : D.annot_ru; });
  root.querySelector('#pAll').onclick = () => V.say(D.annot_kz, 'Педидея · аннотация');
  root.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { const B = D.blocks.find(x => x.id === b.dataset.b); V.say(B.t || (B.h + '. ' + B.list.join(' ')), 'Педидея · ' + B.h); });
}
export function renderAuthor(root) {
  const A = C.author;
  root.innerHTML = `<div class="pg-head"><div><div class="eyebrow">Жоба авторы</div><h2>Автор туралы</h2></div><div class="sp"></div><button class="btn gold" id="aL"><span data-i="headphones"></span>Автордың сөзі</button></div>
    <div class="author-wrap"><div class="author-ph"><img src="assets/author.jpg" alt="${esc(A.name)}"><div class="cap"><small style="color:var(--gold2);letter-spacing:.12em;text-transform:uppercase;font-size:11px">${esc(A.role)}</small><b>${esc(A.name)}</b></div></div>
    <div><blockquote class="quote">«${esc(A.credo)}»</blockquote>
      <ul class="info-list"><li><span>Аты-жөні</span><b>${esc(A.name)}</b></li><li><span>Қызметі</span>${esc(A.role)}</li><li><span>Білім беру ұйымы</span>${esc(A.org)}</li><li><span>Өңір</span>${esc(A.region)}</li><li><span>Конкурс бағыты</span>${esc(C.ped.dir)}</li></ul>
      <div class="panel" style="margin-top:16px"><div class="ph-row"><h3><span data-i="idea"></span>Идея қалай туды</h3><button class="btn ghost sm" id="aS"><span data-i="headphones"></span></button></div><p>${esc(A.story)}</p></div>
      <div class="grid g3" style="margin-top:16px"><div class="kpi"><small>Нысан</small><b>71</b></div><div class="kpi"><small>Линза</small><b>6</b></div><div class="kpi"><small>Аудиогид</small><b>394</b></div></div></div></div>`;
  icons(root);
  root.querySelector('#aL').onclick = () => V.say(A.say, A.name);
  root.querySelector('#aS').onclick = () => V.say(A.story, A.name);
}
export function renderShare(root) {
  const url = location.protocol.startsWith('http') && !location.hostname.match(/^(localhost|127\.)/) ? location.href.split('#')[0].split('?')[0] : SITE_URL;
  root.innerHTML = `<div class="pg-head"><div><div class="eyebrow">Тарату · ашық білім беру ресурсы</div><h2>Әріптестермен бөлісу</h2><p>GEO 360° — тегін платформа. QR-кодты сканерлеңіз немесе сілтемені жіберіңіз: кез келген мұғалім өз сыныбын бірден аша алады.</p></div></div>
    <div class="grid g2"><div class="qr-box"><img src="assets/qr.png" alt="GEO 360° QR-коды"><div class="url-row" style="width:100%"><input class="inp" readonly value="${esc(url)}" id="shUrl"><button class="btn gold" id="shCopy"><span data-i="copy"></span>Көшіру</button></div>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;justify-content:center"><a class="btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('GEO 360° — Қазақстанның цифрлық географиялық ортасы: ' + url)}"><span data-i="share"></span>WhatsApp</a><a class="btn ghost sm" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent('GEO 360° цифрлық орта')}"><span data-i="share"></span>Telegram</a><a class="btn ghost sm" href="assets/qr.png" download="GEO360_QR.png"><span data-i="download"></span>QR жүктеу</a></div></div>
    <div class="panel"><h3><span data-i="board"></span>Мұғалімге: 4 қадам</h3><ol><li><b>Ашыңыз:</b> сілтеме немесе QR арқылы. Компьютер, интерактивті тақта, планшет, телефон — бәрінде жұмыс істейді.</li><li><b>Мұғалім ретінде кіріңіз:</b> логин <code>ruslan</code>, бастапқы құпиясөз <code>geo360</code> (кабинетте бірден өзгертіңіз).</li><li><b>Оқушыларды қосыңыз:</b> кабинетте тізімді қойыңыз — логин мен құпиясөз карточкалары дайын болады.</li><li><b>Сабақ:</b> оқушылар кіріс диагностикасын тапсырады, жеке маршрутпен жұмыс істейді, ал сіз нәтижені кабинеттен көресіз. Тоқсан соңында шығысты ашыңыз.</li></ol>
      <p class="muted" style="font-size:13px;margin-top:10px">Әр мектеп өз сыныбын жүргізу үшін платформаның көшірмесін (GitHub-тағы ашық код) өз аккаунтына орналастырып, Firebase-ті қоса алады — нұсқаулық құжаттарда берілген.</p></div></div>`;
  icons(root);
  root.querySelector('#shCopy').onclick = () => { const i = root.querySelector('#shUrl'); i.select(); navigator.clipboard?.writeText(i.value); toast('Сілтеме көшірілді'); };
}
