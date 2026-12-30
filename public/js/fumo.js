// Fumaça volumétrica: volumes de verdade, atravessados por raio no pós-processamento (posfx.js), com luz e sombra do sol.
// A bala abre um furo que se fecha em meio segundo. Quem está sem pós-processamento vê a fumaça antiga, de sprites (fx.js).
import * as THREE from 'three';

export const MAX_VOL = 4, MAX_FURO = 6;
const v4 = n => Array.from({ length: n }, () => new THREE.Vector4());
export const FUMO = { vol: { value: v4(MAX_VOL) }, volB: { value: v4(MAX_VOL) }, furoA: { value: v4(MAX_FURO) }, furoB: { value: v4(MAX_FURO) }, nVol: { value: 0 }, nFuro: { value: 0 } };
const vols = []; let furos = [], sem = 0;
export const temFumo = () => vols.length > 0;
export const limpaFumo = () => { vols.length = 0; furos = []; };
// p = centro da base; tipo 0 = granada de fumaça (densa, cobre a visão), 1 = explosão (rala, sobe, com fogo no começo)
export function soltaFumo(p, raio, dur, tipo = 0) {
  if (vols.length >= MAX_VOL) { const i = vols.findIndex(v => v.tipo === 1); vols.splice(i < 0 ? 0 : i, 1); }   // nunca some com a fumaça que cobre alguém por causa de uma explosão
  vols.push({ x: p[0], y: p[1], z: p[2], r: raio, dur, t: 0, tipo, s: (sem = (sem + 7.31) % 50) + tipo * 100 });   // semente acima de 99 = fumaça escura de explosão
}
export function furaFumo(a, b) {
  if (!vols.some(v => v.tipo === 0)) return; const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1;
  if (!vols.some(v => { const k = Math.max(0, Math.min(1, ((v.x - a[0]) * d[0] + (v.y + 1.5 - a[1]) * d[1] + (v.z - a[2]) * d[2]) / L2)); return Math.hypot(a[0] + d[0] * k - v.x, a[1] + d[1] * k - v.y - 1.5, a[2] + d[2] * k - v.z) < v.r; })) return;
  if (furos.length >= MAX_FURO) furos.shift(); furos.push({ a: [...a], b: [...b], t: 0 });
}
const suave = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
export function passaFumo(dt) {
  for (let i = vols.length - 1; i >= 0; i--) { const v = vols[i]; v.t += dt; if (v.t >= v.dur) vols.splice(i, 1); }
  furos = furos.filter(f => (f.t += dt) < 0.6);
  vols.forEach((v, i) => {
    const k = v.t / v.dur;
    if (v.tipo === 0) { const abre = 1 - Math.exp(-v.t * 2.6), some = suave((v.dur - v.t) / 2.6); FUMO.vol.value[i].set(v.x, v.y + 1.2 * abre, v.z, v.r * (0.25 + 0.8 * abre)); FUMO.volB.value[i].set((0.35 + 0.65 * suave(v.t / 0.5)) * some * 1.5, v.s, 0, v.t); }
    else { const abre = 1 - Math.exp(-v.t * 5); FUMO.vol.value[i].set(v.x, v.y + 0.5 + v.t * 0.9, v.z, v.r * (0.35 + 0.65 * abre + k * 0.35)); FUMO.volB.value[i].set((0.25 + 0.75 * Math.exp(-v.t * 2.2)) * (1 - k) * 0.72, v.s, Math.exp(-v.t * 5.5), v.t); }
  });
  furos.forEach((f, i) => { const k = f.t / 0.6; FUMO.furoA.value[i].set(...f.a, 0.52 * (1 - k * 0.5)); FUMO.furoB.value[i].set(...f.b, 1 - suave(k)); });
  FUMO.nVol.value = vols.length; FUMO.nFuro.value = furos.length;
}
export const GLSL_FUMO = `uniform vec4 vol[${MAX_VOL}], volB[${MAX_VOL}], furoA[${MAX_FURO}], furoB[${MAX_FURO}]; uniform int nVol, nFuro;`;
