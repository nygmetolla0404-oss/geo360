// Қазақша аудиогид: мәтін → хэш → assets/audio/<хэш>.mp3 (tools/make_audio.py жасайды). Субтитр жолағы.
const keys = () => window.AUDIO_KEYS || {};
export function akey(t) {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(String(t).trim())) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
export const hasAudio = (t) => !!keys()[akey(t)];
const audio = new Audio(); audio.preload = 'auto';
let muted = localStorage.getItem('geo360-mute') === '1', endCb = null, timer = 0, curText = '';
const $ = s => document.querySelector(s);
export const isMuted = () => muted;
export function setMuted(m) { muted = m; localStorage.setItem('geo360-mute', m ? '1' : '0'); audio.muted = m; if (m) stop(); document.body.classList.toggle('muted', m); }
document.body.classList.toggle('muted', muted);
function showSubs(text, who) {
  const el = $('#subs'); if (!el) return;
  $('#subsWho').textContent = who || 'Аудиогид'; $('#subsText').textContent = text; el.hidden = false; el.classList.add('playing');
}
function finish() { clearTimeout(timer); const el = $('#subs'); if (el) { el.classList.remove('playing'); el.hidden = true; } const f = endCb; endCb = null; curText = ''; f && f(); }
export function say(text, who, onend) {
  stop(false); if (!text) return;
  curText = text; endCb = onend || null; showSubs(text, who);
  const k = akey(text);
  const fallback = () => { timer = setTimeout(finish, Math.min(14000, Math.max(2500, text.length * 45))); };
  if (muted || !keys()[k]) { if (muted) { finish(); return; } fallback(); return; }
  audio.src = `assets/audio/${k}.mp3`; audio.onended = finish; audio.onerror = fallback;
  audio.play().catch(fallback);
}
export function stop(hide = true) { clearTimeout(timer); audio.onended = null; audio.onerror = null; audio.pause(); endCb = null; if (hide) { const el = $('#subs'); if (el) { el.hidden = true; el.classList.remove('playing'); } curText = ''; } }
export function toggle() { if (!curText) return; if (audio.paused) { audio.play().catch(() => { }); $('#subs')?.classList.add('playing'); } else { audio.pause(); $('#subs')?.classList.remove('playing'); } }
export const speaking = () => !!curText;
export const currentText = () => curText;
let actx;
export function blip(ok = true) {
  try { actx ||= new AudioContext(); const o = actx.createOscillator(), g = actx.createGain(); o.connect(g); g.connect(actx.destination); o.type = 'sine';
    const t = actx.currentTime; o.frequency.setValueAtTime(ok ? 660 : 200, t); o.frequency.exponentialRampToValueAtTime(ok ? 1320 : 120, t + 0.16); g.gain.setValueAtTime(muted ? 0 : 0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28); o.start(t); o.stop(t + 0.3); } catch { }
}
