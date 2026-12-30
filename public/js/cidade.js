// Peças do mapa Centro: prédios altos com lojas embaixo, ônibus, carros, semáforos, metrô, banca, estacionamento, obra e grua.
// Tudo é desenho; a colisão de cada peça está em shared/map.js.
import * as THREE from 'three';
import { torno, caixa, esfera } from './forma.js';
import { lado, porta, toldo, bola } from './cenario.js';
import { cola } from './rua.js';

const CLARO = 0xfaf2df, VIDRO = 0x3f6478, VIDRO2 = 0x5b8a9c, FER = 0x55656a, ESC = 0x2f383c;
const tom = (c, k) => new THREE.Color(c).multiplyScalar(k), clareia = (c, k) => new THREE.Color(c).lerp(new THREE.Color(0xffffff), k);
const LOJAS = ['loja0', 'loja1', 'loja2', 'loja3', 'loja4', 'loja5', 'loja6', 'loja7', 'placa5', 'placa6', 'placa7'];
const PORTAS = [0x3f7f9a, 0xb5573f, 0x4f8f7a, 0xc79a45, 0x6d5a86, 0x8d989c];
const naParede = (M, l, cel, u, y, w, e = 0.02) => { const q = l.pt(u, e); cola(M, cel, q[0], y, q[1], l.n, w); };

// térreo comercial: vitrines, portas de enrolar, letreiros e toldos
function terreo(M, l, w, r) {
  const n = Math.max(1, Math.round(w / 4)), p = w / n; l.b(-w / 2, 3.25, w / 2, 3.6, 0, 0.22, CLARO, 'liso', false); l.b(-w / 2, 0, w / 2, 0.35, 0, 0.07, 0x6d6a66, 'liso', false);
  for (let i = 0; i <= n; i++) { const u = -w / 2 + i * p, a = Math.max(-w / 2, u - 0.2), b = Math.min(w / 2, u + 0.2); l.b(a, 0, b, 3.25, 0, 0.13, 0xb7ac9b, 'pedra', false); }
  for (let i = 0; i < n; i++) {
    const u = -w / 2 + (i + 0.5) * p, L = p / 2 - 0.34, t = r();
    if (t < 0.36) { l.b(u - L, 0.02, u + L, 2.5, 0, 0.06, PORTAS[r() * 6 | 0], 'ripas', false); l.b(u - L, 2.5, u + L, 2.62, 0, 0.12, ESC, 'liso', false); if (r() < 0.4) naParede(M, l, 'grafite' + (r() * 4 | 0), u, 1.3, Math.min(2.7, L * 1.9), 0.07); }
    else { l.b(u - L, 0.45, u + L, 2.5, 0, 0.05, ESC, 'liso', false); const k = u + L - 0.55; l.b(u - L + 0.07, 0.52, k - 0.5, 2.43, 0.02, 0.075, VIDRO, 'liso', false); l.b(k - 0.42, 0.03, k + 0.46, 2.4, 0.01, 0.08, VIDRO2, 'liso', false); l.b(k + 0.3, 1.0, k + 0.34, 1.5, 0.05, 0.14, CLARO, 'liso', false); }
    if (r() < 0.8) naParede(M, l, LOJAS[r() * LOJAS.length | 0], u, 2.93, Math.min(2.0, p * 0.62), 0.03);
    if (t > 0.62) toldo(l, u, L * 2, 2.42, 1.0, r() * 4 | 0);
  }
}
// um lado do prédio, do piso y0 até h. tipo 0: faixas de vidro; 1: janelas com moldura; 2: pele de vidro com montantes
function corpo(M, l, w, y0, h, c, tipo, r, ar = true) {
  const pe = 3.1, n = Math.max(1, Math.floor((h - y0 - 0.7) / pe));
  if (tipo === 0) for (let i = 0; i < n; i++) { const y = y0 + 0.75 + i * pe; l.b(-w / 2 + 0.5, y, w / 2 - 0.5, y + 1.55, 0, 0.05, i % 3 ? VIDRO : VIDRO2, 'liso', false); l.b(-w / 2 + 0.3, y - 0.22, w / 2 - 0.3, y - 0.04, 0, 0.28, clareia(c, 0.35), 'liso', false); const k = Math.round(w / 2.4); for (let j = 1; j < k; j++) { const u = -w / 2 + j * w / k; l.b(u - 0.07, y, u + 0.07, y + 1.55, 0.02, 0.12, clareia(c, 0.2), 'liso', false); } }
  else if (tipo === 1) { const k = Math.max(1, Math.floor(w / 2.6)), p = w / k; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) {
    const u = -w / 2 + (j + 0.5) * p, y = y0 + 0.75 + i * pe; l.b(u - 0.68, y - 0.1, u + 0.68, y + 1.75, 0, 0.06, CLARO, 'liso', false); l.b(u - 0.56, y, u + 0.56, y + 1.65, 0.02, 0.08, (i * 7 + j * 3) % 5 ? VIDRO : 0xd9c08a, 'liso', false); l.b(u - 0.03, y, u + 0.03, y + 1.65, 0.02, 0.11, CLARO, 'liso', false);
    if (r() < 0.3) { l.b(u - 0.85, y - 0.24, u + 0.85, y - 0.12, 0, 0.7, clareia(c, 0.3), 'liso', false); l.b(u - 0.85, y - 0.12, u + 0.85, y + 0.62, 0.62, 0.68, FER, 'grade', false); } else l.b(u - 0.78, y - 0.2, u + 0.78, y - 0.1, 0, 0.16, CLARO, 'liso', false);
    if (ar && r() < 0.22) { l.b(u - 0.42, y - 0.75, u + 0.42, y - 0.28, 0.02, 0.42, 0xe9e6dc, 'liso', false); l.b(u - 0.3, y - 0.68, u + 0.1, y - 0.36, 0.4, 0.44, 0x8b9a9c, 'grade', false); } } }
  else { l.b(-w / 2 + 0.35, y0 + 0.4, w / 2 - 0.35, h - 0.5, 0, 0.05, VIDRO, 'liso', false); const k = Math.max(2, Math.round(w / 1.9)); for (let j = 0; j <= k; j++) { const u = -w / 2 + 0.35 + j * (w - 0.7) / k; l.b(u - 0.05, y0 + 0.4, u + 0.05, h - 0.5, 0.02, 0.13, 0xd7dedc, 'liso', false); }
    for (let i = 0; i <= n; i++) l.b(-w / 2 + 0.35, y0 + 0.4 + i * pe, w / 2 - 0.35, y0 + 0.52 + i * pe, 0.02, 0.11, 0xd7dedc, 'liso', false); for (let i = 0; i < n * k * 0.22; i++) { const a = r() * k | 0, b = r() * n | 0, U = -w / 2 + 0.35 + a * (w - 0.7) / k; l.b(U + 0.06, y0 + 0.54 + b * pe, U + (w - 0.7) / k - 0.06, y0 + 0.36 + (b + 1) * pe, 0.03, 0.065, r() < 0.3 ? 0xe0c88f : VIDRO2, 'liso', false); } }
  l.b(-w / 2 - 0.02, h - 0.35, w / 2 + 0.02, h + 0.02, 0, 0.25, clareia(c, 0.4), 'liso', false);
}
function topo(M, x0, z0, x1, z1, h, c, r) {   // platibanda, casa de máquinas, caixa d'água e antena
  const e = 0.28; for (const [a, b, d, f] of [[x0, z0, x1, z0 + e], [x0, z1 - e, x1, z1], [x0, z0 + e, x0 + e, z1 - e], [x1 - e, z0 + e, x1, z1 - e]]) M.bloco(a, h, b, d, h + 0.8, f, clareia(c, 0.2), 'liso', 0.03, false);
  const cx = x0 + (x1 - x0) * (0.35 + r() * 0.3), cz = z0 + (z1 - z0) * (0.35 + r() * 0.3); M.bloco(cx - 1.6, h, cz - 1.4, cx + 1.6, h + 2.4, cz + 1.4, tom(c, 0.88), 'reboco', 0.05, false);
  const t = torno([[0, 1.9], [0.85, 1.7], [1.0, 1.55], [1.0, 0], [0, 0]], 12); M.em(t, cx, h + 2.4, cz, 0x7fb0c4, 'liso', false); M.bloco(cx + 1.2, h + 2.4, cz - 0.04, cx + 1.28, h + 6.4, cz + 0.04, FER, 'liso', 0.01, false); for (const y of [4.4, 5.2, 6]) M.bloco(cx + 0.7, h + y, cz - 0.02, cx + 1.78, h + y + 0.05, cz + 0.02, FER, 'liso', 0.01, false);
}
const EIXO = d => ({ l: [[d.x1, (d.z0 + d.z1) / 2], [0, 1], [1, 0], d.z1 - d.z0], o: [[d.x0, (d.z0 + d.z1) / 2], [0, 1], [-1, 0], d.z1 - d.z0], n: [[(d.x0 + d.x1) / 2, d.z0], [1, 0], [0, -1], d.x1 - d.x0], s: [[(d.x0 + d.x1) / 2, d.z1], [1, 0], [0, 1], d.x1 - d.x0] });
const GIRA = { l: 'o', o: 'l', n: 's', s: 'n' };
const roda = (M, x, y, z, R, larg, emZ) => { for (const [a, e, c] of [[R, larg, 0x33363a], [R * 0.55, larg + 0.02, 0xc9cdc8]]) { const g = torno([[0, e], [a - 0.03, e], [a, e - 0.03], [a, -e + 0.03], [a - 0.03, -e], [0, -e]], 14); if (emZ) g.rotateX(Math.PI / 2); else g.rotateZ(Math.PI / 2); M.em(g, x, y, z, c, 'liso', false); } };
// caixa num veículo: (comprimento, altura, largura) no eixo dele; frente = +1 no comprimento
const veiculo = (M, d) => { const f = d.s; return (a0, y0, b0, a1, y1, b1, c, est = 'liso', ch = 0.03, oc = false) => { const y = d.y || 0; if (d.aoLongoX) M.bloco(d.x + Math.min(a0 * f, a1 * f), y + y0, d.z + Math.min(b0, b1), d.x + Math.max(a0 * f, a1 * f), y + y1, d.z + Math.max(b0, b1), c, est, ch, oc); else M.bloco(d.x + Math.min(b0, b1), y + y0, d.z + Math.min(a0 * f, a1 * f), d.x + Math.max(b0, b1), y + y1, d.z + Math.max(a0 * f, a1 * f), c, est, ch, oc); }; };

export const CIDADE = {
  predio(M, d, r) {
    const E = EIXO(d); if (d.h > 14) M.caixaMapa([d.x0, 14, d.z0, d.x1, d.h, d.z1], 'reboco', d.c);
    for (const f0 of d.faces) { const f = d.s > 0 ? f0 : GIRA[f0], [c, a, n, w] = E[f], l = lado(M, c, a, n); if (d.y0 < 1) terreo(M, l, w, r); corpo(M, l, w, d.y0 < 1 ? 3.6 : d.y0, d.h, d.c, d.tipo, r); }
    topo(M, d.x0, d.z0, d.x1, d.z1, d.h, d.c, r);
  },
  // parede de prédios que fecha um lado do mapa
  quadra(M, d, r) {
    const { c, a, n, L } = d, cores = [0xd9b48a, 0xc7d0cc, 0xb9785e, 0xe7dcc4, 0x9fb4bd, 0xa9bfae, 0xe2cfa6, 0xd8a58c]; let t = -L / 2, k = d.k;
    while (t < L / 2 - 1) {
      let w = 10 + r() * 6; if (L / 2 - t - w < 8) w = L / 2 - t; const h = 15 + ((k * 7) % 5) * 3.4 + r() * 3, cor = cores[(k * 3) % 8], m = t + w / 2, cx = c[0] + a[0] * m, cz = c[1] + a[1] * m, q = [cx - a[0] * w / 2, cx + a[0] * w / 2 - n[0] * 7].sort((p, u) => p - u), v = [cz - a[1] * w / 2, cz + a[1] * w / 2 - n[1] * 7].sort((p, u) => p - u);
      M.caixaMapa([q[0], 0, v[0], q[1], h, v[1]], 'reboco', cor); const l = lado(M, [cx, cz], a, n); terreo(M, l, w, r); corpo(M, l, w, 3.6, h, cor, k++ % 3, r); topo(M, q[0], v[0], q[1], v[1], h, cor, r); t += w;
    }
  },
  // a avenida continua depois da barreira
  rualonga(M, d, r) {
    const { s, H } = d, z0 = H + 0.6, z1 = H + 74, p = (x, z, y = 0) => [x, y, s * z]; M.pano(p(-9, z0, 0.01), p(9, z0, 0.01), p(9, z1, 0.01), p(-9, z1, 0.01), 0x8f8e89, 'asfalto'); for (const k of [-1, 1]) M.pano(p(k * 9, z0, 0.03), p(k * 12, z0, 0.03), p(k * 12, z1, 0.03), p(k * 9, z1, 0.03), 0xcfc7b6, 'ladrilho');
    for (let z = z0 + 3; z < z1; z += 5) M.bloco(-0.08, 0.02, s * z - 1.2, 0.08, 0.04, s * z + 1.2, 0xf0dca0, 'liso', 0.001, false);
    const cores = [0xc7d0cc, 0xd9b48a, 0xe7dcc4, 0x9fb4bd, 0xb9785e]; for (const k of [-1, 1]) { let z = H + 8, i = k > 0 ? 0 : 2; while (z < z1) { const w = 12 + r() * 6, h = 16 + r() * 20, c = cores[i++ % 5], l = lado(M, [k * 12, s * (z + w / 2)], [0, 1], [-k, 0]); M.bloco(k > 0 ? 12 : -22, 0, s > 0 ? z : -z - w, k > 0 ? 22 : -12, h, s > 0 ? z + w : -z, c, 'reboco', 0.05, false); corpo(M, l, w, 0.4, h, c, i % 3, r, false); z += w; } }
    for (const [x, z, c] of [[4, 9, 0xe9e4d8], [-5, 14, 0xc8493a], [5, 24, 0x3f7f9a], [-4, 33, 0xe6b23f]]) CIDADE.carro(M, { x, z: s * (H + z), s: x > 0 ? 1 : -1, c });
    // cavaletes e cones na barreira
    for (const x of [-6, 0, 6]) { M.bloco(x - 1.3, 1.02, s * (H + 0.25) - 0.05, x + 1.3, 1.42, s * (H + 0.25) + 0.05, 0xf2ead6, 'liso', 0.02, false); for (let i = 0; i < 4; i++) M.bloco(x - 1.2 + i * 0.66, 1.04, s * (H + 0.25) - 0.06, x - 0.9 + i * 0.66, 1.4, s * (H + 0.25) + 0.06, 0xe0632c, 'liso', 0.01, false); }
  },
  carro(M, d) {
    const B = veiculo(M, d), c = d.c, k = d.aoLongoX;
    B(-2.1, 0.3, -0.86, 2.1, 0.82, 0.86, c, 'liso', 0.12, true); B(-2.0, 0.76, -0.82, 1.98, 0.92, 0.82, c, 'liso', 0.07); B(-1.45, 0.88, -0.74, 0.95, 1.44, 0.74, c, 'liso', 0.17); B(-1.3, 0.95, -0.755, 0.72, 1.32, 0.755, 0x2c4250, 'liso', 0.05);
    B(0.8, 0.94, -0.62, 1.0, 1.32, 0.62, 0x35505f, 'liso', 0.05); B(-1.52, 0.96, -0.6, -1.36, 1.32, 0.6, 0x35505f, 'liso', 0.05); for (const u of [-0.32]) B(u - 0.05, 0.9, -0.765, u + 0.05, 1.36, 0.765, c, 'liso', 0.02);
    B(2.04, 0.3, -0.84, 2.16, 0.5, 0.84, 0x3a4044, 'liso', 0.03); B(-2.16, 0.3, -0.84, -2.04, 0.5, 0.84, 0x3a4044, 'liso', 0.03); for (const s of [-1, 1]) { B(2.06, 0.58, s * 0.5 - 0.02 * s, 2.13, 0.74, s * 0.8, 0xfff3cf, 'liso', 0.02); B(-2.13, 0.58, s * 0.5, -2.06, 0.76, s * 0.8, 0xb8352c, 'liso', 0.02); B(0.55, 0.92, s * 0.8, 0.75, 1.06, s * 0.95, c, 'liso', 0.03); }
    B(2.1, 0.52, -0.22, 2.17, 0.62, 0.22, CLARO, 'liso', 0.005); B(-2.17, 0.52, -0.22, -2.1, 0.62, 0.22, CLARO, 'liso', 0.005);
    for (const u of [-1.32, 1.34]) for (const s of [-1, 1]) roda(M, d.x + (k ? u * d.s : s * 0.8), (d.y || 0) + 0.32, d.z + (k ? s * 0.8 : u * d.s), 0.32, 0.11, k);
  },
  onibus(M, d) {
    const B = veiculo(M, d), c = d.c, k = d.aoLongoX; B(-5.15, 0.35, -1.22, 5.15, 2.98, 1.22, 0xf2ecdc, 'liso', 0.16, true); B(-5.18, 0.4, -1.24, 5.18, 1.12, 1.24, c, 'liso', 0.05); B(-5.17, 2.62, -1.235, 5.17, 2.8, 1.235, c, 'liso', 0.03);
    for (let i = 0; i < 7; i++) B(-4.7 + i * 1.32, 1.3, -1.25, -3.55 + i * 1.32, 2.42, 1.25, 0x2c4250, 'liso', 0.02); B(5.08, 1.15, -1.08, 5.2, 2.5, 1.08, 0x35505f, 'liso', 0.05); B(5.1, 2.56, -0.8, 5.21, 2.86, 0.8, 0x1f2528, 'liso', 0.02); B(5.15, 2.62, -0.6, 5.22, 2.8, 0.6, 0xffb347, 'liso', 0.01); B(-5.2, 1.5, -0.9, -5.1, 2.4, 0.9, 0x35505f, 'liso', 0.04);
    for (const s of [-1, 1]) { B(5.14, 0.6, s * 0.7, 5.22, 0.82, s * 1.05, 0xfff3cf, 'liso', 0.02); B(-5.22, 0.6, s * 0.8, -5.14, 1.0, s * 1.08, 0xb8352c, 'liso', 0.02); B(5.05, 1.7, s * 1.2, 5.25, 2.2, s * 1.42, ESC, 'liso', 0.03); } B(-3, 2.95, -0.7, -0.6, 3.16, 0.7, 0xd9dcd6, 'liso', 0.06); B(1.4, 2.95, -0.7, 3.2, 3.12, 0.7, 0xd9dcd6, 'liso', 0.06);
    for (const u of [-3.1, 3.3]) for (const s of [-1, 1]) roda(M, d.x + (k ? u * d.s : s * 1.13), 0.47, d.z + (k ? s * 1.13 : u * d.s), 0.47, 0.13, k);
    for (const s of [-1, 1]) { const n = k ? [0, s] : [s, 0], q = k ? [d.x - d.s * 1.2, d.z + s * 1.25] : [d.x + s * 1.25, d.z - d.s * 1.2]; cola(M, d.s > 0 ? 'loja7' : 'loja6', q[0], 0.78, q[1], n, 1.7); }
  },
  cacamba(M, d) { const B = veiculo(M, { ...d, s: 1 }); B(-1.05, 0.14, -0.6, 1.05, 1.12, 0.6, d.c, 'ondulado', 0.04, true); B(-1.1, 1.08, -0.65, 1.1, 1.2, 0.65, tom(d.c, 0.7)); B(-1.06, 1.18, -0.62, -0.03, 1.32, 0.6, 0x3a4044); B(0.03, 1.18, -0.62, 1.06, 1.32, 0.6, 0x3a4044); for (const u of [-0.85, 0.85]) for (const s of [-1, 1]) M.em(bola(0.09), d.x + (d.aoLongoX ? u : s * 0.45), 0.09, d.z + (d.aoLongoX ? s * 0.45 : u), 0x33363a, 'liso', false); },
  barreira(M, d) { const B = veiculo(M, { ...d, s: 1 }); B(-1.3, 0, -0.3, 1.3, 0.3, 0.3, 0xcfc9bb, 'concreto', 0.06, true); B(-1.3, 0.28, -0.17, 1.3, 1.05, 0.17, 0xd9d3c4, 'concreto', 0.06, true); for (let i = 0; i < 4; i++) B(-1.15 + i * 0.62, 0.66, -0.185, -0.85 + i * 0.62, 0.86, 0.185, i & 1 ? 0xf2ead6 : 0xe0632c, 'liso', 0.004); },
  balcao(M, d) { const y = d.y || 0; M.bloco(d.x - d.w / 2, y, d.z - d.d / 2, d.x + d.w / 2, y + 1.0, d.z + d.d / 2, d.c, 'ripas', 0.03); M.bloco(d.x - d.w / 2 - 0.06, y + 1.0, d.z - d.d / 2 - 0.06, d.x + d.w / 2 + 0.06, y + 1.1, d.z + d.d / 2 + 0.06, 0xf0e6d0, 'liso', 0.02); const g = d.w > d.d; for (const k of [-0.8, 0.3]) M.bloco(d.x + (g ? k : -0.18), y + 1.1, d.z + (g ? -0.18 : k), d.x + (g ? k + 0.45 : 0.18), y + 1.42, d.z + (g ? 0.18 : k + 0.45), k > 0 ? 0x3a4044 : 0xc79a66, 'liso', 0.02, false); },
  banco(M, d) { for (const y of [0.4, 0.46]) M.bloco(d.x - d.w / 2, y, d.z - d.d / 2, d.x + d.w / 2, y + 0.05, d.z + d.d / 2, 0xb98a5a, 'madeira', 0.01); for (const s of [-0.7, 0.7]) M.bloco(d.x + s - 0.06, 0, d.z - 0.25, d.x + s + 0.06, 0.42, d.z + 0.25, FER, 'liso', 0.02, false); },
  ponto(M, d) {   // abrigo de ônibus: teto, vidro nas costas, banco e placa
    const { x, z, s } = d; for (const k of [-1.95, 1.95]) for (const e of [-0.6, 0.55]) M.bloco(x + s * e - 0.05, 0, z + k - 0.05, x + s * e + 0.05, 2.35, z + k + 0.05, ESC, 'liso', 0.01, false); M.bloco(x - 0.85, 2.35, z - 2.2, x + 0.85, 2.5, z + 2.2, 0xd8483a, 'liso', 0.05); M.bloco(x + s * 0.55 - 0.03, 0.4, z - 1.95, x + s * 0.55 + 0.03, 2.1, z + 1.95, 0x8fb7c2, 'liso', 0.01, false); M.bloco(x + s * 0.1 - 0.2, 0.42, z - 1.6, x + s * 0.1 + 0.2, 0.52, z + 1.6, 0xe6b23f, 'liso', 0.02); for (const k of [-1.4, 1.4]) M.bloco(x + s * 0.1 - 0.04, 0, z + k - 0.04, x + s * 0.1 + 0.04, 0.42, z + k + 0.04, ESC, 'liso', 0.01, false); cola(M, 'cartaz1', x + s * 0.5, 1.3, z - 1.2, [-s, 0], 0.8); cola(M, 'cartaz4', x + s * 0.5, 1.3, z + 1.2, [-s, 0], 0.8);
  },
  banca(M, d) {   // banca de jornal: revistas penduradas e toldo em volta
    const { x, z, w, d: p } = d; M.bloco(x - w / 2, 0, z - p / 2, x + w / 2, 2.35, z + p / 2, 0x2f7f6a, 'liso', 0.06); M.bloco(x - w / 2 - 0.35, 2.35, z - p / 2 - 0.35, x + w / 2 + 0.35, 2.55, z + p / 2 + 0.35, 0xe6b23f, 'liso', 0.06); M.bloco(x - w / 2 + 0.3, 2.55, z - p / 2 + 0.3, x + w / 2 - 0.3, 2.68, z + p / 2 - 0.3, 0x26594b, 'liso', 0.05, false);
    const cores = [0xd8483a, 0xf2c14e, 0x3f7f9a, 0xf3ead6, 0x8e5bd6, 0xe58a4a]; for (const s of [-1, 1]) { const l = lado(M, [x, z + s * p / 2], [1, 0], [0, s]); l.b(-1.3, 0.8, 1.3, 1.98, 0, 0.05, 0x1f3b34, 'liso', false); for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) l.b(-1.24 + i * 0.315, 0.86 + j * 0.37, -0.98 + i * 0.315, 1.17 + j * 0.37, 0.04, 0.075, cores[(i * 5 + j * 2) % 6], 'liso', false); naParede(M, l, 'loja1', 0, 2.2, 1.0, 0.02); const m = lado(M, [x + s * w / 2, z], [0, 1], [s, 0]); naParede(M, m, s > 0 ? 'cartaz0' : 'cartaz3', -0.5, 1.3, 0.8); naParede(M, m, s > 0 ? 'cartaz5' : 'cartaz2', 0.5, 1.3, 0.8); }
  },
  metro(M, d) {   // entrada do metrô: mureta, escada que desce no escuro e totem
    const { x, z, w, d: p, s } = d; for (const k of [-1, 1]) M.bloco(x - w / 2, 0, z + k * (p / 2 - 0.1) - 0.1, x + w / 2, 1.0, z + k * (p / 2 - 0.1) + 0.1, 0xdcd5c6, 'pedra', 0.03); M.bloco(x + s * (w / 2 - 0.1) - 0.1, 0, z - p / 2, x + s * (w / 2 - 0.1) + 0.1, 1.0, z + p / 2, 0xdcd5c6, 'pedra', 0.03); M.bloco(x - w / 2, 0.01, z - p / 2 + 0.2, x + w / 2, 0.04, z + p / 2 - 0.2, 0x15181b, 'liso', 0.005, false);
    for (let i = 0; i < 5; i++) M.bloco(x - s * (w / 2 - 0.1 - i * 0.42) - 0.18, 0.03, z - p / 2 + 0.2, x - s * (w / 2 - 0.1 - i * 0.42) + 0.18, 0.05 - i * 0.002, z + p / 2 - 0.2, tom(0xa9a59a, 1 - i * 0.19), 'liso', 0.002, false);
    for (const k of [-1, 1]) M.bloco(x - w / 2, 1.0, z + k * (p / 2 - 0.1) - 0.04, x + w / 2, 1.12, z + k * (p / 2 - 0.1) + 0.04, 0x2f6fb5, 'liso', 0.02, false); M.bloco(x + s * w / 2 - 0.08, 1.0, z - p / 2, x + s * w / 2 + 0.08, 3.4, z - p / 2 + 0.16, FER, 'liso', 0.02, false); M.bloco(x + s * w / 2 - 0.09, 2.5, z - p / 2 - 0.7, x + s * w / 2 + 0.09, 3.3, z - p / 2 + 0.9, 0x2f6fb5, 'liso', 0.04, false); for (const k of [-1, 1]) cola(M, 'loja4', x + s * w / 2 + k * 0.1, 2.9, z - p / 2 + 0.1, [k, 0], 1.4);
  },
  semaforo(M, d) {
    const { x, z, s, n } = d; M.em(torno([[0, 4.6], [0.07, 4.58], [0.08, 0.5], [0.15, 0.4], [0.17, 0]], 8), x, 0, z, FER); M.bloco(Math.min(x, x - s * 3.4), 4.4, z - 0.05, Math.max(x, x - s * 3.4), 4.5, z + 0.05, FER, 'liso', 0.02, false);
    for (const [u, y] of [[x - s * 3.2, 3.95], [x, 3.0]]) { M.bloco(u - 0.17, y - 0.48, z - 0.16, u + 0.17, y + 0.48, z + 0.16, ESC, 'liso', 0.04, false); [0xff4636, 0x6a5324, 0x2c5a3a].forEach((c, i) => { for (const k of [-1, 1]) { const e = esfera(0.095, 1, 1, 0.5, 10, 6); M.em(e, u, y + 0.29 - i * 0.29, z + k * 0.16, (n === 1 ? [0x6a2a24, 0x6a5324, 0x43e07a] : [0xff4636, 0x6a5324, 0x2c5a3a])[i], 'liso', false); } }); }
  },
  galeria(M, d, r) {   // térreo de lojas por fora, luminárias por dentro e letreiro na esquina
    const { s, x0, x1, z0, z1, A } = d, X = Math.min(s * x0, s * x1), Y = Math.max(s * x0, s * x1); for (const [cx, n] of [[s * x0, -s], [s * x1, s]]) { const l = lado(M, [cx, 0], [0, 1], [n, 0]); l.b(-12, A - 0.3, 12, A + 0.15, 0, 0.3, CLARO, 'liso', false); }
    for (const [cz, n] of [[z0, -1], [z1, 1]]) { const l = lado(M, [(X + Y) / 2, s * cz], [1, 0], [0, s * n]); l.b(-8, A - 0.3, 8, A + 0.15, 0, 0.3, CLARO, 'liso', false); naParede(M, l, 'loja5', -s * 1.4, 2.98, 1.6); naParede(M, l, 'loja2', s * 5.6, 2.9, 1.5); }
    const l = lado(M, [s * x0, 0], [0, 1], [-s, 0]); toldo(l, -s * 8.2, 3.4, 2.75, 1.1, 1); toldo(l, s * 9, 3.4, 2.75, 1.1, 0); naParede(M, l, 'loja5', s * 3, 2.95, 2.4); naParede(M, l, 'cartaz1', -s * 0.6, 1.6, 0.8); naParede(M, l, 'cartaz4', s * 0.4, 1.6, 0.8); naParede(M, l, 'grafite2', s * 4.2, 1.5, 2.6);
    for (const y of [A - 0.26, 7.17]) for (const x of [15.4, 20, 26.6]) for (const z of [-8, 0, 8]) if (!(x === 20 && z === 8 && y > 5)) M.bloco(s * x - 0.6, y - 0.06, s * z - 0.09, s * x + 0.6, y, s * z + 0.09, 0xfff6d8, 'liso', 0.01, false);
    const f = s > 0 ? 0xc8694f : 0x3f7f9a; for (const z of [z0 + 0.41, z1 - 0.41]) { const m = lado(M, [s * 20, s * z], [1, 0], [0, z < 0 ? s : -s]); for (const u of [-5.8, 5.4]) { m.b(u - 1.3, 0.05, u + 1.3, 0.5, 0, 0.03, f, 'liso', false); naParede(M, m, u < 0 ? 'cartaz0' : 'cartaz3', u, 1.7, 0.75); } }
  },
  estacionamento(M, d) {
    const { s, x0, x1, z0, z1, A } = d; for (const y of [0.015, A + 0.015]) for (let i = 0; i <= 5; i++) for (const [a, b] of [[z0 + 0.6, z0 + 5.4], [z1 - 5.6, z1 - 0.8]]) { const x = 15.2 + i * 2.6; if (y > 1 && b > z1 - 1 && x > 19.6 && x < 23.4) continue; M.bloco(s * x - 0.05, y, Math.min(s * a, s * b), s * x + 0.05, y + 0.01, Math.max(s * a, s * b), 0xf2ead6, 'liso', 0.001, false); }
    const l = lado(M, [s * (x0 + x1) / 2, s * z1], [1, 0], [0, s]); l.b(-8.5, A - 0.75, -2, A - 0.25, 0, 0.12, 0x2f6fb5, 'liso', false); l.b(2, A - 0.75, 8.5, A - 0.25, 0, 0.12, 0x2f6fb5, 'liso', false); for (const u of [-5.2, 5.2]) naParede(M, l, 'loja3', u, A - 0.5, 1.4, 0.13);
    for (const x of [17.4, 25.6]) for (const z of [-46, -40]) M.bloco(s * x - 0.7, A - 0.31, s * z - 0.06, s * x + 0.7, A - 0.25, s * z + 0.06, 0xfff6d8, 'liso', 0.01, false);
    for (const z of [-46, -40]) { const x = s * 29.4; M.em(torno([[0, 4.2], [0.05, 4.2], [0.07, 0], [0, 0]], 6), x, A, s * z, FER, 'liso', false); M.bloco(x - 0.5, A + 4.15, s * z - 0.14, x + 0.5, A + 4.25, s * z + 0.14, 0xfff3cf, 'liso', 0.02, false); }
  },
  areia(M, d) { const g = torno([[0, 1.05], [0.35, 0.9], [0.95, 0.35], [1.4, 0]], 16); g.scale(1, 1, 0.85); g.computeVertexNormals(); M.em(g, d.x, 0, d.z, 0xdcc08c, 'terra'); M.em(torno([[0, 1.3], [0.025, 1.3], [0.025, 0], [0, 0]], 6), d.x + 0.3, 0.55, d.z, 0x9a7650, 'liso', false, 0, 0.3); },
  obra(M, d, r) {
    const { s, A } = d, X = x => s * x, Z = z => s * z; for (const x of [13.5, 21.5]) for (const z of [41.5, 50.5]) for (const [i, k] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) M.bloco(X(x) + i - 0.02, A + 3.1, Z(z) + k - 0.02, X(x) + i + 0.02, A + 4.1 + (i + k) * 0.5, Z(z) + k + 0.02, 0x9a5a3c, 'liso', 0.004, false);
    for (const [x, z] of [[29.5, 41.5], [29.5, 50.5]]) for (const i of [-0.18, 0.18]) M.bloco(X(x) + i - 0.02, A + 2.9, Z(z) - 0.02, X(x) + i + 0.02, A + 3.9, Z(z) + 0.02, 0x9a5a3c, 'liso', 0.004, false);
    for (const z of [36.6, 39.6, 46, 50]) { const l = lado(M, [X(11.6), Z(z)], [0, 1], [-s, 0]); naParede(M, l, z < 40 ? 'cartaz' + (z | 0) % 6 : 'grafite' + (z | 0) % 4, 0, 1.25, z < 40 ? 0.85 : 2.6, 0.02); }
    for (let i = 0; i < 6; i++) { const x = 14.6 + i * 2.9; M.bloco(X(x) - 0.03, 0, Z(51.4) - 0.03, X(x) + 0.03, 8.2, Z(51.4) + 0.03, 0xc9a04a, 'liso', 0.01, false); } for (const y of [2, 4.4, 6.8]) M.bloco(Math.min(X(14), X(29.6)), y, Z(51.4) - 0.03, Math.max(X(14), X(29.6)), y + 0.06, Z(51.4) + 0.03, 0xc9a04a, 'liso', 0.01, false);
    for (const [x, z] of [[19.6, 36.4], [24, 36.6], [12.4, 42.6], [12.4, 43.9]]) { M.em(torno([[0, 0.62], [0.035, 0.62], [0.16, 0.05], [0.24, 0.05], [0.24, 0]], 10), X(x), 0, Z(z), 0xe0632c, 'liso', false); M.em(torno([[0.075, 0.45], [0.115, 0.3]], 10), X(x), 0, Z(z), 0xf6efe0, 'liso', false); }
  },
  grua(M, d) {   // torre treliçada e lança por cima da obra
    const { x, z, s } = d, am = 0xe9b030, H = 26, b = (x0, y0, z0, x1, y1, z1, c = am) => M.bloco(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), c, 'liso', 0.02, false);
    b(x - 1.1, 0, z - 1.1, x + 1.1, 0.9, z + 1.1, 0xb8b1a2); for (const i of [-1, 1]) for (const k of [-1, 1]) b(x + i * 0.8 - 0.09, 0.9, z + k * 0.8 - 0.09, x + i * 0.8 + 0.09, H, z + k * 0.8 + 0.09);
    const viga = (p, q, R = 0.05) => { const A = new THREE.Vector3(...p), B = new THREE.Vector3(...q), g = caixa(R * 2, A.distanceTo(B), R * 2, 0.01); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); A.add(B).multiplyScalar(0.5); M.em(g, A.x, A.y, A.z, am, 'liso', false); };
    for (let y = 0.9, i = 0; y < H - 1; y += 1.8, i++) for (const k of [-1, 1]) { const u = i & 1 ? 1 : -1; viga([x - u * 0.8, y, z + k * 0.8], [x + u * 0.8, y + 1.8, z + k * 0.8]); viga([x + k * 0.8, y, z - u * 0.8], [x + k * 0.8, y + 1.8, z + u * 0.8]); }
    b(x - 1, H, z - 1, x + 1, H + 0.4, z + 1, FER); b(x + s * 1.1, H - 0.4, z - 0.8, x + s * 2.5, H + 1.5, z + 0.8, 0xf2ead6); b(x + s * 2.4, H + 0.2, z - 0.7, x + s * 2.52, H + 1.3, z + 0.7, VIDRO);
    for (const [y, k] of [[H + 0.5, -0.55], [H + 0.5, 0.55], [H + 1.5, 0]]) b(x + s * 9, y, z + k - 0.07, x - s * 26, y + 0.14, z + k + 0.07); for (let i = 0; i < 17; i++) { const a = x + s * (8 - i * 2), c = a - s * 1; for (const k of [-0.55, 0.55]) { viga([a, H + 0.55, z + k], [c, H + 1.55, z], 0.035); viga([c, H + 1.55, z], [c - s, H + 0.55, z + k], 0.035); } }
    b(x - 0.12, H + 0.4, z - 0.12, x + 0.12, H + 5, z + 0.12); viga([x, H + 5, z], [x - s * 20, H + 1.6, z], 0.03); viga([x, H + 5, z], [x + s * 8, H + 1.6, z], 0.03); b(x + s * 6, H - 1.4, z - 0.8, x + s * 9, H + 0.4, z + 0.8, 0x9a958a);
    b(x - s * 12 - 0.02, 14, z - 0.02, x - s * 12 + 0.02, H + 0.5, z + 0.02, ESC); b(x - s * 12 - 1.6, 13.6, z - 0.5, x - s * 12 + 1.6, 14, z + 0.5, 0xc98f6b);
  },
};
// chão: asfalto nas ruas, calçada nas quadras e faixas de pedestre
export function pisoCentro(x, z) {
  const ax = Math.abs(x), az = Math.abs(z), zz = x > 0 ? z : -z, cal = ['ladrilho', (Math.floor(x) + Math.floor(z)) & 1 ? 0xcfc6b4 : 0xc4bbaa], faixa = 0xf1ead8, asf = 0x8d8c88;
  if (ax < 9) { if (az > 23.4 && az < 25.8 || az > 34.4 && az < 36.8) return ['asfalto', Math.floor(x) & 1 ? faixa : asf]; if (ax < 1 && az > 5 && (az < 23 || az > 37)) return ['calcada', 0xe4dcc9]; return ['asfalto', asf]; }
  if (az > 27 && az < 33) return ax > 9 && ax < 11 || ax > 41.6 && ax < 43.6 ? ['asfalto', Math.floor(z) & 1 ? faixa : asf] : ['asfalto', asf];
  if (ax > 45 && ax < 48) return ['asfalto', asf];
  if (ax > 11.9 && ax < 28 && az < 12) return ['ladrilho', (Math.floor(x / 2) + Math.floor(z / 2)) & 1 ? 0xe6d9bf : 0xc98f78];
  if (zz < -36 && ax > 13 && ax < 30) return ['concreto', 0xb3afa6]; if (zz > 36 && ax > 11.8 && ax < 34) return ['terra', 0xc9ab80];
  if (zz > 12 && zz < 26 && ax > 9 && ax < 34) return ['calcada', 0xe9dfca];
  if (ax > 28 && ax < 34) return ['asfalto', 0x98958e];
  return cal;
}
