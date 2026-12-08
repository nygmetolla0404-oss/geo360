// GEO 360° — деректер: оқушылар, мұғалім, кіріс/шығыс, маршрут, прогресс, онлайн-белгі.
// Деректер құрылғыда (localStorage) сақталады; Firebase қосылса, cloud.js оларды бұлтпен синхрондайды.
const KEY = 'geo360-db', WHO = 'geo360-who';
const now = () => Date.now();
export const ONLINE_MS = 90 * 1000;

function blank() {
  return { v: 1, cls: { name: '8 «А» сынып', school: 'Шерхан Мұртаза атындағы мектеп-гимназиясы' },
    teacher: { login: 'ruslan', hash: null, name: 'Мырзаханов Руслан Калданбекович' },
    exit: { open: false, from: 0, to: 0 }, users: {} };
}
let DB;
try { DB = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch { DB = blank(); }
DB.users ||= {}; DB.exit ||= { open: false, from: 0, to: 0 }; DB.teacher ||= blank().teacher; DB.cls ||= blank().cls;

const subs = new Set();
const bc = ('BroadcastChannel' in window) ? new BroadcastChannel('geo360') : null;
export function onChange(f) { subs.add(f); return () => subs.delete(f); }
function emit(remote) { subs.forEach(f => { try { f(remote); } catch (e) { console.error(e); } }); }
export function save(silent) {
  try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { console.warn(e); }
  if (!silent) { bc && bc.postMessage('ch'); emit(false); }
  hooks.afterSave?.();
}
if (bc) bc.onmessage = () => { try { DB = JSON.parse(localStorage.getItem(KEY)) || DB; } catch { } emit(true); };
addEventListener('storage', e => { if (e.key === KEY) { try { DB = JSON.parse(e.newValue) || DB; } catch { } emit(true); } });
export const hooks = {};
export const db = () => DB;
export function replaceDB(next) { DB = next; save(); }

// ---------- құпиясөз хэші ----------
export async function hash(login, pass) {
  const s = 'geo360|' + String(login).toLowerCase() + '|' + pass;
  try {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  } catch {
    let h = 0x811c9dc5; for (const c of new TextEncoder().encode(s)) { h ^= c; h = Math.imul(h, 0x01000193) >>> 0; } return 'f' + h.toString(16);
  }
}
const DEF_TEACHER_PASS = 'geo360';
export async function teacherCheck(login, pass) {
  const T = DB.teacher;
  if (String(login).trim().toLowerCase() !== T.login) return false;
  if (!T.hash) return pass === DEF_TEACHER_PASS;
  return (await hash(T.login, pass)) === T.hash;
}
export async function setTeacherPass(p) { DB.teacher.hash = await hash(DB.teacher.login, p); save(); }
export const teacherDefault = () => !DB.teacher.hash;

// ---------- сессия ----------
let who = sessionStorage.getItem(WHO) || '';
export const current = () => who;            // login | 'guest' | 'teacher' | ''
export const isTeacher = () => who === 'teacher';
export const isGuest = () => who === 'guest';
export const me = () => (who && who !== 'guest' && who !== 'teacher') ? DB.users[who] || null : (who === 'guest' ? guestUser() : null);
let GUEST = null;
function guestUser() { return GUEST ||= newUser('guest', 'Қонақ', '—'); }
function newUser(login, name, cls) {
  return { login, name, cls, hash: '', role: 'student', created: now(), last: 0, sessions: [], diagA: null, diagB: null, route: null,
    prog: { lens: {}, quests: {}, sims: {}, visited: [], games: {} }, points: 0, badges: [], log: [] };
}
export function setWho(w) {
  const prev = me(); if (prev && prev.login !== 'guest') closeSession(prev);
  who = w; sessionStorage.setItem(WHO, w);
  const u = me(); if (u && u.login !== 'guest') { u.sessions.push({ in: now(), out: 0 }); if (u.sessions.length > 60) u.sessions.splice(0, u.sessions.length - 60); u.last = now(); save(); }
  emit(false);
}
function closeSession(u) { const s = u.sessions[u.sessions.length - 1]; if (s && !s.out) s.out = now(); u.last = now() - ONLINE_MS - 1; save(); }
export function logout() { setWho(''); }
export function heartbeat() { const u = me(); if (u && u.login !== 'guest') { u.last = now(); const s = u.sessions[u.sessions.length - 1]; if (s) s.out = 0; save(true); bc && bc.postMessage('hb'); hooks.presence?.(u); } }
addEventListener('pagehide', () => { const u = me(); if (u && u.login !== 'guest') { const s = u.sessions[u.sessions.length - 1]; if (s) s.out = now(); u.last = now() - ONLINE_MS - 1; save(true); } });

export async function register({ login, name, cls, pass }) {
  login = String(login).trim().toLowerCase();
  if (!/^[a-z0-9_.-]{3,20}$/.test(login)) throw new Error('Логин 3–20 латын әрпі немесе саннан тұрсын (мысалы: aru8a)');
  if (login === DB.teacher.login || DB.users[login]) throw new Error('Бұл логин бос емес — басқасын таңдаңыз');
  if (!name || name.trim().length < 3) throw new Error('Аты-жөніңді толық жаз');
  if (!pass || pass.length < 4) throw new Error('Құпиясөз кемінде 4 таңба болсын');
  const u = newUser(login, name.trim(), (cls || '').trim() || DB.cls.name); u.hash = await hash(login, pass);
  DB.users[login] = u; u.upd = now(); hooks.userChanged?.(u); save(); return u;
}
export async function login(l, p) {
  l = String(l).trim().toLowerCase();
  if (await teacherCheck(l, p)) { setWho('teacher'); return 'teacher'; }
  const u = DB.users[l]; if (!u) throw new Error('Мұндай логин табылмады. Алдымен тіркел немесе мұғаліміңнен логин сұра');
  if ((await hash(l, p)) !== u.hash) throw new Error('Құпиясөз қате');
  setWho(l); return l;
}
// мұғалім оқушы қосады (логин мен құпиясөз автоматты)
const TR = { 'ә': 'a', 'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'ғ': 'g', 'д': 'd', 'е': 'e', 'ё': 'e', 'ж': 'zh', 'з': 'z', 'и': 'i', 'й': 'i', 'к': 'k', 'қ': 'q', 'л': 'l', 'м': 'm', 'н': 'n', 'ң': 'n', 'о': 'o', 'ө': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ұ': 'u', 'ү': 'u', 'ф': 'f', 'х': 'h', 'һ': 'h', 'ц': 'c', 'ч': 'ch', 'ш': 'sh', 'щ': 'sh', 'ъ': '', 'ы': 'y', 'і': 'i', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya' };
export function translit(s) { return String(s).toLowerCase().split('').map(c => TR[c] ?? (/[a-z0-9]/.test(c) ? c : '')).join(''); }
export async function addStudent(name, cls) {
  const parts = name.trim().split(/\s+/); let base = translit((parts[1] || parts[0]).slice(0, 6) + (parts[1] ? parts[0].slice(0, 3) : '')) || 'oqushy';
  base = base.slice(0, 12); let l = base, n = 1; while (DB.users[l] || l === DB.teacher.login) l = base + (++n);
  const pass = String(1000 + Math.floor(Math.random() * 9000));
  const u = newUser(l, name.trim(), cls || DB.cls.name); u.hash = await hash(l, pass); DB.users[l] = u; u.upd = now(); hooks.userChanged?.(u); save();
  return { login: l, pass, name: u.name };
}
export async function resetPass(l) { const pass = String(1000 + Math.floor(Math.random() * 9000)); DB.users[l].hash = await hash(l, pass); persist(DB.users[l]); return pass; }
export function removeUser(l) { delete DB.users[l]; hooks.userRemoved?.(l); save(); }
export function isOnline(u) { return u && now() - (u.last || 0) < ONLINE_MS; }
export function setExit(open, from, to) { DB.exit = { open, from: from || 0, to: to || 0, upd: now() }; hooks.exitChanged?.(DB.exit); save(); }
export function exitAvailable() { const E = DB.exit; if (!E.open) return false; const t = now(); return (!E.from || t >= E.from) && (!E.to || t <= E.to); }

// ---------- прогресс ----------
export function addPoints(n, why) { const u = me(); if (!u) return; u.points += n; if (why) { u.log.push({ t: now(), why, n }); if (u.log.length > 200) u.log.shift(); } persist(u); }
export function persist(u) { if (u.login !== 'guest') { u.upd = now(); hooks.userChanged?.(u); save(); } else emit(false); }
// бұлттан келген деректерді біріктіру (жаңасы ұтады)
export function mergeUsers(list, exit) {
  let ch = false;
  for (const u of list) { if (!u || !u.login) continue; const cur = DB.users[u.login]; if (u.deleted) { if (cur) { delete DB.users[u.login]; ch = true; } continue; }
    if (!cur || (u.upd || 0) > (cur.upd || 0)) { DB.users[u.login] = u; ch = true; } }
  if (exit && (exit.upd || 0) > (DB.exit.upd || 0)) { DB.exit = exit; ch = true; }
  if (ch) { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch { } emit(true); }
}

// ---------- нәтиже коды (Firebase жоқ кезде құрылғылар арасында жіберу) ----------
export function exportCode(u) {
  const o = { l: u.login, n: u.name, c: u.cls, h: u.hash, a: u.diagA, b: u.diagB, p: u.prog, r: u.route, pt: u.points, bd: u.badges, s: u.sessions.slice(-10), t: now() };
  const j = JSON.stringify(o); return 'GEO360:' + btoa(String.fromCharCode(...new TextEncoder().encode(j)));
}
export function importCode(code) {
  const m = String(code).trim().match(/^GEO360:([A-Za-z0-9+/=]+)$/); if (!m) throw new Error('Код дұрыс емес');
  const bin = atob(m[1]), o = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
  const u = DB.users[o.l] || newUser(o.l, o.n, o.c);
  Object.assign(u, { name: o.n, cls: o.c, hash: u.hash || o.h, diagA: o.a || u.diagA, diagB: o.b || u.diagB, prog: o.p || u.prog, route: o.r || u.route, points: Math.max(u.points, o.pt || 0), badges: o.bd || u.badges });
  if (o.s) u.sessions = [...u.sessions, ...o.s.filter(s => !u.sessions.some(x => x.in === s.in))].sort((a, b) => a.in - b.in).slice(-60);
  u.last = Math.max(u.last || 0, ...(o.s || []).map(s => s.out || s.in));
  DB.users[o.l] = u; save(); return u;
}
