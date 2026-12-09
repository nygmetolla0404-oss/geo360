// Диагностиканы бағалау, жеке маршрут құру, қадамдарды тексеру, белгілер.
import C from './content.js';
import * as S from './store.js';

export const DOM = Object.fromEntries(C.domains.map(d => [d.id, d]));
// answers: [{i, pick, ok}] → {score:{dom:%}, total:%, lvl:{1:%,2:%,3:%}}
export function scoreDiag(items, answers) {
  const got = {}, max = {}, lg = {}, lm = {};
  items.forEach((it, i) => { const a = answers[i]; max[it.d] = (max[it.d] || 0) + 1; lm[it.lvl] = (lm[it.lvl] || 0) + 1; if (a && a.ok) { got[it.d] = (got[it.d] || 0) + 1; lg[it.lvl] = (lg[it.lvl] || 0) + 1; } });
  const score = Object.fromEntries(C.domains.map(d => [d.id, max[d.id] ? Math.round((got[d.id] || 0) / max[d.id] * 100) : 0]));
  const total = Math.round(answers.filter(a => a && a.ok).length / items.length * 100);
  const lvl = Object.fromEntries([1, 2, 3].map(l => [l, lm[l] ? Math.round((lg[l] || 0) / lm[l] * 100) : 0]));
  return { score, total, lvl };
}
export function levelName(p) { return p >= 85 ? 'Жоғары' : p >= 60 ? 'Жеткілікті' : p >= 35 ? 'Орташа' : 'Дамыту қажет'; }
export function weakest(score, n = 3) { return C.domains.map(d => [d.id, score[d.id]]).sort((a, b) => a[1] - b[1] || C.domains.findIndex(x => x.id === a[0]) - C.domains.findIndex(x => x.id === b[0])).slice(0, n).map(x => x[0]); }

// тұрақты маршрут: ең әлсіз 3 домен × 3 қадам, кезектесіп; соңында — шығыс
export function buildRoute(score) {
  const w = weakest(score, 3), steps = [];
  for (let k = 0; k < 3; k++) for (const d of w) { const s = C.route[d][k]; if (s && !steps.some(x => x.k === s.k && x.id === s.id && x.p === s.p && x.l === s.l)) steps.push({ ...s, dom: d }); }
  steps.push({ k: 'exit', dom: 'all' });
  return { made: Date.now(), weak: w, steps };
}
export function stepDone(u, s) {
  const P = u.prog;
  if (s.k === 'lens') return P.lens[s.p + ':' + s.l] === 1;
  if (s.k === 'quest') return !!P.quests[s.id]?.done;
  if (s.k === 'sim') return !!P.sims[s.id]?.done;
  if (s.k === 'game') return !!P.games[s.id];
  if (s.k === 'exit') return !!u.diagB;
  return false;
}
export function routeProgress(u) { if (!u.route) return 0; const st = u.route.steps; return Math.round(st.filter(s => stepDone(u, s)).length / st.length * 100); }
export function nextStep(u) { return u.route?.steps.find(s => !stepDone(u, s)) || null; }

export const BADGES = [
  { id: 'start', name: 'Жолға шықтым', d: 'Кіріс диагностикасын тапсыр', ok: u => !!u.diagA, ic: 'compass' },
  { id: 'lens6', name: '360° көзқарас', d: 'Бір нысанның 6 линзасын да аш', ok: u => { const c = {}; for (const k in u.prog.lens) if (u.prog.lens[k] === 1) { const p = k.split(':')[0]; c[p] = (c[p] || 0) + 1; } return Object.values(c).some(v => v >= 6); }, ic: 'target' },
  { id: 'explorer', name: 'Жас зерттеуші', d: '10 нысанға портал арқылы бар', ok: u => u.prog.visited.length >= 10, ic: 'globe' },
  { id: 'chem', name: 'Жас химик', d: '5 химия линзасын дұрыс шеш', ok: u => Object.entries(u.prog.lens).filter(([k, v]) => v === 1 && k.endsWith(':chem')).length >= 5, ic: 'flask' },
  { id: 'math', name: 'Карта математигі', d: '5 математика линзасын дұрыс шеш', ok: u => Object.entries(u.prog.lens).filter(([k, v]) => v === 1 && k.endsWith(':math')).length >= 5, ic: 'ruler' },
  { id: 'quest', name: 'Квест шебері', d: '2 квестті аяқта', ok: u => Object.values(u.prog.quests).filter(q => q.done).length >= 2, ic: 'route' },
  { id: 'sim', name: 'Стратег', d: '2 симуляцияда жеңіске жет', ok: u => Object.values(u.prog.sims).filter(q => q.done).length >= 2, ic: 'game' },
  { id: 'adal', name: 'Адал азамат', d: '5 «Адал азамат» жағдаятын дұрыс шеш', ok: u => Object.entries(u.prog.lens).filter(([k, v]) => v === 1 && k.endsWith(':adal')).length >= 5, ic: 'shield' },
  { id: 'zhambyl', name: 'Жамбыл өлкетанушысы', d: 'Тараз, Айша бибі, Ақыртас, Қаратауға бар', ok: u => ['taraz', 'aishabibi', 'akyrtas', 'karatau'].every(x => u.prog.visited.includes(x)), ic: 'medal' },
  { id: 'museum', name: 'Бәйтерек шыңында', d: 'Бәйтерек-музейдің 8 қабатын да аш', ok: u => (u.prog.museum?.open.length || 0) >= 8, ic: 'star' },
  { id: 'treasure', name: 'Қазынашы', d: 'Музейден 15 қазына тап', ok: u => (u.prog.museum?.items.length || 0) >= 15, ic: 'gem' },
  { id: 'route', name: 'Маршрут аяқталды', d: 'Жеке маршруттың барлық қадамын орында', ok: u => !!u.route && routeProgress(u) === 100, ic: 'star' },
];
export function checkBadges(u, toast) {
  for (const b of BADGES) if (!u.badges.includes(b.id) && b.ok(u)) { u.badges.push(b.id); u.points += 15; toast && toast(`Жаңа белгі: «${b.name}» · +15 ұпай`); }
}
export function radarSVG(series, size = 300) {
  // series: [{v:{dom:%}, color, fill}]
  const D = C.domains, n = D.length, c = size / 2, R = size * 0.33;
  const pt = (i, k) => { const a = -Math.PI / 2 + i / n * Math.PI * 2; return [c + Math.cos(a) * R * k, c + Math.sin(a) * R * k]; };
  const poly = f => D.map((d, i) => pt(i, f(d)).map(v => v.toFixed(1)).join(',')).join(' ');
  let g = '';
  for (const k of [0.25, 0.5, 0.75, 1]) g += `<polygon points="${poly(() => k)}" fill="none" stroke="var(--grid)" stroke-width="1"/>`;
  D.forEach((d, i) => { const [x, y] = pt(i, 1), [lx, ly] = pt(i, 1.24); g += `<line x1="${c}" y1="${c}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--grid)"/><text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" class="rd-l">${d.short}</text>`; });
  for (const s of series) {
    g += `<polygon points="${poly(d => Math.max(0.03, (s.v[d.id] || 0) / 100))}" fill="${s.fill}" stroke="${s.color}" stroke-width="2.2" stroke-linejoin="round"/>`;
    D.forEach((d, i) => { const [x, y] = pt(i, Math.max(0.03, (s.v[d.id] || 0) / 100)); g += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.6" fill="${s.color}" stroke="#fff" stroke-width="1.2"/>`; });
  }
  return `<svg class="radar" viewBox="0 0 ${size} ${size}" role="img" aria-label="Функционалдық сауаттылық радары">${g}</svg>`;
}
export function shuffleIdx(n, seed) { const a = [...Array(n).keys()]; let s = seed >>> 0 || 7; for (let i = n - 1; i > 0; i--) { s = (s * 1664525 + 1013904223) >>> 0; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
