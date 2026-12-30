// Modelagem por código: peças chanfradas, extrusões e tubos que viram uma malha só.
// Cada peça leva uma "zona" (índice da paleta em skins.js) e, nos personagens, o osso que a move.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// leve: versão das armas vistas de longe, com menos faixas nas quinas e sem miudezas (ligada em armas3d.js durante a montagem)
export const QUAL = { leve: false };
const _e = new THREE.Euler(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);

// geometria solta a partir de polígonos convexos; "para fora" = longe do centro
function poligonos(polys, centro = [0, 0, 0]) {
  const pos = [], nor = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), ce = new THREE.Vector3(...centro);
  for (const pts of polys) {
    a.set(...pts[0]); b.set(...pts[1]); c.set(...pts[2]);
    n.crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
    const fora = n.dot(a.clone().add(c).multiplyScalar(0.5).sub(ce)) > 0;
    const P = fora ? pts : [...pts].reverse();
    if (!fora) n.negate();
    for (let i = 1; i < P.length - 1; i++) for (const v of [P[0], P[i], P[i + 1]]) { pos.push(...v); nor.push(n.x, n.y, n.z); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}
// caixa com cantos chanfrados; afina: [x, z] encolhe o topo (1 = reto)
export function caixa(w, h, d, c = 0.01, afina = [1, 1]) {
  const H = [w / 2, h / 2, d / 2];
  c = Math.min(c, w * 0.45, h * 0.45, d * 0.45);
  const v = (s, face) => {   // canto s (sinais) na face "face": recua c nos outros dois eixos
    const p = [0, 1, 2].map(k => s[k] * (k === face ? H[k] : H[k] - c));
    const k = (p[1] / h) + 0.5;
    p[0] *= 1 + (afina[0] - 1) * k; p[2] *= 1 + (afina[1] - 1) * k;
    return p;
  };
  const polys = [];
  for (let f = 0; f < 3; f++) for (const s of [-1, 1]) {
    const [i, j] = [(f + 1) % 3, (f + 2) % 3];
    polys.push([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const t = [0, 0, 0]; t[f] = s; t[i] = a; t[j] = b; return v(t, f); }));
  }
  for (let e = 0; e < 3; e++) for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const [i, j] = [(e + 1) % 3, (e + 2) % 3];
    const t = k => { const r = [0, 0, 0]; r[e] = k; r[i] = a; r[j] = b; return r; };
    polys.push([v(t(-1), i), v(t(1), i), v(t(1), j), v(t(-1), j)]);
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) polys.push([0, 1, 2].map(f => v([x, y, z], f)));
  return poligonos(polys);
}
// caixa de cantos redondos com sombreado liso (tecido, borracha, espuma); afina como em caixa()
export function almofada(w, h, d, r = 0.02, afina = [1, 1], seg = 2) {
  const g0 = new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w * 0.48, h * 0.48, d * 0.48)), g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position;
  g.deleteAttribute('uv'); g.clearGroups();
  for (let i = 0; i < p.count; i++) { const k = p.getY(i) / h + 0.5; p.setX(i, p.getX(i) * (1 + (afina[0] - 1) * k)); p.setZ(i, p.getZ(i) * (1 + (afina[1] - 1) * k)); }
  return g;
}
// perfil lateral [frente, altura] extrudado na largura, com chanfro. Frente = -Z.
export function perfil(pts, largura, chanfro = 0.004, furos = []) {
  const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  for (const f of furos) sh.holes.push(new THREE.Path(f.map(p => new THREE.Vector2(p[0], p[1]))));
  // peças grossas ganham quina arredondada (3 faixas) e um chanfro maior: tira a cara de chapa recortada
  const grossa = largura >= 0.012 && chanfro > 0;
  if (grossa) chanfro = Math.min(chanfro * 1.6, largura * 0.36);
  const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(1e-4, largura - 2 * chanfro), bevelEnabled: chanfro > 0, bevelThickness: chanfro,
    bevelSize: chanfro, bevelOffset: -chanfro, bevelSegments: grossa && !QUAL.leve ? 3 : 1, steps: 1, curveSegments: 6 });
  g.translate(0, 0, -(largura - 2 * chanfro) / 2);
  g.rotateY(Math.PI / 2);
  g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
}
// cilindro ao longo de Z (cano, luneta); r2 = raio da ponta da frente
export function cano(r, len, seg = 14, r2 = r, oco = 0) {
  const prof = oco
    ? [[oco, len / 2], [r2 - 0.0015, len / 2], [r2, len / 2 - 0.0015], [r, -len / 2 + 0.0015], [r - 0.0015, -len / 2], [oco, -len / 2], [oco, len / 2]]
    : [[0, len / 2], [r2 * 0.88, len / 2], [r2, len / 2 - r2 * 0.12], [r, -len / 2 + r * 0.12], [r * 0.88, -len / 2], [0, -len / 2]];
  return torno(prof, seg).rotateX(-Math.PI / 2);
}
// sólido de revolução em Y com arestas vivas: prof = [[raio, y], ...] de cima para baixo
export function torno(prof, seg = 14, ini = 0, arco = Math.PI * 2) {
  const pos = [], nor = [];
  for (let k = 0; k < prof.length - 1; k++) {
    const [r0, y0] = prof[k], [r1, y1] = prof[k + 1];
    const L = Math.hypot(r1 - r0, y1 - y0);
    if (L < 1e-7) continue;
    const nr = (y0 - y1) / L, ny = (r1 - r0) / L;
    for (let i = 0; i < seg; i++) {
      const a = ini + i / seg * arco, b = ini + (i + 1) / seg * arco;
      const P = (r, y, t) => [Math.cos(t) * r, y, Math.sin(t) * r], N = t => [Math.cos(t) * nr, ny, Math.sin(t) * nr];
      const q = [[P(r0, y0, a), N(a)], [P(r0, y0, b), N(b)], [P(r1, y1, b), N(b)], [P(r1, y1, a), N(a)]];
      for (const j of [0, 1, 2, 0, 2, 3]) { pos.push(...q[j][0]); nor.push(...q[j][1]); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}
export function esfera(r, sx = 1, sy = 1, sz = 1, seg = 12, aneis = 8, ateTheta = Math.PI) {
  const g = new THREE.SphereGeometry(r, seg, aneis, 0, Math.PI * 2, 0, ateTheta).toNonIndexed();
  g.deleteAttribute('uv'); g.scale(sx, sy, sz);
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { _p.set(p.getX(i) / (sx * sx), p.getY(i) / (sy * sy), p.getZ(i) / (sz * sz)).normalize(); n.setXYZ(i, _p.x, _p.y, _p.z); }
  return g;
}
// cápsula entre dois pontos, com raios diferentes nas pontas
export function osso(a, b, ra, rb = ra, seg = 8) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
  const prof = [];
  for (let i = 0; i <= 3; i++) { const t = i / 3 * Math.PI / 2; prof.push([Math.sin(t) * rb, L / 2 + Math.cos(t) * rb]); }
  for (let i = 0; i <= 3; i++) { const t = i / 3 * Math.PI / 2; prof.push([Math.cos(t) * ra, -L / 2 - Math.sin(t) * ra]); }
  const g = torno(prof, seg);
  const p = g.attributes.position, n = g.attributes.normal;   // normais suaves nas calotas
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), cy = Math.max(-L / 2, Math.min(L / 2, y));
    _p.set(p.getX(i), y - cy, p.getZ(i)); if (_p.lengthSq() > 1e-10) { _p.normalize(); n.setXYZ(i, _p.x, _p.y, _p.z); }
  }
  _q.setFromUnitVectors(_p.set(0, 1, 0), B.clone().sub(A).normalize());
  g.applyMatrix4(new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), _q, new THREE.Vector3(1, 1, 1)));
  return g;
}
// tubo de anéis (superelipses): aneis = [{ c:[x,y,z], rx, rz, ex, u, w, b:[[osso,peso],...] }]; u/w = eixos da seção
export function tubo(aneis, seg = 10, tampa = true) {
  const pos = [], nor = [], idx = [], pes = [];
  const V = (a, t) => {
    const e = 2 / (a.ex || 2), c = Math.cos(t), s = Math.sin(t);   // ex > 2 deixa a seção mais quadrada
    const x = Math.sign(c) * Math.pow(Math.abs(c), e) * a.rx, z = Math.sign(s) * Math.pow(Math.abs(s), e) * a.rz;
    const u = a.u || [1, 0, 0], w = a.w || [0, 0, 1];
    return new THREE.Vector3(a.c[0] + u[0] * x + w[0] * z, a.c[1] + u[1] * x + w[1] * z, a.c[2] + u[2] * x + w[2] * z);
  };
  const grade = aneis.map(a => Array.from({ length: seg }, (_, i) => V(a, i / seg * Math.PI * 2)));
  const N = grade.map((g, k) => g.map((p, i) => {
    const du = g[(i + 1) % seg].clone().sub(g[(i + seg - 1) % seg]);
    const dv = (grade[k + 1]?.[i] || p).clone().sub(grade[k - 1]?.[i] || p);
    const n = du.cross(dv).normalize();
    if (n.dot(p.clone().sub(new THREE.Vector3(...aneis[k].c))) < 0) n.negate();
    return n;
  }));
  const put = (k, i, n) => {
    const p = grade[k][i]; pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z);
    const b = aneis[k].b || [[0, 1]];
    idx.push(b[0][0], b[1]?.[0] ?? 0, 0, 0); pes.push(b[0][1], b[1]?.[1] ?? 0, 0, 0);
  };
  const tri = (a, b, c) => {   // corrige o sentido pela normal
    const [A, B, C] = [a, b, c].map(([k, i]) => grade[k][i]);
    const f = B.clone().sub(A).cross(C.clone().sub(A));
    for (const t of f.dot(a[2] || N[a[0]][a[1]]) >= 0 ? [a, b, c] : [a, c, b]) put(t[0], t[1], t[2] || N[t[0]][t[1]]);
  };
  for (let k = 0; k < aneis.length - 1; k++) for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    tri([k, i], [k, j], [k + 1, j]); tri([k, i], [k + 1, j], [k + 1, i]);
  }
  if (tampa) for (const k of [0, aneis.length - 1]) {
    const viz = aneis[k === 0 ? 1 : k - 1].c, n = new THREE.Vector3(...aneis[k].c).sub(new THREE.Vector3(...viz)).normalize();
    for (let i = 1; i < seg - 1; i++) tri([k, 0, n], [k, i, n], [k, i + 1, n]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.userData = { idx, pes };
  return g;
}

// Acumula peças e gera uma malha só. esc = metros por repetição da estampa.
export class Peca {
  constructor(esc = 0.3) { this.l = []; this.esc = esc; }
  // p: posição, r: rotação [x,y,z], o: osso (índice) para malhas com esqueleto
  add(g, zona = 0, p = [0, 0, 0], r = null, o = 0) {
    if (g.index) g = g.toNonIndexed();
    _m.compose(_p.set(...p), r ? _q.setFromEuler(_e.set(...r)) : _q.identity(), _s);
    g.applyMatrix4(_m);
    this.l.push({ g, zona, o });
    return this;
  }
  // a mesma peça dos dois lados (x e -x)
  par(fn, zona, p, r = null, o = 0, o2 = o) {
    this.add(fn(), zona, p, r, o);
    return this.add(fn(), zona, [-p[0], p[1], p[2]], r ? [r[0], -r[1], -r[2]] : null, o2);
  }
  junta(comOssos = false) {
    let n = 0; for (const { g } of this.l) n += g.attributes.position.count;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), Z = new Float32Array(n);
    const I = comOssos ? new Uint16Array(n * 4) : null, W = comOssos ? new Float32Array(n * 4) : null;
    let k = 0;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (const { g, zona, o } of this.l) {
      const p = g.attributes.position.array, m = p.length / 3;
      P.set(p, k * 3); N.set(g.attributes.normal.array, k * 3);
      for (let t = 0; t < m; t += 3) {   // UV em metros, projetada pelo eixo dominante de cada triângulo
        a.fromArray(p, t * 3); b.fromArray(p, t * 3 + 3); c.fromArray(p, t * 3 + 6);
        const f = b.sub(a).cross(c.sub(a)), ax = Math.abs(f.x), ay = Math.abs(f.y), az = Math.abs(f.z);
        const [e0, e1] = ax >= ay && ax >= az ? [2, 1] : ay >= az ? [0, 2] : [0, 1];
        for (let j = 0; j < 3; j++) {
          const q = (t + j) * 3, i = (k + t + j) * 2;
          U[i] = p[q + e0] / this.esc; U[i + 1] = p[q + e1] / this.esc;
        }
      }
      Z.fill(zona, k, k + m);
      if (comOssos) {
        if (g.userData.idx) { I.set(g.userData.idx, k * 4); W.set(g.userData.pes, k * 4); }
        else for (let j = 0; j < m; j++) { I[(k + j) * 4] = o; W[(k + j) * 4] = 1; }
      }
      k += m;
    }
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    G.setAttribute('uv', new THREE.BufferAttribute(U, 2)); G.setAttribute('zona', new THREE.BufferAttribute(Z, 1));
    if (comOssos) { G.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); }
    G.computeBoundingSphere(); G.computeBoundingBox();
    return G;
  }
}
// normais médias por posição: o contorno não abre fendas nas arestas chanfradas
export function normaisSuaves(G) {
  const p = G.attributes.position, n = G.attributes.normal, mapa = new Map(), S = new Float32Array(p.count * 3), ks = [];
  for (let i = 0; i < p.count; i++) {
    const k = `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`, v = mapa.get(k) || [0, 0, 0];
    v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i); mapa.set(k, v); ks.push(k);
  }
  for (let i = 0; i < p.count; i++) { const v = mapa.get(ks[i]), L = Math.hypot(...v) || 1; S.set([v[0] / L, v[1] / L, v[2] / L], i * 3); }
  G.setAttribute('suave', new THREE.BufferAttribute(S, 3));
  return G;
}
