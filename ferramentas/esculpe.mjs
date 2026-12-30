// Motor de escultura: formas por campo de distância viram malha, com sombra de contato e quina gravadas nos vértices e pesos para o
// esqueleto do soldado (pose T, frente +Z, metros). Quem usa: tropa.mjs (personagens) e esculpe-mao.mjs (mão da 1ª pessoa).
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

const Y = (a, b) => (x, y, z) => max(a - y, y - b), Zf = a => (x, y, z) => a - z, Zt = a => (x, y, z) => z - a, Xe = (a, b) => (x, y, z) => max(a - abs(x), abs(x) - b);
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
function grava(nome, { Vs, Is }, alvo = 9000, longe = 2600) {
  const n = Vs.length, pos = new Float32Array(n * 3), at = new Float32Array(n * 5); Vs.forEach((v, i) => { pos.set(v.p, i * 3); at.set([...v.n, v.ao * 0.6, v.q * 0.4], i * 5); });
  const idx = Uint32Array.from(Is), simp = (q, e) => MS.simplifyWithAttributes(idx, pos, 3, at, 5, [0.35, 0.35, 0.35, 0.25, 0.15], null, q * 3, e, [])[0];
  let perto = simp(alvo, 0.02), lon = MS.simplifySloppy ? simp(longe, 0.08) : perto; if (lon.length > perto.length) lon = perto;
  const usa = new Map(), re = l => Uint16Array.from(l, i => { let k = usa.get(i); if (k === undefined) usa.set(i, k = usa.size); return k; }), A = re(perto), B = re(lon), m = usa.size; if (m > 65535) throw Error('vertices demais');
  const buf = Buffer.alloc(m * 20); for (const [i, k] of usa) { const v = Vs[i], o = k * 20; v.p.forEach((c, q) => buf.writeInt16LE(max(-32767, min(32767, Math.round((c - (q === 1 ? 1 : 0)) / 1.3 * 32767))), o + q * 2)); const L = hypot(...v.n) || 1; v.n.forEach((c, q) => buf.writeInt8(Math.round(c / L * 127), o + 6 + q)); buf[o + 9] = v.zona; buf[o + 10] = Math.round(v.ao * 255); buf[o + 11] = Math.round(v.q * 255);
    const w = Object.entries(pesos(...v.p, v.osso)).map(([a, b]) => [iO[a], b]).sort((a, b) => b[1] - a[1]).slice(0, 4), s = w.reduce((a, b) => a + b[1], 0); w.forEach(([a, b], q) => { buf[o + 12 + q] = a; buf[o + 16 + q] = Math.round(b / s * 255); }); }
  const cab = Buffer.from(JSON.stringify({ v: m, perto: A.length, longe: B.length, ossos: OSSOS })), tam = Buffer.alloc(4); tam.writeUInt32LE(cab.length + (4 - (cab.length + 4) % 4) % 4); const enche = Buffer.alloc((4 - (cab.length + 4) % 4) % 4, 32);
  const f = new URL(`../public/assets/modelos/tropa_${nome}.esc`, import.meta.url); fs.writeFileSync(f, Buffer.concat([tam, cab, enche, buf, Buffer.from(A.buffer), Buffer.from(B.buffer)]));
  console.log(nome, 'bruto', Is.length / 3, 'perto', A.length / 3, 'longe', B.length / 3, 'vertices', m, (fs.statSync(f).size / 1024 | 0) + ' KB');
}
export { esf, elip, cap, cx, toro, chifre, smin, smax, uni, inter, menos, mais, par, risca, chapa, pl, Y, Zf, Zt, Xe, grava };
