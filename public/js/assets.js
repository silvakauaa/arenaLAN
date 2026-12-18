// Carrega os assets CC0 (soldado animado, armas, texturas fotográficas) antes de entrar no jogo.
// Se algo falhar, o jogo continua com o visual procedural (fallback).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { prepareTemplate } from './rig.js';
import { GUN_SPECS } from './gunspecs.js';

export const A = { soldier: null, guns: {}, tex: {}, ok: false };
const TEX = ['concreto', 'tijolo', 'asfalto', 'metal', 'madeira', 'terra'];

// materiais das armas vêm do OBJ (Phong); converte para PBR com o mesmo tom
function toStandard(scene) {
  scene.traverse(o => {
    if (!o.isMesh) return;
    o.material = [].concat(o.material).map(m => {
      const n = (m.name || '').toLowerCase();
      const glass = n.includes('glass');
      const metal = n.includes('metal') || n.includes('main');
      const s = new THREE.MeshStandardMaterial({
        name: m.name, color: m.color ? m.color.clone() : new THREE.Color(0x333333),
        roughness: glass ? 0.1 : metal ? 0.42 : 0.7, metalness: glass ? 0.2 : metal ? 0.55 : 0.05,
      });
      // as cores originais são muito escuras sob PBR; clareia um pouco mantendo o contraste
      s.color.offsetHSL(0, 0, 0.06);
      s.userData.base = s.color.clone();
      return s;
    });
    if (o.material.length === 1) o.material = o.material[0];
    o.castShadow = true;
  });
  return scene;
}

export async function loadAssets(onProgress = () => {}) {
  const loader = new GLTFLoader();
  const texLoader = new THREE.TextureLoader();
  const jobs = [];
  let done = 0;
  const total = 1 + Object.keys(GUN_SPECS).length + TEX.length * 2;
  const tick = () => onProgress(++done / total);
  jobs.push(loader.loadAsync('/assets/modelos/soldado.glb').then(g => { A.soldier = prepareTemplate(g); tick(); }));
  for (const [id, sp] of Object.entries(GUN_SPECS))
    jobs.push(loader.loadAsync(`/assets/armas/${sp.file}.glb`).then(g => { A.guns[id] = toStandard(g.scene); tick(); }));
  for (const t of TEX) for (const k of ['cor', 'nor'])
    jobs.push(texLoader.loadAsync(`/assets/texturas/${t}_${k}.jpg`).then(tx => {
      tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 8;
      if (k === 'cor') tx.colorSpace = THREE.SRGBColorSpace;
      (A.tex[t] ||= {})[k === 'cor' ? 'map' : 'normalMap'] = tx;
      tick();
    }));
  const res = await Promise.allSettled(jobs);
  const fails = res.filter(r => r.status === 'rejected');
  if (fails.length) console.warn('Assets que falharam (usando visual procedural):', fails.map(f => f.reason?.message || f.reason));
  A.ok = !!A.soldier && Object.keys(A.guns).length === Object.keys(GUN_SPECS).length;
  return A;
}
// cor de camuflagem numa cópia da arma (não altera o original)
export function gunWithCamo(id, camo) {
  const src = A.guns[id];
  if (!src) return null;
  const g = src.clone(true);
  g.traverse(o => {
    if (!o.isMesh) return;
    o.material = [].concat(o.material).map(m => {
      const c = m.clone();
      const n = (m.name || '').toLowerCase();
      if (camo?.color != null && !n.includes('glass') && !n.startsWith('black')) {
        c.color.copy(m.userData.base).lerp(new THREE.Color(camo.color), 0.75);
        if (camo.metal) { c.metalness = 0.9; c.roughness = 0.25; }
      }
      return c;
    });
    if (o.material.length === 1) o.material = o.material[0];
  });
  return g;
}
