// Mãos articuladas da 1ª pessoa: uma malha com esqueleto (palma + 3 falanges por dedo), poses por dedo e mistura suave entre elas.
// Referencial da mão direita (o mesmo das armas): origem na empunhadura, frente -Z, dedos fecham para -X, polegar do lado -X.
// A mão esquerda é a mesma malha espelhada (scale.x = -1); as poses valem para as duas.
import * as THREE from 'three';
import { Peca, caixa, osso, tubo, normaisSuaves } from './forma.js';

const D = Math.PI / 180;
// dedos: [nó (x, y, z), comprimentos das 3 falanges, raio na base, raio na ponta]
const DEDOS = [
  [[0.034, 0.003, 0.037], [0.036, 0.026, 0.022], 0.0108, 0.0083],   // indicador
  [[0.0345, -0.0215, 0.038], [0.039, 0.028, 0.023], 0.0109, 0.0084], // médio
  [[0.034, -0.0435, 0.042], [0.036, 0.026, 0.022], 0.0104, 0.008],   // anelar
  [[0.032, -0.0635, 0.049], [0.03, 0.021, 0.019], 0.0095, 0.0074],   // mínimo
];
const POLEGAR = [[0.016, 0.004, 0.071], [0.028, 0.027, 0.023], 0.0134, 0.0094];
const qBasePolegar = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 90 * D, 0));   // aponta para -X

// osso 0 = palma; dedo i: ossos 1+3i..3+3i; polegar: 13..15
function monta() {
  const p = new Peca(0.2);
  // palma e dorso: o mesmo bloco das luvas antigas
  p.add(tubo([
    { c: [0.02, 0.012, 0.052], rx: 0.013, rz: 0.018, ex: 2.6 }, { c: [0.0265, 0.0, 0.056], rx: 0.0165, rz: 0.029, ex: 2.8 }, { c: [0.0285, -0.035, 0.062], rx: 0.0165, rz: 0.032, ex: 2.8 },
    { c: [0.028, -0.066, 0.07], rx: 0.0155, rz: 0.029, ex: 2.8 }, { c: [0.026, -0.082, 0.077], rx: 0.012, rz: 0.02, ex: 2.4 }], 12), 1, [0, 0, 0], null, 0);
  p.add(caixa(0.007, 0.05, 0.034, 0.003), 3, [0.0455, -0.032, 0.066], [0.2, 0, 0], 0);
  p.add(caixa(0.006, 0.012, 0.022, 0.0025), 2, [0.0492, -0.02, 0.0645], [0.2, 0, 0], 0);
  // base do polegar (almofada carnuda que liga palma e polegar)
  p.add(osso([0.024, -0.012, 0.074], [0.012, 0.004, 0.07], 0.0175, 0.0145, 12), 1, [0, 0, 0], null, 0);
  const ossos = [new THREE.Bone()];
  const cadeia = ([n, L, r0, r1], q, ini) => {
    let pai = ossos[0], pos = new THREE.Vector3(...n);
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
    let acc = 0; const tot = L[0] + L[1] + L[2];
    for (let k = 0; k < 3; k++) {
      const b = new THREE.Bone(); b.position.copy(k === 0 ? pos : new THREE.Vector3(0, 0, -L[k - 1])); if (k === 0) b.quaternion.copy(q);
      pai.add(b); ossos.push(b); pai = b;
      const a = pos.clone().addScaledVector(dir, acc), c = a.clone().addScaledVector(dir, L[k] - 0.002);
      const ra = r0 + (r1 - r0) * (acc / tot), rb = r0 + (r1 - r0) * ((acc + L[k]) / tot);
      p.add(osso(a.toArray(), c.toArray(), ra, rb, 12), 1, [0, 0, 0], null, ini + k);
      if (k === 0) p.add(osso(a.clone().addScaledVector(dir, 0.004).add(new THREE.Vector3(0.0035, 0, 0).applyQuaternion(q)).toArray(), a.clone().addScaledVector(dir, L[0] * 0.62).toArray(), ra * 0.84, ra * 0.76, 10), 3, [0, 0, 0], null, ini);   // reforço de couro
      if (k === 2) p.add(osso(c.clone().addScaledVector(dir, -0.008).toArray(), c.toArray(), rb * 0.96, rb * 0.9, 10), 3, [0, 0, 0], null, ini + 2);   // ponta emborrachada
      acc += L[k];
    }
  };
  const qDedo = new THREE.Quaternion();
  DEDOS.forEach((d, i) => cadeia(d, qDedo, 1 + i * 3));
  cadeia(POLEGAR, qBasePolegar, 13);
  // protetor dos nós por cima das bases dos dedos (fica na palma: os nós quase não se mexem)
  for (const [y, z] of [[0.003, 0.034], [-0.0215, 0.036], [-0.0435, 0.04], [-0.0635, 0.047]]) p.add(caixa(0.008, 0.0135, 0.016, 0.0035), 3, [0.0425, y, z], [0.2, 0, 0], 0);
  const g = normaisSuaves(p.junta(true));   // "suave" serve para a casca da aura
  return { g, ossos };
}

// ---------- Poses. Dedo: [fecha no nó, abre para o lado, fecha no meio, fecha na ponta]; polegar: [gira, levanta, dobra 1, dobra 2]. Graus.
const P = (dedos, pol) => ({ d: dedos.map(f => f.map(a => a * D)), t: pol.map(a => a * D) });
const fechado = (a, b, c, s = 0) => [a, s, b, c];
export const POSES = {
  // fuzis e pistolas: indicador no gatilho, os outros três dão a volta no punho
  gatilho: P([[4, 0, 30, 32], fechado(6, 74, 68, -3), fechado(8, 76, 66, -6), fechado(10, 78, 64, -9)], [0, 6, -60, -26]),
  puxa: P([[6, 0, 44, 46], fechado(8, 78, 70, -3), fechado(10, 80, 68, -6), fechado(12, 82, 66, -9)], [0, 6, -62, -28]),
  // correndo: dedo fora do gatilho, esticado ao longo da arma
  seguro: P([[-6, 4, 6, 4], fechado(6, 74, 68, -3), fechado(8, 76, 66, -6), fechado(10, 78, 64, -9)], [0, 8, -56, -22]),
  // soco fechado no cabo da faca, polegar travando o indicador
  punho: P([fechado(14, 84, 66, 2), fechado(14, 86, 66, -2), fechado(16, 86, 64, -5), fechado(18, 86, 62, -8)], [14, 2, -62, -30]),
  // karambit: o indicador entra na argola e fica dobrado nela; os outros fecham no cabo
  anel: P([[22, 2, 88, 40], fechado(20, 86, 66, -2), fechado(22, 86, 64, -5), fechado(24, 86, 62, -8)], [16, 0, -56, -26]),
  // manobra do karambit: só o indicador segura, os outros abrem para a lâmina passar
  gira: P([[18, 2, 84, 26], [-14, -6, 12, 6], [-10, -10, 10, 6], [-6, -16, 10, 8]], [14, -6, -46, -24]),
  // mão relaxada, aberta (pegar pente, largar, gesto)
  aberta: P([[8, 6, 18, 12], [6, 0, 16, 12], [8, -6, 18, 14], [10, -12, 22, 16]], [-16, 18, -24, -10]),
  // segurando o pente novo
  pega: P([[34, 2, 52, 34], [38, 0, 58, 38], [42, -3, 62, 40], [46, -6, 66, 42]], [-4, 14, -48, -30]),
  // pinça na alavanca/ferrolho
  pinca: P([[30, 0, 58, 44], [52, 0, 86, 70], [56, -4, 88, 70], [60, -8, 90, 70]], [6, 10, -58, -40]),
  // apoio sob o guarda-mão (mão esquerda): dedos sobem pela lateral, mais abertos que no punho
  apoio: P([[4, 4, 48, 34], [6, 0, 52, 36], [8, -4, 54, 38], [10, -8, 56, 40]], [-6, 10, -40, -18]),
  // apoio da pistola: a esquerda envolve a direita por fora
  apoioPistola: P([[20, 2, 62, 40], [22, 0, 64, 40], [24, -3, 66, 42], [26, -6, 68, 44]], [-10, 14, -30, -10]),
};

const _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
export class Mao {
  constructor(espelha = false) {
    const { g, ossos } = monta();
    this.malha = new THREE.SkinnedMesh(g);
    this.malha.frustumCulled = false;
    this.ossos = ossos;
    this.malha.add(ossos[0]);
    this.malha.updateMatrixWorld(true);
    this.malha.bind(new THREE.Skeleton(ossos));
    if (espelha) this.malha.scale.x = -1;
    // estado atual (ângulos) e alvo
    this.cur = { d: DEDOS.map(() => [0, 0, 0, 0]), t: [0, 0, 0, 0] };
    this.alvo = { d: DEDOS.map(() => [0, 0, 0, 0]), t: [0, 0, 0, 0] };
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
  // persegue o alvo (rapidez por segundo) e escreve nos ossos
  passo(dt, rapidez = 22) {
    const k = this.pronto ? 1 - Math.exp(-rapidez * dt) : 1; this.pronto = true;
    const C = this.cur, A = this.alvo;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) C.d[i][j] += (A.d[i][j] - C.d[i][j]) * k;
    for (let j = 0; j < 4; j++) C.t[j] += (A.t[j] - C.t[j]) * k;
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
