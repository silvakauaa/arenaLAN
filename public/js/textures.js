// Texturas procedurais (canvas): cor + normal map derivado da altura. Nada de imagens externas.
import * as THREE from 'three';
import { A } from './assets.js';

const SIZE = 256;
// ruído de valor suave, determinístico por semente
function makeNoise(seed) {
  const p = new Uint8Array(512);
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const perm = [...Array(256).keys()].sort(() => rnd() - 0.5);
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const grad = i => (p[i] / 255) * 2 - 1;
  const fade = t => t * t * (3 - 2 * t);
  return (x, y, period = 256) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const X0 = ((xi % period) + period) % period, Y0 = ((yi % period) + period) % period;
    const X1 = (X0 + 1) % period, Y1 = (Y0 + 1) % period;
    const a = grad(p[X0 + p[Y0]]), b = grad(p[X1 + p[Y0]]), c = grad(p[X0 + p[Y1]]), d = grad(p[X1 + p[Y1]]);
    const u = fade(xf), v = fade(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
// fractal que fecha nas bordas (textura sem emenda)
function fbm(noise, x, y, oct = 4, base = 8) {
  let v = 0, amp = 0.5, f = base;
  for (let o = 0; o < oct; o++) { v += noise(x * f / SIZE, y * f / SIZE, f) * amp; f *= 2; amp *= 0.5; }
  return v;
}

// gera {map, normalMap} a partir de uma função (x,y) -> {r,g,b,h}
function generate(fn, normalStrength = 2) {
  const col = document.createElement('canvas'); col.width = col.height = SIZE;
  const nor = document.createElement('canvas'); nor.width = nor.height = SIZE;
  const cg = col.getContext('2d'), ng = nor.getContext('2d');
  const ci = cg.createImageData(SIZE, SIZE), ni = ng.createImageData(SIZE, SIZE);
  const H = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const o = fn(x, y), i = (y * SIZE + x);
    ci.data[i * 4] = o.r; ci.data[i * 4 + 1] = o.g; ci.data[i * 4 + 2] = o.b; ci.data[i * 4 + 3] = 255;
    H[i] = o.h;
  }
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const h = (xx, yy) => H[((yy + SIZE) % SIZE) * SIZE + ((xx + SIZE) % SIZE)];
    const dx = (h(x + 1, y) - h(x - 1, y)) * normalStrength, dy = (h(x, y + 1) - h(x, y - 1)) * normalStrength;
    const L = Math.hypot(dx, dy, 1), i = (y * SIZE + x) * 4;
    ni.data[i] = (-dx / L * 0.5 + 0.5) * 255; ni.data[i + 1] = (dy / L * 0.5 + 0.5) * 255; ni.data[i + 2] = (1 / L * 0.5 + 0.5) * 255; ni.data[i + 3] = 255;
  }
  cg.putImageData(ci, 0, 0); ng.putImageData(ni, 0, 0);
  const map = new THREE.CanvasTexture(col), normalMap = new THREE.CanvasTexture(nor);
  for (const t of [map, normalMap]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, normalMap };
}
const c255 = v => Math.max(0, Math.min(255, v));

const RECIPES = {
  concreto: (n, m) => (x, y) => {
    const v = fbm(n, x, y, 5, 6), s = fbm(m, x, y, 3, 3), pit = n(x * 0.9, y * 0.9, 256) > 0.82 ? -0.4 : 0;
    const b = 150 + v * 38 + s * 22 + pit * 50;
    return { r: c255(b), g: c255(b - 2), b: c255(b - 5), h: v * 0.6 + pit };
  },
  tijolo: (n) => (x, y) => {
    const bh = 32, bw = 64, row = Math.floor(y / bh), off = (row % 2) * bw / 2;
    const bx = (x + off) % bw, by = y % bh;
    const mortar = bx < 4 || by < 4;
    const id = Math.floor((x + off) / bw) * 31 + row * 17;
    const tone = (Math.sin(id * 12.9898) * 43758.5453) % 1;
    const v = fbm(n, x, y, 4, 16);
    if (mortar) return { r: 170 + v * 20, g: 165 + v * 20, b: 155 + v * 20, h: -0.6 };
    return { r: c255(140 + tone * 40 + v * 30), g: c255(70 + tone * 20 + v * 18), b: c255(55 + v * 15), h: 0.3 + v * 0.3 };
  },
  metal: (n) => (x, y) => {
    const v = fbm(n, x * 0.3, y * 4, 3, 8), corr = Math.sin(x / SIZE * Math.PI * 16);
    const rust = Math.max(0, fbm(n, x, y, 4, 5) - 0.26) * 1.3;
    return { r: c255(118 + v * 25 + rust * 70), g: c255(124 + v * 25 + rust * 25), b: c255(130 + v * 25 - rust * 20), h: corr * 0.9 + v * 0.2 };
  },
  madeira: (n) => (x, y) => {
    const plank = Math.floor(y / 42), py = y % 42;
    const grain = Math.sin((x * 0.06 + fbm(n, x, y + plank * 50, 3, 4) * 6) * 3) * 0.5 + 0.5;
    const tone = ((plank * 0.37) % 1) * 25;
    const gap = py < 2;
    return { r: c255(gap ? 40 : 120 + grain * 35 + tone), g: c255(gap ? 28 : 82 + grain * 22 + tone * 0.6), b: c255(gap ? 20 : 50 + grain * 12), h: gap ? -1 : grain * 0.4 };
  },
  asfalto: (n) => (x, y) => {
    const v = fbm(n, x, y, 5, 24), crack = Math.abs(fbm(n, x + 99, y + 7, 3, 3)) < 0.02 ? -0.6 : 0;
    const b = 58 + v * 22 + crack * 40;
    return { r: c255(b), g: c255(b), b: c255(b + 3), h: v * 0.5 + crack };
  },
  terra: (n, m) => (x, y) => {
    // terra batida com manchas suaves de grama seca (transição gradual, sem "camuflagem")
    const v = fbm(n, x, y, 5, 8), g = fbm(m, x, y, 4, 4);
    const k = Math.max(0, Math.min(1, (g + 0.05) * 3));
    return { r: c255(112 + v * 30 - k * 22), g: c255(96 + v * 26 + k * 2), b: c255(70 + v * 18 - k * 14), h: v * 0.55 + k * 0.15 };
  },
};
const cache = new Map();
export function texture(name) {
  if (cache.has(name)) return cache.get(name);
  // textura fotográfica (CC0, Poly Haven) quando carregada; senão, a procedural
  const ph = A.tex[name];
  if (ph?.map) { const t = { map: ph.map, normalMap: ph.normalMap || generate(() => ({ r: 128, g: 128, b: 128, h: 0 })).normalMap }; cache.set(name, t); return t; }
  const recipe = RECIPES[name] || RECIPES.concreto;
  const seed = [...name].reduce((s, c) => s + c.charCodeAt(0), 0);
  const t = generate(recipe(makeNoise(seed), makeNoise(seed * 7 + 3)), name === 'tijolo' ? 3 : name === 'metal' ? 2.5 : 1.6);
  cache.set(name, t);
  return t;
}
// metros por repetição da textura
export const TEX_SCALE = { concreto: 3, tijolo: 2.2, metal: 2.5, madeira: 2.2, asfalto: 4, terra: 5 };
export const ROUGHNESS = { concreto: 0.92, tijolo: 0.9, metal: 0.55, madeira: 0.8, asfalto: 0.95, terra: 1 };
export const METALNESS = { metal: 0.55 };
