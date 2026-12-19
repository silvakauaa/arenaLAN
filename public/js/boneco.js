// Tombo com física: ao morrer, as juntas do soldado viram pontos ligados por hastes (Verlet) e caem no cenário.
// Só efeito visual: o servidor não sabe nem precisa saber.
import * as THREE from 'three';
import { WORLD, GRAVITY } from '../shared/map.js';
import { rotateToward, rotateBoneWorld, wp } from './rig.js';

const PTS = ['pelvis', 'spine_03', 'Head', 'upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r'];
const I = Object.fromEntries(PTS.map((n, i) => [n, i]));
const RAIO = [0.15, 0.15, 0.15, 0.09, 0.06, 0.06, 0.09, 0.06, 0.06, 0.1, 0.08, 0.07, 0.1, 0.08, 0.07];
const H = (a, b, k = 1) => [I[a], I[b], k];
const HASTES = [
  H('pelvis', 'spine_03'), H('spine_03', 'Head'), H('pelvis', 'Head', 0.25), H('spine_03', 'upperarm_l'), H('spine_03', 'upperarm_r'), H('upperarm_l', 'upperarm_r'),
  H('Head', 'upperarm_l', 0.6), H('Head', 'upperarm_r', 0.6), H('pelvis', 'thigh_l'), H('pelvis', 'thigh_r'), H('thigh_l', 'thigh_r'),
  H('upperarm_l', 'thigh_l', 0.5), H('upperarm_r', 'thigh_r', 0.5), H('upperarm_l', 'thigh_r', 0.5), H('upperarm_r', 'thigh_l', 0.5), H('spine_03', 'thigh_l', 0.6), H('spine_03', 'thigh_r', 0.6),
  H('upperarm_l', 'lowerarm_l'), H('lowerarm_l', 'hand_l'), H('upperarm_r', 'lowerarm_r'), H('lowerarm_r', 'hand_r'), H('thigh_l', 'calf_l'), H('calf_l', 'foot_l'), H('thigh_r', 'calf_r'), H('calf_r', 'foot_r'),
];
// distâncias mínimas: joelhos, pés e mãos não atravessam o corpo
const MIN = [[I.calf_l, I.calf_r, 0.16], [I.foot_l, I.foot_r, 0.16], [I.hand_l, I.pelvis, 0.22], [I.hand_r, I.pelvis, 0.22], [I.foot_l, I.thigh_l, 0.36], [I.foot_r, I.thigh_r, 0.36],
  [I.hand_l, I.spine_03, 0.2], [I.hand_r, I.spine_03, 0.2], [I.Head, I.calf_l, 0.8], [I.Head, I.calf_r, 0.8], [I.spine_03, I.foot_l, 0.85], [I.spine_03, I.foot_r, 0.85], [I.pelvis, I.foot_l, 0.62], [I.pelvis, I.foot_r, 0.62], [I.spine_03, I.lowerarm_l, 0.2], [I.spine_03, I.lowerarm_r, 0.2]];

const boxesPerto = c => WORLD.boxes.filter(b => b[0] < c.x + 5 && b[3] > c.x - 5 && b[2] < c.z + 5 && b[5] > c.z - 5);
// vel: velocidade do corpo; dir: direção do tiro [x,y,z]; forca: m/s no ponto atingido; cabeca: atinge a cabeça
export function iniciaTombo(rig, vel, dir, forca, cabeca) {
  const dt = 1 / 60, alvo = cabeca ? I.Head : I.spine_03;
  rig.root.updateWorldMatrix(true, true);
  const p = PTS.map(n => wp(rig.bones[n]));
  const a = p.map((v, i) => {
    const peso = i === alvo ? 1 : i === I.Head || i === I.spine_03 || i === I.upperarm_l || i === I.upperarm_r ? 0.75 : i === I.pelvis ? 0.5 : i === I.thigh_l || i === I.thigh_r ? 0.4 : 0.22;
    const r = () => (Math.random() - 0.5) * 0.9;
    return new THREE.Vector3(v.x - (vel.x * 0.8 + dir[0] * forca * peso + r()) * dt, v.y - ((vel.y || 0) * 0.5 + dir[1] * forca * 0.3 * peso + (cabeca ? 0.4 : 1.1) * peso + r() * 0.5) * dt,
                             v.z - (vel.z * 0.8 + dir[2] * forca * peso + r()) * dt);
  });
  return { rig, p, a, L: HASTES.map(([i, j]) => p[i].distanceTo(p[j])), perto: boxesPerto(p[0]), acc: 0, t: 0, parado: false };
}
function colide(v, ant, r, caixas) {
  if (v.y < r) { v.y = r; ant.x += (v.x - ant.x) * 0.45; ant.z += (v.z - ant.z) * 0.45; ant.y = v.y; }
  for (const b of caixas) {
    if (v.x <= b[0] - r || v.x >= b[3] + r || v.y <= b[1] - r || v.y >= b[4] + r || v.z <= b[2] - r || v.z >= b[5] + r) continue;
    const s = [v.x - b[0] + r, b[3] + r - v.x, v.y - b[1] + r, b[4] + r - v.y, v.z - b[2] + r, b[5] + r - v.z];
    let k = 0; for (let i = 1; i < 6; i++) if (s[i] < s[k]) k = i;
    const e = 'xyz'[k >> 1]; v[e] += k & 1 ? s[k] : -s[k];
    for (const o of 'xyz') ant[o] += (v[o] - ant[o]) * (o === e ? 1 : 0.4);
  }
}
const _d = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _e = new THREE.Vector3();
export function passoTombo(T, dt) {
  T.t += dt; T.acc = Math.min(T.acc + dt, 0.05);
  const h = 1 / 60;
  while (T.acc >= h && !T.parado) {
    T.acc -= h;
    let mov = 0;
    for (let i = 0; i < T.p.length; i++) {
      const v = T.p[i], o = T.a[i], x = v.x, y = v.y, z = v.z;
      v.x += (x - o.x) * 0.988; v.y += (y - o.y) * 0.988 - GRAVITY * 0.8 * h * h; v.z += (z - o.z) * 0.988;
      mov += Math.abs(x - o.x) + Math.abs(z - o.z); o.set(x, y, z);
    }
    for (let k = 0; k < 5; k++) {
      for (let n = 0; n < HASTES.length; n++) { const [i, j, f] = HASTES[n]; _d.copy(T.p[j]).sub(T.p[i]); const L = _d.length() || 1e-6; _d.multiplyScalar((L - T.L[n]) / L * 0.5 * f); T.p[i].add(_d); T.p[j].sub(_d); }
      for (const [i, j, m] of MIN) { _d.copy(T.p[j]).sub(T.p[i]); const L = _d.length() || 1e-6; if (L < m) { _d.multiplyScalar((L - m) / L * 0.5); T.p[i].add(_d); T.p[j].sub(_d); } }
      for (let i = 0; i < T.p.length; i++) colide(T.p[i], T.a[i], RAIO[i], T.perto);
    }
    if (T.t > 1.2 && mov < 0.012) T.parado = true;
  }
}
const LIGA = [['upperarm_l', 'lowerarm_l'], ['lowerarm_l', 'hand_l'], ['upperarm_r', 'lowerarm_r'], ['lowerarm_r', 'hand_r'], ['thigh_l', 'calf_l'], ['calf_l', 'foot_l'], ['thigh_r', 'calf_r'], ['calf_r', 'foot_r']];
// torce o osso em torno do eixo _d até a linha e→d coincidir com a linha pe→pd
function torce(osso, e, d, pe, pd) {
  wp(e, _a).sub(wp(d, _b)); _a.addScaledVector(_d, -_a.dot(_d)).normalize();
  _b.copy(pe).sub(pd); _b.addScaledVector(_d, -_b.dot(_d)).normalize();
  const ang = Math.atan2(_e.crossVectors(_a, _b).dot(_d), _a.dot(_b));
  if (Number.isFinite(ang)) rotateBoneWorld(osso, _d, ang);
}
// aplica os pontos aos ossos (no tombo o animador já não roda)
export function poseTombo(T) {
  const { rig, p } = T, b = rig.bones;
  b.pelvis.position.copy(b.pelvis.parent.worldToLocal(_e.copy(p[0]))); b.pelvis.updateMatrixWorld(true);
  rotateToward(b.pelvis, wp(b.spine_03), p[I.spine_03]);
  _d.copy(p[I.spine_03]).sub(p[0]).normalize();
  torce(b.pelvis, b.thigh_l, b.thigh_r, p[I.thigh_l], p[I.thigh_r]);
  torce(b.spine_02, b.upperarm_l, b.upperarm_r, p[I.upperarm_l], p[I.upperarm_r]);
  rotateToward(b.neck_01, wp(b.Head), p[I.Head]);
  for (const [o, f] of LIGA) rotateToward(b[o], wp(b[f]), p[I[f]]);
}
