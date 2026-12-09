// Мұғалім кабинеті (админ-панель): сынып, аналитика, кіріс/шығыс, оқушыларды басқару, деректер
import C from './content.js';
import * as S from './store.js';
import { radarSVG, routeProgress, levelName, DOM } from './progress.js';
import { $, esc, icons, toast, app, fmtTime, fmtDate, scColor, initials, colorOf, download } from './ui.js';

let tab = 'class';
export function renderTeacher(root) {
  if (!S.isTeacher()) { root.innerHTML = `<div class="pg-head"><div><div class="eyebrow">Мұғалім кабинеті</div><h2>Кіру қажет</h2><p>Кабинетке тек мұғалім логинімен кіруге болады.</p></div></div><button class="btn gold" id="tLogin"><span data-i="key"></span>Мұғалім ретінде кіру</button>`; icons(root); root.querySelector('#tLogin').onclick = () => app.openAuth(); return; }
  const D = S.db(), users = Object.values(D.users).sort((a, b) => a.name.localeCompare(b.name, 'kk'));
  const onl = users.filter(S.isOnline).length, withA = users.filter(u => u.diagA), withB = users.filter(u => u.diagB);
  const avg = (arr, f) => arr.length ? Math.round(arr.reduce((s, u) => s + f(u), 0) / arr.length) : 0;
  const avgDom = (k) => Object.fromEntries(C.domains.map(d => [d.id, avg(users.filter(u => u[k]), u => u[k].score[d.id])]));
  root.innerHTML = `<div class="pg-head"><div><div class="eyebrow">Мұғалім кабинеті · ${esc(D.cls.school)}</div><h2>${esc(D.cls.name)}</h2><p>${esc(D.teacher.name)} · деректер ${window.GEO_FIREBASE ? 'бұлтпен синхрондалады (Firebase)' : 'осы құрылғыда сақталады'}</p></div><div class="sp"></div>
    <button class="btn ghost" id="tYurt"><span data-i="yurt"></span>Киіз үй-сынып</button><button class="btn gold" id="tAdd"><span data-i="plus"></span>Оқушы қосу</button></div>
    ${S.teacherDefault() ? '<div class="auth-err" style="margin-bottom:14px">Қауіпсіздік: бастапқы құпиясөз (geo360) әлі өзгертілмеген. «Баптаулар» бөлімінде жаңа құпиясөз қойыңыз.</div>' : ''}
    <div class="kpis"><div class="kpi"><small>Оқушылар</small><b>${users.length}</b></div><div class="kpi"><small>Қазір желіде</small><b style="color:#16a34a">${onl}</b></div><div class="kpi"><small>Кіріс тапсырды</small><b>${withA.length}</b></div><div class="kpi"><small>Шығыс тапсырды</small><b>${withB.length}</b></div>
    <div class="kpi"><small>Орташа өсу</small><b>${withB.length ? (avg(withB, u => u.diagB.total - u.diagA.total) >= 0 ? '+' : '') + avg(withB, u => u.diagB.total - u.diagA.total) + '%' : '—'}</b></div></div>
    <div class="t-tabs">${[['class', 'users', 'Сынып тізімі'], ['ana', 'chart', 'Аналитика'], ['exit', 'clock', 'Шығыс диагностикасы'], ['add', 'plus', 'Оқушыларды қосу'], ['data', 'download', 'Деректер'], ['set', 'key', 'Баптаулар']].map(([k, i, n]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}"><span data-i="${i}"></span>${n}</button>`).join('')}</div>
    <div id="tBody"></div>`;
  icons(root);
  root.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; renderTeacher(root); });
  root.querySelector('#tAdd').onclick = () => { tab = 'add'; renderTeacher(root); };
  root.querySelector('#tYurt').onclick = () => app.go('yurt');
  const B = root.querySelector('#tBody');
  const sc = v => `<span class="sc" style="background:${scColor(v)}">${v == null ? '—' : v + '%'}</span>`;

  if (tab === 'class') {
    B.innerHTML = users.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Оқушы</th><th>Логин</th><th>Күйі</th><th>Соңғы кіру</th><th>Кірулер</th><th>Ұпай</th><th>Кіріс</th><th>Шығыс</th><th>Өсу</th><th>Маршрут</th><th>Музей</th><th>Белгі</th><th></th></tr></thead><tbody>
      ${users.map(u => { const last = u.sessions[u.sessions.length - 1]; return `<tr><td><b>${esc(u.name)}</b><br><small class="muted">${esc(u.cls)}</small></td><td>${esc(u.login)}</td>
      <td><span class="st ${S.isOnline(u) ? 'on' : ''}"><i></i>${S.isOnline(u) ? 'желіде' : 'желіден тыс'}</span></td><td>${fmtTime(last?.in)}</td><td>${u.sessions.length}</td><td><b>${u.points}</b></td>
      <td>${sc(u.diagA?.total)}</td><td>${sc(u.diagB?.total)}</td><td>${u.diagA && u.diagB ? `<b style="color:${u.diagB.total >= u.diagA.total ? '#16a34a' : '#dc2626'}">${u.diagB.total - u.diagA.total >= 0 ? '+' : ''}${u.diagB.total - u.diagA.total}%</b>` : '—'}</td>
      <td>${u.route ? routeProgress(u) + '%' : '—'}</td><td>${u.prog.museum ? `${Math.max(...u.prog.museum.open)}/8 қаб. · ${u.prog.museum.items.length} қаз.` : '—'}</td><td>${u.badges.length}</td>
      <td><button class="btn ghost sm" data-v="${u.login}">Ашу</button> <button class="btn ghost sm" data-pw="${u.login}" title="Құпиясөзді жаңарту"><span data-i="key"></span></button> <button class="btn red sm" data-del="${u.login}" title="Өшіру"><span data-i="trash"></span></button></td></tr>`; }).join('')}
      </tbody></table></div>` : `<div class="panel"><h3><span data-i="users"></span>Сынып әзірге бос</h3><p>«Оқушыларды қосу» бөлімінде тізімді енгізіңіз немесе оқушылар өздері тіркелсін.</p></div>`;
    icons(B);
    B.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { const u = D.users[b.dataset.del]; if (confirm(`${u.name} оқушысын және оның барлық нәтижесін өшіру керек пе?`)) { S.removeUser(u.login); toast('Оқушы өшірілді'); renderTeacher(root); } });
    B.querySelectorAll('[data-pw]').forEach(b => b.onclick = async () => { const p = await S.resetPass(b.dataset.pw); alert(`Жаңа құпиясөз: ${p}\nЛогин: ${b.dataset.pw}`); });
    B.querySelectorAll('[data-v]').forEach(b => b.onclick = () => student(B, D.users[b.dataset.v], root));
  }
  if (tab === 'ana') {
    const A = avgDom('diagA'), Bv = avgDom('diagB');
    const series = [{ v: A, color: '#0f5c4d', fill: 'rgba(19,128,106,.22)' }]; if (withB.length) series.push({ v: Bv, color: '#d4ad52', fill: 'rgba(212,173,82,.28)' });
    B.innerHTML = `<div class="route-top"><div class="panel"><h3><span data-i="target"></span>Сынып радары</h3>${radarSVG(series)}<div class="legend"><span><i style="background:#13806a"></i>Кіріс (орташа)</span>${withB.length ? '<span><i style="background:#d4ad52"></i>Шығыс (орташа)</span>' : ''}</div></div>
      <div class="panel"><h3><span data-i="chart"></span>Олқылықтар картасы</h3><p class="muted" style="font-size:13px;margin-bottom:10px">Әр оқушының кіріс нәтижесі домендер бойынша. Қызыл — дамыту қажет.</p>
      <div class="tbl-wrap"><table class="tbl heat"><thead><tr><th>Оқушы</th>${C.domains.map(d => `<th>${esc(d.short)}</th>`).join('')}<th>Жалпы</th></tr></thead><tbody>${withA.map(u => `<tr><td>${esc(u.name)}</td>${C.domains.map(d => `<td class="h" style="background:${scColor(u.diagA.score[d.id])}">${u.diagA.score[d.id]}</td>`).join('')}<td class="h"><b>${u.diagA.total}</b></td></tr>`).join('') || '<tr><td colspan="8" class="muted">Кіріс нәтижелері әлі жоқ</td></tr>'}</tbody></table></div></div></div>
      <div class="grid g3">${C.domains.map(d => `<div class="panel" style="--c:${d.color}"><span class="tag">${esc(d.short)}</span><div style="display:flex;align-items:baseline;gap:10px;margin-top:8px"><b style="font:700 36px var(--disp);color:${d.color}">${A[d.id]}%</b>${withB.length ? `<span class="muted">→ ${Bv[d.id]}% (${Bv[d.id] - A[d.id] >= 0 ? '+' : ''}${Bv[d.id] - A[d.id]})</span>` : ''}</div><small class="muted">${levelName(A[d.id])} · дамыту қажет: ${withA.filter(u => u.diagA.score[d.id] < 50).length} оқушы</small></div>`).join('')}</div>`;
    icons(B);
  }
  if (tab === 'exit') {
    const E = D.exit; const iso = t => t ? new Date(t - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
    B.innerHTML = `<div class="grid g2"><div class="panel"><h3><span data-i="clock"></span>Шығыс диагностикасын ашу</h3>
      <p class="muted" style="font-size:13.5px">Оқушылар шығыс диагностикасын тек сіз белгілеген уақыт аралығында тапсыра алады. Тапсырмалар кіріске параллель (жаңа мәтіндер, сол домендер мен деңгейлер).</p>
      <form id="exitF" style="margin-top:12px"><label class="toggle"><input type="checkbox" name="open" ${E.open ? 'checked' : ''}> Шығыс диагностикасы ашық</label>
      <div class="row2"><label>Басталуы<input type="datetime-local" name="from" value="${iso(E.from)}"></label><label>Аяқталуы<input type="datetime-local" name="to" value="${iso(E.to)}"></label></div>
      <button class="btn gold"><span data-i="check"></span>Сақтау</button></form>
      <p style="margin-top:12px"><b>Қазіргі күйі:</b> ${S.exitAvailable() ? '<span style="color:#16a34a">оқушыларға қолжетімді</span>' : 'жабық'}${E.from ? ` · ${fmtTime(E.from)} — ${fmtTime(E.to)}` : ''}</p></div>
      <div class="panel"><h3><span data-i="chart"></span>Кіріс → шығыс</h3><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Оқушы</th><th>Кіріс</th><th>Шығыс</th><th>Өсу</th></tr></thead><tbody>${withA.map(u => `<tr><td>${esc(u.name)}</td><td>${sc(u.diagA.total)} <small class="muted">${fmtDate(u.diagA.t)}</small></td><td>${sc(u.diagB?.total)} <small class="muted">${u.diagB ? fmtDate(u.diagB.t) : ''}</small></td><td>${u.diagB ? (u.diagB.total - u.diagA.total >= 0 ? '+' : '') + (u.diagB.total - u.diagA.total) + '%' : '—'}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Деректер жоқ</td></tr>'}</tbody></table></div></div></div>`;
    icons(B);
    B.querySelector('#exitF').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); S.setExit(!!f.get('open'), f.get('from') ? new Date(f.get('from')).getTime() : 0, f.get('to') ? new Date(f.get('to')).getTime() : 0); toast('Шығыс кестесі сақталды'); renderTeacher(root); };
  }
  if (tab === 'add') {
    B.innerHTML = `<div class="grid g2"><div class="panel"><h3><span data-i="plus"></span>Тізіммен қосу</h3><p class="muted" style="font-size:13.5px">Әр жолға бір оқушының аты-жөнін жазыңыз. Логин мен 4 таңбалы құпиясөз автоматты түрде жасалады.</p>
      <form id="addF"><label>Сынып<input name="c" value="${esc(D.cls.name)}"></label><label>Оқушылар тізімі<textarea name="list" class="inp" rows="9" placeholder="Әлия Серікқызы&#10;Нұрсұлтан Ерланұлы&#10;…"></textarea></label><button class="btn gold"><span data-i="users"></span>Қосу</button></form></div>
      <div class="panel" id="addRes"><h3><span data-i="print"></span>Кіру карточкалары</h3><p class="muted">Қосылған оқушылардың логин-құпиясөзі осында шығады — басып шығарып, таратыңыз.</p></div></div>`;
    icons(B);
    B.querySelector('#addF').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target); const names = String(f.get('list')).split('\n').map(s => s.trim()).filter(Boolean); if (!names.length) return; const out = []; for (const n of names) out.push(await S.addStudent(n, String(f.get('c'))));
      const url = location.href.split('#')[0].split('?')[0];
      B.querySelector('#addRes').innerHTML = `<div class="ph-row"><h3><span data-i="print"></span>Кіру карточкалары (${out.length})</h3><button class="btn ghost sm no-print" id="prn"><span data-i="print"></span>Басып шығару</button></div><div class="cards-print">${out.map(o => `<div class="lcard"><b>${esc(o.name)}</b>Логин: <b style="font:700 15px var(--body);display:inline">${o.login}</b><br>Құпиясөз: <b style="font:700 15px var(--body);display:inline">${o.pass}</b><br><small class="muted">${esc(url)}</small></div>`).join('')}</div>`;
      icons(B); B.querySelector('#prn').onclick = () => print(); toast(`${out.length} оқушы қосылды`); };
  }
  if (tab === 'data') {
    B.innerHTML = `<div class="grid g2"><div class="panel"><h3><span data-i="download"></span>Экспорт</h3><p class="muted" style="font-size:13.5px">Нәтижелерді Excel-де ашылатын CSV файлға немесе толық резервтік көшірмеге жүктеңіз.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn gold" id="csv"><span data-i="download"></span>Excel (CSV)</button><button class="btn ghost" id="json"><span data-i="download"></span>Резервтік көшірме (JSON)</button></div>
      <h3 style="margin-top:18px"><span data-i="upload"></span>Көшірмеден қалпына келтіру</h3><input type="file" id="imp" accept=".json">
      <h3 style="margin-top:18px"><span data-i="users"></span>Таныстыруға арналған демо сынып</h3><p class="muted" style="font-size:13.5px">Жюриге немесе әріптестерге көрсету үшін 10 үлгі оқушыны (кіріс/шығыс нәтижелерімен) қосады. Кейін әр оқушыны жоюға болады.</p><button class="btn ghost" id="demo"><span data-i="plus"></span>Демо сынып қосу</button></div>
      <div class="panel"><h3><span data-i="key"></span>Оқушы нәтиже кодын қабылдау</h3><p class="muted" style="font-size:13.5px">Оқушы басқа құрылғыда (үйде, телефонда) жұмыс істесе, «Менің маршрутым» бетіндегі «Нәтиже кодын» көшіріп, сізге жібереді. Кодты осында қойыңыз.</p>
      <textarea class="code-box" id="code" placeholder="GEO360:..."></textarea><button class="btn gold" id="codeGo" style="margin-top:8px"><span data-i="check"></span>Қабылдау</button></div></div>`;
    icons(B);
    B.querySelector('#csv').onclick = () => {
      const H = ['Аты-жөні', 'Сынып', 'Логин', 'Соңғы кіру', 'Кірулер саны', 'Ұпай', 'Кіріс %', ...C.domains.map(d => 'Кіріс: ' + d.short), 'Шығыс %', ...C.domains.map(d => 'Шығыс: ' + d.short), 'Өсу', 'Маршрут %', 'Белгілер'];
      const rows = users.map(u => [u.name, u.cls, u.login, fmtTime(u.sessions[u.sessions.length - 1]?.in), u.sessions.length, u.points, u.diagA?.total ?? '', ...C.domains.map(d => u.diagA?.score[d.id] ?? ''), u.diagB?.total ?? '', ...C.domains.map(d => u.diagB?.score[d.id] ?? ''), u.diagA && u.diagB ? u.diagB.total - u.diagA.total : '', u.route ? routeProgress(u) : '', u.badges.length]);
      download('GEO360_natizheler.csv', '﻿' + [H, ...rows].map(r => r.map(x => `"${String(x).replace(/"/g, '""')}"`).join(';')).join('\n'), 'text/csv');
    };
    B.querySelector('#json').onclick = () => download('GEO360_koshirme.json', JSON.stringify(S.db(), null, 1), 'application/json');
    B.querySelector('#imp').onchange = async e => { try { const d = JSON.parse(await e.target.files[0].text()); if (!d.users) throw 0; if (confirm('Қазіргі деректер көшірмемен алмастырылады. Жалғастыру керек пе?')) { S.replaceDB(d); toast('Қалпына келтірілді'); renderTeacher(root); } } catch { toast('Файл дұрыс емес'); } };
    B.querySelector('#demo').onclick = async () => { if (!confirm('10 демо оқушы қосылсын ба?')) return; await app.seedDemo(); renderTeacher(root); };
    B.querySelector('#codeGo').onclick = () => { try { const u = S.importCode(B.querySelector('#code').value); toast(`${u.name}: нәтиже қабылданды`); renderTeacher(root); } catch (e) { toast(e.message || 'Код дұрыс емес'); } };
  }
  if (tab === 'set') {
    B.innerHTML = `<div class="grid g2"><div class="panel"><h3><span data-i="key"></span>Мұғалім құпиясөзі</h3><form id="pwF"><label>Жаңа құпиясөз<input name="p" type="password" minlength="6" required></label><button class="btn gold"><span data-i="check"></span>Өзгерту</button></form><p class="muted" style="font-size:12.5px;margin-top:8px">Логин: <b>${esc(D.teacher.login)}</b></p></div>
      <div class="panel"><h3><span data-i="board"></span>Сынып</h3><form id="clsF"><label>Сынып атауы<input name="n" value="${esc(D.cls.name)}"></label><label>Мектеп<input name="s" value="${esc(D.cls.school)}"></label><button class="btn gold"><span data-i="check"></span>Сақтау</button></form></div>
      <div class="panel"><h3><span data-i="share"></span>Бұлтты синхрондау (Firebase)</h3><p style="font-size:13.5px">${window.GEO_FIREBASE ? 'Firebase қосылған: оқушылар кез келген құрылғыдан кіреді, сіз нәтижені нақты уақытта көресіз.' : 'Қазір деректер тек осы құрылғыда. Оқушылар әр түрлі құрылғыдан кірсе, «Firebase қосу нұсқаулығы» бойынша тегін бұлтты қосыңыз (≈ 10 минут) немесе «Нәтиже кодын» пайдаланыңыз.'}</p></div></div>`;
    icons(B);
    B.querySelector('#pwF').onsubmit = async e => { e.preventDefault(); await S.setTeacherPass(new FormData(e.target).get('p')); toast('Құпиясөз өзгертілді'); renderTeacher(root); };
    B.querySelector('#clsF').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); D.cls.name = f.get('n'); D.cls.school = f.get('s'); S.save(); toast('Сақталды'); renderTeacher(root); };
  }
}
function student(B, u, root) {
  const series = []; if (u.diagA) series.push({ v: u.diagA.score, color: '#0f5c4d', fill: 'rgba(19,128,106,.22)' }); if (u.diagB) series.push({ v: u.diagB.score, color: '#d4ad52', fill: 'rgba(212,173,82,.28)' });
  B.innerHTML = `<button class="btn ghost sm" id="bk"><span data-i="back"></span>Тізімге оралу</button>
    <div class="route-top" style="margin-top:14px"><div class="panel"><h3><span class="av" style="display:inline-grid;place-items:center;width:40px;height:40px;border-radius:12px;background:${colorOf(u.login)};color:#fff;font:800 15px var(--body)">${initials(u.name)}</span>${esc(u.name)}</h3>${series.length ? radarSVG(series) : '<p class="muted">Диагностика әлі тапсырылмаған</p>'}</div>
    <div class="panel"><h3><span data-i="clock"></span>Кіру тарихы</h3><div class="tbl-wrap" style="max-height:220px;overflow:auto"><table class="tbl"><thead><tr><th>Кірді</th><th>Шықты</th><th>Ұзақтығы</th></tr></thead><tbody>${u.sessions.slice().reverse().map(s => `<tr><td>${fmtTime(s.in)}</td><td>${s.out ? fmtTime(s.out) : (S.isOnline(u) ? 'желіде' : '—')}</td><td>${s.out ? Math.max(1, Math.round((s.out - s.in) / 60000)) + ' мин' : '—'}</td></tr>`).join('')}</tbody></table></div>
    <h3 style="margin-top:14px"><span data-i="route"></span>Маршрут: ${u.route ? routeProgress(u) + '%' : '—'}</h3><p class="muted" style="font-size:13px">Әлсіз домендер: ${u.route ? u.route.weak.map(w => DOM[w].short).join(', ') : '—'} · Ұпай: ${u.points} · Белгі: ${u.badges.length}</p>
    <h3 style="margin-top:14px"><span data-i="star"></span>Соңғы әрекеттер</h3><div style="font-size:12.5px;max-height:140px;overflow:auto">${u.log.slice(-15).reverse().map(l => `<div>${fmtTime(l.t)} · ${esc(l.why)} · <b>+${l.n}</b></div>`).join('') || '<span class="muted">—</span>'}</div></div></div>`;
  icons(B); B.querySelector('#bk').onclick = () => renderTeacher(root);
}
