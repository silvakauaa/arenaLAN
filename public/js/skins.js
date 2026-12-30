// Estampas geradas por código (uniformes e armas) e o material pintado que as usa.
// A malha diz a "zona" de cada peça: a zona 0 recebe a estampa, as outras uma cor lisa da paleta.
import * as THREE from 'three';
import RUIDO, { RUIDOS } from './ruido.js';

const TAM = 512;
const css = c => '#' + (c >>> 0).toString(16).padStart(6, '0');
// sorteio com semente: a mesma skin sai igual em todos os computadores
export function sorteio(txt) {
  let s = 2166136261; for (const ch of txt) s = Math.imul(s ^ ch.charCodeAt(0), 16777619);
  return () => { s = Math.imul(s ^ (s >>> 15), 2246822519); s = Math.imul(s ^ (s >>> 13), 3266489917); return ((s ^= s >>> 16) >>> 0) / 4294967296; };
}
// desenha repetindo nas bordas, para a textura fechar sem emenda
function emVolta(g, fn) { for (const dx of [-TAM, 0, TAM]) for (const dy of [-TAM, 0, TAM]) { g.save(); g.translate(dx, dy); fn(); g.restore(); } }

const DESENHO = {
  solido() {},
  faixas(g, c) {
    for (let i = -2; i < 3; i++) {
      const faixa = (d, w, cor) => { const x = i * TAM / 2 + d; g.strokeStyle = css(cor); g.lineWidth = w; g.beginPath(); g.moveTo(x - 20, TAM + 20); g.lineTo(x + TAM + 20, -20); g.stroke(); };
      faixa(0, 62, c[1]); faixa(52, 14, c[2] ?? c[1]);
    }
  },
  retalhos(g, c, r) {   // camuflagem de recortes angulosos
    for (let k = 0; k < 26; k++) {
      const raro = k % 5 === 4, x = r() * TAM, y = r() * TAM, R = (40 + r() * 70) * (raro ? 0.4 : 1), n = 5 + (r() * 3 | 0), a0 = r() * 6.28;
      const pts = Array.from({ length: n }, (_, i) => { const a = a0 + i / n * 6.28, q = R * (0.55 + r() * 0.6); return [x + Math.cos(a) * q * 1.4, y + Math.sin(a) * q * 0.8]; });
      g.fillStyle = css(c[raro ? 2 : k % 2 ? 1 : 0] ?? c[1]);
      emVolta(g, () => { g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.closePath(); g.fill(); });
    }
  },
  ondas(g, c) {
    const n = 4, h = TAM / n, per = Math.PI * 4 / TAM;
    const onda = (y, esp, cor, f) => {
      g.fillStyle = css(cor); g.beginPath();
      for (let x = 0; x <= TAM; x += 8) g.lineTo(x, y + Math.sin(x * per + f) * 26);
      for (let x = TAM; x >= 0; x -= 8) g.lineTo(x, y + esp * (0.7 + 0.3 * Math.sin(x * per / 2 + f)) + Math.sin(x * per + f + 0.4) * 26);
      g.fill();
    };
    for (let k = -1; k <= n; k++) { onda(k * h, h * 0.42, c[1], (k & 1) * 1.2); if (c[2] != null) onda(k * h + h * 0.62, h * 0.12, c[2], (k & 1) * 1.2); }
  },
  hexagonos(g, c) {
    const cols = 6, lin = 6, w = TAM / cols, h = TAM / lin, R = w / Math.sqrt(3);   // levemente achatado para fechar a emenda
    for (let j = -1; j <= lin; j++) for (let i = -1; i <= cols; i++) {
      const x = (i + (j & 1 ? 0.5 : 0) + 0.25) * w, y = (j + 0.5) * h;
      const s = Math.abs(Math.sin((((i + cols) % cols) * 7 + ((j + lin) % lin) * 13) * 12.9) * 43758) % 1;
      const hex = (k, cor) => { g.fillStyle = css(cor); g.beginPath(); for (let a = 0; a < 6; a++) g.lineTo(x + Math.sin(a * Math.PI / 3) * R * k, y + Math.cos(a * Math.PI / 3) * h * 0.667 * k); g.closePath(); g.fill(); };
      hex(1.03, c[1]); hex(0.85, s > 0.84 ? c[1] : s > 0.64 ? c[2] : c[0]);
    }
  },
  respingos(g, c, r) {
    for (let k = 0; k < 16; k++) {
      const x = r() * TAM, y = r() * TAM, R = 18 + r() * 34, n = 9, f = r() * 6.28;
      const gotas = Array.from({ length: 7 }, () => [r() * 6.28, R * (1.25 + r() * 0.9), 3 + r() * 8]);
      const raio = Array.from({ length: n }, () => 0.75 + r() * 0.5);
      emVolta(g, () => {
        g.fillStyle = css(c[1 + k % (c.length - 1)]); g.beginPath();
        for (let i = 0; i < 48; i++) { const j = i / 48 * n, u = j % 1, k0 = raio[j | 0], k1 = raio[((j | 0) + 1) % n], q = R * (k0 + (k1 - k0) * u * u * (3 - 2 * u)), a = i / 48 * 6.283 + f; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
        g.fill();
        for (const [a, d, s] of gotas) { g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, s, 0, 7); g.fill(); }
      });
    }
  },
  pixels(g, c, r) {
    const n = 16, s = TAM / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const v = Math.sin(i / n * 12.566 + Math.sin(j / n * 6.283) * 2) + Math.sin(j / n * 12.566 + 1) + (r() - 0.5) * 1.5;
      if (v > 1.05) { g.fillStyle = css(c[1]); g.fillRect(i * s, j * s, s + 1, s + 1); }
      else if (v < -1.25) { g.fillStyle = css(c[2]); g.fillRect(i * s, j * s, s + 1, s + 1); }
      else if (r() < 0.05) { g.fillStyle = css(c[2]); g.fillRect(i * s + s / 4, j * s + s / 4, s / 2, s / 2); }
    }
  },
  chamas(g, c) {
    const lingua = (n, alt, base, cor, f) => {
      const w = TAM / n; g.fillStyle = css(cor);
      for (let i = -1; i <= n; i++) {
        const x = (i + f) * w, a = alt * (0.7 + 0.3 * Math.abs(Math.sin((i + n) % n * 2.3 + f)));
        g.beginPath(); g.moveTo(x, base);
        g.bezierCurveTo(x + w * 0.05, base - a * 0.45, x + w * 0.62, base - a * 0.4, x + w * 0.42, base - a);
        g.bezierCurveTo(x + w * 0.95, base - a * 0.62, x + w * 1.05, base - a * 0.3, x + w, base);
        g.closePath(); g.fill();
      }
    };
    for (const base of [TAM * 1.5, TAM, TAM / 2]) { g.fillStyle = css(c[0]); g.fillRect(0, base - TAM / 2, TAM, TAM / 2); lingua(4, 215, base, c[1], 0.1); lingua(5, 120, base, c[2], 0.3); }
  },
  circuito(g, c, r) {
    const n = 16, s = TAM / n; g.lineJoin = g.lineCap = 'round';
    for (let k = 0; k < 30; k++) {
      let x = (r() * n | 0) * s, y = (r() * n | 0) * s, d = r() * 4 | 0;
      const pts = [[x, y]];
      for (let i = 0; i < 4; i++) { const L = (1 + (r() * 4 | 0)) * s; x += [L, 0, -L, 0][d]; y += [0, L, 0, -L][d]; pts.push([x, y]); d = (d + (r() < 0.5 ? 1 : 3)) % 4; }
      const ouro = k % 4 === 0;
      emVolta(g, () => {
        g.strokeStyle = css(ouro ? c[2] : c[1]); g.lineWidth = ouro ? 5 : 8; g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.stroke();
        for (const p of [pts[0], pts.at(-1)]) { g.fillStyle = css(c[2]); g.beginPath(); g.arc(p[0], p[1], 12, 0, 7); g.fill(); g.fillStyle = css(c[0]); g.beginPath(); g.arc(p[0], p[1], 5, 0, 7); g.fill(); }
      });
    }
  },
  azulejo(g, c) {
    const n = 4, s = TAM / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      g.save(); g.translate((i + 0.5) * s, (j + 0.5) * s);
      for (let q = 0; q < 4; q++) {
        g.rotate(Math.PI / 2);
        g.fillStyle = css(c[1]); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 0.26, s * 0.02, s * 0.3, s * 0.3); g.quadraticCurveTo(s * 0.02, s * 0.26, 0, 0); g.fill();
        g.fillStyle = css(c[2]); g.beginPath(); g.ellipse(s * 0.3, 0, s * 0.1, s * 0.045, 0, 0, 7); g.fill();
        g.fillStyle = css(c[1]); g.beginPath(); g.arc(s / 2, s / 2, s * 0.15, 0, 7); g.fill();
        g.fillStyle = css(c[0]); g.beginPath(); g.arc(s / 2, s / 2, s * 0.09, 0, 7); g.fill();
      }
      g.fillStyle = css(c[0]); g.beginPath(); g.arc(0, 0, s * 0.06, 0, 7); g.fill();
      g.strokeStyle = css(c[2]); g.lineWidth = 2.5; g.strokeRect(-s / 2, -s / 2, s, s);
      g.restore();
    }
  },
  raios(g, c, r) {
    g.lineJoin = 'miter'; g.miterLimit = 3;
    for (let k = 0; k < 5; k++) {
      const x0 = (k + 0.5) / 5 * TAM + (r() - 0.5) * 40, pts = [[x0, -10]], ramo = [];
      let x = x0;
      for (let y = 34; y < TAM - 30; y += 34 + r() * 22) { x += (x0 - x) * 0.3 + (r() - 0.5) * 80; pts.push([x, y]); if (r() < 0.35) ramo.push([[x, y], [x + (r() - 0.5) * 80, y + 34], [x + (r() - 0.5) * 120, y + 62]]); }
      pts.push([x0, TAM + 10]);
      emVolta(g, () => {
        const traco = (p, w, cor) => { g.strokeStyle = css(cor); g.lineWidth = w; g.beginPath(); p.forEach(q => g.lineTo(...q)); g.stroke(); };
        traco(pts, k % 2 ? 10 : 16, c[1]); for (const b of ramo) traco(b, 6, c[1]);
        traco(pts, k % 2 ? 3 : 6, c[2]);
      });
    }
  },
};
// estampas das skins raras
const mistura = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString(THREE.SRGBColorSpace);
const rgba = (c, a) => `rgba(${c >> 16 & 255},${c >> 8 & 255},${c & 255},${a})`;
function malhaSolta(r, n, solta) {   // grade sacudida que fecha nas bordas
  const s = TAM / n, d = Array.from({ length: n * n }, () => [(r() - 0.5) * solta * s, (r() - 0.5) * solta * s]);
  return (i, j) => { const q = d[((j % n + n) % n) * n + ((i % n + n) % n)]; return [i * s + q[0], j * s + q[1]]; };
}
Object.assign(DESENHO, {
  galaxia(g, c, r) {
    for (let k = 0; k < 15; k++) {
      const x = r() * TAM, y = r() * TAM, R = 70 + r() * 110, cor = k % 5 === 4 ? c[2] : c[1], a = k % 5 === 4 ? 0.3 : 0.5;
      emVolta(g, () => { const h = g.createRadialGradient(x, y, 0, x, y, R); h.addColorStop(0, rgba(cor, a)); h.addColorStop(0.5, rgba(cor, a * 0.4)); h.addColorStop(1, rgba(cor, 0)); g.fillStyle = h; g.fillRect(x - R, y - R, R * 2, R * 2); });
    }
    for (let k = 0; k < 130; k++) {
      const x = r() * TAM, y = r() * TAM, s = k % 12 === 0 ? 13 + r() * 9 : 1.4 + r() * 2.6; g.fillStyle = k % 3 ? '#ffffff' : css(c[2]);
      emVolta(g, () => { g.beginPath(); if (s < 6) g.arc(x, y, s, 0, 7); else for (let i = 0; i < 8; i++) { const q = i % 2 ? s * 0.16 : s, a = i * Math.PI / 4; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); });
    }
  },
  lava(g, c, r) {   // placas de pedra com fogo nas rachaduras
    g.fillStyle = css(c[1]); g.fillRect(0, 0, TAM, TAM);
    for (let k = 0; k < 12; k++) { const x = r() * TAM, y = r() * TAM, R = 50 + r() * 70; emVolta(g, () => { const h = g.createRadialGradient(x, y, 0, x, y, R); h.addColorStop(0, rgba(c[2], 1)); h.addColorStop(1, rgba(c[2], 0)); g.fillStyle = h; g.fillRect(x - R, y - R, R * 2, R * 2); }); }
    const n = 6, P = malhaSolta(r, n, 0.75);
    for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) {
      const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], m = [0, 1].map(e => (q[0][e] + q[1][e] + q[2][e] + q[3][e]) / 4), h = 0.8 + 0.1 * (((i + n) % n * 3 + (j + n) % n) % 2);
      const pl = (k, cor) => { g.fillStyle = cor; g.strokeStyle = cor; g.lineWidth = 8; g.lineJoin = 'round'; g.beginPath(); q.forEach(p => g.lineTo(m[0] + (p[0] - m[0]) * k, m[1] + (p[1] - m[1]) * k)); g.closePath(); g.fill(); g.stroke(); };
      pl(h, css(c[0])); pl(h * 0.6, mistura(c[0], 0x6b5a58, 0.28));
    }
  },
  escamas(g, c) {
    const n = 8, w = TAM / n, h = TAM / 12;
    for (let j = -1; j <= 13; j++) for (let i = -1; i <= n; i++) {
      const x = (i + (j & 1 ? 0.5 : 0) + 0.5) * w, y = (13 - j - 1) * h - h * 0.4, k = Math.abs(Math.sin(((i + n) % n) * 5.1 + (((j + 12) % 12) * 3.7)));
      const d = g.createLinearGradient(0, y, 0, y + w * 0.75); d.addColorStop(0, mistura(c[0], 0x000000, 0.35)); d.addColorStop(0.55, css(c[0])); d.addColorStop(1, mistura(c[0], c[1], 0.55 + k * 0.45));
      g.beginPath(); g.moveTo(x - w * 0.52, y); g.quadraticCurveTo(x - w * 0.5, y + w * 0.55, x, y + w * 0.78); g.quadraticCurveTo(x + w * 0.5, y + w * 0.55, x + w * 0.52, y); g.closePath();
      g.fillStyle = k > 0.93 ? css(c[2]) : d; g.fill(); g.strokeStyle = mistura(c[1], c[2], 0.25); g.lineWidth = 2.5; g.stroke();
    }
  },
  holografico(g, c, r) {
    const n = 6, P = malhaSolta(r, n, 0.5), faixa = (x, y) => { const t = ((x + y) / TAM % 1 + 1) % 1 * 3, i = t | 0; return mistura(c[i % 3], c[(i + 1) % 3], t - i); };
    for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) for (const tr of [[[0, 0], [1, 0], [0, 1]], [[1, 0], [1, 1], [0, 1]]]) {
      const q = tr.map(([a, b]) => P(i + a, j + b)); g.fillStyle = g.strokeStyle = faixa((i + tr[0][0] * 0.6) / n * TAM, j / n * TAM); g.lineWidth = 1; g.beginPath(); q.forEach(p => g.lineTo(...p)); g.closePath(); g.fill(); g.stroke();
    }
  },
  neon(g, c, r) {
    g.lineJoin = g.lineCap = 'round';
    const tubo = (cor, pts, fecha) => emVolta(g, () => { for (const [w, a] of [[26, 0.13], [16, 0.25], [7, 1]]) { g.strokeStyle = a === 1 ? css(cor) : rgba(cor, a); g.lineWidth = w; g.beginPath(); pts.forEach(p => g.lineTo(...p)); if (fecha) g.closePath(); g.stroke(); } g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2; g.stroke(); });
    for (let k = 0; k < 9; k++) {
      const x = (k % 3 + 0.5) / 3 * TAM + (r() - 0.5) * 50, y = ((k / 3 | 0) + 0.5) / 3 * TAM + (r() - 0.5) * 50, cor = c[1 + k % 2], s = 34 + r() * 24, f = r() * 6.28, tp = k % 4;
      if (tp === 0) tubo(cor, Array.from({ length: 28 }, (_, i) => [x + Math.cos(i / 28 * 6.283) * s, y + Math.sin(i / 28 * 6.283) * s]), true);
      else if (tp === 1) tubo(cor, [0, 1, 2].map(i => [x + Math.cos(f + i * 2.094) * s * 1.1, y + Math.sin(f + i * 2.094) * s * 1.1]), true);
      else if (tp === 2) tubo(cor, Array.from({ length: 6 }, (_, i) => [x + (i - 2.5) * s * 0.52, y + (i % 2 ? 1 : -1) * s * 0.4]));
      else for (const e of [-1, 0, 1]) tubo(cor, [[x - s, y + e * 24 + 16], [x + s, y + e * 24 - 16]]);
    }
  },
  cristal(g, c, r) {
    const n = 5, P = malhaSolta(r, n, 0.85);
    for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) [[[0, 0], [1, 0], [0, 1]], [[1, 0], [1, 1], [0, 1]]].forEach((tr, l) => {
      const k = Math.abs(Math.sin(((i + n) % n) * 12.9 + ((j + n) % n) * 7.2 + l * 4.1)) ** 1.4, q = tr.map(([a, b]) => P(i + a, j + b)), m = [0, 1].map(e => (q[0][e] + q[1][e] + q[2][e]) / 3);
      for (let e = 0; e < 3; e++) { g.fillStyle = k > 0.92 ? css(c[2]) : mistura(new THREE.Color(c[0]).multiplyScalar(0.7 + e * 0.14), c[1], Math.min(1, k * 0.75 + e * 0.12)); g.beginPath(); g.moveTo(...m); g.lineTo(...q[e]); g.lineTo(...q[(e + 1) % 3]); g.fill(); }
      g.strokeStyle = rgba(c[2], 0.75); g.lineWidth = 2.2; g.beginPath(); q.forEach(p => g.lineTo(...p)); g.closePath(); g.stroke();
    });
  },
});
// amostras paradas das estampas movidas por ruído (no jogo quem desenha é a placa de vídeo, em matPintado)
function pinta(g, fn) {
  const n = 256, im = g.createImageData(n, n), c = document.createElement('canvas'); c.width = c.height = n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const q = fn(x / n, y / n), i = (y * n + x) * 4; im.data[i] = q[0]; im.data[i + 1] = q[1]; im.data[i + 2] = q[2]; im.data[i + 3] = 255; }
  c.getContext('2d').putImageData(im, 0, 0); g.drawImage(c, 0, 0, TAM, TAM);
}
const rgb = c => [c >> 16 & 255, c >> 8 & 255, c & 255], junta = (a, b, k) => { k = Math.max(0, Math.min(1, k)); return a.map((v, i) => v + (b[i] - v) * k); };
const ondula = (x, y, s = 0) => { const t = 6.2832; return (Math.sin(x * t * 2 + Math.sin(y * t * 3 + s) * 1.3) + Math.sin(y * t * 2 + Math.sin(x * t * 2 + s * 2) * 1.7) + Math.sin((x + y) * t * 3 + s)) / 3; };
Object.assign(DESENHO, {
  plasma(g, c) { const [a, b, d] = c.map(rgb); pinta(g, (x, y) => { const n = ondula(x, y); return junta(junta(a, b, n * 0.7 + 0.35), d, Math.pow(1 - Math.abs(n), 9)); }); },
  aurora(g, c) { const [a, b, d] = c.map(rgb); pinta(g, (x, y) => { const k = Math.pow(0.5 + 0.5 * Math.sin(y * 25.13 + ondula(x, y, 2) * 4), 2.5); return junta(junta(a, b, k), d, Math.pow(k, 5) * 0.7); }); },
  ouroliquido(g, c) { const [a, b, d] = c.map(rgb); pinta(g, (x, y) => { const n = ondula(x + ondula(x, y, 1) * 0.08, y, 3); return junta(junta(a, b, n + 0.5), d, Math.pow(0.5 + 0.5 * Math.sin(n * 9), 6)); }); },
  glitch(g, c, r) { g.fillStyle = css(c[0]); g.fillRect(0, 0, TAM, TAM); for (let k = 0; k < 46; k++) { g.fillStyle = css(c[1 + k % 2]); g.globalAlpha = 0.35 + r() * 0.65; g.fillRect(r() * TAM - 60, Math.floor(r() * 32) * 16, 40 + r() * 190, 5 + r() * 12); } g.globalAlpha = 1; },
});
// temas brasileiros: pele de onça, calçadão, cordel, xadrez junino, grafite, chapas rebitadas, listras e fibra de carbono
Object.assign(DESENHO, {
  onca(g, c, r) {
    for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) {
      const x = (i + (j & 1) * 0.5 + (r() - 0.5) * 0.35) * TAM / 7, y = (j + (r() - 0.5) * 0.35) * TAM / 7, R = 19 + r() * 9, f = r() * 6.28, n = 4 + (r() * 2 | 0), miolo = r() < 0.4;
      emVolta(g, () => {
        g.fillStyle = css(c[2]); g.beginPath(); g.ellipse(x, y, R * 0.85, R * 0.75, f, 0, 7); g.fill(); g.strokeStyle = g.fillStyle = css(c[1]); g.lineWidth = 11; g.lineCap = 'round';
        for (let k = 0; k < n; k++) { g.beginPath(); g.ellipse(x, y, R, R * 0.88, f, k / n * 6.283, (k + 0.6) / n * 6.283); g.stroke(); }
        if (miolo) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
      });
    }
  },
  calcadao(g, c) {
    const n = 4, h = TAM / n;
    for (let k = -1; k <= n; k++) {
      g.fillStyle = css(c[1]); g.beginPath(); const y = k * h, on = x => Math.sin(x / TAM * Math.PI * 4) * h * 0.42;
      for (let x = 0; x <= TAM; x += 8) g.lineTo(x, y + on(x)); for (let x = TAM; x >= 0; x -= 8) g.lineTo(x, y + h * 0.5 + on(x)); g.fill();
    }
    g.globalAlpha = 0.16; g.strokeStyle = css(c[2]); g.lineWidth = 2; for (let i = 0; i < 32; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16, TAM); g.moveTo(0, i * 16); g.lineTo(TAM, i * 16); g.stroke(); } g.globalAlpha = 1;
  },
  cordel(g, c) {   // xilogravura: sol, mandacaru e barras riscadas
    g.fillStyle = g.strokeStyle = css(c[1]); g.lineCap = 'round';
    const sol = (x, y, R) => { g.fillStyle = css(c[2]); g.beginPath(); g.arc(x, y, R * 0.52, 0, 7); g.fill(); g.fillStyle = css(c[1]); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, q = 0.13; g.beginPath(); g.moveTo(x + Math.cos(a - q) * R * 0.66, y + Math.sin(a - q) * R * 0.66); g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); g.lineTo(x + Math.cos(a + q) * R * 0.66, y + Math.sin(a + q) * R * 0.66); g.fill(); } };
    const cacto = (x, y, s) => { g.lineWidth = 22 * s; for (const l of [[[0, 0], [0, -120]], [[0, -40], [-38, -48], [-38, -92]], [[0, -58], [36, -64], [36, -104]]]) { g.beginPath(); l.forEach(p => g.lineTo(x + p[0] * s, y + p[1] * s)); g.stroke(); } };
    sol(128, 104, 74); cacto(384, 196, 1.15); sol(384, 360, 74); cacto(128, 452, 1.15);
    for (const y of [228, 484]) for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(i * 32, y); g.lineTo(i * 32 + 16, y - 14); g.lineTo(i * 32 + 32, y); g.lineTo(i * 32 + 16, y + 14); g.fill(); }
  },
  xadrez(g, c) {
    const n = 4, s = TAM / n;
    for (let i = 0; i < n; i++) { g.globalAlpha = 0.55; g.fillStyle = css(c[1]); g.fillRect(i * s, 0, s / 2, TAM); g.fillRect(0, i * s, TAM, s / 2); g.globalAlpha = 0.9; g.fillStyle = css(c[2]); g.fillRect(i * s + s * 0.72, 0, 7, TAM); g.fillRect(0, i * s + s * 0.72, TAM, 7); }
    g.globalAlpha = 1;
  },
  grafite(g, c, r) {
    for (let k = 0; k < 11; k++) {
      const x = r() * TAM, y = r() * TAM, cor = css(c[1 + k % 2]), L = 26 + r() * 26, pts = Array.from({ length: 4 }, () => [(r() - 0.5) * 260, (r() - 0.5) * 200]), pingos = Array.from({ length: 3 }, () => [(r() - 0.5) * 120, 30 + r() * 70]);
      emVolta(g, () => {
        g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x + pts[0][0], y + pts[0][1]); g.bezierCurveTo(x + pts[1][0], y + pts[1][1], x + pts[2][0], y + pts[2][1], x + pts[3][0], y + pts[3][1]);
        g.strokeStyle = css(c[0]); g.lineWidth = L + 14; g.stroke(); g.strokeStyle = cor; g.lineWidth = L; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 5; g.stroke();
        g.strokeStyle = cor; g.lineWidth = 6; for (const [dx, dy] of pingos) { g.beginPath(); g.moveTo(x + dx * 0.4, y); g.lineTo(x + dx * 0.4, y + dy); g.stroke(); }
      });
    }
  },
  chapas(g, c, r) {
    const n = 4, s = TAM / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = r(), x = i * s, y = j * s; if (k > 0.5) { g.globalAlpha = k > 0.86 ? 1 : 0.3; g.fillStyle = css(k > 0.86 ? c[2] : c[1]); g.fillRect(x, y, s, s); g.globalAlpha = 1; }
      g.strokeStyle = css(c[1]); g.lineWidth = 7; g.strokeRect(x, y, s, s); g.fillStyle = css(c[1]); for (const [a, b] of [[18, 18], [s - 18, 18], [18, s - 18], [s - 18, s - 18]]) { g.beginPath(); g.arc(x + a, y + b, 6, 0, 7); g.fill(); }
    }
  },
  listras(g, c, r) {
    for (let k = 0; k < 22; k++) {
      const y = k / 22 * TAM, x = r() * TAM, w = 120 + r() * 150, e = 9 + r() * 9, o = (r() - 0.5) * 40, cor = css(c[k % 6 === 5 ? 2 : 1]);
      emVolta(g, () => { g.fillStyle = cor; g.beginPath(); g.moveTo(x - w / 2, y); g.quadraticCurveTo(x, y + o - e * 2, x + w / 2, y + o * 0.4); g.quadraticCurveTo(x, y + o + e * 2, x - w / 2, y); g.fill(); });
    }
  },
  carbono(g, c) {
    const s = 16; for (let j = 0; j < TAM / s; j++) for (let i = 0; i < TAM / s; i++) { const k = (i + j) % 4; if (k < 2) { g.fillStyle = css(c[1]); g.globalAlpha = k ? 0.9 : 0.5; g.fillRect(i * s, j * s, s, s); } }
    g.globalAlpha = 1; g.fillStyle = css(c[2]); g.fillRect(0, 232, TAM, 16); g.fillRect(0, 256, TAM, 5);
  },
});
// coleções: grega marajoara (espiral em degrau) e pedra rachada com o fogo por dentro
Object.assign(DESENHO, {
  marajoara(g, c) {
    const n = 4, s = TAM / n, L = s * 0.1;
    g.lineCap = 'square'; g.lineJoin = 'miter';
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      g.save(); g.translate(i * s + s / 2, j * s + s / 2); g.rotate(((i + j) % 4) * Math.PI / 2);
      g.strokeStyle = css(c[1]); g.lineWidth = L; g.beginPath();   // espiral quadrada: cada volta fecha um degrau para dentro
      const p = [[-0.42, 0.42], [-0.42, -0.42], [0.42, -0.42], [0.42, 0.26], [-0.26, 0.26], [-0.26, -0.26], [0.26, -0.26], [0.26, 0.1], [-0.1, 0.1], [-0.1, -0.08]];
      p.forEach(([x, y], k) => (k ? g.lineTo(x * s, y * s) : g.moveTo(x * s, y * s))); g.stroke();
      g.fillStyle = css(c[2]); g.beginPath(); g.moveTo(0.36 * s, 0.36 * s); g.lineTo(0.48 * s, 0.48 * s); g.lineTo(0.36 * s, 0.6 * s); g.lineTo(0.24 * s, 0.48 * s); g.fill();
      g.restore();
    }
    g.fillStyle = css(c[1]); for (const y of [0, TAM / 2]) for (let x = 0; x < TAM; x += s / 4) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + s / 8, y + s / 10); g.lineTo(x + s / 4, y); g.fill(); }
  },
  rachado(g, c, r) {
    const [a, b, d] = c.map(rgb), P = Array.from({ length: 18 }, () => [r(), r()]);
    pinta(g, (x, y) => {
      let d1 = 9, d2 = 9;
      for (const [px, py] of P) for (const ox of [-1, 0, 1]) for (const oy of [-1, 0, 1]) { const q = Math.hypot(px + ox - x, py + oy - y); if (q < d1) { d2 = d1; d1 = q; } else if (q < d2) d2 = q; }
      const e = d2 - d1, k = Math.max(0, 1 - e / 0.035), base = junta(a, [a[0] * 1.5 + 8, a[1] * 1.5 + 8, a[2] * 1.6 + 10], d1 * 2.2);
      return junta(junta(base, b, Math.pow(k, 1.6)), d, Math.pow(k, 6));
    });
  },
});
// aços tratados: a arma é pintada no shader (anima 13 a 16); aqui sai a amostra que aparece no menu, sem emenda
{
  const P = 6.28318, on = (x, y, a, b, f) => Math.sin(P * (a * x + b * y) + f), ruido = (x, y) => { const u = x + 0.09 * on(x, y, 1, 2, 1), v = y + 0.09 * on(x, y, 2, -1, 4); return 0.5 * on(u, v, 1, 1, 0) + 0.4 * on(u, v, 2, -1, 2) + 0.3 * on(u, v, -1, 3, 5) + 0.18 * on(u, v, 4, 2, 1); };
  Object.assign(DESENHO, {
    damasco(g, c) { const [a, b, d] = c.map(rgb); pinta(g, (x, y) => { const l = 0.5 + 0.5 * Math.sin(ruido(x, y) * 17); return junta(junta(a, b, (l - 0.22) / 0.5), d, (l - 0.9) * 6); }); },
    temperado(g, c) { const [a, b, d] = c.map(rgb); pinta(g, (x, y) => { const n = ruido(x, y); return junta(junta(junta(a, a.map(v => v * 1.6 + 15), n), d, 1 - Math.abs(n + 0.25) * 7), b, (-0.3 - n) * 6); }); },
    degrade(g, c) { const [a, b, d] = c.map(rgb); pinta(g, x => { const k = 0.5 - 0.5 * Math.cos(P * x); return k < 0.5 ? junta(a, b, k * 2) : junta(b, d, k * 2 - 1); }); },
    turvo(g, c) { const [a, b, d] = c.map(rgb); pinta(g, (x, y) => { const n = ruido(x, y), m = ruido(y, x); return junta(junta(a, b, (n + 0.3) * 0.9), d, 1 - Math.abs(n - 0.35 * m) * 9); }); },
  });
}
const cache = new Map();
export function estampa(def) {
  const cols = def.cols?.length ? def.cols : [def.main ?? def.color ?? 0xffffff];
  const k = def.pat + cols.join();
  if (cache.has(k)) return cache.get(k);
  const cv = document.createElement('canvas'); cv.width = cv.height = cols.length < 2 ? 4 : TAM;
  const g = cv.getContext('2d');
  g.fillStyle = css(cols[0]); g.fillRect(0, 0, TAM, TAM);
  if (cols.length > 1) (DESENHO[def.pat] || DESENHO.solido)(g, cols, sorteio(k));
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  cache.set(k, t);
  return t;
}

// ---------- Material pintado
export const TEMPO = { value: 0 };
const V4 = (c, e = 0) => { const k = new THREE.Color(c); return new THREE.Vector4(k.r, k.g, k.b, e); };
const ANIMA = { chamas: 1, raios: 2, circuito: 3, neon: 3, lava: 4, rachado: 4, marajoara: 3, galaxia: 5, holografico: 6, escamas: 7, cristal: 8, plasma: 9, aurora: 10, ouroliquido: 11, glitch: 12, damasco: 13, temperado: 14, degrade: 15, turvo: 16 };
// def: estampa da zona 0 ({ pat, cols, brilho, metal, anim }); paleta: [[cor, aspereza, metal, emissivo], ...] das zonas 1 em diante
// vfx (só armas e facas): 0 nada | 1 aro de energia e faixa de luz correndo | 2 mais forte | 3 e faíscas no metal.
// Pinturas de coleção trazem o nível; as outras épicas/lendárias animadas ganham 1 ou 2. Tudo no mesmo programa de shader.
export const vfxDe = def => def.vfx ?? (def.anim ? (def.rar === 'lendaria' ? 2 : def.rar === 'epica' ? 1 : 0) : 0);
export function matPintado(def, paleta, { aro = 0, aroForca = 0, aspereza = 0.55, ruido = 24, vfx = false, trama = 0, gasto = 0 } = {}) {   // ruido: repetições por metro das estampas movidas por ruído
  const m = new THREE.MeshStandardMaterial({ map: estampa(def), roughness: aspereza });
  const metal = +def.metal || 0;
  const pal = [V4(0xffffff)], ma = [new THREE.Vector2(metal ? 0.26 : aspereza, metal ? 0.85 : 0.02)];
  for (const [c, r = 0.6, mt = 0, e = 0] of paleta) { pal.push(V4(c, e)); ma.push(new THREE.Vector2(r, mt)); }
  while (pal.length < 10) { pal.push(V4(0xff00ff)); ma.push(new THREE.Vector2(0.6, 0)); }
  const u = m.userData.u = {
    pal: { value: pal }, ma: { value: ma }, tempo: TEMPO, brilho: { value: def.brilho || 0 }, anima: { value: def.anim || def.pat === 'cristal' ? ANIMA[def.pat] || 3 : 0 },
    base: { value: new THREE.Color(def.cols?.[0] ?? def.color ?? def.main ?? 0xffffff) },
    ruidoE: { value: ruido }, cB: { value: new THREE.Color(def.cols?.[1] ?? 0xffffff) }, cC: { value: new THREE.Color(def.cols?.[2] ?? 0xffffff) },
    aro: { value: new THREE.Color(aro) }, aroForca: { value: aroForca }, clarao: { value: 0 },
    trama: { value: trama }, gasto: { value: gasto }, vfx: { value: vfx ? vfxDe(def) : 0 }, cFx: { value: new THREE.Color(def.tiro ?? def.cols?.[1] ?? 0xffffff) },
  };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, RUIDOS);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float zona; varying float vZona; varying vec3 vMolde;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvZona = zona; vMolde = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vZona; uniform vec4 pal[10]; uniform vec2 ma[10]; uniform float tempo, brilho, anima, aroForca, clarao, vfx, trama, gasto; uniform vec3 base, aro, cB, cC, cFx; uniform float ruidoE; varying vec3 vMolde;
      ${RUIDO}
      vec3 luzPropria = vec3(0.0); float quinaG = 0.0, poroG = 0.0, acoG = 0.0;
      float longeT() { return smoothstep(6.0, 18.0, length(vViewPosition)); }   // cor do time: discreta de perto, para a skin aparecer, e cheia de longe`)
      .replace('#include <map_fragment>', `
      int zi = int(vZona + 0.5); vec4 pz = pal[zi];
      vec2 uvE = vMapUv;
      if (anima > 0.5 && anima < 1.5) { uvE.y -= tempo * 0.22; uvE.x += sin(vMapUv.y * 9.0 + tempo * 2.0) * 0.025; }
      vec3 nV = normalize(vNormal), oV = normalize(vViewPosition);
      vec3 tE = texture2D(map, uvE).rgb;
      if (zi == 0) {
        if (anima > 4.5 && anima < 5.5) { vec3 f = texture2D(map, vMapUv * 0.55 + vec2(tempo * 0.012, tempo * 0.02)).rgb; tE = max(tE, f * (0.55 + 0.35 * sin(tempo * 2.3 + vMapUv.x * 17.0))); }
        else if (anima > 5.5 && anima < 6.5) { float h = dot(nV, oV) * 1.6 + vMapUv.x * 0.35 + vMapUv.y * 0.25 + tempo * 0.09; tE = mix(tE, tE * 0.45 + 0.55 * (0.5 + 0.5 * cos(6.2832 * (h + vec3(0.0, 0.33, 0.67)))), 0.6); }
        else if (anima > 6.5 && anima < 7.5) tE *= 0.85 + 0.9 * pow(max(0.0, 0.5 + 0.5 * sin(vMapUv.y * 2.6 + nV.x * 3.0 - tempo * 1.7)), 6.0);
        else if (anima > 7.5 && anima < 8.5) tE *= 0.8 + 0.9 * pow(max(0.0, 0.5 + 0.5 * sin(dot(nV, oV) * 9.0 + floor(vMapUv.x * 5.0) * 2.1 + floor(vMapUv.y * 5.0) * 3.7)), 4.0);
        if (anima > 8.5) {   // estampas vivas: ruído no molde do corpo, sem emenda entre as peças
          vec3 q = vMolde * ruidoE; float bri = 0.0;
          if (anima < 9.5) {
            float n = snoise(q * 0.55 + vec3(0.0, -tempo * 0.45, tempo * 0.12)); n += 0.5 * snoise(q * 1.2 + vec3(tempo * 0.1, -tempo * 0.8, 0.0));
            float veia = pow(1.0 - min(1.0, abs(n)), 7.0);
            tE = mix(mix(base, cB, smoothstep(-0.1, 1.2, n)), cC, veia); bri = veia * 1.1 + smoothstep(0.3, 1.2, n) * 0.35;
          } else if (anima < 10.5) {
            float n = snoise(vec3(q.x * 0.5, q.y * 0.22, q.z * 0.5 + tempo * 0.16)), k = pow(max(0.0, 0.5 + 0.5 * sin(q.y * 1.5 + n * 4.2 - tempo * 0.9)), 2.5);
            tE = mix(mix(base, cB, k), cC, pow(k, 5.0) * (0.45 + 0.35 * sin(tempo + q.x))); bri = k * 0.85;
          } else if (anima < 11.5) {
            float n = snoise(q * 0.4 + vec3(0.0, tempo * 0.12, 0.0)); n = snoise(q * 0.45 + n * 0.9 + vec3(tempo * 0.07, 0.0, 0.0));
            float f = pow(max(0.0, 0.5 + 0.5 * sin(n * 8.0 + tempo * 0.6)), 8.0);
            tE = mix(mix(base, cB, n * 0.5 + 0.5), cC, f); bri = f * 1.6;
          } else if (anima > 12.5) {   // aços tratados: parados, só o metal responde à luz
            float v = pow(1.0 - saturate(dot(nV, oV)), 2.0);
            if (anima < 13.5) {   // damasco: camadas dobradas na forja, em curvas de nível
              float n = snoise(q * vec3(0.5, 0.36, 0.36)) + 0.45 * snoise(q * 1.05 + 4.0), l = 0.5 + 0.5 * sin(n * 21.0 + q.y * 1.4);
              tE = mix(base, cB, smoothstep(0.22, 0.72, l)); tE = mix(tE, cC, smoothstep(0.9, 1.0, l) * 0.65);
            } else if (anima < 14.5) {   // têmpera: manchas de azul, ouro e roxo, como aço que esfriou de repente
              float n = snoise(q * 0.42) + 0.5 * snoise(q * 0.95 + 7.0) + 0.22 * snoise(q * 2.4), g = snoise(q * 0.3 + 21.0);
              tE = mix(base, base * 1.9 + 0.06, smoothstep(0.1, 0.7, n)); tE = mix(tE, cC, smoothstep(0.12, 0.0, abs(n + 0.18)) * 0.9); tE = mix(tE, cB, smoothstep(-0.2, -0.42, n)); tE = mix(tE, vec3(0.75, 0.8, 0.86), smoothstep(0.55, 0.8, g) * 0.55);
            } else if (anima < 15.5) {   // degradê anodizado ao longo da peça
              float k = 0.5 + 0.5 * sin(q.z * 0.3 + q.y * 0.4 + 0.25 * snoise(q * 0.25));
              tE = k < 0.5 ? mix(base, cB, smoothstep(0.0, 0.5, k)) : mix(cB, cC, smoothstep(0.5, 1.0, k)); tE *= 0.94 + 0.1 * snoise(vec3(q.x * 3.0, q.y * 3.0, q.z * 0.4));
            } else {   // turvo: tinta que se mistura dentro do vidro
              float a = snoise(q * 0.32), b = snoise(q * 0.4 + a * 1.5 + 3.0), n = snoise(q * 0.5 + vec3(b, a, b) * 1.3);
              tE = mix(base, cB, smoothstep(-0.15, 0.75, n)); float f = smoothstep(0.17, 0.0, abs(n - 0.32 * b)); tE = mix(tE, cC, f * 0.75); bri = f * 0.8 + 0.15;
            }
            tE = mix(tE, tE.brg * 0.6 + cC * 0.5, v * 0.35);   // a cor muda no ângulo rasante
          } else {
            float pulo = floor(tempo * 7.0), lin = floor(q.y * 5.0), s1 = step(0.15, snoise(vec3(floor(q.x * 1.6 + snoise(vec3(lin, pulo, 0.0)) * 2.0), lin, pulo * 0.35)));
            float s2 = step(0.45, snoise(vec3(lin * 1.7, floor(q.z * 1.5), pulo * 0.5 + 9.0)));
            tE = mix(base, cB, s1 * 0.85); tE = mix(tE, cC, s2); tE *= 0.82 + 0.18 * step(0.5, fract(q.y * 5.0 - tempo * 0.6)); bri = s1 * 0.4 + s2 * 0.9;
          }
          diffuseColor.rgb = tE; luzPropria = tE * bri * brilho;
        } else diffuseColor.rgb = tE;
        if (brilho > 0.0 && anima < 8.5) {
          float k = smoothstep(0.05, 0.3, distance(tE, base)), pulso = 1.0;
          if (anima > 3.5 && anima < 4.5) pulso = 0.6 + 0.4 * sin(tempo * 1.8 + vMapUv.x * 3.0 + sin(vMapUv.y * 4.0 + tempo));
          else if (anima > 2.5 && anima < 3.5) pulso = 0.45 + 0.75 * pow(max(0.0, 0.5 + 0.5 * sin((vMapUv.x + vMapUv.y) * 5.0 - tempo * 3.5)), 3.0);
          else if (anima > 1.5 && anima < 2.5) pulso = 0.55 + 0.9 * step(0.82, fract(sin(floor(tempo * 9.0) + floor(vMapUv.x * 6.0) * 7.3) * 437.5));
          luzPropria = tE * k * brilho * pulso * 1.15;
        }
      } else {
        if (aroForca > 0.0 && zi == 3) pz = mix(vec4(pal[6].rgb * 0.75 + pz.rgb * 0.25, 0.0), pz, longeT());
        diffuseColor.rgb = pz.rgb; luzPropria = pz.rgb * pz.a;
      }
      float sombraZ = saturate((vZona - float(zi)) / 0.45);   // sombra gravada na malha (fração da zona)
      if (trama > 0.5 && zi > 6 && zi < 9) {   // pele e unhas: manchas de sangue por baixo, poros e um calor na contraluz
        vec3 qP = vMolde * 1000.0; float pP = saturate(1.5 - length(fwidth(qP)) * 1.2), corada = 0.5 + 0.5 * snoise(vMolde * 70.0);
        if (zi == 7) { diffuseColor.rgb *= mix(vec3(1.0), vec3(1.03, 0.92, 0.89), corada * 0.7); diffuseColor.rgb *= 1.0 + 0.07 * snoise(qP * vec3(0.9, 0.9, 0.55)) * pP; }
        float cp = pow(1.0 - saturate(dot(nV, oV)), 3.0); luzPropria += pz.rgb * vec3(0.45, 0.2, 0.13) * cp * 0.25;
      } else if (trama > 0.5) {   // tecido e couro das mangas e luvas, com o desenho sumindo de longe
        vec3 qT = vMolde * 1000.0; float perto = saturate(1.6 - length(fwidth(qT)) * 1.1), fio = 0.0;
        if (zi == 4 || zi == 3) fio = snoise(qT * 0.42) * 0.55 + snoise(qT * 1.1) * 0.35; else fio = sin((qT.y + qT.x) * 3.1 + qT.z * 3.1) * sin((qT.y + qT.x) * 3.1 - qT.z * 3.1) * 0.8;
        diffuseColor.rgb *= 1.0 + 0.2 * fio * perto; diffuseColor.rgb *= 1.0 + 0.1 * snoise(vMolde * 60.0);
      }
      if (trama > 0.5 && zi == 5) {   // tela do painel de pulso: radar girando e linhas de dados
        vec2 t = vec2(vMolde.x - 0.0151, vMolde.z - 0.108) * 1000.0; float r = length(t), g = 0.0, ang = atan(t.y, t.x);
        g += smoothstep(0.8, 0.2, abs(r - 13.0)) + 0.5 * smoothstep(0.7, 0.2, abs(r - 7.0)); g += step(r, 13.0) * (0.12 + 0.75 * pow(fract(ang / 6.2832 - tempo * 0.35), 5.0));
        g += step(16.0, t.y) * step(0.5, fract(t.y * 0.38)) * step(fract(sin(floor(t.y * 0.38) * 17.3 + floor(tempo * 1.5)) * 43.7) * 26.0 - 13.0, -t.x) * 0.7;
        diffuseColor.rgb = vec3(0.01, 0.025, 0.035); luzPropria = pz.rgb * g * 0.85;
      }
      if (gasto > 0.5 && zi != 5 && zi != 7) {   // armas: quina polida pelo uso, borracha quadriculada e grão fino; tudo some de longe
        vec3 qG = vMolde * 1000.0; float passoG = length(fwidth(qG)), pertoG = saturate(1.5 - passoG * 1.3);
        float curvaG = length(fwidth(normalize(vNormal))) / max(passoG * 0.001, 1e-6);
        poroG = snoise(qG * 0.9) * pertoG; float mancha = snoise(vMolde * 34.0) * 0.5 + 0.5;
        quinaG = smoothstep(90.0, 330.0, curvaG) * (0.35 + 0.65 * mancha) * saturate(2.2 - passoG);
        if (zi == 4) { float q = max(sin((qG.y + qG.z) * 2.1), sin((qG.y - qG.z) * 2.1)); diffuseColor.rgb *= 1.0 + 0.3 * q * pertoG; quinaG *= 0.25; }
        diffuseColor.rgb *= 1.0 + 0.05 * poroG + 0.07 * (mancha - 0.5);
        // mapa de metal: onde a mão e o coldre gastam a tinta (quinas e riscos finos) aparece o aço
        if (zi == 0 || ma[zi].y > 0.3) { float ri = smoothstep(0.74, 0.86, snoise(vec3(qG.y * 5.0 + qG.x * 3.0, qG.z * 0.55, qG.x * 4.0)) * 0.5 + 0.5) * smoothstep(0.55, 0.8, mancha) * pertoG; acoG = clamp(smoothstep(0.42, 0.85, quinaG) + ri * 0.55, 0.0, 1.0); }
        diffuseColor.rgb = mix(mix(diffuseColor.rgb, diffuseColor.rgb * 1.7 + 0.035, quinaG * 0.6), vec3(0.60, 0.61, 0.64), acoG * 0.6);
      }
      diffuseColor.rgb *= trama > 0.5 && zi == 7 ? mix(vec3(1.0), vec3(0.66, 0.46, 0.40), smoothstep(0.25, 1.0, sombraZ) * 0.32) : vec3(1.0 - 0.72 * sombraZ);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(ma[zi].x - quinaG * 0.18 + poroG * 0.07, 0.06, 1.0); if (trama > 0.5) roughnessFactor = clamp(roughnessFactor + 0.12 * snoise(vMolde * 420.0), 0.08, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(ma[zi].y, 0.96, acoG * 0.85); roughnessFactor = mix(roughnessFactor, 0.30, acoG * 0.7);')
      .replace('#include <opaque_fragment>', `
      outgoingLight += luzPropria;
      if (vfx > 0.5 && zi == 0) {
        float fr = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.6);
        float pul = 0.7 + 0.3 * sin(tempo * 3.1);
        vec3 fxL = cFx * fr * (0.4 + 0.4 * vfx) * pul;   // aro de energia contornando a peça
        float onda = fract(vMolde.z * 1.5 + vMolde.y * 0.6 - tempo * (0.3 + 0.12 * vfx));
        float faixa = exp(-pow((onda - 0.5) * 16.0, 2.0)) + 0.5 * exp(-pow((fract(onda + 0.5) - 0.5) * 40.0, 2.0));
        float desenho = 0.35 + 0.65 * smoothstep(0.04, 0.3, distance(tE, base));
        fxL += mix(cFx, cC, 0.35) * faixa * desenho * (0.8 + 0.7 * vfx);   // faixa de luz correndo pelo corpo
        if (vfx > 2.5) { float cint = snoise(vMolde * 38.0 + vec3(0.0, tempo * 1.7, tempo * 0.6)); fxL += cC * pow(max(0.0, cint), 10.0) * 6.0; }   // faíscas no metal
        outgoingLight += fxL;
      }
      if (aroForca > 0.0) { float fr = 1.0 - saturate(dot(normal, normalize(vViewPosition))); outgoingLight = mix(outgoingLight, aro * 1.15, saturate(pow(fr, 3.0) * aroForca * mix(0.07, 0.9, longeT()))); }
      outgoingLight = mix(outgoingLight, vec3(1.3, 1.25, 1.17), clarao);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'pintado';
  return m;
}
// Aura das lendárias: uma casca fina em volta do corpo, com o desenho de cada estilo. Respeita a profundidade (não aparece através de parede).
// estilos: chama (sobe em labaredas) | raio (faíscas elétricas que piscam) | gosma (escorre para baixo) | aneis (faixas de luz subindo)
//          galaxia (poeira de estrelas que cintila) | fumaca (névoa densa que gira) | cristal (facetas que brilham com o olhar)
// grossura e escala: o corpo usa 4,5 cm e ruído em metros; as luvas da 1ª pessoa usam uma casca de milímetros e ruído mais fino.
export const ESTILOS_AURA = ['chama', 'raio', 'gosma', 'aneis', 'galaxia', 'fumaca', 'cristal'];
const auras = new Map();
export function matAura([dentro, fora], estilo = 'chama', grossura = 0.045, escala = 1) {
  const k = dentro + '|' + fora + '|' + estilo + '|' + grossura; if (auras.has(k)) return auras.get(k);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending,
    uniforms: { ...RUIDOS, tempo: TEMPO, dentro: { value: new THREE.Color(dentro) }, fora: { value: new THREE.Color(fora) }, grossura: { value: grossura }, escala: { value: escala },
      estilo: { value: Math.max(0, ESTILOS_AURA.indexOf(estilo)) } },
    vertexShader: `attribute vec3 suave; uniform float grossura, escala; varying vec3 vN, vV, vM;
      #include <common>
      #include <skinning_pars_vertex>
      void main(){
        #include <skinbase_vertex>
        vec3 transformed = position + suave * grossura; vec3 objectNormal = suave;
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        vec4 mv = modelViewMatrix * vec4(transformed, 1.0); vM = position * escala; vN = normalize(normalMatrix * objectNormal); vV = normalize(-mv.xyz + vec3(0.0, 0.0, 1e-4)); gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float tempo, estilo; uniform vec3 dentro, fora; varying vec3 vN, vV, vM;
      ${RUIDO}
      void main(){
        float d = max(0.0, dot(normalize(vN), normalize(vV)));
        float borda = smoothstep(0.02, 0.32, d) * (1.0 - smoothstep(0.32, 0.85, d));
        int e = int(estilo + 0.5); float a = 0.0, quente = 0.0;
        if (e == 1) {          // raio: linhas finas onde o ruído cruza zero, sorteadas a cada instante
          float q = floor(tempo * 14.0);
          float n = snoise(vec3(vM.x * 6.0 + q * 1.7, vM.y * 6.0, vM.z * 6.0 - q));
          float linha = 1.0 - smoothstep(0.0, 0.09, abs(n));
          float pisca = step(0.35, fract(sin(q * 12.9898) * 43758.55));
          a = borda * linha * (0.35 + pisca) + borda * 0.12; quente = linha;
        } else if (e == 2) {   // gosma: bolhas grossas que escorrem devagar
          float n = snoise(vec3(vM.x * 4.0, vM.y * 2.2 + tempo * 0.7, vM.z * 4.0)) * 0.7 + snoise(vec3(vM.x * 9.0, vM.y * 5.0 + tempo * 1.3, vM.z * 9.0)) * 0.3;
          a = smoothstep(0.0, 0.45, d) * (1.0 - smoothstep(0.55, 0.95, d)) * smoothstep(0.05, 0.4, n); quente = smoothstep(0.3, 0.7, n);
        } else if (e == 3) {   // anéis: faixas horizontais subindo pelo corpo
          float f = fract(vM.y * 2.4 - tempo * 0.55 + snoise(vec3(vM.xz * 2.0, tempo * 0.2)) * 0.08);
          float faixa = smoothstep(0.0, 0.08, f) * (1.0 - smoothstep(0.12, 0.3, f));
          a = borda * (faixa * 1.2 + 0.1); quente = faixa;
        } else if (e == 4) {   // galáxia: névoa fraca e pontos que cintilam
          float neb = snoise(vec3(vM * 3.0 + vec3(0.0, tempo * 0.15, 0.0))) * 0.5 + 0.5;
          vec3 c = floor(vM * 26.0); float h = fract(sin(dot(c, vec3(12.9898, 78.233, 37.719))) * 43758.55);
          float est = step(0.93, h) * (0.5 + 0.5 * sin(tempo * (3.0 + h * 6.0) + h * 40.0));
          a = borda * (neb * 0.35 + est * 1.6); quente = est;
        } else if (e == 5) {   // fumaça: névoa grossa que gira em volta do corpo
          float ang = atan(vM.z, vM.x);
          float n = snoise(vec3(cos(ang + tempo * 0.4) * 2.0, vM.y * 2.5 - tempo * 0.35, sin(ang + tempo * 0.4) * 2.0)) * 0.6 + snoise(vec3(vM * 6.0 + tempo * 0.2)) * 0.4;
          a = smoothstep(0.0, 0.5, d) * (1.0 - smoothstep(0.5, 1.0, d)) * smoothstep(-0.3, 0.6, n) * 0.75; quente = smoothstep(0.4, 0.9, n) * 0.5;
        } else if (e == 6) {   // cristal: células que acendem conforme o ângulo de quem olha
          vec3 c = floor(vM * 9.0); float h = fract(sin(dot(c, vec3(7.1, 113.3, 41.7))) * 9831.7);
          float brilho = pow(max(0.0, 0.5 + 0.5 * sin(h * 30.0 + d * 12.0 + tempo * 1.2)), 6.0);
          a = borda * (brilho * 1.4 + 0.12); quente = brilho;
        } else {               // chama
          float n = snoise(vec3(vM.x * 5.0, vM.y * 3.2 - tempo * 1.5, vM.z * 5.0)) * 0.65 + snoise(vec3(vM.x * 11.0, vM.y * 7.0 - tempo * 2.6, vM.z * 11.0)) * 0.35;
          a = borda * smoothstep(-0.25, 0.75, n); quente = smoothstep(0.35, 0.9, a);
        }
        a = clamp(a, 0.0, 1.0);
        if (a < 0.01) discard;
        gl_FragColor = vec4(mix(fora, dentro, clamp(quente, 0.0, 1.0)) * a * 0.95, a);
        #include <colorspace_fragment>
      }`,
  });
  auras.set(k, m); return m;
}
// Contorno por casco invertido: largura quase constante na tela; respeita a profundidade (não atravessa paredes).
const contornos = new Map();
export function matContorno(cor) {
  if (contornos.has(cor)) return contornos.get(cor);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, fog: false, toneMapped: false, uniforms: { cor: { value: new THREE.Color(cor) } },
    vertexShader: `attribute vec3 suave;
      #include <common>
      #include <skinning_pars_vertex>
      void main(){
        #include <skinbase_vertex>
        vec3 transformed = position; vec3 objectNormal = suave;
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
        mv.xyz += normalize(normalMatrix * objectNormal) * clamp(-mv.z * mix(0.0010, 0.0019, smoothstep(6.0, 18.0, -mv.z)), 0.002, 0.07);
        gl_Position = projectionMatrix * mv;
        vec4 atras = projectionMatrix * vec4(mv.xy, mv.z - 0.07, 1.0); gl_Position.z = atras.z / atras.w * gl_Position.w;   // só a silhueta: dentro do corpo a casca fica atrás das dobras
      }`,
    fragmentShader: `uniform vec3 cor; void main(){ gl_FragColor = vec4(cor, 1.0);
      #include <colorspace_fragment>
    }`,
  });
  contornos.set(cor, m);
  return m;
}
