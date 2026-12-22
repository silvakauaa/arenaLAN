// Perfil: desenha cartões (faixa larga, como um banner) e sprays em canvas, uma vez só por item (cache em dataURL).
import { CARTOES, SPRAYS, TITULOS } from '../shared/weapons.js';
import { esc } from './state.js';

const cacheC = new Map(), cacheS = new Map();
const rnd = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h, 3266489909)) >>> 0) / 4294967296; };

// ---------- Cartões: 360x120
const W = 360, H = 120;
const ARTE = {
  listras(g, [a, b, c]) { g.fillStyle = a; g.fillRect(0, 0, W, H); g.fillStyle = b; for (let x = -H; x < W; x += 34) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + 16, H); g.lineTo(x + 16 + H, 0); g.lineTo(x + H, 0); g.fill(); } g.fillStyle = c; g.fillRect(0, H - 8, W, 8); },
  calcadao(g, [a, b, c]) {   // ondas do calçadão em preto e branco
    g.fillStyle = a; g.fillRect(0, 0, W, H); g.fillStyle = b;
    for (let y = -20; y < H + 20; y += 28) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= W; x += 6) g.lineTo(x, y + Math.sin(x / 22) * 9); for (let x = W; x >= 0; x -= 6) g.lineTo(x, y + 12 + Math.sin(x / 22) * 9); g.fill(); }
    g.fillStyle = c; g.beginPath(); g.arc(W - 46, 34, 20, 0, 7); g.fill();
  },
  chita(g, [a, b, c], r) {   // flores grandes de chita
    g.fillStyle = a; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) {
      const x = r() * W, y = r() * H, R = 14 + r() * 16;
      g.fillStyle = c; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + Math.cos(k * 1.57 + 0.6) * R * 1.1, y + Math.sin(k * 1.57 + 0.6) * R * 1.1, R * 0.6, R * 0.3, k * 1.57 + 0.6, 0, 7); g.fill(); }
      g.fillStyle = b; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.05) * R * 0.55, y + Math.sin(k * 1.05) * R * 0.55, R * 0.42, 0, 7); g.fill(); }
      g.fillStyle = a; g.beginPath(); g.arc(x, y, R * 0.3, 0, 7); g.fill(); g.fillStyle = '#1b1b1b'; g.beginPath(); g.arc(x, y, R * 0.12, 0, 7); g.fill();
    }
  },
  azulejo(g, [a, b, c]) {
    const s = 40; g.fillStyle = a; g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += s) for (let y = 0; y < H; y += s) {
      g.strokeStyle = c; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, s, s);
      g.fillStyle = b; g.beginPath(); for (let k = 0; k < 4; k++) { const a0 = k * Math.PI / 2; g.moveTo(x + s / 2, y + s / 2); g.quadraticCurveTo(x + s / 2 + Math.cos(a0 + 0.4) * s * 0.6, y + s / 2 + Math.sin(a0 + 0.4) * s * 0.6, x + s / 2 + Math.cos(a0) * s * 0.48, y + s / 2 + Math.sin(a0) * s * 0.48); } g.fill();
      g.fillStyle = c; for (const [u, v] of [[0, 0], [s, 0], [0, s], [s, s]]) { g.beginPath(); g.arc(x + u, y + v, 6, 0, 7); g.fill(); }
    }
  },
  cordel(g, [a, b, c]) {   // xilogravura: sol de raios, chão de serra
    g.fillStyle = a; g.fillRect(0, 0, W, H); g.fillStyle = b;
    for (let k = 0; k < 24; k++) { const t = k / 24 * Math.PI * 2; g.beginPath(); g.moveTo(90, 70); g.lineTo(90 + Math.cos(t) * 140, 70 + Math.sin(t) * 140); g.lineTo(90 + Math.cos(t + 0.1) * 140, 70 + Math.sin(t + 0.1) * 140); g.fill(); }
    g.fillStyle = c; g.beginPath(); g.arc(90, 70, 30, 0, 7); g.fill(); g.fillStyle = b;
    g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 30) g.lineTo(x, H - 18 - (x / 30 % 2) * 22); g.lineTo(W, H); g.fill();
  },
  bandeirinhas(g, [a, b, c], r) {
    g.fillStyle = a; g.fillRect(0, 0, W, H); const cs = [b, c, '#3a86ff', '#ff006e', '#8ac926'];
    for (let fila = 0; fila < 3; fila++) { const y0 = 14 + fila * 36; for (let x = 0; x < W; x += 22) { const y = y0 + Math.sin(x / W * Math.PI) * 10; g.fillStyle = cs[(x / 22 + fila) % 5 | 0]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 18, y); g.lineTo(x + 18, y + 20); g.lineTo(x + 9, y + 13); g.lineTo(x, y + 20); g.fill(); } }
    for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(255,240,200,.7)'; g.fillRect(r() * W, r() * H, 2, 2); }
  },
  pipa(g, [a, b, c], r) {
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, a); gr.addColorStop(1, '#e8f6ff'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 5; i++) {
      const x = 40 + i * 70 + r() * 20, y = 24 + r() * 40, s = 14 + r() * 8, cor = i % 2 ? b : c;
      g.strokeStyle = 'rgba(40,40,60,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y + s); g.bezierCurveTo(x - 10, y + 50, x + 20, y + 70, x - 5, H); g.stroke();
      g.fillStyle = cor; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * 0.8, y); g.lineTo(x, y + s); g.lineTo(x - s * 0.8, y); g.fill();
      g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * 0.8, y); g.lineTo(x, y); g.fill();
    }
  },
  fitas(g, [a, b, c]) {
    g.fillStyle = a; g.fillRect(0, 0, W, H); const cs = [b, c, '#ffb703', '#8338ec', '#fb5607', '#219ebc', '#ffffff'];
    for (let i = 0; i < 16; i++) { g.strokeStyle = cs[i % cs.length]; g.lineWidth = 7; g.beginPath(); const x = i * 24 + 4; g.moveTo(x, -5); g.bezierCurveTo(x + 30, 40, x - 30, 80, x + 10, H + 5); g.stroke(); }
  },
  arara(g, [a, b, c]) {   // penas em leque
    g.fillStyle = '#1b2a1b'; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 15; k++) { const t = -0.2 + k / 14 * 1.6, cor = [a, b, c][k % 3]; g.save(); g.translate(30, H + 10); g.rotate(-t); g.fillStyle = cor; g.beginPath(); g.ellipse(170, 0, 170, 14, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(340, 0); g.stroke(); g.restore(); }
  },
  sol(g, [a, b, c]) {
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, c); gr.addColorStop(0.6, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = b; g.beginPath(); g.arc(W * 0.62, H * 0.78, 34, 0, 7); g.fill();
    g.fillStyle = '#2b1240'; g.beginPath(); g.moveTo(0, H); g.lineTo(0, 70); g.quadraticCurveTo(60, 40, 120, 82); g.lineTo(150, 90); g.lineTo(W, 96); g.lineTo(W, H); g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)'; for (let y = 98; y < H; y += 6) g.fillRect(W * 0.5, y, 80 - (y - 98) * 2, 2);
  },
  mandacaru(g, [a, b, c]) {
    g.fillStyle = a; g.fillRect(0, 0, W, H); g.fillStyle = '#e07a2f'; g.beginPath(); g.arc(280, 30, 22, 0, 7); g.fill();
    const tronco = (x, h) => { g.fillStyle = b; g.fillRect(x - 9, H - h, 18, h); g.beginPath(); g.arc(x, H - h, 9, 0, 7); g.fill(); for (const s of [-1, 1]) { g.fillRect(x + s * 9, H - h * 0.55, s * 20, 12); g.fillRect(x + s * 22 - 6, H - h * 0.85, 12, h * 0.32); g.beginPath(); g.arc(x + s * 22, H - h * 0.85, 6, 0, 7); g.fill(); } g.fillStyle = c; g.beginPath(); g.arc(x, H - h - 6, 4, 0, 7); g.fill(); };
    tronco(80, 90); tronco(190, 70); g.fillStyle = '#c58940'; g.fillRect(0, H - 12, W, 12);
  },
  carnaval(g, [a, b, c], r) {
    g.fillStyle = a; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 7; i++) { g.strokeStyle = [b, c, '#3a86ff'][i % 3]; g.lineWidth = 4; g.beginPath(); let x = r() * W, y = -10; g.moveTo(x, y); for (let k = 0; k < 10; k++) { x += (r() - 0.5) * 60; y += 15; g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 120; i++) { g.fillStyle = [b, c, '#fff', '#3a86ff', '#8ac926'][i % 5]; g.save(); g.translate(r() * W, r() * H); g.rotate(r() * 3); g.fillRect(-3, -1.5, 6, 3); g.restore(); }
  },
  maracatu(g, [a, b, c]) {   // coroa de fitas e bandas radiais
    g.fillStyle = c; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 18; k++) { g.fillStyle = k % 2 ? a : b; g.beginPath(); g.moveTo(W / 2, H + 40); g.arc(W / 2, H + 40, 400, Math.PI + k / 18 * Math.PI, Math.PI + (k + 1) / 18 * Math.PI); g.fill(); }
    g.fillStyle = '#ffd60a'; g.beginPath(); g.moveTo(W / 2 - 40, H); for (let k = 0; k <= 6; k++) g.lineTo(W / 2 - 40 + k * 13.3, H - (k % 2 ? 26 : 52)); g.lineTo(W / 2 + 40, H); g.fill();
  },
  ipe(g, [a, b, c], r) {
    g.fillStyle = a; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#3b2a1a'; g.lineWidth = 6; g.beginPath(); g.moveTo(60, H); g.quadraticCurveTo(80, 60, 140, 30); g.moveTo(85, 70); g.quadraticCurveTo(140, 70, 200, 50); g.stroke();
    for (let i = 0; i < 260; i++) { const x = 40 + r() * 280, y = r() * 90; g.fillStyle = r() < 0.7 ? b : c; g.beginPath(); g.arc(x, y + Math.sin(x) * 5, 2 + r() * 4, 0, 7); g.fill(); }
  },
  boto(g, [a, b, c]) {
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#1d3557'); gr.addColorStop(1, a); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(141,169,196,.25)'; g.lineWidth = 2; for (let y = 10; y < H; y += 16) { g.beginPath(); for (let x = 0; x <= W; x += 8) g.lineTo(x, y + Math.sin(x / 18 + y) * 3); g.stroke(); }
    g.fillStyle = b; g.save(); g.translate(200, 64); g.rotate(-0.25); g.beginPath(); g.ellipse(0, 0, 70, 20, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(60, -4); g.lineTo(100, -6); g.lineTo(62, 6); g.fill();
    g.beginPath(); g.moveTo(-60, 0); g.lineTo(-92, -18); g.lineTo(-84, 0); g.lineTo(-92, 18); g.fill(); g.beginPath(); g.moveTo(-5, -18); g.lineTo(10, -36); g.lineTo(18, -16); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(48, -6, 3, 0, 7); g.fill(); g.restore();
  },
  reliquia(g, [a, b, c]) {
    g.fillStyle = a; g.fillRect(0, 0, W, H);
    const gr = g.createRadialGradient(W / 2, H / 2, 5, W / 2, H / 2, 200); gr.addColorStop(0, 'rgba(245,197,66,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = b; g.lineWidth = 2; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(0, 20 + k * 16); for (let x = 0; x <= W; x += 20) g.lineTo(x, 20 + k * 16 + (x / 20 % 2 ? -6 : 6)); g.stroke(); }
    g.fillStyle = c; g.beginPath(); g.moveTo(W / 2, 22); g.lineTo(W / 2 + 26, 60); g.lineTo(W / 2, 98); g.lineTo(W / 2 - 26, 60); g.fill(); g.fillStyle = b; g.beginPath(); g.moveTo(W / 2, 34); g.lineTo(W / 2 + 14, 60); g.lineTo(W / 2, 86); g.lineTo(W / 2 - 14, 60); g.fill();
  },
};
export function cartaoURL(i) {
  const c = CARTOES[i] || CARTOES[0];
  if (cacheC.has(c.id)) return cacheC.get(c.id);
  const cv = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = cv.getContext('2d');
  (ARTE[c.pat] || ARTE.listras)(g, c.cols, rnd(c.id));
  const v = g.createLinearGradient(0, 0, W, 0); v.addColorStop(0, 'rgba(0,0,0,.55)'); v.addColorStop(0.45, 'rgba(0,0,0,0)'); g.fillStyle = v; g.fillRect(0, 0, W, H);   // lado do nome mais escuro
  const url = cv.toDataURL('image/jpeg', 0.86); cacheC.set(c.id, url); return url;
}
export const tituloDe = i => (TITULOS[i] || TITULOS[0]).name;
// faixa pronta para listas (lobby, fim de partida): cartão de fundo, nome e título
export const faixa = (nome, cd, tt, extra = '') => `<span class="faixaCartao" style="background-image:url(${cartaoURL(cd | 0)})"><b>${esc(nome)}</b><small>${esc(tituloDe(tt | 0))}</small>${extra}</span>`;

// ---------- Sprays: 128x128 com fundo transparente, contorno de adesivo
const SPR = {
  caju(g) { g.fillStyle = '#e63946'; g.beginPath(); g.ellipse(64, 78, 30, 36, 0, 0, 7); g.fill(); g.fillStyle = '#c1121f'; g.beginPath(); g.ellipse(52, 72, 8, 14, 0.3, 0, 7); g.fill(); g.fillStyle = '#9c6644'; g.beginPath(); g.ellipse(64, 34, 16, 12, 0.5, 0, 7); g.fill(); g.fillStyle = '#ffd166'; g.beginPath(); g.ellipse(48, 66, 6, 10, 0.4, 0, 7); g.globalAlpha = 0.5; g.fill(); g.globalAlpha = 1; },
  enois(g) { txt(g, 'É NÓIS', '#ffd60a', '#06a77d'); },
  tapago(g) { txt(g, 'TÁ PAGO', '#ffffff', '#ff006e'); },
  gg(g) { txt(g, 'FOI MAL', '#ffffff', '#3a86ff'); },
  pipa(g) { g.fillStyle = '#f72585'; g.beginPath(); g.moveTo(64, 14); g.lineTo(104, 54); g.lineTo(64, 96); g.lineTo(24, 54); g.fill(); g.fillStyle = '#ffd60a'; g.beginPath(); g.moveTo(64, 14); g.lineTo(104, 54); g.lineTo(64, 54); g.fill(); g.beginPath(); g.moveTo(64, 96); g.lineTo(24, 54); g.lineTo(64, 54); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 2; g.beginPath(); g.moveTo(64, 96); g.bezierCurveTo(50, 110, 80, 115, 70, 126); g.stroke(); },
  coxinha(g) { g.fillStyle = '#e09f3e'; g.beginPath(); g.moveTo(64, 16); g.bezierCurveTo(90, 50, 104, 74, 100, 92); g.bezierCurveTo(96, 112, 32, 112, 28, 92); g.bezierCurveTo(24, 74, 38, 50, 64, 16); g.fill(); g.fillStyle = 'rgba(120,60,10,.35)'; for (let i = 0; i < 40; i++) g.fillRect(36 + Math.sin(i * 7) * 28 + 28, 50 + (i * 13) % 50, 2, 2); g.fillStyle = 'rgba(255,240,200,.5)'; g.beginPath(); g.ellipse(52, 70, 6, 16, 0.3, 0, 7); g.fill(); },
  chinelo(g) { g.fillStyle = '#2a9d8f'; g.beginPath(); g.ellipse(64, 66, 26, 50, 0.25, 0, 7); g.fill(); g.fillStyle = '#ffd60a'; g.beginPath(); g.ellipse(64, 66, 20, 43, 0.25, 0, 7); g.fill(); g.strokeStyle = '#2a9d8f'; g.lineWidth = 7; g.beginPath(); g.moveTo(50, 70); g.lineTo(66, 36); g.lineTo(84, 64); g.stroke(); },
  cafezinho(g) { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(34, 50); g.lineTo(90, 50); g.lineTo(84, 100); g.lineTo(40, 100); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.arc(92, 70, 11, -1.3, 1.3); g.stroke(); g.fillStyle = '#6f4518'; g.fillRect(36, 52, 52, 8); g.fillStyle = '#ddd'; g.beginPath(); g.ellipse(62, 104, 40, 7, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; for (const x of [50, 64, 78]) { g.beginPath(); g.moveTo(x, 44); g.bezierCurveTo(x - 8, 34, x + 8, 26, x, 14); g.stroke(); } },
  tucano(g) { g.fillStyle = '#111'; g.beginPath(); g.ellipse(52, 74, 26, 36, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(56, 56, 14, 14, 0, 0, 7); g.fill(); g.fillStyle = '#ff9f1c'; g.beginPath(); g.moveTo(64, 44); g.quadraticCurveTo(120, 40, 118, 64); g.quadraticCurveTo(96, 62, 64, 62); g.fill(); g.fillStyle = '#e63946'; g.beginPath(); g.moveTo(108, 52); g.quadraticCurveTo(120, 50, 118, 64); g.lineTo(108, 62); g.fill(); g.fillStyle = '#3a86ff'; g.beginPath(); g.arc(56, 52, 5, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(56, 52, 2.5, 0, 7); g.fill(); },
  sol(g) { g.fillStyle = '#f4a261'; for (let k = 0; k < 16; k++) { const t = k / 16 * 6.283; g.beginPath(); g.moveTo(64 + Math.cos(t) * 26, 64 + Math.sin(t) * 26); g.lineTo(64 + Math.cos(t + 0.2) * 58, 64 + Math.sin(t + 0.2) * 58); g.lineTo(64 + Math.cos(t + 0.39) * 26, 64 + Math.sin(t + 0.39) * 26); g.fill(); } g.fillStyle = '#e76f51'; g.beginPath(); g.arc(64, 64, 26, 0, 7); g.fill(); g.fillStyle = '#2a1f17'; g.beginPath(); g.arc(55, 58, 3, 0, 7); g.arc(73, 58, 3, 0, 7); g.fill(); g.lineWidth = 3; g.strokeStyle = '#2a1f17'; g.beginPath(); g.arc(64, 66, 10, 0.3, 2.8); g.stroke(); },
  coracao(g) { g.fillStyle = '#06a77d'; g.beginPath(); g.moveTo(64, 112); g.bezierCurveTo(10, 76, 14, 22, 46, 22); g.bezierCurveTo(56, 22, 62, 30, 64, 38); g.bezierCurveTo(66, 30, 72, 22, 82, 22); g.bezierCurveTo(114, 22, 118, 76, 64, 112); g.fill(); g.fillStyle = '#ffd60a'; g.beginPath(); g.moveTo(64, 40); g.lineTo(96, 64); g.lineTo(64, 90); g.lineTo(32, 64); g.fill(); g.fillStyle = '#1d4e89'; g.beginPath(); g.arc(64, 64, 13, 0, 7); g.fill(); },
  brigadeiro(g) { g.fillStyle = '#5c3d2e'; g.beginPath(); g.arc(64, 68, 32, 0, 7); g.fill(); const c = ['#ffbe0b', '#ff006e', '#3a86ff', '#8ac926', '#fff']; for (let i = 0; i < 46; i++) { g.fillStyle = i % 3 ? '#2b1a12' : c[i % 5]; const a = i * 2.4, r = Math.sqrt(i / 46) * 28; g.save(); g.translate(64 + Math.cos(a) * r, 68 + Math.sin(a) * r); g.rotate(a); g.fillRect(-3, -1, 6, 2.4); g.restore(); } g.fillStyle = '#e9c46a'; g.beginPath(); g.moveTo(28, 92); for (let k = 0; k <= 10; k++) g.lineTo(28 + k * 7.2, 92 + (k % 2 ? 14 : 6)); g.lineTo(100, 92); g.fill(); },
  abacaxi(g) { g.fillStyle = '#2d6a4f'; for (const [a, l] of [[-0.6, 34], [-0.25, 42], [0, 46], [0.25, 42], [0.6, 34]]) { g.save(); g.translate(64, 50); g.rotate(a); g.beginPath(); g.moveTo(-6, 0); g.lineTo(0, -l); g.lineTo(6, 0); g.fill(); g.restore(); } g.fillStyle = '#f4a300'; g.beginPath(); g.ellipse(64, 84, 26, 34, 0, 0, 7); g.fill(); g.strokeStyle = '#b5651d'; g.lineWidth = 2; for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(40, 60 + k * 12); g.lineTo(88, 108 + k * 12); g.moveTo(88, 60 + k * 12); g.lineTo(40, 108 + k * 12); g.stroke(); } },
  onca(g) { g.fillStyle = '#f2a541'; g.beginPath(); g.arc(64, 68, 40, 0, 7); g.fill(); g.beginPath(); g.arc(34, 34, 14, 0, 7); g.arc(94, 34, 14, 0, 7); g.fill(); g.fillStyle = '#2b1a12'; for (const [x, y, r] of [[40, 60, 6], [88, 60, 6], [64, 40, 5], [36, 86, 5], [92, 86, 5], [52, 100, 4], [76, 100, 4]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.lineWidth = 3; g.strokeStyle = '#2b1a12'; g.stroke(); } g.fillStyle = '#fff'; g.beginPath(); g.ellipse(64, 84, 16, 11, 0, 0, 7); g.fill(); g.fillStyle = '#2b1a12'; g.beginPath(); g.moveTo(58, 76); g.lineTo(70, 76); g.lineTo(64, 83); g.fill(); g.fillStyle = '#6a994e'; g.beginPath(); g.arc(50, 64, 5, 0, 7); g.arc(78, 64, 5, 0, 7); g.fill(); },
  coroa(g) { g.fillStyle = '#f5c542'; g.beginPath(); g.moveTo(22, 96); g.lineTo(18, 40); g.lineTo(44, 66); g.lineTo(64, 28); g.lineTo(84, 66); g.lineTo(110, 40); g.lineTo(106, 96); g.fill(); g.fillStyle = '#c9a227'; g.fillRect(22, 90, 84, 12); for (const [x, c] of [[40, '#e63946'], [64, '#3a86ff'], [88, '#06a77d']]) { g.fillStyle = c; g.beginPath(); g.arc(x, 80, 6, 0, 7); g.fill(); } },
};
function txt(g, t, cor, fundo) {
  g.save(); g.translate(64, 64); g.rotate(-0.18);
  g.fillStyle = fundo; g.beginPath(); g.roundRect?.(-60, -30, 120, 60, 10) ?? g.rect(-60, -30, 120, 60); g.fill();
  g.font = `900 ${t.length > 6 ? 25 : 30}px "Dela Gothic One", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.35)'; g.strokeText(t, 0, 2); g.fillStyle = cor; g.fillText(t, 0, 0); g.restore();
}
export function sprayCanvas(i) {
  const s = SPRAYS[i] || SPRAYS[0];
  if (cacheS.has(s.id)) return cacheS.get(s.id);
  const cv = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), g = cv.getContext('2d');
  // contorno de adesivo: desenha a arte grossa em branco por trás
  const arte = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), a = arte.getContext('2d');
  (SPR[s.id] || SPR.caju)(a);
  for (const [dx, dy] of [[-4, 0], [4, 0], [0, -4], [0, 4], [-3, -3], [3, 3], [-3, 3], [3, -3]]) g.drawImage(arte, dx, dy);
  g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgba(255,255,255,.92)'; g.fillRect(0, 0, 128, 128);
  g.globalCompositeOperation = 'source-over'; g.drawImage(arte, 0, 0);
  cacheS.set(s.id, cv); return cv;
}
export const sprayURL = i => sprayCanvas(i).toDataURL();
