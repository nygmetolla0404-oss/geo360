// Бұлттық синхрондау (Firebase Firestore). window.GEO_FIREBASE бос болса — ештеңе істемейді, сайт құрылғы жадымен жұмыс істейді.
// Құрылымы: classes/{classId}/users/{login} · classes/{classId}/meta/exit · classes/{classId}/presence/{login}
import * as S from './store.js';
const CFG = window.GEO_FIREBASE;
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
let F = null, db = null, ready = null, cid = '';
export const enabled = () => !!CFG;
export function init() {
  if (!CFG) return Promise.resolve(false);
  return ready ||= (async () => {
    const [ap, au, fs] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')]);
    const app = ap.initializeApp(CFG); await au.signInAnonymously(au.getAuth(app));
    F = fs; db = fs.getFirestore(app); cid = CFG.classId || 'default';
    return true;
  })().catch(e => { console.warn('Firebase:', e); ready = null; return false; });
}
const uref = l => F.doc(db, 'classes', cid, 'users', l);
const clean = o => JSON.parse(JSON.stringify(o));
export async function pushUser(u) { if (!(await init())) return; try { await F.setDoc(uref(u.login), clean(u)); } catch (e) { console.warn(e); } }
export async function removeUser(l) { if (!(await init())) return; try { await F.setDoc(uref(l), { login: l, deleted: true, upd: Date.now() }); } catch (e) { console.warn(e); } }
export async function pushExit(E) { if (!(await init())) return; try { await F.setDoc(F.doc(db, 'classes', cid, 'meta', 'exit'), clean(E)); } catch (e) { console.warn(e); } }
export async function pullAll() {
  if (!(await init())) return;
  try { const q = await F.getDocs(F.collection(db, 'classes', cid, 'users')); const e = await F.getDoc(F.doc(db, 'classes', cid, 'meta', 'exit'));
    S.mergeUsers(q.docs.map(d => d.data()), e.exists() ? e.data() : null); } catch (e) { console.warn(e); }
}
let unsub = null;
export async function watch() {
  if (!(await init()) || unsub) return;
  const u1 = F.onSnapshot(F.collection(db, 'classes', cid, 'users'), q => S.mergeUsers(q.docs.map(d => d.data())));
  const u2 = F.onSnapshot(F.doc(db, 'classes', cid, 'meta', 'exit'), d => d.exists() && S.mergeUsers([], d.data()));
  unsub = () => { u1(); u2(); };
}
export async function presence(u) { if (!(await init())) return; try { await F.updateDoc(uref(u.login), { last: u.last, sessions: clean(u.sessions) }); } catch { pushUser(u); } }
if (CFG) {
  let tm = {};
  S.hooks.userChanged = u => { clearTimeout(tm[u.login]); tm[u.login] = setTimeout(() => pushUser(u), 800); };
  S.hooks.userRemoved = l => removeUser(l);
  S.hooks.exitChanged = E => pushExit(E);
  S.hooks.presence = u => presence(u);
  init().then(ok => ok && pullAll().then(watch));
}
