// Vida de rua: grafites, letreiros e cartazes (uma folha de adesivos só, desenhada por código) e as peças que enchem o Pátio e o Pelô.
import * as THREE from 'three';
import { torno } from './forma.js';
import { lado, porta, bola } from './cenario.js';

// ---------- Folha de adesivos: nome -> [x, y, largura, altura] em pixels, numa folha de 2048 x 1024
const F = [2048, 1024], CEL = {}, FONTE = '"Arial Black", Impact, "Segoe UI Black", sans-serif';
const MARCAS = ['CAJU LINE', 'GAROUPA', 'PIPA LOG', 'JIBOIA', 'TUCANO', 'ONÇA', 'VESPA', 'CARCARÁ'];
const PLACAS = [['PORTÃO 1', '#e6b23f', '#26303a'], ['PORTÃO 2', '#e6b23f', '#26303a'], ['PORTÃO 3', '#e6b23f', '#26303a'], ['PORTÃO 4', '#e6b23f', '#26303a'], ['DEVAGAR', '#c8493a', '#fff6e2'], ['BAR DO ZÉ', '#2f6f63', '#ffe9b0'], ['PADARIA', '#8d4f2c', '#ffe9b0'], ['AÇAÍ', '#5b3a86', '#ffffff']];
const GRAFITES = [['ARENA', '#ff7a3d', '#ffd23f'], ['É NÓIS', '#2fb5a8', '#d8ff5e'], ['PIPA AVOA', '#8e5bd6', '#ff9ed2'], ['CORRE!', '#e8425a', '#ffc46b']];
const CARTAZES = [['FORRÓ', 'SÁBADO', '#f2c14e', '#a3262a'], ['FEIRA', 'DO CAJU', '#fbf0d9', '#d9622b'], ['TOTÓ', 'VALENDO', '#2f7f78', '#ffe9b0'], ['PASTEL', '+ CALDO', '#d8483a', '#fff1cf'], ['SAMBA', 'NA LAJE', '#33507d', '#ffd36b'], ['VENDO', 'GELADINHO', '#ffffff', '#2a6fb0']];
MARCAS.forEach((m, i) => { CEL['marca' + i] = [i * 256, 0, 256, 128]; });
PLACAS.forEach((m, i) => { CEL['placa' + i] = [i * 256, 128, 256, 96]; });
GRAFITES.forEach((m, i) => { CEL['grafite' + i] = [i * 512, 232, 512, 256]; });
CARTAZES.forEach((m, i) => { CEL['cartaz' + i] = [i * 170, 496, 160, 224]; });
const LOJAS = [['FARMÁCIA', '#c8323a', '#ffffff'], ['BANCA', '#26594b', '#ffd36b'], ['LANCHES', '#e0632c', '#fff1cf'], ['ESTACIONE', '#2f6fb5', '#ffffff'], ['METRÔ', '#2f6fb5', '#ffffff'], ['GALERIA', '#8d3a5a', '#ffe9b0'], ['TERMINAL SUL', '#1f2528', '#ffb347'], ['CENTRAL', '#1f2528', '#ffb347']];
LOJAS.forEach((m, i) => { CEL['loja' + i] = [i * 256, 860, 256, 72]; });
['morro', 'peixe'].forEach((m, i) => { CEL[m] = [1024 + i * 512, 496, 512, 352]; });

function letras(g, txt, cx, cy, max, alt, cor, borda = null, e = 0) {
  g.font = `900 ${alt}px ${FONTE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  if (borda) { g.strokeStyle = borda; g.lineWidth = e; g.strokeText(txt, cx, cy, max); } g.fillStyle = cor; g.fillText(txt, cx, cy, max);
}
function desenha(g) {
  const na = (k, fn) => { const [x, y, w, h] = CEL[k]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); fn(w, h); g.restore(); };
  const bolha = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); };
  MARCAS.forEach((m, i) => na('marca' + i, (w, h) => { letras(g, m, w / 2, 48, w - 20, 50, '#f6efe0'); g.fillStyle = '#f6efe0'; g.fillRect(14, 82, w - 28, 5); letras(g, `ALN ${4071 + i * 733} · ${22 + i}G1`, w / 2, 106, w - 40, 22, '#f6efe0'); }));
  PLACAS.forEach(([t, f, c], i) => na('placa' + i, (w, h) => { g.fillStyle = c; g.fillRect(4, 4, w - 8, h - 8); g.fillStyle = f; g.fillRect(10, 10, w - 20, h - 20); letras(g, t, w / 2, h / 2 + 2, w - 40, 46, c); }));
  LOJAS.forEach(([t, f, c], i) => na('loja' + i, (w, h) => { g.fillStyle = f; g.fillRect(2, 2, w - 4, h - 4); g.strokeStyle = c; g.lineWidth = 3; g.strokeRect(8, 8, w - 16, h - 16); letras(g, t, w / 2, h / 2 + 2, w - 36, 42, c); }));
  GRAFITES.forEach(([t, a, b], i) => na('grafite' + i, (w, h) => {
    for (let k = 0; k < 9; k++) bolha(50 + k * 52, 128 + Math.sin(k * 2.1 + i) * 44, 46 + (k * 7 % 5) * 5, k % 3 ? b : '#fbf4e4');   // nuvem de fundo
    // letra a letra, cada uma com a própria largura: ninguém sobe em cima da vizinha
    const m = al => { g.font = `900 ${al}px ${FONTE}`; return [...t].map(q => (q === ' ' ? al * 0.3 : g.measureText(q).width + al * 0.09)); };
    let al = 140, W = m(al), soma = W.reduce((p, q) => p + q, 0); al = Math.min(140, al * (w - 44) / soma); W = m(al); soma = W.reduce((p, q) => p + q, 0);
    for (const passo of [0, 1]) { let x = (w - soma) / 2; [...t].forEach((q, k) => { const y = h / 2 + Math.sin(k * 1.7 + i) * 7; x += W[k] / 2; g.save(); g.translate(x, y); g.rotate(Math.sin(k * 2.3 + i) * 0.07); x += W[k] / 2;
      if (!passo) letras(g, q, 4, 5, 400, al, '#1f2430', '#1f2430', al * 0.17); else { letras(g, q, 0, 0, 400, al, a); g.globalAlpha = 0.45; g.beginPath(); g.rect(-90, -al * 0.42, 180, al * 0.34); g.clip(); letras(g, q, 0, 0, 400, al, '#ffffff'); } g.restore(); }); }
    g.fillStyle = a; for (let k = 0; k < 5; k++) { const x = 70 + k * 92; g.fillRect(x, 186, 5, 22 + (k * 13 % 4) * 9); bolha(x + 2.5, 208 + (k * 13 % 4) * 9, 5, a); }   // tinta escorrida
  }));
  CARTAZES.forEach(([a, b, f, c], i) => na('cartaz' + i, (w, h) => {
    g.fillStyle = '#efe5cf'; g.fillRect(2, 2, w - 4, h - 4); g.fillStyle = f; g.fillRect(9, 9, w - 18, h - 18); letras(g, a, w / 2, 42, w - 34, 40, c); letras(g, b, w / 2, h - 32, w - 34, 26, c);
    g.save(); g.translate(w / 2, 118); for (let k = 0; k < 12; k++) { g.rotate(Math.PI / 6); g.fillStyle = c; g.globalAlpha = 0.85; g.beginPath(); g.moveTo(0, 14); g.lineTo(-9, 52); g.lineTo(9, 52); g.fill(); } g.restore(); bolha(w / 2, 118, 22, c); bolha(w / 2, 118, 13, f);
  }));
  na('morro', (w, h) => {
    const cs = ['#f7a94a', '#f58b51', '#ee6f5c', '#c95a74']; cs.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * 60, w, 62); }); bolha(350, 150, 62, '#ffe08a'); g.fillStyle = '#3f7f8f'; g.fillRect(0, 238, w, 114);
    for (const [x, r, c] of [[90, 130, '#2f6f63'], [250, 90, '#3f8f6f'], [470, 120, '#28594f']]) { g.fillStyle = c; g.beginPath(); g.ellipse(x, 262, r, r * 1.15, 0, Math.PI, 0); g.fill(); }
    ['#f2c14e', '#e76f51', '#5fa8d3', '#f4a3c0', '#fbf0d9'].forEach((c, i) => { for (let k = 0; k < 3; k++) { const x = 14 + i * 48 + k * 17, y = 246 - k * 32 - (i % 2) * 14; g.fillStyle = c; g.fillRect(x, y, 34, 28); g.fillStyle = '#26404a'; g.fillRect(x + 6, y + 8, 8, 10); g.fillRect(x + 20, y + 8, 8, 10); } });
    for (const [x, y, t, a, b] of [[200, 60, 30, '#8e5bd6', '#ffd23f'], [440, 60, 22, '#2fb5a8', '#fff6e2'], [90, 70, 20, '#e8425a', '#fff6e2']]) { g.fillStyle = a; g.beginPath(); g.moveTo(x, y - t); g.lineTo(x + t * 0.8, y); g.lineTo(x, y + t * 1.2); g.fill(); g.fillStyle = b; g.beginPath(); g.moveTo(x, y - t); g.lineTo(x - t * 0.8, y); g.lineTo(x, y + t * 1.2); g.fill(); }
    g.strokeStyle = '#bfe3df'; g.lineWidth = 5; for (let k = 0; k < 5; k++) { g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, 278 + k * 17 + Math.sin(x * 0.05 + k) * 4); g.stroke(); }
  });
  na('peixe', (w, h) => {
    g.fillStyle = '#1f6f86'; g.fillRect(0, 0, w, h); for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { g.strokeStyle = ['#2f8fa0', '#57b3b4', '#184f6b'][(i + j) % 3]; g.lineWidth = 7; g.beginPath(); g.arc(i * 64 + (j & 1) * 32, j * 44 + 30, 27, Math.PI, 0); g.stroke(); }
    g.fillStyle = '#f29a3f'; g.beginPath(); g.moveTo(392, 176); g.lineTo(488, 92); g.lineTo(462, 176); g.lineTo(488, 262); g.fill(); g.beginPath(); g.moveTo(180, 90); g.quadraticCurveTo(260, 20, 340, 104); g.fill();
    g.fillStyle = '#ffd36b'; g.beginPath(); g.ellipse(236, 178, 180, 98, 0, 0, 6.2832); g.fill(); g.strokeStyle = '#d8622f'; g.lineWidth = 9; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(150 + k * 52, 178, 62, -0.85, 0.85); g.stroke(); }
    bolha(112, 154, 25, '#fff6e2'); bolha(108, 154, 13, '#1f2430'); g.strokeStyle = '#8d3a24'; g.lineWidth = 8; g.beginPath(); g.arc(74, 196, 36, 0.1, 1.2); g.stroke(); bolha(30, 90, 12, '#cfeeea'); bolha(52, 54, 8, '#cfeeea'); bolha(24, 40, 6, '#cfeeea');
  });
}
let mat = null;
function folha() {
  if (mat) return mat;
  const c = document.createElement('canvas'); [c.width, c.height] = F; desenha(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (mat = new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.45, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
}
// cola um adesivo na parede: centro, normal [nx, nz], largura (a altura segue o desenho)
export function cola(M, cel, x, y, z, n, w) {
  const q = CEL[cel], h = w * q[3] / q[2], r = [n[1] * w / 2, -n[0] * w / 2], e = 0.02, A = (M.ades ||= { p: [], n: [], u: [] });
  const P = (i, j) => { A.p.push(x + r[0] * i + n[0] * e, y + j * h / 2, z + r[1] * i + n[1] * e); A.n.push(n[0], 0, n[1]); A.u.push((q[0] + (i + 1) / 2 * q[2]) / F[0], 1 - (q[1] + (1 - j) / 2 * q[3]) / F[1]); };
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) P(i, j);
}
export function malhaAdesivos(M) {
  if (!M.ades) return [];
  const g = new THREE.BufferGeometry(); for (const [k, a, d] of [['position', M.ades.p, 3], ['normal', M.ades.n, 3], ['uv', M.ades.u, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, d));
  g.computeBoundingSphere(); const m = new THREE.Mesh(g, folha()); m.receiveShadow = true; m.matrixAutoUpdate = false; return [m];
}
export const marcaDe = (x, z) => 'marca' + (Math.abs(Math.round(x * 3 + z * 7)) % MARCAS.length);

// ---------- Peças
const ACO = 0x5f7672, CLARO = 0xf3ead6;
const fio = (M, a, b, queda, cor = 0x3f4a4c) => { const n = 7, P = t => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t - (i === 1 ? Math.sin(t * Math.PI) * queda : 0)); for (let i = 0; i < n; i++) { const p = P(i / n), q = P((i + 1) / n); M.pano(p, q, [q[0], q[1] + 0.03, q[2]], [p[0], p[1] + 0.03, p[2]], cor); } };
const lampiao = (M, l, u, y) => { const q = l.pt(u, 0.34); l.b(u - 0.03, y + 0.1, u + 0.03, y + 0.16, 0, 0.36, ACO, 'liso', false); M.em(torno([[0, 0.12], [0.17, 0], [0.15, -0.02]], 8), q[0], y + 0.06, q[1], ACO, 'liso', false); M.em(torno([[0.12, 0.04], [0.09, -0.2], [0, -0.22]], 8), q[0], y, q[1], 0xffeab4, 'liso', false); };
const poeNaParede = (M, l, cel, u, y, w, e = 0) => { const q = l.pt(u, e); cola(M, cel, q[0], y, q[1], l.n, w); };
export const RUA = {
  adesivo: (M, d) => cola(M, d.cel, d.x, d.y, d.z, d.n, d.w),
  fios(M, d) { for (let k = 0; k < (d.n || 3); k++) fio(M, [d.a[0], d.a[1] - k * 0.16, d.a[2]], [d.b[0], d.b[1] - k * 0.13, d.b[2]], 0.5 + k * 0.17); if (d.tenis) { const m = [0, 1, 2].map(i => (d.a[i] + d.b[i]) / 2); for (const s of [-1, 1]) M.bloco(m[0] + s * 0.09 - 0.05, m[1] - 1.0 - s * 0.05, m[2] - 0.13, m[0] + s * 0.09 + 0.05, m[1] - 0.88 - s * 0.05, m[2] + 0.13, s > 0 ? 0xd8483a : 0xf3ead6, 'liso', 0.02, false); fio(M, [m[0], m[1] - 0.4, m[2]], [m[0] + 0.09, m[1] - 0.9, m[2]], 0, 0xf3ead6); } },
  // muro do porto por dentro: pilares, janelões, tubulação, portões de enrolar e grafites
  muroporto(M, d) {
    const { c, a, n, L, h, k } = d, l = lado(M, c, a, n), N = 8, p = L / N;
    l.b(-L / 2, 0, L / 2, 0.42, 0, 0.09, 0x4f5d60, 'liso', false); l.b(-L / 2, 0.42, L / 2, 0.52, 0, 0.1, 0xe6b23f, 'liso', false); l.b(-L / 2, h - 0.22, L / 2, h + 0.1, 0, 0.18, 0x4f5d60, 'liso', false);
    for (let i = 0; i <= N; i++) { const u = -L / 2 + i * p; l.b(u - 0.13, 0, u + 0.13, h, 0, 0.17, 0x5d6c6f, 'liso', false); l.b(u - 0.2, 0, u + 0.2, 0.62, 0, 0.21, 0xe6b23f, 'liso', false); }
    for (const [y, r] of [[h - 0.62, 0.05], [h - 0.78, 0.035]]) l.b(-L / 2, y - r, L / 2, y + r, 0.1, 0.1 + r * 2, y > h - 0.7 ? 0xc8694f : 0x9aa5a0, 'liso', false);
    for (let i = 0; i < N; i++) {
      const u = -L / 2 + (i + 0.5) * p, t = (i * 3 + k) % 4;
      if (t === 0) { l.b(u - 1.45, 0, u + 1.45, 3.05, 0, 0.11, 0x4f5d60, 'liso', false); l.b(u - 1.3, 0.02, u + 1.3, 2.9, 0.02, 0.13, [0x3f7f9a, 0xb5573f, 0x4f8f7a, 0xc79a45][(i + k) & 3], 'ripas', false); poeNaParede(M, l, 'placa' + (k * 2 + (i >> 2) & 3), u, 3.38, 1.3, 0.03); lampiao(M, l, u + 1.75, 3.05); }
      else if (t === 2) { l.b(u - 1.5, 2.45, u + 1.5, 3.65, 0, 0.09, 0x4f5d60, 'liso', false); for (let q = 0; q < 4; q++) l.b(u - 1.4 + q * 0.71, 2.54, u - 0.74 + q * 0.71, 3.56, 0.03, 0.12, q === (i + k) % 4 ? 0xb9d6d6 : 0x5a7884, 'liso', false); if ((i + k) % 3) for (let q = 0; q < 3; q++) poeNaParede(M, l, 'cartaz' + ((i + q * 2 + k) % 6), u - 0.95 + q * 0.95, 1.4 + (q & 1) * 0.08, 0.8); }
      else poeNaParede(M, l, 'grafite' + ((i >> 1) + k * 3 + (i & 1) * 2 & 3), u, 1.75, 3.7);
    }
  },
  // contêineres empilhados do lado de fora: o horizonte do porto
  pilha(M, d, r) {
    const cores = [0xd8553a, 0x4f8fd6, 0x2a9d8f, 0xe9b44c, 0x9b5de5, 0x7d8f95, 0xc97f5c], { c, a, n, L } = d;
    for (let t = -L / 2; t < L / 2 - 5; t += 6.3) { const andares = 1 + (r() * 2.6 | 0); for (let k = 0; k < andares; k++) { const m = t + 3 + (r() - 0.5) * 0.5, q0 = [c[0] + a[0] * (m - 3) - n[0] * 1.6, c[1] + a[1] * (m - 3) - n[1] * 1.6], q1 = [c[0] + a[0] * (m + 3) - n[0] * 4, c[1] + a[1] * (m + 3) - n[1] * 4], y = 2.6 + k * 2.62;
      M.bloco(q0[0], y, q0[1], q1[0], y + 2.58, q1[1], cores[r() * 7 | 0], 'ondulado', 0.05, false); if (k || y > 2.5) cola(M, 'marca' + (r() * 8 | 0), c[0] + a[0] * m - n[0] * 1.58, y + 1.7, c[1] + a[1] * m - n[1] * 1.58, n, 2.6); } }
  },
  // parede de dentro do Pátio: faixa pintada, mural de um lado e grafite do outro
  murinho(M, d) {
    const l = lado(M, d.c, d.a, d.n), w = d.w; l.b(-w / 2, 0, w / 2, 0.5, 0, 0.04, d.cor, 'liso', false); l.b(-w / 2, d.h - 0.14, w / 2, d.h + 0.05, 0, 0.08, 0x8d989c, 'liso', false);
    if (d.cel) poeNaParede(M, l, d.cel, d.u || 0, d.y || 1.85, d.l || 3.6);
    if (d.cartazes) for (let i = 0; i < d.cartazes; i++) poeNaParede(M, l, 'cartaz' + ((i * 2 + (d.cor & 7)) % 6), (i - (d.cartazes - 1) / 2) * 0.92, 1.55 + (i & 1) * 0.1, 0.78);
    for (const s of d.luz || []) lampiao(M, l, s, 2.75);
  },
  // empilhadeira parada: corpo, mastro, garfos e gaiola
  empilhadeira(M, d) {
    const { x, z, s } = d, am = 0xe9b44c, es = 0x3f4a4c, B = (x0, y0, z0, x1, y1, z1, c, est) => M.bloco(x + s * x0, y0, z + s * z0, x + s * x1, y1, z + s * z1, c, est, 0.04);
    B(-0.6, 0.25, -0.9, 0.6, 0.95, 0.85, am); B(-0.55, 0.95, 0.35, 0.55, 1.2, 0.85, es); B(-0.25, 0.95, -0.25, 0.25, 1.08, 0.25, es); B(-0.25, 1.05, 0.2, 0.25, 1.55, 0.3, es);
    for (const i of [-1, 1]) { B(i * 0.5 - 0.04, 0.9, 0.7, i * 0.5 + 0.04, 2.05, 0.78, es); B(i * 0.5 - 0.04, 0.9, -0.6, i * 0.5 + 0.04, 2.05, -0.52, es); B(i * 0.3 - 0.05, 0.08, -1.02, i * 0.3 + 0.05, 2.1, -0.92, 0x8b9a9c); B(i * 0.25 - 0.06, 0.1, -1.2, i * 0.25 + 0.06, 0.16, -0.95, es);
      for (const k of [-0.55, 0.5]) { const g = torno([[0, 0.1], [0.24, 0.1], [0.28, 0.06], [0.28, -0.08], [0, -0.08]], 14); g.rotateZ(-i * Math.PI / 2); M.em(g, x + s * i * 0.56, 0.28, z + s * k, 0x2f3638, 'liso', false); } }
    B(-0.56, 2.03, -0.62, 0.56, 2.1, 0.8, es);
  },
  // sacas de café sobre palete
  sacas(M, d) {
    M.bloco(d.x - d.w / 2, 0, d.z - d.d / 2, d.x + d.w / 2, 0.16, d.z + d.d / 2, 0xb98a5a, 'ripas');
    for (let k = 0; k < 4; k++) for (const i of [-1, 1]) { const g = bola(0.5, 2); g.scale(d.w * 0.95, 0.27, d.d * 0.52); M.em(g, d.x, 0.28 + k * 0.245, d.z + i * d.d * 0.245, (k + (i > 0)) & 1 ? 0xd9c190 : 0xcdb27c, 'liso', true, (k & 1 ? 0.05 : -0.05) * i); }
  },
  // empena de sobrado: barrado de azulejo, lampião e cartaz
  empena(M, d) {
    const l = lado(M, d.c, d.a, d.n), w = d.w; l.b(-w / 2, 0, w / 2, 0.42, 0, 0.05, 0xcdbf9f, 'liso', false); l.b(-w / 2 + 0.02, 0.42, w / 2 - 0.02, 1.0, 0, 0.035, 0xdfe6df, 'azulejo', false);
    if (d.cel) poeNaParede(M, l, d.cel, d.u || 0, d.y || 1.95, d.l || 0.8); if (d.luz !== undefined) lampiao(M, l, d.luz, 2.55);
    if (d.porta !== undefined) porta(l, d.porta, 0x5f8f8a);
  },
  // primavera florida caindo do alto do muro
  primavera(M, d, r) {
    const l = lado(M, d.c, d.a, d.n), cor = d.cor || [0xd9447a, 0xe86a9a, 0xc73a72];
    for (let i = 0, n = Math.round(d.w * 11); i < n; i++) { const u = (r() - 0.5) * d.w, f = 1 - Math.abs(u) / d.w * 1.5, y = d.h + 0.15 - r() * r() * (d.queda || 1.6) * f, q = l.pt(u, 0.04 + r() * 0.14), g = bola(0.1 + r() * 0.11, 1); g.scale(1, 0.75, 1); M.em(g, q[0], y, q[1], i % 4 ? cor[i % 3] : 0x6f9a50, 'liso', false, r() * 6); }
  },
};
