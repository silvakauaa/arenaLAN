// Carrega os assets CC0 (esqueleto animado do soldado e armas) antes de entrar no jogo.
// Se algo falhar, o jogo continua com o visual procedural (fallback).
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { prepareTemplate } from './rig.js';
import { GUN_SPECS } from './gunspecs.js';

export const A = { soldier: null, guns: {}, ok: false };

export async function loadAssets(onProgress = () => {}) {
  const loader = new GLTFLoader();
  const jobs = [];
  let done = 0;
  const total = 1 + Object.keys(GUN_SPECS).length;
  const tick = () => onProgress(++done / total);
  jobs.push(loader.loadAsync('/assets/modelos/soldado.glb').then(g => { A.soldier = prepareTemplate(g); tick(); }));
  for (const [id, sp] of Object.entries(GUN_SPECS))
    jobs.push(loader.loadAsync(`/assets/armas/${sp.file}.glb`).then(g => { A.guns[id] = g.scene; tick(); }));
  const res = await Promise.allSettled(jobs);
  const fails = res.filter(r => r.status === 'rejected');
  if (fails.length) console.warn('Assets que falharam (usando visual procedural):', fails.map(f => f.reason?.message || f.reason));
  A.ok = !!A.soldier && Object.keys(A.guns).length === Object.keys(GUN_SPECS).length;
  return A;
}
