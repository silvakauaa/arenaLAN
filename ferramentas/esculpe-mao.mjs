// Mão da 1ª pessoa, esculpida do zero por campos de distância: palma com as três almofadas, dedos com nós e polpas, e por cima uma luva
// sem dedos (pele, unhas e vincos à mostra; dorso aberto com tiras cruzadas, gomos nos nós, faixa no punho). Zonas: 1 malha | 2 rebite | 3 tiras | 4 couro | 7 pele | 8 unha | 9 luz. Grava public/js/maomalha.js.
//   npm i --no-save meshoptimizer && node ferramentas/esculpe-mao.mjs
// Referencial da mão direita: dedos para -Z, dorso para +X (fecham para -X), polegar para +Y. Metros.
import fs from 'node:fs';
import { MeshoptSimplifier as MS } from 'meshoptimizer';
import { esculpe, elip, cap, smin, uni, inter, mais, risca } from './esculpe.mjs';
const { sin, cos, abs, max, min, hypot, sqrt } = Math, G = Math.PI / 180;
const ss = (a, b, x) => { x = max(0, min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const sub = (a, b) => a.map((v, i) => v - b[i]), som = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nor = a => { const l = hypot(...a); return a.map(v => v / l); }, cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ---------- esqueleto: nó, meio, ponta e fim de cada dedo; dorso de cada falange
const DEDO = [
  { m: [0.0335, 0.0045, 0.0330], L: [0.0425, 0.0265, 0.0205], r: [0.0106, 0.0099, 0.0091, 0.0082], abre: 3.5 },
  { m: [0.0352, -0.0180, 0.0290], L: [0.0465, 0.0295, 0.0215], r: [0.0109, 0.0102, 0.0094, 0.0085], abre: 0.5 },
  { m: [0.0335, -0.0400, 0.0340], L: [0.0425, 0.0275, 0.0205], r: [0.0104, 0.0097, 0.0089, 0.0081], abre: -3 },
  { m: [0.0290, -0.0600, 0.0450], L: [0.0335, 0.0205, 0.0185], r: [0.0094, 0.0087, 0.0080, 0.0073], abre: -8 },
];
const CAD = DEDO.map(({ m, L, r, abre }) => { const p = [m], d = []; [12, 27, 40].forEach((g, k) => { const a = g * G, s = abre * G, t = [-sin(a), sin(s) * cos(a), -cos(a) * cos(s)]; p.push(som(p[k], t, L[k])); d.push(nor([cos(a), 0, -sin(a)])); }); return { p, d, r }; });
{ const p = [[0.0195, 0.0020, 0.1060], [0.0065, 0.0290, 0.0715], [-0.0030, 0.0415, 0.0410], [-0.0100, 0.0455, 0.0165]]; CAD.push({ p, d: [[0.35, 0.82, 0.45], [0.40, 0.80, 0.45], [0.36, 0.80, 0.48]], r: [0.0165, 0.0130, 0.0117, 0.0093] }); }
// referencial de cada falange: ponto -> [ao longo, dorso, lado]
const REF = CAD.map(({ p, d }) => [0, 1, 2].map(k => { const t = sub(p[k + 1], p[k]), L = hypot(...t), e = nor(t), x = nor(som(d[k], e, -dot(d[k], e))), y = cruz(e, x), o = p[k]; return { L, f: (X, Y, Z) => { const a = X - o[0], b = Y - o[1], c = Z - o[2]; return [a * e[0] + b * e[1] + c * e[2], a * x[0] + b * x[1] + c * x[2], a * y[0] + b * y[1] + c * y[2]]; } }; }));

// ---------- carne
const dedo = CAD.map(({ p, r }, i) => {
  const fl = [0, 1, 2].map(k => cap(p[k], p[k + 1], r[k], r[k + 1])), no = [1, 2].map(k => elip(p[k], [r[k] * 1.07, r[k] * 1.07, r[k] * 1.05]));
  const R = REF[i][2], polpa = (x, y, z) => { const [s, d, l] = R.f(x, y, z), c = R.L * 0.62; return (hypot((s - c) / 1.45, (d + r[3] * 0.32), l) - r[3] * 0.98) * 0.85; };   // polpa da ponta
  return uni(0.0035, ...fl, ...no, polpa);
});
const punhoC = (x, y, z) => { const a = (x - 0.0262) / 0.86, b = y + 0.0235; return max(hypot(a, b) - (0.0268 + 0.012 * (z - 0.135) ** 2), 0.106 - z, z - 0.152) * 0.9; };
const base = [[0.0275, -0.0060], [0.0290, -0.0190], [0.0275, -0.0325], [0.0245, -0.0440]];
const palma = uni(0.016, ...base.map(([x, y], i) => cap([x, y, 0.122], CAD[i].p[0], 0.0142, 0.0122)), punhoC,
  cap([0.0155, -0.0520, 0.1020], [0.0190, -0.0560, 0.0620], 0.0145, 0.0120),            // lado do mindinho
  cap([0.0165, -0.0010, 0.1030], [0.0110, 0.0190, 0.0790], 0.0165, 0.0135),            // base do polegar
  cap([0.0195, 0.0020, 0.0440], [0.0185, -0.0440, 0.0510], 0.0088, 0.0085));           // almofada debaixo dos nós
const teia = (x, y, z) => hypot((x - 0.0190) / 0.9, (y - 0.0170) * 0.75, (z - 0.0640) * 0.62) - 0.0112;   // pele entre o polegar e o indicador
const mao = (x, y, z) => { const c = palma(x, y, z); let d = smin(smin(c, teia(x, y, z), 0.014), dedo[4](x, y, z), 0.011); for (let i = 0; i < 4; i++) d = min(d, smin(c, dedo[i](x, y, z), 0.0085)); return d; };

// ---------- pele: a mão inteira, com vincos nas juntas e unhas
const P = [], E = 6, add = (zona, f, k = 0.0008) => P.push({ zona, k: k * E, f: (x, y, z) => f(x / E, y / E, z / E) * E });
const unha = i => { const { L, f } = REF[i][2], r = CAD[i].r[3], c = L + r * 0.02, a = r * (i === 4 ? 0.98 : 0.92), b = r * (i === 4 ? 0.82 : 0.74); return (x, y, z) => { const [s, d, l] = f(x, y, z), u = (s - c) / a, v = l / b; return max((Math.pow(u ** 4 + v ** 4, 0.25) - 1) * b, r * 0.22 - d); }; };
const pele = risca(mao, [
  (x, y, z) => { let m = 1; for (let i = 0; i < 5; i++) for (const k of [1, 2]) { const [s, d, l] = REF[i][k].f(x, y, z), r = CAD[i].r[k]; if (abs(s) > 0.008 || abs(l) > r * 1.3) continue; if (d > r * 0.25) { const q = s + l * l * 14 * (s > 0 ? -1 : 1); m = min(m, k === 1 ? abs(abs(q) - 0.0021) : abs(q)); } else if (d < -r * 0.2) m = min(m, abs(s + (k === 1 ? 0.0006 : 0))); } return m; },
], 0.0007, 0.0011);
add(7, risca(pele, [0, 1, 2, 3, 4].map(i => { const u = unha(i); return (x, y, z) => abs(u(x, y, z)); }), 0.0009, 0.0006), 0.0004);
for (let i = 0; i < 5; i++) { const u = unha(i); add(8, inter(0.0005, mais(mao, 0.00055), (x, y, z) => u(x, y, z) + 0.0007), 0.0002); }

// ---------- luva sem dedos: casca justa, bainha grossa em cada dedo, dorso aberto com tiras cruzadas e faixa no punho
const ATE = [0.60, 0.56, 0.60, 0.62].map((k, i) => REF[i][0].L * k);
const alem = (x, y, z) => { const q = [], v = []; for (let i = 0; i < 4; i++) { q.push(dedo[i](x, y, z)); v.push(REF[i][0].f(x, y, z)[0] - ATE[i]); } q.push(dedo[4](x, y, z)); v.push(REF[4][1].f(x, y, z)[0] - REF[4][1].L * 0.22); const m = min(...q); let a = 0, b = 0; q.forEach((d, i) => { const w = Math.exp(-(d - m) / 0.0022); a += w * v[i]; b += w; }); return a / b; };   // quanto passou da bainha (mistura suave entre um dedo e outro)
const xDorso = (x, y, z) => 0.0300 - x + max(0, -y - 0.045) * 0.35;
const CY = -0.0225, CZ = 0.0800, janela = (x, y, z) => { const u = abs(y - CY) / 0.0165, v = abs(z - CZ) / 0.0185; return max((Math.pow(u ** 2.6 + v ** 2.6, 1 / 2.6) - 1) * 0.0165, 0.0295 - x); };   // recorte no dorso
add(1, risca(inter(0.0009, mais(mao, 0.0015), alem, (x, y, z) => -janela(x, y, z)), [
  (x, y, z) => { let m = 1; for (let i = 0; i < 4; i++) { const [s, d, l] = REF[i][0].f(x, y, z); if (s > 0 && s < ATE[i]) m = min(m, abs(abs(l) - CAD[i].r[0] * 0.86) + (abs(d) > 0.006 ? 1 : 0)); } return m; },   // costura na lateral dos dedos
], 0.0006, 0.0008));
add(3, inter(0.0008, mais(mao, 0.0026), alem, (x, y, z) => -0.0030 - alem(x, y, z)), 0.0004);   // bainhas
add(3, inter(0.0008, mais(mao, 0.0025), janela, (x, y, z) => -0.0024 - janela(x, y, z)), 0.0004);   // debrum do recorte
for (const s of [1, -1]) add(3, inter(0.0007, mais(mao, 0.0024), janela, (x, y, z) => abs((y - CY) * 0.76 + s * (z - CZ) * 0.65) - 0.0027), 0.0003);   // tiras em xis
add(2, inter(0.0006, mais(mao, 0.0037), (x, y, z) => hypot(y - CY, z - CZ) - 0.0042, (x, y, z) => 0.028 - x), 0.0002);   // rebite
// couro da palma e da base dos dedos
const dentro = (x, y, z) => x - 0.0215 - 0.10 * max(0, z - 0.09), vinco = [(x, y, z) => hypot(y - 0.0110, z - 0.1080) - 0.0400, (x, y, z) => z - 0.0615 + (y + 0.02) * 0.10, (x, y, z) => (z < 0.0615 ? 1 : y + 0.0290 - (z - 0.06) * 0.12)];
add(4, risca(inter(0.0014, mais(mao, 0.0019), dentro, (x, y, z) => z - 0.1130, (x, y, z) => 0.0360 - z - max(0, -y - 0.045) * 0.6, (x, y, z) => y - 0.0230 + (z < 0.06 ? 0.006 : 0)), vinco, 0.0008, 0.0014));
// guarda dos nós: placa facetada baixa, um gomo por dedo, com um fio de luz
CAD.slice(0, 4).forEach(({ p, r }, i) => {
  const c = p[0], gomo = (g, h) => inter(0.0005, mais(mao, h), xDorso, (x, y, z) => { const a = abs(y - c[1]) , b = z - c[2] - 0.0035; return max(a - r[0] * 0.80 + g, abs(b) - 0.0098 + g, (a * 0.8 + abs(b) * 0.62) - 0.0112 + g); }, (x, y, z) => x - (c[0] + r[0] + h * 0.72) - (y - c[1]) * 0.10);
  add(3, gomo(0, 0.0040), 0.0004); add(9, inter(0.0003, mais(mao, 0.0046), xDorso, (x, y, z) => max(abs(z - c[2] - 0.0035 - abs(y - c[1]) * 0.55) - 0.0013, abs(y - c[1]) - r[0] * 0.62)), 0.0002);
});
// punho: faixa enrolada em duas voltas, ponta solta com etiqueta viva
const faixaP = (z0, inc, larg, alt) => inter(0.0009, mais(mao, alt), (x, y, z) => abs(z - z0 - (y + 0.0235) * inc) - larg);
add(3, faixaP(0.1160, 0.16, 0.0062, 0.0026)); add(4, faixaP(0.1255, -0.12, 0.0068, 0.0032)); add(3, faixaP(0.1360, 0.06, 0.0048, 0.0024));
add(1, inter(0.0009, mais(mao, 0.0048), (x, y, z) => max(abs(z - 0.1250 + (y + 0.0235) * 0.12) - 0.0056, 0.030 - x, y - 0.0040, -0.0400 - y)));
add(9, inter(0.0005, mais(mao, 0.0057), (x, y, z) => max(abs(z - 0.1250 + (y + 0.0235) * 0.12) - 0.0036, 0.030 - x, abs(y + 0.0330) - 0.0022)), 0.0003);

// ---------- pesos: palma 0, dedo i nos ossos 1+3i..3+3i, polegar 13..15
function pesos(p) {
  const q = CAD.map((_, i) => dedo[i](...p)), w = {}, soma = (b, v) => { if (v > 1e-3) w[b] = (w[b] || 0) + v; };
  const c = q.map(v => Math.exp(-max(0, v) / 0.0016)), t = c.reduce((a, b) => a + b, 0) || 1;
  c.forEach((v, i) => {
    v /= t; if (v < 0.02) return; const pol = i === 4, s = REF[i].map(R => R.f(...p)[0]), e = REF[i].map(R => R.L);
    const a = (pol ? ss(-0.004, 0.022, s[0]) : ss(-0.008, 0.012, s[0])) * (1 - ss(0.004, 0.013, q[i])), b = ss(-0.0055, 0.0055, (s[1] + s[0] - e[0]) / 2), d = ss(-0.005, 0.005, (s[2] + s[1] - e[1]) / 2);
    soma(0, v * (1 - a)); soma(1 + i * 3, v * a * (1 - b)); soma(2 + i * 3, v * a * b * (1 - d)); soma(3 + i * 3, v * a * b * d);
  });
  return Object.keys(w).length ? w : { 0: 1 };
}

await MS.ready;
const C = (+process.env.PASSO || 0.00078) * E, { Vs, Is } = esculpe(P, C, [-0.045 * E, -0.085 * E, -0.085 * E], [0.105 * E, 0.150 * E, 0.245 * E]);
for (const v of Vs) v.p = v.p.map(c => c / E);
const n = Vs.length, pos = new Float32Array(n * 3), at = new Float32Array(n * 4); Vs.forEach((v, i) => { pos.set(v.p, i * 3); at.set([...v.n, v.ao], i * 4); });
const [T] = MS.simplifyWithAttributes(Uint32Array.from(Is), pos, 3, at, 4, [0.35, 0.35, 0.35, 0.2], null, (+process.env.ALVO || 16000) * 3, 0.02, []);
const usa = new Map(), t = Uint16Array.from(T, i => { let k = usa.get(i); if (k === undefined) usa.set(i, k = usa.size); return k; }), m = usa.size; if (m > 65535) throw Error('vertices demais');
const p = new Int16Array(m * 3), nn = new Int8Array(m * 3), z = new Uint8Array(m), o = new Uint8Array(m), bi = new Uint8Array(m * 4), bw = new Uint8Array(m * 4);
for (const [i, k] of usa) {
  const v = Vs[i]; v.p.forEach((c, q) => { p[k * 3 + q] = Math.round(c * 1e5); }); const l = hypot(...v.n) || 1; v.n.forEach((c, q) => { nn[k * 3 + q] = Math.round(c / l * 127); }); z[k] = v.zona; o[k] = Math.round(max(0, min(1, (1 - v.ao) * 1.05)) * 255);
  const w = Object.entries(pesos(v.p)).sort((a, b) => b[1] - a[1]).slice(0, 4), s = w.reduce((a, b) => a + b[1], 0); w.forEach(([b, x], q) => { bi[k * 4 + q] = +b; bw[k * 4 + q] = Math.round(x / s * 255); });
}
const b = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64'), f5 = a => a.map(v => +v.toFixed(5));
fs.writeFileSync(new URL('../public/js/maomalha.js', import.meta.url), `// Gerado por ferramentas/esculpe-mao.mjs: a mão deste projeto, esculpida por código.
// p: posições em centésimos de milímetro (Int16); n: normais; z: zona da luva; o: sombra; t: triângulos; i/w: 4 ossos e pesos por vértice.
// J: juntas (p), dorso (d) e raios (r) de cada cadeia em repouso.
export const MAO = { p: '${b(p)}', n: '${b(nn)}', z: '${b(z)}', o: '${b(o)}', t: '${b(t)}', i: '${b(bi)}', w: '${b(bw)}' };
export const J = ${JSON.stringify(CAD.map(c => ({ p: c.p.map(f5), d: c.d.map(f5), r: c.r })))};
`);
console.log('bruto', Is.length / 3, 'final', t.length / 3, 'vertices', m, (fs.statSync(new URL('../public/js/maomalha.js', import.meta.url)).size / 1024 | 0) + ' KB');
