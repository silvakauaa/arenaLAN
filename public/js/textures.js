// Texturas estilizadas pequenas, pintadas em canvas (sem fotos, sem imagens externas).
// São quase brancas: quem dá a cor é a caixa do mapa (cor por vértice); a textura só desenha juntas, tábuas e manchas.
import * as THREE from 'three';

const SIZE = 256;
export function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const gray = (v, a = 1) => `rgba(${v},${v},${v},${a})`;

// desenha repetindo nas bordas para a textura não ter emenda
function wrap(g, x, y, r, fn) {
  for (const dx of [-SIZE, 0, SIZE]) for (const dy of [-SIZE, 0, SIZE]) {
    if (x + dx + r < 0 || x + dx - r > SIZE || y + dy + r < 0 || y + dy - r > SIZE) continue;
    g.save(); g.translate(x + dx, y + dy); fn(g); g.restore();
  }
}
// mancha poligonal irregular (mantém a linguagem facetada)
export function blot(g, rnd, x, y, r, color) {
  const n = 6 + Math.floor(rnd() * 4), pts = [];
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, k = r * (0.6 + rnd() * 0.4); pts.push([Math.cos(a) * k, Math.sin(a) * k]); }
  wrap(g, x, y, r, c => { c.fillStyle = color; c.beginPath(); pts.forEach(p => c.lineTo(p[0], p[1])); c.closePath(); c.fill(); });
}

const PAINT = {
  concreto(g, r) {
    g.fillStyle = gray(236); g.fillRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < 16; i++) blot(g, r, r() * SIZE, r() * SIZE, 18 + r() * 34, gray(r() < 0.5 ? 222 : 246, 0.55));
    g.fillStyle = gray(196); g.fillRect(0, 0, SIZE, 3); g.fillRect(0, 0, 3, SIZE);            // juntas das placas
    g.fillStyle = gray(252, 0.8); g.fillRect(0, 3, SIZE, 2); g.fillRect(3, 0, 2, SIZE);
    for (const [x, y] of [[26, 26], [230, 26], [26, 230], [230, 230]]) { g.fillStyle = gray(188); g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
    for (let i = 0; i < 3; i++) blot(g, r, r() * SIZE, r() * SIZE, 2 + r() * 3, gray(200));
  },
  tijolo(g) {
    g.fillStyle = gray(190); g.fillRect(0, 0, SIZE, SIZE);
    const bh = 32, bw = 64;
    for (let row = 0; row < 8; row++) for (let i = -1; i < 5; i++) {
      const k = ((i + 4) % 4) * 31 + row * 17, v = 218 + ((k * 73) % 37);
      const x = i * bw + (row % 2) * bw / 2, y = row * bh;
      g.fillStyle = gray(v); g.fillRect(x + 3, y + 3, bw - 5, bh - 5);
      g.fillStyle = gray(255, 0.45); g.fillRect(x + 3, y + 3, bw - 5, 3);
      g.fillStyle = gray(120, 0.25); g.fillRect(x + 3, y + bh - 6, bw - 5, 4);
    }
  },
  metal(g, r) {
    for (let i = 0; i < 8; i++) {   // chapa ondulada: faixas claras e escuras
      const x = i * 32;
      g.fillStyle = gray(232); g.fillRect(x, 0, 16, SIZE);
      g.fillStyle = gray(250); g.fillRect(x + 16, 0, 5, SIZE);
      g.fillStyle = gray(202); g.fillRect(x + 21, 0, 11, SIZE);
    }
    g.fillStyle = gray(176, 0.8); g.fillRect(0, 0, SIZE, 3);
    for (let i = 0; i < 3; i++) blot(g, r, r() * SIZE, r() * SIZE, 6 + r() * 12, 'rgba(176,132,96,0.2)');
  },
  madeira(g, r) {
    for (let i = 0; i < 6; i++) {
      const h = SIZE / 6, y = i * h, v = 220 + ((i * 47) % 33);
      g.fillStyle = gray(v); g.fillRect(0, y, SIZE, h);
      g.fillStyle = gray(150, 0.28);
      for (let k = 0; k < 3; k++) g.fillRect(0, y + 8 + k * 11 + r() * 4, SIZE, 1.6);
      g.fillStyle = gray(112); g.fillRect(0, y, SIZE, 3);
      const x = r() * SIZE;
      g.fillStyle = gray(128); g.fillRect(x, y, 3, h);
      g.fillStyle = gray(84); g.fillRect(x - 10, y + h / 2, 4, 4); g.fillRect(x + 10, y + h / 2, 4, 4);
    }
  },
  asfalto(g, r) {
    g.fillStyle = gray(232); g.fillRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < 12; i++) blot(g, r, r() * SIZE, r() * SIZE, 24 + r() * 40, gray(r() < 0.5 ? 220 : 242, 0.6));
    for (let i = 0; i < 190; i++) { g.fillStyle = gray(r() < 0.5 ? 198 : 252, 0.8); g.fillRect(r() * SIZE, r() * SIZE, 2, 2); }
  },
  terra(g, r) {
    g.fillStyle = gray(234); g.fillRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < 22; i++) blot(g, r, r() * SIZE, r() * SIZE, 16 + r() * 38, i % 3 ? gray(r() < 0.5 ? 216 : 248, 0.5) : 'rgba(176,190,130,0.45)');
    for (let i = 0; i < 46; i++) blot(g, r, r() * SIZE, r() * SIZE, 2 + r() * 3, gray(196));
  },
};
const cache = new Map();
export function texture(name) {
  if (cache.has(name)) return cache.get(name);
  const c = document.createElement('canvas'); c.width = c.height = SIZE;
  const seed = [...name].reduce((s, ch) => s * 31 + ch.charCodeAt(0), 7);
  (PAINT[name] || PAINT.concreto)(c.getContext('2d'), rng(seed));
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4; map.colorSpace = THREE.SRGBColorSpace;
  const t = { map };
  cache.set(name, t);
  return t;
}
// metros por repetição da textura
export const TEX_SCALE = { concreto: 4, tijolo: 2.6, metal: 2.4, madeira: 2.2, asfalto: 9, terra: 11 };
export const ROUGHNESS = { concreto: 0.95, tijolo: 0.95, metal: 0.75, madeira: 0.9, asfalto: 1, terra: 1 };
export const METALNESS = { metal: 0.1 };
// cor do chão de cada tipo (as caixas trazem a própria cor)
export const GROUND_COLOR = { asfalto: 0x82888a, terra: 0xb79e70 };
