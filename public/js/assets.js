// Carrega os assets CC0 (esqueleto animado do soldado e armas) antes de entrar no jogo.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { prepareTemplate } from './rig.js';
import { medePassos } from './passada.js';
import { GUN_SPECS } from './gunspecs.js';

export const A = { soldier: null, guns: {}, ok: false };

// materiais das armas vêm do OBJ (Phong); converte para o mesmo tipo do resto do jogo
function toStandard(scene) {
  scene.traverse(o => {
    if (!o.isMesh) return;
    o.material = [].concat(o.material).map(m => new THREE.MeshStandardMaterial({
      name: m.name, color: m.color ? m.color.clone() : new THREE.Color(0x888888), roughness: /glass/i.test(m.name || '') ? 0.1 : 0.55, metalness: 0.1,
    }));
    if (o.material.length === 1) o.material = o.material[0];
  });
  return scene;
}
export async function loadAssets(onProgress = () => {}) {
  const loader = new GLTFLoader(), arquivos = {};
  for (const sp of Object.values(GUN_SPECS)) arquivos[sp.file] = `/assets/armas/${sp.file}.glb`;
  const lista = [['soldado', '/assets/modelos/soldado.glb'], ...Object.entries(arquivos)], pronto = {};
  let done = 0;
  // uma segunda tentativa cobre um engasgo da rede local
  const pega = url => loader.loadAsync(url).catch(() => loader.loadAsync(url));
  await Promise.all(lista.map(([k, url]) => pega(url).then(g => { pronto[k] = g; onProgress(++done / lista.length); })));
  A.soldier = prepareTemplate(pronto.soldado); medePassos(A.soldier);
  for (const f in arquivos) pronto[f] = toStandard(pronto[f].scene);
  for (const [id, sp] of Object.entries(GUN_SPECS)) A.guns[id] = pronto[sp.file];
  A.ok = true;
  return A;
}
