// Ruído 3D lido de textura. As estampas usam dezenas de amostras no mesmo shader: calculado na conta, cada shader levava até 12 s
// para o Windows compilar na primeira visita, com a página congelada. Da textura, compila num instante e ainda pesa menos por quadro.
import * as THREE from 'three';

const PERIODO = 12, LADO = 72, MOLDE = 32;
let semente = 20261;
const limita = x => Math.max(-1, Math.min(1, x));
const acaso = () => { semente = (Math.imul(semente, 1664525) + 1013904223) >>> 0; return semente / 4294967296; };
function textura(dados, n, type) {
  const t = new THREE.Data3DTexture(dados, n, n, n);
  t.format = THREE.RedFormat; t.type = type; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}
// gradiente suave que se repete a cada PERIODO unidades, por volta de -1 a 1
function suave() {
  const P = PERIODO, G = new Float32Array(P ** 3 * 3), d = new Uint16Array(LADO ** 3), f5 = t => t * t * t * (t * (t * 6 - 15) + 10), eixo = [];
  for (let i = 0; i < G.length; i += 3) { const z = acaso() * 2 - 1, a = acaso() * 6.2832, r = Math.sqrt(1 - z * z); G[i] = r * Math.cos(a); G[i + 1] = r * Math.sin(a); G[i + 2] = z; }
  for (let i = 0; i < LADO; i++) { const x = (i + 0.5) * P / LADO, k = Math.floor(x); eixo.push([k, (k + 1) % P, x - k, f5(x - k)]); }
  const g = (x, y, z, a, b, c) => { const o = ((z * P + y) * P + x) * 3; return G[o] * a + G[o + 1] * b + G[o + 2] * c; }, m = (a, b, t) => a + (b - a) * t;
  let o = 0;
  for (const [z0, z1, c, w] of eixo) for (const [y0, y1, b, v] of eixo) for (const [x0, x1, a, u] of eixo)
    d[o++] = THREE.DataUtils.toHalfFloat(limita(2 * m(m(m(g(x0, y0, z0, a, b, c), g(x1, y0, z0, a - 1, b, c), u), m(g(x0, y1, z0, a, b - 1, c), g(x1, y1, z0, a - 1, b - 1, c), u), v),
      m(m(g(x0, y0, z1, a, b, c - 1), g(x1, y0, z1, a - 1, b, c - 1), u), m(g(x0, y1, z1, a, b - 1, c - 1), g(x1, y1, z1, a - 1, b - 1, c - 1), u), v), w)));
  return textura(d, LADO, THREE.HalfFloatType);
}
export const RUIDOS = { rSuave: { value: suave() }, rValor: { value: textura(Uint8Array.from({ length: MOLDE ** 3 }, () => acaso() * 256), MOLDE, THREE.UnsignedByteType) } };
// snoise: gradiente, de -1 a 1 | r3: valor, de 0 a 1
export default `uniform highp sampler3D rSuave, rValor;
      float snoise(vec3 v) { return textureLod(rSuave, v * ${(1.5 / PERIODO).toFixed(4)}, 0.0).r; }
      float r3(vec3 x) { vec3 i = floor(x), f = fract(x); return textureLod(rValor, (i + f * f * (3.0 - 2.0 * f) + 0.5) / ${MOLDE}.0, 0.0).r; }`;
