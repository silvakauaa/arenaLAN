// Granadas modeladas por código: a mesma peça na mão (1ª pessoa), no ar e na mão dos outros. k: 0 fragmentação | 1 fumaça
// Corpo, alavanca e argola são separados: o pino sai antes do arremesso e a alavanca salta quando ela deixa a mão.
import * as THREE from 'three';
import { Peca, caixa, torno, osso } from './forma.js';

const COR = { verde: 0x4d6138, sulco: 0x33422a, faixa: 0xffc21f, metal: 0x8d979b, claro: 0xc9d2d4, cinza: 0x7d8a92, azul: 0x6fd3ff, preto: 0x24282d };
const NOMES = Object.keys(COR), Z = n => NOMES.indexOf(n);
const geos = {};
function pinta(p) {
  const g = p.junta(), z = g.attributes.zona, c = new Float32Array(z.count * 3), cor = new THREE.Color();
  for (let i = 0; i < z.count; i++) cor.set(COR[NOMES[z.getX(i)]]).toArray(c, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('zona'); return g;
}
function corpo(k) {
  const p = new Peca();
  if (k === 1) {   // lata de fumaça: frisos, faixa e furos em cima
    p.add(torno([[0, 0.047], [0.023, 0.047], [0.0265, 0.044], [0.0265, 0.036], [0.0252, 0.034], [0.0265, 0.032], [0.0265, 0.02]], 22), Z('cinza'));
    p.add(torno([[0.0268, 0.02], [0.0268, 0.002]], 22), Z('azul')); p.add(torno([[0.0265, 0.002], [0.0265, -0.03], [0.0252, -0.032], [0.0265, -0.034], [0.0265, -0.044], [0.023, -0.047], [0, -0.047]], 22), Z('cinza'));
    for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; p.add(torno([[0, 0.001], [0.0035, 0.001], [0.0035, -0.001]], 8), Z('preto'), [Math.cos(a) * 0.017, 0.0475, Math.sin(a) * 0.017]); }
    p.add(torno([[0, 0.064], [0.0085, 0.064], [0.0095, 0.061], [0.0095, 0.047]], 14), Z('metal'));
    return pinta(p);
  }
  // esfera com gomos: anéis cortados por sulcos e um cinto amarelo
  const perf = []; for (let i = 0; i <= 26; i++) { const a = Math.PI * (0.06 + 0.9 * i / 26), s = [6, 11, 16, 21].includes(i) ? 0.93 : 1; perf.push([Math.sin(a) * 0.0325 * s, Math.cos(a) * 0.0345 * s]); }
  p.add(torno([...perf.slice(0, 13), [0.0322, -0.0005]], 26), Z('verde')); p.add(torno([[0.0322, 0.0036], [0.0334, 0.0028], [0.0334, -0.0028], [0.0322, -0.0036]], 26), Z('faixa')); p.add(torno([[0.0322, -0.002], ...perf.slice(15), [0, -0.0345]], 26), Z('verde'));
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, s = Math.sin(a), c = Math.cos(a); for (const y of [-0.013, 0.013]) p.add(caixa(0.0022, 0.0135, 0.0025, 0.0006), Z('sulco'), [c * 0.0302, y, s * 0.0302], [0, -a, 0]); }
  p.add(torno([[0, 0.056], [0.0085, 0.056], [0.0098, 0.0535], [0.0098, 0.046], [0.0125, 0.044], [0.0125, 0.0385], [0.011, 0.0315]], 16), Z('metal'));
  p.add(torno([[0.0128, 0.0425], [0.0134, 0.0415], [0.0128, 0.0405]], 16), Z('preto'));
  return pinta(p);
}
function alavanca(k) {   // fita de metal que desce colada ao corpo
  const p = new Peca(), r = k ? 0.0285 : 0.0355, topo = k ? 0.066 : 0.058, pts = [[-0.004, topo], [0.012, topo - 0.001], [r * 0.82, topo - 0.012], [r, topo - 0.03], [r + 0.0005, -0.004], [r * 0.93, -0.02]];
  for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); p.add(caixa(L + 0.002, 0.0016, 0.0095, 0.0005), Z('claro'), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])]); }
  return pinta(p);
}
function argola() {
  const p = new Peca(), n = 14, R = 0.0125; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; p.add(osso([Math.cos(a) * R, Math.sin(a) * R - R, 0], [Math.cos(b) * R, Math.sin(b) * R - R, 0], 0.0012, 0.0012, 6), Z('claro')); }
  p.add(osso([0, 0, 0], [0.018, 0.001, 0], 0.0009, 0.0009, 6), Z('metal'));
  return pinta(p);
}
export const geoGranada = (parte, k = 0) => (geos[parte + k] ||= { corpo, alavanca, argola }[parte](k));
export const matGranada = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.28 });
// conjunto montado: { g, corpo, alavanca, argola }
export function montaGranada(k = 0) {
  const g = new THREE.Group(), faz = (parte, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geoGranada(parte, k), matGranada); m.position.set(x, y, z); m.frustumCulled = false; g.add(m); return m; };
  return { g, corpo: faz('corpo'), alavanca: faz('alavanca'), argola: faz('argola', -0.01, k ? 0.058 : 0.05, 0) };
}
