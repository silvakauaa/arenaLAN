// Retratos 3D dos personagens, usados na HUD, no placar e na tela de skins. Cada skin é desenhada uma vez, uma por quadro, e fica guardada.
import * as THREE from 'three';
import { renderer, scene as mundo } from './world.js';
import { bonecoParado } from './characters.js';
import { A } from './assets.js';
import { SKINS } from '../shared/weapons.js';
import { modeloParado } from './anime.js';
import { casaParada } from './casa.js';

const T = 192, prontos = new Map(), fila = [], modelo = new Map(), pedido = new Set();
let cena = null, cam, alvo, meio;
function prepara() {
  cena = new THREE.Scene(); cena.environment = mundo.environment; cena.environmentIntensity = mundo.environmentIntensity ?? 1;
  cena.add(new THREE.HemisphereLight(0xe9f4ff, 0xc9a67c, 1.7));
  const sol = new THREE.DirectionalLight(0xfff0d6, 3.2); sol.position.set(1.6, 2.6, 2.4); cena.add(sol);
  const tras = new THREE.DirectionalLight(0xbfe0ff, 2.2); tras.position.set(-2, 2, -1.6); cena.add(tras);
  cam = new THREE.PerspectiveCamera(23.5, 1, 0.1, 10); cam.position.set(0.52, 1.7, 1.42); cam.lookAt(0, 1.715, 0);
  alvo = new THREE.WebGLRenderTarget(T, T, { type: THREE.HalfFloatType, samples: 4 }); meio = new Uint16Array(T * T * 4);
}
const srgb = v => Math.max(0, Math.min(255, (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055) * 255));
function desenha(sk, mod) {
  if (!cena) prepara();
  if (mod) {   // personagem pronto: enquadra a cabeça de verdade, que muda muito de um para outro
    const c = mod.caixa.getCenter(new THREE.Vector3()), t = mod.caixa.getSize(new THREE.Vector3()), r = Math.max(t.y, Math.min(t.x, t.y * 1.5)) * 0.68 * (SKINS[sk].zoom || 1) + 0.04, d = r / Math.tan(THREE.MathUtils.degToRad(23.5 / 2));
    cam.position.set(c.x + d * 0.36, c.y + r * 0.05, c.z + d * 0.93); cam.lookAt(c.x, c.y - r * 0.12, c.z);
  } else { cam.position.set(0.52, 1.7, 1.42); cam.lookAt(0, 1.715, 0); }
  const m = mod ? mod.raiz : bonecoParado(sk), cor = renderer.getClearColor(new THREE.Color()), a = renderer.getClearAlpha(), antes = renderer.getRenderTarget(), auto = renderer.autoClear;
  cena.add(m); renderer.autoClear = true; renderer.setClearColor(0, 0); renderer.setRenderTarget(alvo);
  renderer.render(cena, cam); renderer.readRenderTargetPixels(alvo, 0, 0, T, T, meio);
  renderer.setRenderTarget(antes); renderer.setClearColor(cor, a); renderer.autoClear = auto;
  cena.remove(m); if (mod) mod.solta(); else m.material.dispose();
  const c = document.createElement('canvas'); c.width = c.height = T; const g = c.getContext('2d'), im = g.createImageData(T, T), f = THREE.DataUtils.fromHalfFloat;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const i = ((T - 1 - y) * T + x) * 4, j = (y * T + x) * 4, al = Math.min(1, f(meio[i + 3])), k = al > 0.001 ? 1 / al : 0; for (let q = 0; q < 3; q++) im.data[j + q] = srgb(f(meio[i + q]) * k); im.data[j + 3] = al * 255; }
  g.putImageData(im, 0, 0);
  return c;
}
// devolve { canvas, url } quando já existe; senão põe na fila e devolve null
export function retrato(sk) {
  sk |= 0; const r = prontos.get(sk); if (r) return r;
  if (!fila.includes(sk)) fila.push(sk);
  return null;
}
const espera = new Set();
export function quandoPronto(fn) { espera.add(fn); return () => espera.delete(fn); }
// chamado uma vez por quadro, fora do desenho da cena
export function passoRetratos() {
  if (!fila.length || !A.soldier) return;
  const sk = fila[0], id = SKINS[sk]?.anime || SKINS[sk]?.casa;
  if (id && !modelo.has(sk)) { if (!pedido.has(sk)) { pedido.add(sk); (SKINS[sk].casa ? casaParada(SKINS[sk]) : modeloParado(id)).then(m => modelo.set(sk, m), () => modelo.set(sk, null)); } fila.push(fila.shift()); return; }
  fila.shift(); const r = { canvas: desenha(sk, modelo.get(sk)), url: '' }; prontos.set(sk, r); modelo.delete(sk);
  r.canvas.toBlob(b => { r.url = URL.createObjectURL(b); });
  for (const fn of espera) fn(sk, r);
}
