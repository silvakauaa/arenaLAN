// Peças comuns das armas: contornos arredondados, empunhadura, guarda-mato, trilho, parafusos e rasgos.
// Coordenadas dos perfis: [frente, altura]. Zonas como em armas3d.js: 0 corpo | 1 polímero ou aço escuro | 2 detalhe | 3 aço oxidado | 4 borracha | 5 ponto | 6 aço claro | 7 lente
import * as THREE from 'three';
import { Peca, QUAL, caixa, perfil, cano, torno, tubo } from './forma.js';

export const lados = fn => { for (const s of [1, -1]) fn(s); };
// arredonda os cantos de um contorno: cada quina vira um arco curto. r pode ser um número ou um por ponto
export function arred(pts, r = 0.006, n = 4) {
  const L = pts.length, sai = []; if (QUAL.leve) n = 1;
  pts.forEach((p, i) => {
    const a = pts[(i + L - 1) % L], b = pts[(i + 1) % L], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), k = Math.min(p[2] ?? r, la * 0.48, lb * 0.48);
    if (k < 2e-4) return sai.push([p[0], p[1]]);
    const A = [p[0] + (a[0] - p[0]) / la * k, p[1] + (a[1] - p[1]) / la * k], B = [p[0] + (b[0] - p[0]) / lb * k, p[1] + (b[1] - p[1]) / lb * k];
    for (let q = 0; q <= n; q++) { const t = q / n, u = 1 - t; sai.push([u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1]]); }
  });
  return sai;
}
// placa: perfil com contorno já arredondado
export const placa = (pts, larg, ch = 0.004, furos = [], r = 0.006) => perfil(arred(pts, r), larg, ch, furos);
// rasgo deitado, com pontas redondas
export const rasgoH = (f0, f1, y, r, n = 5) => [...Array.from({ length: n + 1 }, (_, i) => [f1 - r + Math.sin(i / n * Math.PI) * r, y - Math.cos(i / n * Math.PI) * r]), ...Array.from({ length: n + 1 }, (_, i) => [f0 + r - Math.sin(i / n * Math.PI) * r, y + Math.cos(i / n * Math.PI) * r])];
// normais ponderadas pela área: as faces grandes ficam planas e os chanfros viram quina arredondada
export function pondera(g, graus = 48) {
  const P = g.attributes.position, n = P.count, N = new Float32Array(n * 3), F = new Float32Array(n), mapa = new Map(), lim = Math.cos(graus * Math.PI / 180), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), chave = new Array(n);
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1).sub(a); c.fromBufferAttribute(P, i + 2).sub(a); b.cross(c); const A = b.length(); if (A > 0) b.divideScalar(A);
    for (let k = i; k < i + 3; k++) { N[k * 3] = b.x; N[k * 3 + 1] = b.y; N[k * 3 + 2] = b.z; F[k] = A; const q = chave[k] = `${Math.round(P.getX(k) * 5e4)},${Math.round(P.getY(k) * 5e4)},${Math.round(P.getZ(k) * 5e4)}`; const l = mapa.get(q); if (l) l.push(k); else mapa.set(q, [k]); }
  }
  const S = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    let x = 0, y = 0, z = 0; for (const k of mapa.get(chave[i])) if (N[i * 3] * N[k * 3] + N[i * 3 + 1] * N[k * 3 + 1] + N[i * 3 + 2] * N[k * 3 + 2] >= lim) { x += N[k * 3] * F[k]; y += N[k * 3 + 1] * F[k]; z += N[k * 3 + 2] * F[k]; }
    const l = Math.hypot(x, y, z) || 1; S[i * 3] = x / l; S[i * 3 + 1] = y / l; S[i * 3 + 2] = z / l;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(S, 3)); return g;
}
export const peca = fn => { const p = new Peca(0.2); fn(p); return pondera(p.junta()); };

// Cabo torneado por seções: linhas = [altura, atrás, frente, meia largura]. onda(y): relevo somado ao contorno (anéis, ranhuras). ex: quanto a seção é quadrada
export function cabo(p, linhas, zona, { n = 40, onda = null, ex = 2.7, seg = 16 } = {}) {
  if (QUAL.leve) { n = Math.min(n, 9); seg = 8; onda = null; }
  const c = [0, 1, 2, 3].map(i => new THREE.CatmullRomCurve3(linhas.map(l => new THREE.Vector3(l[i], 0, 0)))), an = [];
  for (let k = 0; k <= n; k++) { const [y, a, b, w] = c.map(q => q.getPoint(k / n).x), r = onda ? onda(y) : 0; an.push({ c: [0, y, -(a + b) / 2], rx: w + r, rz: (b - a) / 2 + r, ex, u: [1, 0, 0], w: [0, 0, 1] }); }
  p.add(tubo(an, seg), zona);
}
// corpo por seções ao longo do cano: linhas = [frente, altura do centro, meia largura, meia altura, quadratura]
export const fuso = (p, linhas, zona, seg = 20) => p.add(tubo(linhas.map(([f, y, w, h, ex = 3]) => ({ c: [0, y, -f], rx: w, rz: h, ex, u: [1, 0, 0], w: [0, 1, 0] })), seg), zona);

const disco = (r, e, seg) => torno([[0, e], [r * 0.82, e], [r, e * 0.6], [r, 0]], seg).rotateZ(-Math.PI / 2);
export const pino = (r, e = 0.004) => disco(r, e, 14);
export const nosLados = (p, zona, x, y, f, fn) => lados(s => p.add(s > 0 ? fn() : fn().rotateZ(Math.PI), zona, [s * x, y, -f]));
// parafuso de sextavado interno e pino liso
export const parafuso = (p, x, f, y, r = 0.0042, z = 3) => { if (QUAL.leve) return; nosLados(p, z, x, y, f, () => disco(r, 0.0022, 12)); nosLados(p, 4, x, y, f, () => disco(r * 0.5, 0.0025, 6)); };
export const pinos = (p, x, lista) => { if (QUAL.leve) return; for (const [f, y, r = 0.0034, z = 3] of lista) nosLados(p, z, x, y, f, () => disco(r, 0.0018, 12)); };
// chapa fina nos dois lados
export const chapa = (p, zona, x, pts, e = 0.003, r = 0.003) => lados(s => p.add(placa(pts, e, Math.min(0.0009, e * 0.3), [], r), zona, [s * x, 0, 0]));
// ranhuras inclinadas nos dois lados
export const ranhuras = (p, x, f0, y0, y1, n, passo = 0.006, inc = 0.004, zona = 4, larg = 0.0026) => { if (QUAL.leve) return; for (let i = 0; i < n; i++) { const f = f0 + i * passo; lados(s => p.add(perfil([[f, y0], [f + larg, y0], [f + larg + inc, y1], [f + inc, y1]], 0.0014, 0.0003), zona, [s * x, 0, 0])); } };

// empunhadura: a palma preenche a curva de trás; frente e costas estriadas. A luva foi ajustada para ela
export function punho(p, zona = 4) {
  cabo(p, [[0.022, -0.056, 0.004, 0.0142], [0.002, -0.0615, 0.0015, 0.0162], [-0.018, -0.0565, -0.0045, 0.0168], [-0.042, -0.061, -0.0095, 0.0179], [-0.07, -0.0705, -0.0175, 0.0183], [-0.096, -0.077, -0.026, 0.0177], [-0.107, -0.0775, -0.0305, 0.0168]], zona, { n: 58, ex: 2.5, seg: 18, onda: y => (y < -0.012 && y > -0.1 ? -0.0006 * Math.pow(Math.abs(Math.cos(y * Math.PI / 0.0062)), 8) : 0) });
  p.add(placa([[-0.028, -0.104], [-0.034, -0.1125], [-0.079, -0.1085], [-0.0785, -0.1]], 0.0365, 0.004, [], 0.003), 1);
  parafuso(p, 0.0172, -0.045, -0.052, 0.0036);
}
export function gatilho(p, guarda = 1) {
  const fora = [[-0.008, 0.012], [0.069, 0.012], [0.0695, -0.022, 0.012], [0.058, -0.0385, 0.012], [0.012, -0.0385, 0.014], [-0.0075, -0.021, 0.012]], dentro = [[0.004, 0.0055], [0.0635, 0.0055], [0.064, -0.019, 0.01], [0.054, -0.0335, 0.01], [0.015, -0.0335, 0.012], [-0.001, -0.018, 0.01]];
  p.add(placa(fora, 0.0115, 0.0024, [arred(dentro, 0.004)], 0.005), guarda);
  const G = new THREE.CatmullRomCurve3([[0.034, 0.01], [0.0345, 0.0], [0.031, -0.0105], [0.0325, -0.0195], [0.0385, -0.027]].map(q => new THREE.Vector3(...q, 0))).getPoints(10);
  p.add(perfil([...G.map(q => [q.x + 0.0028, q.y]), ...[...G].reverse().map(q => [q.x - 0.0028, q.y])], 0.0075, 0.0018), 2);
}
// trilho picatinny: base e dentes no passo real. y = topo dos dentes; baixo = trilho virado para baixo
export function trilho(p, f0, f1, y, zona = 1, baixo = false, larg = 0.0212) {
  if (!baixo) y += 0.003;
  const s = baixo ? -1 : 1; p.add(perfil([[f0, y - s * 0.0088], [f1, y - s * 0.0088], [f1, y - s * 0.0034], [f0, y - s * 0.0034]], 0.0162, 0.0008), zona);
  const passo = QUAL.leve ? 0.0336 : 0.0112; for (let f = f0 + 0.0045; f < f1 - 0.002; f += passo) p.add(caixa(larg, 0.0048, 0.0062, 0.0014), zona, [0, y - s * 0.0024, -f]);
}
export const janela = (p, f0, f1, y0, y1, x) => p.add(placa([[f0, y0], [f1, y0], [f1, y1], [f0, y1]], 0.004, 0.001, [], 0.003), 4, [x, 0, 0]);
// argola de bandoleira
export const argola = (p, x, y, f, r = 0.008) => p.add(new THREE.TorusGeometry(r, 0.0015, 6, 16).rotateY(Math.PI / 2), 3, [x, y, -f]);
// alavanca do seletor de tiro
export const seletor = (p, x, f, y) => { nosLados(p, 3, x, y, f, () => disco(0.0062, 0.0036, 14)); lados(s => p.add(placa([[f - 0.002, y - 0.0028], [f + 0.018, y - 0.0018], [f + 0.018, y + 0.0022], [f - 0.002, y + 0.003]], 0.0032, 0.0009, [], 0.0018), 3, [s * (x + 0.0032), 0, 0])); };
// soleira de borracha estriada: contorno de trás da coronha entre y0 e y1
export function soleira(p, f, y0, y1, larg = 0.038, inc = 0) {
  p.add(placa([[f + 0.004, y0 - 0.003], [f + 0.004, y1 + 0.002], [f - 0.013, y1 - 0.002, 0.008], [f - 0.0175 - inc, (y0 + y1) / 2], [f - 0.014, y0 + 0.003, 0.008]], larg, 0.006), 4);
  for (let i = 1; i < 7; i++) { const y = y0 + (y1 - y0) * i / 7; p.add(caixa(larg * 0.8, 0.0022, 0.004, 0.0006), 1, [0, y, -(f - 0.0155 - inc * 0.6)]); }
}
export { Peca, caixa, perfil, cano, torno, tubo };

// guarda-mão vazado: casca com rasgos de verdade, miolo escuro e filete. rasgos = [[f0, f1, y, raio], ...]
export function guardaMao(p, pts, larg, rasgos, { zona = 0, ch = 0.0032, miolo = 0.7, r = 0.01 } = {}) {
  p.add(placa(pts, larg, ch, rasgos.map(q => rasgoH(...q)), r), zona);
  const f = pts.map(q => q[0]), y = pts.map(q => q[1]), a = Math.min(...f) + 0.006, b = Math.max(...f) - 0.012, c = Math.min(...y) + 0.009, d = Math.max(...y) - 0.009;
  p.add(perfil([[a, c], [b, c], [b, d], [a, d]], larg * miolo, 0.003), 4);
}
// caixa de baixo com o poço do carregador alargado. m0..m1 = poço, yb = fundo do poço
export function caixaBaixa(p, x, tras, frente, topo, m0, m1, yb, larg = 0.04, zona = 1) {
  p.add(placa([[tras, topo], [tras + 0.002, 0.03, 0.01], [tras + 0.026, 0.012, 0.012], [0.004, 0.006], [m0 - 0.004, 0.006, 0.004], [m0, yb], [m1 + 0.002, yb + 0.003], [m1 + 0.003, 0.018, 0.01], [frente, topo - 0.012], [frente, topo]], larg, 0.0045), zona);
  p.add(placa([[m0 - 0.004, yb + 0.012], [m0 - 0.003, yb - 0.002], [m1 + 0.005, yb + 0.001], [m1 + 0.005, yb + 0.014]], larg + 0.007, 0.003, [], 0.003), zona);
  chapa(p, 4, larg / 2 + 0.0002, [[m0 + 0.01, yb + 0.02], [m1 - 0.008, yb + 0.021], [m1 - 0.008, yb + 0.0225], [m0 + 0.01, yb + 0.0215]], 0.0012, 0.0004);
}
