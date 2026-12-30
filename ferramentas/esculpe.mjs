// Escultor dos personagens originais da casa: cada um é um campo de distância (formas suaves, chapas, sulcos) transformado em malha,
// com sombra de contato e desgaste de quina gravados nos vértices e pesos para o esqueleto do soldado (pose T, frente +Z, metros).
// Uso: node ferramentas/esculpe.mjs [nome ...]     Precisa de: npm i --no-save meshoptimizer
import fs from 'node:fs';
import { MeshoptSimplifier as MS } from 'meshoptimizer';
const { sin, cos, abs, max, min, hypot, sqrt, PI } = Math, R = PI / 180;
// ---------- formas (devolvem a distância de um ponto)
const esf = (c, r) => (x, y, z) => hypot(x - c[0], y - c[1], z - c[2]) - r;
const elip = (c, r) => (x, y, z) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = hypot(a, b, d); if (k < 1e-6) return -min(...r); return k * (k - 1) / hypot(a / r[0], b / r[1], d / r[2]); };
const cap = (a, b, ra, rb = ra) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], t = max(0, min(1, (px * d[0] + py * d[1] + pz * d[2]) / L)); return hypot(px - d[0] * t, py - d[1] * t, pz - d[2] * t) - (ra + (rb - ra) * t); }; };
const giro = r => { const [a, b, c] = r.map(v => v * R), ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cc = cos(c), sc = sin(c); return [cb * cc, -cb * sc, sb, sa * sb * cc + ca * sc, -sa * sb * sc + ca * cc, -sa * cb, -ca * sb * cc + sa * sc, ca * sb * sc + sa * cc, ca * cb]; };
// caixa arredondada; r = giro em graus; af = afina para cima (escala de x e z no topo)
const cx = (c, h, q = 0.008, r = null, af = 1) => { const m = r && giro(r); return (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; if (m) [x, y, z] = [m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z];
  const k = 1 + (af - 1) * max(0, min(1, (y / h[1] + 1) / 2)), a = abs(x) - h[0] * k + q, b = abs(y) - h[1] + q, d = abs(z) - h[2] * k + q; return hypot(max(a, 0), max(b, 0), max(d, 0)) + min(0, max(a, b, d)) - q; }; };
const toro = (c, R0, r, eixo = 1, esm = 1) => (x, y, z) => { const p = [x - c[0], y - c[1], z - c[2]], e = p[eixo], [a, b] = [0, 1, 2].filter(i => i !== eixo).map(i => p[i]); return hypot(hypot(a, b * esm) - R0, e) - r; };
const chifre = (pts, r0, r1) => { const s = pts.slice(1).map((p, i) => cap(pts[i], p, r0 + (r1 - r0) * i / (pts.length - 1), r0 + (r1 - r0) * (i + 1) / (pts.length - 1))); return (x, y, z) => { let d = 9; for (const f of s) d = min(d, f(x, y, z)); return d; }; };
// ---------- operações
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k / 4; }, smax = (a, b, k) => -smin(-a, -b, k);
const uni = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = smin(d, f[i](x, y, z), k); return d; };
const inter = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = smax(d, f[i](x, y, z), k); return d; };
const menos = (a, b, k = 0.006) => (x, y, z) => smax(a(x, y, z), -b(x, y, z), k);
const mais = (a, e) => (x, y, z) => a(x, y, z) - e;
const par = f => (x, y, z) => f(abs(x), y, z);
const pl = (n, d) => { const L = hypot(...n); return (x, y, z) => (n[0] * x + n[1] * y + n[2] * z) / L - d; };   // meio-espaço: negativo abaixo de d
// sulcos: rebaixa a superfície onde |corte| < larg
const risca = (f, cortes, larg = 0.0022, fundo = 0.005) => (x, y, z) => { const d = f(x, y, z); if (d > 0.03) return d; let m = -1; for (const c of cortes) m = max(m, larg - abs(c(x, y, z))); return m > 0 ? max(d, min(m * 2.4, d + fundo)) : d; };
// chapa que segue uma forma: a forma engrossada, limitada a uma região
const chapa = (base, esp, ...reg) => inter(0.011, mais(base, esp), ...reg);

// zonas: 0 chapa | 1 macacão | 2 cor viva | 3 metal escuro | 4 metal claro | 5 luz | 6 visor | 7 couro/tecido
const Y = (a, b) => (x, y, z) => max(a - y, y - b), Zf = a => (x, y, z) => a - z, Zt = a => (x, y, z) => z - a, Xe = (a, b) => (x, y, z) => max(a - abs(x), abs(x) - b);
function corpo(o) {
  const P = [], add = (zona, f, osso = null, k = 0.004) => P.push({ zona, f, osso, k }), g = o.gordo ?? 1, fem = o.fem || 0;
  // ----- macacão
  const quadril = elip([0, 0.955, -0.02], [0.15 * g + fem * 0.012, 0.115, 0.115 * g]), barriga = elip([0, 1.09, -0.012], [(0.13 - fem * 0.022) * g, 0.14, 0.1 * g]), peito = elip([0, 1.31, -0.012], [(0.178 - fem * 0.022) * g, 0.165, 0.125 * g]);
  const ombroS = par(cap([0.09, 1.425, -0.04], [0.2, 1.437, -0.062], 0.07 * g, 0.066 * g)), pesc = cap([0, 1.42, -0.025], [0, 1.6, 0.0], 0.071, 0.064);
  const tronco = uni(0.06, quadril, barriga, peito, ombroS), braco = par(uni(0.03, cap([0.2, 1.439, -0.064], [0.455, 1.441, -0.07], 0.06 * g, 0.049 * g), cap([0.47, 1.441, -0.07], [0.735, 1.441, -0.065], 0.051 * g, 0.034 * g)));
  const coxa = par(cap([0.094, 0.9, -0.008], [0.089, 0.55, 0.002], (0.088 + fem * 0.004) * g, 0.061 * g)), canela = par(uni(0.03, cap([0.089, 0.53, 0], [0.089, 0.13, -0.034], 0.058 * g, 0.04 * g), cap([0.089, 0.42, -0.03], [0.089, 0.3, -0.035], 0.052 * g, 0.045 * g)));
  add(1, risca(uni(0.045, tronco, braco, coxa, canela), [(x, y) => abs(((y * 30) % 1) - 0.5) < 0.9 && y > 1.0 && y < 1.16 ? (((y * 34) % 1) - 0.5) / 34 : 1], 0.004, 0.0035));
  add(1, risca(pesc, [(x, y) => (((y * 45) % 1) - 0.5) / 45], 0.004, 0.004));
  // dobras do tecido onde o corpo dobra (cotovelo, virilha, atrás do joelho) e zíper técnico nas laterais
  const sanfona = (reg, eixo, passo, zona = 3, e = 0.006, osso = null) => add(zona, inter(0.004, mais((x, y, z) => (reg[0] === 'braco' ? braco(x, y, z) : reg[0] === 'canela' ? uni(0.04, canela, coxa)(x, y, z) : tronco(x, y, z)), e), (x, y, z) => { const v = eixo === 0 ? abs(x) : y; return max(reg[1] - v, v - reg[2], abs(((v / passo) % 1) - 0.5) * passo - passo * 0.3); }), osso, 0.006);
  sanfona(['braco', 0.437, 0.505], 0, 0.0135); sanfona(['canela', 0.462, 0.492], 1, 0.0125, 3, 0.007);
  for (const y of [1.09, 1.13, 1.17, 1.21]) add(3, par(inter(0.004, mais(tronco, 0.008), (x, yy, z) => abs(yy - y - (z + 0.02) * 0.5) - 0.0125, (x, yy, z) => abs(z + 0.015) - 0.055, (x) => 0.07 - x)), 'spine_02');   // costelas laterais
  // músculo e placa do braço, cinta com fivela, mangueira do cinto ao peito
  add(0, par(risca(inter(0.007, mais(braco, 0.0125), Xe(0.292, 0.348), pl([0, -1, 0.55], -1.265), (x, y, z) => z + 0.055 - 0.06), [(x) => x - 0.32], 0.002, 0.005)), 'upperarm');
  add(4, par(cx([0.364, 1.5005, -0.066], [0.011, 0.005, 0.014], 0.003)), 'upperarm');
  add(3, par(chifre([[0.1, 1.03, -0.095 * g], [0.142 * g, 1.1, -0.085 * g], [0.15 * g, 1.19, -0.07 * g], [0.135 * g, 1.27, -0.085 * g]], 0.0085, 0.0085)), 'spine_02');
  // joelho: cinta por trás; coxa: bolso de perna com aba; tornozelo: fivela
  add(7, par(inter(0.004, mais(uni(0.04, canela, coxa), 0.0075), Y(0.498, 0.513))), 'calf'); add(o.coxa > 1.2 ? 3 : 7, risca(cx([0.172 * g, 0.745, -0.02], [0.016, 0.052, 0.04], 0.009, [0, 0, -4]), [(x, y) => y - 0.768], 0.002, 0.005), 'thigh_l');
  add(4, cx([0.189 * g, 0.768, -0.02], [0.004, 0.009, 0.01], 0.002, [0, 0, -4]), 'thigh_l'); add(4, par(cx([0.142, 0.205, -0.03], [0.006, 0.013, 0.012], 0.003)), 'calf'); add(7, par(inter(0.004, mais(canela, 0.01), Y(0.196, 0.216))), 'calf');
  // cadarço e biqueira da bota
  for (let i = 0; i < 4; i++) add(4, par(cx([0.089, 0.098 + i * 0.026, 0.052 - i * 0.0125], [0.021 - i * 0.001, 0.0032, 0.006], 0.002, [40, 0, i % 2 ? 9 : -9])), 'pe');
  // ----- mãos fechadas na empunhadura
  const dedo = i => { const z = -0.088 + i * 0.0195, e = [0.93, 1, 1.02, 0.97][i]; return chifre([[0.825, 1.446, z], [0.825 + 0.043 * e, 1.434, z], [0.825 + 0.046 * e, 1.4, z], [0.842, 1.383, z]], 0.0122, 0.0095); };
  const mao = par(uni(0.012, cx([0.787, 1.442, -0.06], [0.05, 0.0165, 0.041], 0.014), cap([0.735, 1.441, -0.065], [0.77, 1.441, -0.062], 0.03, 0.028)));
  add(1, mao, 'hand'); for (let i = 0; i < 4; i++) add(1, par(dedo(i)), 'middle_01'); add(1, par(chifre([[0.765, 1.43, -0.028], [0.79, 1.412, -0.01], [0.822, 1.396, -0.018]], 0.014, 0.0105)), 'thumb_01');
  add(3, par(cx([0.79, 1.4605, -0.062], [0.032, 0.007, 0.034], 0.005)), 'hand'); add(0, par(uni(0.006, ...[0, 1, 2, 3].map(i => esf([0.828, 1.4535, -0.09 + i * 0.0195], 0.0115)))), 'hand');
  // ----- botas
  const bota = par(uni(0.03, cap([0.089, 0.2, -0.032], [0.089, 0.06, -0.03], 0.054, 0.05), elip([0.09, 0.052, 0.045], [0.05, 0.045, 0.115]), cx([0.09, 0.045, -0.02], [0.046, 0.045, 0.06], 0.025)));
  add(3, inter(0.006, bota, pl([0, 1, 0], 0.26), pl([0, -1, 0], -0.016)), 'pe'); add(7, par(cx([0.091, 0.0135, 0.03], [0.052, 0.0135, 0.128], 0.008)), 'pe');
  add(0, par(inter(0.008, elip([0.09, 0.052, 0.05], [0.0555, 0.052, 0.121]), Zf(0.055), pl([0, -1, 0], -0.02))), 'pe'); add(2, par(cx([0.089, 0.108, 0.03], [0.036, 0.007, 0.03], 0.005, [28, 0, 0])), 'pe');
  // ----- pernas
  const cn = o.canela ?? 1, kz = 0.068;
  add(0, risca(chapa(canela, 0.017 * cn, par(cx([0.089, 0.31, 0.03], [0.07, 0.15, 0.075], 0.03)), Zf(-0.03)), [(x, y) => y - 0.235 - (abs(x) - 0.089) ** 2 * 6, (x, y) => (abs(abs(x) - 0.089) - 0.03)], 0.0022, 0.006), 'calf');
  add(5, par(cx([0.089, 0.335, kz - 0.003], [0.0055, 0.05, 0.012], 0.004, [-3, 0, 0])), 'calf');
  add(o.joelho === 2 ? 2 : 0, par(uni(0.012, elip([0.089, 0.528, 0.035], [0.05, 0.056, 0.042]), ...(o.joelho === 2 ? [chifre([[0.089, 0.545, 0.06], [0.089, 0.6, 0.095]], 0.024, 0.003)] : [cx([0.089, 0.528, 0.066], [0.022, 0.03, 0.014], 0.01)]))), 'calf');
  add(3, par(toro([0.089, 0.5, 0], 0.058, 0.009, 1)), 'calf');
  add(0, risca(chapa(coxa, 0.016 * (o.coxa ?? 1), par(cx([0.13, 0.735, 0.015], [0.075, 0.115, 0.12], 0.035, [0, 0, -4])), (x) => 0.075 - abs(x)), [(x, y) => y - 0.69 - (abs(x) - 0.1) * 0.6], 0.0024, 0.006), 'thigh');
  add(7, par(inter(0.004, mais(coxa, 0.008), Y(0.602, 0.628))), 'thigh'); add(7, inter(0.004, mais((x, y, z) => (x > 0 ? coxa(x, y, z) : 9), 0.01), Y(0.845, 0.868)), 'thigh');
  if (o.coldre !== 0) { add(3, cx([-0.195, 0.765, -0.005], [0.022, 0.07, 0.042], 0.01, [6, 0, 5]), 'thigh_r'); add(7, cx([-0.2, 0.81, 0.0], [0.026, 0.012, 0.046], 0.005, [6, 0, 5]), 'thigh_r'); add(4, cx([-0.2, 0.85, -0.012], [0.012, 0.03, 0.016], 0.005, [14, 0, 5]), 'thigh_r'); }
  // ----- cintura
  add(7, inter(0.004, mais(quadril, 0.018), Y(0.985, 1.03)), 'pelvis'); add(4, risca(cx([0, 1.007, 0.112 * g], [0.034, 0.03, 0.016], 0.008), [(x, y) => abs(x) - 0.016], 0.0018, 0.004), 'pelvis'); add(5, cx([0, 1.007, 0.127 * g], [0.009, 0.013, 0.005], 0.003), 'pelvis');
  for (const [x, z, w] of [[0.095, 0.085, 0.024], [0.145, 0.03, 0.022], [0.145, -0.045, 0.024], [0.08, -0.115, 0.03]]) add(7, par(risca(cx([x * g + 0.012, 0.995, z * g], [w, 0.034, 0.024], 0.009, [0, Math.atan2(x, z) / R, 0]), [(a, y) => y - 1.008], 0.0018, 0.004)), 'pelvis');
  if (o.saia) for (const [x, z, a, h] of [[0, 0.118, 0, 0.1], [0.1, 0.09, 38, 0.115], [0.158, 0.0, 88, 0.12], [0.1, -0.12, 145, 0.12], [0, -0.14, 180, 0.13]]) add(x ? 0 : 2, par(risca(cx([x * g, 0.955 - h * 0.62, z * g + (z > 0 ? 0.02 : -0.012)], [0.043, h * 0.72, 0.0085], 0.006, [z > 0.05 ? -9 : z < -0.05 ? 9 : 0, a, x > 0.12 ? 9 : 0], 0.8), [(b, y) => (((y * 26) % 1) - 0.5) / 26], 0.0018, 0.003)), 'pelvis');
  // ----- tronco
  const pe = o.peito || 1, base = uni(0.05, peito, barriga);
  if (pe === 1) {   // placa em V com gola
    add(0, risca(chapa(base, 0.027, cx([0, 1.335, 0.03], [0.165 * g, 0.125, 0.15], 0.05, [-4, 0, 0], 1.12), (x, y, z) => 1.2 + abs(x) * 0.28 - y), [(x, y) => abs(x) - 0.012 - (y - 1.21) * 0.32, (x, y) => y - 1.37 - abs(x) * 0.32, (x, y, z) => abs(z + 0.02) + (y < 1.3 ? 0 : 1)], 0.0026, 0.007), 'spine_03', 0.006);
    add(2, inter(0.005, mais(base, 0.033), (x, y) => abs(y - 1.385 - abs(x) * 0.4) - 0.0095, (x) => abs(abs(x) - 0.092) - 0.042, Zf(0)), 'spine_03');
  } else if (pe === 2) {   // bloco pesado com reator no centro
    add(0, risca(uni(0.02, chapa(base, 0.045, cx([0, 1.33, 0.02], [0.2 * g, 0.14, 0.18], 0.05)), par(cx([0.085, 1.37, 0.115 * g], [0.066, 0.058, 0.045], 0.022, [-10, 18, 0]))), [(x, y) => abs(x) - 0.022, (x, y) => y - 1.285 + abs(x) * 0.1], 0.003, 0.009), 'spine_03', 0.008);
    add(3, toro([0, 1.3, 0.158 * g], 0.036, 0.011, 2), 'spine_03'); add(5, inter(0.004, esf([0, 1.3, 0.135 * g], 0.041), Zf(0.1)), 'spine_03'); add(4, par(cx([0.105, 1.235, 0.125 * g], [0.03, 0.012, 0.018], 0.005, [0, 30, 12])), 'spine_03');
  } else if (pe === 3) {   // colete leve cruzado
    add(0, risca(chapa(base, 0.02, cx([0, 1.34, 0.04], [0.15 * g, 0.1, 0.14], 0.045, [0, 0, 0], 1.15), (x, y) => 1.245 + (0.1 - abs(x)) * 0.32 - y), [(x, y) => abs(x) - 0.05 - abs(y - 1.34) * 0.4], 0.0022, 0.006), 'spine_03');
    add(7, inter(0.004, mais(uni(0.05, base, ombroS), 0.026), (x, y, z) => abs((x * 0.72 + (y - 1.32) * 0.69)) - 0.021), 'spine_03'); add(5, inter(0.004, cx([0, 1.4, 0.13 * g], [0.016, 0.022, 0.018], 0.004, [0, 0, 45]), Zf(0)), 'spine_03'); add(4, inter(0.004, cx([0, 1.4, 0.124 * g], [0.026, 0.03, 0.018], 0.004, [0, 0, 45])), 'spine_03');
    for (const i of [0, 1, 2]) add(7, cx([0.055 - i * 0.05, 1.27 + i * 0.047, 0.142 * g - i * 0.004], [0.017, 0.028, 0.014], 0.006, [0, 0, -44]), 'spine_03');
  } else {   // couraça musculosa com costelas
    add(0, risca(uni(0.018, chapa(base, 0.024, cx([0, 1.35, 0.03], [0.17 * g, 0.105, 0.15], 0.045)), par(elip([0.074, 1.36, 0.088 * g], [0.078, 0.066, 0.052]))), [(x) => x, (x, y) => y - 1.42 + abs(x) * 0.25], 0.0026, 0.007), 'spine_03');
    for (const [i, w] of [[0, 0.115], [1, 0.1], [2, 0.09]]) add(i % 2 ? 2 : 0, inter(0.006, mais(base, 0.019), (x, y) => abs(y - 1.235 + i * 0.052 - abs(x) * 0.35) - 0.021, (x) => abs(x) - w, Zf(0)), 'spine_02');
    add(5, cx([0, 1.325, 0.142 * g], [0.008, 0.035, 0.012], 0.004), 'spine_03');
  }
  if (pe !== 4) for (const i of [0, 1, 2]) add(i === 1 ? 3 : 0, inter(0.006, mais(barriga, 0.014 + (pe === 2 ? 0.012 : 0)), (x, y) => abs(y - 1.185 + i * 0.05 - abs(x) * 0.18) - 0.021, (x) => abs(x) - (0.085 - i * 0.008) * g, Zf(0)), i ? 'spine_01' : 'spine_02');
  if (o.cartucheira) for (const s of [-1, 1]) {   // cartucheiras cruzadas, com as balas à mostra
    const fx = (x, y) => x * s * 0.76 + (y - 1.33) * 0.65; add(7, inter(0.004, mais(uni(0.05, base, ombroS), 0.024), (x, y) => abs(fx(x, y)) - 0.0225, (x, y) => 1.13 - y), 'spine_03');
    for (let i = -3; i < 4; i++) { const t = i * 0.031, px = t * 0.65 * s, py = 1.33 - t * 0.76, r = 0.128 * g * sqrt(max(0.1, 1 - (px / (0.19 * g)) ** 2)) * (1 - max(0, 1.27 - py) * 0.9) + 0.014; add(4, cap([px - 0.016 * s * 0.76, py - 0.016 * 0.65, r], [px + 0.017 * s * 0.76, py + 0.017 * 0.65, r], 0.0072, 0.0055), 'spine_03', 0.002); }
  }
  if (o.pelo) for (let i = 0; i < 17; i++) for (const c of [0, 1]) { const a = (i + c * 0.5) / 17 * PI * 2, r = 0.098 + c * 0.03, sx = sin(a), cz = cos(a), y0 = 1.525 - c * 0.03; add(c ? 7 : 2, chifre([[sx * r * 1.12, y0, cz * r - 0.02], [sx * (r + 0.055) * 1.25, y0 - 0.028 - (i % 3) * 0.006, cz * (r + 0.05) - 0.02], [sx * (r + 0.07) * 1.3, y0 - 0.075 - (i % 2) * 0.016, cz * (r + 0.058) - 0.02]], 0.026, 0.003), 'spine_03'); }   // gola de pelo
  if (o.crista) for (let i = 0; i < 9; i++) { const y = 1.5 - i * 0.055, z = (i < 5 ? -0.15 : -0.128) * g - 0.006; add(i % 2 ? 5 : 2, chifre([[0, y, z + 0.02], [0, y + 0.012, z - 0.035], [0, y + 0.05 - i * 0.002, z - 0.075 + i * 0.004]], 0.0135 - i * 0.0006, 0.002), y > 1.3 ? 'spine_03' : y > 1.15 ? 'spine_02' : 'spine_01'); }   // espinhos descendo a coluna
  // gola e costas
  add(o.gola === 2 ? 0 : 3, risca(menos(cap([0, 1.455, -0.03], [0, o.gola === 2 ? 1.56 : 1.505, -0.018], 0.118, o.gola === 2 ? 0.128 : 0.1), cap([0, 1.42, -0.01], [0, 1.7, 0.015], 0.092, 0.115), 0.008), [(x) => abs(x) - 0.05], 0.002, 0.004), 'spine_03');
  add(0, risca(chapa(base, 0.024, cx([0, 1.33, -0.1], [0.15 * g, 0.135, 0.1], 0.04), Zt(0.0)), [(x) => abs(x) - 0.028], 0.0024, 0.006), 'spine_03'); for (let i = 0; i < 6; i++) add(3, cx([0, 1.05 + i * 0.034, -0.105 * g - 0.008], [0.018 + i * 0.001, 0.012, 0.016], 0.006), i < 2 ? 'spine_01' : 'spine_02');
  // ----- braços
  const omb = o.ombro || 1;
  if (omb === 1) { const s = elip([0.222, 1.462, -0.063], [0.092, 0.072, 0.084]); add(0, par(risca(inter(0.008, s, pl([0.25, -1, 0], -1.375)), [(x, y) => y - 1.482 - (x - 0.22) * -0.3], 0.0024, 0.006)), 'upperarm'); add(2, par(inter(0.004, mais(s, 0.004), (x, y) => abs(y - 1.45 + (x - 0.22) * 0.32) - 0.0055)), 'upperarm'); }
  if (omb === 2) { const s = uni(0.02, elip([0.225, 1.49, -0.062], [0.125, 0.092, 0.118]), cx([0.225, 1.5, -0.062], [0.085, 0.07, 0.1], 0.035, [0, 0, -14])); add(0, par(risca(menos(inter(0.01, s, pl([0.3, -1, 0], -1.36)), elip([0.235, 1.42, -0.062], [0.095, 0.085, 0.09])), [(x, y) => x - 0.275 + (y - 1.5) * 0.25, (x, y, z) => abs(z + 0.062) - 0.045], 0.003, 0.008)), 'upperarm'); add(2, par(inter(0.005, mais(s, 0.007), (x, y) => abs(x - 0.31 + (y - 1.48) * 0.3) - 0.011, pl([0, -1, 0], -1.43))), 'upperarm'); add(5, par(cx([0.225, 1.535, 0.05], [0.03, 0.007, 0.01], 0.003, [-24, 0, -12])), 'upperarm'); }
  if (omb === 3) { for (const i of [0, 1, 2]) add(i === 1 ? 2 : 0, par(menos(inter(0.004, elip([0.2 + i * 0.034, 1.475 - i * 0.02, -0.066], [0.085 - i * 0.004, 0.075, 0.088]), pl([-1, 0.25, 0], 0.16 - i * 0.034)), elip([0.215, 1.425, -0.064], [0.1, 0.066, 0.076]))), 'upperarm'); add(0, par(cx([0.255, 1.55, -0.12], [0.0075, 0.075, 0.042], 0.006, [-38, 0, -24], 0.45)), 'upperarm'); add(5, par(cx([0.257, 1.55, -0.098], [0.0055, 0.055, 0.004], 0.003, [-38, 0, -24])), 'upperarm'); }
  if (omb === 4) for (const i of [0, 1, 2, 3]) add(i % 2 ? 2 : 0, par(risca(cx([0.268 + i * 0.027, 1.505 - i * 0.038, -0.064], [0.0095, 0.034, 0.09 - i * 0.004], 0.007, [0, 0, 38 - i * 9]), [(x, y, z) => (((z * 30) % 1) - 0.5) / 30], 0.0016, 0.003)), 'upperarm');
  if (omb === 4) add(4, par(cx([0.225, 1.52, -0.064], [0.05, 0.012, 0.075], 0.008, [0, 0, -16])), 'upperarm');
  add(7, par(inter(0.004, mais(braco, 0.007), Xe(0.352, 0.375))), 'upperarm'); add(0, par(risca(chapa(braco, 0.013, Xe(0.375, 0.437), pl([0, -1, 0], -1.41)), [(x) => x - 0.405], 0.002, 0.005)), 'upperarm');
  add(3, par(elip([0.466, 1.441, -0.105], [0.035, 0.035, 0.026])), 'lowerarm');
  const ab = o.antebraco ?? 1, bra = par(cap([0.505, 1.441, -0.069], [0.705, 1.441, -0.065], 0.06 * ab, 0.047 * ab));
  add(0, risca(inter(0.008, bra, Xe(0.51, 0.7), pl([0, -1, 0], -1.405)), [(x) => abs(x) - 0.655, (x, y, z) => z + 0.066 + (abs(x) - 0.6) * 0.2], 0.0024, 0.006), 'lowerarm'); add(3, inter(0.006, mais(bra, -0.007), Xe(0.52, 0.715)), 'lowerarm');
  add(5, par(cx([0.585, 1.441 + 0.0545 * ab, -0.068], [0.045, 0.007, 0.0045], 0.003, [0, 0, -3])), 'lowerarm'); add(2, inter(0.004, mais(bra, 0.004), Xe(0.673, 0.69)), 'lowerarm');
  if (o.lamina) add(4, par(menos(cx([0.6, 1.475, -0.125], [0.1, 0.006, 0.026], 0.004, [38, -9, 0]), cx([0.66, 1.5, -0.16], [0.05, 0.02, 0.02], 0.002, [38, 14, 0]))), 'lowerarm');
  if (o.garra) for (const z of [-0.09, -0.062, -0.034]) add(4, par(chifre([[0.79, 1.468, z], [0.86, 1.478, z], [0.93, 1.455, z]], 0.0075, 0.0015)), 'hand');
  // ----- costas
  const co = o.costas || 0;
  if (co === 1) { add(3, risca(cx([0, 1.33, -0.175 * g], [0.095, 0.11, 0.042], 0.018, [4, 0, 0], 0.9), [(x, y) => y - 1.36, (x) => abs(x) - 0.055], 0.0024, 0.006), 'spine_03'); add(0, par(cx([0.115, 1.3, -0.165], [0.022, 0.085, 0.034], 0.014)), 'spine_03'); add(5, cx([0, 1.395, -0.216 * g], [0.04, 0.006, 0.008], 0.003, [4, 0, 0]), 'spine_03'); add(4, chifre([[0.08, 1.42, -0.18], [0.085, 1.66, -0.2]], 0.005, 0.0025), 'spine_03'); }
  if (co === 2) { add(3, cx([0, 1.33, -0.18], [0.09, 0.12, 0.05], 0.02), 'spine_03'); add(0, par(risca(cap([0.095, 1.23, -0.22], [0.105, 1.46, -0.205], 0.052, 0.058), [(x, y) => y - 1.3, (x, y) => y - 1.4], 0.003, 0.006)), 'spine_03'); add(5, par(inter(0.003, cap([0.106, 1.44, -0.205], [0.107, 1.502, -0.202], 0.041), pl([0, -1, 0], -1.45))), 'spine_03'); add(4, par(toro([0.106, 1.505, -0.202], 0.047, 0.01, 1)), 'spine_03'); add(5, par(cap([0.093, 1.172, -0.225], [0.093, 1.19, -0.225], 0.034)), 'spine_03'); add(4, par(toro([0.0935, 1.19, -0.224], 0.042, 0.011, 1)), 'spine_03'); }
  if (co === 3) { add(3, cx([0, 1.35, -0.165], [0.07, 0.1, 0.045], 0.02), 'spine_03'); add(5, par(cap([0.045, 1.24, -0.19], [0.045, 1.25, -0.19], 0.022)), 'spine_03'); add(4, par(toro([0.045, 1.255, -0.19], 0.027, 0.008, 1)), 'spine_03');   // asas recolhidas: penas de chapa em leque
    for (const i of [0, 1, 2, 3]) add(i % 2 ? 2 : 0, par(cx([0.13 + i * 0.05, 1.42 - i * 0.075, -0.215 - i * 0.008], [0.024, 0.15 - i * 0.014, 0.0065], 0.005, [6, 12, -30 - i * 13], 0.35)), 'spine_03'); add(5, par(cx([0.115, 1.5, -0.2], [0.006, 0.09, 0.008], 0.003, [6, 12, -30])), 'spine_03'); }
  if (co === 4) { const pano = (x, y, z) => { const v = 1.47 - y, w = 0.125 + v * 0.13, zz = -0.135 - v * 0.115 - 0.013 * cos(x * 52 + v * 3) * min(1, v * 3), dz = abs(z - zz) - 0.005; return max(dz * 0.75, abs(x) - w, y - 1.48, 0.62 + 0.05 * abs(sin(x * 21)) - y); }; add(2, pano, 'capa'); add(4, par(cap([0.12, 1.475, -0.1], [0.125, 1.478, -0.09], 0.022)), 'spine_03'); }
  if (co === 5) { for (const s of [-1, 1]) add(7, cx([0.03 * s, 1.33, -0.165], [0.021, 0.27, 0.014], 0.009, [0, 0, 34 * s]), 'spine_03'); for (const s of [-1, 1]) { add(4, cx([0.188 * s, 1.555, -0.168], [0.03, 0.006, 0.02], 0.004, [0, 0, 34 * s]), 'spine_03'); add(2, risca(cx([0.225 * s, 1.612, -0.168], [0.013, 0.058, 0.013], 0.008, [0, 0, -34 * s]), [(x, y) => (((y * 60) % 1) - 0.5) / 60], 0.002, 0.003), 'spine_03'); } }
  o.cabeca(add); return P;
}
// ---------- cabeças
const H = [0, 1.685, 0.012], casco = elip(H, [0.108, 0.135, 0.128]), queixo = elip([0, 1.625, 0.045], [0.08, 0.075, 0.09]), craneo = uni(0.05, casco, queixo);
const na = (e, ...r) => inter(0.004, mais(craneo, e), ...r);
const CAB = {
  vulto(add) {
    add(3, risca(craneo, [(x, y, z) => (z > 0.05 ? y - 1.605 + abs(x) * 0.25 : 1), (x, y, z) => (z > 0.05 ? y - 1.625 + abs(x) * 0.25 : 1), (x, y, z) => (z > 0.05 ? y - 1.645 + abs(x) * 0.25 : 1)], 0.0024, 0.006), 'Head');
    add(0, na(0.008, (x, y, z) => y - 1.672 + abs(x) * 0.12, (x, y) => 1.575 - y, (x, y, z) => 0.05 + abs(x) * 0.35 - z, (x) => 0.013 - abs(x)), 'Head');
    add(5, na(0.0045, (x, y) => abs(y - 1.692 - abs(x) * 0.42) - 0.0105 + abs(x) * 0.05, Zf(0.045), (x) => 0.007 - abs(x)), 'Head');
    const capuz = uni(0.05, elip([0, 1.7, -0.012], [0.142, 0.158, 0.155]), cap([0, 1.76, -0.09], [0, 1.77, -0.19], 0.07, 0.018), elip([0, 1.56, -0.05], [0.135, 0.09, 0.12]));
    add(2, risca(menos(menos(capuz, elip([0, 1.665, 0.03], [0.119, 0.148, 0.16]), 0.012), (x, y, z) => 0.075 - z, 0.012), [(x) => x], 0.002, 0.004), 'Head');
    add(7, uni(0.02, toro([0, 1.505, -0.012], 0.105, 0.036, 1), toro([0, 1.475, 0.012], 0.115, 0.03, 1)), 'spine_03');
    for (const s of [-1, 1]) add(7, (x, y, z) => { const v = 1.49 - y, c = s * (0.045 + v * 0.1), zz = -0.14 - v * 0.24 - 0.012 * sin(v * 26 + s); return max((abs(z - zz) - 0.006) * 0.75, abs(x - c) - 0.034 - v * 0.02, -v, v - 0.42 - 0.05 * s + (x - c) * 0.6 * s); }, 'spine_03');
  },
  tita(add) {
    const b = uni(0.035, cx([0, 1.69, 0.0], [0.112, 0.118, 0.125], 0.058), cx([0, 1.62, 0.055], [0.082, 0.06, 0.085], 0.03, [8, 0, 0]));
    add(0, risca(b, [(x, y) => abs(x) - 0.04 - (1.75 - y) * 0.1, (x, y, z) => (abs(x) > 0.07 ? z - 0.02 : 1)], 0.0028, 0.008), 'Head');
    add(3, inter(0.006, mais(b, 0.005), (x, y) => abs(y - 1.698) - 0.034, (x, y, z) => 0.035 - z), 'Head'); add(6, inter(0.004, mais(b, 0.0085), (x, y) => abs(y - 1.698 - abs(x) * 0.08) - 0.022, (x, y, z) => 0.05 - z), 'Head'); add(5, inter(0.003, mais(b, 0.011), (x, y) => abs(y - 1.698 - abs(x) * 0.08) - 0.0045, (x, y, z) => 0.06 - z, (x) => abs(x) - 0.082), 'Head');
    add(2, risca(uni(0.01, cx([0, 1.79, 0.0], [0.017, 0.04, 0.125], 0.01, [-6, 0, 0]), cx([0, 1.755, 0.12], [0.015, 0.03, 0.012], 0.006, [-20, 0, 0])), [(x, y, z) => (((z * 28) % 1) - 0.5) / 28], 0.0022, 0.005), 'Head');
    add(3, risca(cx([0, 1.602, 0.135], [0.04, 0.03, 0.018], 0.008, [10, 0, 0]), [(x) => abs(abs(x) - 0.014) - 0.007], 0.002, 0.01), 'Head'); add(3, par(cap([0.105, 1.675, 0], [0.128, 1.675, 0], 0.036)), 'Head'); add(4, par(toro([0.127, 1.675, 0], 0.027, 0.007, 0)), 'Head'); add(2, par(cap([0.068, 1.6, 0.115], [0.074, 1.6, 0.13], 0.016)), 'Head'); add(4, chifre([[0.128, 1.7, -0.02], [0.13, 1.9, -0.05]], 0.006, 0.0025), 'Head');
  },
  falcao(add) {
    add(0, risca(uni(0.045, craneo, elip([0, 1.73, -0.05], [0.09, 0.09, 0.11])), [(x, y, z) => abs(x) - 0.035 - (z + 0.1) * 0.12, (x, y, z) => (z < 0.05 ? y - 1.66 - z * 0.3 : 1)], 0.0024, 0.006), 'Head');
    add(4, risca(inter(0.008, uni(0.025, cap([0, 1.7, 0.095], [0, 1.655, 0.2], 0.052, 0.014), cap([0, 1.655, 0.198], [0, 1.632, 0.196], 0.014, 0.006)), par(cx([0, 1.67, 0.15], [0.05, 0.075, 0.09], 0.01))), [(x, y, z) => y - 1.655 + (z - 0.1) * 0.22], 0.0022, 0.006), 'Head');
    add(6, par(na(0.007, (x, y, z) => abs(y - 1.705 - (x - 0.05) * 0.38) - 0.021 + (x - 0.05) * 0.08, (x) => 0.026 - x, (x) => x - 0.112, Zf(0.03))), 'Head'); add(5, par(na(0.0095, (x, y) => abs(y - 1.73 - (x - 0.05) * 0.42) - 0.0045, (x) => 0.03 - x, Zf(0.03))), 'Head');
    for (const [i, a] of [[0, -48], [1, -62], [2, -76]]) add(i === 1 ? 5 : 2, cx([0, 1.8 + 0.012 * (1 - i), -0.06 - i * 0.045], [0.0065 - (i === 1 ? 0.0015 : 0), 0.085 - i * 0.008, 0.021], 0.005, [a, 0, 0], 0.4), 'Head');
    add(2, par(cx([0.108, 1.715, -0.075], [0.006, 0.08, 0.026], 0.005, [-66, 0, -10], 0.35)), 'Head'); add(3, par(cap([0.1, 1.67, -0.005], [0.117, 1.67, -0.005], 0.026)), 'Head');
  },
  onca(add) {
    const fuc = uni(0.03, elip([0, 1.64, 0.115], [0.056, 0.042, 0.062]), cap([0, 1.7, 0.1], [0, 1.665, 0.165], 0.03, 0.02));
    add(0, risca(uni(0.03, craneo, fuc, par(elip([0.07, 1.64, 0.06], [0.05, 0.05, 0.055]))), [(x, y, z) => (y > 1.7 ? abs(x) - 0.03 - (y - 1.7) * 0.25 : 1), (x, y, z) => (z > 0.1 ? y - 1.625 : 1), (x, y, z) => (z > 0.09 && y < 1.65 && y > 1.625 ? x : 1)], 0.0024, 0.007), 'Head');
    add(3, elip([0, 1.672, 0.176], [0.02, 0.012, 0.01]), 'Head'); add(5, par(inter(0.003, mais(uni(0.03, craneo, fuc), 0.007), (x, y) => abs(y - 1.706 - (x - 0.05) * 0.5) - 0.0115 + abs(x - 0.055) * 0.16, (x) => 0.024 - x, (x) => x - 0.094, Zf(0.03))), 'Head');
    add(2, par(inter(0.004, mais(craneo, 0.01), (x, y) => abs(y - 1.735 - (x - 0.05) * 0.5) - 0.009, (x) => 0.02 - x, (x) => x - 0.1, Zf(0.02))), 'Head');
    const or = par(inter(0.006, elip([0.086, 1.81, -0.01], [0.042, 0.062, 0.03]), pl([-0.3, -1, 0], -1.79 / 1.044))); add(0, menos(or, par(elip([0.09, 1.815, 0.018], [0.026, 0.042, 0.02])), 0.004), 'Head'); add(2, par(elip([0.088, 1.808, 0.002], [0.027, 0.04, 0.012])), 'Head');
    add(4, par(chifre([[0.03, 1.627, 0.15], [0.032, 1.585, 0.158]], 0.0085, 0.0015)), 'Head'); add(4, par(chifre([[0.024, 1.6, 0.148], [0.024, 1.625, 0.152]], 0.006, 0.0015)), 'Head'); add(3, elip([0, 1.595, 0.095], [0.045, 0.025, 0.06]), 'Head');
    for (const i of [0, 1, 2]) add(2, par(chifre([[0.098, 1.7 - i * 0.045, -0.005], [0.145 - i * 0.006, 1.7 - i * 0.055, -0.055]], 0.017, 0.002)), 'Head');
    add(3, chifre([[0, 0.98, -0.13], [0.015, 0.9, -0.25], [0.05, 0.86, -0.37], [0.1, 0.9, -0.47], [0.13, 1.0, -0.51]], 0.024, 0.017), 'pelvis'); add(2, chifre([[0.128, 0.99, -0.507], [0.142, 1.05, -0.51]], 0.025, 0.012), 'pelvis');
  },
  iara(add) {
    add(0, risca(craneo, [(x, y, z) => (z < 0.03 ? abs(x) - 0.045 : 1), (x, y, z) => (z < 0.02 ? y - 1.68 : 1)], 0.0022, 0.005), 'Head');
    add(6, na(0.0075, (x, y, z) => 0.028 + abs(x) * 0.2 - z, (x, y) => 1.608 + abs(x) * 0.35 - y, (x, y) => y - 1.765 + abs(x) * 0.25), 'Head'); add(4, na(0.0095, (x, y, z) => { const a = 0.028 + abs(x) * 0.2 - z, b = 1.608 + abs(x) * 0.35 - y, c = y - 1.765 + abs(x) * 0.25; return abs(max(a, b, c)) - 0.0042; }, Zf(0.0)), 'Head');
    // barbatanas: três espinhos com membrana entre eles, de cada lado
    const esp = [[0.17, 1.83, -0.03], [0.185, 1.775, -0.1], [0.165, 1.69, -0.125]], raiz = [0.108, 1.695, -0.01];
    const memb = par((x, y, z) => { const v = [x - raiz[0], y - raiz[1], z - raiz[2]], u = [0.062, 0.1, -0.055], w = [0.057, -0.005, -0.115], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], L = hypot(...n), d = abs((v[0] * n[0] + v[1] * n[1] + v[2] * n[2]) / L) - 0.0065, a = Math.atan2(v[1], -v[2]), r = hypot(...v); return max(d, r - 0.112 - 0.022 * abs(cos((a - 0.1) * 2.35)), -a - 0.05, a - 1.42); });
    add(5, memb, 'Head'); for (const e of esp) add(2, par(chifre([raiz, e], 0.0115, 0.0035)), 'Head');
    add(4, par(cap([0.103, 1.69, -0.005], [0.12, 1.69, -0.005], 0.026)), 'Head'); add(5, par(cap([0.119, 1.69, -0.005], [0.1235, 1.69, -0.005], 0.013)), 'Head');
    add(2, (x, y, z) => { const a = Math.atan2(z - 0.0, y - 1.68), r = hypot(y - 1.68, z), t = (a + 2.2) / 2.5; return max(abs(x) - 0.009, r - 0.135 - 0.062 * sin(max(0, min(1, t)) * PI) - 0.008 * abs(sin(a * 9)), -(a + 2.2), a - 0.3, 0.1 - r) * 0.8; }, 'Head');
  },
  carranca(add) {
    add(0, risca(uni(0.03, craneo, elip([0, 1.64, 0.1], [0.062, 0.05, 0.05]), par(elip([0.066, 1.665, 0.085], [0.034, 0.03, 0.035])), cap([0, 1.7, 0.125], [0, 1.668, 0.158], 0.016, 0.022)), [(x, y, z) => (y > 1.73 && z > 0 ? abs(x) - 0.02 : 1), (x, y, z) => (z > 0.06 ? hypot(abs(x) - 0.066, y - 1.665) - 0.03 : 1)], 0.0024, 0.005), 'Head');
    add(2, par(chifre([[0.012, 1.708, 0.143], [0.05, 1.735, 0.132], [0.095, 1.765, 0.095], [0.118, 1.8, 0.06]], 0.0165, 0.006)), 'Head'); add(5, par(elip([0.045, 1.703, 0.122], [0.024, 0.0115, 0.014])), 'Head');
    add(3, menos(elip([0, 1.612, 0.115], [0.062, 0.026, 0.045]), elip([0, 1.612, 0.17], [0.045, 0.012, 0.03])), 'Head'); for (const i of [0, 1, 2, 3]) { add(4, par(chifre([[0.008 + i * 0.0145, 1.632, 0.155 - i * i * 0.0035], [0.008 + i * 0.0145, i === 2 ? 1.592 : 1.614, 0.159 - i * i * 0.0035]], 0.0072, i === 2 ? 0.001 : 0.004)), 'Head'); add(4, par(chifre([[0.008 + i * 0.0145, 1.592, 0.15 - i * i * 0.0035], [0.008 + i * 0.0145, i === 3 ? 1.632 : 1.605, 0.154 - i * i * 0.0035]], 0.0068, i === 3 ? 0.001 : 0.004)), 'Head'); }
    add(4, par(risca(chifre([[0.075, 1.775, 0.03], [0.13, 1.835, 0.03], [0.165, 1.91, 0.02], [0.158, 1.985, 0.0], [0.13, 2.035, -0.01]], 0.03, 0.004), [(x, y) => (((y * 32 + x * 14) % 1) - 0.5) / 36], 0.0022, 0.003)), 'Head'); add(2, par(toro([0.083, 1.783, 0.03], 0.027, 0.01, 1)), 'Head');
    for (const [y, x, z, a] of [[1.82, 0, -0.06, 0], [1.8, 0.055, -0.07, 14], [1.74, 0.1, -0.06, 28], [1.67, 0.115, -0.055, 48], [1.6, 0.1, -0.06, 70], [1.75, 0.035, -0.11, 8], [1.67, 0.06, -0.11, 30], [1.6, 0.045, -0.1, 50]]) add(a % 28 ? 7 : 2, par(chifre([[x, y, z], [x * 1.45 + 0.004, y + 0.02 - a * 0.0006, z - 0.055], [x * 1.75 + 0.008, y - 0.015 - a * 0.0009, z - 0.115]], 0.032, 0.003)), 'Head');
    add(2, chifre([[0, 1.585, 0.12], [0, 1.545, 0.135], [0, 1.5, 0.128]], 0.02, 0.003), 'Head');
  },
};
Object.assign(CAB, {
  // chapéu de meia-lua com estrelas, óculos redondos e respirador
  sertao(add) {
    add(3, risca(craneo, [(x, y, z) => (z < 0.02 ? abs(x) - 0.05 : 1), (x, y, z) => (z < 0.02 ? y - 1.64 : 1)], 0.0022, 0.005), 'Head');
    const copa = uni(0.03, elip([0, 1.775, -0.008], [0.12, 0.098, 0.135]), cx([0, 1.8, -0.01], [0.075, 0.062, 0.095], 0.04)), so = pl([0, -1, 0], -1.742);
    add(0, risca(inter(0.008, copa, so), [(x) => abs(x) - 0.032], 0.0024, 0.005), 'Head'); add(7, inter(0.004, mais(copa, 0.006), Y(1.748, 1.778)), 'Head');
    const lua = (zc, H, L, dir) => (x, y, z) => { const v = max(0, y - 1.745), c = zc + dir * (0.05 * sqrt(min(1, v / 0.03)) + v * 0.12) - dir * x * x * 1.25, borda = hypot(x / L, max(0, y - 1.75) / H) - 1; return max(abs(z - c) - 0.0085, borda * 0.13, 1.742 - y - abs(x) * 0.06); };
    const fr = lua(0.085, 0.165, 0.218, 1), tr = lua(-0.09, 0.14, 0.2, -1); add(0, fr, 'Head', 0.003); add(0, tr, 'Head', 0.003);
    const trim = (f, H, L) => (x, y, z) => max(f(x, y, z) - 0.0045, abs(hypot(x / L, max(0, y - 1.75) / H) - 0.955) * 0.15 - 0.0062); add(4, trim(fr, 0.165, 0.218), 'Head', 0.002); add(4, trim(tr, 0.14, 0.2), 'Head', 0.002);
    const estrela = (px, py, R0, pz) => (x, y, z) => { const a = Math.atan2(x - px, y - py), r = hypot(x - px, y - py), k = abs(((a / (PI * 2) * 5) % 1 + 1) % 1 - 0.5) * 2; return max((r - R0 * (0.46 + 0.54 * k ** 1.6)) * 0.62, abs(z - pz(px, py)) - 0.012); };
    const sup = (x, y) => 0.085 + 0.05 + (y - 1.745) * 0.12 - x * x * 1.25 + 0.004; add(5, estrela(0, 1.832, 0.034, sup), 'Head', 0.002); for (const s of [-1, 1]) { add(4, estrela(0.083 * s, 1.815, 0.025, sup), 'Head', 0.002); add(5, inter(0.002, esf([0.143 * s, 1.79, sup(0.143, 1.79)], 0.0115)), 'Head', 0.002); }
    add(7, par(chifre([[0.106, 1.745, 0.02], [0.1, 1.66, 0.045], [0.06, 1.585, 0.075]], 0.0065, 0.006)), 'Head');   // jugular
    add(3, na(0.012, (x, y) => abs(y - 1.69) - 0.02), 'Head'); add(4, par(toro([0.041, 1.69, 0.128], 0.0315, 0.0095, 2)), 'Head'); add(5, par(elip([0.041, 1.69, 0.13], [0.029, 0.029, 0.017])), 'Head', 0.002);
    add(0, risca(uni(0.016, elip([0, 1.618, 0.122], [0.049, 0.043, 0.047]), cx([0, 1.612, 0.158], [0.022, 0.024, 0.016], 0.008)), [(x, y, z) => (z > 0.14 ? (((y * 90) % 1) - 0.5) / 90 : 1)], 0.002, 0.005), 'Head'); add(3, par(cap([0.05, 1.605, 0.12], [0.083, 1.592, 0.14], 0.0245)), 'Head'); add(4, par(cap([0.08, 1.593, 0.138], [0.0895, 1.589, 0.142], 0.0185)), 'Head'); add(5, par(cap([0.0885, 1.5895, 0.1415], [0.0915, 1.588, 0.1428], 0.0085)), 'Head');
    // lenço no pescoço
    add(2, uni(0.02, toro([0, 1.507, -0.012], 0.103, 0.03, 1), (x, y, z) => { const v = 1.52 - y, zz = 0.112 + v * 0.36 - x * x * 2.2 + 0.006 * sin(x * 70); return max((abs(z - zz) - 0.0065) * 0.8, abs(x) - 0.105 + v * 0.7, -v, v - 0.15); }), 'spine_03'); add(4, cap([0, 1.497, 0.128], [0, 1.483, 0.139], 0.013), 'spine_03');
  },
  // caveira de veado: focinho comprido, órbitas acesas e galhada que se abre
  anhanga(add) {
    add(3, mais(craneo, -0.008), 'Head');
    const osso = uni(0.035, elip([0, 1.735, 0.03], [0.092, 0.07, 0.09]), elip([0, 1.685, 0.105], [0.062, 0.05, 0.062]), cap([0, 1.675, 0.12], [0, 1.608, 0.212], 0.04, 0.0265), par(elip([0.068, 1.678, 0.07], [0.03, 0.028, 0.045])));
    const orb = par(elip([0.062, 1.71, 0.115], [0.029, 0.0235, 0.036])), nar = par(elip([0.0135, 1.614, 0.232], [0.0085, 0.02, 0.022]));
    add(0, risca(menos(menos(inter(0.01, osso, (x, y, z) => -0.03 - z), orb, 0.007), nar, 0.004), [(x, y, z) => (y > 1.7 ? x + 0.0035 * sin(y * 190) : 1), (x, y, z) => (z > 0.13 ? abs(x) - 0.021 - 0.002 * sin(z * 200) : 1), (x, y, z) => (y > 1.76 ? z - 0.055 - 0.004 * sin(x * 160) : 1)], 0.0017, 0.005), 'Head');
    add(3, par(elip([0.06, 1.709, 0.103], [0.027, 0.022, 0.024])), 'Head'); add(5, par(elip([0.064, 1.71, 0.124], [0.0185, 0.0155, 0.0155])), 'Head', 0.002);
    add(0, risca(uni(0.012, par(chifre([[0.068, 1.63, 0.05], [0.045, 1.585, 0.12], [0.018, 1.568, 0.19]], 0.0165, 0.0115)), cap([-0.012, 1.566, 0.193], [0.012, 1.566, 0.193], 0.0125)), [(x, y, z) => z - 0.1], 0.0018, 0.004), 'Head'); for (let i = 0; i < 5; i++) add(4, par(cap([0.031 - i * 0.0028, 1.616 - i * 0.0065, 0.138 + i * 0.0145], [0.03 - i * 0.0028, 1.603 - i * 0.0065, 0.139 + i * 0.0145], 0.0062, 0.004)), 'Head', 0.002);
    // galhada
    const G1 = [[0.05, 1.775, 0.01], [0.092, 1.84, -0.03], [0.165, 1.895, -0.05], [0.215, 1.965, -0.03], [0.225, 2.04, 0.01]], pontas = [[[0.088, 1.832, -0.026], [0.102, 1.865, 0.045], [0.108, 1.918, 0.075]], [[0.15, 1.885, -0.047], [0.142, 1.955, -0.035], [0.15, 2.022, -0.02]], [[0.205, 1.945, -0.037], [0.262, 1.975, -0.045], [0.298, 2.02, -0.03]], [[0.12, 1.862, -0.04], [0.15, 1.858, -0.11], [0.185, 1.89, -0.155]]];
    add(4, par(risca(uni(0.014, chifre(G1, 0.0185, 0.0065), ...pontas.map(p => chifre(p, 0.0125, 0.0035))), [(x, y, z) => (((x * 30 + y * 22 + sin(z * 60) * 0.3) % 1) - 0.5) / 60], 0.0014, 0.0022)), 'Head'); add(7, par(toro([0.054, 1.782, 0.007], 0.021, 0.0095, 1)), 'Head');
    for (const p of [G1[4], ...pontas.map(q => q[2])]) add(5, par(elip([p[0], p[1] - 0.004, p[2]], [0.0095, 0.018, 0.0095])), 'Head', 0.003);
    add(0, par(menos(elip([0.128, 1.735, -0.03], [0.05, 0.021, 0.03]), elip([0.135, 1.737, -0.006], [0.038, 0.012, 0.018]), 0.004)), 'Head'); add(2, par(elip([0.13, 1.735, -0.014], [0.034, 0.01, 0.012])), 'Head');   // orelhas
    for (const [y, x, z] of [[1.78, 0.0, -0.09], [1.75, 0.045, -0.1], [1.71, 0.085, -0.075], [1.69, 0.02, -0.12], [1.64, 0.06, -0.1], [1.61, 0.095, -0.05], [1.6, 0.02, -0.105]]) add(7, par(chifre([[x, y, z], [x * 1.35 + 0.004, y - 0.02, z - 0.045], [x * 1.55 + 0.006, y - 0.085, z - 0.075]], 0.031, 0.003)), 'Head');   // crina
  },
  // cobra de capelo: escudo aberto dos lados, presas e olhos em fenda
  boiuna(add) {
    const cab = uni(0.035, elip([0, 1.715, 0.02], [0.092, 0.072, 0.115]), elip([0, 1.69, 0.12], [0.064, 0.042, 0.072]), par(elip([0.052, 1.733, 0.075], [0.034, 0.024, 0.05])));
    const escama = [(x, y, z) => { const u = z * 38 + (Math.floor(y * 38 + 99) % 2) * 0.5; return (abs(((u % 1) + 1) % 1 - 0.5) - 0.46) / 38 * (z < 0.09 ? 1 : 99); }, (x, y, z) => (z < 0.09 ? (((y * 38 + 9) % 1) - 0.5) / 38 : 1)];
    add(0, risca(cab, [...escama, (x, y, z) => (z > 0.06 ? abs(x) - 0.024 - (0.19 - z) * 0.05 : 1), (x, y, z) => (z > 0.02 ? y - 1.678 - (0.18 - z) * 0.1 : 1)], 0.0016, 0.0035), 'Head');
    add(3, uni(0.02, elip([0, 1.64, 0.055], [0.062, 0.05, 0.075]), mais(elip([0, 1.62, 0.0], [0.075, 0.07, 0.08]), 0)), 'Head');
    add(0, risca(uni(0.02, elip([0, 1.624, 0.112], [0.052, 0.022, 0.066]), par(cap([0.058, 1.655, 0.03], [0.045, 1.628, 0.1], 0.018, 0.015))), [(x) => x], 0.0018, 0.004), 'Head');
    add(5, par(inter(0.003, mais(cab, 0.006), (x, y, z) => hypot((z - 0.112) * 0.8, (y - 1.724 - (0.112 - z) * 0.35) * 1.75) - 0.026, (x) => 0.022 - x)), 'Head', 0.002); add(3, par(inter(0.002, mais(cab, 0.009), (x, y, z) => hypot((z - 0.114) * 3.4, y - 1.722) - 0.0125, (x) => 0.025 - x)), 'Head', 0.001); add(2, par(chifre([[0.07, 1.742, 0.05], [0.058, 1.752, 0.105], [0.034, 1.742, 0.155]], 0.0125, 0.006)), 'Head');
    add(4, par(chifre([[0.031, 1.672, 0.158], [0.032, 1.636, 0.172], [0.031, 1.6, 0.163]], 0.0098, 0.0012)), 'Head'); add(4, par(chifre([[0.02, 1.632, 0.166], [0.02, 1.653, 0.172]], 0.006, 0.001)), 'Head');
    // capelo
    const L = y => { const t = max(0, min(1, (y - 1.5) / 0.32)); return 0.075 + 0.155 * sin(PI * t ** 0.8) ** 0.75; }, zc = (x, y) => -0.052 + x * x * 1.9 - 0.25 * max(0, 1.62 - y);
    const cap0 = (x, y, z) => max((abs(z - zc(x, y)) - 0.0105) * 0.7, (abs(x) - L(y)) * 0.75, 1.5 - y, y - 1.815);
    add(0, risca(cap0, [(x, y) => { const u = x * 34 + (Math.floor(y * 34) % 2) * 0.5; return (abs(((u % 1) + 1) % 1 - 0.5) - 0.45) / 34; }, (x, y) => (((y * 34) % 1) - 0.5) / 34], 0.0017, 0.0035), 'Head'); add(2, (x, y, z) => max(cap0(x, y, z) - 0.004, L(y) - 0.0165 - abs(x)), 'Head', 0.003);
    for (let i = 0; i < 5; i++) add(i % 2 ? 7 : 2, par(inter(0.003, (x, y, z) => cap0(x, y, z) - 0.0035, (x, y, z) => zc(x, y) + 0.002 - z, (x, y) => abs(y - 1.735 + i * 0.045 + x * 0.25) - 0.0125, (x, y) => 0.055 - x, (x, y) => x - L(y) + 0.028)), 'Head', 0.002);
    add(5, par((x, y, z) => { const r = hypot(x - 0.112, (y - 1.665) * 0.8); return max(abs(r - 0.03) - 0.0055, cap0(x, y, z) - 0.004, z - zc(x, y)); }), 'Head', 0.002); add(5, par((x, y, z) => max(hypot(x - 0.112, (y - 1.665) * 0.8) - 0.0125, cap0(x, y, z) - 0.004, z - zc(x, y))), 'Head', 0.002);
    for (const i of [0, 1, 2, 3]) add(i % 2 ? 5 : 2, chifre([[0, 1.775 - i * 0.012, 0.06 - i * 0.045], [0, 1.82 - i * 0.008, 0.02 - i * 0.055]], 0.0125, 0.0015), 'Head');
  },
});
export const PERS = {
  sertao: { peito: 1, ombro: 4, costas: 1, cartucheira: 1, saia: 1, gordo: 0.98, antebraco: 1.05, canela: 1.1, cabeca: CAB.sertao },
  anhanga: { peito: 4, ombro: 3, costas: 4, pelo: 1, garra: 1, joelho: 2, saia: 1, gordo: 0.96, coldre: 0, cabeca: CAB.anhanga },
  boiuna: { peito: 4, ombro: 1, crista: 1, lamina: 1, garra: 1, gordo: 0.97, antebraco: 1.06, coldre: 0, cabeca: CAB.boiuna },
  vulto: { peito: 3, ombro: 1, costas: 5, antebraco: 0.92, canela: 0.85, gordo: 0.94, lamina: 1, cabeca: CAB.vulto },
  tita: { peito: 2, ombro: 2, costas: 2, antebraco: 1.28, canela: 1.6, coxa: 1.5, gordo: 1.1, gola: 2, coldre: 0, cabeca: CAB.tita },
  falcao: { peito: 1, ombro: 3, costas: 3, cabeca: CAB.falcao },
  onca: { peito: 4, ombro: 1, garra: 1, joelho: 2, antebraco: 1.1, coldre: 0, gordo: 1.02, cabeca: CAB.onca },
  iara: { peito: 1, ombro: 3, saia: 1, fem: 1, costas: 1, gordo: 0.92, antebraco: 0.95, coldre: 0, cabeca: CAB.iara },
  carranca: { peito: 4, ombro: 4, saia: 1, costas: 4, joelho: 2, gordo: 1.04, antebraco: 1.1, coldre: 0, cabeca: CAB.carranca },
};
// ---------- pesos
const OSSOS = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', ...['l', 'r'].flatMap(s => ['clavicle', 'upperarm', 'lowerarm', 'hand', 'middle_01', 'thumb_01', 'thigh', 'calf', 'foot', 'ball'].map(n => n + '_' + s))], iO = Object.fromEntries(OSSOS.map((n, i) => [n, i]));
const ss = (a, b, x) => { x = max(0, min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
function pesos(x, y, z, osso) {
  const s = x >= 0 ? '_l' : '_r', a = abs(x), W = {}, bota = (n, w) => { if (w > 0.004) W[n] = (W[n] || 0) + w; };
  if (osso === 'pe') { const b = ss(0.07, 0.13, z), c = ss(0.13, 0.2, y); bota('ball' + s, b * (1 - c)); bota('foot' + s, (1 - b) * (1 - c)); bota('calf' + s, c); return W; }
  if (osso === 'capa') { const k = ss(1.1, 1.4, y), m = ss(0.8, 1.05, y); bota('spine_03', k); bota('spine_01', (1 - k) * m); bota('pelvis', (1 - k) * (1 - m)); return W; }
  if (osso) { const n = iO[osso] !== undefined ? osso : osso + s; if (osso === 'middle_01') { const k = ss(0.825, 0.85, a); bota(n, k); bota('hand' + s, 1 - k); } else bota(n, 1); return W; }
  const br = a > 0.13 && y > 1.32 ? ss(0.13, 0.215, a) : 0;   // braço
  if (br > 0) { const c = ss(0.425, 0.505, a), p = ss(0.71, 0.765, a); bota('upperarm' + s, br * (1 - c)); bota('lowerarm' + s, br * c * (1 - p)); bota('hand' + s, br * c * p); }
  const cl = a > 0.05 && y > 1.36 ? 0.45 * ss(0.05, 0.13, a) : 0; bota('clavicle' + s, (1 - br) * cl); const r = (1 - br) * (1 - cl);
  const pn = 1 - ss(0.82, 0.965, y); if (pn > 0) { const c = 1 - ss(0.48, 0.585, y), f = 1 - ss(0.085, 0.14, y); bota('thigh' + s, r * pn * (1 - c)); bota('calf' + s, r * pn * c * (1 - f)); bota('foot' + s, r * pn * c * f); }
  const t = r * (1 - pn), e = [[0.98, 1.08], [1.11, 1.2], [1.24, 1.34], [1.47, 1.51], [1.55, 1.59]].map(([p, q]) => ss(p, q, y)), n = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head'];
  for (let i = 0; i < 6; i++) bota(n[i], t * (i ? e[i - 1] : 1) * (i < 5 ? 1 - e[i] : 1)); return W;
}
// ---------- malha
// P: lista de peças { zona, f, osso, k }; também usada pela mão da 1ª pessoa (esculpe-mao.mjs)
export function esculpe(P, C = +process.env.PASSO || 0.0046, ini = [-0.97, -0.006, -0.62], tam = [1.94, 2.08, 0.9]) {
  const dim = tam.map(v => Math.ceil(v / C));
  // caixa de influência de cada peça, medida numa grade grossa, para não avaliar tudo em todo lugar
  const G = 0.05, gd = tam.map(v => Math.ceil(v / G) + 1), cel = Array(gd[0] * gd[1] * gd[2]), ci = (i, j, k) => (i * gd[1] + j) * gd[2] + k;
  for (let i = 0; i < gd[0]; i++) for (let j = 0; j < gd[1]; j++) for (let k = 0; k < gd[2]; k++) { const x = ini[0] + (i + 0.5) * G, y = ini[1] + (j + 0.5) * G, z = ini[2] + (k + 0.5) * G; const l = []; let d0 = 9; for (const p of P) { const d = p.f(x, y, z); d0 = min(d0, d); if (d < 0.085) l.push(p); } cel[ci(i, j, k)] = { l, d: d0 }; }
  const perto = (x, y, z) => cel[ci(max(0, min(gd[0] - 1, (x - ini[0]) / G | 0)), max(0, min(gd[1] - 1, (y - ini[1]) / G | 0)), max(0, min(gd[2] - 1, (z - ini[2]) / G | 0)))];
  const dist = (x, y, z) => { const c = perto(x, y, z); if (!c.l.length) return max(0.03, c.d - 0.045); let d = 9; for (const p of c.l) { const e = p.f(x, y, z); d = d > 8 ? e : smin(d, e, p.k); } return d; };
  const dono = (x, y, z) => { let m = 9, q = null; for (const p of perto(x, y, z).l) { const d = p.f(x, y, z); if (d < m) { m = d; q = p; } } return q; };
  const dz = (x, y, z, zona) => { let m = 0.05; for (const p of perto(x, y, z).l) if (p.zona === zona) m = min(m, p.f(x, y, z)); return m; };
  const [nx, ny, nz] = dim, val = new Float32Array(nx * ny * nz).fill(1), id = (i, j, k) => (i * ny + j) * nz + k;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) { const x = ini[0] + i * C, y = ini[1] + j * C, z = ini[2] + k * C, c = perto(x, y, z); if (!c.l.length || abs(c.d) > 0.1 && c.l.length === 0) { val[id(i, j, k)] = c.d < 0 ? -1 : 1; continue; } val[id(i, j, k)] = dist(x, y, z); }
  const vi = new Int32Array(nx * ny * nz).fill(-1), V = [], T = [];
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ny - 1; j++) for (let k = 0; k < nz - 1; k++) {
    let mask = 0, sx = 0, sy = 0, sz = 0, n = 0; const v = []; for (let c = 0; c < 8; c++) { const q = val[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; v.push(q); if (q < 0) mask |= 1 << c; } if (mask === 0 || mask === 255) continue;
    for (const [a, b] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    vi[id(i, j, k)] = V.length; V.push([ini[0] + (i + sx / n) * C, ini[1] + (j + sy / n) * C, ini[2] + (k + sz / n) * C]);
  }
  for (let i = 1; i < nx - 1; i++) for (let j = 1; j < ny - 1; j++) for (let k = 1; k < nz - 1; k++) { const a = val[id(i, j, k)] < 0; const q = (b, l) => { if (l.some(v => v < 0)) return; if (a) T.push(l[0], l[1], l[2], l[0], l[2], l[3]); else T.push(l[0], l[2], l[1], l[0], l[3], l[2]); };
    if (a !== val[id(i + 1, j, k)] < 0) q(0, [vi[id(i, j - 1, k - 1)], vi[id(i, j, k - 1)], vi[id(i, j, k)], vi[id(i, j - 1, k)]]); if (a !== val[id(i, j + 1, k)] < 0) q(1, [vi[id(i - 1, j, k - 1)], vi[id(i - 1, j, k)], vi[id(i, j, k)], vi[id(i, j, k - 1)]]); if (a !== val[id(i, j, k + 1)] < 0) q(2, [vi[id(i - 1, j - 1, k)], vi[id(i, j - 1, k)], vi[id(i, j, k)], vi[id(i - 1, j, k)]]); }
  const grad = (p, e) => { const g = [dist(p[0] + e, p[1], p[2]) - dist(p[0] - e, p[1], p[2]), dist(p[0], p[1] + e, p[2]) - dist(p[0], p[1] - e, p[2]), dist(p[0], p[1], p[2] + e) - dist(p[0], p[1], p[2] - e)], L = hypot(...g) || 1; return { n: g.map(v => v / L), m: L / (2 * e) }; };
  for (const p of V) for (let r = 0; r < 3; r++) { const d = dist(...p), g = grad(p, 0.0012), s = max(-0.004, min(0.004, d / max(0.4, g.m))) * 0.9; for (let i = 0; i < 3; i++) p[i] -= g.n[i] * s; }
  // atributos por vértice
  const mk = p => { const { n } = grad(p, 0.0011); let oc = 0; for (const h of [0.008, 0.02, 0.045, 0.08]) oc += max(0, h - dist(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h)) / h; const t = abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [1, 0, 0], L = hypot(...t), u = t.map(v => v / L), w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]; let c = 0; const e = 0.0055; for (const q of [u, w]) for (const s of [-1, 1]) c += dist(p[0] + q[0] * e * s, p[1] + q[1] * e * s, p[2] + q[2] * e * s); return { p, n, ao: max(0, 1 - oc * 0.36), q: max(0, min(1, c / (4 * e) * 2.6)) }; };
  const VA = V.map(mk), D = V.map(p => dono(...p));
  // recorte na fronteira das zonas
  const saida = new Map(), Vs = [], Is = [], poe = (v, zona, osso) => { const k = v.id + '|' + zona + '|' + osso; let i = saida.get(k); if (i === undefined) { i = Vs.length; saida.set(k, i); Vs.push({ ...v, zona, osso }); } return i; };
  VA.forEach((v, i) => { v.id = i; }); let nid = VA.length; const mx = new Map(), corta = (a, b, za, zb) => { const A = VA[a], B = VA[b], k = min(a, b) + '_' + max(a, b) + '_' + min(za, zb) + max(za, zb); if (mx.has(k)) return mx.get(k); const f = p => dz(...p, za) - dz(...p, zb), fa = f(A.p), fb = f(B.p), t = max(0.05, min(0.95, fa / (fa - fb || 1e-9))), m = (x, y) => x.map((v, i) => v + (y[i] - v) * t), r = { p: m(A.p, B.p), n: m(A.n, B.n), ao: A.ao + (B.ao - A.ao) * t, q: A.q + (B.q - A.q) * t, id: nid++ }; mx.set(k, r); return r; };
  const T3 = (a, b, c, d) => { Is.push(poe(a, d.zona, d.osso), poe(b, d.zona, d.osso), poe(c, d.zona, d.osso)); };
  for (let i = 0; i < T.length; i += 3) {
    const t = [T[i], T[i + 1], T[i + 2]], d = t.map(v => D[v] || P[0]), z = d.map(v => v.zona);
    if (z[0] === z[1] && z[1] === z[2]) { t.forEach((v, k) => Is.push(poe(VA[v], z[k], d[k].osso))); continue; }
    const u = z[0] === z[1] ? 2 : z[0] === z[2] ? 1 : z[1] === z[2] ? 0 : -1; if (u < 0) { T3(VA[t[0]], VA[t[1]], VA[t[2]], d[0]); continue; }
    const a = t[u], b = t[(u + 1) % 3], c = t[(u + 2) % 3], da = d[u], db = d[(u + 1) % 3], ab = corta(a, b, da.zona, db.zona), ac = corta(a, c, da.zona, db.zona);
    T3(VA[a], ab, ac, da); T3(ab, VA[b], VA[c], db); T3(ab, VA[c], ac, db);
  }
  return { Vs, Is };
}
function grava(nome, { Vs, Is }, alvo = 23000, longe = 4400) {
  const n = Vs.length, pos = new Float32Array(n * 3), at = new Float32Array(n * 5); Vs.forEach((v, i) => { pos.set(v.p, i * 3); at.set([...v.n, v.ao * 0.6, v.q * 0.4], i * 5); });
  const idx = Uint32Array.from(Is), simp = (q, e) => MS.simplifyWithAttributes(idx, pos, 3, at, 5, [0.35, 0.35, 0.35, 0.25, 0.15], null, q * 3, e, [])[0];
  let perto = simp(alvo, 0.02), lon = MS.simplifySloppy ? simp(longe, 0.08) : perto; if (lon.length > perto.length) lon = perto;
  const usa = new Map(), re = l => Uint16Array.from(l, i => { let k = usa.get(i); if (k === undefined) usa.set(i, k = usa.size); return k; }), A = re(perto), B = re(lon), m = usa.size; if (m > 65535) throw Error('vertices demais');
  const buf = Buffer.alloc(m * 20); for (const [i, k] of usa) { const v = Vs[i], o = k * 20; v.p.forEach((c, q) => buf.writeInt16LE(max(-32767, min(32767, Math.round((c - (q === 1 ? 1 : 0)) / 1.3 * 32767))), o + q * 2)); const L = hypot(...v.n) || 1; v.n.forEach((c, q) => buf.writeInt8(Math.round(c / L * 127), o + 6 + q)); buf[o + 9] = v.zona; buf[o + 10] = Math.round(v.ao * 255); buf[o + 11] = Math.round(v.q * 255);
    const w = Object.entries(pesos(...v.p, v.osso)).map(([a, b]) => [iO[a], b]).sort((a, b) => b[1] - a[1]).slice(0, 4), s = w.reduce((a, b) => a + b[1], 0); w.forEach(([a, b], q) => { buf[o + 12 + q] = a; buf[o + 16 + q] = Math.round(b / s * 255); }); }
  const cab = Buffer.from(JSON.stringify({ v: m, perto: A.length, longe: B.length, ossos: OSSOS })), tam = Buffer.alloc(4); tam.writeUInt32LE(cab.length + (4 - (cab.length + 4) % 4) % 4); const enche = Buffer.alloc((4 - (cab.length + 4) % 4) % 4, 32);
  const f = new URL(`../public/assets/modelos/casa_${nome}.esc`, import.meta.url); fs.writeFileSync(f, Buffer.concat([tam, cab, enche, buf, Buffer.from(A.buffer), Buffer.from(B.buffer)]));
  console.log(nome, 'bruto', Is.length / 3, 'perto', A.length / 3, 'longe', B.length / 3, 'vertices', m, (fs.statSync(f).size / 1024 | 0) + ' KB');
}
if (process.argv[1]?.replace(/\\/g, '/').endsWith('/esculpe.mjs')) { await MS.ready; const quais = process.argv.slice(2).filter(a => PERS[a]); for (const n of quais.length ? quais : Object.keys(PERS)) { const t = Date.now(); grava(n, esculpe(corpo(PERS[n]))); console.log('  ', ((Date.now() - t) / 1000).toFixed(1), 's'); } }
export { esf, elip, cap, smin, smax, uni, inter, menos, mais, risca, pl };
