// Modo Treino: painel com precisão, tiro na cabeça, tempo até o abate e o desenho do recuo da última rajada.
import { G, on, $ } from './state.js';

const T = { tiros: 0, acertos: 0, abates: 0, cabeca: 0, ttk: [], rajada: [], ultimoTiro: 0, tiroAcertou: false, primeiro: new Map() };
const zera = () => Object.assign(T, { tiros: 0, acertos: 0, abates: 0, cabeca: 0, ttk: [], rajada: [], ultimoTiro: 0, tiroAcertou: false, primeiro: new Map() });
const ativo = () => G.mode === 'treino' && G.joined;
let base = null;
on('disparo', m => {
  if (!ativo()) return;
  const t = performance.now();
  if (t - T.ultimoTiro > 350) { T.rajada = []; base = m; }   // rajada nova
  T.rajada.push([m.yaw - base.yaw, m.pitch - base.pitch]);
  T.tiros++; T.ultimoTiro = t; T.tiroAcertou = false;
  desenha();
});
on('hm', m => {
  if (!ativo()) return;
  if (!T.tiroAcertou && performance.now() - T.ultimoTiro < 300) { T.acertos++; T.tiroAcertou = true; }
  if (!T.primeiro.has(m.v)) T.primeiro.set(m.v, performance.now());
  if (m.k) {
    T.abates++; if (m.p === 'head') T.cabeca++;
    T.ttk.push((performance.now() - T.primeiro.get(m.v)) / 1000); T.primeiro.delete(m.v);
    if (T.ttk.length > 20) T.ttk.shift();
  }
  desenha();
});
on('mapready', () => { zera(); $('treino').classList.toggle('hide', G.mode !== 'treino'); desenha(); });
addEventListener('keydown', e => { if (ativo() && e.code === 'KeyP' && !G.typing) { zera(); desenha(); } });
function desenha() {
  const el = $('treino'); if (!ativo()) return;
  const pc = T.tiros ? Math.round(T.acertos / T.tiros * 100) : 0, hs = T.abates ? Math.round(T.cabeca / T.abates * 100) : 0;
  const ttk = T.ttk.length ? (T.ttk.reduce((a, b) => a + b, 0) / T.ttk.length).toFixed(2) : '-';
  el.querySelector('.nums').innerHTML = `<div><b>${pc}%</b><span>precisão</span></div><div><b>${hs}%</b><span>na cabeça</span></div><div><b>${ttk}${T.ttk.length ? ' s' : ''}</b><span>até o abate</span></div><div><b>${T.abates}</b><span>abates</span></div>`;
  // recuo: cada ponto é para onde a mira apontou em cada tiro da rajada, em relação ao primeiro
  const cv = el.querySelector('canvas'), g = cv.getContext('2d'), W = cv.width, H = cv.height, esc = 900;
  g.clearRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 1; g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.moveTo(0, H * 0.8); g.lineTo(W, H * 0.8); g.stroke();
  g.strokeStyle = 'rgba(255,216,74,.5)'; g.beginPath();
  T.rajada.forEach(([y, p], i) => { const x = W / 2 - y * esc, yy = H * 0.8 - p * esc; i ? g.lineTo(x, yy) : g.moveTo(x, yy); }); g.stroke();
  T.rajada.forEach(([y, p], i) => { g.fillStyle = i ? `hsl(${50 - i * 3}, 100%, 60%)` : '#7dff6a'; g.beginPath(); g.arc(W / 2 - y * esc, H * 0.8 - p * esc, 2.6, 0, 7); g.fill(); });
}
