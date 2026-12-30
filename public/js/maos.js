// Mãos articuladas da 1ª pessoa: malha anatômica rigada (maomalha.js) vestida com uma luva tática modelada aqui por código:
// relevo dos protetores, palma de couro, pontas emborrachadas, costuras e sombra entre os dedos. Poses por dedo e mistura suave entre elas.
// Referencial da mão direita (o mesmo das armas): origem na empunhadura, frente -Z, dorso +X, dedos fecham para -X, polegar do lado +Y.
// A mão esquerda é a mesma malha espelhada (scale.x = -1); as poses valem para as duas.
import * as THREE from 'three';
import { MAO, J } from './maomalha.js';

const D = Math.PI / 180, V3 = (a = [0, 0, 0]) => new THREE.Vector3(...a);
const DEDOS = [0, 1, 2, 3];
const qBasePolegar = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 90 * D, 0));   // aponta para -X
const bytes = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
const sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// cadeias: 4 dedos e o polegar. Cada falange tem seu referencial em repouso: -Z para a ponta, +X para o dorso (no polegar, para a polpa).
const CADEIAS = J.map((c, i) => {
  const p = c.p.map(V3), quadros = [];
  for (let k = 0; k < 3; k++) {
    const z = p[k].clone().sub(p[k + 1]).normalize(), x = V3(c.d[k]).multiplyScalar(i === 4 ? -1 : 1); x.addScaledVector(z, -x.dot(z)).normalize();
    quadros.push(new THREE.Matrix4().makeBasis(x, V3().crossVectors(z, x), z).setPosition(p[k]));
  }
  return { p, quadros, L: [0, 1, 2].map(k => p[k].distanceTo(p[k + 1])) };
});

// Campos da luva: cada um é a distância (em metros, positiva por dentro) até a borda de uma região. [zona, relevo]
// 1 tecido | 2 detalhe vivo | 3 proteção | 4 palma de couro
const REGIOES = [[4, 0.0003], [3, 0.0017], [3, 0.0034], [2, 0.0009], [2, 0.0004], [3, 0.0022], [2, 0.0034]];
const _i = CADEIAS.map(c => c.quadros.map(m => m.clone().invert()));
function campos(p, n, peso) {
  let dono = 0, m = -1; for (let b = 0; b < 16; b++) if (peso[b] > m) { m = peso[b]; dono = b; }
  const F = new Float32Array(REGIOES.length).fill(-0.01);
  const c = dono ? (dono - 1) / 3 | 0 : -1, k = dono ? (dono - 1) % 3 : 0, sinal = c === 4 ? -1 : 1;
  let dorso = n.x;
  if (c >= 0) {
    const L = CADEIAS[c].L[k], l = p.clone().applyMatrix4(_i[c][k]), nl = n.clone().transformDirection(_i[c][k]); dorso = nl.x * sinal;
    const s = -l.z;
    if (k < 2 && !(c === 4 && k === 0)) { const meio = L * (k ? 0.5 : 0.56), a = L * (k ? 0.27 : 0.3); F[1] = Math.min(a - Math.abs(s - meio), 0.0066 - Math.abs(l.y), (dorso - 0.25) * 0.012); }
    if (k === 2) F[4] = Math.min(s - L * 0.18, (0.35 - dorso) * 0.012) * (c === 0 || c === 4 ? 1 : -1) - (c === 0 || c === 4 ? 0 : 0.004);
  }
  F[0] = (-0.18 - dorso) * 0.012;
  if (c < 4) {   // guarda dos nós: um cordão largo por cima das quatro juntas
    let d = 1; for (let i = 0; i < 3; i++) { const a = CADEIAS[i].p[0], b = CADEIAS[i + 1].p[0], ay = p.y - a.y, az = p.z - a.z - 0.002, by = b.y - a.y, bz = b.z - a.z, t = Math.max(0, Math.min(1, (ay * by + az * bz) / (by * by + bz * bz))); d = Math.min(d, Math.hypot(ay - by * t, az - bz * t)); }
    if (dono === 0 || k === 0) F[2] = Math.min(0.0098 - d, (n.x - 0.2) * 0.012);
  }
  if (dono === 0) {
    const y = p.y + 0.024; F[3] = Math.min(0.0024 - Math.abs((p.z - 0.074) - Math.abs(y) * 0.75) * 0.8, 0.0165 - Math.abs(y), (n.x - 0.45) * 0.012);   // divisa no dorso
    F[5] = Math.min(p.z - 0.1105, 0.1325 - p.z);                                                                                                      // tira do punho
    F[6] = Math.min(p.z - 0.114, 0.129 - p.z, 0.0075 - Math.abs(p.y + 0.02), (n.x - 0.5) * 0.012);
  }
  return F;
}
const nós = CADEIAS.slice(0, 4).map(c => c.p[0]);

function monta() {
  const pb = new Int16Array(bytes(MAO.p).buffer), tb = new Uint16Array(bytes(MAO.t).buffer), ib = bytes(MAO.i), wb = bytes(MAO.w);
  let vs = Array.from({ length: pb.length / 3 }, (_, i) => { const w = new Float32Array(16); for (let k = 0; k < 4; k++) w[ib[i * 4 + k]] += wb[i * 4 + k] / 255; return { p: new THREE.Vector3(pb[i * 3], pb[i * 3 + 1], pb[i * 3 + 2]).multiplyScalar(1e-5), n: V3(), w }; });
  let ts = [...tb];
  const a = V3(), b = V3();
  const normais = () => { for (const v of vs) v.n.set(0, 0, 0); for (let i = 0; i < ts.length; i += 3) { const [A, B, C] = [vs[ts[i]], vs[ts[i + 1]], vs[ts[i + 2]]]; a.subVectors(B.p, A.p).cross(b.subVectors(C.p, A.p)); A.n.add(a); B.n.add(a); C.n.add(a); } for (const v of vs) v.n.normalize(); };
  normais();
  // subdivisão com curvatura: o ponto do meio é puxado para os planos tangentes das pontas
  const meio = new Map(), novos = [], entre = (i, j) => {
    const k = i < j ? i * 65536 + j : j * 65536 + i; if (meio.has(k)) return meio.get(k);
    const A = vs[i], B = vs[j], p = A.p.clone().add(B.p).multiplyScalar(0.5), q = p.clone();
    for (const v of [A, B]) q.addScaledVector(v.n, -a.subVectors(p, v.p).dot(v.n) * 0.38);
    vs.push({ p: q, n: V3(), w: A.w.map((x, t) => (x + B.w[t]) / 2) }); meio.set(k, vs.length - 1); return vs.length - 1;
  };
  for (let i = 0; i < ts.length; i += 3) { const [x, y, z] = [ts[i], ts[i + 1], ts[i + 2]], xy = entre(x, y), yz = entre(y, z), zx = entre(z, x); novos.push(x, xy, zx, xy, y, yz, zx, yz, z, xy, yz, zx); }
  ts = novos; normais();
  // relevo da luva, medido na malha lisa; o recorte das regiões usa as mesmas medidas
  for (const v of vs) {
    v.f = campos(v.p, v.n, v.w);
    let h = 0.0009; REGIOES.forEach(([, r], i) => { h = Math.max(h, 0.0009 + r * sm(-0.0004, 0.0016, v.f[i])); });
    if (v.f[2] > 0) { let m = 0; for (const o of nós) m = Math.max(m, Math.exp(-(((v.p.y - o.y) / 0.0075) ** 2))); h += 0.0022 * m * sm(0, 0.006, v.f[2]); }
    v.h = h;
  }
  // sombra de contato: quanto há de mão logo à frente da superfície (entre os dedos, na dobra do polegar)
  for (const v of vs) { let s = 0; for (let i = 0; i < vs.length; i += 5) { const o = vs[i], dx = o.p.x - v.p.x, dy = o.p.y - v.p.y, dz = o.p.z - v.p.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 1.4e-4 || d2 < 1e-7) continue; const c = (dx * v.n.x + dy * v.n.y + dz * v.n.z) / Math.sqrt(d2); if (c > 0.35) s += c; } v.o = Math.min(1, s * 0.055); }
  for (const v of vs) v.p.addScaledVector(v.n, v.h);
  normais();
  // recorta os triângulos nas bordas: cada região termina numa linha limpa, com uma costura escura
  const mist = (A, B, t) => ({ p: A.p.clone().lerp(B.p, t), n: A.n.clone().lerp(B.n, t).normalize(), w: A.w.map((x, i) => x + (B.w[i] - x) * t), f: A.f.map((x, i) => x + (B.f[i] - x) * t), o: A.o + (B.o - A.o) * t });
  let tris = []; for (let i = 0; i < ts.length; i += 3) tris.push([vs[ts[i]], vs[ts[i + 1]], vs[ts[i + 2]], 1]);
  REGIOES.forEach(([zona], r) => {
    const sai = [];
    for (const t of tris) {
      const d = [0, 1, 2].map(i => t[i].f[r] > 0), n = d[0] + d[1] + d[2];
      if (!n) { sai.push(t); continue; } if (n === 3) { sai.push([t[0], t[1], t[2], zona]); continue; }
      const u = n === 1 ? d.indexOf(true) : d.indexOf(false), A = t[u], B = t[(u + 1) % 3], C = t[(u + 2) % 3], k = X => Math.min(0.98, Math.max(0.02, A.f[r] / (A.f[r] - X.f[r])));
      const P = mist(A, B, k(B)), Q = mist(A, C, k(C)), zA = n === 1 ? zona : t[3], zB = n === 1 ? t[3] : zona;
      P.o = Math.max(P.o, 0.62); Q.o = Math.max(Q.o, 0.62);
      sai.push([A, P, Q, zA], [P, B, C, zB], [P, C, Q, zB]);
    }
    tris = sai;
  });
  const N = tris.length * 3, G = new THREE.BufferGeometry(), po = new Float32Array(N * 3), no = new Float32Array(N * 3), uv = new Float32Array(N * 2), zo = new Float32Array(N), si = new Uint16Array(N * 4), sw = new Float32Array(N * 4);
  tris.forEach((t, q) => { for (let k = 0; k < 3; k++) {
    const v = t[k], i = q * 3 + k; v.p.toArray(po, i * 3); v.n.toArray(no, i * 3); uv[i * 2] = v.p.z / 0.26; uv[i * 2 + 1] = v.p.y / 0.26; zo[i] = t[3] + Math.min(0.45, v.o * 0.45);   // fração da zona = sombra
    const o = [...v.w].map((x, j) => [x, j]).sort((x, y) => y[0] - x[0]).slice(0, 4), s = o.reduce((x, y) => x + y[0], 0); o.forEach(([x, j], m) => { si[i * 4 + m] = j; sw[i * 4 + m] = x / s; });
  } });
  G.setAttribute('position', new THREE.BufferAttribute(po, 3)); G.setAttribute('normal', new THREE.BufferAttribute(no, 3)); G.setAttribute('suave', new THREE.BufferAttribute(no, 3));
  G.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); G.setAttribute('zona', new THREE.BufferAttribute(zo, 1)); G.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  G.computeBoundingSphere();
  return G;
}
let molde = null;
// esqueleto novo para a mesma malha; osso 0 = palma; dedo i: 1+3i..3+3i; polegar: 13..15
function esqueleto() {
  const ossos = [new THREE.Bone()], inversas = [new THREE.Matrix4()];
  CADEIAS.forEach(({ p, quadros, L }) => { let pai = ossos[0]; for (let k = 0; k < 3; k++) { const b = new THREE.Bone(); if (k) b.position.set(0, 0, -L[k - 1]); else b.position.copy(p[0]); pai.add(b); ossos.push(b); inversas.push(quadros[k].clone().invert()); pai = b; } });
  return { ossos, inversas };
}

// ---------- Poses. Dedo: [fecha no nó, abre para o lado, fecha no meio, fecha na ponta]; polegar: [gira, levanta, dobra 1, dobra 2]. Graus.
const P = (dedos, pol) => ({ d: dedos.map(f => f.map(a => a * D)), t: pol.map(a => a * D) });
const fechado = (a, b, c, s = 0) => [a, s, b, c];
export const POSES = {
  // fuzis e pistolas: indicador no gatilho, os outros três dão a volta no punho
  gatilho: P([[4, 0, 30, 32], fechado(6, 74, 68, -3), fechado(8, 76, 66, -6), fechado(10, 78, 64, -9)], [-34, 2, -22, -31]),
  puxa: P([[6, 0, 44, 46], fechado(8, 78, 70, -3), fechado(10, 80, 68, -6), fechado(12, 82, 66, -9)], [-31, 2, -29, -30]),
  // correndo: dedo fora do gatilho, esticado ao longo da arma
  seguro: P([[-6, 4, 6, 4], fechado(6, 74, 68, -3), fechado(8, 76, 66, -6), fechado(10, 78, 64, -9)], [-31, 3, -24, -25]),
  // soco fechado no cabo da faca, polegar travando o indicador
  punho: P([fechado(14, 84, 66, 2), fechado(14, 86, 66, -2), fechado(16, 86, 64, -5), fechado(18, 86, 62, -8)], [-16, -1, -37, -31]),
  // karambit: o indicador entra na argola e fica dobrado nela; os outros fecham no cabo
  anel: P([[22, 2, 88, 40], fechado(20, 86, 66, -2), fechado(22, 86, 64, -5), fechado(24, 86, 62, -8)], [-14, -2, -31, -28]),
  // manobra do karambit: só o indicador segura, os outros abrem para a lâmina passar
  gira: P([[18, 2, 84, 26], [-14, -6, 12, 6], [-10, -10, 10, 6], [-6, -16, 10, 8]], [-15, -6, -24, -24]),
  // mão relaxada, aberta (pegar pente, largar, gesto)
  aberta: P([[8, 6, 18, 12], [6, 0, 16, 12], [8, -6, 18, 14], [10, -12, 22, 16]], [-33, 13, -15, -8]),
  // segurando o pente novo
  pega: P([[34, 2, 52, 34], [38, 0, 58, 38], [42, -3, 62, 40], [46, -6, 66, 42]], [-30, 8, -26, -24]),
  // pinça na alavanca/ferrolho
  pinca: P([[30, 0, 58, 44], [52, 0, 86, 70], [56, -4, 88, 70], [60, -8, 90, 70]], [-21, 4, -37, -32]),
  // apoio sob o guarda-mão (mão esquerda): dedos sobem pela lateral, mais abertos que no punho
  apoio: P([[4, 4, 48, 34], [6, 0, 52, 36], [8, -4, 54, 38], [10, -8, 56, 40]], [-35, 5, -12, -18]),
  // apoio da pistola: a esquerda envolve a direita por fora
  // granada na mão: dedos abertos em volta da esfera, polegar segurando a alavanca
  granada: P([[20, 7, 52, 30], [18, 1, 54, 32], [20, -5, 54, 32], [26, -11, 56, 34]], [-38, 14, -10, -20]),
  // soltou: dedos esticados e abertos, no embalo do arremesso
  solta: P([[-8, 9, 8, 4], [-6, 2, 8, 5], [-6, -6, 10, 6], [-4, -15, 14, 8]], [-46, 20, -4, -2]),
  // palma aberta empurrando a beirada (escalar)
  empurra: P([[-14, 8, 14, 8], [-14, 1, 14, 8], [-12, -7, 16, 8], [-10, -16, 18, 10]], [-56, 16, -4, -2]),
  apoioPistola: P([[20, 2, 62, 40], [22, 0, 64, 40], [24, -3, 66, 42], [26, -6, 68, 44]], [-32, 9, -13, -11]),
};

const TEMPO_DEDO = [1.12, 1, 0.9, 0.8], PONTA = [1, 1, 0.92, 0.82];
const _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
export class Mao {
  constructor(espelha = false) {
    const { ossos, inversas } = esqueleto();
    this.malha = new THREE.SkinnedMesh(molde ||= monta());
    this.malha.frustumCulled = false;
    this.ossos = ossos;
    this.malha.add(ossos[0]);
    this.malha.updateMatrixWorld(true);
    this.malha.bind(new THREE.Skeleton(ossos, inversas), new THREE.Matrix4());
    if (espelha) this.malha.scale.x = -1;
    // estado atual (ângulos) e alvo
    this.cur = { d: DEDOS.map(() => [0, 0, 0, 0]), t: [0, 0, 0, 0] };
    this.alvo = { d: DEDOS.map(() => [0, 0, 0, 0]), t: [0, 0, 0, 0] };
    this.vel = { d: DEDOS.map(() => [0, 0, 0, 0]), t: [0, 0, 0, 0] };
    this.pronto = false;
  }
  // limpa o alvo e soma poses com peso: mao.pose({ gatilho: 0.7, puxa: 0.3 })
  pose(pesos) {
    const A = this.alvo; let tot = 0;
    for (const f of A.d) f.fill(0); A.t.fill(0);
    for (const k in pesos) {
      const w = pesos[k], p = POSES[k]; if (!p || w <= 0) continue; tot += w;
      p.d.forEach((f, i) => { for (let j = 0; j < 4; j++) A.d[i][j] += f[j] * w; });
      for (let j = 0; j < 4; j++) A.t[j] += p.t[j] * w;
    }
    if (tot > 0 && Math.abs(tot - 1) > 1e-4) { for (const f of A.d) for (let j = 0; j < 4; j++) f[j] /= tot; for (let j = 0; j < 4; j++) A.t[j] /= tot; }
    return this;
  }
  // soma ângulos ao alvo depois da pose: extra(dedo, junta, graus)
  extra(i, j, a) { if (i === 4) this.alvo.t[j] += a * D; else this.alvo.d[i][j] += a * D; return this; }
  // dedos vivos com a mão parada: respiram devagar, cada um no seu tempo, e de vez em quando tamborilam no cabo do mindinho ao indicador.
  // calma: 0 a 1; de: primeiro dedo que pode mexer (1 = o indicador fica quieto no gatilho); s: defasagem entre as duas mãos
  vida(t, calma, de = 0, s = 0) {
    if (calma < 0.01) return this;
    const u = (t + s * 3.1) % 8.4, pulso = x => (x > 0 && x < 0.42 ? Math.sin(x / 0.42 * Math.PI) ** 2 : 0);
    for (let i = de; i < 4; i++) {
      const r = Math.sin(t * 1.05 + i * 0.8 + s) * 1.5 + Math.sin(t * 0.43 + i * 2.3 + s * 2) * 1.6, toque = pulso(u - 2 - (3 - i) * 0.1) + 0.8 * pulso(u - 2.52 - (3 - i) * 0.1) + 0.45 * pulso(u - 6.1 - i * 0.13);
      this.extra(i, 0, (r * 0.6 - toque * 15) * calma).extra(i, 2, (r - toque * 17) * calma).extra(i, 3, (r * 0.8 - toque * 9) * calma);
    }
    const p = pulso(u - 4.2) + 0.6 * pulso(u - 6.3);
    return this.extra(4, 1, (Math.sin(t * 0.7 + s) * 1.3 + p * 6) * calma).extra(4, 2, (Math.sin(t * 0.9 + 1 + s) * 1.6 + p * 11) * calma).extra(4, 3, p * 9 * calma);
  }
  // onda pelos dedos, um atrás do outro (manobra da faca, abrir e fechar): fase em voltas, força em graus
  onda(fase, forca) { for (let i = 0; i < 4; i++) { const k = Math.sin((fase - i * 0.13) * Math.PI * 2) * forca; this.extra(i, 0, k * 0.7).extra(i, 2, k).extra(i, 3, k * 0.6); } return this; }
  // persegue o alvo com uma mola por junta (rapidez por segundo) e escreve nos ossos: o indicador responde primeiro, o mindinho por último,
  // e a ponta chega depois do nó; por isso a mão fecha em onda, sem trancos
  passo(dt, rapidez = 22) {
    const C = this.cur, A = this.alvo, B = this.vel, n = Math.min(8, Math.ceil(dt / 0.008)) || 1, h = Math.min(dt, 0.064) / n;
    if (!this.pronto) { this.pronto = true; A.d.forEach((f, i) => { for (let j = 0; j < 4; j++) { C.d[i][j] = f[j]; B.d[i][j] = 0; } }); for (let j = 0; j < 4; j++) { C.t[j] = A.t[j]; B.t[j] = 0; } }
    const mola = (c, a, v, w) => { for (let j = 0; j < 4; j++) { const o = w * PONTA[j]; for (let q = 0; q < n; q++) { v[j] += ((a[j] - c[j]) * o * o - 1.7 * o * v[j]) * h; c[j] += v[j] * h; } } };
    for (let i = 0; i < 4; i++) mola(C.d[i], A.d[i], B.d[i], rapidez * 1.5 * TEMPO_DEDO[i]);
    mola(C.t, A.t, B.t, rapidez * 1.4);
    const o = this.ossos;
    for (let i = 0; i < 4; i++) {
      const [a, s, b, c] = C.d[i], b1 = o[1 + i * 3];
      b1.quaternion.setFromEuler(_e.set(s, a, 0));   // fechar = girar em +Y (ponta vai para -X); abrir = girar em X
      o[2 + i * 3].quaternion.setFromEuler(_e.set(0, b, 0));
      o[3 + i * 3].quaternion.setFromEuler(_e.set(0, c, 0));
    }
    const [gy, lv, t1, t2] = C.t;
    o[13].quaternion.copy(qBasePolegar).multiply(_q.setFromEuler(_e.set(lv, gy, 0)));
    o[14].quaternion.setFromEuler(_e.set(0, t1, 0));
    o[15].quaternion.setFromEuler(_e.set(0, t2, 0));
  }
  // osso do indicador (1 = base, 2 = meio, 3 = ponta)
  indicador(k = 2) { return this.ossos[k]; }
}
