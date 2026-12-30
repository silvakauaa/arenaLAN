// Mãos articuladas da 1ª pessoa: malha esculpida por ferramentas/esculpe-mao.mjs (maomalha.js), poses por dedo e molas em cada junta.
// As poses daqui são o ponto de partida; a pegada em cada arma e faca é calculada por contato (pegada.js) e entra em mao.pegas.
// Referencial da mão direita (o mesmo das armas): origem na empunhadura, frente -Z, dorso +X, dedos fecham para -X, polegar do lado +Y.
// A mão esquerda é a mesma malha espelhada (scale.x = -1); as poses valem para as duas.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAO, BRACO, J } from './maomalha.js';
import { Pegada } from './pegada.js';

const D = Math.PI / 180, V3 = (a = [0, 0, 0]) => new THREE.Vector3(...a);
const DEDOS = [0, 1, 2, 3];
const qBasePolegar = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 90 * D, 0));   // aponta para -X
const bytes = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));

// cadeias: 4 dedos e o polegar. Cada falange tem seu referencial em repouso: -Z para a ponta, +X para o dorso (no polegar, para a polpa).
const CADEIAS = J.map((c, i) => {
  const p = c.p.map(V3), quadros = [];
  for (let k = 0; k < 3; k++) {
    const z = p[k].clone().sub(p[k + 1]).normalize(), x = V3(c.d[k]).multiplyScalar(i === 4 ? -1 : 1); x.addScaledVector(z, -x.dot(z)).normalize();
    quadros.push(new THREE.Matrix4().makeBasis(x, V3().crossVectors(z, x), z).setPosition(p[k]));
  }
  return { p, quadros, r: c.r, L: [0, 1, 2].map(k => p[k].distanceTo(p[k + 1])) };
});

// malha empacotada -> geometria com os atributos de tropa.js (zona inteira; marca = luz e quina)
function desempacota(M, un) {
  const po = new Int16Array(bytes(M.p).buffer), nn = new Int8Array(bytes(M.n).buffer), z = bytes(M.z), n = z.length, P = Float32Array.from(po, v => v * un), N = Float32Array.from(nn, v => v / 127), uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { uv[i * 2] = P[i * 3 + 2] / 0.26; uv[i * 2 + 1] = P[i * 3 + 1] / 0.26; }
  const G = new THREE.BufferGeometry(), nA = new THREE.BufferAttribute(N, 3);
  G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', nA); G.setAttribute('suave', nA); G.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); G.setAttribute('zona', new THREE.BufferAttribute(Float32Array.from(z), 1)); G.setAttribute('marca', new THREE.BufferAttribute(bytes(M.o), 2, true));
  G.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(M.t).buffer), 1)); return G;
}
function monta() {
  const G = desempacota(MAO, 1e-5), w = bytes(MAO.w), sw = new Float32Array(w.length);
  for (let i = 0; i < w.length; i += 4) { const s = w[i] + w[i + 1] + w[i + 2] + w[i + 3] || 1; for (let k = 0; k < 4; k++) sw[i + k] = w[i + k] / s; }
  G.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(bytes(MAO.i)), 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); G.computeBoundingSphere(); return G;
}
// antebraço: 'dobrada' | 'longa' | 'nua'; o esquerdo leva o relógio
const bracos = new Map();
export function braco(tipo, relogio) {
  const k = tipo + relogio; if (!bracos.has(k)) { const g = desempacota(BRACO[tipo], 2e-5); bracos.set(k, relogio && tipo !== 'longa' ? mergeGeometries([g, desempacota(BRACO.relogio, 2e-5)]) : g); } return bracos.get(k);
}
let molde = null, peg = null;
// calculadora de pegada com as medidas desta mão; a pele da palma vem da própria malha
export function pegada() {
  if (peg) return peg; const G = molde ||= monta(), P = G.attributes.position, N = G.attributes.normal, I = G.attributes.skinIndex, W = G.attributes.skinWeight, l = [];
  for (let i = 0; i < P.count; i++) if (I.getX(i) === 0 && W.getX(i) > 0.8 && N.getX(i) < -0.35 && P.getZ(i) < 0.1 && i % 3 === 0) l.push([P.getX(i), P.getY(i), P.getZ(i)]);
  return peg = new Pegada(CADEIAS, l);
}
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
  pega: P([[20, 2, 56, 36], [22, 0, 60, 38], [24, -3, 62, 40], [28, -6, 64, 42]], [-46, 22, -12, -14]),
  // cartucho entre o polegar e os dois primeiros dedos
  cartucho: P([[46, 0, 44, 26], [50, -2, 48, 28], [58, -5, 74, 52], [62, -8, 78, 54]], [-24, 6, -30, -18]),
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
const _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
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
      const w = pesos[k], p = this.pegas?.[k] || POSES[k]; if (!p || w <= 0) continue; tot += w;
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
    this.escreve(C);
  }
  // põe uma pose na hora, sem molas
  poeJa(p) { this.escreve(p); this.malha.updateMatrixWorld(true); }
  escreve(C) {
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
  // meio entre as pontas do indicador e do polegar, no espaço da mão: onde vai o que ela segura com os dedos
  pinca(out) { const m = this.malha; m.updateMatrixWorld(true); _p1.set(0, 0, -CADEIAS[0].L[2] * 0.6).applyMatrix4(this.ossos[3].matrixWorld); _p2.set(0, 0, -CADEIAS[4].L[2] * 0.6).applyMatrix4(this.ossos[15].matrixWorld); return m.worldToLocal(out.addVectors(_p1, _p2).multiplyScalar(0.5)); }
  // osso do indicador (1 = base, 2 = meio, 3 = ponta)
  indicador(k = 2) { return this.ossos[k]; }
}
