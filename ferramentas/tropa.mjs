// A tropa: os personagens do jogo, esculpidos por código. Soldados estilizados: cabeça grande, roupa folgada com dobras, equipamento em
// blocos e luva grossa. O corpo é um só; cada personagem escolhe cabeça, colete, mangas e acessórios.
// Uso: node ferramentas/tropa.mjs [nome ...]     Precisa de: npm i --no-save meshoptimizer
import { MeshoptSimplifier as MS } from 'meshoptimizer';
import { esculpe, grava, esf, elip, cap, cx, toro, chifre, smin, uni, inter, menos, mais, par, risca, pl, Y, Zf, Zt, Xe } from './esculpe.mjs';
const { sin, cos, abs, max, min, hypot, sqrt, PI } = Math;
// zonas (mesma ordem de tropa.js)
const FARDA = 0, COLETE = 1, LONA = 2, CASCO = 3, FERRO = 4, LUZ = 5, PELE = 6, PANO = 7, LUVA = 8, BOTA = 9, VIVA = 10, VISOR = 11, CABELO = 12;
const ss = (a, b, x) => { x = max(0, min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const janela = (v, a, b, m) => ss(a - m, a, v) * (1 - ss(b, b + m, v));
// dobras do tecido: ondas que só existem perto da junta, mais fortes de um lado
const dobra = (f, ...l) => (x, y, z) => { const d = f(x, y, z); if (d > 0.04) return d; let h = 0; for (const g of l) h += g(abs(x), y, z); return d - h; };
const HOLE = (f, g, k = 0.006) => menos(f, g, k);

// ---------- corpo
const quadril = g => elip([0, 0.955, -0.018], [0.152 * g, 0.115, 0.118 * g]), barriga = (g, f) => elip([0, 1.09, -0.012], [(0.137 - f * 0.02) * g, 0.14, 0.104 * g]), peito = (g, f) => elip([0, 1.31, -0.014], [(0.176 - f * 0.018) * g, 0.162, 0.122 * g]);
function corpo(o) {
  const P = [], INTEIRICO = /^(pelvis|capa|spine|Head|neck)/, vao = f => (x, y, z) => { const d = f(x, y, z); return y < 0.83 ? Math.max(d, 0.0095 - Math.abs(x) - Math.max(0, y - 0.8) * 1.2) : d; },   // vão entre as pernas: sem ele as calças se soldam e esticam ao abrir o passo
    add = (zona, f, osso = null, k = 0.003) => P.push({ zona, f: INTEIRICO.test(osso) ? f : vao(f), osso, k }), g = (o.gordo ?? 1) * 1.05, F = o.fem || 0;
  const Q = quadril(g), B = barriga(g, F), T = peito(g, F), omb = par(cap([0.08, 1.425, -0.04], [0.195, 1.436, -0.062], 0.07 * g, 0.076 * g)), trap = par(cap([0.035, 1.5, -0.035], [0.165, 1.468, -0.055], 0.052, 0.05)), tronco = uni(0.055, Q, B, T, omb, trap), base = uni(0.05, T, B);
  // ----- camisa: manga folgada que afina no cotovelo e abre de novo
  const curta = o.manga === 'curta', longa = o.manga === 'longa', fim = curta ? 0.4 : longa ? 0.715 : 0.61;
  const mangaA = par(uni(0.035, cap([0.19, 1.437, -0.062], [0.33, 1.438, -0.065], 0.077 * g, 0.072 * g), cap([0.33, 1.438, -0.065], [0.45, 1.439, -0.069], 0.07 * g, 0.062 * g))), mangaB = par(cap([0.47, 1.439, -0.07], [longa ? 0.7 : 0.64, 1.44, -0.066], 0.063 * g, (longa ? 0.05 : 0.059) * g));
  const camisa = curta ? uni(0.04, tronco, mangaA) : uni(0.04, tronco, mangaA, mangaB);
  add(FARDA, risca(inter(0.006, dobra(camisa,
    (x, y, z) => 0.0045 * janela(x, 0.4, 0.52, 0.05) * sin(x * 165 + sin(y * 40 + z * 30) * 1.4),
    (x, y, z) => 0.004 * janela(x, 0.15, 0.24, 0.04) * (y < 1.47 ? 1 : 0.3) * sin(x * 120 - y * 70 + z * 20),
    (x, y, z) => 0.004 * janela(y, 1.02, 1.09, 0.04) * (x < 0.18 ? 1 : 0) * sin(y * 170 + sin(x * 26 + z * 14) * 1.5)), (x) => abs(x) - fim), [], 0.0024, 0.005));
  // punho dobrado da manga (ou elástico, na comprida)
  if (!longa) add(FARDA, par(risca(inter(0.006, mais(curta ? mangaA : mangaB, 0.0095), Xe(fim - 0.038, fim + 0.006)), [(x, y, z) => x - fim + 0.007], 0.0018, 0.004)), null, 0.002);
  else add(LONA, par(inter(0.005, mais(mangaB, 0.004), Xe(0.692, 0.722))), 'lowerarm');
  const braco = par(uni(0.02, cap([0.36, 1.438, -0.066], [0.5, 1.44, -0.07], 0.047 * g, 0.042 * g), cap([0.5, 1.44, -0.07], [0.6, 1.44, -0.068], 0.044 * g, 0.043 * g), cap([0.6, 1.44, -0.068], [0.75, 1.441, -0.065], 0.043 * g, 0.03)));
  add(PELE, inter(0.004, braco, (x) => fim - 0.02 - abs(x)));
  // ----- calça cargo e bota
  const coxa = par(uni(0.03, cap([0.097, 0.9, -0.006], [0.093, 0.7, 0.002], 0.101 * g, 0.093 * g), cap([0.093, 0.7, 0.002], [0.09, 0.55, 0.004], 0.092 * g, 0.08 * g))), canela = par(uni(0.03, cap([0.09, 0.52, 0.004], [0.09, 0.36, -0.016], 0.078 * g, 0.074 * g), cap([0.09, 0.36, -0.016], [0.09, 0.262, -0.026], 0.075 * g, 0.066 * g)));
  add(FARDA, risca(dobra(uni(0.035, Q, coxa, canela),
    (x, y, z) => 0.006 * janela(y, 0.44, 0.6, 0.05) * sin(y * 130 + sin(x * 40 + z * 30) * 1.2) * (z < 0.02 ? 1 : 0.55),
    (x, y, z) => 0.0075 * janela(y, 0.23, 0.36, 0.03) * sin(y * 150 + sin(z * 36 + x * 20) * 1.5),
    (x, y, z) => 0.005 * janela(y, 0.82, 0.92, 0.03) * sin((y * 0.8 - x * 0.7) * 120)), [(x, y) => (y > 0.86 ? x : 1)], 0.0034, 0.006));
  if (o.bolso !== 0) { add(FARDA, par(risca(cx([0.186 * g, 0.715, -0.008], [0.021, 0.066, 0.055], 0.012, [0, 0, -3]), [(x, y) => y - 0.655, (x, y, z) => abs(z + 0.008) - 0.004], 0.002, 0.004)), 'thigh'); add(FARDA, par(cx([0.193 * g, 0.768, -0.008], [0.022, 0.022, 0.06], 0.008, [0, 0, -4])), 'thigh'); add(FERRO, par(esf([0.2155 * g, 0.761, -0.008], 0.0068)), 'thigh', 0.001); }
  const cano = par(uni(0.02, cap([0.089, 0.262, -0.03], [0.089, 0.1, -0.03], 0.06, 0.054), cx([0.089, 0.252, -0.03], [0.058, 0.02, 0.058], 0.018))), pe = par(uni(0.028, elip([0.091, 0.066, 0.055], [0.055, 0.05, 0.108]), cx([0.09, 0.06, -0.028], [0.049, 0.05, 0.055], 0.024)));
  add(BOTA, risca(inter(0.006, uni(0.024, cano, pe), pl([0, -1, 0], -0.02)), [(x, y, z) => (z > 0.035 && y < 0.13 ? z - 0.088 : 1), (x, y, z) => (y > 0.11 && z > 0 ? abs(abs(x) - 0.089) - 0.021 : 1), (x, y) => (y > 0.2 ? y - 0.226 : 1)], 0.0022, 0.005), 'pe');
  add(FERRO, par(risca(inter(0.004, uni(0.02, elip([0.0915, 0.024, 0.056], [0.059, 0.03, 0.112]), cx([0.09, 0.02, -0.036], [0.051, 0.02, 0.054], 0.012)), Y(0.001, 0.036)), [(x, y, z) => (((z * 34) % 1) - 0.5) / 34], 0.0028, 0.006)), 'pe');
  for (let i = 0; i < 5; i++) add(LONA, par(cx([0.089, 0.108 + i * 0.024, 0.052 - i * 0.0085], [0.022, 0.0042, 0.0065], 0.0025, [34 - i * 5, 0, i % 2 ? 10 : -10])), 'pe', 0.001);
  // ----- luva grossa, fechada na empunhadura
  const dedo = i => { const z = -0.0935 + i * 0.0212, e = [0.93, 1, 1.02, 0.97][i]; return uni(0.006, cap([0.822, 1.448, z], [0.822 + 0.047 * e, 1.437, z], 0.0148, 0.0142), cap([0.822 + 0.047 * e, 1.437, z], [0.822 + 0.049 * e, 1.4, z], 0.0142, 0.0132), cap([0.822 + 0.049 * e, 1.4, z], [0.838, 1.381, z], 0.013, 0.0118)); };
  add(LUVA, par(uni(0.014, cx([0.785, 1.443, -0.061], [0.05, 0.021, 0.046], 0.017), cap([0.72, 1.441, -0.065], [0.765, 1.441, -0.062], 0.036, 0.032))), 'hand');
  for (let i = 0; i < 4; i++) add(LUVA, par(risca(dedo(i), [(x, y) => (y > 1.42 ? x - 0.853 : 1), (x, y) => y - 1.409], 0.0016, 0.003)), 'middle_01', 0.0015);
  add(LUVA, par(uni(0.006, cap([0.757, 1.432, -0.026], [0.79, 1.411, -0.004], 0.0185, 0.0155), cap([0.79, 1.411, -0.004], [0.826, 1.394, -0.014], 0.0152, 0.0125))), 'thumb_01');
  add(LONA, par(risca(inter(0.004, cap([0.695, 1.441, -0.065], [0.745, 1.441, -0.064], 0.0425, 0.0385), Xe(0.692, 0.737)), [(x) => x - 0.714], 0.002, 0.004)), 'hand'); add(FERRO, par(cx([0.785, 1.4655, -0.062], [0.026, 0.0055, 0.036], 0.004)), 'hand');
  add(FERRO, par(uni(0.004, ...[0, 1, 2, 3].map(i => cx([0.827, 1.4615, -0.0935 + i * 0.0212], [0.0125, 0.0065, 0.0088], 0.004, [0, 0, -14])))), 'hand');
  if (o.relogio) { add(FERRO, inter(0.003, (x, y, z) => (x > 0 ? cap([0.64, 1.44, -0.067], [0.68, 1.44, -0.066], 0.046, 0.044)(x, y, z) : 9), Xe(0.65, 0.668)), 'lowerarm_l'); add(FERRO, cx([0.659, 1.486, -0.067], [0.019, 0.007, 0.017], 0.004), 'lowerarm_l'); add(LUZ, cx([0.659, 1.4925, -0.067], [0.013, 0.003, 0.011], 0.001), 'lowerarm_l', 0.001); }
  // ----- cinto
  add(LONA, inter(0.004, mais(Q, 0.02), Y(0.985, 1.034)), 'pelvis'); add(FERRO, risca(cx([0, 1.01, 0.12 * g], [0.034, 0.025, 0.012], 0.006), [(x) => abs(x) - 0.013], 0.002, 0.004), 'pelvis');
  for (const [x, z, w] of [[0.092, 0.098, 0.028], [0.15, 0.03, 0.026], [0.088, -0.118, 0.034]]) add(LONA, par(risca(cx([x * g + 0.01, 0.985, z * g], [w, 0.037, 0.026], 0.011, [0, Math.atan2(x, z) * 180 / PI, 0]), [(a, y) => y - 0.999], 0.002, 0.005)), 'pelvis');
  if (o.coldre !== 0) { add(FERRO, cx([-0.205 * g, 0.79, 0.004], [0.025, 0.078, 0.043], 0.012, [6, 0, 4]), 'thigh_r'); add(LONA, inter(0.004, mais((x, y, z) => (x < 0 ? coxa(x, y, z) : 9), 0.009), Y(0.785, 0.812)), 'thigh_r'); add(FERRO, cx([-0.214 * g, 0.886, -0.012], [0.014, 0.036, 0.02], 0.007, [16, 0, 4]), 'thigh_r'); }
  if (o.joelho !== 0) { add(o.joelho === 2 ? CASCO : FERRO, par(risca(uni(0.012, inter(0.01, mais(uni(0.03, canela, coxa), 0.016), cx([0.09, 0.525, 0.09], [0.058, 0.07, 0.07], 0.03)), cx([0.09, 0.53, 0.088 * g], [0.03, 0.036, 0.014], 0.012)), [(x, y) => abs(y - 0.528) - 0.043], 0.002, 0.004)), null); add(LONA, par(inter(0.004, mais(uni(0.03, canela, coxa), 0.006), (x, y) => abs(abs(y - 0.527) - 0.038) - 0.01)), null); }
  (COL[o.colete] || COL.placa)(add, { o, g, F, base, omb, tronco, T, B, Q });
  (COSTAS[o.costas] || (() => {}))(add, g);
  if (o.ombreira) { const s = uni(0.02, elip([0.235, 1.485, -0.063], [0.105, 0.075, 0.1]), cx([0.235, 1.49, -0.063], [0.075, 0.055, 0.085], 0.03, [0, 0, -16])); add(CASCO, par(risca(HOLE(inter(0.01, s, pl([0.3, -1, 0], -1.365)), elip([0.23, 1.425, -0.062], [0.09, 0.08, 0.085])), [(x, y) => x - 0.285 + (y - 1.5) * 0.25], 0.003, 0.007)), 'upperarm'); add(VIVA, par(inter(0.004, mais(s, 0.004), (x, y) => abs(x - 0.262 + (y - 1.48) * 0.3) - 0.009, pl([0, -1, 0], -1.45))), 'upperarm'); }
  else if (!curta) { add(LONA, par(cx([0.285, 1.514 + (g - 1) * 0.07, -0.063], [0.03, 0.008, 0.033], 0.004, [0, 0, -3])), 'upperarm', 0.002); add(VIVA, cx([0.285, 1.5205 + (g - 1) * 0.07, -0.063], [0.021, 0.0055, 0.023], 0.002, [0, 0, -3]), 'upperarm_l', 0.001); }
  if (o.cotovelo) add(FERRO, par(inter(0.006, elip([0.462, 1.44, -0.112], [0.05, 0.048, 0.042]), Zt(-0.105))), null);
  const K = 1.07, y0 = 1.57, maior = (zona, f, osso = null, k = 0.003) => add(zona, osso === 'Head' ? (x, y, z) => f(x / K, (y - y0) / K + y0, z / K) * K : f, osso, k);
  CAB[o.cabeca](maior, o); return P;
}

// ---------- coletes
const alca = (g, omb, T, e = 0.03, l = 0.028, c = 0.092) => par(inter(0.006, mais(uni(0.05, T, omb), e), (x) => abs(x - c) - l, (x, y) => 1.36 - y));
const COL = {
  // porta-placas com três bolsos de carregador
  placa(add, { o, g, base, omb, T }) {
    add(COLETE, risca(inter(0.012, mais(base, 0.032), Y(1.105, 1.415), (x, y) => abs(x) - (y > 1.3 ? 0.155 - (y - 1.3) * 0.42 : 0.3) * g), [(x, y, z) => (z > 0.02 && y > 1.24 ? (((y * 34) % 1) - 0.5) / 34 : 1), (x, y, z) => abs(z + 0.012) - 0.05], 0.0022, 0.004), 'spine_03', 0.004);
    add(COLETE, alca(g, omb, T), 'spine_03'); add(LONA, par(inter(0.005, mais(uni(0.05, T, omb), 0.038), (x) => abs(x - 0.092) - 0.018, (x, y) => 1.4 - y, (x, y, z) => abs(z - 0.045) - 0.022)), 'spine_03');
    add(COLETE, cx([0, 1.315, 0.125 * g], [0.108 * g, 0.088, 0.026], 0.016, [-5, 0, 0]), 'spine_03');
    for (const i of [-1, 0, 1]) { add(LONA, risca(cx([i * 0.076, 1.17, 0.14 * g - abs(i) * 0.012], [0.034, 0.056, 0.026], 0.011, [0, i * 14, 0]), [(x, y) => y - 1.13], 0.002, 0.004), 'spine_02'); add(LONA, cx([i * 0.0765, 1.209, 0.1455 * g - abs(i) * 0.012], [0.037, 0.021, 0.028], 0.009, [6, i * 14, 0]), 'spine_02'); add(FERRO, cx([i * 0.08, 1.198, 0.176 * g - abs(i) * 0.013], [0.008, 0.007, 0.005], 0.002, [0, i * 14, 0]), 'spine_02', 0.001); add(VIVA, cx([i * 0.0765, 1.233, 0.146 * g - abs(i) * 0.012], [0.007, 0.012, 0.004], 0.002, [0, i * 14, 0]), 'spine_02', 0.001); }
    add(LONA, risca(cx([-0.046, 1.33, 0.156 * g], [0.044, 0.034, 0.014], 0.008, [-5, 0, 0]), [(x, y) => y - 1.345], 0.0018, 0.004), 'spine_03'); add(VIVA, cx([0.058, 1.348, 0.152 * g], [0.03, 0.018, 0.005], 0.003, [-5, 0, 0]), 'spine_03', 0.001);
    if (o.radio !== 0) radio(add, g);
  },
  // peitoral leve de tiras com bolsos miúdos
  leve(add, { g, base, omb, T, B }) {
    add(LONA, alca(g, omb, T, 0.016, 0.02, 0.085), 'spine_03'); add(COLETE, risca(inter(0.008, mais(base, 0.02), Y(1.13, 1.25)), [(x, y) => y - 1.23, (x, y) => y - 1.15], 0.002, 0.004), 'spine_02');
    for (const i of [-1.5, -0.5, 0.5, 1.5]) { add(LONA, cx([i * 0.056, 1.192, 0.127 * g - i * i * 0.0085], [0.0255, 0.05, 0.022], 0.009, [0, i * 14, 0]), 'spine_02'); add(FERRO, cx([i * 0.056, 1.25, 0.128 * g - i * i * 0.0085], [0.017, 0.018, 0.012], 0.004, [0, i * 14, 0]), 'spine_02'); add(VIVA, cx([i * 0.0575, 1.213, 0.149 * g - i * i * 0.009], [0.007, 0.018, 0.0035], 0.002, [0, i * 14, 0]), 'spine_02', 0.001); }
    add(LONA, inter(0.004, mais(uni(0.05, T, omb), 0.017), (x, y) => abs(y - 1.345) - 0.011, (x) => abs(x) - 0.09, Zf(0)), 'spine_03'); add(FERRO, cx([0, 1.345, 0.124 * g], [0.015, 0.014, 0.009], 0.004), 'spine_03'); radio(add, g);
  },
  // armadura pesada com gola
  pesado(add, { g, base, omb, T, B }) {
    add(COLETE, risca(inter(0.014, mais(base, 0.046), Y(1.09, 1.43), (x, y) => abs(x) - (y > 1.33 ? 0.19 - (y - 1.33) * 0.4 : 0.3) * g), [(x, y, z) => abs(z + 0.012) - 0.05, (x, y) => y - 1.19], 0.003, 0.006), 'spine_03', 0.004); add(COLETE, alca(g, omb, T, 0.042, 0.038), 'spine_03');
    add(CASCO, risca(uni(0.014, cx([0, 1.33, 0.142 * g], [0.13 * g, 0.088, 0.03], 0.024, [-6, 0, 0], 0.92), cx([0, 1.24, 0.15 * g], [0.1 * g, 0.03, 0.024], 0.016)), [(x, y) => abs(x) - 0.058 - (y - 1.3) * 0.2, (x, y) => y - 1.272], 0.0028, 0.007), 'spine_03');
    add(COLETE, HOLE(cap([0, 1.45, -0.03], [0, 1.535, -0.015], 0.136, 0.143), cap([0, 1.42, -0.01], [0, 1.7, 0.012], 0.108, 0.126), 0.008), 'spine_03');
    for (const i of [-1, 0, 1]) add(LONA, risca(cx([i * 0.078, 1.155, 0.152 * g - abs(i) * 0.014], [0.034, 0.045, 0.026], 0.011, [0, i * 15, 0]), [(x, y) => y - 1.172], 0.0024, 0.005), 'spine_02'); add(LUZ, cx([0.07, 1.36, 0.172 * g], [0.022, 0.005, 0.004], 0.002, [-6, 0, 0]), 'spine_03', 0.001);
    add(CASCO, risca(inter(0.01, uni(0.02, cx([0, 0.9, 0.125], [0.062, 0.085, 0.016], 0.02, [-7, 0, 0], 1.3)), (x, y) => 0.81 - y), [(x, y) => y - 0.93], 0.002, 0.005), 'pelvis');
  },
  // cartucheiras cruzadas sobre a jaqueta
  cruzado(add, { g, base, omb }) {
    for (const s of [-1, 1]) { const fx = (x, y) => x * s * 0.76 + (y - 1.31) * 0.65; add(LONA, inter(0.005, mais(uni(0.05, base, omb), 0.018), (x, y) => abs(fx(x, y)) - 0.0265, (x, y) => 1.08 - y), 'spine_03');
      for (let i = -4; i < 4; i++) { const t = i * 0.032 + 0.016, px = t * 0.65 * s, py = 1.31 - t * 0.76, r = 0.126 * g * sqrt(max(0.1, 1 - (px / (0.19 * g)) ** 2)) * (1 - max(0, 1.27 - py) * 0.9) + 0.0125; add(VIVA, cap([px - 0.017 * s * 0.76, py - 0.017 * 0.65, r], [px + 0.018 * s * 0.76, py + 0.018 * 0.65, r], 0.0098, 0.0072), 'spine_03', 0.001); } }
    add(FERRO, cx([0, 1.31, 0.14 * g], [0.021, 0.021, 0.008], 0.005, [0, 0, 45]), 'spine_03');
  },
  // jaqueta aberta com capuz caído e arreio
  jaqueta(add, { g, base, omb, T, Q, B }) {
    add(COLETE, risca(inter(0.01, mais(uni(0.05, T, B, omb), 0.017), Y(1.045, 1.46), (x, y, z) => 0.018 + max(0, y - 1.3) * 0.28 - (z > 0 ? abs(x) : 9), (x) => abs(x) - 0.2), [(x, y) => y - 1.085, (x, y, z) => (z > 0 ? abs(abs(x) - 0.105 - (1.2 - y) * 0.2) + (y > 1.2 ? 1 : 0) : 1)], 0.0024, 0.005), null, 0.004);
    add(VIVA, par(inter(0.003, mais(uni(0.05, T, B, omb), 0.0205), Y(1.06, 1.44), (x, y, z) => abs(abs(x) - 0.026 - max(0, y - 1.3) * 0.28) - 0.005, Zf(0.02))), null, 0.001);
    add(LONA, inter(0.004, mais(uni(0.05, T, B), 0.026), (x, y) => abs(x * 0.7 + (y - 1.26) * 0.71) - 0.018), 'spine_03'); add(LONA, risca(cx([0.1, 1.15, 0.108 * g], [0.044, 0.05, 0.03], 0.013, [0, 34, -8]), [(x, y) => y - 1.172], 0.0022, 0.005), 'spine_02'); add(FERRO, cx([-0.05, 1.305, 0.142 * g], [0.018, 0.013, 0.007], 0.004, [0, -8, -45]), 'spine_03');
  },
  // placas rígidas com linha de luz
  placas(add, { g, base, omb, T, B }) {
    add(COLETE, inter(0.01, mais(base, 0.014), Y(1.05, 1.42)), 'spine_03', 0.004); add(COLETE, alca(g, omb, T, 0.024, 0.034), 'spine_03');
    add(CASCO, risca(par(cx([0.064, 1.335, 0.122 * g], [0.062, 0.072, 0.03], 0.02, [-9, 17, 6])), [(x, y) => y - 1.3 - abs(x) * 0.4], 0.0026, 0.006), 'spine_03'); add(LUZ, risca(cx([0, 1.33, 0.139 * g], [0.0055, 0.056, 0.008], 0.003, [-9, 0, 0]), []), 'spine_03', 0.001);
    for (const i of [0, 1, 2]) add(i % 2 ? COLETE : CASCO, inter(0.007, mais(B, 0.03), (x, y) => abs(y - 1.222 + i * 0.05 - abs(x) * 0.22) - 0.022, (x) => abs(x) - (0.1 - i * 0.008), Zf(0)), i ? 'spine_01' : 'spine_02');
    add(CASCO, par(risca(cx([0.108, 0.9, 0.095], [0.045, 0.062, 0.018], 0.012, [-10, 34, 4]), [(x, y) => y - 0.92], 0.002, 0.005)), 'thigh'); add(CASCO, HOLE(cap([0, 1.45, -0.03], [0, 1.52, -0.02], 0.116, 0.116), cap([0, 1.42, -0.01], [0, 1.7, 0.012], 0.092, 0.112), 0.008), 'spine_03');
  },
};
function radio(add, g) { add(FERRO, risca(cx([0.118, 1.36, 0.112 * g], [0.021, 0.042, 0.019], 0.006, [-8, 22, 0]), [(x, y) => y - 1.375, (x, y) => y - 1.345], 0.0016, 0.003), 'spine_03'); add(FERRO, chifre([[0.128, 1.4, 0.106 * g], [0.133, 1.5, 0.088 * g]], 0.0062, 0.0045), 'spine_03'); add(LUZ, cx([0.111, 1.392, 0.13 * g], [0.0045, 0.0045, 0.004], 0.001), 'spine_03', 0.001); }
// ---------- costas
const COSTAS = {
  mochila(add, g) { add(LONA, risca(uni(0.015, cx([0, 1.29, -0.2 * g], [0.112, 0.135, 0.062], 0.034, [4, 0, 0]), cx([0, 1.4, -0.19 * g], [0.105, 0.04, 0.062], 0.028)), [(x, y) => y - 1.372, (x) => abs(x) - 0.066], 0.0028, 0.006), 'spine_03'); add(LONA, risca(cx([0, 1.235, -0.262 * g], [0.075, 0.062, 0.028], 0.018), [(x, y) => y - 1.262], 0.0024, 0.005), 'spine_03'); add(PANO, cap([-0.1, 1.462, -0.19 * g], [0.1, 1.462, -0.19 * g], 0.036), 'spine_03'); add(FERRO, par(inter(0.003, cap([0.055, 1.462, -0.19 * g], [0.07, 1.462, -0.19 * g], 0.0385), Xe(0.055, 0.067))), 'spine_03'); add(VIVA, cx([0.0, 1.31, -0.264 * g], [0.03, 0.012, 0.008], 0.003, [4, 0, 0]), 'spine_03'); },
  hidrata(add, g) { add(LONA, risca(cx([0, 1.29, -0.165 * g], [0.085, 0.125, 0.034], 0.022, [4, 0, 0], 0.9), [(x) => abs(x) - 0.044, (x, y) => y - 1.36], 0.0026, 0.005), 'spine_03'); add(FERRO, chifre([[0.05, 1.41, -0.16], [0.086, 1.5, -0.09], [0.1, 1.48, 0.02], [0.092, 1.4, 0.09]], 0.0075, 0.006), 'spine_03'); },
  tanque(add, g) { for (const s of [-1, 1]) { add(CASCO, cap([s * 0.052, 1.2, -0.175 * g], [s * 0.052, 1.4, -0.175 * g], 0.045), 'spine_03'); add(VIVA, inter(0.003, cap([s * 0.052, 1.2, -0.175 * g], [s * 0.052, 1.4, -0.175 * g], 0.0475), Y(1.3, 1.325)), 'spine_03'); add(FERRO, cap([s * 0.052, 1.43, -0.175 * g], [s * 0.052, 1.462, -0.175 * g], 0.017), 'spine_03'); } add(LONA, inter(0.004, uni(0.03, ...[-1, 1].map(s => cap([s * 0.05, 1.2, -0.172 * g], [s * 0.05, 1.4, -0.172 * g], 0.05))), Y(1.235, 1.262)), 'spine_03'); add(FERRO, chifre([[0.052, 1.46, -0.175], [0.13, 1.53, -0.13], [0.125, 1.56, 0.03], [0.07, 1.575, 0.11]], 0.012, 0.011), 'spine_03'); },
  antena(add, g) { add(FERRO, risca(cx([0, 1.29, -0.17 * g], [0.095, 0.115, 0.042], 0.014, [4, 0, 0]), [(x, y) => y - 1.34, (x) => abs(x) - 0.05], 0.0026, 0.005), 'spine_03'); add(FERRO, chifre([[0.078, 1.38, -0.17], [0.09, 1.78, -0.2]], 0.0065, 0.003), 'spine_03'); add(LUZ, esf([0.09, 1.782, -0.2], 0.0085), 'spine_03'); add(LUZ, cx([-0.04, 1.375, -0.212 * g], [0.028, 0.005, 0.005], 0.002, [4, 0, 0]), 'spine_03', 0.001); },
};
// ---------- cabeças. Olhos em (±0,042, 1,702), pintados no shader; a frente do rosto fica em z ~ 0,12
const cranio = uni(0.045, elip([0, 1.722, -0.008], [0.112, 0.122, 0.124]), elip([0, 1.655, 0.022], [0.083, 0.076, 0.088])), pesc = cap([0, 1.44, -0.03], [0, 1.6, -0.004], 0.078, 0.07);
const NARIZ = uni(0.012, elip([0, 1.673, 0.115], [0.0135, 0.0165, 0.018]), cap([0, 1.7, 0.108], [0, 1.68, 0.115], 0.008, 0.012));
const rosto = add => { add(PELE, uni(0.012, cranio, NARIZ), 'Head'); add(PELE, par(HOLE(elip([0.114, 1.69, -0.008], [0.015, 0.031, 0.022]), elip([0.13, 1.692, -0.002], [0.01, 0.018, 0.012]), 0.004)), 'Head'); add(PELE, pesc); };
const fenda = (alto = 0.029) => (x, y, z) => { const u = x / 0.088, v = (y - 1.704 + x * x * 1.2) / alto; return (hypot(Math.pow(abs(u), 1.6), v) - 1) * 0.026 + (z < 0.02 ? 1 : 0); };
function balaclava(add, e = 0.008) { const f = uni(0.02, mais(cranio, e), elip([0, 1.672, 0.116], [0.021, 0.024, 0.021])), j = fenda(); add(PANO, risca(HOLE(f, j, 0.003), [], 0.0016, 0.003), 'Head', 0.001); add(PANO, inter(0.003, mais(f, 0.0035), (x, y, z) => abs(j(x, y, z) - 0.0035) - 0.0045), 'Head', 0.001); add(PANO, dobra(mais(pesc, 0.012), (x, y, z) => 0.003 * sin(y * 190 + sin(x * 40) * 1.2))); }
function meiaMascara(add) { const f = uni(0.02, mais(cranio, 0.008), elip([0, 1.672, 0.116], [0.0215, 0.024, 0.021])); add(PANO, dobra(inter(0.004, f, (x, y, z) => y - 1.683 + abs(x) * 0.13 - (hypot(x, z - 0.12) < 0.05 ? 0.008 : 0)), (x, y, z) => 0.0022 * ss(1.66, 1.6, y) * sin(y * 200 + x * 30)), 'Head', 0.001); add(PANO, dobra(uni(0.02, mais(pesc, 0.016), toro([0, 1.535, -0.012], 0.078, 0.028)), (x, y, z) => 0.0045 * sin(y * 150 + sin(Math.atan2(x, z + 0.01) * 3) * 1.6)), 'neck_01'); }
const casco = (e = 0) => { const f = elip([0, 1.748, -0.014], [0.143 + e, 0.13 + e, 0.158 + e]); return inter(0.007, uni(0.02, f, cx([0, 1.735, -0.03], [0.128 + e, 0.05, 0.118 + e], 0.045)), (x, y, z) => (1.748 - ss(0.03, -0.05, z) * 0.062 - ss(-0.06, -0.12, z) * 0.028 + (z > 0.03 ? x * x * -0.6 : 0)) - y); };
function capacete(add, { trilho = 1, suporte = 1, abafa = 1 } = {}) {
  add(CASCO, risca(casco(), [], 0.0036, 0.006), 'Head'); add(FERRO, inter(0.003, mais(casco(), 0.003), (x, y, z) => y - (1.748 - ss(0.03, -0.05, z) * 0.062 - ss(-0.06, -0.12, z) * 0.028 + (z > 0.03 ? x * x * -0.6 : 0)) - 0.008), 'Head', 0.001);
  if (trilho) add(FERRO, par(risca(cx([0.1435, 1.757, -0.02], [0.009, 0.015, 0.055], 0.005, [0, 3, 6]), [(x, y, z) => (((z * 60) % 1) - 0.5) / 60], 0.0016, 0.003)), 'Head');
  if (suporte) { add(FERRO, risca(cx([0, 1.815, 0.121], [0.024, 0.026, 0.012], 0.006, [-34, 0, 0]), [(x) => abs(x) - 0.01], 0.0018, 0.004), 'Head'); add(LONA, cx([0, 1.872, 0.04], [0.036, 0.006, 0.026], 0.004, [-14, 0, 0]), 'Head', 0.002); }
  if (abafa) { add(FERRO, par(risca(uni(0.01, cx([0.134, 1.682, -0.01], [0.021, 0.041, 0.034], 0.016), cx([0.153, 1.682, -0.01], [0.008, 0.026, 0.021], 0.007)), [(x) => x - 0.137], 0.0024, 0.005)), 'Head'); add(FERRO, chifre([[-0.135, 1.655, 0.018], [-0.105, 1.625, 0.09], [-0.05, 1.628, 0.132]], 0.0055, 0.0062), 'Head', 0.001); }
  add(LONA, par(chifre([[0.118, 1.7, 0.035], [0.092, 1.62, 0.055], [0.035, 1.577, 0.085], [0, 1.572, 0.092]], 0.0085, 0.0085)), 'Head', 0.001);
}
const oculosR = (add, y, z, inc, aberto) => { const f = uni(0.012, par(cx([0.045, y, z], [0.044, 0.028, 0.024], 0.018, [inc, 14, 0]))); add(FERRO, f, 'Head'); add(VISOR, par(cx([0.046, y - sin(inc * PI / 180) * 0.012, z + 0.0115], [0.0355, 0.0195, 0.018], 0.013, [inc, 14, 0])), 'Head', 0.001); if (aberto) add(LONA, inter(0.003, mais(aberto, 0.007), (a, b, c) => abs(b - y - (c - z) * -0.05) - 0.012, Zt(z + 0.005)), 'Head', 0.002); };
const cabeloTras = (add, extra = []) => { add(CABELO, dobra(inter(0.01, mais(cranio, 0.017), (x, y, z) => max(1.735 - y - ss(0.05, -0.02, z) * 0.12, z - 0.075 - (y - 1.74) * 0.2)), (x, y, z) => 0.0035 * sin(Math.atan2(x, z + 0.01) * 22 + y * 26)), 'Head'); for (const e of extra) add(CABELO, e, 'Head'); };
const CAB = {
  praca(add) { rosto(add); balaclava(add); capacete(add); },
  // chapéu de selva, cachecol e fone
  batedor(add) {
    rosto(add); meiaMascara(add); cabeloTras(add);
    const copa = uni(0.02, elip([0, 1.79, -0.012], [0.123, 0.09, 0.133]), cx([0, 1.815, -0.012], [0.1, 0.045, 0.108], 0.035)), aba = (x, y, z) => { const r = hypot(x / 1.02, z + 0.012), h = 1.762 + 0.012 * sin(Math.atan2(x, z) * 2 + 0.6) - (abs(x) > 0.1 ? -(abs(x) - 0.1) * 0.28 : 0) - max(0, r - 0.13) * 0.35; return max(abs(y - h) - 0.0092, r - 0.212) * 0.8; };
    add(CASCO, dobra(inter(0.006, copa, (x, y) => 1.757 - y), (x, y, z) => 0.003 * sin(y * 120 + x * 40)), 'Head'); add(CASCO, risca(aba, [], 0.0014, 0.002), 'Head', 0.006); add(LONA, inter(0.004, mais(copa, 0.006), Y(1.772, 1.798)), 'Head'); add(VIVA, cx([0.104, 1.788, 0.052], [0.006, 0.016, 0.016], 0.004, [0, -30, 0]), 'Head');
    add(LONA, par(chifre([[0.118, 1.757, 0.02], [0.098, 1.65, 0.05], [0.03, 1.575, 0.09], [0, 1.555, 0.1]], 0.0052, 0.0052)), 'Head', 0.001);
  },
  // capacete pesado, óculos balísticos fechados
  choque(add) { rosto(add); balaclava(add); capacete(add, { suporte: 0 }); oculosR(add, 1.706, 0.122, 0, casco()); add(CASCO, par(risca(cx([0.108, 1.65, 0.045], [0.018, 0.045, 0.045], 0.014, [0, -24, 8]), [(x, y) => y - 1.655], 0.002, 0.005)), 'Head'); add(CASCO, risca(uni(0.01, cx([0, 1.628, 0.118], [0.05, 0.034, 0.024], 0.016, [12, 0, 0], 1.15)), [(x, y) => (((y * 70) % 1) - 0.5) / 70 + (abs(x) > 0.03 ? 1 : 0)], 0.0024, 0.006), 'Head'); add(CASCO, risca(cx([0, 1.874, -0.02], [0.02, 0.012, 0.09], 0.008, [2, 0, 0]), []), 'Head', 0.004); add(LUZ, cx([0, 1.886, 0.03], [0.007, 0.004, 0.026], 0.002, [-7, 0, 0]), 'Head', 0.001); },
  // capuz fundo sobre máscara de osso
  fantasma(add) {
    rosto(add); balaclava(add, 0.007);
    const osso = uni(0.014, mais(cranio, 0.014), elip([0, 1.672, 0.12], [0.02, 0.022, 0.02])), orb = par(elip([0.043, 1.704, 0.13], [0.028, 0.0205, 0.05])); add(CASCO, risca(HOLE(HOLE(inter(0.005, osso, Zf(0.052), Y(1.602, 1.772)), orb, 0.005), par(chifre([[0.0045, 1.69, 0.145], [0.0085, 1.67, 0.147]], 0.003, 0.0062)), 0.002), [(x, y, z) => (y < 1.652 && y > 1.612 && z > 0.05 ? (((abs(x) * 62 + 0.5) % 1) - 0.5) / 62 : 1), (x, y, z) => (y < 1.66 ? y - 1.632 - x * x * 1.5 : 1), (x, y, z) => (y > 1.735 ? x - 0.018 - 0.006 * sin(y * 260) : 1)], 0.0018, 0.005), 'Head', 0.001);
    const fora = uni(0.03, elip([0, 1.735, -0.02], [0.152, 0.152, 0.165]), elip([0, 1.6, -0.03], [0.135, 0.1, 0.13]), chifre([[0, 1.8, -0.1], [0, 1.77, -0.2]], 0.06, 0.02)), dentro = uni(0.03, elip([0, 1.725, 0.03], [0.127, 0.128, 0.16]), elip([0, 1.61, 0.04], [0.1, 0.075, 0.14])); add(FARDA, dobra(HOLE(inter(0.01, fora, (x, y, z) => z - 0.112 - (y - 1.7) * 0.22), dentro, 0.01), (x, y, z) => 0.0045 * sin(y * 75 + Math.atan2(x, -z) * 4) * ss(0.09, 0.0, z)), 'Head', 0.004); add(FARDA, dobra(toro([0, 1.515, -0.025], 0.108, 0.036), (x, y, z) => 0.005 * sin(Math.atan2(x, z) * 9 + y * 60)), 'spine_03');
  },
  // máscara de gás com dois filtros e capuz de borracha
  toxico(add) {
    add(PANO, dobra(uni(0.03, mais(cranio, 0.02), cap([0, 1.45, -0.03], [0, 1.6, -0.01], 0.095, 0.085)), (x, y, z) => 0.003 * sin(y * 110 + Math.atan2(x, z) * 5) * (z < 0.03 ? 1 : 0)), 'Head'); const m = uni(0.016, inter(0.008, mais(cranio, 0.031), Zf(0.035), Y(1.6, 1.765)), elip([0, 1.645, 0.135], [0.038, 0.036, 0.036]));
    add(FERRO, m, 'Head'); add(CASCO, par(toro([0.047, 1.706, 0.133], 0.034, 0.0095, 2)), 'Head'); add(VISOR, par(elip([0.047, 1.706, 0.134], [0.0315, 0.0315, 0.0185])), 'Head', 0.001);
    add(CASCO, cap([0, 1.642, 0.15], [0, 1.638, 0.183], 0.024, 0.0235), 'Head'); add(FERRO, risca(cap([0, 1.638, 0.18], [0, 1.637, 0.1885], 0.0175), [(x) => (((x * 130) % 1) - 0.5) / 130], 0.0018, 0.004), 'Head'); for (const s of [-1, 1]) { add(CASCO, risca(cap([s * 0.062, 1.632, 0.108], [s * 0.112, 1.612, 0.142], 0.0355), [(x, y, z) => abs(x * s * 0.77 - y * 0.3 + z * 0.55 + 0.352) - 0.008], 0.0022, 0.004), 'Head'); add(VIVA, esf([s * 0.129, 1.6035, 0.1525], 0.0225), 'Head', 0.001); }
    for (const [y, i] of [[1.735, 0.1], [1.66, -0.2]]) add(LONA, inter(0.003, mais(cranio, 0.0255), (a, b, c) => abs(b - y - c * i) - 0.0105, Zt(0.06)), 'Head', 0.002);
  },
  // visão noturna de quatro tubos
  noturno(add) { rosto(add); balaclava(add); capacete(add, { suporte: 1 }); add(FERRO, uni(0.008, cx([0, 1.782, 0.158], [0.016, 0.03, 0.013], 0.006, [-10, 0, 0]), cx([0, 1.744, 0.158], [0.056, 0.0115, 0.017], 0.006)), 'Head'); for (const [x, a, y] of [[0.028, 0, 1.712], [0.074, 0.028, 1.716]]) { add(FERRO, par(risca(cap([x, y, 0.135], [x + a, y - 0.002, 0.2 - a * 0.5], 0.0225, 0.0245), [(p, q, z) => z - 0.165], 0.002, 0.004)), 'Head'); add(CASCO, par(inter(0.002, cap([x + a * 0.8, y - 0.002, 0.18 - a * 0.5], [x + a * 1.3, y - 0.002, 0.25 - a * 0.5], 0.0268), (p, q, z) => abs(z - 0.217 + a * 0.4) - 0.013)), 'Head'); add(LUZ, par(elip([x + a * 1.22, y - 0.002, 0.2305 - a * 0.4], [0.0195, 0.0195, 0.0085])), 'Head', 0.001); } add(FERRO, cx([0, 1.765, -0.185], [0.045, 0.025, 0.018], 0.01), 'Head'); add(LUZ, cx([0.026, 1.772, -0.2035], [0.006, 0.006, 0.004], 0.002), 'Head', 0.001); },
  // chapéu de couro de aba virada, com medalhas, e lenço no rosto
  cangaco(add) {
    rosto(add); meiaMascara(add); cabeloTras(add);
    const copa = elip([0, 1.785, -0.01], [0.124, 0.094, 0.136]); add(CASCO, inter(0.006, copa, (x, y) => 1.752 - y), 'Head'); add(LONA, inter(0.004, mais(copa, 0.0055), Y(1.76, 1.782)), 'Head');
    const lua = (zc, H, L, dir) => (x, y, z) => { const v = max(0, y - 1.75), c = zc + dir * (0.055 * sqrt(min(1, v / 0.03)) + v * 0.14) - dir * x * x * 1.35, b = hypot(x / L, max(0, y - 1.755) / H) - 1; return max(abs(z - c) - 0.0105, b * 0.13, 1.747 - y - abs(x) * 0.05); }, fr = lua(0.088, 0.158, 0.212, 1), tr = lua(-0.098, 0.13, 0.19, -1); add(CASCO, fr, 'Head', 0.003); add(CASCO, tr, 'Head', 0.003);
    const vivo = (f, H, L) => (x, y, z) => max(f(x, y, z) - 0.004, abs(hypot(x / L, max(0, y - 1.755) / H) - 0.93) * 0.15 - 0.008); add(LONA, vivo(fr, 0.158, 0.212), 'Head', 0.002); add(LONA, vivo(tr, 0.13, 0.19), 'Head', 0.002);
    const sup = (x, y) => 0.088 + 0.055 + (y - 1.75) * 0.14 - x * x * 1.35 + 0.008; for (const [x, y, R] of [[0, 1.835, 0.027], [0.075, 1.815, 0.019], [-0.075, 1.815, 0.019], [0.135, 1.79, 0.013], [-0.135, 1.79, 0.013]]) add(VIVA, uni(0.004, elip([x, y, sup(x, y)], [R, R, 0.009]), cx([x, y, sup(x, y) + 0.003], [R * 0.45, R * 0.45, 0.008], 0.003, [0, 0, 45])), 'Head', 0.001);
  },
  // boné, fone e rabo de cavalo
  falcoa(add) {
    rosto(add); meiaMascara(add); cabeloTras(add, [dobra(chifre([[0, 1.765, -0.13], [0, 1.775, -0.195], [0.008, 1.7, -0.24], [0.014, 1.59, -0.235], [0.004, 1.5, -0.205]], 0.046, 0.013), (x, y, z) => 0.005 * sin(x * 210 + y * 24)), par(chifre([[0.092, 1.765, 0.068], [0.106, 1.7, 0.072], [0.098, 1.64, 0.066]], 0.0155, 0.004))]); add(VIVA, toro([0, 1.772, -0.158], 0.02, 0.0135, 2), 'Head');
    const copa = elip([0, 1.775, -0.01], [0.13, 0.102, 0.142]); add(CASCO, risca(inter(0.006, copa, (x, y, z) => 1.758 - y - ss(0.02, -0.1, z) * 0.02), [], 0.0018, 0.003), 'Head'); add(CASCO, (x, y, z) => max((abs(y - 1.766 + (z - 0.12) * 0.22 + x * x * 2.6) - 0.0072) * 0.85, hypot(x / 0.098, (z - 0.105) / 0.112) * 0.1 - 0.1, 0.09 - z), 'Head', 0.004); add(VIVA, cx([0, 1.812, 0.122], [0.028, 0.02, 0.008], 0.004, [-32, 0, 0]), 'Head', 0.001);
    fone(add);
  },
  // boné para trás, óculos escuros e barba
  veterano(add) {
    rosto(add); cabeloTras(add); add(CABELO, dobra(uni(0.012, inter(0.008, mais(cranio, 0.0135), (x, y, z) => y - 1.652 - ss(0.075, 0.105, abs(x)) * 0.075 + (hypot(x / 1.4, y - 1.645) < 0.02 && z > 0.05 ? 0.03 : 0), Zf(0.0)), elip([0, 1.592, 0.085], [0.055, 0.03, 0.042])), (x, y, z) => 0.003 * sin(x * 150 + y * 80)), 'Head'); add(CABELO, par(chifre([[0.003, 1.652, 0.128], [0.03, 1.645, 0.118], [0.047, 1.628, 0.1]], 0.0088, 0.005)), 'Head');
    const copa = elip([0, 1.772, -0.01], [0.131, 0.104, 0.143]); add(CASCO, risca(inter(0.006, copa, (x, y, z) => 1.762 - y + ss(0.0, 0.1, z) * 0.012), [], 0.0018, 0.003), 'Head'); add(CASCO, (x, y, z) => max((abs(y - 1.748 - (z + 0.13) * 0.18 + x * x * 2.4) - 0.0072) * 0.85, hypot(x / 0.092, (z + 0.12) / 0.1) * 0.1 - 0.1, z + 0.1), 'Head', 0.004); add(LONA, inter(0.003, mais(copa, 0.0045), Y(1.764, 1.782), Zf(-0.04)), 'Head');
    add(FERRO, par(cx([0.043, 1.704, 0.118], [0.037, 0.022, 0.012], 0.012, [0, 16, -4])), 'Head'); add(VISOR, par(cx([0.044, 1.703, 0.123], [0.031, 0.0165, 0.011], 0.009, [0, 16, -4])), 'Head', 0.001); add(FERRO, par(chifre([[0.078, 1.708, 0.105], [0.112, 1.706, 0.03], [0.114, 1.7, -0.02]], 0.0052, 0.0045)), 'Head', 0.001); add(FERRO, cap([-0.01, 1.71, 0.13], [0.01, 1.71, 0.13], 0.0058), 'Head', 0.001); fone(add);
  },
  // elmo fechado com faixa de luz
  sentinela(add) {
    const f = uni(0.03, elip([0, 1.74, -0.01], [0.138, 0.138, 0.152]), elip([0, 1.655, 0.02], [0.105, 0.09, 0.112])), v = (x, y, z) => { const c = 1.708 + abs(x) * 0.1; return max(abs(y - c) - 0.026 + abs(x) * 0.09, 0.03 - z, abs(x) - 0.118); };
    add(CASCO, risca(HOLE(f, (x, y, z) => max(v(x, y, z), -mais(f, -0.014)(x, y, z)), 0.003), [(x, y, z) => (y > 1.75 ? abs(x) - 0.03 - (z - 0.1) * -0.06 : 1), (x, y, z) => (y < 1.68 && z > 0.02 ? abs(x) - 0.04 - (y - 1.62) * 0.5 : 1), (x, y, z) => (z < 0.01 ? y - 1.68 : 1)], 0.0024, 0.005), 'Head'); add(VISOR, inter(0.003, mais(f, -0.008), v), 'Head', 0.001); add(LUZ, inter(0.002, mais(f, -0.0045), (x, y, z) => abs(y - 1.708 - abs(x) * 0.1) - 0.0052, (x) => abs(x) - 0.09, Zf(0.03)), 'Head', 0.001);
    add(FERRO, par(risca(cap([0.128, 1.7, -0.012], [0.153, 1.7, -0.012], 0.034), [(x, y, z) => hypot(y - 1.7, z + 0.012) - 0.021], 0.002, 0.004)), 'Head'); add(LUZ, par(cap([0.15, 1.7, -0.012], [0.1555, 1.7, -0.012], 0.0085)), 'Head', 0.001); add(VIVA, inter(0.004, mais(f, 0.0065), (x, y, z) => abs(x) - 0.0165, (x, y) => 1.765 - y), 'Head'); add(FERRO, risca(par(cx([0.024, 1.618, 0.122], [0.018, 0.016, 0.014], 0.006, [14, 12, 0])), [(x, y) => (((y * 110) % 1) - 0.5) / 110], 0.002, 0.004), 'Head'); add(FERRO, mais(pesc, 0.016)); add(FERRO, par(chifre([[0.146, 1.725, -0.03], [0.156, 1.84, -0.075]], 0.0075, 0.0025)), 'Head');
  },
  // cabelo curto, óculos de proteção na testa e capuz caído
  faisca(add) {
    rosto(add); meiaMascara(add); cabeloTras(add, [dobra(inter(0.012, uni(0.03, elip([0, 1.755, -0.02], [0.139, 0.115, 0.15]), elip([0, 1.655, -0.035], [0.139, 0.085, 0.115])), (x, y, z) => max(1.628 - y + z * 0.25, z - 0.082 + (y < 1.752 ? (abs(x) < 0.1 ? 0.2 : 0.02) : -0.045))), (x, y, z) => 0.005 * sin(Math.atan2(x, z + 0.02) * 17 + y * 14)), chifre([[0.045, 1.83, 0.085], [-0.02, 1.8, 0.132], [-0.082, 1.742, 0.112]], 0.03, 0.006), chifre([[0.055, 1.82, 0.085], [0.075, 1.775, 0.12], [0.1, 1.735, 0.09]], 0.024, 0.006)]);
    const c = elip([0, 1.755, -0.02], [0.139, 0.115, 0.15]); oculosR(add, 1.812, 0.112, -32, c); add(FARDA, dobra(uni(0.03, toro([0, 1.512, -0.035], 0.105, 0.04), elip([0, 1.5, -0.125], [0.1, 0.055, 0.06])), (x, y, z) => 0.005 * sin(Math.atan2(x, z) * 9 + y * 50)), 'spine_03'); add(VIVA, par(chifre([[0.032, 1.5, 0.1], [0.036, 1.43, 0.135], [0.034, 1.36, 0.142]], 0.0052, 0.0052)), 'spine_03', 0.001);
  },
  // boina, bigode e cicatriz no olho
  capitao(add) {
    rosto(add); cabeloTras(add); add(CABELO, par(dobra(chifre([[0.002, 1.65, 0.132], [0.026, 1.645, 0.125], [0.05, 1.632, 0.104], [0.064, 1.64, 0.092]], 0.0125, 0.004), (x, y) => 0.0015 * sin(x * 300))), 'Head');
    add(CASCO, dobra(uni(0.03, elip([0, 1.79, -0.015], [0.134, 0.055, 0.146]), elip([0.055, 1.815, -0.02], [0.13, 0.04, 0.135]), elip([0.125, 1.785, -0.01], [0.055, 0.045, 0.09])), (x, y, z) => 0.0035 * sin(x * 60 + z * 40)), 'Head'); add(LONA, inter(0.003, mais(cranio, 0.017), (x, y) => abs(y - 1.764) - 0.0125), 'Head'); add(VIVA, uni(0.004, elip([-0.055, 1.8, 0.118], [0.021, 0.025, 0.01]), cx([-0.055, 1.8, 0.125], [0.011, 0.011, 0.006], 0.003, [0, -20, 45])), 'Head', 0.001);
    add(PANO, dobra(uni(0.02, toro([0, 1.532, -0.012], 0.082, 0.034), elip([0.0, 1.485, 0.085], [0.06, 0.04, 0.03])), (x, y, z) => 0.005 * sin(Math.atan2(x, z) * 7 + y * 110)), 'spine_03');
  },
};
function fone(add) { add(FERRO, par(risca(uni(0.01, cx([0.13, 1.69, -0.01], [0.02, 0.041, 0.034], 0.016), cx([0.149, 1.69, -0.01], [0.008, 0.026, 0.021], 0.007)), [(x) => x - 0.133], 0.0024, 0.005)), 'Head'); add(LUZ, cx([0.157, 1.69, -0.01], [0.0025, 0.005, 0.014], 0.001), 'Head', 0.001); add(FERRO, inter(0.004, mais(elip([0, 1.765, -0.01], [0.137, 0.113, 0.15]), 0.004), (x, y, z) => abs(z + 0.01) - 0.012, (x, y) => 1.7 - y), 'Head', 0.002); add(FERRO, chifre([[-0.132, 1.665, 0.015], [-0.108, 1.63, 0.088], [-0.055, 1.632, 0.132]], 0.0052, 0.006), 'Head', 0.001); }

export const TROPA = {
  praca: { cabeca: 'praca', colete: 'placa', costas: 'hidrata' },
  batedor: { cabeca: 'batedor', colete: 'leve', costas: 'mochila', manga: 'longa', gordo: 0.97 },
  choque: { cabeca: 'choque', colete: 'pesado', costas: 'antena', manga: 'longa', gordo: 1.07, ombreira: 1, joelho: 2, cotovelo: 1, coldre: 0 },
  fantasma: { cabeca: 'fantasma', colete: 'leve', costas: 'hidrata', manga: 'longa', gordo: 0.96, relogio: 1 },
  toxico: { cabeca: 'toxico', colete: 'placa', costas: 'tanque', manga: 'longa', radio: 0, joelho: 2, cotovelo: 1 },
  noturno: { cabeca: 'noturno', colete: 'placa', costas: 'antena', manga: 'longa', gordo: 0.98, cotovelo: 1, relogio: 1 },
  cangaco: { cabeca: 'cangaco', colete: 'cruzado', costas: 'mochila', joelho: 0, gordo: 0.98 },
  falcoa: { cabeca: 'falcoa', colete: 'leve', costas: 'hidrata', manga: 'curta', gordo: 0.93, fem: 1, relogio: 1 },
  veterano: { cabeca: 'veterano', colete: 'placa', costas: 'mochila', manga: 'curta', gordo: 1.03, joelho: 0, relogio: 1 },
  sentinela: { cabeca: 'sentinela', colete: 'placas', costas: 'antena', manga: 'longa', ombreira: 1, joelho: 2, cotovelo: 1, bolso: 0 },
  faisca: { cabeca: 'faisca', colete: 'jaqueta', costas: 'antena', gordo: 0.92, fem: 1, relogio: 1, joelho: 0 },
  capitao: { cabeca: 'capitao', colete: 'jaqueta', costas: 'hidrata', gordo: 1.02, joelho: 0 },
};
await MS.ready;
for (const n of process.argv.length > 2 ? process.argv.slice(2).filter(a => TROPA[a]) : Object.keys(TROPA)) { const t = Date.now(); grava(n, esculpe(corpo(TROPA[n])), 13000, 2800); console.log('  ', ((Date.now() - t) / 1000).toFixed(1), 's'); }
