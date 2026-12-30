// Linhas de arma com modelo próprio: além da pintura, cada linha veste a arma com carenagem, filetes, coronha, enfeites e um pingente.
// Tudo é desenhado aqui, por código. As formas são escritas em frações da região da arma (0 a 1 para a frente e para cima), então servem em todas.
// Zonas: 0 pintura | 1 escuro | 2 filete | 3 aço | 4 borracha | 5 luz | 6 claro | 8 e 9 cores extras da linha
import * as THREE from 'three';
import { Peca, caixa, perfil, cano, torno, placa, arred, pondera, lados, pino, nosLados } from './pecas.js';
import { QUAL, osso } from './forma.js';

// regiões por arma: [trás, frente, embaixo, em cima, meia largura]. rec = caixa, gm = guarda-mão, cor = coronha; porta = janela de ejeção (lado direito)
const R = {
  fuzil: { rec: [-0.084, 0.164, 0.057, 0.101, 0.0229], gm: [0.176, 0.404, 0.066, 0.104, 0.0252], cor: [-0.282, -0.142, -0.028, 0.098, 0.0186], porta: [0.018, 0.12], baixo: [0.3, 0.41, 0.036], topo: 0.112 },
  smg: { rec: [-0.066, 0.166, 0.058, 0.09, 0.0236], gm: [0.2, 0.33, 0.062, 0.088, 0.0218], cor: [-0.238, -0.094, 0.048, 0.092, 0.0192], porta: [0.064, 0.136], baixo: [0.24, 0.33, 0.05], topo: 0.105, oca: true },
  compacta: { rec: [-0.078, 0.098, 0.056, 0.098, 0.0242], gm: [0.104, 0.186, 0.05, 0.094, 0.0242], cor: [-0.184, -0.092, 0.062, 0.096, 0.0166], porta: [0.014, 0.08], topo: 0.107, oca: true },
  escopeta: { rec: [-0.07, 0.188, 0.042, 0.094, 0.0212], gm: [0.2, 0.488, 0.08, 0.1, 0.0146], cor: [-0.298, -0.15, -0.012, 0.074, 0.0205], porta: [0.054, 0.156], topo: 0.099 },
  dmr: { rec: [-0.08, 0.176, 0.06, 0.1, 0.0221], gm: [0.182, 0.45, 0.066, 0.102, 0.0221], cor: [-0.298, -0.15, -0.024, 0.092, 0.0176], porta: [0.034, 0.126], baixo: [0.34, 0.462, 0.046], topo: 0.111 },
  sniper: { rec: [-0.084, 0.2, 0.016, 0.06, 0.0241], gm: [0.212, 0.446, 0.028, 0.062, 0.0241], cor: [-0.308, -0.11, -0.036, 0.086, 0.0196], baixo: [0.34, 0.45, 0.026], topo: 0.1 },
  metralhadora: { rec: [-0.095, 0.208, 0.066, 0.1, 0.0291], gm: [0.222, 0.4, 0.062, 0.1, 0.0266], cor: [-0.306, -0.16, -0.022, 0.09, 0.0211], porta: [0.04, 0.16], topo: 0.115 },
  rajada: { rec: [-0.09, 0.144, 0.054, 0.101, 0.0231], gm: [0.162, 0.352, 0.062, 0.1, 0.0266], cor: [-0.294, -0.15, -0.004, 0.094, 0.0191], porta: [0.014, 0.092], topo: 0.113 },
  pistola: { rec: [-0.062, 0.134, 0.041, 0.069, 0.0143], curta: true, topo: 0.073 },
  revolver: { rec: [0.094, 0.224, 0.05, 0.076, 0.0138], curta: true, topo: 0.088 },
};
// carregadores, como em armas3d.js e arsenal.js: comprimento, meia largura, espessura, curvatura
const PENTE = { fuzil: [0.148, 0.032, 0.029, 0.42], smg: [0.18, 0.021, 0.026, 0], compacta: [0.07, 0.019, 0.024, 0], dmr: [0.1, 0.031, 0.028, 0.25], sniper: [0.06, 0.04, 0.03, 0], rajada: [0.14, 0.031, 0.028, 0.5], pistola: [0.085, 0.0175, 0.02, 0] };

// ---------- ferramentas
const leva = ([a, b, c, d], pts) => pts.map(q => [a + (b - a) * q[0], c + (d - c) * q[1], ...(q[2] != null ? [q[2]] : [])]);
// encolhe um contorno por igual (d em metros)
function encolhe(pts, d) {
  const n = pts.length; let ar = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % n]; ar += p[0] * q[1] - q[0] * p[1]; }); const s = ar > 0 ? 1 : -1;
  const no = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [-y / l * s, x / l * s]; };
  return pts.map((p, i) => { const a = no(pts[(i + n - 1) % n], p), b = no(p, pts[(i + 1) % n]), k = Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]); return [p[0] + (a[0] + b[0]) / k * d, p[1] + (a[1] + b[1]) / k * d]; });
}
// corta o contorno na linha f, ficando com o lado pedido (s = 1: da linha para a frente)
function corta(pts, f, s) {
  const sai = []; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], a = (p[0] - f) * s, b = (q[0] - f) * s; if (a >= 0) sai.push([p[0], p[1]]); if (a * b < 0) { const k = a / (a - b); sai.push([f, p[1] + (q[1] - p[1]) * k]); } });
  return sai.length > 2 && Math.max(...sai.map(p => p[0])) - Math.min(...sai.map(p => p[0])) > 0.008 ? sai : null;
}
// painel em dois andares: o de baixo é o filete, o de cima, a chapa. Do lado direito, respeita a janela de ejeção
function painel(p, reg, pts, { z = 0, f = 2, e = 0.0022, borda = 0.0014, sobe = 0.0011, porta = null, furos = [] } = {}) {
  const L = leva(reg, pts);
  for (const s of [-1, 1]) {
    const partes = s > 0 && porta ? [corta(L, porta[0], -1), corta(L, porta[1], 1)].filter(Boolean) : [L];
    for (const c of partes) {
      const dentro = encolhe(c, borda), F = partes.length === 1 ? furos.map(q => leva(reg, q)) : [];
      if (f != null) p.add(perfil(c, e, 0.0005, F.map(q => encolhe(q, borda))), f, [s * (reg[4] + e / 2 - 0.0004), 0, 0]);
      p.add(perfil(f == null ? c : dentro, e, 0.0007, F), z, [s * (reg[4] + e / 2 - 0.0004 + (f == null ? 0 : sobe)), 0, 0]);
    }
  }
}
// fio fino que segue uma linha quebrada ou curva, dos dois lados (ou só no esquerdo, que é o que o jogador vê)
function fio(p, x, pts, larg, zona, { e = 0.0012, porta = null, so = 0, ponta = 1 } = {}) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]], u = b[0] - a[0], v = b[1] - a[1], l = Math.hypot(u, v) || 1, w0 = larg / 2 * (1 - (1 - ponta) * i / (pts.length - 1)), w1 = larg / 2 * (1 - (1 - ponta) * (i + 1) / (pts.length - 1)), nx = -v / l, ny = u / l, ex = u / l * w1 * 0.4, ey = v / l * w1 * 0.4;
    const q = [[a[0] - nx * w0, a[1] - ny * w0], [b[0] - nx * w1 + ex, b[1] - ny * w1 + ey], [b[0] + nx * w1 + ex, b[1] + ny * w1 + ey], [a[0] + nx * w0, a[1] + ny * w0]];
    for (const s of so ? [so] : [-1, 1]) if (s < 0 || !porta || Math.max(a[0], b[0]) < porta[0] || Math.min(a[0], b[0]) > porta[1]) p.add(perfil(q, e, 0), zona, [s * (x + e / 2), 0, 0]);
  }
}
const curva = (pts, n = 14) => new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(q[0], q[1], q[2] || 0))).getPoints(QUAL.leve ? Math.ceil(n / 2) : n).map(v => [v.x, v.y, v.z]);
// chifre ou espinho roliço: engrossa na base e fecha na ponta. pts = [lado, altura, frente]
const chifre = (p, pts, r, zona, n = 12) => { const c = curva(pts, n); for (let i = 0; i < c.length - 1; i++) { const k = q => r * Math.pow(1 - q / (c.length - 1), 0.75) + 0.0004, V = q => [c[q][0], c[q][1], -c[q][2]]; p.add(osso(V(i), V(i + 1), k(i), k(i + 1), QUAL.leve ? 5 : 9), zona); } };
const lamela = (p, zona, larg, pts, ch = 0.0012) => p.add(perfil(pts, larg, ch), zona);   // peça chata no meio da arma
const parafusos = (p, x, l, r = 0.0032, z = 6) => { if (!QUAL.leve) for (const [f, y] of l) nosLados(p, z, x, y, f, () => pino(r, 0.0016)); };
const sorri = (n, f) => Array.from({ length: n }, (_, i) => f(i, i / Math.max(1, n - 1)));
const FURA = r => (r.oca ? [] : null);   // coronha de arame não leva recorte
// serrilha na traseira da coronha (dentes para trás)
const serra = (p, c, n, zona, larg) => { const h = (c[3] - c[2]) / n; for (let i = 0; i < n; i++) lamela(p, zona, larg, [[c[0] + 0.002, c[2] + h * i], [c[0] - 0.009, c[2] + h * (i + 0.42)], [c[0] + 0.002, c[2] + h * (i + 1)]], 0.0008); };
const saiaCano = (p, y, f0, f1, r, zona, seg = 8) => p.add(cano(r, f1 - f0, QUAL.leve ? 6 : seg, r, r * 0.72), zona, [0, y, -(f0 + f1) / 2]);

// ---------- as linhas. Cada uma recebe a peça e as regiões; pistola e revólver (curta) só têm a caixa
const LINHAS = {
  // tático, fosco, quinas vivas e frestas de luz vermelha
  breu(p, r) {
    const { rec, gm, cor, porta } = r;
    painel(p, rec, [[0, 0.1], [0.12, 0], [0.62, 0], [0.7, 0.28], [1, 0.28], [1, 1], [0.36, 1], [0.3, 0.8], [0.06, 0.8], [0, 0.62]], { z: 0, f: 1, porta });
    fio(p, rec[4] + 0.0026, leva(rec, [[0.06, 0.36], [0.24, 0.36], [0.29, 0.6]]), 0.0026, 5); if (!r.curta) fio(p, rec[4] + 0.0026, leva(rec, [[0.76, 0.5], [0.95, 0.5]]), 0.0022, 6, { porta });
    parafusos(p, rec[4] + 0.0028, leva(rec, [[0.42, 0.82], [0.93, 0.82]]), 0.0026, 3);
    if (r.curta) { lamela(p, 2, 0.0036, [[rec[0] + 0.01, r.topo - 0.001], [rec[0] + 0.03, r.topo - 0.001], [rec[0] + 0.026, r.topo + 0.0024], [rec[0] + 0.013, r.topo + 0.0024]]); return; }
    painel(p, gm, [[0, 0.2], [0.34, 0.2], [0.4, 0], [0.92, 0], [1, 0.4], [0.94, 1], [0.1, 1], [0, 0.8]], { z: 1, f: 2, borda: 0.0011 });
    for (const k of [0.16, 0.42, 0.68]) painel(p, gm, [[k, 0.4], [k + 0.17, 0.4], [k + 0.2, 0.84], [k + 0.03, 0.84]], { z: 0, f: null, e: 0.0044 });
    fio(p, gm[4] + 0.0026, leva(gm, [[0.44, 0.17], [0.86, 0.17]]), 0.0022, 5);
    painel(p, cor, [[0, 0.02], [0.24, 0], [0.98, 0.56], [1, 1], [0, 1]], { z: 0, f: 1 }); fio(p, cor[4] + 0.0026, leva(cor, [[0.14, 0.2], [0.14, 0.62], [0.32, 0.82], [0.74, 0.82]]), 0.0028, 5);
    lados(s => p.add(placa([[gm[1] - 0.05, r.topo - 0.006], [gm[1] - 0.004, r.topo - 0.006], [gm[1] - 0.012, r.topo + 0.004], [gm[1] - 0.042, r.topo + 0.004]], 0.005, 0.0014, [], 0.002), 1, [s * (gm[4] - 0.003), 0, 0]));
    if (r.baixo) lamela(p, 1, 0.022, [[r.baixo[0] + 0.03, r.baixo[2] + 0.004], [r.baixo[1], r.baixo[2] + 0.006], [r.baixo[1] - 0.004, r.baixo[2] - 0.008], [r.baixo[0] + 0.05, r.baixo[2] - 0.008]], 0.003);
  },
  // marfim, ouro e veludo: treliça na coronha, coroa e filete em tudo
  majestade(p, r) {
    const { rec, gm, cor, porta } = r;
    painel(p, rec, [[0, 0.24], [0.2, 0], [1, 0], [1, 0.72], [0.9, 1], [0.1, 1], [0, 0.7]], { z: 1, f: 2, porta }); painel(p, rec, [[0.46, 0.3], [0.98, 0.18], [0.98, 0.9], [0.54, 0.9]], { z: 0, f: 2, e: 0.0042, borda: 0.0011, porta });
    fio(p, rec[4] + 0.0026, leva(rec, [[0.06, 0.5], [0.2, 0.26], [0.38, 0.3]]), 0.0017, 2); fio(p, rec[4] + 0.0026, leva(rec, [[0.12, 0.8], [0.24, 0.55], [0.42, 0.6]]), 0.0017, 2);
    if (r.curta) return;
    painel(p, gm, [[0, 0], [0.46, 0.06], [0.86, 0.34], [1.04, 0.86], [0.96, 1], [0, 1]], { z: 6, f: 2 }); painel(p, gm, [[0.04, 0.52], [0.7, 0.6], [0.8, 0.8], [0.04, 0.8]], { z: 8, f: 2, e: 0.0042, borda: 0.001 });
    // capa de veludo escamado por baixo do guarda-mão
    if (r.baixo) for (let i = 0; i < 4; i++) lamela(p, 8, gm[4] * 1.5, [[gm[0] + 0.02 + i * 0.028, gm[2] - 0.006], [gm[0] + 0.06 + i * 0.028, gm[2] - 0.004], [gm[0] + 0.056 + i * 0.028, gm[2] - 0.012 + i * 0.001]], 0.003);
    const c = cor; painel(p, c, [[0, 0], [0.18, 0], [0.94, 0.58], [1, 1], [0, 1]], { z: 1, f: 2, borda: 0.0016, furos: r.oca ? [] : [[[0.12, 0.24], [0.12, 0.62], [0.36, 0.62]], [[0.44, 0.6], [0.2, 0.2], [0.68, 0.58]]] });
    if (!r.oca) fio(p, c[4] + 0.0024, leva(c, [[0.04, 0.72], [0.96, 0.72]]), 0.0022, 2);
    serra(p, c, r.oca ? 4 : 9, 6, 0.026);
    // coroa na ponta: três pontas de ouro abraçando o cano, abaixo da linha de mira
    const y = r.topo - 0.012, f = gm[1]; lados(s => { for (const [k, h] of [[0, 0.012], [0.014, 0.016], [0.028, 0.01]]) lamela(p, 2, 0.003, [[f - 0.034 + k, y], [f - 0.02 + k, y], [f - 0.03 + k, y + h]].map(q => q), 0.0006); p.l[p.l.length - 1].g.translate(s * (gm[4] - 0.004), 0, 0); p.l[p.l.length - 2].g.translate(s * (gm[4] - 0.004), 0, 0); p.l[p.l.length - 3].g.translate(s * (gm[4] - 0.004), 0, 0); });
    if (r.baixo) lamela(p, 2, 0.006, [[r.baixo[1] - 0.05, r.baixo[2] + 0.002], [r.baixo[1] + 0.012, r.baixo[2] + 0.008], [r.baixo[1] + 0.03, r.baixo[2] - 0.004], [r.baixo[1] - 0.01, r.baixo[2] - 0.006]], 0.0018);
  },
  // cobra de fogo: laca vermelha, filigrana de ouro, cabeça de serpente com chifres e olho aceso
  boitata(p, r) {
    const { rec, gm, cor, porta } = r, x = rec[4], f0 = rec[0], L = rec[1] - rec[0], H = rec[3] - rec[2], Y = k => rec[2] + H * k, F = k => f0 + L * k;
    painel(p, rec, [[0, 0.5], [0.14, 0.1], [0.4, 0], [0.62, 0.22], [1, 0.12], [1, 0.8], [0.8, 1], [0.12, 1], [0, 0.86]], { z: 0, f: 2, porta });
    fio(p, x + 0.0026, curva(leva(rec, [[0.03, 0.62], [0.16, 0.34], [0.3, 0.3], [0.36, 0.56], [0.27, 0.68], [0.23, 0.5]])), 0.0019, 2, { ponta: 0.5 });
    if (r.curta) { fio(p, x + 0.0026, curva(leva(rec, [[0.5, 0.3], [0.66, 0.6], [0.82, 0.4], [0.96, 0.6]])), 0.0016, 2); nosLados(p, 5, x + 0.002, Y(0.6), F(0.42), () => pino(0.003, 0.002)); return; }
    // cabeça da cobra sobre a caixa: crânio, olho e dois chifres para trás
    lados(s => {
      const X = s * (x + 0.002), a = porta && s > 0 ? 0.98 : 0.66; p.add(osso([X, Y(0.62), -F(a)], [X, Y(0.5), -(F(a) + 0.03)], 0.0078, 0.0048, 8), 0); p.add(osso([X, Y(0.86), -F(a)], [X, Y(0.68), -(F(a) + 0.026)], 0.0042, 0.0022, 7), 2); p.add(torno([[0, 0.0022], [0.0026, 0.0018], [0.0032, 0]], 10).rotateZ(-s * Math.PI / 2), 5, [X + s * 0.0068, Y(0.66), -(F(a) + 0.008)]);
      chifre(p, [[X, Y(0.86), F(a) - 0.002], [X + s * 0.006, Y(1.06), F(a) - 0.03], [X + s * 0.009, Y(0.92), F(a) - 0.062], [X + s * 0.008, Y(1.16), F(a) - 0.092]], 0.0038, 6); chifre(p, [[X, Y(0.3), F(a) + 0.004], [X + s * 0.007, Y(-0.02), F(a) - 0.014], [X + s * 0.006, Y(0.1), F(a) - 0.04]], 0.0026, 6, 8);
    });
    painel(p, gm, [[0, 0], [0.9, 0], [1, 0.4], [1, 1], [0, 1]], { z: 4, f: 2 }); for (let i = 0; i < 5; i++) { const k = 0.06 + i * 0.18; painel(p, gm, [[k, 0.16], [k + 0.1, 0.08], [k + 0.15, 0.5], [k + 0.1, 0.92], [k, 0.84], [k + 0.05, 0.5]], { z: 0, f: null, e: 0.004 }); }   // escamas
    painel(p, cor, [[0, 0.04], [0.2, 0], [0.94, 0.54], [1, 1], [0, 1]], { z: 0, f: 2, borda: 0.0018 }); fio(p, cor[4] + 0.0026, curva(leva(cor, [[0.08, 0.86], [0.3, 0.8], [0.3, 0.44], [0.12, 0.42], [0.14, 0.62], [0.24, 0.6]])), 0.0022, 2, { ponta: 0.5 }); fio(p, cor[4] + 0.0026, curva(leva(cor, [[0.9, 0.9], [0.62, 0.86], [0.46, 0.66]])), 0.002, 2, { ponta: 0.3 });
    if (r.baixo) for (const k of [0, 1, 2]) chifre(p, [[0, r.baixo[2] + 0.004, r.baixo[0] + 0.02 + k * 0.03], [0, r.baixo[2] - 0.007, r.baixo[0] + 0.03 + k * 0.03], [0, r.baixo[2] - 0.011, r.baixo[0] + 0.048 + k * 0.03]], 0.0036, 2, 6);
  },
  // baile de rua: néon na borda, favo, adesivos e serrilha de aço
  baile(p, r) {
    const { rec, gm, cor, porta } = r;
    painel(p, rec, [[0, 0.3], [0.1, 0], [0.5, 0], [0.58, 0.2], [1, 0.2], [1, 0.86], [0.92, 1], [0.16, 1], [0, 0.76]], { z: 0, f: 5, borda: 0.0012, porta });
    painel(p, rec, [[0.62, 0.34], [0.95, 0.34], [0.95, 0.52], [0.66, 0.52]], { z: 1, f: 8, e: 0.0042, borda: 0.0009, porta });
    if (r.curta) return;
    painel(p, gm, [[0, 0.1], [0.92, 0], [1, 0.36], [0.96, 1], [0, 1]], { z: 1, f: 5, borda: 0.0012 }); const n = gm[1] - gm[0] > 0.17 ? 5 : 3, h = (gm[3] - gm[2]) * 0.3, passo = h * 1.9;
    for (let i = 0; i < n; i++) { const cx = gm[0] + 0.02 + i * passo, cy = (gm[2] + gm[3]) / 2 + 0.002, hx = Array.from({ length: 6 }, (_, k) => [cx + Math.cos(k * 1.0472) * h, cy + Math.sin(k * 1.0472) * h]); lados(s => { p.add(perfil(hx, 0.0032, 0.0006), 8, [s * (gm[4] + 0.0018), 0, 0]); p.add(perfil(encolhe(hx, h * 0.3), 0.0032, 0.0004), i % 2 ? 6 : 0, [s * (gm[4] + 0.0026), 0, 0]); }); }
    painel(p, cor, [[0, 0], [0.16, 0], [0.96, 0.6], [1, 1], [0, 1]], { z: 1, f: 5, borda: 0.0017, furos: r.oca ? [] : [[[0.16, 0.22], [0.16, 0.64], [0.7, 0.64]]] });
    fio(p, cor[4] + 0.0026, leva(cor, [[0.1, 0.84], [0.7, 0.84], [0.8, 0.74]]), 0.0026, 8); serra(p, cor, r.oca ? 4 : 10, 6, 0.012);
    lados(s => { for (let i = 0; i < 3; i++) p.add(placa([[gm[1] - 0.052 + i * 0.016, r.topo - 0.007], [gm[1] - 0.042 + i * 0.016, r.topo - 0.007], [gm[1] - 0.036 + i * 0.016, r.topo + 0.001], [gm[1] - 0.046 + i * 0.016, r.topo + 0.001]], 0.004, 0.001, [], 0.001), i % 2 ? 5 : 8, [s * (gm[4] - 0.002), 0, 0]); });
    if (r.baixo) lamela(p, 8, 0.014, [[r.baixo[0] + 0.02, r.baixo[2] + 0.004], [r.baixo[1], r.baixo[2] + 0.006], [r.baixo[1] + 0.008, r.baixo[2] - 0.004], [r.baixo[0] + 0.05, r.baixo[2] - 0.009]], 0.003);
  },
  // assombração: espinhos, asas de osso e runas acesas
  matinta(p, r) {
    const { rec, gm, cor, porta } = r, x = rec[4];
    painel(p, rec, [[-0.02, 0.4], [0.16, 0], [0.34, 0.16], [0.6, -0.1], [0.74, 0.12], [1.04, 0], [0.96, 0.5], [1.02, 1], [0.7, 0.9], [0.4, 1], [0.1, 0.9]], { z: 0, f: 1, borda: 0.0017, porta });
    fio(p, x + 0.0026, curva(leva(rec, [[0.04, 0.44], [0.16, 0.66], [0.3, 0.42], [0.42, 0.24], [0.52, 0.5]])), 0.0022, 5, { ponta: 0.25 }); fio(p, x + 0.0026, curva(leva(rec, [[0.18, 0.62], [0.28, 0.84], [0.42, 0.72]]), 8), 0.0016, 5, { ponta: 0.25 });
    if (r.curta) { chifre(p, [[0, r.topo - 0.006, rec[0] + 0.012], [0, r.topo + 0.0015, rec[0] - 0.004], [0, r.topo - 0.001, rec[0] - 0.018]], 0.0045, 1, 6); return; }
    painel(p, gm, [[-0.02, 0.2], [0.24, 0], [0.4, 0.2], [0.66, -0.06], [0.8, 0.2], [1.1, 0.3], [0.94, 0.7], [1.06, 1.02], [0, 1]], { z: 6, f: 1, borda: 0.0019 });
    fio(p, gm[4] + 0.0026, curva(leva(gm, [[0.06, 0.56], [0.22, 0.34], [0.38, 0.62], [0.52, 0.78], [0.62, 0.54], [0.8, 0.44]])), 0.0024, 5, { ponta: 0.2 }); fio(p, gm[4] + 0.0026, curva(leva(gm, [[0.36, 0.58], [0.44, 0.36], [0.58, 0.3]]), 8), 0.0017, 5, { ponta: 0.2 });
    painel(p, cor, [[0, 0.1], [0.12, -0.05], [0.3, 0.12], [0.62, 0.3], [0.96, 0.6], [1.02, 1], [0.5, 0.94], [0, 1.02]], { z: 6, f: 1, borda: 0.002 }); fio(p, cor[4] + 0.0026, curva(leva(cor, [[0.08, 0.3], [0.26, 0.44], [0.2, 0.7], [0.44, 0.8], [0.74, 0.76]])), 0.0026, 5, { ponta: 0.2 });
    const esp = (f, y, h, inc, l = 0.012) => lamela(p, 1, 0.009, [[f - l, y], [f + l, y], [f + inc, y - h]], 0.0026);   // espinhos para baixo e para trás
    if (r.baixo) sorri(3, i => esp(r.baixo[0] + 0.03 + i * 0.03, r.baixo[2] + 0.004, 0.02 - i * 0.003, 0.018)); if (!r.oca) { esp(cor[0] + 0.02, cor[2] + 0.006, 0.02, -0.02); esp(cor[0] + 0.07, cor[2] + (cor[3] - cor[2]) * 0.26, 0.018, -0.02); }
    lados(s => { chifre(p, [[s * x, rec[3] - 0.004, rec[0] + 0.02], [s * (x + 0.007), rec[3] + 0.008, rec[0] - 0.006], [s * (x + 0.006), rec[3] + 0.006, rec[0] - 0.034]], 0.0042, 1, 8); chifre(p, [[s * gm[4], gm[3] - 0.006, gm[1] - 0.03], [s * (gm[4] + 0.007), gm[3] + 0.002, gm[1] - 0.002], [s * (gm[4] + 0.002), gm[3] - 0.004, gm[1] + 0.028]], 0.0038, 1, 8); });
  },
  // pista: laranja queimado, entradas de ar, emblema redondo e asas
  estopim(p, r) {
    const { rec, gm, cor, porta } = r;
    painel(p, rec, [[0, 0.3], [0.16, 0], [0.8, 0], [1, 0.3], [1, 1], [0.2, 1], [0, 0.72]], { z: 1, f: 2, porta }); painel(p, rec, [[0.3, 0.12], [0.76, 0.12], [0.96, 0.4], [0.96, 0.62], [0.42, 0.62]], { z: 0, f: null, e: 0.0042, porta });
    const ex = rec[0] + (rec[1] - rec[0]) * (r.curta ? 0.2 : 0.17), ey = rec[2] + (rec[3] - rec[2]) * 0.52, er = (rec[3] - rec[2]) * (r.curta ? 0.3 : 0.3);
    nosLados(p, 2, rec[4] + 0.001, ey, ex, () => pino(er, 0.0036)); nosLados(p, 1, rec[4] + 0.001, ey, ex, () => pino(er * 0.78, 0.0046)); lados(s => { p.add(caixa(0.0016, er * 0.98, er * 0.32, 0.0003), 5, [s * (rec[4] + 0.0056), ey, -ex]); p.add(caixa(0.0016, er * 0.32, er * 0.98, 0.0003), 5, [s * (rec[4] + 0.0056), ey, -ex]); });
    if (r.curta) return;
    painel(p, gm, [[0, 0.05], [0.7, 0], [1.06, 0.6], [0.98, 1], [0, 1]], { z: 0, f: 2 }); for (let i = 0; i < 4; i++) painel(p, gm, [[0.1 + i * 0.15, 0.3], [0.17 + i * 0.15, 0.3], [0.24 + i * 0.15, 0.78], [0.17 + i * 0.15, 0.78]], { z: 4, f: null, e: 0.0038 });
    if (r.baixo) { lamela(p, 0, 0.026, [[gm[0] + 0.02, gm[2] - 0.006], [r.baixo[1] - 0.01, r.baixo[2] + 0.004], [r.baixo[1] + 0.03, r.baixo[2] - 0.001], [r.baixo[1] - 0.03, r.baixo[2] - 0.013], [r.baixo[0], r.baixo[2] - 0.004]], 0.004); lamela(p, 5, 0.028, [[r.baixo[0] + 0.02, r.baixo[2] + 0.0005], [r.baixo[1] - 0.012, r.baixo[2] + 0.0005], [r.baixo[1] - 0.012, r.baixo[2] - 0.0018], [r.baixo[0] + 0.02, r.baixo[2] - 0.0018]], 0.0005); }
    painel(p, cor, [[0, 0.08], [0.16, 0], [0.96, 0.6], [1, 1], [0, 1]], { z: 1, f: 0, borda: 0.004, furos: r.oca ? [] : [[[0.18, 0.28], [0.18, 0.62], [0.62, 0.62]]] }); fio(p, cor[4] + 0.0026, leva(cor, [[0.12, 0.84], [0.88, 0.84]]), 0.0026, 5);
    lados(s => p.add(placa([[rec[0] - 0.004, r.topo - 0.014], [rec[0] + 0.05, r.topo - 0.01], [rec[0] + 0.034, r.topo - 0.002], [rec[0] - 0.02, r.topo + 0.004]], 0.0036, 0.0012, [], 0.002), 0, [s * (rec[4] + 0.0025), 0, 0]));   // asas
  },
};
export const temKit = (kit, id) => !!(LINHAS[kit] && R[id]);
// carenagem da arma: uma malha só, com o mesmo material dela
export function carenagem(kit, id) { const p = new Peca(0.2); LINHAS[kit](p, R[id]); return pondera(p.junta(), 30); }
// lateral do carregador: chapa com filete e um fio de luz, na mesma curva dele. Devolve null se a arma não tem pente assim
export function carenagemPente(kit, id, tipo = 0) {
  const D = PENTE[id]; if (!D) return null; const [L0, w, e, k] = D, L = L0 * (tipo === 1 ? 1.34 : tipo === 2 ? 0.82 : 1), p = new Peca(0.2), N = QUAL.leve ? 3 : 8;
  const fita = (a0, a1, t0, t1, esp, zn, x, dente = 0) => { const A = [], B = []; for (let i = 0; i <= N; i++) { const t = t0 + (t1 - t0) * i / N, a = t * t * k, q = -t * k * 0.6, d = dente && i % 2 ? dente : 0; A.push([a + a0 + d, -t + q * (w - a0) / (2 * w)]); B.unshift([a + a1, -t + q * (w - a1) / (2 * w)]); } lados(s => p.add(perfil([...A, ...B], esp, 0.0005), zn, [s * x, 0, 0])); };
  const z = { breu: [1, 3], majestade: [6, 2], boitata: [4, 2], baile: [0, 5], matinta: [6, 1], estopim: [1, 0] }[kit], t0 = Math.min(0.036, L * 0.4), t1 = L - 0.014;
  fita(w * 0.86, -w * 0.86, t0, t1, 0.0022, z[1], e / 2 + 0.0006); fita(w * 0.86 - 0.002, -w * 0.86 + 0.002, t0 + 0.002, t1 - 0.002, 0.0022, z[0], e / 2 + 0.0015);
  const lx = e / 2 + 0.0028; if (kit === 'majestade' || kit === 'boitata') fita(-w * 0.1, -w * 0.24, t0 + 0.008, t1 - 0.008, 0.0012, 2, lx); else if (kit === 'matinta') { const c = curva([[w * 0.2, -t0 - 0.006], [-w * 0.35 + 0.1 * L * L * k * 4, -(t0 + (t1 - t0) * 0.45)], [w * 0.1 + L * L * k * 0.8, -t1 + 0.01]]); fio(p, lx - 0.0006, c, 0.0026, 5, { ponta: 0.2 }); } else fita(w * 0.5, w * 0.36, t0 + 0.01, t1 - 0.012, 0.0012, 5, lx);
  if (kit === 'matinta' && !QUAL.leve) for (const q of [0.45, 0.72]) { const t = L * q, a = t * t * k + w; lamela(p, 1, 0.008, [[a - 0.004, -t + 0.012], [a - 0.004, -t - 0.012], [a + 0.012, -t - 0.012]], 0.0022); }
  return pondera(p.junta(), 30);
}
// ---------- Pingente: cordão e enfeite pendurados na caixa; viewmodel.js balança. Origem no gancho, pendendo para -Y
const PINGENTE = {
  breu(p) { const h = sorri(6, i => [Math.sin(i * 1.0472) * 0.0145, -0.052 + Math.cos(i * 1.0472) * 0.0145]); p.add(perfil(h, 0.0042, 0.0012), 1); p.add(perfil(encolhe(h, 0.003), 0.005, 0.0005), 2); p.add(perfil([[-0.007, -0.05], [-0.002, -0.05], [0.003, -0.043], [0.008, -0.043], [0.001, -0.055], [0.006, -0.055], [-0.005, -0.063], [-0.001, -0.056], [-0.007, -0.056]], 0.0062, 0), 5); },
  majestade(p) { p.add(perfil([[-0.013, -0.062], [0.013, -0.062], [0.015, -0.042], [0.007, -0.05], [0, -0.037], [-0.007, -0.05], [-0.015, -0.042]], 0.005, 0.0012), 2); for (const [a, b] of [[-0.015, -0.041], [0, -0.036], [0.015, -0.041]]) p.add(torno([[0, 0.0026], [0.002, 0.0014], [0.0026, 0], [0.002, -0.0014], [0, -0.0026]], 8), 6, [0, b, -a]); p.add(caixa(0.0058, 0.003, 0.02, 0.0006), 8, [0, -0.0585, 0]); },
  boitata(p) { p.add(torno([[0, -0.034], [0.0056, -0.036], [0.007, -0.041], [0.0056, -0.046], [0.0066, -0.049], [0.0062, -0.0515]], 12), 2); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; p.add(osso([Math.cos(a) * 0.0045, -0.05, Math.sin(a) * 0.0045], [Math.cos(a) * 0.0078, -0.086 - (i % 3) * 0.003, Math.sin(a) * 0.0078], 0.0021, 0.0014, 5), 9); } },
  baile(p) { p.add(new THREE.TorusGeometry(0.0125, 0.0032, 8, 20).rotateY(Math.PI / 2), 8, [0, -0.05, 0]); p.add(torno([[0, 0.002], [0.0086, 0.002], [0.0086, -0.002], [0, -0.002]], 18).rotateZ(Math.PI / 2), 5, [0, -0.05, 0]); p.add(perfil([[-0.002, -0.056], [0.0045, -0.05], [-0.002, -0.044]], 0.0062, 0), 1); },   // disco com o triângulo de tocar
  matinta(p) { p.add(osso([0, -0.04, 0], [0, -0.049, 0.001], 0.0088, 0.006, 10), 6); chifre(p, [[0, -0.05, 0.004], [0, -0.058, 0.012], [0, -0.07, 0.013]], 0.0034, 1, 7); lados(s => p.add(torno([[0, 0.002], [0.0028, 0.0014], [0.003, 0]], 8).rotateZ(-s * Math.PI / 2), 5, [s * 0.0072, -0.042, -0.004])); for (const i of [-1, 0, 1]) p.add(osso([0, -0.036, 0.004], [i * 0.004, -0.032 + Math.abs(i) * -0.003, 0.018], 0.0026, 0.0006, 5), 1); },   // crânio de pássaro
  estopim(p) { p.add(torno([[0, 0.0], [0.0044, -0.001], [0.0048, -0.006], [0.0064, -0.0085], [0.0064, -0.036], [0.0046, -0.039], [0, -0.0395]], 12), 0, [0, -0.032, 0]); p.add(cano(0.0068, 0.004, 12).rotateX(Math.PI / 2), 2, [0, -0.046, 0]); p.add(cano(0.0068, 0.0024, 12).rotateX(Math.PI / 2), 5, [0, -0.062, 0]); },   // cartuchinho
};
export function pingente(kit, id) {
  const r = R[id], f = PINGENTE[kit]; if (!f || !r) return null; const p = new Peca(0.2);
  p.add(new THREE.TorusGeometry(0.0034, 0.0008, 5, 12).rotateY(Math.PI / 2), 3, [0, -0.002, 0]); for (let i = 0; i < 5; i++) p.add(new THREE.TorusGeometry(0.0026, 0.00075, 5, 10).scale(0.75, 1.2, 1).rotateY(i % 2 ? 0.4 : Math.PI / 2), kit === 'majestade' || kit === 'boitata' ? 2 : 3, [0, -0.0075 - i * 0.0048, 0]);
  f(p); return { g: pondera(p.junta(), 40), pos: r.curta ? [-(r.rec[4] + 0.004), r.rec[2] - 0.004, -(r.rec[1] - 0.012)] : [-(r.rec[4] + 0.008), r.rec[2] + 0.006, -(r.rec[0] + (r.rec[1] - r.rec[0]) * 0.93)] };
}
