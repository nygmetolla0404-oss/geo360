// Ортақ UI көмекшілері және модульдер арасындағы байланыс (app реестрі).
import { ICONS } from './icons.js';
export const $ = s => document.querySelector(s);
export const $$ = s => [...document.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const ic = n => ICONS[n] || '';
export function icons(root = document) { root.querySelectorAll('[data-i]').forEach(e => { if (e.dataset.done !== e.dataset.i) { e.innerHTML = ICONS[e.dataset.i] || ''; e.dataset.done = e.dataset.i; } }); }
let tt;
export function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, ms); }
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const fmtTime = t => t ? new Date(t).toLocaleString('kk-KZ', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
export const fmtDate = t => t ? new Date(t).toLocaleDateString('kk-KZ', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';
export const initials = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
export function scColor(p) { return p == null ? '#e9e3d4' : p >= 85 ? '#bbf7d0' : p >= 60 ? '#d9f99d' : p >= 35 ? '#fde68a' : '#fecaca'; }
export const COLORS = ['#0f766e', '#b45309', '#7c3aed', '#be123c', '#0369a1', '#4d7c0f', '#c2410c', '#9333ea', '#0e7490', '#a16207', '#15803d', '#db2777'];
export const colorOf = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLORS[h % COLORS.length]; };
// app: app.js толтырады (go, openPoint, startQuest, openSim, ...)
export const app = {};
export function optsHTML(a, order, cls = 'opt') { return order.map(j => `<button class="${cls}" data-j="${j}">${esc(a[j])}</button>`).join(''); }
export function download(name, text, type = 'text/plain') { const b = new Blob([text], { type }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
