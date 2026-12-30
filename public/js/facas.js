// Facas modeladas por código: Piranha, Karambit, Butterfly e Presas Gêmeas (uma em cada mão). Cada uma tem peças móveis e a própria manobra.
// Referencial da mão: origem na empunhadura, frente -Z, cabo de pé em +Y. O servidor só sabe que é "a faca": o modelo não muda dano nem alcance.
import * as THREE from 'three';
import { Peca, almofada, caixa, perfil, torno } from './forma.js';
import { cabo } from './pecas.js';
import { matPintado } from './skins.js';
import { CAMOS } from '../shared/weapons.js';

// Zonas: 0 lâmina (recebe a pintura) | 1 cabo | 2 detalhe vivo | 3 aço da guarda e da espiga | 4 borracha | 5 luz | 6 fio | 7 rebaixo escuro
const AO = [[0x7f8a96, 0.3, 0.75], [0x1c2025, 0.85], [0xff3b30, 0.4, 0, 2.2], [0xf4f8fa, 0.14, 0.6], [0x14171c, 0.7]];
const PALS = {
  piranha: [[0x46301f, 0.7], [0xc79a4b, 0.32, 0.7], ...AO],      // couro empilhado e latão
  karambit: [[0x23272d, 0.72], [0xd2492a, 0.45], ...AO],         // micarta preta com calço vermelho
  butterfly: [[0x59636f, 0.36, 0.6], [0xc79a4b, 0.32, 0.7], ...AO],   // cabos de titânio, pinos de latão
  gemeas: [[0x2b3038, 0.5, 0.35], [0xc79a4b, 0.32, 0.7], ...AO],
  catavento: [[0x262b36, 0.42, 0.4], [0xffc21f, 0.34, 0.6], AO[0], AO[1], [0x7fe3ff, 0.4, 0, 1.8], AO[3], AO[4]],
};
const roda = (r, cx = 0, cy = 0, n = 22) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
const rasgo = (r, cx, y0, y1, n = 8) => [...Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos(i / n * Math.PI) * r, y1 + Math.sin(i / n * Math.PI) * r]), ...Array.from({ length: n + 1 }, (_, i) => [cx - Math.cos(i / n * Math.PI) * r, y0 - Math.sin(i / n * Math.PI) * r])];
const curva = (pts, n = 9) => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0))).getPoints(n).map(p => [p.x, p.y]);
const pino = (r, e = 0.003) => torno([[0, e], [r * 0.75, e], [r, e * 0.5], [r, 0]], 16).rotateZ(-Math.PI / 2);
const pinos = (p, r, x, f, y, zona = 3) => { for (const s of [1, -1]) p.add(s > 0 ? pino(r) : pino(r).rotateZ(Math.PI), zona, [s * x, y, -f]); };
const geos = {}, geo = (k, fn) => (geos[k] ||= fn());
const mistura = (a, b, k) => a + (b - a) * k, passa = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

// Lâmina de verdade, por seções do dorso ao fio: dorso grosso, contrafio, canaleta, plano, desbaste côncavo e o fio afiado.
// dorso e fio: curvas [frente, altura] da guarda à ponta. As opções são números ou funções de t (0 na guarda, 1 na ponta):
// esp meia espessura | desb quanto da largura é desbastada | contra contrafio no dorso | sulco canaleta (0 a 1) | dente recorte do dorso, em metros
const SEC = [0, 0.05, 0.15, 0.19, 0.3, 0.34, 0.5, 0.75, 0.93, 1];
function lamina(p, dorso, fio, { n = 60, esp = 0.0032, desb = 0.55, contra = 0, sulco = 0, dente = 0, zSulco = 0, fioLiso = 0.07 } = {}) {
  const f = v => (typeof v === 'function' ? v : () => v), A = curva(dorso, n), B = curva(fio, n), [fe, fd, fc, fs, fn] = [esp, desb, contra, sulco, dente].map(f), L = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n, a = A[k], b = B[k], w = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, e = fe(t) * Math.min(1, w / 0.009), d = fd(t), c = fc(t), s = fs(t), r = fn(t) / w, g = 1 - d, af = Math.min(fioLiso, d * 0.5);
    const W = [r, mistura(0.05, 0.3, c), 0, 0, 0, 0, g, g + (1 - af - g) * 0.5, 1 - af, 1]; for (let q = 2; q < 6; q++) W[q] = Math.min(g - 0.001 * (6 - q), Math.max(W[1] + 0.001 * q, SEC[q])); W[1] = Math.max(W[1], r + 0.02);
    const X = [e * mistura(0.72, 0.12, c), e, e, e * (1 - 0.5 * s), e * (1 - 0.5 * s), e, e, e * mistura(1, 0.46, passa(0, 0.3, d)), e * mistura(0.9, 0.2, passa(0, 0.3, d)), e * mistura(0.8, 0.03, passa(0, 0.3, d))];
    L.push(W.map((q, i) => [X[i], mistura(a[1], b[1], q), -mistura(a[0], b[0], q)]));
  }
  const faixas = {}, poe = (z, q, m) => { const o = (faixas[z] ||= { p: [], n: [] }); for (const i of [0, 1, 2, 0, 2, 3]) { o.p.push(...q[i]); o.n.push(...m[i]); } };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cruz = (a, b) => { const v = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  const esp2 = v => [-v[0], v[1], v[2]];
  for (let i = 0; i < 9; i++) {   // cada faixa tem a própria normal na seção (aresta viva) e é lisa no comprimento
    const N = L.map((l, k) => { const u = sub(L[Math.min(n, k + 1)][i], L[Math.max(0, k - 1)][i]), v = sub(l[i + 1], l[i]); let m = cruz(u, v); if (m[0] < 0) m = m.map(x => -x); return m; });
    if (n > 1) N[n] = N[n - 1];
    for (let k = 0; k < n; k++) { const q = [L[k][i], L[k + 1][i], L[k + 1][i + 1], L[k][i + 1]], m = [N[k], N[k + 1], N[k + 1], N[k]], z = i === 8 ? 6 : i === 3 && zSulco ? zSulco : 0;
      const c = cruz(sub(q[1], q[0]), sub(q[2], q[0])), fora = c[0] >= 0; const Q = fora ? q : [...q].reverse(), Mm = fora ? m : [...m].reverse(); poe(z, Q, Mm); poe(z, [...Q].reverse().map(esp2), [...Mm].reverse().map(esp2)); }
  }
  for (let k = 0; k < n; k++) for (const [i, z, sent] of [[0, 0, -1], [9, 6, 1]]) {   // fecha o dorso e o fio
    const a = L[k][i], b = L[k + 1][i]; let q = [a, b, esp2(b), esp2(a)], m = cruz(sub(q[1], q[0]), sub(q[2], q[0])); const o = sub(L[k][9], L[k][0]); if ((m[1] * o[1] + m[2] * o[2]) * sent < 0) { q = q.reverse(); m = m.map(x => -x); } poe(z, q, [m, m, m, m]);
  }
  for (const z in faixas) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(faixas[z].p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(faixas[z].n, 3)); p.add(g, +z); }
}
// espiga: a chapa de aço que atravessa o cabo e aparece na emenda das duas talas
const espiga = (p, linhas, sobra = 0.0011, larg = 0.0052) => p.add(perfil([...curva(linhas.map(l => [l[1] - sobra, l[0]]), 20), ...curva([...linhas].reverse().map(l => [l[2] + sobra, l[0]]), 20)], larg, 0.0007), 3);
const serra = (y, passo) => { const k = ((y / passo) % 1 + 1) % 1; return k < 0.72 ? k / 0.72 : (1 - k) / 0.28; };

// ---------- Piranha: faca de combate, ponta caída (clip), canaleta, serra no dorso e cabo de anéis de couro
function piranha() {
  const p = new Peca(0.1);
  lamina(p, [[-0.019, 0.026], [-0.0195, 0.07], [-0.0195, 0.115], [-0.019, 0.155], [-0.0105, 0.193], [0.0035, 0.232]], [[0.0145, 0.026], [0.015, 0.07], [0.0158, 0.115], [0.0168, 0.155], [0.0145, 0.196], [0.0045, 0.2325]],
    { n: 96, esp: t => mistura(0.0034, 0.0016, t * t), desb: t => mistura(0.05, 0.5, passa(0.055, 0.1, t)), contra: t => passa(0.63, 0.7, t), sulco: t => passa(0.1, 0.15, t) * (1 - passa(0.54, 0.6, t)), dente: t => (t > 0.13 && t < 0.5 ? serra(t - 0.13, 0.37 / 9) * 0.0036 : 0) });
  p.add(almofada(0.02, 0.0085, 0.058, 0.0036, [1, 1], 3), 3, [0, 0.0225, 0.0015]);   // guarda
  p.add(almofada(0.0235, 0.004, 0.036, 0.0016), 2, [0, 0.0165, 0.002]);
  cabo(p, [[0.015, -0.0165, 0.0135, 0.0112], [-0.005, -0.0168, 0.0148, 0.0122], [-0.035, -0.0172, 0.0168, 0.0132], [-0.062, -0.0168, 0.0152, 0.0125], [-0.084, -0.0162, 0.0138, 0.0116]], 1, { n: 104, ex: 2.3, onda: y => -0.0011 * Math.pow(Math.abs(Math.cos(y * Math.PI / 0.0082)), 14) });
  p.add(almofada(0.0245, 0.0038, 0.034, 0.0016), 2, [0, -0.0852, 0.0012]);
  cabo(p, [[-0.086, -0.0172, 0.0148, 0.0125], [-0.092, -0.018, 0.0156, 0.0132], [-0.099, -0.0172, 0.0148, 0.0124], [-0.1035, -0.012, 0.0096, 0.008]], 3, { n: 14, ex: 2.6 });   // pomo
  return p.junta().rotateX(-Math.PI / 2);
}
// ---------- Karambit: garra de fio interno, espiga inteira até a argola
const ARGOLA = [0.006, -0.1];
function karambit() {
  const p = new Peca(0.1);
  lamina(p, [[-0.0135, 0.012], [-0.0155, 0.04], [-0.0105, 0.072], [0.0065, 0.101], [0.0345, 0.119], [0.0735, 0.1205]], [[0.0145, 0.012], [0.0165, 0.036], [0.0195, 0.0555], [0.0295, 0.0765], [0.0475, 0.0965], [0.074, 0.1195]],
    { n: 84, esp: t => mistura(0.0032, 0.0014, t * t), desb: t => mistura(0.04, 0.58, passa(0.1, 0.17, t)), contra: t => passa(0.42, 0.55, t), sulco: t => passa(0.16, 0.22, t) * (1 - passa(0.5, 0.58, t)) * 0.8, dente: t => (t > 0.06 && t < 0.3 ? serra(t, 0.024) * 0.0011 : 0), zSulco: 0 });
  const L = [[0.018, -0.0145, 0.0155, 0.0082], [0.008, -0.0148, 0.0172, 0.0096], [-0.012, -0.013, 0.0128, 0.0106], [-0.03, -0.0138, 0.0158, 0.0109], [-0.05, -0.0146, 0.0118, 0.0108], [-0.068, -0.0128, 0.0138, 0.01], [-0.083, -0.0085, 0.0145, 0.0082]];
  espiga(p, L, 0.0012, 0.0056); p.add(perfil([...curva(L.map(l => [l[1] - 0.0002, l[0]]), 20), ...curva([...L].reverse().map(l => [l[2] + 0.0002, l[0]]), 20)], 0.0082, 0.0006), 2);   // calço colorido entre a espiga e as talas
  for (const s of [1, -1]) { const q = new Peca(0.1); cabo(q, L.map(([y, a, b, w]) => [y, a + 0.0004, b - 0.0004, w]), 1, { n: 78, ex: 2.6, onda: y => (y < -0.002 && y > -0.076 ? -0.0006 * Math.pow(Math.abs(Math.cos(y * Math.PI / 0.0061)), 10) : 0) });
    for (const it of q.l) { const P = it.g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getX(i) * s < 0.0038) P.setX(i, s * 0.0038); p.l.push(it); } }
  p.add(new THREE.TorusGeometry(0.0186, 0.0043, 12, 40).rotateY(Math.PI / 2), 3, [0, ARGOLA[1], -ARGOLA[0]]);
  pinos(p, 0.0036, 0.0098, 0, -0.012, 3); pinos(p, 0.0036, 0.0098, -0.001, -0.06, 3);
  return p.junta();
}
// ---------- Butterfly: lâmina e dois cabos, cada um no seu pino
const PINO = 0.0086;
function laminaB() {
  const p = new Peca(0.1);
  lamina(p, [[-0.0108, 0.009], [-0.0108, 0.04], [-0.0108, 0.07], [-0.0068, 0.092], [0.0012, 0.1115]], [[0.0105, 0.009], [0.0105, 0.04], [0.0112, 0.07], [0.0098, 0.092], [0.0016, 0.112]],
    { n: 72, esp: t => mistura(0.0029, 0.0014, t * t), desb: t => mistura(0.04, 0.55, passa(0.09, 0.16, t)), contra: t => passa(0.5, 0.66, t), sulco: t => passa(0.17, 0.22, t) * (1 - passa(0.56, 0.62, t)) });
  p.add(perfil([[-0.0118, -0.0065], [-0.0118, 0.0065], [-0.0108, 0.0105], [0.0106, 0.0105], [0.0118, 0.0065], [0.0118, -0.0065], [0.006, -0.0085], [-0.006, -0.0085]], 0.0058, 0.0009), 0);   // espiga com os batentes
  pinos(p, 0.0021, 0.0026, 0, 0.0046, 2); pinos(p, 0.0021, 0.0026, 0, -0.0052, 2);
  return p.junta();
}
// cabo em canal (duas talas vazadas com espaçador), pendurado do pino em y = 0
function caboB(lado) {
  const p = new Peca(0.1), w = 0.0078, borda = [[-w, 0.004], [-w * 0.6, 0.0078], [w * 0.6, 0.0078], [w, 0.004], [w * 0.98, -0.012], [w * 0.78, -0.03], [w * 0.92, -0.056], [w * 0.8, -0.082], [w * 1.06, -0.108], [w * 0.92, -0.1165], [w * 0.4, -0.1195], [-w * 0.8, -0.1195], [-w, -0.116]];
  const furos = [rasgo(0.0029, -0.0008, -0.031, -0.017), rasgo(0.0029, -0.0008, -0.056, -0.042), rasgo(0.0029, -0.0008, -0.081, -0.067), rasgo(0.0027, -0.0006, -0.1, -0.092)];
  const vira = l => l.map(([a, b]) => [a * lado, b]);
  for (const s of [1, -1]) p.add(perfil(vira(borda), 0.0044, 0.0012, furos.map(vira)), 1, [s * 0.0056, 0, 0]);
  p.add(caixa(0.0074, 0.0085, 0.0128, 0.0014), 7, [0, -0.1135, 0]); p.add(caixa(0.0068, 0.09, 0.0024, 0.0008), 7, [0, -0.06, lado * 0.0058]);
  pinos(p, 0.0046, 0.0076, 0, 0, 2); pinos(p, 0.0022, 0.0076, 0, -0.1125, 2);
  if (lado > 0) { p.add(perfil([[-0.0024, -0.116], [0.0024, -0.116], [0.0026, -0.127], [0.0046, -0.1305], [0.0036, -0.134], [-0.0036, -0.134], [-0.0046, -0.1305], [-0.0026, -0.127]], 0.0048, 0.001), 3); }   // trava
  return p.junta();
}

// ---------- Presas Gêmeas: lâmina recurva de presa, com um filete de luz na canaleta, e guarda de soco protegendo os dedos
function presa() {
  const p = new Peca(0.1);
  lamina(p, [[-0.015, 0.012], [-0.0195, 0.046], [-0.0165, 0.084], [-0.0015, 0.123], [0.037, 0.1625]], [[0.0165, 0.012], [0.0205, 0.043], [0.0145, 0.077], [0.0195, 0.115], [0.0375, 0.162]],
    { n: 96, esp: t => mistura(0.0036, 0.0015, t * t), desb: t => mistura(0.04, 0.52, passa(0.09, 0.15, t)), contra: t => passa(0.5, 0.62, t), sulco: t => passa(0.12, 0.17, t) * (1 - passa(0.6, 0.68, t)), dente: t => (t > 0.16 && t < 0.4 ? serra(t - 0.16, 0.06) * 0.0032 : 0) });
  p.add(perfil([...curva([[-0.0086, 0.034], [-0.0089, 0.06], [-0.0048, 0.09]], 12), ...curva([[-0.0034, 0.0895], [-0.0072, 0.06], [-0.0068, 0.034]], 12)], 0.0054, 0.0004), 5);
  p.add(perfil([...curva([[-0.021, 0.008], [0.012, 0.0045], [0.049, 0.004]], 10), ...curva([[0.051, 0.011], [0.026, 0.0165], [0.0, 0.0175], [-0.021, 0.0205], [-0.0245, 0.0145]], 14)], 0.0185, 0.0042), 3);   // guarda
  // arco de soco: barra curva com três nós, por fora dos dedos
  p.add(perfil([...curva([[0.0405, 0.009], [0.0436, -0.012], [0.044, -0.038], [0.0425, -0.064], [0.034, -0.082], [0.012, -0.0885]], 22), ...curva([[0.012, -0.0975], [0.04, -0.0905], [0.0515, -0.07], [0.0572, -0.058], [0.0532, -0.047], [0.0582, -0.034], [0.0538, -0.022], [0.0572, -0.009], [0.0505, 0.009]], 40)], 0.0128, 0.0036), 1);
  const L = [[0.012, -0.0145, 0.0145, 0.0098], [-0.01, -0.0132, 0.016, 0.0109], [-0.028, -0.0128, 0.0122, 0.0112], [-0.046, -0.0148, 0.0156, 0.0114], [-0.064, -0.0138, 0.0118, 0.0109], [-0.088, -0.0112, 0.0142, 0.0098]];
  cabo(p, L, 4, { n: 92, ex: 2.6, onda: y => (y < 0.002 && y > -0.08 ? -0.0008 * Math.pow(Math.abs(Math.cos(y * Math.PI / 0.0068)), 10) : 0) }); espiga(p, L, 0.0007, 0.0052);
  cabo(p, [[-0.084, -0.0128, 0.0148, 0.0108], [-0.092, -0.013, 0.0145, 0.0108], [-0.104, -0.0068, 0.0085, 0.0068], [-0.118, 0.0, 0.0018, 0.001]], 3, { n: 18, ex: 2.4 });   // pomo em ponta
  pinos(p, 0.0034, 0.0104, 0, -0.004, 2); pinos(p, 0.0034, 0.0104, 0, -0.074, 2);
  return p.junta();
}

// ---------- Cata-vento: duas lâminas facetadas presas a uma argola no meio. O indicador passa pela argola e a faca inteira roda nele
function catavento() {
  const p = new Peca(0.1);
  // lâmina grande, para o lado do polegar: folha larga que afina de repente
  lamina(p, [[-0.0125, -0.0215], [-0.0165, -0.05], [-0.0195, -0.09], [-0.0125, -0.134], [0.004, -0.182]], [[0.0125, -0.0215], [0.0125, -0.05], [0.0175, -0.082], [0.0165, -0.13], [0.0048, -0.182]],
    { n: 70, esp: t => mistura(0.0038, 0.0014, t * t), desb: t => mistura(0.06, 0.62, passa(0.08, 0.2, t)), contra: t => passa(0.3, 0.5, t), sulco: t => passa(0.1, 0.15, t) * (1 - passa(0.62, 0.7, t)), zSulco: 5, dente: t => (t > 0.1 && t < 0.3 ? serra(t - 0.1, 0.1) * 0.0034 : 0) });
  // lâmina curta, para o lado do mindinho
  lamina(p, [[0.0105, 0.108], [0.0155, 0.128], [0.0085, 0.152], [-0.0035, 0.176]], [[-0.0105, 0.108], [-0.0115, 0.126], [-0.0115, 0.146], [-0.0042, 0.176]],
    { n: 40, esp: t => mistura(0.0034, 0.0013, t * t), desb: t => mistura(0.06, 0.6, passa(0.08, 0.24, t)), contra: t => passa(0.4, 0.6, t), sulco: t => passa(0.14, 0.2, t) * (1 - passa(0.5, 0.6, t)), zSulco: 5 });
  const aro = (r, t, z) => p.add(new THREE.TorusGeometry(r, t, 12, 44).rotateY(Math.PI / 2), z); aro(0.0187, 0.0046, 3); aro(0.0187, 0.0014, 5); for (const s of [1, -1]) p.add(new THREE.TorusGeometry(0.0187, 0.0016, 6, 44).rotateY(Math.PI / 2), 2, [s * 0.0042, 0, 0]);
  const L = [[0.021, -0.0098, 0.0098, 0.0072], [0.032, -0.0108, 0.0112, 0.0092], [0.05, -0.0118, 0.0122, 0.0102], [0.07, -0.0112, 0.0116, 0.01], [0.088, -0.012, 0.0124, 0.0096], [0.101, -0.0132, 0.0134, 0.0084]].map(([y, a, b, w]) => [y, a, b, w]);
  cabo(p, L, 1, { n: 66, ex: 3.4, onda: y => (y > 0.034 && y < 0.094 ? -0.0008 * Math.pow(Math.abs(Math.cos(y * Math.PI / 0.0098)), 6) : 0) }); espiga(p, L, 0.0009, 0.005);
  for (const s of [1, -1]) p.add(perfil([[-0.0026, 0.038], [0.0026, 0.038], [0.0036, 0.062], [0.0026, 0.09], [-0.0026, 0.09], [-0.0036, 0.062]], 0.002, 0.0006), 2, [s * 0.0098, 0, 0]);
  p.add(perfil([[-0.0165, 0.1], [0.0165, 0.1], [0.021, 0.1085], [0.013, 0.1125], [-0.013, 0.1125], [-0.021, 0.1085]], 0.0135, 0.003), 3);
  p.add(perfil([[-0.0135, -0.0185], [0.0135, -0.0185], [0.0225, -0.0275], [0.012, -0.027], [-0.012, -0.027], [-0.0225, -0.0275]], 0.012, 0.0026), 3);
  return p.junta();
}

// passa pelos quadros-chave sem parar em cada um e sem passar do ponto (cúbica monótona)
const trilho = (tr, t) => { const n = tr.length; let i = 0; while (i < n - 2 && t >= tr[i + 1][0]) i++; return monotona(tr, i, t, 1); };
export function monotona(tr, i, t, j) {
  const n = tr.length, inc = q => (tr[q + 1][j] - tr[q][j]) / (tr[q + 1][0] - tr[q][0]), tan = q => { if (q <= 0 || q >= n - 1) return 0; const a = inc(q - 1), b = inc(q); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const a = tr[i], b = tr[i + 1], h = b[0] - a[0], k = Math.max(0, Math.min(1, (t - a[0]) / h)), k2 = k * k, k3 = k2 * k;
  return (2 * k3 - 3 * k2 + 1) * a[j] + (k3 - 2 * k2 + k) * h * tan(i) + (3 * k2 - 2 * k3) * b[j] + (k3 - k2) * h * tan(i + 1);
}
// a mesma trilha sem parar em cada quadro-chave: a velocidade é contínua e o gesto toma impulso antes e passa um pouco depois
const embala = (tr, t) => { const n = tr.length; let i = 0; while (i < n - 2 && t >= tr[i + 1][0]) i++; const a = tr[i], b = tr[i + 1], z = tr[i - 1], c = tr[i + 2], h = b[0] - a[0], k = Math.max(0, Math.min(1, (t - a[0]) / h)), k2 = k * k, k3 = k2 * k, ma = z ? (b[1] - z[1]) / (b[0] - z[0]) * h * 0.8 : 0, mb = c ? (c[1] - a[1]) / (c[0] - a[0]) * h * 0.8 : 0; return (2 * k3 - 3 * k2 + 1) * a[1] + (k3 - 2 * k2 + k) * ma + (3 * k2 - 2 * k3) * b[1] + (k3 - k2) * mb; };
const VOLTA = Math.PI * 2;
// manobras: solta = faca fora do punho (0 a 1); giro = voltas; abre = butterfly aberta (1) ou fechada (0); alto = quanto ela sobe quando é jogada
const MANOBRA = {
  piranha: { saca: { solta: [[0, 0], [0.24, 0], [0.33, 1], [0.58, 1], [0.67, 0], [1, 0]], giro: [[0, 0], [0.26, 0], [0.66, 1], [1, 1]], alto: [[0, 0], [0.26, 0], [0.45, 0.1], [0.65, 0], [1, 0]] }, mostra: { solta: [[0, 0], [0.3, 0], [0.38, 1], [0.62, 1], [0.7, 0], [1, 0]], giro: [[0, 0], [0.34, 0], [0.68, 2], [1, 2]] } },
  karambit: { saca: { solta: [[0, 1], [0.64, 1], [0.8, 0], [1, 0]], giro: [[0, -4], [0.28, -2.3], [0.54, -0.8], [0.78, 0], [1, 0]] }, mostra: { solta: [[0, 0], [0.12, 0], [0.22, 1], [0.8, 1], [0.92, 0], [1, 0]], giro: [[0, 0], [0.14, 0], [0.42, 3], [0.5, 2.85], [0.84, -1], [1, -1]] } },
  butterfly: { saca: { solta: [[0, 1], [0.7, 1], [0.86, 0], [1, 0]], giro: [[0, 0], [0.34, 0], [0.6, 1], [1, 1]], abre: [[0, 0], [0.2, 1], [0.38, 0], [0.56, 1], [0.67, 0.4], [0.8, 1], [1, 1]], alto: [[0, 0], [0.36, 0], [0.48, 0.05], [0.62, 0], [1, 0]] },
    mostra: { solta: [[0, 0], [0.1, 1], [0.86, 1], [0.96, 0], [1, 0]], giro: [[0, 0], [0.36, 0], [0.58, 1], [1, 1]], abre: [[0, 1], [0.1, 1], [0.24, 0], [0.36, 1], [0.58, 1], [0.7, 0], [0.82, 1], [1, 1]] } },
};
MANOBRA.gemeas = { saca: { solta: [[0, 0], [0.3, 0], [0.39, 1], [0.64, 1], [0.77, 0], [1, 0]], giro: [[0, 0], [0.3, 0], [0.76, 2], [1, 2]], alto: [[0, 0], [0.32, 0], [0.52, 0.035], [0.74, 0], [1, 0]] }, mostra: { solta: [[0, 0], [0.3, 0], [0.37, 1], [0.7, 1], [0.79, 0], [1, 0]], giro: [[0, 0], [0.32, 0], [0.54, 2], [0.76, 3], [1, 3]] } };
MANOBRA.catavento = { saca: { solta: [[0, 1], [0.7, 1], [0.84, 0], [1, 0]], giro: [[0, -5], [0.26, -3], [0.54, -1.1], [0.82, 0], [1, 0]] }, mostra: { solta: [[0, 0], [0.08, 0], [0.16, 1], [0.86, 1], [0.94, 0], [1, 0]], giro: [[0, 0], [0.1, 0], [0.3, 2.4], [0.44, 4.6], [0.52, 4.9], [0.6, 4.1], [0.74, 1.6], [0.88, 0], [1, 0]] } };
const IDS = ['piranha', 'karambit', 'butterfly', 'gemeas', 'catavento'], EX = new THREE.Vector3(1, 0, 0), EZ = new THREE.Vector3(0, 0, 1), EY = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Quaternion(), _b = new THREE.Quaternion();

export function montaFaca(cm = 0, f = 0) {
  const id = IDS[f] || IDS[0], camo = CAMOS[cm] || CAMOS[0];
  const m = matPintado(camo.color != null ? camo : { pat: 'solido', cols: [0xc3ccd3], metal: 0.6 }, camo.pal ? [...camo.pal.slice(0, 5), AO[3], AO[4]] : PALS[id], { aspereza: 0.34, vfx: true });
  const raiz = new THREE.Group(), eixo = new THREE.Group(), conj = new THREE.Group(); raiz.add(eixo); eixo.add(conj);
  let lam = null, cabo2 = null, base = new THREE.Quaternion(), pSegura = new THREE.Vector3(), pSolta = new THREE.Vector3(), qSolta = new THREE.Quaternion(), eixoGiro = EZ;
  if (id === 'piranha') {
    const o = new THREE.Mesh(geo('piranha', piranha), m); conj.add(o);
    pSegura.set(0.003, 0.03, 0); pSolta.set(0.004, 0.1, -0.02); base.setFromAxisAngle(EX, 1.42);   // cabo de pé dentro do punho, lâmina para cima
    qSolta.copy(base); eixoGiro = EX;
  } else if (id === 'karambit') {   // gira em volta da argola, com o indicador passando por dentro dela
    const o = new THREE.Mesh(geo('karambit', karambit), m); conj.add(o); o.position.set(0, -ARGOLA[1], ARGOLA[0]);
    pSegura.set(0.002, ARGOLA[1] + 0.012, -ARGOLA[0] + 0.004); pSolta.set(0.03, 0.012, -0.074); base.setFromAxisAngle(EX, -0.14); qSolta.setFromAxisAngle(EY, Math.PI / 2);
  } else if (id === 'catavento') {   // gira em volta da argola do meio
    conj.add(new THREE.Mesh(geo('catavento', catavento), m)); pSegura.set(0.002, 0.03, -0.004); pSolta.set(0.03, 0.012, -0.074); base.setFromAxisAngle(EX, 2.9); qSolta.setFromAxisAngle(EY, Math.PI / 2);
  } else if (id === 'gemeas') {
    conj.add(new THREE.Mesh(geo('presa', presa), m)); pSegura.set(0.003, 0.036, -0.004); pSolta.set(0.002, 0.05, -0.036); base.setFromAxisAngle(EX, -0.2); qSolta.setFromAxisAngle(EY, 0.2); eixoGiro = EX;
  } else {
    const c1 = new THREE.Mesh(geo('cabo1', () => caboB(-1)), m), c2 = new THREE.Mesh(geo('cabo2', () => caboB(1)), m), l = new THREE.Mesh(geo('laminaB', laminaB), m);
    lam = new THREE.Group(); cabo2 = new THREE.Group(); c1.position.z = PINO; lam.position.z = PINO; l.position.z = -PINO; cabo2.position.z = -2 * PINO;
    cabo2.add(c2); lam.add(l, cabo2); conj.add(c1, lam);
    pSegura.set(0.003, 0.026, -0.006); pSolta.set(-0.006, 0.066, -0.026); base.setFromAxisAngle(EX, -0.14); qSolta.setFromAxisAngle(EY, 0.55);
  }
  const u = raiz.userData;
  // a segunda lâmina é uma cópia com eixo próprio: na 1ª pessoa vai na mão esquerda (viewmodel.js), na 3ª segue o osso dela (rig.js)
  const par = id === 'gemeas' ? new THREE.Group() : null, eixo2 = par && new THREE.Group(); if (par) { par.add(eixo2); eixo2.add(new THREE.Mesh(geo('presa', presa), m)); par.userData.posa = () => {}; }
  // k de 0 a 1 percorre a manobra; tipo: 'saca' ou 'mostra'. Fora disso (k = 1) a faca fica firme no punho.
  u.posa = (k, tipo = 'mostra') => {
    const mn = MANOBRA[id][tipo], s = k >= 1 ? 0 : trilho(mn.solta, k), g = k >= 1 ? 0 : embala(mn.giro, k) * VOLTA, ab = k >= 1 || !mn.abre ? 1 : Math.max(-0.02, Math.min(1.02, embala(mn.abre, k)));
    eixo.position.lerpVectors(pSegura, pSolta, s); if (mn.alto && k < 1) eixo.position.y += Math.max(0, trilho(mn.alto, k));
    eixo.quaternion.slerpQuaternions(base, qSolta, s); _a.setFromAxisAngle(eixoGiro, g); eixo.quaternion.premultiply(_a);
    if (u.inclina) eixo.quaternion.premultiply(_b.setFromAxisAngle(EX, u.inclina * (1 - s)));
    if (lam) lam.rotation.x = cabo2.rotation.x = (1 - ab) * Math.PI;
    if (par) {   // a esquerda faz a mesma manobra um tempo depois
      const k2 = k >= 1 ? 1 : Math.max(0, k - (tipo === 'saca' ? 0.06 : 0.045)), s2 = k2 >= 1 ? 0 : trilho(mn.solta, k2), g2 = k2 >= 1 ? 0 : embala(mn.giro, k2) * VOLTA;
      eixo2.position.lerpVectors(pSegura, pSolta, s2); if (mn.alto && k2 < 1) eixo2.position.y += Math.max(0, trilho(mn.alto, k2)); eixo2.quaternion.slerpQuaternions(base, qSolta, s2).premultiply(_a.setFromAxisAngle(EX, g2)); if (u.inclina) eixo2.quaternion.premultiply(_b.setFromAxisAngle(EX, u.inclina * (1 - s2))); u.solta2 = s2;
    }
    u.solta = s; u.giro = g;
  };
  u.pts = { fore: [0, -0.05, 0.03], muzzle: [0, 0.08, -0.12], sight: [0, 0.03, 0], mag: [0, 0, 0], port: [0, 0, 0] };
  Object.assign(u, { mats: [m], len: 0.32, pistola: true, faca: IDS.indexOf(id), inclina: 0, eixo, eixo2, par, noDedo: id === 'karambit' || id === 'catavento', rastro: id === 'karambit' ? { r0: 0.1, r1: 0.232, ang: [1.27] } : id === 'catavento' ? { r0: 0.045, r1: 0.183, ang: [-1.55, 1.59] } : null });   // karambit: a 1ª pessoa prende a argola no indicador
  u.posa(1);
  return raiz;
}
