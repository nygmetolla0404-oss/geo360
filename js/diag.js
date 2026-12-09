// Кіріс (А) және шығыс (B) диагностикасы: 12 PISA форматындағы тапсырма → домендер бойынша нәтиже → жеке маршрут
import C from './content.js';
import * as S from './store.js';
import * as V from './voice.js';
import { scoreDiag, buildRoute, radarSVG, levelName, weakest, DOM, shuffleIdx, checkBadges } from './progress.js';
import { $, esc, icons, toast, app, optsHTML } from './ui.js';

export function renderDiag(root, variant) {
  const u = S.me(); if (!u) { app.openAuth(); return; }
  const items = variant === 'B' ? C.diagB : C.diagA;
  const key = variant === 'B' ? 'diagB' : 'diagA';
  if (u[key]) return renderResult(root, variant);
  let i = 0; const ans = [];
  const seed = [...u.login].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) + (variant === 'B' ? 99 : 0);
  const intro = () => {
    root.innerHTML = `<div class="diag">
      <div class="pg-head"><div><div class="eyebrow">${variant === 'B' ? 'Шығыс диагностикасы' : 'Кіріс диагностикасы'} · ${items.length} тапсырма · ≈ 10 минут</div><h2>Функционалдық сауаттылық</h2>
      <p>Тапсырмалар алты доменді қамтиды. Әр мәтінді мұқият оқы немесе тыңда. Бұл баға емес — бұл сенің ${variant === 'B' ? 'өсуіңді өлшеу' : 'жеке маршрутыңның бастауы'}.</p></div></div>
      <div class="grid g3">${C.domains.map(d => `<div class="panel" style="--c:${d.color}"><span class="tag">${esc(d.short)}</span><h3 style="margin-top:8px;font-size:20px">${esc(d.name)}</h3><p class="muted" style="font-size:13px">${esc(d.desc)}</p></div>`).join('')}</div>
      <div style="display:flex;gap:10px;justify-content:center;margin-top:24px"><button class="btn gold lg" id="dStart"><span data-i="play"></span>Бастау</button></div></div>`;
    icons(root);
    V.say(C.sections[variant === 'B' ? 'exitStart' : 'diagStart'], 'Аудиогид');
    root.querySelector('#dStart').onclick = () => { V.stop(); show(); };
  };
  const show = () => {
    const it = items[i], d = DOM[it.d], order = shuffleIdx(it.a.length, seed + i * 17);
    root.innerHTML = `<div class="diag">
      <div class="dq-top"><b>${i + 1} / ${items.length}</b><div class="progress"><i style="width:${i / items.length * 100}%"></i></div><span class="tag" style="--c:${d.color}">${esc(d.name)}</span></div>
      <div class="dq-card" style="--c:${d.color}">
        <div class="ph-row"><span class="muted" style="font-size:12px;font-weight:700">ДЕҢГЕЙ ${it.lvl} · ${['', 'білу және түсіну', 'қолдану', 'талдау және бағалау'][it.lvl]}</span><button class="btn ghost sm" id="dListen"><span data-i="headphones"></span>Тыңдау</button></div>
        <div class="dq-ctx">${esc(it.ctx)}</div>
        <div class="dq-q">${esc(it.q)}</div>
        <div class="opts" id="dOpts">${optsHTML(it.a, order)}</div>
        <div class="dq-nav"><button class="btn ghost" id="dPrev" ${i ? '' : 'disabled'}><span data-i="back"></span>Артқа</button><button class="btn em" id="dNext" ${ans[i] ? '' : 'disabled'}>${i === items.length - 1 ? 'Аяқтау' : 'Келесі'}<span data-i="arrow"></span></button></div>
      </div></div>`;
    icons(root);
    if (ans[i]) root.querySelector(`.opt[data-j="${ans[i].pick}"]`)?.classList.add('ok');
    root.querySelector('#dListen').onclick = () => V.say(it.say, 'Тапсырма ' + (i + 1));
    root.querySelectorAll('.opt').forEach(b => b.onclick = () => {
      root.querySelectorAll('.opt').forEach(x => x.classList.remove('ok')); b.classList.add('ok');
      const j = +b.dataset.j; ans[i] = { pick: j, ok: j === 0 }; root.querySelector('#dNext').disabled = false; V.blip(true);
    });
    root.querySelector('#dPrev').onclick = () => { i--; V.stop(); show(); };
    root.querySelector('#dNext').onclick = () => { V.stop(); if (i < items.length - 1) { i++; show(); } else finish(); };
  };
  const finish = () => {
    const r = scoreDiag(items, ans);
    u[key] = { ...r, answers: ans.map(a => a.pick), t: Date.now() };
    if (variant === 'A') { u.route = buildRoute(r.score); u.points += 20; }
    else u.points += 30;
    checkBadges(u, toast); S.persist(u);
    V.say(C.sections[variant === 'B' ? 'exitEnd' : 'diagEnd'], 'Аудиогид');
    renderResult(root, variant);
    app.refreshUser?.();
  };
  intro();
}

export function renderResult(root, variant) {
  const u = S.me(); const A = u.diagA, B = u.diagB, R = variant === 'B' ? B : A;
  const series = [{ v: A.score, color: '#0f5c4d', fill: 'rgba(19,128,106,.22)' }];
  if (B) series.push({ v: B.score, color: '#d4ad52', fill: 'rgba(212,173,82,.28)' });
  const weak = weakest(A.score, 3);
  root.innerHTML = `<div class="pg-head"><div><div class="eyebrow">${B ? 'Кіріс пен шығыс салыстыруы' : 'Кіріс диагностикасының нәтижесі'}</div><h2>${esc(u.name)}: ${R.total}%</h2>
    <p>${B ? `Өсу: <b style="color:var(--em)">${B.total - A.total >= 0 ? '+' : ''}${B.total - A.total}%</b> · кіріс ${A.total}% → шығыс ${B.total}%` : `Деңгей: <b>${levelName(A.total)}</b>. Дамыту қажет домендер: ${weak.map(w => '<b>' + esc(DOM[w].short) + '</b>').join(', ')}`}</p></div><div class="sp"></div>
    <button class="btn gold" id="toRoute"><span data-i="route"></span>Менің маршрутым</button></div>
    <div class="route-top"><div class="panel">${radarSVG(series)}<div class="legend"><span><i style="background:#13806a"></i>Кіріс</span>${B ? '<span><i style="background:#d4ad52"></i>Шығыс</span>' : ''}</div></div>
    <div class="panel"><h3><span data-i="chart"></span>Домендер бойынша</h3><div class="dom-bars">${C.domains.map(d => `<div class="db-row" style="--c:${d.color}"><span>${esc(d.name)}</span><div class="bar">${B ? `<i class="b2" style="width:${A.score[d.id]}%"></i><i style="width:${B.score[d.id]}%"></i>` : `<i style="width:${A.score[d.id]}%"></i>`}</div><b>${B ? B.score[d.id] : A.score[d.id]}%</b></div>`).join('')}</div>
    <h3 style="margin-top:18px"><span data-i="target"></span>Блум деңгейлері</h3><div class="dom-bars">${[1, 2, 3].map(l => `<div class="db-row" style="--c:#0f5c4d"><span>${['', 'Білу, түсіну', 'Қолдану', 'Талдау, бағалау'][l]}</span><div class="bar"><i style="width:${R.lvl[l]}%"></i></div><b>${R.lvl[l]}%</b></div>`).join('')}</div></div></div>`;
  icons(root);
  root.querySelector('#toRoute').onclick = () => app.go('route');
}
