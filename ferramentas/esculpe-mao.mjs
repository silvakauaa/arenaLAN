// Mão da 1ª pessoa, esculpida do zero por campos de distância: palma com as três almofadas, dedos com nós e polpas, e por cima uma luva
// tática (couro na palma e nas pontas, placas nos nós e nas falanges, tira no punho). Grava public/js/maomalha.js.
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

// ---------- luva
const P = [], E = 6, add = (zona, f, k = 0.0008) => P.push({ zona, k: k * E, f: (x, y, z) => f(x / E, y / E, z / E) * E });
// tecido: uma dobra larga atrás de cada junta e o vinco da palma do dedo
add(1, risca(mao, [0, 1, 2, 3].map(i => (x, y, z) => { let m = 1; for (const k of [1, 2]) { const [s, d] = REF[i][k].f(x, y, z); if (abs(s) < 0.006) m = min(m, d > 0.003 ? abs(abs(s) - 0.0026) : d < -0.003 ? abs(s) : 1); } return m; }), 0.0008, 0.0010));
// couro da palma em três almofadas, com os vincos entre elas
const dentro = (x, y, z) => x - 0.0215 - 0.10 * max(0, z - 0.09);
const vinco = [(x, y, z) => hypot(y - 0.0110, z - 0.1080) - 0.0400, (x, y, z) => z - 0.0615 + (y + 0.02) * 0.10, (x, y, z) => (z < 0.0615 ? 1 : y + 0.0290 - (z - 0.06) * 0.12)];
add(4, risca(inter(0.0015, mais(mao, 0.0017), dentro, (x, y, z) => z - 0.1130, (x, y, z) => 0.0360 - z - max(0, -y - 0.045) * 0.6, (x, y, z) => y - 0.0230 + (z < 0.06 ? 0.006 : 0)), vinco, 0.0009, 0.0020));
// couro por dentro dos dedos e nas pontas; placas por cima das falanges
CAD.forEach(({ r }, i) => REF[i].forEach(({ L, f }, k) => {
  const corpo = dedo[i];
  if (i < 4 || k) add(4, inter(0.0012, mais(corpo, 0.0014), (x, y, z) => { const [s, d] = f(x, y, z); return max(d + r[k] * (k === 2 ? 0.05 : 0.38), (k ? 0.0032 : i === 4 ? 0.006 : 0.014) - s, s - L + (k === 2 ? -0.02 : 0.0032)); }));
  if (k === 2) add(4, inter(0.0012, mais(corpo, 0.0016), (x, y, z) => { const [s, d] = f(x, y, z); return L * 0.34 + max(0, d) * 0.4 - s; }));
  else if (i < 4 || k) {
    const c = L * (k ? 0.50 : 0.60), a = L * (k ? 0.27 : 0.25);
    add(3, inter(0.0014, mais(corpo, 0.0026), (x, y, z) => { const [s, d, l] = f(x, y, z), q = max(0, abs(s - c) - a * 0.6); return max(abs(s - c) - a, abs(l) - r[k] * 0.74 + q * 0.35, r[k] * 0.30 - d); }));
    if (!k || i === 4) add(2, inter(0.0006, mais(corpo, 0.0033), (x, y, z) => { const [s, d, l] = f(x, y, z); return max(abs(s - c) - a * 0.52, abs(l) - 0.0012, -d); }));
  }
}));
// guarda dos nós: um casco por dedo, unidos por uma cinta, e a almofada do dorso
const xDorso = (x, y, z) => 0.0310 - x + max(0, -y - 0.045) * 0.35;
add(3, inter(0.0016, mais(mao, 0.0014), xDorso, (x, y, z) => { const zc = 0.0415 + max(0, -y - 0.028) * 0.42; return max(abs(z - zc) - 0.0085, y - 0.0130, -0.0680 - y); }));
CAD.slice(0, 4).forEach(({ p, r }, i) => add(3, risca(inter(0.0022, mais(mao, 0.0050 - i * 0.0003), xDorso, (x, y, z) => (hypot((y - p[0][1]) / (r[0] * 0.86), (z - p[0][2] - 0.0045) / 0.0128) - 1) * 0.008), [(x, y, z) => z - p[0][2] - 0.0045], 0.0008, 0.0016)));
add(1, risca(inter(0.0016, mais(mao, 0.0015), xDorso, (x, y, z) => max(z - 0.1040, 0.0560 - z + max(0, -y - 0.03) * -0.42, abs(y + 0.0215) - 0.0140 - (0.104 - z) * 0.10)), [0.066, 0.078, 0.090].map(c => (x, y, z) => z - c - abs(y + 0.0215) * 0.55), 0.0007, 0.0014));
add(2, inter(0.0008, mais(mao, 0.0026), xDorso, (x, y, z) => max(abs(z - 0.0715 - abs(y + 0.0215) * 0.55) - 0.0022, abs(y + 0.0215) - 0.0125)));
// punho: tira de velcro com ponta, passador e barra viva
add(3, inter(0.0012, mais(mao, 0.0026), (x, y, z) => abs(z - 0.1210) - 0.0085));
add(1, inter(0.0012, mais(mao, 0.0044), (x, y, z) => max(abs(z - 0.1210) - 0.0066, 0.030 - x, y - 0.0040, -0.0400 - y)));
add(2, inter(0.0008, mais(mao, 0.0056), (x, y, z) => max(abs(z - 0.1210) - 0.0050, 0.030 - x, y + 0.0290, -0.0385 - y)));
add(2, inter(0.0008, mais(mao, 0.0016), (x, y, z) => abs(z - 0.1375) - 0.0016));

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
const [T] = MS.simplifyWithAttributes(Uint32Array.from(Is), pos, 3, at, 4, [0.35, 0.35, 0.35, 0.2], null, (+process.env.ALVO || 13000) * 3, 0.02, []);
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
