// Gradação de cor por tabela 3D (LUT), como no cinema: cada mapa tem o seu tom. Entra no último passe, por cima do filtro escolhido pelo jogador.
import * as THREE from 'three';

// sombra/meio/luz: cor somada em cada faixa de tom; gama por canal; con = contraste em S; vib = saturação só do que está apagado; teto = segura cor estourada
const BASE = { sombra: [-0.012, 0.004, 0.030], meio: [0.006, 0, -0.004], luz: [0.022, 0.010, -0.022], gama: [1, 1, 1], con: 0.20, vib: 0.10, teto: 0.80 };
const MAPAS = {
  arena: { luz: [0.030, 0.012, -0.030] },
  vila: { sombra: [-0.022, 0.012, 0.036], luz: [0.018, 0.012, -0.012], gama: [1.02, 1, 0.98] },
  laje: { sombra: [-0.004, -0.004, 0.036], luz: [0.036, 0.010, -0.034], gama: [0.98, 1, 1.03] },
  patio: { sombra: [-0.018, 0.010, 0.020], con: 0.26, teto: 0.74 },
  pelo: { luz: [0.026, 0.012, -0.018], teto: 0.78 },
  centro: { sombra: [-0.020, 0.002, 0.040], luz: [0.028, 0.012, -0.026], con: 0.24, teto: 0.76 },
};
const N = 24, sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export function gradua(c, g) {   // c em valores de tela (0 a 1)
  let p = c.map((v, i) => v ** g.gama[i]); p = p.map(v => v + (v * v * (3 - 2 * v) - v) * g.con);
  const l = p[0] * 0.2126 + p[1] * 0.7152 + p[2] * 0.0722, s = 1 - sm(0, 0.45, l), h = sm(0.45, 1, l), m = 1 - s - h, topo = sm(0, 0.04, l) * (1 - sm(0.97, 1, l));   // preto e branco puros ficam neutros
  p = p.map((v, i) => v + (g.sombra[i] * s + g.meio[i] * m + g.luz[i] * h) * topo);
  const mx = Math.max(...p), mn = Math.min(...p), sat = mx > 1e-3 ? (mx - mn) / mx : 0; let k = 1 + g.vib * (1 - sat); if (sat > g.teto) k *= (g.teto + (sat - g.teto) * 0.45) / sat;
  const l2 = p[0] * 0.2126 + p[1] * 0.7152 + p[2] * 0.0722; return p.map(v => Math.max(0, Math.min(1, l2 + (v - l2) * k)));
}
const tex = new THREE.Data3DTexture(new Uint8Array(N * N * N * 4), N, N, N); tex.format = THREE.RGBAFormat; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1;
export const LUT = { lut: { value: tex }, usaLut: { value: 0 } };
export function gradacaoDoMapa(id) {
  const g = { ...BASE, ...MAPAS[id] }, d = tex.image.data; let o = 0;
  for (let b = 0; b < N; b++) for (let v = 0; v < N; v++) for (let r = 0; r < N; r++) { const c = gradua([r / (N - 1), v / (N - 1), b / (N - 1)], g); d[o++] = c[0] * 255 + 0.5; d[o++] = c[1] * 255 + 0.5; d[o++] = c[2] * 255 + 0.5; d[o++] = 255; }
  tex.needsUpdate = true;
}
export const GLSL_LUT = `uniform highp sampler3D lut; uniform float usaLut; vec3 gradua(vec3 c){ return usaLut > 0.5 ? textureLod(lut, clamp(c, 0.0, 1.0) * ${((N - 1) / N).toFixed(6)} + ${(0.5 / N).toFixed(6)}, 0.0).rgb : c; }`;
gradacaoDoMapa('arena');
