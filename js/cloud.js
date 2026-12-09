// Бұлттық синхрондау (Firebase Realtime Database). window.GEO_FIREBASE бос болса — ештеңе істемейді, сайт құрылғы жадымен жұмыс істейді.
// Құрылымы: geo360/{classId}/users/{login} = { j: JSON, upd } · geo360/{classId}/meta/exit = { j: JSON, upd }
// Деректер JSON-жол түрінде сақталады: Realtime Database бос массивтерді өшіріп, массивтерді объектке айналдырмауы үшін.
import * as S from './store.js';
// ?test=… режимінде (скриншот, тексеру) демо деректер нақты сынып базасына түспеуі үшін бұлт өшіріледі
const CFG = new URLSearchParams(location.search).has('test') ? null : window.GEO_FIREBASE;
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
let D = null, db = null, ready = null, root = '';
export const enabled = () => !!CFG;
export function init() {
  if (!CFG) return Promise.resolve(false);
  return ready ||= (async () => {
    const [ap, au, rd] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-database.js')]);
    const app = ap.initializeApp(CFG); await au.signInAnonymously(au.getAuth(app));
    D = rd; db = rd.getDatabase(app); root = 'geo360/' + key(CFG.classId || 'default');
    return true;
  })().catch(e => { console.warn('Firebase:', e); ready = null; return false; });
}
// Realtime Database кілтінде . # $ [ ] / болмауы керек
const key = s => String(s).replace(/[.#$\[\]\/%]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
const R = p => D.ref(db, root + '/' + p);
const pack = o => ({ j: JSON.stringify(o), upd: o.upd || Date.now() });
const unpack = v => { try { return v && v.j ? JSON.parse(v.j) : null; } catch { return null; } };
const usersOf = snap => { const v = snap.val() || {}; return Object.values(v).map(unpack).filter(Boolean); };
export async function pushUser(u) { if (!(await init())) return; try { await D.set(R('users/' + key(u.login)), pack(u)); } catch (e) { console.warn(e); } }
export async function removeUser(l) { if (!(await init())) return; try { await D.set(R('users/' + key(l)), pack({ login: l, deleted: true, upd: Date.now() })); } catch (e) { console.warn(e); } }
export async function pushExit(E) { if (!(await init())) return; try { await D.set(R('meta/exit'), pack(E)); } catch (e) { console.warn(e); } }
export async function pullAll() {
  if (!(await init())) return;
  try { const [q, e] = await Promise.all([D.get(R('users')), D.get(R('meta/exit'))]); S.mergeUsers(usersOf(q), unpack(e.val())); } catch (e) { console.warn(e); }
}
let unsub = null;
export async function watch() {
  if (!(await init()) || unsub) return;
  const u1 = D.onValue(R('users'), q => S.mergeUsers(usersOf(q)));
  const u2 = D.onValue(R('meta/exit'), e => { const x = unpack(e.val()); x && S.mergeUsers([], x); });
  unsub = () => { u1(); u2(); };
}
export const presence = u => pushUser(u);
if (CFG) {
  let tm = {};
  const later = u => { clearTimeout(tm[u.login]); tm[u.login] = setTimeout(() => pushUser(u), 800); };
  S.hooks.userChanged = later;
  S.hooks.userRemoved = l => removeUser(l);
  S.hooks.exitChanged = E => pushExit(E);
  S.hooks.presence = later;
  init().then(ok => ok && pullAll().then(watch));
}
