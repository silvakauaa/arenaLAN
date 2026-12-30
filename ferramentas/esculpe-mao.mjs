// Braços da 1ª pessoa, no traço da tropa: luva inteira e grossa, com costura, painéis e proteção nos nós, e três mangas (dobrada, comprida
// e braço de fora). Tudo por campos de distância; as zonas são as mesmas de tropa.js. Grava public/js/maomalha.js.
//   npm i --no-save meshoptimizer && node ferramentas/esculpe-mao.mjs
// Referencial da mão direita: dedos para -Z, dorso para +X (fecham para -X), polegar para +Y. Metros.
import fs from 'node:fs';
import { MeshoptSimplifier as MS } from 'meshoptimizer';
import { esculpe, elip, cap, cx, esf, smin, uni, inter, mais, risca } from './esculpe.mjs';
const { sin, cos, abs, max, min, hypot, sqrt } = Math, G = Math.PI / 180;
const ss = (a, b, x) => { x = max(0, min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const sub = (a, b) => a.map((v, i) => v - b[i]), som = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nor = a => { const l = hypot(...a); return a.map(v => v / l); }, cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ---------- esqueleto: nó, meio, ponta e fim de cada dedo; dorso de cada falange
const DEDO = [
  { m: [0.0345, 0.0085, 0.0330], L: [0.0425, 0.0265, 0.0190], r: [0.0136, 0.0130, 0.0124, 0.0117], abre: 3.5 },
  { m: [0.0362, -0.0178, 0.0295], L: [0.0455, 0.0285, 0.0195], r: [0.0138, 0.0132, 0.0126, 0.0119], abre: 0.5 },
  { m: [0.0345, -0.0436, 0.0340], L: [0.0420, 0.0268, 0.0188], r: [0.0134, 0.0128, 0.0121, 0.0115], abre: -3 },
  { m: [0.0298, -0.0672, 0.0440], L: [0.0340, 0.0212, 0.0172], r: [0.0123, 0.0117, 0.0111, 0.0106], abre: -8 },
];
const CAD = DEDO.map(({ m, L, r, abre }) => { const p = [m], d = []; [12, 27, 40].forEach((g, k) => { const a = g * G, s = abre * G, t = [-sin(a), sin(s) * cos(a), -cos(a) * cos(s)]; p.push(som(p[k], t, L[k])); d.push(nor([cos(a), 0, -sin(a)])); }); return { p, d, r }; });
{ const p = [[0.0195, 0.0020, 0.1060], [0.0070, 0.0315, 0.0715], [-0.0025, 0.0450, 0.0410], [-0.0095, 0.0490, 0.0180]]; CAD.push({ p, d: [[0.35, 0.82, 0.45], [0.40, 0.80, 0.45], [0.36, 0.80, 0.48]], r: [0.0195, 0.0162, 0.0148, 0.0130] }); }
// referencial de cada falange: ponto -> [ao longo, dorso, lado]
const REF = CAD.map(({ p, d }) => [0, 1, 2].map(k => { const t = sub(p[k + 1], p[k]), L = hypot(...t), e = nor(t), x = nor(som(d[k], e, -dot(d[k], e))), y = cruz(e, x), o = p[k]; return { L, f: (X, Y, Z) => { const a = X - o[0], b = Y - o[1], c = Z - o[2]; return [a * e[0] + b * e[1] + c * e[2], a * x[0] + b * x[1] + c * x[2], a * y[0] + b * y[1] + c * y[2]]; } }; }));

// ---------- carne
const dedo = CAD.map(({ p, r }, i) => {
  const fl = [0, 1, 2].map(k => cap(p[k], p[k + 1], r[k], r[k + 1])), no = [1, 2].map(k => elip(p[k], [r[k] * 1.07, r[k] * 1.07, r[k] * 1.05]));
  const R = REF[i][2], polpa = (x, y, z) => { const [s, d, l] = R.f(x, y, z), c = R.L * 0.62; return (hypot((s - c) / 1.45, (d + r[3] * 0.32), l) - r[3] * 0.98) * 0.85; };   // polpa da ponta
  return uni(0.0035, ...fl, ...no, polpa);
});
const punhoC = (x, y, z) => { const a = (x - 0.0262) / 0.86, b = y + 0.0235; return max(hypot(a, b) - (0.0305 + 0.012 * (z - 0.135) ** 2), 0.106 - z, z - 0.152) * 0.9; };
const base = [[0.0275, -0.0035], [0.0290, -0.0185], [0.0275, -0.0345], [0.0245, -0.0480]];
const palma = uni(0.016, ...base.map(([x, y], i) => cap([x, y, 0.122], CAD[i].p[0], 0.0172, 0.0152)), punhoC,
  cap([0.0165, -0.0540, 0.1020], [0.0200, -0.0610, 0.0620], 0.0175, 0.0150),            // lado do mindinho
  cap([0.0165, -0.0010, 0.1030], [0.0110, 0.0190, 0.0790], 0.0195, 0.0165),            // base do polegar
  cap([0.0195, 0.0020, 0.0440], [0.0185, -0.0440, 0.0510], 0.0112, 0.0108));           // almofada debaixo dos nós
const teia = (x, y, z) => hypot((x - 0.0190) / 0.9, (y - 0.0170) * 0.75, (z - 0.0640) * 0.62) - 0.0140;   // entre o polegar e o indicador
const mao = (x, y, z) => { const c = palma(x, y, z); let d = smin(smin(c, teia(x, y, z), 0.014), dedo[4](x, y, z), 0.011); for (let i = 0; i < 4; i++) d = min(d, smin(c, dedo[i](x, y, z), 0.0085)); return d; };

// ---------- luva. Zonas de tropa.js: 2 lona | 4 ferragem | 8 luva | 10 cor viva
const LONA = 2, FERRO = 4, LUVA = 8, VIVA = 10, P = [], E = 6, add = (zona, f, k = 0.0008, L = P) => L.push({ zona, k: k * E, f: (x, y, z) => f(x / E, y / E, z / E) * E });
const seg = (i, k, fn) => (x, y, z) => { const R = REF[i][k], [s, d, l] = R.f(x, y, z); return fn(s, d, l, CAD[i].r[k], R.L); };
// couro com prega em cada junta (funda no dorso) e costura dos lados
add(LUVA, risca(mao, [(x, y, z) => { let m = 1; for (let i = 0; i < 5; i++) for (const k of [1, 2]) { const [s, d, l] = REF[i][k].f(x, y, z), r = CAD[i].r[k]; if (abs(s) > 0.007 || abs(l) > r * 1.2) continue; m = min(m, d > r * 0.2 ? abs(abs(s) - 0.0026) : d < -r * 0.3 ? abs(s) : 1); } return m; }], 0.0010, 0.0014), 0.0008);
// painel macio no dorso de cada falange
for (let i = 0; i < 5; i++) for (const k of [0, 1, 2]) if (i < 4 || k) add(k === 0 && i < 4 ? LONA : LUVA, inter(0.0012, mais(mao, 0.0019), seg(i, k, (s, d, l, r, L) => max(abs(s - L * (k === 0 ? 0.62 : 0.5)) - L * (k === 0 ? 0.24 : 0.30), abs(l) - r * 0.70, r * 0.35 - d))), 0.0005);
// proteção dos nós: gomo facetado por dedo, sobre uma base única
const xD = (x, y, z) => 0.0315 - x + max(0, -y - 0.05) * 0.35;
add(FERRO, inter(0.0014, mais(mao, 0.0030), xD, (x, y, z) => max(abs(y + 0.0285) - 0.0480, abs(z - 0.0385 - (y < -0.05 ? (-0.05 - y) * 0.35 : 0)) - 0.0135)), 0.0006);
CAD.slice(0, 4).forEach(({ p, r }, i) => { const c = p[0]; add(FERRO, inter(0.0016, mais(mao, 0.0074), xD, (x, y, z) => { const a = abs(y - c[1]), b = abs(z - c[2] - 0.0030); return max(a - r[0] * 0.76, b - 0.0108, a * 0.75 + b * 0.66 - 0.0118); }), 0.0006); });
// placa do dorso com vão, etiqueta viva e tira do punho com fecho
const CZ = 0.0815, dorso = (g, h) => inter(0.0014, mais(mao, h), xD, (x, y, z) => max(abs(y + 0.0265 - (z - CZ) * 0.05) - 0.0250 + g + max(0, z - CZ) * 0.25, abs(z - CZ) - 0.0195 + g));
add(LONA, risca(dorso(0, 0.0026), [(x, y, z) => abs(y + 0.0265) - 0.0125], 0.0011, 0.0016), 0.0006); add(VIVA, inter(0.0008, mais(mao, 0.0038), xD, (x, y, z) => max(abs(y + 0.0265) - 0.0070, abs(z - CZ) - 0.0110)), 0.0003);
// reforço da palma e da ponta do indicador e do polegar
add(LONA, risca(inter(0.0014, mais(mao, 0.0020), (x, y, z) => x - 0.0180 - 0.10 * max(0, z - 0.09), (x, y, z) => z - 0.1120, (x, y, z) => 0.0440 - z, (x, y, z) => y - 0.0150), [(x, y, z) => z - 0.0700 + y * 0.2], 0.0011, 0.0014), 0.0006);
for (const i of [0, 1, 2, 3, 4]) add(LONA, inter(0.0010, mais(mao, 0.0016), seg(i, 2, (s, d, l, r, L) => max(L * 0.22 - s, s - L - r * 1.5, d + r * 0.15, -d - r * 1.6, abs(l) - r * 0.86))), 0.0004);
const faixaP = (z0, inc, larg, alt) => inter(0.0011, mais(mao, alt), (x, y, z) => abs(z - z0 - (y + 0.0235) * inc) - larg);
add(LONA, faixaP(0.1230, 0.10, 0.0088, 0.0036)); add(LUVA, faixaP(0.1405, 0, 0.0080, 0.0046));
add(FERRO, inter(0.0009, mais(mao, 0.0062), (x, y, z) => max(abs(z - 0.1230 - (y + 0.0235) * 0.10) - 0.0066, 0.030 - x, abs(y + 0.0240) - 0.0140)), 0.0004); add(VIVA, inter(0.0006, mais(mao, 0.0056), (x, y, z) => max(abs(z - 0.1230 - (y + 0.0235) * 0.10) - 0.0050, 0.026 - x, abs(y - 0.0020) - 0.0052)), 0.0004);

// ---------- mangas: antebraço ao longo de +Z, do punho (0) ao cotovelo, fora da tela
const TAM = 0.46, tubo = pts => (x, y, z) => { let i = 0; while (i < pts.length - 2 && z > pts[i + 1][0]) i++; const [a, ra] = pts[i], [b, rb] = pts[i + 1], t = ss(a, b, z), R = ra + (rb - ra) * t; return hypot(x, y / 0.95) - R; };
const pregas = (f, am, ...faixas) => (x, y, z) => { const d = f(x, y, z); if (d > 0.012) return d; const a = Math.atan2(y, x); let h = 0; for (const [c, w, q] of faixas) h += q * Math.exp(-(((z - c) / w) ** 2)); return d - am * h * (sin(z * 155 + 1.6 * sin(a + z * 12) + sin(a * 2 - z * 26)) + 0.45 * sin(z * 290 - 2 * sin(a * 2 + 1))) * (0.7 + 0.3 * sin(a * 1 + 0.6)); };
const pecas = tipo => {
  const L = [], ad = (z, f, k) => add(z, f, k, L), pele = tubo([[-0.03, 0.0245], [0.02, 0.0285], [0.09, 0.0365], [0.2, 0.0475], [0.34, 0.0535], [TAM, 0.052]]), nua = tipo === 'nua', longa = tipo === 'longa', z0 = longa ? 0.004 : 0.108, fimZ = (x, y, z) => max(-0.03 - z, z - TAM);
  ad(6, inter(0.002, pele, fimZ, (x, y, z) => (nua ? -1 : z - z0 - 0.05)), 0.001);
  if (!nua) {
    const pano = tubo(longa ? [[-0.01, 0.0345], [0.04, 0.0445], [0.16, 0.0575], [0.32, 0.0675], [TAM, 0.071]] : [[0.09, 0.0495], [0.16, 0.0565], [0.32, 0.0675], [TAM, 0.071]]);
    ad(0, inter(0.003, pregas(pano, 0.0030, [longa ? 0.05 : 0.16, 0.05, 1], [0.29, 0.09, 0.9]), (x, y, z) => max(z0 - z, z - TAM)), 0.002);
    if (longa) { ad(2, inter(0.0016, tubo([[-0.01, 0.0378], [0.03, 0.0418]]), (x, y, z) => abs(z - 0.0135) - 0.0125), 0.001); ad(4, cx([0.036, -0.004, 0.0135], [0.006, 0.010, 0.0075], 0.002), 0.001); }
    else for (const [c, e, w] of [[0.118, 0.0555, 0.0150], [0.139, 0.0585, 0.0110]]) ad(0, inter(0.0035, pregas((x, y, z) => hypot(x, y / 0.95) - e, 0.0011, [c, 0.05, 1]), (x, y, z) => abs(z - c) - w), 0.0015);
    ad(2, cx([0.052, 0.024, 0.265], [0.017, 0.030, 0.036], 0.005, [0, 0, 24]), 0.002); ad(10, cx([0.0655, 0.030, 0.265], [0.0065, 0.017, 0.021], 0.002, [0, 0, 24]), 0.001);
  } else { ad(2, inter(0.0015, mais(pele, 0.0028), (x, y, z) => abs(z - 0.205) - 0.0085), 0.001); ad(10, inter(0.001, mais(pele, 0.0036), (x, y, z) => abs(z - 0.205) - 0.0025), 0.0004); }
  return L;
};
const relogio = r => { const L = [], ad = (z, f, k) => add(z, f, k, L), c = [r * 0.80, r * 0.52], g = [0, 0, 33]; ad(4, inter(0.0014, (x, y, z) => abs(hypot(x, y / 0.95) - r) - 0.0024, (x, y, z) => abs(z - 0.066) - 0.0105), 0.001); ad(4, risca(cx([c[0], c[1], 0.066], [0.0085, 0.0215, 0.0235], 0.005, g), [(x, y, z) => abs(z - 0.066) - 0.0195], 0.0012, 0.0014), 0.001); ad(5, cx([c[0] * 1.155, c[1] * 1.155, 0.066], [0.0042, 0.0145, 0.0165], 0.0015, g), 0.0004); ad(10, cx([c[0] * 0.93 - 0.0125, c[1] + 0.0190, 0.066], [0.004, 0.0045, 0.0055], 0.0014, g), 0.0004); return L; };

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
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64'), f5 = a => a.map(v => +v.toFixed(5));
// esculpe, reduz e empacota: p em centésimos de milímetro, n, z = zona, o = [luz, quina]; ossos opcionais
function empacota(L, passo, ini, tam, alvo, ossos) {
  const { Vs, Is } = esculpe(L, passo * E, ini.map(v => v * E), tam.map(v => v * E)); for (const v of Vs) v.p = v.p.map(c => c / E);
  const n = Vs.length, pos = new Float32Array(n * 3), at = new Float32Array(n * 4); Vs.forEach((v, i) => { pos.set(v.p, i * 3); at.set([...v.n, v.ao], i * 4); });
  const [T] = MS.simplifyWithAttributes(Uint32Array.from(Is), pos, 3, at, 4, [0.35, 0.35, 0.35, 0.2], null, alvo * 3, 0.03, []);
  const usa = new Map(), t = Uint16Array.from(T, i => { let k = usa.get(i); if (k === undefined) usa.set(i, k = usa.size); return k; }), m = usa.size; if (m > 65535) throw Error('vertices demais');
  const p = new Int16Array(m * 3), nn = new Int8Array(m * 3), z = new Uint8Array(m), o = new Uint8Array(m * 2), bi = new Uint8Array(m * 4), bw = new Uint8Array(m * 4);
  for (const [i, k] of usa) {
    const v = Vs[i]; v.p.forEach((c, q) => { p[k * 3 + q] = Math.round(c * (ossos ? 1e5 : 5e4)); }); const l = hypot(...v.n) || 1; v.n.forEach((c, q) => { nn[k * 3 + q] = Math.round(c / l * 127); }); z[k] = v.zona; o[k * 2] = Math.round(v.ao * 255); o[k * 2 + 1] = Math.round(v.q * 255);
    if (ossos) { const w = Object.entries(pesos(v.p)).sort((a, b) => b[1] - a[1]).slice(0, 4), s = w.reduce((a, b) => a + b[1], 0); w.forEach(([b, x], q) => { bi[k * 4 + q] = +b; bw[k * 4 + q] = Math.round(x / s * 255); }); }
  }
  console.log('bruto', Is.length / 3, 'final', t.length / 3, 'vertices', m);
  return `{ p: '${b64(p)}', n: '${b64(nn)}', z: '${b64(z)}', o: '${b64(o)}', t: '${b64(t)}'${ossos ? `, i: '${b64(bi)}', w: '${b64(bw)}'` : ''} }`;
}
const MAOS = empacota(P, 0.00085, [-0.050, -0.095, -0.090], [0.115, 0.170, 0.250], 9000, true), B = [-0.09, -0.09, -0.035], BT = [0.18, 0.18, 0.505];
const partes = Object.entries({ dobrada: [pecas('dobrada'), 2600], longa: [pecas('longa'), 2600], nua: [pecas('nua'), 1500], relogio: [relogio(0.0375), 700] }).map(([k, [L, alvo]]) => `  ${k}: ${empacota(L, 0.0019, B, BT, alvo)},`).join('\n');
fs.writeFileSync(new URL('../public/js/maomalha.js', import.meta.url), `// Gerado por ferramentas/esculpe-mao.mjs: os braços da 1ª pessoa, esculpidos por código.
// p: posições (Int16; mão em 1/100 mm, mangas em 1/50 mm); n: normais; z: zona de tropa.js; o: [luz, quina]; t: triângulos; i/w: 4 ossos e pesos.
// J: juntas (p), dorso (d) e raios (r) de cada cadeia em repouso.
export const MAO = ${MAOS};
export const BRACO = {\n${partes}\n};
export const J = ${JSON.stringify(CAD.map(c => ({ p: c.p.map(f5), d: c.d.map(f5), r: c.r })))};
`);
console.log((fs.statSync(new URL('../public/js/maomalha.js', import.meta.url)).size / 1024 | 0) + ' KB');
